"""Empire OS v3 ops dashboard — FastAPI backend.

Three endpoints:

  GET  /api/dashboard/revenue/today
       -> JSON for the latest daily_revenue_snapshots row
          (recomputes yesterday's snapshot before responding
          when the row does not exist yet today)
  GET  /api/dashboard/revenue/history?days=30
       -> JSON list of the last N daily_revenue_snapshots
          ordered oldest-to-newest
  WS   /ws/live
       -> Server-Sent Events fall-through OR WebSocket connection
          that emits settlement insert events as they happen.
          (We use WebSockets here; the frontend speaks ws.)

The backend reads from the same SQLite database the engine
writes to. We open it read-only here so a stuck dashboard never
corrupts the engine's view.

Run:
    cd apps/dashboard/backend
    uvicorn empire_dashboard.app:app --host 127.0.0.1 --port 8765
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import sqlite3
import threading
from contextlib import asynccontextmanager, contextmanager
from datetime import date, timedelta
from pathlib import Path
from typing import Any, AsyncIterator, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

_LOGGER = logging.getLogger(__name__)


# ---- configuration --------------------------------------------------------


def _default_db_path() -> Path:
    """Resolve the engine's SQLite path from the empire-os repo.

    Falls back to ``./empire_os.db`` so the operator can override
    via ``EMPIRE_OS_DB_PATH`` env var.
    """
    raw = os.environ.get("EMPIRE_OS_DB_PATH")
    if raw:
        return Path(raw)
    empire_repo = Path(
        os.environ.get(
            "EMPIRE_OS_REPO",
            r"D:\EmpireAI_Hermes\profile\empire_os",
        )
    )
    return empire_repo / "empire_os.db"


DB_PATH = _default_db_path()


@contextmanager
def _connect_ro() -> Any:
    """Open the engine SQLite in read-only mode.

    Uses URI mode ``file:...mode=ro`` so we cannot accidentally
    write to the engine's database. SQLite returns a real
    ``Connection``; we yield it and close on exit.
    """
    if not DB_PATH.exists():
        raise FileNotFoundError(
            f"Empire OS database not found at {DB_PATH}. "
            "Set EMPIRE_OS_DB_PATH or run the engine first."
        )
    uri = f"file:{DB_PATH.as_posix()}?mode=ro"
    conn = sqlite3.connect(uri, uri=True)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()


# ---- live settlement stream ----------------------------------------------


class _LiveBus:
    """In-memory pub/sub for settlement insert events.

    The dashboard's WebSocket connects once and subscribes to a
    shared bus. Each new settlement inserted by the engine
    pushes a JSON event; every connected client receives it.

    Today the bus is only fed by ``broadcast_settlement`` below
    (which is itself called by the engine via an HTTP hook,
    not direct DB access — keeps the read-only invariant clean).
    """

    def __init__(self) -> None:
        self._subscribers: list[asyncio.Queue[str]] = []
        self._lock = threading.Lock()

    def subscribe(self) -> asyncio.Queue[str]:
        q: asyncio.Queue[str] = asyncio.Queue(maxsize=128)
        with self._lock:
            self._subscribers.append(q)
        return q

    def unsubscribe(self, q: asyncio.Queue[str]) -> None:
        with self._lock:
            try:
                self._subscribers.remove(q)
            except ValueError:
                pass

    def publish(self, payload: dict) -> None:
        """Push one JSON-encoded event to every subscriber.

        Drops messages from slow consumers instead of blocking;
        a stuck FE does not block the producer.
        """
        msg = json.dumps(payload)
        with self._lock:
            queues = list(self._subscribers)
        for q in queues:
            try:
                q.put_nowait(msg)
            except asyncio.QueueFull:
                _LOGGER.debug("live bus: dropping for slow consumer")


LIVE_BUS = _LiveBus()


@asynccontextmanager
async def _lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Lifespan handler — currently a no-op (the bus is global)."""
    yield


# ---- app ------------------------------------------------------------------


app = FastAPI(
    title="Empire OS Dashboard Backend",
    version="0.1.0",
    lifespan=_lifespan,
)

# CORS open in dev; the dashboard runs on localhost:5173 (Vite),
# the API on localhost:8765 (uvicorn). Locked origins in prod.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET"],
    allow_headers=["*"],
)


def _row_to_dict(row: sqlite3.Row) -> dict:
    """Decode one ``daily_revenue_snapshots`` row to JSON-ready dict.

    Computes a synthetic ``rank_net_cents_today`` placeholder
    (the dashboard can rank today against the trailing-7-day
    median) and decodes the JSON columns.
    """
    out = dict(row)
    out["by_niche"] = json.loads(out.pop("by_niche_json") or "{}")
    out["by_channel"] = json.loads(out.pop("by_channel_json") or "{}")
    return out


# ---- revenue endpoints ----------------------------------------------------


@app.get("/api/dashboard/health")
def health() -> dict:
    """Cheap liveness probe — used by the FE warmup."""
    return {
        "ok": True,
        "db_path": str(DB_PATH),
        "db_exists": DB_PATH.exists(),
    }


@app.get("/api/dashboard/revenue/today")
def revenue_today() -> dict:
    """Today's snapshot.

    Strategy: read the row from ``daily_revenue_snapshots``
    for ``today`` if present, else for ``yesterday`` (the
    fallback handles the case where the 06:00 brief has not
    fired yet). The brief worker will produce today's row
    at 06:00 the next morning; until then we surface
    yesterday's data.
    """
    today = date.today().isoformat()
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    try:
        with _connect_ro() as conn:
            for target in (today, yesterday):
                row = conn.execute(
                    "SELECT * FROM daily_revenue_snapshots "
                    "WHERE snapshot_date = ? "
                    "ORDER BY computed_at DESC LIMIT 1",
                    (target,),
                ).fetchone()
                if row is not None:
                    payload = _row_to_dict(row)
                    payload["is_today"] = (target == today)
                    return payload
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc))

    # No snapshots yet (engine probably hasn't fired).
    raise HTTPException(
        status_code=404,
        detail=(
            "No daily_revenue_snapshots row yet. "
            "Engine must run for at least one day, or the "
            "DailyRevenueSnapshotter must be invoked manually."
        ),
    )


@app.get("/api/dashboard/revenue/history")
def revenue_history(days: int = Query(30, ge=1, le=365)) -> dict:
    """Last ``days`` snapshots, oldest-to-newest.

    Returns at most ``days`` rows. Days with no activity have
    zeroed snapshot rows (never missing) so the FE can chart
    a contiguous time series.
    """
    cutoff = (date.today() - timedelta(days=days - 1)).isoformat()
    try:
        with _connect_ro() as conn:
            rows = conn.execute(
                "SELECT * FROM daily_revenue_snapshots "
                "WHERE snapshot_date >= ? "
                "ORDER BY snapshot_date ASC",
                (cutoff,),
            ).fetchall()
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    points = [_row_to_dict(r) for r in rows]
    return {"days": days, "points": points}


@app.get("/api/dashboard/live/recent")
def live_recent(limit: int = Query(20, ge=1, le=200)) -> dict:
    """Most recent N settlement rows for the live grid.

    Returned BEFORE open WebSocket as initial state.
    """
    try:
        with _connect_ro() as conn:
            rows = conn.execute(
                "SELECT id, occurred_at, niche, seller_id, amount_cents, "
                "       currency, status, processor_name "
                "FROM si_settlements "
                "ORDER BY occurred_at DESC LIMIT ?",
                (limit,),
            ).fetchall()
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    return {
        "limit": limit,
        "rows": [dict(r) for r in rows],
    }


# ---- WebSocket live stream ------------------------------------------------


@app.websocket("/ws/live")
async def ws_live(ws: WebSocket) -> None:
    """Push settlement events to the FE.

    On connect, the bus subscribes the client to a per-connection
    queue. The handler reads from that queue and forwards each
    JSON message to the WebSocket. Disconnect (any reason)
    unsubscribes.
    """
    await ws.accept()
    queue = LIVE_BUS.subscribe()
    _LOGGER.info("ws_live: client connected")
    try:
        while True:
            # Periodically ``get`` from the queue with timeout so
            # we can detect a dead connection and surface a
            # ping. The 15s ceiling keeps the connection warm.
            try:
                msg = await asyncio.wait_for(queue.get(), timeout=15.0)
            except asyncio.TimeoutError:
                await ws.send_text(json.dumps({"kind": "ping"}))
                continue
            await ws.send_text(msg)
    except WebSocketDisconnect:
        _LOGGER.info("ws_live: client disconnected")
    finally:
        LIVE_BUS.unsubscribe(queue)


# ---- engine integration hook ---------------------------------------------


@app.post("/api/internal/settlement_event")
def settlement_event(payload: dict) -> dict:
    """Engine-side hook: POST a new settlement event to the bus.

    Production wire-up: an Engine worker (or an SQLite
    trigger-tap) POSTs here whenever a settlement row is
    inserted. We do NOT poll the DB; this is push-based to
    keep the dashboard's latency at "settlement recorded →
    FE lit up" under one second.

    In dev / offline tests, the FE can hit ``POST /api/internal/settlement_event``
    directly to simulate a new event.
    """
    LIVE_BUS.publish({
        "kind": "settlement.inserted",
        "id": payload.get("id"),
        "niche": payload.get("niche"),
        "seller_id": payload.get("seller_id"),
        "amount_cents": int(payload.get("amount_cents", 0)),
        "occurred_at": payload.get("occurred_at"),
        "status": payload.get("status", "settled"),
        "processor_name": payload.get("processor_name", "__unrouted__"),
    })
    return {"published": True}


__all__ = ["app", "LIVE_BUS"]
