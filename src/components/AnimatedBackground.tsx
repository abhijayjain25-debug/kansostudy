import React, { useEffect, useRef } from "react";

export const AnimatedBackground: React.FC<{ variant: string }> = ({ variant }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (
      variant !== "anim_aurora" &&
      variant !== "anim_rain" &&
      variant !== "anim_stars"
    ) {
      return;
    }
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    let raf = 0;
    let lastDraw = 0;
    let running = !document.hidden && document.hasFocus();
    // Render at 0.75x resolution for silky soft ambient visuals at ~45% fewer pixels!
    const scale = 0.75;
    let w = (canvas.width = Math.max(320, Math.floor(window.innerWidth * scale)));
    let h = (canvas.height = Math.max(200, Math.floor(window.innerHeight * scale)));

    let baseGrad = ctx.createLinearGradient(0, 0, 0, h);
    const rebuildGrads = () => {
      baseGrad = ctx.createLinearGradient(0, 0, 0, h);
      if (variant === "anim_aurora") {
        baseGrad.addColorStop(0, "#050B16");
        baseGrad.addColorStop(1, "#080D15");
      } else {
        baseGrad.addColorStop(0, "#070C14");
        baseGrad.addColorStop(1, "#0B1320");
      }
    };
    rebuildGrads();

    const onResize = () => {
      w = canvas.width = Math.max(320, Math.floor(window.innerWidth * scale));
      h = canvas.height = Math.max(200, Math.floor(window.innerHeight * scale));
      rebuildGrads();
    };

    const drops = Array.from({ length: 65 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      len: 12 + Math.random() * 18,
      speed: 7 + Math.random() * 7,
      alpha: 0.1 + Math.random() * 0.22,
    }));

    const stars = Array.from({ length: 75 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.7 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      speed: 0.4 + Math.random() * 1.2,
    }));

    const draw = (t: number) => {
      if (!running) {
        raf = 0;
        return;
      }
      // Cap at ~24 FPS — calm ambient backgrounds never need 60fps
      if (t - lastDraw >= 40) {
        lastDraw = t;
        if (variant === "anim_aurora") {
          ctx.fillStyle = baseGrad;
          ctx.fillRect(0, 0, w, h);

          const ribbons = [
            { y: h * 0.28, amp: 38, freq: 0.0028, spd: 0.00035, color: "rgba(124,196,250,0.20)", blur: 70 },
            { y: h * 0.37, amp: 48, freq: 0.0022, spd: -0.00028, color: "rgba(124,224,195,0.14)", blur: 84 },
            { y: h * 0.45, amp: 32, freq: 0.0032, spd: 0.00042, color: "rgba(139,152,255,0.12)", blur: 75 },
          ];
          for (const rb of ribbons) {
            ctx.beginPath();
            ctx.moveTo(0, h);
            for (let x = 0; x <= w; x += 36) {
              const y =
                rb.y +
                Math.sin(x * rb.freq + t * rb.spd) * rb.amp +
                Math.cos(x * rb.freq * 0.6 - t * rb.spd * 1.3) * (rb.amp * 0.45);
              ctx.lineTo(x, y);
            }
            ctx.lineTo(w, 0);
            ctx.lineTo(0, 0);
            ctx.closePath();
            const g = ctx.createLinearGradient(0, rb.y - rb.blur, 0, rb.y + rb.blur);
            g.addColorStop(0, "transparent");
            g.addColorStop(0.5, rb.color);
            g.addColorStop(1, "transparent");
            ctx.fillStyle = g;
            ctx.fill();
          }
        } else if (variant === "anim_rain") {
          ctx.fillStyle = baseGrad;
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = "#B8E1FF";
          ctx.lineWidth = 1.0;
          for (const d of drops) {
            d.y += d.speed;
            d.x -= d.speed * 0.12;
            if (d.y > h + 24) {
              d.y = -24;
              d.x = Math.random() * (w + 90);
            }
            ctx.globalAlpha = d.alpha;
            ctx.beginPath();
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(d.x - d.len * 0.12, d.y + d.len);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        } else if (variant === "anim_stars") {
          ctx.fillStyle = "#06090F";
          ctx.fillRect(0, 0, w, h);
          for (const s of stars) {
            const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 0.0015 * s.speed + s.phase));
            ctx.globalAlpha = tw;
            ctx.fillStyle = s.r > 1.4 ? "#BAE6FF" : "#FFFFFF";
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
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
  }, [variant]);

  if (variant !== "anim_aurora" && variant !== "anim_rain" && variant !== "anim_stars") {
    return null;
  }

  return (
    <canvas
      ref={ref}
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    />
  );
};
