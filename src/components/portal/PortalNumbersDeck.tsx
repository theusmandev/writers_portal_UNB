import { Award, BookOpen, Feather, type LucideIcon } from "lucide-react";

export interface PortalNumbersDeckProps {
  writerCount?: number | undefined;
  isWritersLoading?: boolean | undefined;
}

interface StatsCardItem {
  readonly index: string;
  readonly value: string;
  readonly description: string;
  readonly Icon: LucideIcon;
  readonly iconWrapperClassName: string;
  readonly surfaceClassName: string;
  readonly stickyTiltClassName: string;
  readonly indexClassName: string;
  readonly valueClassName: string;
  readonly descriptionClassName: string;
}

const STATS_CARDS: readonly StatsCardItem[] = [
  {
    index: "01",
    value: "2,000+",
    description:
      "Published Urdu novels and stories across romance, mystery, thriller, and social fiction.",
    Icon: BookOpen,
    iconWrapperClassName:
      "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1B1410]/[0.07] text-[#9F5405]",
    surfaceClassName:
      "border border-[#E8D9BE] bg-[#FDF6E9] text-[#1B1410] shadow-[0_18px_42px_-16px_rgba(0,0,0,0.45)]",
    stickyTiltClassName:
      "sticky top-[94px] z-10 -rotate-[1.5deg] sm:top-[102px] lg:top-[112px] motion-reduce:static motion-reduce:rotate-0",
    indexClassName: "text-[#8B6D4B]",
    valueClassName: "text-[#1B1410]",
    descriptionClassName: "text-[#1B1410]/85",
  },
  {
    index: "02",
    value: "90+",
    description:
      "Registered Urdu writers with dedicated author profiles and featured monthly spotlights.",
    Icon: Feather,
    iconWrapperClassName:
      "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1B1410]/[0.09] text-[#7A3E08]",
    surfaceClassName:
      "border border-[#DFC79F] bg-[#EFE0C4] text-[#1B1410] shadow-[0_20px_46px_-16px_rgba(0,0,0,0.5)]",
    stickyTiltClassName:
      "sticky top-[108px] z-20 rotate-[1.2deg] sm:top-[118px] lg:top-[130px] motion-reduce:static motion-reduce:rotate-0",
    indexClassName: "text-[#7A5E3E]",
    valueClassName: "text-[#1B1410]",
    descriptionClassName: "text-[#1B1410]/85",
  },
  {
    index: "03",
    value: "3.5 Years",
    description:
      "Dedicated Urdu literary publishing, editorial formatting, and steady reader growth.",
    Icon: Award,
    iconWrapperClassName:
      "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D4A24C]/15 text-[#E6C27A] ring-1 ring-[#D4A24C]/35",
    surfaceClassName:
      "border border-[#D4A24C]/40 bg-gradient-to-br from-[#2C1E15] to-[#21160F] text-[#FAF3E7] shadow-[0_24px_54px_-14px_rgba(0,0,0,0.65)]",
    stickyTiltClassName:
      "sticky top-[122px] z-30 rotate-0 sm:top-[134px] lg:top-[148px] motion-reduce:static",
    indexClassName: "text-[#D4A24C]/85",
    valueClassName: "text-[#E6C27A]",
    descriptionClassName: "text-[#FAF3E7]/85",
  },
];

export function PortalNumbersDeck({ writerCount, isWritersLoading }: PortalNumbersDeckProps) {
  const showWritersShimmer = isWritersLoading === true && writerCount === undefined;
  const formattedWritersCount =
    typeof writerCount === "number" && Number.isFinite(writerCount) && writerCount > 0
      ? `${writerCount.toLocaleString("en-US")}+`
      : null;

  return (
    <section
      aria-labelledby="unb-numbers-heading"
      className="relative w-full overflow-x-clip bg-[linear-gradient(160deg,#1B1410_0%,#261B14_100%)] py-16 text-[#FAF3E7] sm:py-20 lg:py-28"
    >
      {/* Isolated decorative background layer (never clips or transforms sticky ancestors) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 top-12 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(212,162,76,0.08)_0%,rgba(212,162,76,0)_72%)] blur-2xl" />
        <div className="absolute -right-20 bottom-10 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(212,162,76,0.08)_0%,rgba(212,162,76,0)_72%)] blur-3xl" />

        <svg
          viewBox="0 0 1200 640"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
          className="h-full w-full opacity-[0.09]"
        >
          <path
            d="M -40 490 C 210 380, 420 530, 650 320 C 830 155, 990 120, 1240 210"
            stroke="#D4A24C"
            strokeWidth="1.5"
            strokeDasharray="6 9"
            strokeLinecap="round"
          />
          <path
            d="M 160 112 L 165.5 126.5 L 180 132 L 165.5 137.5 L 160 152 L 154.5 137.5 L 140 132 L 154.5 126.5 Z"
            stroke="#D4A24C"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          <path
            d="M 1030 432 L 1034 443 L 1045 447 L 1034 451 L 1030 462 L 1026 451 L 1015 447 L 1026 443 Z"
            stroke="#D4A24C"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <div className="relative z-10 mx-auto grid max-w-6xl grid-cols-1 items-start gap-10 px-5 lg:grid-cols-12 lg:gap-12">
        {/* Left column: sticky on desktop only for spacious mobile flow */}
        <div className="motion-safe:lg:sticky lg:top-[112px] lg:col-span-5 motion-reduce:static">
          <span
            dir="rtl"
            className="urdu mb-2.5 inline-block text-sm text-[#D4A24C]/90 !leading-normal !text-left"
          >
            اعداد و شمار
          </span>

          <h2
            id="unb-numbers-heading"
            className="font-display text-4xl font-bold tracking-tight leading-[1.08] text-[#FAF3E7] sm:text-5xl lg:text-[3.35rem]"
          >
            <span className="block">Urdu Novel Bank in</span>
            <span className="relative mt-1 inline-block font-['Lora',Georgia,serif] italic font-normal text-[#E6C27A]">
              numbers
              <svg
                aria-hidden="true"
                viewBox="0 0 180 14"
                preserveAspectRatio="none"
                fill="none"
                className="pointer-events-none absolute -bottom-1.5 left-0 h-[10px] w-full sm:-bottom-2 sm:h-[12px]"
              >
                <path
                  d="M 3 9 C 45 2.5, 110 12.5, 177 5.5"
                  stroke="#D4A24C"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
            </span>
          </h2>

          <p className="mt-5 max-w-sm text-sm leading-relaxed text-[#E8D9BE]/80 sm:text-[15px]">
            Real publishing scale and steady readership built alongside Urdu writers across Pakistan
            and beyond.
          </p>
        </div>

        {/* Right column: pure CSS sticky-stacking deck */}
        <div className="lg:col-span-7">
          <div className="mx-auto flex w-full max-w-[460px] flex-col gap-12 pb-6 sm:gap-16 lg:ml-auto lg:mr-0 lg:max-w-[490px] lg:gap-24 lg:pb-10">
            {STATS_CARDS.map((card) => {
              const Icon = card.Icon;
              const isWritersCard = card.index === "02";
              const displayValue =
                isWritersCard && formattedWritersCount ? formattedWritersCount : card.value;

              return (
                <article
                  key={card.index}
                  className={`flex min-h-[215px] flex-col justify-between rounded-[24px] p-6 transition-shadow sm:min-h-[245px] sm:rounded-[28px] sm:p-8 lg:min-h-[260px] ${card.surfaceClassName} ${card.stickyTiltClassName}`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <span
                      className={`text-xs font-semibold uppercase tracking-[0.22em] ${card.indexClassName}`}
                    >
                      {card.index}
                    </span>
                    <span aria-hidden="true" className={card.iconWrapperClassName}>
                      <Icon className="h-[18px] w-[18px]" strokeWidth={1.85} />
                    </span>
                  </div>

                  <div className="mt-6">
                    <p
                      className={`font-display text-5xl font-bold tracking-tight leading-none sm:text-[3.5rem] lg:text-6xl ${card.valueClassName}`}
                    >
                      {isWritersCard && showWritersShimmer ? (
                        <span
                          aria-label="Loading writer count"
                          className="inline-block h-[0.78em] w-[2.8ch] rounded-lg bg-[#1B1410]/10 align-baseline animate-pulse motion-reduce:animate-none"
                        />
                      ) : (
                        displayValue
                      )}
                    </p>
                    <p
                      className={`mt-3 max-w-[36ch] text-sm leading-relaxed opacity-85 sm:text-[15px] ${card.descriptionClassName}`}
                    >
                      {card.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
