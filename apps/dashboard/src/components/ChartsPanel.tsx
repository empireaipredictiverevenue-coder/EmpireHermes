/* eslint-disable react-hooks/exhaustive-deps */
import { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Snapshot } from "../lib/types";

/**
 * Charts panel — two Recharts widgets, 30-day gross area chart
 * + by-niche bar chart. Recharts handles the responsive sizing,
 * the tooltips, and the gradients via the same Linear palette
 * tokens the rest of the page uses.
 *
 * Why Recharts: the hand-rolled SVG sparkline is fine for one
 * inline chart but breaks at 4+ visualizations, breaks on
 * resize, and the tooltips fight the design system. Recharts
 * ships typed, accessible-by-default, and renders through
 * the same Tailwind v4 tokens via CSS custom properties.
 */

const fmtDollars = (v: number) =>
  `$${(v / 100).toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;

const CHANNEL_PALETTE = [
  "var(--color-brand-accent)",
  "var(--color-success-bright)",
  "var(--color-brand-hover)",
  "var(--color-star-warm)",
  "var(--color-brand-security)",
  "#9b8cff",
  "#5e6ad2",
];

export function ChartsPanel({
  history,
  snap,
}: {
  history: Snapshot[];
  snap: Snapshot | null;
}) {
  const series = useMemo(
    () =>
      history.map((p) => ({
        date: p.snapshot_date.slice(5), // "MM-DD"
        gross: p.gross_cents,
        settled: p.settled_cents,
        net: p.net_cents,
      })),
    [history],
  );

  const nicheData = useMemo(() => {
    if (!snap) return [];
    return Object.entries(snap.by_niche)
      .map(([name, cents]) => ({ name, dollars: cents / 100 }))
      .sort((a, b) => b.dollars - a.dollars);
  }, [snap]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="glass rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <p className="text-text-quaternary text-xs font-mono tracking-widest uppercase">
            30-day gross
          </p>
          <p className="text-text-tertiary text-xs font-mono">
            {series.length} {series.length === 1 ? "snapshot" : "snapshots"}
          </p>
        </div>
        <div style={{ width: "100%", height: 220 }}>
          <ResponsiveContainer>
            <AreaChart
              data={series}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="grossFill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor="var(--color-brand-accent)"
                    stopOpacity={0.45}
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--color-brand-accent)"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="2 4"
                stroke="rgba(255,255,255,0.05)"
                vertical={false}
              />
              <XAxis
                dataKey="date"
                stroke="rgba(255,255,255,0.3)"
                fontSize={10}
                fontFamily="var(--font-mono)"
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="rgba(255,255,255,0.3)"
                fontSize={10}
                fontFamily="var(--font-mono)"
                tickFormatter={fmtDollars}
                width={50}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  background: "rgba(15, 16, 17, 0.95)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: 8,
                  fontFamily: "var(--font-mono)",
                  fontSize: 12,
                  color: "var(--color-text-primary)",
                  backdropFilter: "blur(20px)",
                }}
                labelStyle={{ color: "var(--color-text-tertiary)" }}
                formatter={(v: number) => [fmtDollars(v), "gross"]}
              />
              <Area
                type="monotone"
                dataKey="gross"
                stroke="var(--color-brand-accent)"
                strokeWidth={1.5}
                fill="url(#grossFill)"
                isAnimationActive
                animationDuration={1200}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="glass rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <p className="text-text-quaternary text-xs font-mono tracking-widest uppercase">
            By niche (today)
          </p>
          <p className="text-text-tertiary text-xs font-mono">
            {nicheData.length} {nicheData.length === 1 ? "niche" : "niches"}
          </p>
        </div>
        <div style={{ width: "100%", height: 220 }}>
          {nicheData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-text-tertiary text-sm font-mono">
              No niche data yet.
            </div>
          ) : (
            <ResponsiveContainer>
              <BarChart
                data={nicheData}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="2 4"
                  stroke="rgba(255,255,255,0.05)"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  stroke="rgba(255,255,255,0.3)"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="rgba(255,255,255,0.3)"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  tickFormatter={fmtDollars}
                  width={50}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    background: "rgba(15, 16, 17, 0.95)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    borderRadius: 8,
                    fontFamily: "var(--font-mono)",
                    fontSize: 12,
                    color: "var(--color-text-primary)",
                    backdropFilter: "blur(20px)",
                  }}
                  labelStyle={{ color: "var(--color-text-tertiary)" }}
                  formatter={(v: number) => [`$${v.toFixed(2)}`, "gross"]}
                />
                <Bar
                  dataKey="dollars"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive
                  animationDuration={1000}
                >
                  {nicheData.map((_, i) => (
                    <Cell
                      key={i}
                      fill={
                        CHANNEL_PALETTE[i % CHANNEL_PALETTE.length]
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
