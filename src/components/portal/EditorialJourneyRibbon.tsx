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
  const desktopParchmentGradId = `${uid}-d-parchment`;
  const desktopGoldGradId = `${uid}-d-gold`;
  const desktopGoldBorderId = `${uid}-d-gold-border`;

  const mobileLeftPathId = `${uid}-m-left-path`;
  const mobileRightPathId = `${uid}-m-right-path`;
  const mobileParchmentGradId = `${uid}-m-parchment`;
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

  const [isHovered, setIsHovered] = useState(false);
  const [isInView, setIsInView] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  const isHoveredRef = useRef(isHovered);
  const isInViewRef = useRef(isInView);
  isHoveredRef.current = isHovered;
  isInViewRef.current = isInView;

  // Track reduced-motion preference & visibility
  useEffect(() => {
    if (typeof window === "undefined") return;

    const mediaQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;

    const updateReducedMotion = () => {
      setReducedMotion(mediaQuery ? mediaQuery.matches : false);
    };
    updateReducedMotion();

    mediaQuery?.addEventListener("change", updateReducedMotion);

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
      mediaQuery?.removeEventListener("change", updateReducedMotion);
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

      if (!isHoveredRef.current && isInViewRef.current) {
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
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="relative w-full overflow-x-clip bg-background py-5 sm:py-7 select-none"
    >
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
        className="hidden sm:block w-full h-[164px] lg:h-[188px]"
      >
        <defs>
          <path id={desktopLeftPathId} d="M -80 142 C 210 158, 460 56, 720 100" />
          <path id={desktopRightPathId} d="M 720 100 C 980 144, 1210 42, 1520 68" />

          <linearGradient id={desktopParchmentGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#EFE1CA" />
            <stop offset="65%" stopColor="#F5E9D3" />
            <stop offset="100%" stopColor="#EFE0C6" />
          </linearGradient>

          <linearGradient id={desktopGoldGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#C48832" />
            <stop offset="48%" stopColor="#E0B463" />
            <stop offset="100%" stopColor="#D4A24C" />
          </linearGradient>

          <linearGradient id={desktopGoldBorderId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#A96E1F" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#F7DC9F" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#B87E2B" stopOpacity="0.45" />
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

        {/* Left Incoming Manuscript Stream */}
        <use
          href={`#${desktopLeftPathId}`}
          fill="none"
          stroke="#E2CFAF"
          strokeWidth="42"
          strokeLinecap="round"
        />
        <use
          href={`#${desktopLeftPathId}`}
          fill="none"
          stroke={`url(#${desktopParchmentGradId})`}
          strokeWidth="40"
          strokeLinecap="round"
        />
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

        {/* Right Outgoing Champagne-Gold Published Ribbon */}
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
        className="block sm:hidden w-full h-[142px]"
      >
        <defs>
          <path id={mobileLeftPathId} d="M -40 104 C 65 114, 130 54, 210 75" />
          <path id={mobileRightPathId} d="M 210 75 C 290 96, 355 36, 460 50" />

          <linearGradient id={mobileParchmentGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#EFE1CA" />
            <stop offset="65%" stopColor="#F5E9D3" />
            <stop offset="100%" stopColor="#EFE0C6" />
          </linearGradient>

          <linearGradient id={mobileGoldGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#C48832" />
            <stop offset="48%" stopColor="#E0B463" />
            <stop offset="100%" stopColor="#D4A24C" />
          </linearGradient>

          <linearGradient id={mobileGoldBorderId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#A96E1F" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#F7DC9F" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#B87E2B" stopOpacity="0.45" />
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

        {/* Left Incoming Manuscript Stream */}
        <use
          href={`#${mobileLeftPathId}`}
          fill="none"
          stroke="#E2CFAF"
          strokeWidth="35"
          strokeLinecap="round"
        />
        <use
          href={`#${mobileLeftPathId}`}
          fill="none"
          stroke={`url(#${mobileParchmentGradId})`}
          strokeWidth="33"
          strokeLinecap="round"
        />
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

        {/* Right Outgoing Champagne-Gold Published Ribbon */}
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

      {/* Center Hub Medallion Framing BrandLogo */}
      <div className="pointer-events-auto absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
        <div className="rounded-full bg-[#1B1410] p-2 sm:p-2.5 ring-1 ring-[#D4A24C]/75 shadow-[0_14px_34px_-10px_rgba(46,31,15,0.45)] transition-transform duration-300 hover:scale-[1.03]">
          <div className="rounded-full ring-1 ring-[#D4A24C]/30 p-0.5">
            <BrandLogo className="h-14 w-14 sm:h-[74px] sm:w-[74px] lg:h-[84px] lg:w-[84px]" />
          </div>
        </div>
      </div>
    </section>
  );
}
