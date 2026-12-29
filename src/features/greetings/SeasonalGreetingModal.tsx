import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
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

  const eyebrowIsUrdu = containsUrduScript(greeting.eyebrow);
  const titleIsUrdu = containsUrduScript(greeting.title);
  const messageIsUrdu = containsUrduScript(greeting.message);
  const signatureIsUrdu = containsUrduScript(greeting.signature);
  const ctaIsUrdu = containsUrduScript(greeting.cta_label);

  return createPortal(
    <>
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onDismiss}
        className="fixed inset-0 z-[2000000] bg-[#140E0A]/65 backdrop-blur-[3px]"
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
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#D4A24C]/40 bg-[#1B1410]/90 px-3.5 py-1 text-xs font-medium text-[#FAF3E7] shadow-md">
            <span className="h-2 w-2 rounded-full bg-[#D4A24C]" />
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
            transform: entered ? "translateY(0) scale(1)" : "translateY(6px) scale(0.985)",
            transition: reducedMotion ? "none" : "opacity 200ms ease-out, transform 200ms ease-out",
          }}
          className="relative w-full max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border px-6 py-7 sm:px-9 sm:py-9 text-center outline-none"
        >
          {/* Subtle Editorial Inner Double Frame */}
          <div
            aria-hidden="true"
            style={{ borderColor: theme.innerFrameColor }}
            className="pointer-events-none absolute inset-2.5 sm:inset-3 rounded-xl border"
          />

          {/* Close Button (min 40x40 tap target) */}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close greeting"
            style={{ color: theme.closeButtonColor }}
            className="absolute right-3.5 top-3.5 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A24C]/60"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="relative z-[1] flex flex-col items-center">
            {/* Editorial Geometric Ornament Divider */}
            <div
              aria-hidden="true"
              className="mb-4 flex items-center justify-center gap-2.5"
              style={{ color: theme.ornamentColor }}
            >
              <span className="h-px w-8 opacity-45" style={{ backgroundColor: "currentColor" }} />
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path
                  d="M8 0.5L9.75 6.25L15.5 8L9.75 9.75L8 15.5L6.25 9.75L0.5 8L6.25 6.25L8 0.5Z"
                  fill="currentColor"
                />
              </svg>
              <span className="h-px w-8 opacity-45" style={{ backgroundColor: "currentColor" }} />
            </div>

            {/* Eyebrow Badge */}
            {greeting.eyebrow.trim() && (
              <p
                dir={eyebrowIsUrdu ? "rtl" : "ltr"}
                style={{
                  color: theme.eyebrowColor,
                  backgroundColor: theme.eyebrowBackground,
                  borderColor: theme.eyebrowBorderColor,
                  ...(eyebrowIsUrdu ? { textAlign: "center", lineHeight: 1.85 } : {}),
                }}
                className={
                  eyebrowIsUrdu
                    ? "urdu mb-3 inline-block rounded-full border px-4 py-0.5 text-sm sm:text-base font-medium"
                    : "mb-3 inline-block rounded-full border px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.18em]"
                }
              >
                {greeting.eyebrow}
              </p>
            )}

            {/* Main Title */}
            <h2
              id="seasonal-greeting-title"
              dir={titleIsUrdu ? "rtl" : "ltr"}
              style={{
                color: theme.titleColor,
                ...(titleIsUrdu ? { textAlign: "center", lineHeight: 1.95 } : {}),
              }}
              className={
                titleIsUrdu
                  ? "urdu text-2xl sm:text-[1.85rem] font-semibold text-balance px-2"
                  : "font-display text-2xl sm:text-3xl font-semibold leading-snug text-balance px-2"
              }
            >
              {greeting.title}
            </h2>

            {/* Body Message */}
            <p
              dir={messageIsUrdu ? "rtl" : "ltr"}
              style={{
                color: theme.messageColor,
                ...(messageIsUrdu ? { textAlign: "center", lineHeight: 2.15 } : {}),
              }}
              className={
                messageIsUrdu
                  ? "urdu mt-3.5 text-base sm:text-[1.0625rem] max-w-md whitespace-pre-line"
                  : "mt-3.5 text-sm sm:text-base leading-relaxed max-w-md whitespace-pre-line"
              }
            >
              {greeting.message}
            </p>

            {/* Optional Signature */}
            {greeting.signature.trim() && (
              <div className="mt-4 flex flex-col items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-px w-12"
                  style={{ backgroundColor: theme.signatureRuleColor }}
                />
                <p
                  dir={signatureIsUrdu ? "rtl" : "ltr"}
                  style={{
                    color: theme.signatureColor,
                    ...(signatureIsUrdu ? { textAlign: "center", lineHeight: 1.9 } : {}),
                  }}
                  className={
                    signatureIsUrdu
                      ? "urdu text-sm sm:text-base font-medium"
                      : "font-display text-sm italic font-medium tracking-wide"
                  }
                >
                  {greeting.signature}
                </p>
              </div>
            )}

            {/* CTA Button */}
            <div className="mt-6 w-full sm:w-auto">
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
                    ? "urdu inline-flex min-h-11 w-full sm:w-auto items-center justify-center rounded-xl px-7 py-2 text-base font-semibold transition-transform duration-150 hover:scale-[1.02] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A24C]"
                    : "inline-flex min-h-11 w-full sm:w-auto items-center justify-center rounded-xl px-7 py-2.5 text-sm font-semibold transition-transform duration-150 hover:scale-[1.02] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A24C]"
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
