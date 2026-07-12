/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useRef } from "react";

/**
 * Interactive constellation field — three layers of stars +
 * draw-distance lines between near neighbors + mouse repulsion
 * + parallax drift. The page loads with a brief fade-in so the
 * network "comes alive" rather than appearing all at once.
 *
 * Performance knobs:
 *  - layers: 3 (back, mid, front)
 *  - back layer  : 60 stars,  slow drift, no lines
 *  - mid layer   : 120 stars, moderate drift, lines to neighbors
 *  - front layer : 0 stars (the mouse cursor IS the front layer;
 *                   connecting it to nearby mid stars is the wow)
 *  - mouse linkage: ~30 ms cooldown between repulsion updates
 *
 * Reduced-motion: we still render but skip drift + pulse.
 */

interface Star {
  x: number;
  y: number;
  z: number; // 0..1, controls brightness and size
  vx: number;
  vy: number;
}

interface Props {
  className?: string;
}

const STAR_COLORS = {
  back: "rgba(230, 240, 255, 0.55)",
  mid: "rgba(255, 255, 255, 0.85)",
  front: "rgba(255, 217, 168, 1)",
};

export function ConstellationField({ className = "constellation" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let last = performance.now();

    // ---- sizing ---------------------------------------------------------
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    // ---- stars ----------------------------------------------------------
    const backStars: Star[] = Array.from({ length: 60 }, () => mkStar(0.2));
    const midStars: Star[] = Array.from({ length: 120 }, () => mkStar(0.6));

    // ---- mouse ----------------------------------------------------------
    const mouse = { x: -1000, y: -1000, active: false, energy: 0 };

    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
      mouse.energy = 1;
    };
    const onLeave = () => {
      mouse.active = false;
      mouse.x = -1000;
      mouse.y = -1000;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerleave", onLeave);

    // ---- tick -----------------------------------------------------------
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Soft indigo vignette pulsed over the background to give
      // the field "depth" without overdrawing.
      const grd = ctx.createRadialGradient(
        canvas.width / 4,
        canvas.height / 4,
        0,
        canvas.width / 2,
        canvas.height / 2,
        Math.max(canvas.width, canvas.height) / 1.2,
      );
      grd.addColorStop(0, "rgba(94, 106, 210, 0.03)");
      grd.addColorStop(0.5, "rgba(94, 106, 210, 0.012)");
      grd.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      mouse.energy *= 0.985;

      // ---- back layer ---------------------------------------------------
      for (const s of backStars) {
        if (!reduced.current) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          wrapStar(s);
        }
        drawStar(ctx, s, 0.7, STAR_COLORS.back);
      }

      // ---- mid layer ----------------------------------------------------
      // Mid stars drift and connect to neighbors within 110 px.
      const linkDist = 110;

      // Repulsion from mouse for mid stars (push outward, falloff).
      if (mouse.active) {
        for (const s of midStars) {
          const dx = s.x - mouse.x;
          const dy = s.y - mouse.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 250 * 250) {
            const d = Math.sqrt(d2) || 1;
            const force = (1 - d / 250) * 90 * mouse.energy;
            s.x += (dx / d) * force * dt;
            s.y += (dy / d) * force * dt;
          }
        }
      }

      // Mouse-to-stars: pull close stars toward the cursor so the
      // mouse "lights up" nearby nodes.
      if (mouse.active && mouse.energy > 0.05) {
        for (const s of midStars) {
          const dx = mouse.x - s.x;
          const dy = mouse.y - s.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 200 * 200) {
            const d = Math.sqrt(d2) || 1;
            const pull = (1 - d / 200) * 6 * mouse.energy * dt;
            s.x += (dx / d) * pull;
            s.y += (dy / d) * pull;
          }
        }
      }

      // Drift + edges.
      for (const s of midStars) {
        if (!reduced.current) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          wrapStar(s);
        }
      }

      // Lines first (so stars overlay them).
      ctx.lineWidth = 0.7;
      for (let i = 0; i < midStars.length; i++) {
        const a = midStars[i];
        for (let j = i + 1; j < midStars.length; j++) {
          const b = midStars[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          const limit = linkDist * linkDist;
          if (d2 > limit) continue;
          const d = Math.sqrt(d2) || 1;
          const fade = 1 - d / linkDist;
          ctx.strokeStyle = `rgba(120, 130, 200, ${fade * 0.35})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      // Mouse-to-near-stars line.
      if (mouse.active && mouse.energy > 0.05) {
        ctx.lineWidth = 1.2;
        for (const s of midStars) {
          const dx = mouse.x - s.x;
          const dy = mouse.y - s.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          if (d < 180) {
            const fade = 1 - d / 180;
            ctx.strokeStyle = `rgba(113, 112, 255, ${fade * 0.55 * mouse.energy})`;
            ctx.beginPath();
            ctx.moveTo(mouse.x, mouse.y);
            ctx.lineTo(s.x, s.y);
            ctx.stroke();
          }
        }
      }

      // Stars on top.
      for (const s of midStars) {
        const isHot =
          mouse.active &&
          Math.hypot(s.x - mouse.x, s.y - mouse.y) < 80;
        drawStar(
          ctx,
          s,
          isHot ? 2.0 : 1.4,
          isHot ? STAR_COLORS.front : STAR_COLORS.mid,
        );
      }

      // Mouse cursor halo.
      if (mouse.active) {
        const r = 18 + mouse.energy * 12;
        const grdM = ctx.createRadialGradient(
          mouse.x,
          mouse.y,
          0,
          mouse.x,
          mouse.y,
          r,
        );
        grdM.addColorStop(0, `rgba(255, 217, 168, ${0.6 * mouse.energy})`);
        grdM.addColorStop(1, "rgba(255, 217, 168, 0)");
        ctx.fillStyle = grdM;
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden />;
}

// ---- helpers --------------------------------------------------------------

function mkStar(z: number): Star {
  return {
    x: Math.random() * window.innerWidth,
    y: Math.random() * window.innerHeight,
    z: z + Math.random() * 0.2,
    vx: (Math.random() - 0.5) * 8,
    vy: (Math.random() - 0.5) * 8,
  };
}

function wrapStar(s: Star) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (s.x < -20) s.x += w + 40;
  if (s.x > w + 20) s.x -= w + 40;
  if (s.y < -20) s.y += h + 40;
  if (s.y > h + 20) s.y -= h + 40;
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  s: Star,
  sizeMul: number,
  color: string,
) {
  const r = s.z * sizeMul;
  // Glow halo
  const halo = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 4);
  halo.addColorStop(0, color.replace(/[\d.]+\)$/, "0.5)"));
  halo.addColorStop(1, color.replace(/[\d.]+\)$/, "0)"));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 4, 0, Math.PI * 2);
  ctx.fill();
  // Core dot
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();
}
