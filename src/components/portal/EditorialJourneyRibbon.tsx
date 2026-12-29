import { useEffect, useId, useRef, useState } from "react";
import { BrandLogo } from "@/components/portal/BrandLogo";

const LEFT_PHRASE =
  "Draft Manuscript  ✦  Word or InPage  ✦  Editorial Review  ✦  Cover & Layout  ✦  ";
const RIGHT_PHRASE =
  "Published Live  ✦  Writer Directory  ✦  Author Profile  ✦  Thousands of Readers  ✦  ";

const PHRASE_REPEATS = 6;
const LEFT_TRACK_TEXT = LEFT_PHRASE.repeat(PHRASE_REPEATS);
const RIGHT_TRACK_TEXT = RIGHT_PHRASE.repeat(PHRASE_REPEATS);

const DESKTOP_SPEED_PX_PER_SEC = 32;
const MOBILE_SPEED_PX_PER_SEC = 24;

export function EditorialJourneyRibbon() {
  const uid = useId().replace(/:/g, "_");
  const desktopLeftPathId = `${uid}-d-left-path`;
  const desktopRightPathId = `${uid}-d-right-path`;
  const desktopGoldGradId = `${uid}-d-gold`;
  const desktopGoldBorderId = `${uid}-d-gold-border`;

  const mobileLeftPathId = `${uid}-m-left-path`;
  const mobileRightPathId = `${uid}-m-right-path`;
  const mobileGoldGradId = `${uid}-m-gold`;
  const mobileGoldBorderId = `${uid}-m-gold-border`;

  const sectionRef = useRef<HTMLElement | null>(null);

  const desktopLeftTextPathRef = useRef<SVGTextPathElement | null>(null);
  const desktopRightTextPathRef = useRef<SVGTextPathElement | null>(null);
  const desktopLeftMeasureRef = useRef<SVGTextElement | null>(null);
  const desktopRightMeasureRef = useRef<SVGTextElement | null>(null);

  const mobileLeftTextPathRef = useRef<SVGTextPathElement | null>(null);
  const mobileRightTextPathRef = useRef<SVGTextPathElement | null>(null);
  const mobileLeftMeasureRef = useRef<SVGTextElement | null>(null);
  const mobileRightMeasureRef = useRef<SVGTextElement | null>(null);

  const hoveredRef = useRef(false);
  const supportsFineHoverRef = useRef(false);
  const [isInView, setIsInView] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  const isInViewRef = useRef(isInView);
  isInViewRef.current = isInView;

  // Track reduced-motion preference, fine hover pointer capability, & visibility
  useEffect(() => {
    if (typeof window === "undefined") return;

    const motionQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    const hoverQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(hover: hover) and (pointer: fine)")
        : null;

    const updateReducedMotion = () => {
      setReducedMotion(motionQuery ? motionQuery.matches : false);
    };
    const updateHoverSupport = () => {
      const fine = hoverQuery ? hoverQuery.matches : false;
      supportsFineHoverRef.current = fine;
      if (!fine) {
        hoveredRef.current = false;
      }
    };

    updateReducedMotion();
    updateHoverSupport();

    motionQuery?.addEventListener("change", updateReducedMotion);
    hoverQuery?.addEventListener("change", updateHoverSupport);

    const sectionEl = sectionRef.current;
    let observer: IntersectionObserver | null = null;
    if (sectionEl && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const first = entries[0];
          if (first) {
            setIsInView(first.isIntersecting);
          }
        },
        { threshold: 0.05 },
      );
      observer.observe(sectionEl);
    }

    return () => {
      motionQuery?.removeEventListener("change", updateReducedMotion);
      hoverQuery?.removeEventListener("change", updateHoverSupport);
      observer?.disconnect();
    };
  }, []);

  // Measure phrase widths and drive seamless rAF loop when visible & unpaused
  useEffect(() => {
    if (typeof window === "undefined") return;

    const isMobileViewport = () => window.innerWidth < 640;

    let leftUnitWidth = 0;
    let rightUnitWidth = 0;
    let leftOffset = 0;
    let rightOffset = 0;

    const measureActiveUnits = () => {
      const mobile = isMobileViewport();
      const leftMeasure = mobile ? mobileLeftMeasureRef.current : desktopLeftMeasureRef.current;
      const rightMeasure = mobile ? mobileRightMeasureRef.current : desktopRightMeasureRef.current;

      const measuredLeft = leftMeasure ? leftMeasure.getComputedTextLength() : 0;
      const measuredRight = rightMeasure ? rightMeasure.getComputedTextLength() : 0;

      if (measuredLeft > 0) leftUnitWidth = measuredLeft;
      if (measuredRight > 0) rightUnitWidth = measuredRight;

      const leftTp = mobile ? mobileLeftTextPathRef.current : desktopLeftTextPathRef.current;
      const rightTp = mobile ? mobileRightTextPathRef.current : desktopRightTextPathRef.current;

      if (leftTp && leftUnitWidth > 0) {
        leftOffset = leftOffset % leftUnitWidth;
        leftTp.setAttribute("startOffset", String(leftOffset - leftUnitWidth));
      }
      if (rightTp && rightUnitWidth > 0) {
        rightOffset = rightOffset % rightUnitWidth;
        rightTp.setAttribute("startOffset", String(rightOffset - rightUnitWidth));
      }
    };

    measureActiveUnits();

    let cancelled = false;
    if (typeof document !== "undefined" && "fonts" in document && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) {
          measureActiveUnits();
        }
      });
    }

    const handleResize = () => {
      measureActiveUnits();
    };
    window.addEventListener("resize", handleResize);

    if (reducedMotion || !isInView) {
      return () => {
        cancelled = true;
        window.removeEventListener("resize", handleResize);
      };
    }

    let rafId = 0;
    let lastTimestamp: number | null = null;

    const tick = (timestamp: number) => {
      if (lastTimestamp === null) {
        lastTimestamp = timestamp;
      }
      const dt = Math.min(0.05, Math.max(0, (timestamp - lastTimestamp) / 1000));
      lastTimestamp = timestamp;

      const shouldPauseForHover = supportsFineHoverRef.current && hoveredRef.current;

      if (!shouldPauseForHover && isInViewRef.current) {
        const mobile = isMobileViewport();
        const speed = mobile ? MOBILE_SPEED_PX_PER_SEC : DESKTOP_SPEED_PX_PER_SEC;
        const leftTp = mobile ? mobileLeftTextPathRef.current : desktopLeftTextPathRef.current;
        const rightTp = mobile ? mobileRightTextPathRef.current : desktopRightTextPathRef.current;

        if (leftUnitWidth === 0 || rightUnitWidth === 0) {
          measureActiveUnits();
        }

        if (leftTp && leftUnitWidth > 0) {
          leftOffset = (leftOffset + speed * dt) % leftUnitWidth;
          leftTp.setAttribute("startOffset", String(leftOffset - leftUnitWidth));
        }

        if (rightTp && rightUnitWidth > 0) {
          rightOffset = (rightOffset + speed * dt) % rightUnitWidth;
          rightTp.setAttribute("startOffset", String(rightOffset - rightUnitWidth));
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
    };
  }, [isInView, reducedMotion]);

  return (
    <section
      ref={sectionRef}
      aria-label="From manuscript draft to published novel on Urdu Novel Bank"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse" && supportsFineHoverRef.current) {
          hoveredRef.current = true;
        }
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") {
          hoveredRef.current = false;
        }
      }}
      onPointerCancel={() => {
        hoveredRef.current = false;
      }}
      className="relative w-full overflow-x-clip bg-background py-5 sm:py-7 select-none"
    >
      {/* Subtle Grounded Editorial Book-Paper Showcase Frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center px-4 sm:px-5"
      >
        <div className="h-[136px] sm:h-[168px] lg:h-[184px] w-full max-w-6xl rounded-2xl sm:rounded-3xl border border-[#EADBC2]/80 bg-gradient-to-br from-[#FBF2E1]/85 via-[#FDF8EE] to-[#F5E6CB]/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]" />
      </div>

      {/* Soft edge-dissolve gradients blending seamlessly into --background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-20 w-10 sm:w-28 bg-gradient-to-r from-background via-background/85 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-20 w-10 sm:w-28 bg-gradient-to-l from-background via-background/85 to-transparent"
      />

      {/* Desktop / Tablet S-Wave SVG */}
      <svg
        viewBox="0 0 1440 200"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="relative z-[5] hidden sm:block w-full h-[164px] lg:h-[188px]"
      >
        <defs>
          <path id={desktopLeftPathId} d="M -80 134 C 220 162, 470 72, 720 108" />
          <path id={desktopRightPathId} d="M 720 108 C 970 144, 1200 28, 1520 48" />

          <linearGradient id={desktopGoldGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#C98C32" />
            <stop offset="48%" stopColor="#E4BA6B" />
            <stop offset="100%" stopColor="#D4A24C" />
          </linearGradient>

          <linearGradient id={desktopGoldBorderId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#A96E1F" stopOpacity="0.42" />
            <stop offset="50%" stopColor="#F8DFA6" stopOpacity="0.68" />
            <stop offset="100%" stopColor="#B87E2B" stopOpacity="0.42" />
          </linearGradient>
        </defs>

        {/* Hidden text measurement elements matching active font metrics */}
        <text
          ref={desktopLeftMeasureRef}
          x="-9999"
          y="-9999"
          opacity="0"
          fontFamily="var(--font-sans)"
          fontSize="14"
          fontWeight="500"
          letterSpacing="0.03em"
          style={{ whiteSpace: "pre" }}
        >
          {LEFT_PHRASE}
        </text>
        <text
          ref={desktopRightMeasureRef}
          x="-9999"
          y="-9999"
          opacity="0"
          fontFamily="var(--font-sans)"
          fontSize="14.5"
          fontWeight="600"
          letterSpacing="0.025em"
          style={{ whiteSpace: "pre" }}
        >
          {RIGHT_PHRASE}
        </text>

        {/* Left Incoming Unboxed Manuscript Stream + Whisper-Thin Hairline */}
        <g transform="translate(0 16)">
          <use
            href={`#${desktopLeftPathId}`}
            fill="none"
            stroke="#DFCBB0"
            strokeOpacity="0.7"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </g>
        <text
          fill="#6B5842"
          fontFamily="var(--font-sans)"
          fontSize="14"
          fontWeight="500"
          letterSpacing="0.03em"
          dominantBaseline="central"
          style={{ whiteSpace: "pre" }}
        >
          <textPath ref={desktopLeftTextPathRef} href={`#${desktopLeftPathId}`} startOffset="0">
            {LEFT_TRACK_TEXT}
          </textPath>
        </text>

        {/* Right Outgoing Solid Sweeping Champagne-Gold Published Ribbon */}
        <g transform="translate(0 4)">
          <use
            href={`#${desktopRightPathId}`}
            fill="none"
            stroke="rgba(46, 31, 15, 0.14)"
            strokeWidth="46"
            strokeLinecap="round"
          />
        </g>
        <use
          href={`#${desktopRightPathId}`}
          fill="none"
          stroke={`url(#${desktopGoldBorderId})`}
          strokeWidth="46"
          strokeLinecap="round"
        />
        <use
          href={`#${desktopRightPathId}`}
          fill="none"
          stroke={`url(#${desktopGoldGradId})`}
          strokeWidth="44"
          strokeLinecap="round"
        />
        <use
          href={`#${desktopRightPathId}`}
          fill="none"
          stroke="#FFF6E2"
          strokeOpacity="0.22"
          strokeWidth="38"
          strokeLinecap="round"
        />
        <text
          fill="#2B1E14"
          fontFamily="var(--font-sans)"
          fontSize="14.5"
          fontWeight="600"
          letterSpacing="0.025em"
          dominantBaseline="central"
          style={{ whiteSpace: "pre" }}
        >
          <textPath ref={desktopRightTextPathRef} href={`#${desktopRightPathId}`} startOffset="0">
            {RIGHT_TRACK_TEXT}
          </textPath>
        </text>
      </svg>

      {/* Dedicated Mobile S-Wave SVG */}
      <svg
        viewBox="0 0 420 150"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="relative z-[5] block sm:hidden w-full h-[142px]"
      >
        <defs>
          <path id={mobileLeftPathId} d="M -40 98 C 65 114, 135 60, 210 82" />
          <path id={mobileRightPathId} d="M 210 82 C 285 104, 350 22, 460 34" />

          <linearGradient id={mobileGoldGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#C98C32" />
            <stop offset="48%" stopColor="#E4BA6B" />
            <stop offset="100%" stopColor="#D4A24C" />
          </linearGradient>

          <linearGradient id={mobileGoldBorderId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#A96E1F" stopOpacity="0.42" />
            <stop offset="50%" stopColor="#F8DFA6" stopOpacity="0.68" />
            <stop offset="100%" stopColor="#B87E2B" stopOpacity="0.42" />
          </linearGradient>
        </defs>

        {/* Hidden text measurement elements matching active mobile font metrics */}
        <text
          ref={mobileLeftMeasureRef}
          x="-9999"
          y="-9999"
          opacity="0"
          fontFamily="var(--font-sans)"
          fontSize="12"
          fontWeight="500"
          letterSpacing="0.025em"
          style={{ whiteSpace: "pre" }}
        >
          {LEFT_PHRASE}
        </text>
        <text
          ref={mobileRightMeasureRef}
          x="-9999"
          y="-9999"
          opacity="0"
          fontFamily="var(--font-sans)"
          fontSize="12.5"
          fontWeight="600"
          letterSpacing="0.02em"
          style={{ whiteSpace: "pre" }}
        >
          {RIGHT_PHRASE}
        </text>

        {/* Left Incoming Unboxed Manuscript Stream + Whisper-Thin Hairline */}
        <g transform="translate(0 13)">
          <use
            href={`#${mobileLeftPathId}`}
            fill="none"
            stroke="#DFCBB0"
            strokeOpacity="0.7"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </g>
        <text
          fill="#6B5842"
          fontFamily="var(--font-sans)"
          fontSize="12"
          fontWeight="500"
          letterSpacing="0.025em"
          dominantBaseline="central"
          style={{ whiteSpace: "pre" }}
        >
          <textPath ref={mobileLeftTextPathRef} href={`#${mobileLeftPathId}`} startOffset="0">
            {LEFT_TRACK_TEXT}
          </textPath>
        </text>

        {/* Right Outgoing Solid Sweeping Champagne-Gold Published Ribbon */}
        <g transform="translate(0 3)">
          <use
            href={`#${mobileRightPathId}`}
            fill="none"
            stroke="rgba(46, 31, 15, 0.14)"
            strokeWidth="38"
            strokeLinecap="round"
          />
        </g>
        <use
          href={`#${mobileRightPathId}`}
          fill="none"
          stroke={`url(#${mobileGoldBorderId})`}
          strokeWidth="38"
          strokeLinecap="round"
        />
        <use
          href={`#${mobileRightPathId}`}
          fill="none"
          stroke={`url(#${mobileGoldGradId})`}
          strokeWidth="36"
          strokeLinecap="round"
        />
        <use
          href={`#${mobileRightPathId}`}
          fill="none"
          stroke="#FFF6E2"
          strokeOpacity="0.22"
          strokeWidth="31"
          strokeLinecap="round"
        />
        <text
          fill="#2B1E14"
          fontFamily="var(--font-sans)"
          fontSize="12.5"
          fontWeight="600"
          letterSpacing="0.02em"
          dominantBaseline="central"
          style={{ whiteSpace: "pre" }}
        >
          <textPath ref={mobileRightTextPathRef} href={`#${mobileRightPathId}`} startOffset="0">
            {RIGHT_TRACK_TEXT}
          </textPath>
        </text>
      </svg>

      {/* Sleek Warm Ivory Double-Halo Capsule Pill Hub */}
      <div className="pointer-events-auto absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
        <div className="rounded-full bg-[#D4A24C]/16 p-1.5 sm:p-2 ring-1 ring-[#D4A24C]/25 backdrop-blur-[2px] transition-transform duration-300 hover:scale-[1.02]">
          <div className="inline-flex items-center gap-2 sm:gap-2.5 rounded-full border border-[#E2C9A0] bg-[#FFFCF5] py-1.5 pl-1.5 pr-3.5 sm:py-2 sm:pl-2 sm:pr-5 shadow-[0_10px_28px_-10px_rgba(159,84,5,0.28)]">
            <BrandLogo className="h-9 w-9 sm:h-11 sm:w-11 shrink-0" />
            <span className="font-serif text-sm sm:text-base font-semibold tracking-tight text-[#2E1F0F] whitespace-nowrap">
              Urdu Novel Bank
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
