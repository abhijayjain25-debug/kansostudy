import React, { useEffect, useRef } from "react";

interface Flake {
  x: number;
  y: number;
  r: number;
  speed: number;
  drift: number;
  alpha: number;
  phase: number;
}

export const Snowfall: React.FC<{ enabled: boolean }> = ({ enabled }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let raf = 0;
    let lastDraw = 0;
    let running = !document.hidden;
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const flakes: Flake[] = Array.from({ length: 34 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.0 + Math.random() * 1.9,
      speed: 0.45 + Math.random() * 0.85,
      drift: (Math.random() - 0.5) * 0.4,
      alpha: 0.16 + Math.random() * 0.4,
      phase: Math.random() * Math.PI * 2,
    }));

    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };

    const draw = (t: number) => {
      if (!running) {
        raf = 0;
        return;
      }
      // Cap at ~24 FPS — silky gentle snow at a fraction of the GPU/CPU cost
      if (t - lastDraw >= 40) {
        lastDraw = t;
        ctx.clearRect(0, 0, w, h);
        for (const f of flakes) {
          f.y += f.speed;
          f.x += f.drift + Math.sin(t * 0.0007 + f.phase) * 0.28;
          if (f.y > h + 8) {
            f.y = -8;
            f.x = Math.random() * w;
          }
          if (f.x > w + 8) f.x = -8;
          if (f.x < -8) f.x = w + 8;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(218, 238, 255, ${f.alpha})`;
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(draw);
    };

    const syncVisibility = () => {
      const shouldRun = !document.hidden && document.hasFocus();
      if (shouldRun && !running) {
        running = true;
        lastDraw = 0;
        if (!raf) raf = requestAnimationFrame(draw);
      } else if (!shouldRun && running) {
        running = false;
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      }
    };

    running = !document.hidden && document.hasFocus();
    if (running) raf = requestAnimationFrame(draw);

    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", syncVisibility);
    window.addEventListener("focus", syncVisibility);
    window.addEventListener("blur", syncVisibility);

    return () => {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", syncVisibility);
      window.removeEventListener("focus", syncVisibility);
      window.removeEventListener("blur", syncVisibility);
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <canvas
      ref={ref}
      className="fixed inset-0 pointer-events-none z-[2]"
      aria-hidden="true"
    />
  );
};
