# Empire OS Dashboard

Internal ops dashboard for Empire OS v3. Two surfaces:

- **`/`** — heavy-immersive splash with a mouse-reactive constellation
  field. Click-through to the live ops surface.
- **`/dashboard`** (also `/pulse`) — Monitor surface: KPIs (today's
  gross, settled, outstanding, net), 30-day history sparkline,
  channel breakdown, live settlement grid (5s poll).

## Run

```bash
# Backend (FastAPI, reads engine SQLite in read-only mode)
cd apps/dashboard
uv sync
uvicorn empire_dashboard.app:app --port 8765

# Frontend (Vite + React + Tailwind v4 + Framer Motion)
cd apps/dashboard
npm install
npm run dev
# -> http://127.0.0.1:5173
```

The frontend proxies `/api` to `127.0.0.1:8765` in dev.

## Visual language

- Splash: Linear-dark canvas + glassmorphism tiles + full-bleed
  `ConstellationField` HTML canvas (no library, ~120 mouse-reactive
  stars across back/mid/front layers). Reduced-motion: drift
  disabled, stars still render.
- Dashboard: same dark canvas + glass cards + animated counters
  (Framer Motion `useMotionValue`-style without the dep) +
  inline SVG sparkline (no chart library).

Tokens live in `src/index.css` under `@theme` (Tailwind v4 CSS-first
config). The Linear palette is lifted verbatim from the
`popular-web-designs` skill template `templates/linear.app.md`.

## Database

The backend opens the engine SQLite at
`D:\EmpireAI_Hermes\profile\empire_os\empire_os.db` via URI mode
`file:...mode=ro`. Override with `EMPIRE_OS_DB_PATH`.

Tables read:
- `daily_revenue_snapshots` (revenue KPIs + history)
- `si_settlements` (live settlement grid)

No writes. The bus lives in `LIVE_BUS` for a future WebSocket push;
today the FE polls every 5 seconds.

## Out of scope (v2 candidates)

- WebSocket push of new settlements (bus code is already there).
- Magic-UI component library integration (the skill exists in
  `skills/creative/` but we did not depend on it for this scaffold).
- Telegram delivery wiring for the morning brief (operator runs
  `hermes secrets` to add the bot token to `.env` directly; hook
  is a `deliver:` callable on `DailyRevenueBriefWorker`).
