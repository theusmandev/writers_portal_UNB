import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { BrandWordmark } from "@/components/portal/BrandLogo";
import { containsUrduScript, type SeasonalGreeting } from "./types";
import { getGreetingTheme } from "./themes";
import { ParticleCanvas } from "./ParticleCanvas";

export interface SeasonalGreetingModalProps {
  greeting: SeasonalGreeting;
  onDismiss: () => void;
  isPreview?: boolean | undefined;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function extractWatermarkYear(eyebrow: string, title: string): string | null {
  const match = /\b(20\d{2})\b/.exec(eyebrow) ?? /\b(20\d{2})\b/.exec(title);
  return match?.[1] ?? null;
}

export function SeasonalGreetingModal({
  greeting,
  onDismiss,
  isPreview = false,
}: SeasonalGreetingModalProps) {
  const theme = getGreetingTheme(greeting.theme_id);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [reducedMotion] = useState<boolean>(() => prefersReducedMotion());
  const [entered, setEntered] = useState<boolean>(() => prefersReducedMotion());

  // Single gentle 200ms entrance transition (no looping)
  useEffect(() => {
    if (reducedMotion) {
      setEntered(true);
      return;
    }
    const rafId = window.requestAnimationFrame(() => {
      setEntered(true);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  // Body scroll lock, ESC dismissal, and clean focus management
  useEffect(() => {
    if (typeof document === "undefined") return;

    const previousOverflow = document.body.style.overflow;
    const previousFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    document.body.style.overflow = "hidden";
    dialogRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onDismiss();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocused && document.contains(previousFocused)) {
        previousFocused.focus({ preventScroll: true });
      }
    };
  }, [onDismiss]);

  if (typeof document === "undefined") {
    return null;
  }

  const isParchment = theme.id === "literary_parchment";
  const trimmedEyebrow = greeting.eyebrow.trim();
  const trimmedSignature = greeting.signature.trim();
  const watermarkYear = extractWatermarkYear(trimmedEyebrow, greeting.title);
  const isPortalBrandSignature =
    trimmedSignature === "اردو ناول بینک" || /^urdu novel bank$/i.test(trimmedSignature);

  const eyebrowIsUrdu = containsUrduScript(trimmedEyebrow);
  const titleIsUrdu = containsUrduScript(greeting.title);
  const messageIsUrdu = containsUrduScript(greeting.message);
  const signatureIsUrdu = containsUrduScript(trimmedSignature);
  const ctaIsUrdu = containsUrduScript(greeting.cta_label);

  const closeButtonStyle: CSSProperties & { "--unb-close-hover": string } = {
    color: theme.closeButtonColor,
    "--unb-close-hover": theme.closeButtonHoverBg,
  };

  return createPortal(
    <>
      {/* Cinematic Backdrop */}
      <div
        aria-hidden="true"
        onClick={onDismiss}
        className="fixed inset-0 z-[2000000] bg-[#0D0906]/72 backdrop-blur-[6px]"
        style={{
          opacity: entered ? 1 : 0,
          transition: reducedMotion ? "none" : "opacity 200ms ease-out",
        }}
      />

      {/* Non-blocking particle overlay */}
      <ParticleCanvas style={greeting.animation_style} colors={theme.particleColors} />

      {/* Centered Dialog Container */}
      <div
        className="fixed inset-0 z-[2000010] flex flex-col items-center justify-center p-4 sm:p-6 overflow-y-auto"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            onDismiss();
          }
        }}
      >
        {isPreview && (
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#E6C27A]/35 bg-[#18110D]/92 px-3.5 py-1 text-xs font-medium text-[#FAF3E7] shadow-md backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full bg-[#DFB363]" />
            <span>Preview Mode — Dismissal will not be saved</span>
          </div>
        )}

        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="seasonal-greeting-title"
          tabIndex={-1}
          style={{
            background: theme.cardBackground,
            borderColor: theme.cardBorderColor,
            boxShadow: theme.cardShadow,
            opacity: entered ? 1 : 0,
            transform: entered ? "translateY(0) scale(1)" : "translateY(8px) scale(0.985)",
            transition: reducedMotion ? "none" : "opacity 220ms ease-out, transform 220ms ease-out",
          }}
          className="relative w-full max-w-[500px] max-h-[calc(100dvh-2.5rem)] rounded-[28px] border overflow-hidden flex flex-col text-center outline-none backdrop-blur-md"
        >
          {/* Top 1px Specular Highlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-20 h-px"
            style={{
              background:
                theme.topSpecularGradient ??
                (isParchment
                  ? "linear-gradient(90deg, transparent 0%, rgba(184, 122, 61, 0.45) 50%, transparent 100%)"
                  : "linear-gradient(90deg, transparent 0%, rgba(230, 194, 122, 0.55) 50%, transparent 100%)"),
            }}
          />

          {/* Subtle Ambient Radial Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-56"
            style={{
              background:
                theme.ambientGlowGradient ??
                "radial-gradient(ellipse 75% 55% at 50% 0%, rgba(230, 194, 122, 0.14) 0%, transparent 72%)",
            }}
          />

          {/* Subtle Architectural Year Watermark */}
          {watermarkYear && (
            <div
              aria-hidden="true"
              data-testid="greeting-year-watermark"
              style={{ color: theme.watermarkColor ?? theme.titleColor }}
              className={`pointer-events-none absolute inset-x-0 top-3 sm:top-2 select-none text-center font-display font-bold text-[7rem] sm:text-[9rem] leading-none tracking-tighter ${
                isParchment ? "opacity-[0.055]" : "opacity-[0.045]"
              }`}
            >
              {watermarkYear}
            </div>
          )}

          {/* Minimal Close Button */}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close greeting"
            style={closeButtonStyle}
            className="absolute right-4 top-4 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full cursor-pointer transition-colors hover:bg-[var(--unb-close-hover)] focus-visible:bg-[var(--unb-close-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C27A]/60"
          >
            <X className="h-[18px] w-[18px]" />
          </button>

          {/* Scroll-Safe Content Body */}
          <div className="relative z-10 flex-1 overflow-y-auto px-6 pt-11 pb-8 sm:px-10 sm:pt-12 sm:pb-10 flex flex-col items-center">
            {/* Editorial Eyebrow Kicker (no oval pill) */}
            {trimmedEyebrow && (
              <div
                className="flex items-center justify-center gap-3"
                style={{ color: theme.eyebrowColor }}
              >
                <span
                  aria-hidden="true"
                  className="h-px w-6 sm:w-8 opacity-40"
                  style={{ background: "linear-gradient(90deg, transparent, currentColor)" }}
                />
                <p
                  dir={eyebrowIsUrdu ? "rtl" : "ltr"}
                  style={eyebrowIsUrdu ? { textAlign: "center", lineHeight: 1.8 } : undefined}
                  className={
                    eyebrowIsUrdu
                      ? "urdu text-[13px] sm:text-sm font-normal"
                      : "text-[11px] uppercase tracking-[0.26em] font-medium"
                  }
                >
                  {trimmedEyebrow}
                </p>
                <span
                  aria-hidden="true"
                  className="h-px w-6 sm:w-8 opacity-40"
                  style={{ background: "linear-gradient(270deg, transparent, currentColor)" }}
                />
              </div>
            )}

            {/* Main Headline */}
            <h2
              id="seasonal-greeting-title"
              dir={titleIsUrdu ? "rtl" : "ltr"}
              style={{
                color: theme.titleColor,
                ...(titleIsUrdu ? { textAlign: "center", lineHeight: 1.85 } : {}),
              }}
              className={
                titleIsUrdu
                  ? `urdu ${trimmedEyebrow ? "mt-4 sm:mt-5" : "mt-1"} text-[1.85rem] sm:text-[2.35rem] font-normal text-balance px-1`
                  : `font-display ${trimmedEyebrow ? "mt-4 sm:mt-5" : "mt-1"} text-3xl sm:text-[2.25rem] font-bold tracking-tight leading-[1.15] text-balance px-1`
              }
            >
              {greeting.title}
            </h2>

            {/* Body Message */}
            <p
              dir={messageIsUrdu ? "rtl" : "ltr"}
              style={{
                color: theme.messageColor,
                ...(messageIsUrdu ? { textAlign: "center", lineHeight: 2.2 } : {}),
              }}
              className={
                messageIsUrdu
                  ? "urdu mt-4 max-w-[38ch] whitespace-pre-line text-[1.05rem] sm:text-[1.15rem]"
                  : "mt-4 max-w-[38ch] whitespace-pre-line text-[15px] sm:text-base leading-relaxed"
              }
            >
              {greeting.message}
            </p>

            {/* Bespoke Brand Signature Lockup */}
            {trimmedSignature && (
              <div className="mt-6 flex flex-col items-center">
                <span
                  aria-hidden="true"
                  className="mb-3.5 h-px w-10 opacity-35"
                  style={{ backgroundColor: theme.signatureRuleColor }}
                />
                {isPortalBrandSignature ? (
                  <>
                    <BrandWordmark
                      variant={isParchment ? "original" : "light-on-dark"}
                      title={trimmedSignature}
                      className="h-7 sm:h-8 w-auto mx-auto opacity-90"
                    />
                    <span className="sr-only">{trimmedSignature}</span>
                  </>
                ) : (
                  <p
                    dir={signatureIsUrdu ? "rtl" : "ltr"}
                    style={{
                      color: theme.signatureColor,
                      ...(signatureIsUrdu
                        ? { textAlign: "center", lineHeight: 1.9 }
                        : { fontFamily: '"Lora", Georgia, serif' }),
                    }}
                    className={
                      signatureIsUrdu
                        ? "urdu text-sm sm:text-base font-normal"
                        : "text-sm italic font-medium tracking-wide"
                    }
                  >
                    {trimmedSignature}
                  </p>
                )}
              </div>
            )}

            {/* Modern Satin CTA Button */}
            <div className="mt-7 w-full sm:w-auto">
              <button
                type="button"
                onClick={onDismiss}
                dir={ctaIsUrdu ? "rtl" : "ltr"}
                style={{
                  background: theme.ctaBackground,
                  color: theme.ctaTextColor,
                  boxShadow: theme.ctaShadow,
                  ...(ctaIsUrdu ? { textAlign: "center", lineHeight: 1.8 } : {}),
                }}
                className={
                  ctaIsUrdu
                    ? "urdu inline-flex min-h-[46px] min-w-[190px] w-full sm:w-auto items-center justify-center rounded-full px-8 py-2 text-base font-normal cursor-pointer transition-transform duration-200 hover:-translate-y-px active:translate-y-0 motion-reduce:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C27A]/70"
                    : "inline-flex min-h-[46px] min-w-[190px] w-full sm:w-auto items-center justify-center rounded-full px-8 py-2.5 text-sm font-semibold tracking-wide cursor-pointer transition-transform duration-200 hover:-translate-y-px active:translate-y-0 motion-reduce:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C27A]/70"
                }
              >
                {greeting.cta_label || "Continue"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}
