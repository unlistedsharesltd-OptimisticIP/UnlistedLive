"use client";

import { useEffect, useRef } from "react";

/**
 * Perspective grid of dots rippling like a surface — decorative, aria-hidden.
 * Pauses off-screen; renders a single still frame for reduced motion.
 */
export function DotWave({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const css = getComputedStyle(document.documentElement);
    const brand = css.getPropertyValue("--brand").trim() || "#0b3d91";
    const accent = css.getPropertyValue("--accent").trim() || "#10a37f";
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let visible = true;
    const COLS = window.innerWidth < 640 ? 36 : 64;
    const ROWS = 18;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };

    const draw = (now: number) => {
      const t = now / 1400;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const horizon = h * 0.12;
      for (let r = 0; r < ROWS; r++) {
        const zn = r / (ROWS - 1); // 0 far .. 1 near
        const persp = 0.35 + zn * 0.65;
        for (let c = 0; c < COLS; c++) {
          const xn = c / (COLS - 1) - 0.5; // -0.5 .. 0.5
          const wave =
            Math.sin(xn * 9 + t + zn * 3) * 0.55 + Math.cos(zn * 7 - t * 0.8 + xn * 4) * 0.45;
          const x = w / 2 + xn * w * 1.15 * persp;
          const y = horizon + zn * (h * 0.7) - wave * 14 * persp;
          const size = 0.8 + persp * 1.8;
          ctx.globalAlpha = 0.15 + zn * 0.6;
          ctx.fillStyle = wave > 0.75 ? accent : brand;
          ctx.beginPath();
          ctx.arc(x, y, size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      draw(now);
      raf = visible && !reduceMotion ? requestAnimationFrame(tick) : 0;
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      draw(performance.now());
    });
    ro.observe(canvas);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf && !reduceMotion) raf = requestAnimationFrame(tick);
    });
    io.observe(canvas);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className={`block h-full w-full ${className ?? ""}`} />;
}
