import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Command } from "cmdk";
import Skeleton from "react-loading-skeleton";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ConstellationField } from "../components/ConstellationField";
import { ChartsPanel } from "../components/ChartsPanel";
import type { SettlementRow, Snapshot } from "../lib/types";

/**
 * Dashboard page — Monitor surface.
 *
 * Stack:  - Vite + React 18 + Tailwind v4 + Framer Motion
 *         - Recharts for area + bar charts (responsive, animated)
 *         - cmdk for the /-keyed command palette
 *         - react-loading-skeleton for shimmer on first paint
 *         - @tanstack/react-virtual for the live settlement grid
 *         - ConstellationField for the constellation background
 *
 * Carries:  - Top KPI strip: today's gross / settled / outstanding /
 *             net — animated counters
 *           - Charts panel (30-day area, by-niche bar) — Recharts
 *           - Live settlement grid: polls every 5s, virtualized
 *           - Command palette: ⌘K or / to search settlements
 *
 * NOT a hero with three feature cards. Density + glanceability —
 * the operator reads this at 06:00 over coffee.
 */

const POLL_LIVE_MS = 5_000;
const POLL_KPI_MS = 30_000;

export function Dashboard() {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [rows, setRows] = useState<SettlementRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    const loadAll = async () => {
      try {
        const [t, h, r] = await Promise.all([
          fetch("/api/dashboard/revenue/today").then((res) =>
            res.ok ? res.json() : null,
          ),
          fetch("/api/dashboard/revenue/history?days=30").then((res) =>
            res.ok ? res.json() : { points: [] },
          ),
          fetch("/api/dashboard/live/recent?limit=200").then((res) =>
            res.ok ? res.json() : { rows: [] },
          ),
        ]);
        if (!alive) return;
        setSnap(t);
        setHistory(h.points ?? []);
        setRows(r.rows ?? []);
        setError(null);
      } catch (e) {
        if (!alive) return;
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (alive) setLoading(false);
      }
    };
    loadAll();
    const liveTicker = window.setInterval(() => {
      fetch("/api/dashboard/live/recent?limit=200")
        .then((r) => (r.ok ? r.json() : { rows: [] }))
        .then((j) => setRows(j.rows ?? []))
        .catch(() => {});
    }, POLL_LIVE_MS);
    const kpiTicker = window.setInterval(() => {
      loadAll();
    }, POLL_KPI_MS);
    return () => {
      alive = false;
      window.clearInterval(liveTicker);
      window.clearInterval(kpiTicker);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === "/" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (e.key === "Escape") {
        setPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <ConstellationField className="opacity-30 constellation" />

      <main className="layer-content min-h-screen px-4 md:px-8 py-8 max-w-[1400px] mx-auto">
        <Header onOpenPalette={() => setPaletteOpen(true)} />

        {error && (
          <div className="glass-strong rounded-xl p-4 mb-6 text-sm text-text-quaternary font-mono">
            upstream error: {error}
          </div>
        )}

        {loading ? (
          <LoadingSkeleton />
        ) : !snap ? (
          <EmptyState />
        ) : (
          <>
            <KpiStrip snap={snap} />
            <div className="mt-6">
              <ChartsPanel history={history} snap={snap} />
            </div>
          </>
        )}

        <LiveGrid rows={rows} />
      </main>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        rows={rows}
        snap={snap}
      />
    </>
  );
}

function Header({ onOpenPalette }: { onOpenPalette: () => void }) {
  return (
    <header className="flex items-center justify-between mb-8">
      <Link
        to="/"
        className="flex items-center gap-3 text-text-secondary hover:text-text-primary transition-colors"
      >
        <Logo />
        <span
          className="text-text-primary tracking-[-0.01em]"
          style={{ fontWeight: 510 }}
        >
          Empire OS
        </span>
        <span className="text-text-quaternary text-xs font-mono">
          / Command Centre
        </span>
      </Link>
      <nav className="flex items-center gap-2 text-xs font-mono tracking-wider">
        <button
          type="button"
          onClick={onOpenPalette}
          className="px-3 py-1.5 rounded-lg glass text-text-secondary hover:text-text-primary transition-colors flex items-center gap-2"
        >
          <span>Search</span>
          <kbd className="px-1.5 py-0.5 rounded bg-white/5 text-text-quaternary text-[10px]">
            ⌘K
          </kbd>
        </button>
        <span className="flex items-center gap-2 px-3 py-1.5 rounded-lg glass-brand text-text-secondary">
          <span className="h-1.5 w-1.5 rounded-full bg-success-bright animate-twinkle" />
          LIVE
        </span>
      </nav>
    </header>
  );
}

function Logo() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <circle cx="6" cy="6" r="1.5" fill="var(--color-brand-accent)" />
      <circle cx="18" cy="6" r="1.5" fill="var(--color-brand-accent)" />
      <circle cx="12" cy="12" r="1.5" fill="var(--color-text-primary)" />
      <circle cx="6" cy="18" r="1.5" fill="var(--color-brand-accent)" />
      <circle cx="18" cy="18" r="1.5" fill="var(--color-brand-accent)" />
      <path
        d="M6 6 L18 18 M6 18 L18 6 M6 6 L12 12 M18 6 L12 12 M6 18 L12 12 M18 18 L12 12"
        stroke="rgba(255,255,255,0.18)"
        strokeWidth="0.8"
      />
    </svg>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="glass rounded-2xl p-5">
            <Skeleton width={80} height={10} baseColor="rgba(255,255,255,0.05)" highlightColor="rgba(255,255,255,0.1)" />
            <Skeleton width={120} height={32} className="mt-3" baseColor="rgba(255,255,255,0.05)" highlightColor="rgba(255,255,255,0.1)" />
          </div>
        ))}
      </div>
      <Skeleton width="100%" height={240} baseColor="rgba(255,255,255,0.05)" highlightColor="rgba(255,255,255,0.1)" />
    </div>
  );
}

function EmptyState() {
  return (
    <div className="glass-strong rounded-2xl p-10 text-center">
      <p className="text-text-tertiary text-sm font-mono">
        No daily_revenue_snapshots row yet. The engine has not run for a full day.
      </p>
      <p className="text-text-quaternary text-xs font-mono mt-2">
        The 06:00 daily brief worker will produce one tomorrow morning.
      </p>
    </div>
  );
}

function KpiStrip({ snap }: { snap: Snapshot }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <KpiCard label="Gross today" value={snap.gross_cents} kind="gross" />
      <KpiCard label="Settled" value={snap.settled_cents} kind="settled" />
      <KpiCard label="Outstanding" value={snap.outstanding_cents} kind="pending" />
      <KpiCard label="Net (after fees)" value={snap.net_cents} kind="net" accent="brand" />
    </div>
  );
}

type KpiKind = "gross" | "settled" | "pending" | "net";

function KpiCard({
  label,
  value,
  kind,
  accent,
}: {
  label: string;
  value: number;
  kind: KpiKind;
  accent?: "brand";
}) {
  const colorClass =
    accent === "brand"
      ? "text-[color:var(--color-brand-accent)]"
      : "text-text-primary";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="glass rounded-2xl p-5"
    >
      <p className="text-text-quaternary text-xs font-mono tracking-widest uppercase mb-3">
        {label}
      </p>
      <AnimatedNumber cents={value} className={`text-3xl ${colorClass}`} />
      <p className="text-text-quaternary text-xs font-mono mt-2 tracking-wider">
        {kind}
      </p>
    </motion.div>
  );
}

function AnimatedNumber({
  cents,
  className,
}: {
  cents: number;
  className?: string;
}) {
  const fmt = (n: number) =>
    `$${(n / 100).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  const [shown, setShown] = useState(cents);

  useEffect(() => {
    const target = cents;
    const start = shown;
    const delta = target - start;
    if (delta === 0) return;
    const t0 = performance.now();
    const dur = 800;
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(start + delta * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [cents]);

  return (
    <motion.p
      className={`tracking-[-0.02em] tabular-nums ${className ?? ""}`}
      style={{ fontWeight: 510 }}
    >
      {fmt(shown)}
    </motion.p>
  );
}

function LiveGrid({ rows }: { rows: SettlementRow[] }) {
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 44,
    overscan: 8,
  });

  return (
    <section className="mt-10">
      <div className="flex items-center justify-between mb-3">
        <h2
          className="text-text-secondary font-light tracking-[-0.01em] text-xl"
          style={{ fontWeight: 510 }}
        >
          Live settlements
        </h2>
        <span className="text-text-quaternary text-xs font-mono">
          updated every 5s · {rows.length} rows · virtualized
        </span>
      </div>

      <div className="glass rounded-2xl overflow-hidden">
        <div className="grid grid-cols-12 px-4 py-3 text-text-quaternary text-xs font-mono tracking-widest uppercase border-b border-white/5">
          <div className="col-span-3">Time</div>
          <div className="col-span-3">Niche</div>
          <div className="col-span-2">Seller</div>
          <div className="col-span-2">Status</div>
          <div className="col-span-2 text-right">Amount</div>
        </div>
        {rows.length === 0 ? (
          <div className="px-4 py-8 text-text-tertiary text-sm text-center font-mono">
            No settlements yet. Engine has been running for less than a day,
            or the seeded settlements have all been flushed by re-runs.
          </div>
        ) : (
          <div
            ref={parentRef}
            className="overflow-auto"
            style={{ maxHeight: 480 }}
          >
            <div
              style={{
                height: `${virtualizer.getTotalSize()}px`,
                width: "100%",
                position: "relative",
              }}
            >
              {virtualizer.getVirtualItems().map((vRow) => {
                const r = rows[vRow.index];
                return (
                  <div
                    key={r.id}
                    data-index={vRow.index}
                    ref={virtualizer.measureElement}
                    className="absolute top-0 left-0 w-full grid grid-cols-12 px-4 py-3 text-sm border-b border-white/[0.03] hover:bg-white/[0.025] transition-colors font-mono items-center"
                    style={{ transform: `translateY(${vRow.start}px)` }}
                  >
                    <div className="col-span-3 text-text-secondary tabular-nums">
                      {r.occurred_at.slice(0, 19).replace("T", " ")}
                    </div>
                    <div className="col-span-3 text-text-primary">{r.niche}</div>
                    <div className="col-span-2 text-text-tertiary truncate">
                      {r.seller_id}
                    </div>
                    <div className="col-span-2">
                      <StatusPill status={r.status} />
                    </div>
                    <div className="col-span-2 text-right text-text-primary tabular-nums">
                      ${(r.amount_cents / 100).toFixed(2)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function StatusPill({ status }: { status: string }) {
  const palette: Record<string, string> = {
    settled: "bg-success/15 text-success border-success/30",
    pending: "bg-brand-accent/15 text-brand-accent border-brand-accent/30",
    reversed: "bg-red-500/15 text-red-300 border-red-500/30",
    voided: "bg-text-quaternary/15 text-text-quaternary border-white/10",
    disputed: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  };
  const cls = palette[status] ?? palette.pending;
  return (
    <span
      className={`inline-block px-2 py-0.5 rounded border text-xs font-mono ${cls}`}
    >
      {status}
    </span>
  );
}

function CommandPalette({
  open,
  onClose,
  rows,
  snap,
}: {
  open: boolean;
  onClose: () => void;
  rows: SettlementRow[];
  snap: Snapshot | null;
}) {
  const [query, setQuery] = useState("");

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filtered = q
    ? rows.filter(
        (r) =>
          r.id.toLowerCase().includes(q) ||
          r.niche.toLowerCase().includes(q) ||
          r.seller_id.toLowerCase().includes(q) ||
          r.status.toLowerCase().includes(q),
      )
    : rows;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-24 px-4"
      style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)" }}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: -8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.15 }}
        className="w-full max-w-2xl glass-strong rounded-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="Command palette" className="bg-transparent">
          <Command.Input
            value={query}
            onValueChange={setQuery}
            placeholder="Jump to settlement (id, niche, seller, status)…"
            className="w-full bg-transparent px-4 py-3.5 text-text-primary text-sm font-mono placeholder:text-text-quaternary border-b border-white/5 outline-none"
          />
          <Command.List className="max-h-96 overflow-y-auto p-1">
            <Command.Empty className="py-8 text-center text-text-quaternary text-sm font-mono">
              No settlements match.
            </Command.Empty>
            {snap && (
              <Command.Group
                heading="Today's snapshot"
                className="px-2 py-1.5 text-text-quaternary text-[10px] font-mono tracking-widest uppercase"
              >
                <Command.Item
                  value={`snapshot ${snap.snapshot_date} gross ${snap.gross_cents}`}
                  className="px-2 py-1.5 text-sm font-mono text-text-secondary rounded cursor-pointer aria-selected:bg-white/5"
                >
                  <span className="text-text-primary">{snap.snapshot_date}</span>
                  <span className="ml-3">gross ${(snap.gross_cents / 100).toFixed(2)}</span>
                </Command.Item>
              </Command.Group>
            )}
            <Command.Group
              heading="Settlements"
              className="px-2 py-1.5 text-text-quaternary text-[10px] font-mono tracking-widest uppercase"
            >
              {filtered.slice(0, 20).map((r) => (
                <Command.Item
                  key={r.id}
                  value={`${r.id} ${r.niche} ${r.seller_id} ${r.status}`}
                  onSelect={onClose}
                  className="px-2 py-1.5 text-sm font-mono text-text-secondary rounded cursor-pointer aria-selected:bg-white/5 flex items-center justify-between"
                >
                  <span>
                    <span className="text-text-primary">{r.niche}</span>
                    <span className="ml-2 text-text-quaternary">{r.seller_id}</span>
                  </span>
                  <span className="text-text-primary tabular-nums">
                    ${(r.amount_cents / 100).toFixed(2)}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>
        </Command>
      </motion.div>
    </div>
  );
}
