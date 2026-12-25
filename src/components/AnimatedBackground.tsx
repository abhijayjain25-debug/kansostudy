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
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", onResize);

    // Rain drops
    const drops = Array.from({ length: 110 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      len: 14 + Math.random() * 24,
      speed: 8 + Math.random() * 8,
      alpha: 0.08 + Math.random() * 0.24,
    }));

    // Twinkling stars
    const stars = Array.from({ length: 120 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.6 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
      speed: 0.4 + Math.random() * 1.2,
    }));

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);

      if (variant === "anim_aurora") {
        // Deep midnight base
        const base = ctx.createLinearGradient(0, 0, 0, h);
        base.addColorStop(0, "#050B16");
        base.addColorStop(1, "#080D15");
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, w, h);

        // Smooth flowing Northern Lights ribbons
        const ribbons = [
          { y: h * 0.28, amp: 52, freq: 0.0022, spd: 0.00035, color: "rgba(124,196,250,0.22)", blur: 90 },
          { y: h * 0.36, amp: 68, freq: 0.0018, spd: -0.00028, color: "rgba(124,224,195,0.16)", blur: 110 },
          { y: h * 0.44, amp: 45, freq: 0.0026, spd: 0.00042, color: "rgba(139,152,255,0.14)", blur: 100 },
        ];
        for (const rb of ribbons) {
          ctx.beginPath();
          ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += 28) {
            const y =
              rb.y +
              Math.sin(x * rb.freq + t * rb.spd) * rb.amp +
              Math.cos(x * rb.freq * 0.6 - t * rb.spd * 1.3) * (rb.amp * 0.5);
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
        // City bokeh glow behind rain streaks
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, "#070C14");
        bg.addColorStop(1, "#0B1320");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const glows = [
          { x: w * 0.22, y: h * 0.72, r: 220, c: "rgba(124,196,250,0.09)" },
          { x: w * 0.74, y: h * 0.68, r: 260, c: "rgba(155,168,255,0.08)" },
          { x: w * 0.5, y: h * 0.85, r: 300, c: "rgba(124,224,195,0.06)" },
        ];
        for (const gl of glows) {
          const rad = ctx.createRadialGradient(gl.x, gl.y, 10, gl.x, gl.y, gl.r);
          rad.addColorStop(0, gl.c);
          rad.addColorStop(1, "transparent");
          ctx.fillStyle = rad;
          ctx.fillRect(gl.x - gl.r, gl.y - gl.r, gl.r * 2, gl.r * 2);
        }

        ctx.strokeStyle = "#B8E1FF";
        ctx.lineWidth = 1.1;
        for (const d of drops) {
          d.y += d.speed;
          d.x -= d.speed * 0.12;
          if (d.y > h + 30) {
            d.y = -30;
            d.x = Math.random() * (w + 120);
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
          ctx.fillStyle = s.r > 1.6 ? "#BAE6FF" : "#FFFFFF";
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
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
