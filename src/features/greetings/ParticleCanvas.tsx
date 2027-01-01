import { useEffect, useRef } from "react";
import type { GreetingAnimationStyle } from "./types";

interface ParticleCanvasProps {
  style: GreetingAnimationStyle;
  colors: readonly string[];
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

type DepthLayer = "far" | "mid" | "near";
type PetalKind = "dust" | "petal" | "foil";
type SparkleKind = "bokeh" | "mote" | "star";

interface CelebrationParticle {
  layer: DepthLayer;
  kind: PetalKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  aspect: number;
  rotation: number;
  spinSpeed: number;
  flipPhase: number;
  flipSpeed: number;
  swayPhase: number;
  swaySpeed: number;
  swayAmp: number;
  depthFactor: number;
  alpha: number;
  curveBias: number;
  rgb: RgbColor;
  hex: string;
}

interface SparkleParticle {
  kind: SparkleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  twinklePhase: number;
  twinkleSpeed: number;
  swayPhase: number;
  swaySpeed: number;
  swayAmp: number;
  baseAlpha: number;
  rgb: RgbColor;
  hex: string;
}

const DEFAULT_PALETTE = ["#F3D9A4", "#DFB363", "#FAF3E7", "#C69043", "#E8C39E"] as const;
const DEFAULT_RGB: RgbColor = { r: 230, g: 194, b: 122 };
const FADE_IN_MS = 450;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function hexToRgb(hex: string): RgbColor {
  const cleaned = hex.trim().replace(/^#/, "");
  if (cleaned.length === 3) {
    const c0 = cleaned.charAt(0);
    const c1 = cleaned.charAt(1);
    const c2 = cleaned.charAt(2);
    const r = Number.parseInt(c0 + c0, 16);
    const g = Number.parseInt(c1 + c1, 16);
    const b = Number.parseInt(c2 + c2, 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return { r, g, b };
    }
  } else if (cleaned.length === 6) {
    const r = Number.parseInt(cleaned.slice(0, 2), 16);
    const g = Number.parseInt(cleaned.slice(2, 4), 16);
    const b = Number.parseInt(cleaned.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return { r, g, b };
    }
  }
  return DEFAULT_RGB;
}

function randBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function pickNearMarginX(viewportW: number): number {
  // Bias 76% of foreground near-layer petals toward left/right flanks to frame the modal card
  const roll = Math.random();
  if (roll < 0.38) {
    return randBetween(-12, viewportW * 0.27);
  }
  if (roll < 0.76) {
    return randBetween(viewportW * 0.73, viewportW + 12);
  }
  return randBetween(viewportW * 0.27, viewportW * 0.73);
}

function createCelebrationParticle(
  index: number,
  total: number,
  viewportW: number,
  viewportH: number,
  palette: ReadonlyArray<{ hex: string; rgb: RgbColor }>,
): CelebrationParticle {
  const farCutoff = Math.round(total * 0.35);
  const midCutoff = Math.round(total * 0.8);

  const layer: DepthLayer = index < farCutoff ? "far" : index < midCutoff ? "mid" : "near";
  const colorEntry = palette[index % palette.length] ?? { hex: "#E6C27A", rgb: DEFAULT_RGB };

  // ~40% start across initial viewport for lush Frame 1; ~60% cascade in from above
  const startsInView = index % 5 < 2;
  const y = startsInView ? randBetween(0, viewportH * 0.96) : randBetween(-260, -10);

  if (layer === "far") {
    const isTinyPetal = index % 3 === 0;
    return {
      layer,
      kind: isTinyPetal ? "petal" : "dust",
      x: randBetween(0, viewportW),
      y,
      vx: randBetween(-8, 8),
      vy: randBetween(26, 48),
      size: isTinyPetal ? randBetween(5.5, 8.2) : randBetween(3.2, 6.2),
      aspect: randBetween(0.55, 0.75),
      rotation: randBetween(0, Math.PI * 2),
      spinSpeed: randBetween(-0.85, 0.85),
      flipPhase: randBetween(0, Math.PI * 2),
      flipSpeed: randBetween(1.2, 2.2),
      swayPhase: randBetween(0, Math.PI * 2),
      swaySpeed: randBetween(1.0, 1.8),
      swayAmp: randBetween(10, 22),
      depthFactor: 0.45,
      alpha: randBetween(0.3, 0.5),
      curveBias: randBetween(-0.14, 0.14),
      rgb: colorEntry.rgb,
      hex: colorEntry.hex,
    };
  }

  if (layer === "mid") {
    const isFoil = index % 3 === 0;
    return {
      layer,
      kind: isFoil ? "foil" : "petal",
      x: randBetween(0, viewportW),
      y,
      vx: randBetween(-12, 12),
      vy: randBetween(48, 84),
      size: isFoil ? randBetween(10.5, 16.5) : randBetween(9.5, 14.5),
      aspect: isFoil ? randBetween(0.34, 0.48) : randBetween(0.58, 0.76),
      rotation: randBetween(0, Math.PI * 2),
      spinSpeed: isFoil ? randBetween(-2.2, 2.2) : randBetween(-1.25, 1.25),
      flipPhase: randBetween(0, Math.PI * 2),
      flipSpeed: isFoil ? randBetween(2.6, 4.4) : randBetween(1.5, 2.7),
      swayPhase: randBetween(0, Math.PI * 2),
      swaySpeed: randBetween(1.2, 2.2),
      swayAmp: randBetween(18, 34),
      depthFactor: 0.82,
      alpha: isFoil ? randBetween(0.62, 0.86) : randBetween(0.56, 0.82),
      curveBias: randBetween(-0.22, 0.22),
      rgb: colorEntry.rgb,
      hex: colorEntry.hex,
    };
  }

  // Near foreground layer: larger lush curved petals framing the modal
  return {
    layer,
    kind: "petal",
    x: pickNearMarginX(viewportW),
    y,
    vx: randBetween(-14, 14),
    vy: randBetween(72, 114),
    size: randBetween(14, 22),
    aspect: randBetween(0.58, 0.74),
    rotation: randBetween(0, Math.PI * 2),
    spinSpeed: randBetween(-1.05, 1.05),
    flipPhase: randBetween(0, Math.PI * 2),
    flipSpeed: randBetween(1.3, 2.3),
    swayPhase: randBetween(0, Math.PI * 2),
    swaySpeed: randBetween(1.1, 1.9),
    swayAmp: randBetween(24, 46),
    depthFactor: 1.15,
    alpha: randBetween(0.65, 0.88),
    curveBias: randBetween(-0.24, 0.24),
    rgb: colorEntry.rgb,
    hex: colorEntry.hex,
  };
}

function createSparkleParticle(
  index: number,
  viewportW: number,
  viewportH: number,
  palette: ReadonlyArray<{ hex: string; rgb: RgbColor }>,
): SparkleParticle {
  const colorEntry = palette[index % palette.length] ?? { hex: "#E6C27A", rgb: DEFAULT_RGB };
  const mod = index % 10;
  const kind: SparkleKind = mod < 3 ? "bokeh" : mod < 6 ? "star" : "mote";

  return {
    kind,
    x: randBetween(0, viewportW),
    y: randBetween(0, viewportH),
    vx: randBetween(-8, 8),
    vy: kind === "bokeh" ? -randBetween(12, 24) : -randBetween(18, 38),
    radius:
      kind === "bokeh"
        ? randBetween(6.5, 16.5)
        : kind === "star"
          ? randBetween(2.2, 3.8)
          : randBetween(1.3, 2.8),
    twinklePhase: randBetween(0, Math.PI * 2),
    twinkleSpeed: kind === "bokeh" ? randBetween(0.9, 1.7) : randBetween(1.6, 3.1),
    swayPhase: randBetween(0, Math.PI * 2),
    swaySpeed: randBetween(0.7, 1.4),
    swayAmp: randBetween(6, 16),
    baseAlpha: kind === "bokeh" ? randBetween(0.24, 0.42) : randBetween(0.55, 0.92),
    rgb: colorEntry.rgb,
    hex: colorEntry.hex,
  };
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

    const rawPalette = colors.length > 0 ? colors : DEFAULT_PALETTE;
    const palette = rawPalette.map((hex) => ({ hex, rgb: hexToRgb(hex) }));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let viewportW = window.innerWidth;
    let viewportH = window.innerHeight;

    const syncCanvasSize = () => {
      viewportW = window.innerWidth;
      viewportH = window.innerHeight;
      canvas.width = Math.floor(viewportW * dpr);
      canvas.height = Math.floor(viewportH * dpr);
      canvas.style.width = `${viewportW}px`;
      canvas.style.height = `${viewportH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncCanvasSize();
    window.addEventListener("resize", syncCanvasSize);

    const isMobile = viewportW < 640;

    let confettiParticles: CelebrationParticle[] = [];
    let sparkleParticles: SparkleParticle[] = [];

    if (style === "confetti") {
      const count = isMobile ? 68 : 116;
      confettiParticles = Array.from({ length: count }, (_, i) =>
        createCelebrationParticle(i, count, viewportW, viewportH, palette),
      );
    } else if (style === "sparkles") {
      const count = isMobile ? 54 : 96;
      sparkleParticles = Array.from({ length: count }, (_, i) =>
        createSparkleParticle(i, viewportW, viewportH, palette),
      );
    }

    const drawOrganicPetal = (p: CelebrationParticle, effectiveAlpha: number) => {
      const flipScale = 0.34 + 0.66 * Math.abs(Math.cos(p.flipPhase));
      const h = p.size;
      const w = p.size * p.aspect;
      const skew = w * p.curveBias;

      ctx.save();
      ctx.globalAlpha = effectiveAlpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.scale(1, flipScale);

      ctx.beginPath();
      ctx.moveTo(0, -h * 0.56);
      ctx.bezierCurveTo(-w * 0.72 + skew, -h * 0.18, -w * 0.52 - skew, h * 0.36, 0, h * 0.56);
      ctx.bezierCurveTo(w * 0.62 - skew, h * 0.32, w * 0.68 + skew, -h * 0.14, 0, -h * 0.56);
      ctx.closePath();

      const grad = ctx.createLinearGradient(-w * 0.4, -h * 0.5, w * 0.4, h * 0.5);
      grad.addColorStop(
        0,
        `rgba(${Math.min(255, p.rgb.r + 36)}, ${Math.min(255, p.rgb.g + 32)}, ${Math.min(255, p.rgb.b + 24)}, 1)`,
      );
      grad.addColorStop(0.55, p.hex);
      grad.addColorStop(
        1,
        `rgba(${Math.max(0, p.rgb.r - 28)}, ${Math.max(0, p.rgb.g - 24)}, ${Math.max(0, p.rgb.b - 18)}, 0.92)`,
      );
      ctx.fillStyle = grad;
      ctx.fill();

      // Delicate upper-edge catchlight
      if (p.layer !== "far") {
        ctx.strokeStyle = "rgba(255, 250, 238, 0.28)";
        ctx.lineWidth = 0.75;
        ctx.stroke();
      }

      ctx.restore();
    };

    const drawTaperedFoil = (p: CelebrationParticle, effectiveAlpha: number) => {
      const flipCos = Math.cos(p.flipPhase);
      const flipScale = 0.22 + 0.78 * Math.abs(flipCos);
      const len = p.size;
      const thick = p.size * p.aspect;
      const curve = thick * 0.55;
      const sheen = Math.pow(Math.max(0, Math.sin(p.flipPhase * 2)), 4) * 0.52;

      ctx.save();
      ctx.globalAlpha = effectiveAlpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.scale(1, flipScale);

      // Curved tapered gold-leaf ribbon strip (never a plain rectangle)
      ctx.beginPath();
      ctx.moveTo(-len * 0.52, -thick * 0.16);
      ctx.quadraticCurveTo(0, -thick * 0.68 - curve, len * 0.52, -thick * 0.1);
      ctx.quadraticCurveTo(len * 0.38, thick * 0.28, len * 0.46, thick * 0.26);
      ctx.quadraticCurveTo(0, thick * 0.62 - curve * 0.4, -len * 0.48, thick * 0.2);
      ctx.closePath();

      ctx.fillStyle = p.hex;
      ctx.fill();

      if (sheen > 0.04) {
        ctx.fillStyle = `rgba(255, 252, 240, ${sheen.toFixed(3)})`;
        ctx.fill();
      }

      ctx.restore();
    };

    const drawSoftBokeh = (
      x: number,
      y: number,
      radius: number,
      rgb: RgbColor,
      effectiveAlpha: number,
    ) => {
      ctx.save();
      ctx.globalAlpha = effectiveAlpha;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
      grad.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.85)`);
      grad.addColorStop(0.45, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.28)`);
      grad.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawFourPointStar = (
      x: number,
      y: number,
      r: number,
      hex: string,
      effectiveAlpha: number,
    ) => {
      const arm = r * 2.15;
      ctx.save();
      ctx.globalAlpha = effectiveAlpha;
      ctx.fillStyle = hex;
      ctx.beginPath();
      ctx.moveTo(x, y - arm);
      ctx.quadraticCurveTo(x, y, x + arm, y);
      ctx.quadraticCurveTo(x, y, x, y + arm);
      ctx.quadraticCurveTo(x, y, x - arm, y);
      ctx.quadraticCurveTo(x, y, x, y - arm);
      ctx.closePath();
      ctx.fill();

      // Bright pin-point core
      ctx.globalAlpha = Math.min(1, effectiveAlpha * 1.15);
      ctx.fillStyle = "#FFFDF6";
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.75, r * 0.36), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    let rafId = 0;
    let lastTimestamp: number | null = null;
    let activeElapsedMs = 0;
    let activeTimeSec = 0;

    const tick = (timestamp: number) => {
      if (document.hidden) {
        rafId = 0;
        lastTimestamp = null;
        return;
      }

      const dt =
        lastTimestamp === null
          ? 1 / 60
          : Math.min(Math.max((timestamp - lastTimestamp) / 1000, 0.001), 0.05);
      lastTimestamp = timestamp;
      activeElapsedMs += dt * 1000;
      activeTimeSec += dt;

      const mountFade = Math.min(1, activeElapsedMs / FADE_IN_MS);

      ctx.clearRect(0, 0, viewportW, viewportH);

      if (style === "confetti") {
        const globalBreeze =
          Math.sin(activeTimeSec * 0.45) * 14 + Math.cos(activeTimeSec * 0.23) * 8;

        for (const p of confettiParticles) {
          p.swayPhase += p.swaySpeed * dt;
          p.flipPhase += p.flipSpeed * dt;
          p.rotation += p.spinSpeed * dt;
          p.x += (p.vx + globalBreeze * p.depthFactor + Math.sin(p.swayPhase) * p.swayAmp) * dt;
          p.y += p.vy * dt;

          // Seamless continuous recycling at bottom
          if (p.y > viewportH + 40) {
            p.y = randBetween(-90, -20);
            p.x = p.layer === "near" ? pickNearMarginX(viewportW) : randBetween(0, viewportW);
            p.vx = randBetween(-12, 12);
            p.swayPhase = randBetween(0, Math.PI * 2);
          }

          // Horizontal wrap so breeze never empties one side
          if (p.x < -44) {
            p.x = viewportW + 32;
          } else if (p.x > viewportW + 44) {
            p.x = -32;
          }

          const effectiveAlpha = p.alpha * mountFade;
          if (p.kind === "dust") {
            drawSoftBokeh(p.x, p.y, p.size, p.rgb, effectiveAlpha);
          } else if (p.kind === "foil") {
            drawTaperedFoil(p, effectiveAlpha);
          } else {
            drawOrganicPetal(p, effectiveAlpha);
          }
        }
      } else if (style === "sparkles") {
        const globalDrift = Math.sin(activeTimeSec * 0.35) * 6;

        for (const s of sparkleParticles) {
          s.twinklePhase += s.twinkleSpeed * dt;
          s.swayPhase += s.swaySpeed * dt;
          s.x += (s.vx + globalDrift + Math.sin(s.swayPhase) * s.swayAmp) * dt;
          s.y += s.vy * dt;

          // Seamless continuous recycling at top
          if (s.y < -28) {
            s.y = viewportH + randBetween(16, 48);
            s.x = randBetween(0, viewportW);
          }

          if (s.x < -30) {
            s.x = viewportW + 20;
          } else if (s.x > viewportW + 30) {
            s.x = -20;
          }

          const twinkle = 0.24 + 0.76 * ((Math.sin(s.twinklePhase) + 1) / 2);
          const effectiveAlpha = s.baseAlpha * twinkle * mountFade;

          if (s.kind === "bokeh") {
            drawSoftBokeh(s.x, s.y, s.radius, s.rgb, effectiveAlpha);
          } else if (s.kind === "star") {
            drawFourPointStar(s.x, s.y, s.radius, s.hex, effectiveAlpha);
          } else {
            ctx.save();
            ctx.globalAlpha = effectiveAlpha;
            ctx.fillStyle = s.hex;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        lastTimestamp = null;
      } else if (rafId === 0) {
        lastTimestamp = null;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    if (!document.hidden) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("resize", syncCanvasSize);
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
