"use client";

import { useEffect, useRef } from "react";

export type GlobeMarker = { name: string; lat: number; lon: number; label?: boolean };

type Props = {
  markers: GlobeMarker[];
  /** Index of the marker that all arcs start from. */
  hub?: number;
  /** Initial centre of the view. */
  focus?: { lat: number; lon: number };
  /** >1 zooms in past the canvas edge (edges fade via a radial mask). */
  zoom?: number;
  className?: string;
  ariaLabel: string;
};

const DEG = Math.PI / 180;

/** Evenly spaced points on a unit sphere (Fibonacci lattice), as [lat, lon] radians. */
function fibonacciSphere(n: number): [number, number][] {
  const pts: [number, number][] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    pts.push([Math.asin(y), (i * golden) % (2 * Math.PI)]);
  }
  return pts;
}

function toVec(lat: number, lon: number): [number, number, number] {
  return [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
}

/** Spherical interpolation between two unit vectors. */
function slerp(a: number[], b: number[], t: number): [number, number, number] {
  const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const omega = Math.acos(dot);
  if (omega < 1e-6) return [a[0], a[1], a[2]];
  const s = Math.sin(omega);
  const k1 = Math.sin((1 - t) * omega) / s;
  const k2 = Math.sin(t * omega) / s;
  return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];
}

/**
 * Interactive dotted globe drawn on a 2D canvas (no WebGL dependency).
 * Drag to rotate; auto-rotates gently; pauses off-screen; honours reduced motion.
 */
export function DotGlobe({ markers, hub = 0, focus = { lat: 20, lon: 78 }, zoom = 1, className, ariaLabel }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const css = getComputedStyle(document.documentElement);
    const brand = css.getPropertyValue("--brand").trim() || "#0b3d91";
    const accent = css.getPropertyValue("--accent").trim() || "#10a37f";
    const ink = css.getPropertyValue("--foreground").trim() || "#0f172a";
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fontFamily = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";

    const dots = fibonacciSphere(Math.round((window.innerWidth < 640 ? 900 : 1500) * zoom * zoom));
    const markerVecs = markers.map((m) => toVec(m.lat * DEG, m.lon * DEG));
    // Pre-compute raised great-circle arcs from the hub to every other marker.
    const arcs = markerVecs
      .map((v, i) => ({ v, i }))
      .filter(({ i }) => i !== hub)
      .map(({ v }) =>
        Array.from({ length: 33 }, (_, s) => {
          const t = s / 32;
          const p = slerp(markerVecs[hub], v, t);
          const lift = 1 + 0.12 * Math.sin(Math.PI * t);
          return [p[0] * lift, p[1] * lift, p[2] * lift] as [number, number, number];
        }),
      );

    let rotY = -focus.lon * DEG; // longitude offset
    let rotX = focus.lat * DEG; // tilt
    let velY = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let visible = true;
    let raf = 0;
    let w = 0;
    let h = 0;
    let dpr = 1;
    const start = performance.now();
    // Idle sway (radians) around the user's chosen longitude, so India stays in view.
    const sway = (now: number) => (reduceMotion ? 0 : Math.sin((now - start) / 4200) * (0.4 / zoom));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };

    // Rotate a unit vector by the current view (Y axis via longitude offset, then X tilt).
    let viewY = rotY;
    const project = (v: [number, number, number], R: number, cx: number, cy: number) => {
      const cosY = Math.cos(viewY);
      const sinY = Math.sin(viewY);
      const x1 = v[0] * cosY + v[2] * sinY;
      const z1 = -v[0] * sinY + v[2] * cosY;
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const y2 = v[1] * cosX - z1 * sinX;
      const z2 = v[1] * sinX + z1 * cosX;
      return { x: cx + x1 * R, y: cy - y2 * R, z: z2 };
    };

    const draw = (now: number) => {
      const R = Math.min(w, h) * 0.42 * zoom;
      const cx = w / 2;
      const cy = h / 2;
      viewY = rotY + sway(now);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Soft halo
      const halo = ctx.createRadialGradient(cx, cy, R * 0.7, cx, cy, R * 1.25);
      halo.addColorStop(0, `${brand}22`);
      halo.addColorStop(1, `${brand}00`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.25, 0, Math.PI * 2);
      ctx.fill();

      // Sphere shading: lit from the top-left so it reads as a ball, not a disc.
      const shade = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.05, cx, cy, R);
      shade.addColorStop(0, "rgba(255,255,255,0.95)");
      shade.addColorStop(0.55, `${brand}0d`);
      shade.addColorStop(1, `${brand}24`);
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();

      // Rim
      ctx.strokeStyle = `${brand}33`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      // Dots: back hemisphere faint, front bold
      ctx.fillStyle = ink;
      for (const [lat, lon] of dots) {
        const p = project(toVec(lat, lon), R, cx, cy);
        const depth = (p.z + 1) / 2; // 0 back .. 1 front
        ctx.globalAlpha = p.z > 0 ? 0.25 + 0.55 * depth : 0.06;
        const r = p.z > 0 ? 0.6 + 1.1 * depth : 0.6;
        ctx.fillRect(p.x - r / 2, p.y - r / 2, r, r);
      }
      ctx.globalAlpha = 1;

      // Arcs with a travelling pulse
      const phase = reduceMotion ? 0.6 : ((now - start) / 2600) % 1;
      arcs.forEach((arc, ai) => {
        const pts = arc.map((v) => project(v, R, cx, cy));
        ctx.lineWidth = 1.4;
        for (let s = 1; s < pts.length; s++) {
          const a = pts[s - 1];
          const b = pts[s];
          if (a.z < -0.05 || b.z < -0.05) continue;
          ctx.strokeStyle = `${accent}66`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        const pulseT = (phase + ai * 0.17) % 1;
        const head = pts[Math.floor(pulseT * (pts.length - 1))];
        if (head.z > -0.05) {
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.arc(head.x, head.y, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Markers + labels
      ctx.font = `600 11px ${fontFamily}`;
      markerVecs.forEach((v, i) => {
        const p = project(v, R, cx, cy);
        if (p.z <= 0) return;
        const isHub = i === hub;
        ctx.fillStyle = isHub ? accent : brand;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, isHub ? 5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (isHub && !reduceMotion) {
          const ring = ((now - start) / 1600) % 1;
          ctx.strokeStyle = accent;
          ctx.globalAlpha = 1 - ring;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5 + ring * 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        if (markers[i].label) {
          const text = markers[i].name;
          const tw = ctx.measureText(text).width;
          // Put the label on the outward side of the marker to avoid overlaps.
          const lx = p.x < cx - 4 ? p.x - 8 - tw : p.x + 8;
          const ly = p.y - 8;
          ctx.fillStyle = "rgba(255,255,255,0.9)";
          ctx.beginPath();
          ctx.roundRect(lx - 4, ly - 11, tw + 8, 16, 8);
          ctx.fill();
          ctx.fillStyle = ink;
          ctx.fillText(text, lx, ly + 1);
        }
      });
    };

    const tick = (now: number) => {
      if (!dragging) {
        // Drag momentum that eases out.
        rotY += velY;
        velY *= 0.94;
      }
      draw(now);
      raf = visible ? requestAnimationFrame(tick) : 0;
    };

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = "grabbing";
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      rotY += dx * 0.005;
      // Cap release momentum so a fast flick can't spin the globe wildly.
      velY = Math.max(-0.04, Math.min(0.04, dx * 0.005));
      rotX = Math.max(-1.1, Math.min(1.1, rotX + dy * 0.005));
      if (!raf) draw(performance.now());
    };
    const onUp = () => {
      dragging = false;
      canvas.style.cursor = "grab";
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      draw(performance.now());
    });
    ro.observe(canvas);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && !document.hidden;
      if (visible && !raf) raf = requestAnimationFrame(tick);
    });
    io.observe(canvas);

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
  }, [markers, hub, focus, zoom]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={ariaLabel}
      className={`block h-full w-full cursor-grab select-none touch-pan-y ${className ?? ""}`}
    />
  );
}
