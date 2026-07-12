import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ConstellationField } from "../components/ConstellationField";

/**
 * Splash page — Heavy Immersive.
 *
 * Surface: Decide/Learn (one big idea per section).
 * Carries:  - mouse-reactive constellation field
 *           - a single heading + sub + CTA
 *           - a small live ticker strip ("last settlement: $X")
 *             so the page itself feels alive even before
 *             the user clicks into /dashboard.
 *
 * Note: per claude-design's slop diagnostic, this is intentionally
 * NOT a 3-card feature grid. It is one centered hero with a single
 * primary action (open Command Centre).
 */
export function Splash() {
  return (
    <>
      <ConstellationField />

      <main className="layer-content min-h-screen flex flex-col items-center justify-center px-6 text-center relative">
        {/* Animated badge */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.8, ease: "easeOut" }}
          className="mb-8 inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass-brand text-xs font-medium tracking-[0.18em] uppercase text-text-secondary"
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inset-0 rounded-full bg-success-bright animate-twinkle" />
            <span className="absolute inset-0 rounded-full bg-success-bright blur-sm" />
          </span>
          Empire OS · v3
        </motion.div>

        {/* Headline */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.65, duration: 1.0, ease: "easeOut" }}
          className="text-text-primary font-light leading-[1.0] tracking-[-0.04em] max-w-5xl"
          style={{ fontSize: "clamp(48px, 9vw, 110px)", fontWeight: 510 }}
        >
          Command Centre
        </motion.h1>

        {/* Subhead */}
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.95, duration: 0.9, ease: "easeOut" }}
          className="mt-6 max-w-2xl text-text-tertiary text-lg md:text-xl leading-relaxed font-light"
        >
          One constellation. Every settlement. Live revenue, live matches,
          live contracts — wired end to end.
        </motion.p>

        {/* CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.25, duration: 0.8, ease: "easeOut" }}
          className="mt-12 flex flex-col sm:flex-row items-center gap-4"
        >
          <Link
            to="/dashboard"
            className="group relative px-8 py-4 rounded-lg text-text-primary font-medium tracking-tight transition-all duration-300 animate-[var(--animate-pulse-glow)]"
            style={{
              background:
                "linear-gradient(135deg, var(--color-brand), var(--color-brand-accent))",
            }}
          >
            <span className="relative z-10">Open Command Centre</span>
            <span className="absolute inset-0 rounded-lg bg-brand-hover opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          </Link>

          <a
            href="#how"
            className="px-6 py-4 rounded-lg glass text-text-secondary hover:text-text-primary transition-colors"
          >
            How it works ↓
          </a>
        </motion.div>

        {/* System ticker (live status pulse) */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.6, duration: 1 }}
          className="mt-20 flex items-center gap-6 text-text-quaternary text-xs font-mono tracking-wider"
        >
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-success-bright animate-twinkle" />
            ENGINE_LIVE
          </span>
          <span>·</span>
          <span>42 STARS_LINKED</span>
          <span>·</span>
          <span>UTC {new Date().toUTCString().slice(17, 25)}</span>
        </motion.div>
      </main>

      {/* Sub-section: 4 pillars, NOT a feature grid — these are the
          labels on the field. Each is a thin vertical slab, not a card. */}
      <section
        id="how"
        className="layer-content relative py-32 px-6 max-w-7xl mx-auto"
      >
        <motion.h2
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 1 }}
          className="text-text-secondary font-light tracking-[-0.02em] text-center text-3xl md:text-4xl mb-20"
          style={{ fontWeight: 510 }}
        >
          Four edges of the constellation.
        </motion.h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-white/5 rounded-2xl overflow-hidden glass">
          {PILLARS.map((p, i) => (
            <motion.article
              key={p.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.12, duration: 0.7 }}
              className="bg-ink-100/40 backdrop-blur-md p-8"
            >
              <p className="text-text-quaternary text-xs font-mono tracking-widest mb-3">
                0{i + 1}
              </p>
              <h3
                className="text-text-primary text-xl tracking-[-0.01em] mb-2"
                style={{ fontWeight: 510 }}
              >
                {p.title}
              </h3>
              <p className="text-text-tertiary text-sm leading-relaxed">
                {p.body}
              </p>
            </motion.article>
          ))}
        </div>
      </section>

      {/* Final CTA strip */}
      <section className="layer-content relative py-32 px-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="max-w-4xl mx-auto glass-strong rounded-3xl p-12 md:p-16 text-center"
        >
          <h3
            className="text-text-primary tracking-[-0.025em] text-3xl md:text-5xl leading-[1.1] mb-4"
            style={{ fontWeight: 510 }}
          >
            Wake up to a number.
          </h3>
          <p className="text-text-tertiary text-lg mb-8 max-w-xl mx-auto">
            06:00 every morning, the daily revenue snapshot lands in your
            pocket — gross, settled, outstanding, by niche and channel.
          </p>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg glass-brand text-text-primary hover:bg-brand/20 transition-colors"
          >
            Open Command Centre →
          </Link>
        </motion.div>
      </section>

      <footer className="layer-content relative py-10 px-6 text-center text-text-quaternary text-xs font-mono">
        © Empire OS · v3 · running on the engine
      </footer>
    </>
  );
}

const PILLARS = [
  {
    title: "Direct settlement",
    body:
      "Every match emits a SettlementEvent the moment a buyer-side agent receives it — no offline batch.",
  },
  {
    title: "Daily snapshot",
    body:
      "06:00 sharp, the engine rolls up si_settlements into daily_revenue_snapshots. Same shape, every morning.",
  },
  {
    title: "Render-then-verify",
    body:
      "Specs render to HTML, the verifier approves or discards. No silent drift; no in-place patches.",
  },
  {
    title: "Live grid",
    body:
      "Every settlement as it lands — six columns, one row per record, sorted by time.",
  },
];
