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

const METADATA_PILLS = ["16 Sections", "23 Visual Guides", "Urdu PDF", "Free Download"] as const;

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
    description:
      "Read online or download the official illustrated Urdu Writer's Handbook covering all 16 chapters from submission to publication.",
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
        description="Read online or download our official 16-chapter illustrated Urdu Writer's Handbook. Learn every step from novel submission and live tracking to 9 publication stages and official emails."
        jsonLd={handbookJsonLd}
      />

      <PageHero
        eyebrow={`${HANDBOOK_CONFIG.edition} · Visual Writer Guide`}
        title={HANDBOOK_CONFIG.titleEn}
        titleUrdu={HANDBOOK_CONFIG.subtitleUr}
        description="A complete step-by-step illustrated guide for Urdu Novel Bank writers — from preparing your manuscript and tracking every stage to understanding all 10 official emails."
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

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Button
            asChild
            size="lg"
            className="h-auto min-h-10 py-2 bg-foreground text-background hover:bg-foreground/90 shadow-elegant border-transparent font-semibold"
          >
            <a {...downloadProps}>
              <Download className="mr-2 size-4 shrink-0" />
              <span>Download PDF</span>
              <span className="ml-1.5 text-primary-foreground/80 dark:text-foreground/80">
                (
                <span dir="rtl" className="urdu text-sm leading-normal">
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
            className="border-primary-foreground/30 bg-card/95 text-foreground hover:bg-card hover:text-foreground shadow-soft font-semibold"
          >
            <a href={previewUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-2 size-4 text-primary" />
              Open Fullscreen / New Tab
            </a>
          </Button>

          <Button
            asChild
            size="lg"
            variant="outline"
            className="border-primary-foreground/35 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
          >
            <Link to="/submit">
              Submit Your Novel <ArrowRight className="ml-2 size-4" />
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
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
                  <BookOpen className="size-5" />
                </div>
                <div>
                  <h2 id="handbook-reader-heading" className="font-display text-lg font-semibold">
                    Online Handbook Reader
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {fileName} · {HANDBOOK_CONFIG.edition}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                  <FileText className="size-3" />
                  {HANDBOOK_CONFIG.editionUr}
                </span>
              </div>
            </div>

            <div className="h-[70vh] min-h-[520px] sm:h-[82vh] w-full rounded-xl border border-border overflow-hidden bg-muted/20">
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
                    className="urdu mt-2 max-w-md text-base text-muted-foreground leading-loose"
                  >
                    مکمل ہینڈ بک پی ڈی ایف فائل جلد اپلوڈ کر دی جائے گی، یا آپ نیچے موجود ۱۶ ابواب
                    کی فہرست پڑھ سکتے ہیں۔
                  </p>
                  <p className="mt-2 max-w-md text-xs text-muted-foreground">
                    The downloadable PDF version is currently being prepared at{" "}
                    <code className="rounded bg-muted px-1.5 py-0.5">{fileName}</code>. You can
                    explore the complete 16-chapter guide below or try opening in a new tab.
                  </p>
                </div>
              ) : (
                <iframe
                  src={iframeSrc}
                  title="Urdu Novel Bank Official Writer Handbook"
                  className="w-full h-full border-0"
                  loading="lazy"
                />
              )}
            </div>

            {/* Mobile Fallback Bar */}
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start sm:items-center gap-2.5 text-sm text-foreground">
                <Smartphone className="mt-0.5 sm:mt-0 size-4 shrink-0 text-primary" />
                <p className="font-medium leading-snug">
                  Mobile browser par PDF theek na khule toh yahan click karein:
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button asChild size="sm" variant="outline" className="bg-card">
                  <a href={previewUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="mr-1.5 size-3.5" />
                    Open PDF in New Tab
                  </a>
                </Button>
                <Button asChild size="sm">
                  <a {...downloadProps}>
                    <Download className="mr-1.5 size-3.5" />
                    Download PDF
                  </a>
                </Button>
              </div>
            </div>
          </section>
        </FadeIn>

        {/* ── 16-Chapter Urdu Overview Grid ── */}
        <FadeIn>
          <section aria-labelledby="handbook-chapters-heading">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between border-b border-border pb-5">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                  <Layers className="size-3.5" />
                  Table of Contents
                </div>
                <h2
                  id="handbook-chapters-heading"
                  className="mt-1.5 font-display text-2xl font-semibold sm:text-3xl"
                >
                  What&apos;s Inside — 16 Chapters
                </h2>
              </div>
              <p dir="rtl" className="urdu text-lg text-muted-foreground sm:text-xl">
                مکمل ۱۶ ابواب اور ۲۳ تصویری رہنمائی اسکرین شاٹس کی فہرست
              </p>
            </div>

            <div dir="rtl" className="mt-6 grid gap-4 md:grid-cols-2">
              {HANDBOOK_CHAPTERS.map((chapter) => (
                <article
                  key={chapter.numberUr}
                  className="group rounded-xl border border-border bg-card p-5 shadow-soft transition-colors hover:border-primary/40"
                >
                  <div className="flex items-start gap-3.5">
                    <span className="urdu flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-sm font-bold text-primary leading-none">
                      {chapter.numberUr}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="urdu text-base sm:text-lg font-semibold text-foreground leading-relaxed">
                        {chapter.titleUr}
                      </h3>
                      <p className="urdu mt-1 text-sm text-muted-foreground leading-loose">
                        {chapter.summaryUr}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-xl border border-border bg-primary/5 p-6 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-display text-lg font-semibold">
                  Ready to submit your manuscript?
                </h3>
                <p dir="rtl" className="urdu mt-1 text-base text-muted-foreground leading-loose">
                  ہینڈ بک پڑھنے کے بعد اب آپ آسانی سے اپنا ناول جمع کروا سکتے ہیں یا اسٹیٹس چیک کر
                  سکتے ہیں۔
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <Button asChild>
                  <Link to="/submit">
                    Submit Your Novel <ArrowRight className="ml-2 size-4" />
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
