import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Download,
  ExternalLink,
  FileText,
  Layers,
  Smartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/portal/PageHero";
import { FadeIn } from "@/components/portal/FadeIn";
import { SEO } from "@/components/SEO";
import {
  HANDBOOK_CHAPTERS,
  HANDBOOK_CONFIG,
  getHandbookDownloadProps,
  getHandbookLinks,
} from "@/config/handbook";

const METADATA_PILLS = [
  `${HANDBOOK_CONFIG.chaptersCount} Chapters`,
  `${HANDBOOK_CONFIG.visualGuidesCount} Visual Guides`,
  "Urdu PDF",
  "Free Download",
] as const;

const LATIN_PHRASE_REGEX = /((?:\d+\s+)?\.?[A-Za-z][A-Za-z0-9./-]*(?:\s+[A-Za-z0-9./-]+)*)/g;

function BidiUrduText({ text }: { text: string }) {
  const parts = text.split(LATIN_PHRASE_REGEX);

  return (
    <>
      {parts.map((part, idx) =>
        part && idx % 2 === 1 ? (
          <bdi key={idx} dir="ltr" className="font-sans text-[0.9em] font-medium tracking-normal">
            {part}
          </bdi>
        ) : (
          <span key={idx}>{part}</span>
        ),
      )}
    </>
  );
}

export default function HandbookPage() {
  const { previewUrl, isGoogleDrive, fileName } = getHandbookLinks();
  const downloadProps = getHandbookDownloadProps();
  const [localPdfMissing, setLocalPdfMissing] = useState(false);

  useEffect(() => {
    if (isGoogleDrive || !previewUrl.startsWith("/")) {
      setLocalPdfMissing(false);
      return;
    }

    const controller = new AbortController();
    fetch(previewUrl, { method: "HEAD", signal: controller.signal })
      .then((res) => {
        const contentType = res.headers.get("content-type") || "";
        // Avoid recursive SPA fallback HTML rendering inside the PDF iframe before the file is hosted
        if (!res.ok || contentType.includes("text/html")) {
          setLocalPdfMissing(true);
        } else {
          setLocalPdfMissing(false);
        }
      })
      .catch(() => {
        // Ignore abort / offline probe errors and keep iframe default behavior
      });

    return () => controller.abort();
  }, [isGoogleDrive, previewUrl]);

  const iframeSrc = isGoogleDrive
    ? previewUrl
    : previewUrl.includes("#")
      ? previewUrl
      : `${previewUrl}#toolbar=1&navpanes=0&view=FitH`;

  const handbookJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: `${HANDBOOK_CONFIG.titleEn} — Urdu Novel Bank`,
    description: `Read online or download the official ${HANDBOOK_CONFIG.chaptersCount}-chapter illustrated Urdu Writer's Handbook (${HANDBOOK_CONFIG.visualGuidesCount} visual guides) covering submission to publication.`,
    url: "https://portal.urdunovelbanks.com/handbook",
    mainEntity: {
      "@type": "DigitalDocument",
      name: HANDBOOK_CONFIG.titleEn,
      alternateName: HANDBOOK_CONFIG.titleUr,
      inLanguage: ["ur", "en"],
      encodingFormat: "application/pdf",
      isAccessibleForFree: true,
    },
  };

  return (
    <div className="bg-background text-foreground">
      <SEO
        title="Official Writer's Handbook — Illustrated Urdu PDF Guide | Urdu Novel Bank"
        description={`Read online or download our official ${HANDBOOK_CONFIG.chaptersCount}-chapter illustrated Urdu Writer's Handbook (${HANDBOOK_CONFIG.visualGuidesCount} visual guides). Learn every step from novel submission and live tracking to 9 publication stages, spotlights, and official emails.`}
        jsonLd={handbookJsonLd}
      />

      <PageHero
        eyebrow={`${HANDBOOK_CONFIG.edition} · Visual Writer Guide`}
        title={HANDBOOK_CONFIG.titleEn}
        titleUrdu={HANDBOOK_CONFIG.subtitleUr}
        description={`A complete step-by-step illustrated guide (${HANDBOOK_CONFIG.chaptersCount} chapters, ${HANDBOOK_CONFIG.visualGuidesCount} visual guides) for Urdu Novel Bank writers — from preparing your manuscript and tracking every stage to understanding all 10 official emails.`}
      >
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {METADATA_PILLS.map((pill) => (
            <span
              key={pill}
              className="inline-flex items-center rounded-full border border-primary-foreground/25 bg-primary-foreground/15 px-3 py-1 text-xs font-medium tracking-wide text-primary-foreground backdrop-blur-sm"
            >
              {pill}
            </span>
          ))}
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-2.5 sm:gap-3">
          <Button
            asChild
            size="lg"
            className="h-auto min-h-11 py-2.5 bg-foreground text-background hover:bg-foreground/90 shadow-elegant border-transparent font-semibold whitespace-nowrap"
          >
            <a {...downloadProps}>
              <Download className="mr-2 size-4 shrink-0" />
              <span>Download PDF</span>
              <span className="ml-1.5 opacity-90">
                (
                <span dir="rtl" className="urdu text-sm leading-[2.1]">
                  ڈاؤن لوڈ کریں
                </span>
                )
              </span>
            </a>
          </Button>

          <Button
            asChild
            size="lg"
            variant="outline"
            className="min-h-11 border-primary-foreground/30 bg-card/95 text-foreground hover:bg-card hover:text-foreground shadow-soft font-semibold whitespace-nowrap"
          >
            <a href={previewUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-2 size-4 text-primary shrink-0" />
              <span>Open Fullscreen / New Tab</span>
            </a>
          </Button>

          <Button
            asChild
            size="lg"
            variant="outline"
            className="min-h-11 border-primary-foreground/35 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground whitespace-nowrap"
          >
            <Link to="/submit">
              <span>Submit Your Novel</span>
              <ArrowRight className="ml-2 size-4 shrink-0" />
            </Link>
          </Button>
        </div>
      </PageHero>

      <div className="mx-auto max-w-5xl px-4 sm:px-5 py-12 sm:py-16 space-y-14">
        {/* ── Online PDF Reader Card ── */}
        <FadeIn>
          <section
            aria-labelledby="handbook-reader-heading"
            className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-soft"
          >
            <div className="mb-4 flex flex-col gap-3 border-b border-border/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
                  <BookOpen className="size-5" />
                </div>
                <div className="min-w-0">
                  <h2 id="handbook-reader-heading" className="font-display text-lg font-semibold">
                    Online Handbook Reader
                  </h2>
                  <p className="truncate text-xs text-muted-foreground">
                    {fileName} &middot; {HANDBOOK_CONFIG.edition}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5">
                <p
                  dir="rtl"
                  className="urdu text-base font-semibold text-foreground/90 leading-[2.1]"
                >
                  آن لائن رائٹر ہینڈ بک ریڈر
                </p>
                <span
                  dir="rtl"
                  className="urdu inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300 leading-[2.1]"
                >
                  <FileText className="size-3 shrink-0" />
                  <span>{HANDBOOK_CONFIG.editionUr}</span>
                </span>
              </div>
            </div>

            {/* Minimal Editorial Inset Frame Around PDF Iframe */}
            <div className="rounded-xl border border-[#E6D8C3] bg-[#FAF4EA] p-2.5 sm:p-4 dark:border-border dark:bg-muted/20">
              <div className="h-[62vh] min-h-[420px] sm:h-[72vh] sm:min-h-[540px] max-h-[860px] w-full rounded-xl border border-[#D8C5AE] bg-[#F5EDE0] overflow-hidden shadow-xs dark:border-border dark:bg-background">
                {localPdfMissing ? (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                    <div className="flex size-14 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
                      <FileText className="size-7" />
                    </div>
                    <h3 className="mt-4 font-display text-xl font-semibold text-foreground">
                      Handbook PDF Reader Ready
                    </h3>
                    <p
                      dir="rtl"
                      className="urdu mt-2 max-w-md text-base text-muted-foreground leading-[2.1]"
                    >
                      مکمل ہینڈ بک پی ڈی ایف فائل جلد دستیاب ہو گی، یا آپ نیچے موجود{" "}
                      {HANDBOOK_CONFIG.chaptersCountUr} ابواب کی فہرست پڑھ سکتے ہیں۔
                    </p>
                    <p className="mt-2 max-w-md text-xs text-muted-foreground">
                      The downloadable PDF version is currently being prepared at{" "}
                      <code className="rounded bg-muted px-1.5 py-0.5">{fileName}</code>. You can
                      explore the {HANDBOOK_CONFIG.chaptersCount}-chapter overview below or try
                      opening in a new tab.
                    </p>
                  </div>
                ) : (
                  <iframe
                    src={iframeSrc}
                    title="Urdu Novel Bank Official Writer Handbook"
                    className="w-full h-full border-0 bg-[#F5EDE0]"
                    loading="lazy"
                  />
                )}
              </div>
            </div>

            {/* Mobile Fallback Bar */}
            <div className="mt-4 flex flex-col gap-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-2.5 min-w-0">
                <Smartphone className="mt-0.5 size-4 shrink-0 text-primary" />
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-semibold text-foreground leading-snug">
                    Having trouble viewing on mobile?
                  </p>
                  <p
                    dir="rtl"
                    className="urdu text-sm sm:text-base text-foreground/90 leading-[2.1]"
                  >
                    موبائل پر پڑھنے میں دشواری ہو تو نئے ٹیب میں کھولیں یا ڈاؤن لوڈ کریں
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 pl-6 lg:pl-0">
                <Button asChild size="sm" variant="outline" className="bg-card whitespace-nowrap">
                  <a href={previewUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="mr-1.5 size-3.5" />
                    <span>Open PDF in New Tab</span>
                  </a>
                </Button>
                <Button asChild size="sm" className="whitespace-nowrap">
                  <a {...downloadProps}>
                    <Download className="mr-1.5 size-3.5" />
                    <span>Download PDF</span>
                  </a>
                </Button>
              </div>
            </div>
          </section>
        </FadeIn>

        {/* ── Chapter Overview Grid ── */}
        <FadeIn>
          <section aria-labelledby="handbook-chapters-heading">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-border pb-5">
              <div className="text-left">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                  <Layers className="size-3.5" />
                  <span>What&apos;s Inside</span>
                </div>
                <h2
                  id="handbook-chapters-heading"
                  className="mt-1.5 font-display text-2xl font-semibold sm:text-3xl"
                >
                  {HANDBOOK_CONFIG.chaptersCount}-Chapter Overview
                </h2>
              </div>

              <div dir="rtl" className="text-right">
                <p className="urdu text-xl sm:text-2xl font-semibold text-foreground leading-[2.1]">
                  ہینڈ بک کے {HANDBOOK_CONFIG.chaptersCountUr} ابواب
                </p>
                <p className="urdu text-sm text-muted-foreground leading-[2.1]">
                  {HANDBOOK_CONFIG.visualGuidesCountUr} تصویری رہنمائی تصاویر اور مکمل مرحلہ وار
                  وضاحت کے ساتھ
                </p>
              </div>
            </div>

            <div dir="rtl" className="mt-6 grid gap-4 md:grid-cols-2">
              {HANDBOOK_CHAPTERS.map((chapter, idx) => {
                const isOddLastCard =
                  HANDBOOK_CHAPTERS.length % 2 === 1 && idx === HANDBOOK_CHAPTERS.length - 1;

                return (
                  <article
                    key={chapter.num}
                    className={`group rounded-xl border p-5 shadow-soft transition-colors hover:border-primary/45 ${
                      isOddLastCard
                        ? "md:col-span-2 border-amber-500/35 bg-gradient-to-l from-amber-500/10 via-card to-card"
                        : "border-border bg-card"
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <span
                        aria-hidden="true"
                        className="urdu flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-sm font-bold text-primary leading-none mt-1"
                      >
                        {chapter.numUr}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="urdu text-base sm:text-lg font-semibold text-foreground leading-[2.1]">
                          <BidiUrduText text={chapter.titleUr} />
                        </h3>
                        <p className="urdu mt-1 text-sm text-muted-foreground leading-[2.1]">
                          <BidiUrduText text={chapter.summaryUr} />
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-xl border border-border bg-primary/5 p-6 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-display text-lg font-semibold">
                  Ready to submit your manuscript?
                </h3>
                <p dir="rtl" className="urdu mt-1 text-base text-muted-foreground leading-[2.1]">
                  ہینڈ بک پڑھنے کے بعد اب آپ آسانی سے اپنا ناول جمع کروا سکتے ہیں یا اسٹیٹس چیک کر
                  سکتے ہیں۔
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <Button asChild>
                  <Link to="/submit">
                    <span>Submit Your Novel</span>
                    <ArrowRight className="ml-2 size-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/track">Track Submission</Link>
                </Button>
              </div>
            </div>
          </section>
        </FadeIn>
      </div>
    </div>
  );
}
