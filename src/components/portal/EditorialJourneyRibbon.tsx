import { useEffect, useId, useRef, useState } from "react";
import { BrandWordmark } from "@/components/portal/BrandWordmark";

const LEFT_PHRASE =
  "Draft Manuscript\u00A0\u00A0\u00A0✦\u00A0\u00A0\u00A0Word or InPage\u00A0\u00A0\u00A0✦\u00A0\u00A0\u00A0Editorial Review\u00A0\u00A0\u00A0✦\u00A0\u00A0\u00A0Cover & Layout\u00A0\u00A0\u00A0✦\u00A0\u00A0\u00A0";
const RIGHT_PHRASE =
  "Published Live\u00A0\u00A0\u00A0✦\u00A0\u00A0\u00A0Writer Directory\u00A0\u00A0\u00A0✦\u00A0\u00A0\u00A0Author Profile\u00A0\u00A0\u00A0✦\u00A0\u00A0\u00A0Thousands of Readers\u00A0\u00A0\u00A0✦\u00A0\u00A0\u00A0";

const PHRASE_REPEATS = 6;
const LEFT_TRACK_TEXT = LEFT_PHRASE.repeat(PHRASE_REPEATS);
const RIGHT_TRACK_TEXT = RIGHT_PHRASE.repeat(PHRASE_REPEATS);

const DESKTOP_SPEED_PX_PER_SEC = 30;
const MOBILE_SPEED_PX_PER_SEC = 20;

const SHARED_TEXT_PROPS = {
  fontFamily: "var(--font-sans)",
  letterSpacing: "0.035em",
  wordSpacing: "0.14em",
} as const;

const GOLD_RIBBON_STOPS = [
  { offset: "0%", stopColor: "#D9AA56" },
  { offset: "50%", stopColor: "#EAC882" },
  { offset: "100%", stopColor: "#D5A24A" },
] as const;

export function EditorialJourneyRibbon() {
  const uid = useId().replace(/:/g, "_");
  const desktopLeftPathId = `${uid}-d-left-path`;
  const desktopRightPathId = `${uid}-d-right-path`;
  const desktopGoldGradId = `${uid}-d-gold`;
  const desktopShadowId = `${uid}-d-shadow`;

  const mobileLeftPathId = `${uid}-m-left-path`;
  const mobileRightPathId = `${uid}-m-right-path`;
  const mobileGoldGradId = `${uid}-m-gold`;
  const mobileShadowId = `${uid}-m-shadow`;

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
      className="relative w-full overflow-x-clip bg-background pt-4 pb-5 sm:pt-6 sm:pb-7 select-none"
    >
      {/* Static Editorial Eyebrow Above Ribbon Stage */}
      <div className="mx-auto mb-2.5 flex max-w-6xl items-center justify-center gap-2.5 px-4 sm:mb-3 sm:gap-3.5 sm:px-5">
        <span
          aria-hidden="true"
          className="h-px w-5 shrink-0 bg-gradient-to-r from-transparent to-[#C9A875]/75 sm:w-8"
        />
        <p className="whitespace-nowrap text-center text-[10px] font-medium uppercase leading-none tracking-[0.2em] text-[#8B6D4B] sm:text-[11px] sm:tracking-[0.22em]">
          From Manuscript to Published
        </p>
        <span
          aria-hidden="true"
          className="h-px w-5 shrink-0 bg-gradient-to-l from-transparent to-[#C9A875]/75 sm:w-8"
        />
      </div>

      {/* Dedicated Ribbon Stage Container (isolates backdrop, edge fades, SVGs, and center hub) */}
      <div className="relative w-full">
        {/* Subtle Grounded Editorial Book-Paper Showcase Frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center px-4 sm:px-5"
        >
          <div className="h-[112px] sm:h-[152px] lg:h-[168px] w-full max-w-6xl rounded-2xl sm:rounded-3xl border border-[#EADBC2]/65 bg-gradient-to-br from-[#FBF2E1]/85 via-[#FDF8EE] to-[#F5E6CB]/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]" />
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
          viewBox="0 0 1440 176"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          className="relative z-[5] hidden sm:block w-full h-[156px] lg:h-[172px]"
        >
          <defs>
            <path id={desktopLeftPathId} d="M -80 116 C 230 136, 470 64, 720 88" />
            <path id={desktopRightPathId} d="M 720 88 C 970 112, 1190 36, 1520 50" />

            <linearGradient id={desktopGoldGradId} x1="0%" y1="0%" x2="100%" y2="0%">
              {GOLD_RIBBON_STOPS.map((stop) => (
                <stop key={stop.offset} offset={stop.offset} stopColor={stop.stopColor} />
              ))}
            </linearGradient>

            <filter
              id={desktopShadowId}
              filterUnits="userSpaceOnUse"
              x="640"
              y="-20"
              width="960"
              height="216"
            >
              <feDropShadow
                dx="0"
                dy="2"
                stdDeviation="2.5"
                floodColor="rgb(159, 84, 5)"
                floodOpacity="0.12"
              />
            </filter>
          </defs>

          {/* Hidden text measurement elements matching active font metrics */}
          <text
            ref={desktopLeftMeasureRef}
            x="-9999"
            y="-9999"
            opacity="0"
            {...SHARED_TEXT_PROPS}
            fontSize="13.5"
            fontWeight="400"
            style={{ whiteSpace: "pre" }}
          >
            {LEFT_PHRASE}
          </text>
          <text
            ref={desktopRightMeasureRef}
            x="-9999"
            y="-9999"
            opacity="0"
            {...SHARED_TEXT_PROPS}
            fontSize="13.5"
            fontWeight="500"
            style={{ whiteSpace: "pre" }}
          >
            {RIGHT_PHRASE}
          </text>

          {/* Left Incoming Unboxed Manuscript Stream + Whisper-Thin Hairline */}
          <g transform="translate(0 12)">
            <use
              href={`#${desktopLeftPathId}`}
              fill="none"
              stroke="#E2D1B5"
              strokeOpacity="0.55"
              strokeWidth="0.75"
              strokeLinecap="round"
            />
          </g>
          <text
            fill="#7A654C"
            {...SHARED_TEXT_PROPS}
            fontSize="13.5"
            fontWeight="400"
            dominantBaseline="central"
            style={{ whiteSpace: "pre" }}
          >
            <textPath ref={desktopLeftTextPathRef} href={`#${desktopLeftPathId}`} startOffset="0">
              {LEFT_TRACK_TEXT}
            </textPath>
          </text>

          {/* Right Outgoing Clean Satin Champagne-Gold Published Ribbon */}
          <use
            href={`#${desktopRightPathId}`}
            fill="none"
            stroke={`url(#${desktopGoldGradId})`}
            strokeWidth="34"
            strokeLinecap="round"
            filter={`url(#${desktopShadowId})`}
          />
          <text
            fill="#3B2614"
            {...SHARED_TEXT_PROPS}
            fontSize="13.5"
            fontWeight="500"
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
          viewBox="0 0 420 124"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          className="relative z-[5] block sm:hidden w-full h-[116px]"
        >
          <defs>
            <path id={mobileLeftPathId} d="M -30 82 C 55 94, 130 48, 210 62" />
            <path id={mobileRightPathId} d="M 210 62 C 285 76, 345 30, 450 38" />

            <linearGradient id={mobileGoldGradId} x1="0%" y1="0%" x2="100%" y2="0%">
              {GOLD_RIBBON_STOPS.map((stop) => (
                <stop key={stop.offset} offset={stop.offset} stopColor={stop.stopColor} />
              ))}
            </linearGradient>

            <filter
              id={mobileShadowId}
              filterUnits="userSpaceOnUse"
              x="160"
              y="-20"
              width="340"
              height="164"
            >
              <feDropShadow
                dx="0"
                dy="2"
                stdDeviation="2.5"
                floodColor="rgb(159, 84, 5)"
                floodOpacity="0.12"
              />
            </filter>
          </defs>

          {/* Hidden text measurement elements matching active mobile font metrics */}
          <text
            ref={mobileLeftMeasureRef}
            x="-9999"
            y="-9999"
            opacity="0"
            {...SHARED_TEXT_PROPS}
            fontSize="9.8"
            fontWeight="400"
            style={{ whiteSpace: "pre" }}
          >
            {LEFT_PHRASE}
          </text>
          <text
            ref={mobileRightMeasureRef}
            x="-9999"
            y="-9999"
            opacity="0"
            {...SHARED_TEXT_PROPS}
            fontSize="10"
            fontWeight="500"
            style={{ whiteSpace: "pre" }}
          >
            {RIGHT_PHRASE}
          </text>

          {/* Left Incoming Unboxed Manuscript Stream + Whisper-Thin Hairline */}
          <g transform="translate(0 9)">
            <use
              href={`#${mobileLeftPathId}`}
              fill="none"
              stroke="#E2D1B5"
              strokeOpacity="0.55"
              strokeWidth="0.75"
              strokeLinecap="round"
            />
          </g>
          <text
            fill="#7A654C"
            {...SHARED_TEXT_PROPS}
            fontSize="9.8"
            fontWeight="400"
            dominantBaseline="central"
            style={{ whiteSpace: "pre" }}
          >
            <textPath ref={mobileLeftTextPathRef} href={`#${mobileLeftPathId}`} startOffset="0">
              {LEFT_TRACK_TEXT}
            </textPath>
          </text>

          {/* Right Outgoing Clean Satin Champagne-Gold Published Ribbon */}
          <use
            href={`#${mobileRightPathId}`}
            fill="none"
            stroke={`url(#${mobileGoldGradId})`}
            strokeWidth="22"
            strokeLinecap="round"
            filter={`url(#${mobileShadowId})`}
          />
          <text
            fill="#3B2614"
            {...SHARED_TEXT_PROPS}
            fontSize="10"
            fontWeight="500"
            dominantBaseline="central"
            style={{ whiteSpace: "pre" }}
          >
            <textPath ref={mobileRightTextPathRef} href={`#${mobileRightPathId}`} startOffset="0">
              {RIGHT_TRACK_TEXT}
            </textPath>
          </text>
        </svg>

        {/* Compact Warm Ivory Double-Halo BrandWordmark Pill Hub */}
        <div className="pointer-events-auto absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
          <div className="rounded-full bg-[#D4A24C]/10 p-[3px] sm:p-1 ring-1 ring-[#D4A24C]/20 backdrop-blur-[2px] transition-transform duration-300 hover:scale-[1.02]">
            <div className="inline-flex items-center justify-center rounded-full border border-[#E5CFA9]/90 bg-[#FFFCF5] px-2.5 py-1 sm:px-5 sm:py-2 shadow-[0_6px_18px_-8px_rgba(159,84,5,0.22)]">
              <BrandWordmark
                variant="original"
                title="Urdu Novel Bank"
                className="h-[21px] sm:h-9 lg:h-10 w-auto aspect-[965/375] shrink-0 block -translate-y-px"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
