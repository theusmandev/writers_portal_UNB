import { useEffect, useRef } from "react";
import type { GreetingAnimationStyle } from "./types";

interface ParticleCanvasProps {
  style: GreetingAnimationStyle;
  colors: readonly string[];
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  rotation: number;
  rotationSpeed: number;
  tiltPhase: number;
  tiltSpeed: number;
  swayPhase: number;
  color: string;
  alpha: number;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  twinklePhase: number;
  twinkleSpeed: number;
  isStar: boolean;
  color: string;
}

const CONFETTI_DURATION_MS = 4200;
const CONFETTI_FADE_START_MS = 2900;
const SPARKLE_DURATION_MS = 4500;
const SPARKLE_FADE_START_MS = 3100;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function ParticleCanvas({ style, colors }: ParticleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || style === "none" || prefersReducedMotion()) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const palette = colors.length > 0 ? colors : ["#E6C27A", "#C99A5B", "#FAF3E7"];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let viewportW = window.innerWidth;
    let viewportH = window.innerHeight;

    const resize = () => {
      viewportW = window.innerWidth;
      viewportH = window.innerHeight;
      canvas.width = Math.floor(viewportW * dpr);
      canvas.height = Math.floor(viewportH * dpr);
      canvas.style.width = `${viewportW}px`;
      canvas.style.height = `${viewportH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const isMobile = viewportW < 640;

    let confettiParticles: ConfettiParticle[] = [];
    let sparkleParticles: SparkleParticle[] = [];

    if (style === "confetti") {
      const count = isMobile ? 34 : 58;
      confettiParticles = Array.from({ length: count }, (_, i) => {
        const color = palette[i % palette.length] ?? "#E6C27A";
        return {
          x: Math.random() * viewportW,
          y: -16 - Math.random() * Math.min(viewportH * 0.45, 300),
          vx: (Math.random() - 0.5) * 0.9,
          vy: 1.5 + Math.random() * 1.9,
          width: 6 + Math.random() * 5,
          height: 3.5 + Math.random() * 2.5,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.06,
          tiltPhase: Math.random() * Math.PI * 2,
          tiltSpeed: 0.04 + Math.random() * 0.05,
          swayPhase: Math.random() * Math.PI * 2,
          color,
          alpha: 0.72 + Math.random() * 0.25,
        };
      });
    } else if (style === "sparkles") {
      const count = isMobile ? 30 : 50;
      sparkleParticles = Array.from({ length: count }, (_, i) => {
        const color = palette[i % palette.length] ?? "#E6C27A";
        return {
          x: Math.random() * viewportW,
          y: Math.random() * viewportH,
          vx: (Math.random() - 0.5) * 0.25,
          vy: -(0.2 + Math.random() * 0.55),
          radius: 1.6 + Math.random() * 2.4,
          twinklePhase: Math.random() * Math.PI * 2,
          twinkleSpeed: 0.03 + Math.random() * 0.045,
          isStar: i % 3 === 0,
          color,
        };
      });
    }

    const totalDuration = style === "confetti" ? CONFETTI_DURATION_MS : SPARKLE_DURATION_MS;
    const fadeStart = style === "confetti" ? CONFETTI_FADE_START_MS : SPARKLE_FADE_START_MS;

    let rafId = 0;
    let startTime: number | null = null;

    const drawFourPointStar = (cx: number, cy: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 1.9);
      ctx.quadraticCurveTo(cx, cy, cx + r * 1.9, cy);
      ctx.quadraticCurveTo(cx, cy, cx, cy + r * 1.9);
      ctx.quadraticCurveTo(cx, cy, cx - r * 1.9, cy);
      ctx.quadraticCurveTo(cx, cy, cx, cy - r * 1.9);
      ctx.closePath();
      ctx.fill();
    };

    const tick = (timestamp: number) => {
      if (startTime === null) {
        startTime = timestamp;
      }
      const elapsed = timestamp - startTime;

      ctx.clearRect(0, 0, viewportW, viewportH);

      if (elapsed >= totalDuration) {
        ctx.globalAlpha = 1;
        return;
      }

      const globalFade =
        elapsed > fadeStart
          ? Math.max(0, 1 - (elapsed - fadeStart) / (totalDuration - fadeStart))
          : 1;

      if (style === "confetti") {
        for (const p of confettiParticles) {
          p.swayPhase += 0.025;
          p.tiltPhase += p.tiltSpeed;
          p.x += p.vx + Math.sin(p.swayPhase) * 0.45;
          p.y += p.vy;
          p.rotation += p.rotationSpeed;

          if (p.y > viewportH + 24 && elapsed < fadeStart) {
            p.y = -18;
            p.x = Math.random() * viewportW;
          }

          const tiltScale = Math.max(0.22, Math.abs(Math.cos(p.tiltPhase)));
          ctx.save();
          ctx.globalAlpha = p.alpha * globalFade;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.scale(1, tiltScale);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
          ctx.restore();
        }
      } else if (style === "sparkles") {
        for (const s of sparkleParticles) {
          s.twinklePhase += s.twinkleSpeed;
          s.x += s.vx;
          s.y += s.vy;

          if (s.y < -20 && elapsed < fadeStart) {
            s.y = viewportH + 16;
            s.x = Math.random() * viewportW;
          }

          const twinkle = 0.28 + 0.72 * ((Math.sin(s.twinklePhase) + 1) / 2);
          ctx.save();
          ctx.globalAlpha = twinkle * globalFade;
          ctx.fillStyle = s.color;
          if (s.isStar) {
            drawFourPointStar(s.x, s.y, s.radius);
          } else {
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [style, colors]);

  if (typeof window === "undefined" || style === "none" || prefersReducedMotion()) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[2000005]"
    />
  );
}
