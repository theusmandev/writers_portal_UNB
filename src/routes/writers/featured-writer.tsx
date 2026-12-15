import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Check,
  ExternalLink,
  Facebook,
  Instagram,
  Link as LinkIcon,
  Share2,
  Sparkles,
  Twitter,
  UserRound,
  Video,
  Youtube,
} from "lucide-react";
import { optimizeCoverImageUrl, sanitizeHtml } from "@/lib/sanitize";
import { getFeaturedWriterBySlug } from "@/services/portalApi";
import type { FeaturedWriterPublic } from "@/lib/supabase.types";
import { Button } from "@/components/ui/button";
import { SEO } from "@/components/SEO";

// ── Types ─────────────────────────────────────────────────────────────────────

type Novel = FeaturedWriterPublic["published_novels"][number];

// ── Helpers ───────────────────────────────────────────────────────────────────

const URDU_CHAR_REGEX = /[\u0600-\u06FF]/;
const URDU_CHAR_GLOBAL_REGEX = /[\u0600-\u06FF]/g;
const LATIN_CHAR_GLOBAL_REGEX = /[A-Za-z]/g;

function hasUrduScript(text: string): boolean {
  return URDU_CHAR_REGEX.test(text);
}

function getAuthorInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "F";
  if (hasUrduScript(name)) {
    return words[0]?.charAt(0) || "م";
  }
  if (words.length >= 2) {
    return `${words[0]?.charAt(0) || ""}${words[words.length - 1]?.charAt(0) || ""}`.toUpperCase();
  }
  return (words[0] || "F").slice(0, 2).toUpperCase();
}

function normalizeSocialHref(rawLink: string | null | undefined): string | null {
  const trimmed = rawLink?.trim();
  if (!trimmed) return null;
  if (/^(?:javascript|data|vbscript):/i.test(trimmed)) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.includes("://")) return null;
  return `https://${trimmed}`;
}

function isNovelNew(novel: Novel): boolean {
  if (novel.novel_status === "Ongoing") return true;
  if (novel.novel_status === "Complete" && novel.novel_published_at) {
    return Date.now() - new Date(novel.novel_published_at).getTime() <= 7 * 24 * 60 * 60 * 1000;
  }
  return false;
}

function analyzeBioContent(sanitizedHtml: string): {
  plainText: string;
  isUrduBio: boolean;
} {
  if (!sanitizedHtml.trim() || typeof DOMParser === "undefined") {
    return { plainText: "", isUrduBio: false };
  }

  const doc = new DOMParser().parseFromString(sanitizedHtml, "text/html");
  const plainText = (doc.body.textContent || "").replace(/\s+/g, " ").trim();

  const urduCount = (plainText.match(URDU_CHAR_GLOBAL_REGEX) || []).length;
  const latinCount = (plainText.match(LATIN_CHAR_GLOBAL_REGEX) || []).length;
  const isUrduBio = urduCount > 0 && urduCount >= latinCount;

  return { plainText, isUrduBio };
}

function getSocialPlatform(url: string) {
  const lowerUrl = url.toLowerCase();
  if (lowerUrl.includes("instagram.com"))
    return {
      name: "Instagram",
      Icon: Instagram,
      actionText: "Follow on Instagram",
      colorClass: "bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 text-white",
      accentClass: "bg-gradient-to-b from-amber-500 via-pink-500 to-purple-600",
    };
  if (lowerUrl.includes("facebook.com"))
    return {
      name: "Facebook",
      Icon: Facebook,
      actionText: "Follow on Facebook",
      colorClass: "bg-[#1877F2] text-white hover:bg-[#1877F2]/90",
      accentClass: "bg-[#1877F2]",
    };
  if (lowerUrl.includes("twitter.com") || lowerUrl.includes("x.com"))
    return {
      name: "Twitter/X",
      Icon: Twitter,
      actionText: "Follow on X",
      colorClass:
        "bg-black text-white dark:bg-white dark:text-black hover:bg-black/90 dark:hover:bg-white/90",
      accentClass: "bg-black dark:bg-white",
    };
  if (lowerUrl.includes("youtube.com"))
    return {
      name: "YouTube",
      Icon: Youtube,
      actionText: "Subscribe on YouTube",
      colorClass: "bg-[#FF0000] text-white hover:bg-[#FF0000]/90",
      accentClass: "bg-[#FF0000]",
    };
  if (lowerUrl.includes("tiktok.com"))
    return {
      name: "TikTok",
      Icon: Video,
      actionText: "Follow on TikTok",
      colorClass:
        "bg-black text-white dark:bg-white dark:text-black hover:bg-black/90 dark:hover:bg-white/90",
      accentClass: "bg-black dark:bg-white",
    };
  return {
    name: "Social Media Profile",
    Icon: LinkIcon,
    actionText: "Visit Profile",
    colorClass: "bg-primary text-primary-foreground hover:bg-primary/90",
    accentClass: "bg-primary",
  };
}

function extractHandle(url: string, platformName: string): string | null {
  try {
    const urlObj = new URL(url.startsWith("http") ? url : `https://${url}`);
    let pathname = urlObj.pathname;
    if (pathname.endsWith("/")) pathname = pathname.slice(0, -1);
    const parts = pathname.split("/").filter(Boolean);
    const lastPart = parts[parts.length - 1];

    if (!lastPart) return null;

    if (platformName === "YouTube" || platformName === "TikTok") {
      const username = parts.find((p) => p.startsWith("@"));
      if (username) return username;
      if (platformName === "YouTube" && parts[0] === "c") return `@${lastPart}`;
      return `@${lastPart}`;
    }

    if (["Instagram", "Twitter/X", "Facebook"].includes(platformName)) {
      if (lastPart.toLowerCase() === "profile.php" || lastPart.toLowerCase() === "pages")
        return null;
      return lastPart.startsWith("@") ? lastPart : `@${lastPart}`;
    }
    return null;
  } catch {
    return null;
  }
}

function NovelCoverCard({ novel }: { novel: Novel }) {
  const [imageError, setImageError] = useState(false);
  const newBadge = isNovelNew(novel);
  const novelUrl = novel.resolved_published_url || novel.published_url;

  return (
    <div className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-soft transition-all hover:-translate-y-1 hover:shadow-md">
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-muted/40">
        {!imageError && novel.public_cover_image_url ? (
          <img
            src={optimizeCoverImageUrl(novel.public_cover_image_url, 420)}
            alt={`Cover of ${novel.novel_title}`}
            loading="lazy"
            decoding="async"
            width={300}
            height={450}
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-muted/20">
            <BookOpen className="mb-3 h-8 w-8 text-muted-foreground/30" />
            <span className="font-serif text-sm font-medium text-muted-foreground line-clamp-3">
              {novel.novel_title}
            </span>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-2 sm:p-3 md:p-4">
        <h3 className="font-serif text-xs sm:text-sm md:text-base font-semibold leading-snug text-foreground line-clamp-2">
          {novel.novel_title}
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-1 sm:gap-2">
          {newBadge && (
            <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-1.5 sm:px-2 py-0.5 text-[8px] sm:text-[9px] font-bold uppercase tracking-wider text-emerald-600">
              New
            </span>
          )}
          {novel.novel_status === "Ongoing" && (
            <span
              className={`inline-flex items-center rounded-full px-1.5 sm:px-2 py-0.5 text-[8px] sm:text-[9px] font-bold uppercase tracking-wider ${novel.is_completed ? "bg-emerald-100 text-emerald-800" : "bg-primary/10 text-primary"}`}
            >
              {novel.is_completed ? "Completed" : "Ongoing"} • {novel.published_episode_count}{" "}
              {novel.published_episode_count === 1 ? "ep" : "eps"}
            </span>
          )}
          {novel.genre && (
            <span className="text-[8px] sm:text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {novel.genre}
            </span>
          )}
        </div>
        <div className="mt-auto pt-3 sm:pt-4">
          {novelUrl ? (
            <a
              href={novelUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Read Urdu novel ${novel.novel_title} online`}
              className="inline-flex w-full items-center justify-center gap-1 sm:gap-1.5 rounded-lg sm:rounded-xl bg-primary/10 px-2 py-1.5 sm:px-3 sm:py-2 text-[9px] sm:text-[10px] font-semibold text-primary transition-colors hover:bg-primary/20"
            >
              Read <span className="hidden sm:inline">&nbsp;Novel</span>{" "}
              <ExternalLink className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
            </a>
          ) : (
            <span className="inline-flex w-full items-center justify-center rounded-lg sm:rounded-xl bg-muted px-2 py-1.5 sm:px-3 sm:py-2 text-[9px] sm:text-[10px] font-semibold text-muted-foreground">
              Soon
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function FeaturedWriterPage() {
  const { slug } = useParams<{ slug: string }>();
  const [writer, setWriter] = useState<FeaturedWriterPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [sanitizedBio, setSanitizedBio] = useState("");
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setNotFound(false);
    setFetchError(null);
    setWriter(null);
    setSanitizedBio("");

    async function load() {
      if (!slug) {
        if (!cancelled) {
          setNotFound(true);
          setLoading(false);
        }
        return;
      }

      const res = await getFeaturedWriterBySlug(slug);
      if (cancelled) return;

      if (!res.success) {
        setFetchError(res.error);
        setLoading(false);
        return;
      }

      if (!res.data) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      setWriter(res.data);

      if (res.data.featured_bio) {
        setSanitizedBio(sanitizeHtml(res.data.featured_bio));
      }

      setLoading(false);
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const bioAnalysis = useMemo(() => analyzeBioContent(sanitizedBio), [sanitizedBio]);
  const displayName = writer?.pen_name?.trim() || writer?.full_name || "Featured Writer";

  // ── Loading Skeleton ───────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="bg-[#FCF9F4]">
        <SEO
          type="profile"
          title="Featured Writer — Urdu Novel Bank"
          description="Loading featured writer profile."
        />

        <section
          className="border-b border-[#C99A5B]/30 bg-[#1B1410] text-[#FAF5EC]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 25%, rgba(196, 138, 66, 0.22), transparent 55%)",
          }}
        >
          <div className="mx-auto max-w-[740px] px-5 sm:px-8 py-10 sm:py-12">
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="size-16 sm:size-20 shrink-0 animate-pulse rounded-full border border-[#C99A5B]/40 bg-[#C99A5B]/15" />
              <div className="flex-1 space-y-2.5">
                <div className="h-3 w-32 animate-pulse rounded bg-[#D8AE76]/30" />
                <div className="h-8 w-56 max-w-full animate-pulse rounded-md bg-[#FAF5EC]/20" />
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-[740px] px-5 sm:px-8 py-10 sm:py-14">
          <div className="mb-8 flex items-center justify-between gap-3 border-b border-[#EFEAE2] pb-4">
            <div className="h-4 w-44 animate-pulse rounded bg-[#EFEAE2]" />
            <div className="h-7 w-24 animate-pulse rounded bg-[#EFEAE2]" />
          </div>

          <div className="space-y-4">
            <div className="h-4 w-full animate-pulse rounded bg-[#EFEAE2]" />
            <div className="h-4 w-11/12 animate-pulse rounded bg-[#EFEAE2]" />
            <div className="h-4 w-4/5 animate-pulse rounded bg-[#EFEAE2]" />
            <div className="my-6 aspect-video w-full animate-pulse rounded-xl bg-[#F5F2EC]" />
            <div className="h-4 w-full animate-pulse rounded bg-[#EFEAE2]" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-[#EFEAE2]" />
          </div>
        </div>

        <div className="border-t border-[#EFEAE2] bg-background">
          <div className="mx-auto max-w-3xl px-5 py-12 md:py-16">
            <div className="grid grid-cols-3 gap-3 md:grid-cols-4 md:gap-4">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="aspect-[2/3] animate-pulse rounded-2xl border border-border bg-muted/40"
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Not found / fetch error ───────────────────────────────────────────────
  if (notFound || fetchError || !writer) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-3xl items-center justify-center px-5 py-16">
        <SEO
          noindex
          title="Writer Not Found — Urdu Novel Bank"
          description="The featured writer you're looking for could not be found."
        />

        <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card text-center shadow-elegant">
          <div className="h-1 w-full bg-[#1B1410]" aria-hidden="true" />
          <div className="px-6 py-9 sm:px-8">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-border bg-muted/50">
              <UserRound className="h-8 w-8 text-muted-foreground/60" />
            </div>

            <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-foreground">
              Writer Not Found
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
              {fetchError
                ? "Something went wrong while loading this page. Please try again later."
                : "This featured writer profile doesn't exist or is no longer active."}
            </p>
            {fetchError && <p className="mt-2 text-xs text-muted-foreground/70">{fetchError}</p>}

            <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
              <Button asChild size="sm">
                <Link to="/writers/featured">
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                  Featured Writers
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/writers">
                  <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                  All Writers
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Found ─────────────────────────────────────────────────────────────────
  const novels = (writer.published_novels ?? []) as Novel[];
  const novelsWithCovers = novels.filter((n) => n.public_cover_image_url);
  const novelsWithoutCovers = novels.filter((n) => !n.public_cover_image_url);

  const displayNameIsUrdu = hasUrduScript(displayName);
  const fullNameIsDistinct =
    Boolean(writer.pen_name?.trim()) && writer.pen_name?.trim() !== writer.full_name;
  const fullNameIsUrdu = hasUrduScript(writer.full_name);

  const socialHref = normalizeSocialHref(writer.social_media_link);

  const handleShare = async () => {
    const url = window.location.href;
    const title = `${displayName} — Urdu Novel Bank`;

    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch (err) {
        console.error("Error sharing:", err);
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 2200);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const defaultSeoDescription = `Read the featured writer profile of ${displayName} on Urdu Novel Bank — discover their published novels and biography.`;
  const seoDescription = bioAnalysis.plainText
    ? bioAnalysis.plainText.length > 155
      ? `${bioAnalysis.plainText.slice(0, 155).trim()}...`
      : bioAnalysis.plainText
    : defaultSeoDescription;

  const firstCoverUrl = novelsWithCovers[0]?.public_cover_image_url;
  const seoImage = firstCoverUrl ? optimizeCoverImageUrl(firstCoverUrl, 1200) : undefined;

  const profileJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    name: `${displayName} — Featured Writer — Urdu Novel Bank`,
    description: seoDescription,
    ...(seoImage ? { image: seoImage } : {}),
    mainEntity: {
      "@type": "Person",
      name: displayName,
      description: seoDescription,
      jobTitle: "Urdu Novelist / Author",
      worksFor: {
        "@type": "Organization",
        name: "Urdu Novel Bank",
        url: "https://portal.urdunovelbanks.com",
      },
      ...(socialHref ? { sameAs: [socialHref] } : {}),
    },
  };

  return (
    <div>
      <SEO
        title={`${displayName} — Featured Writer — Urdu Novel Bank`}
        description={seoDescription}
        type="profile"
        image={seoImage}
        jsonLd={profileJsonLd}
      />

      {/* ── Deep Espresso Editorial Hero ── */}
      <section
        className="border-b border-[#C99A5B]/30 bg-[#1B1410] text-[#FAF5EC]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 25%, rgba(196, 138, 66, 0.22), transparent 55%)",
        }}
      >
        <div className="mx-auto max-w-[740px] px-5 sm:px-8 py-10 sm:py-12">
          <div className="flex items-center gap-4 sm:gap-5">
            {/* Circular Author Monogram Medallion */}
            <div
              aria-hidden="true"
              className="flex size-16 sm:size-20 shrink-0 items-center justify-center rounded-full border border-[#C99A5B]/50 bg-[#C99A5B]/15"
            >
              <span
                className={
                  displayNameIsUrdu
                    ? "urdu text-2xl sm:text-3xl font-semibold text-[#FAF5EC] leading-none"
                    : "font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#FAF5EC]"
                }
              >
                {getAuthorInitials(displayName)}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.2em] text-[#D8AE76]">
                FEATURED WRITER
              </p>

              {displayNameIsUrdu ? (
                <h1
                  dir="rtl"
                  className="urdu w-fit max-w-full mt-1.5 text-3xl font-semibold text-[#FAF5EC] sm:text-4xl leading-[2.0]"
                >
                  {displayName}
                </h1>
              ) : (
                <h1 className="mt-1.5 font-display text-3xl font-semibold leading-tight tracking-tight text-[#FAF5EC] sm:text-4xl">
                  {displayName}
                </h1>
              )}

              {fullNameIsDistinct && (
                <p
                  dir={fullNameIsUrdu ? "rtl" : "ltr"}
                  className={`mt-1 text-sm text-[#FAF5EC]/70 ${
                    fullNameIsUrdu ? "urdu w-fit max-w-full leading-[1.9]" : ""
                  }`}
                >
                  {writer.full_name}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── Soft Book-Paper Reading Canvas ── */}
      <div className="bg-[#FCF9F4] text-[#24201C]">
        <div className="mx-auto max-w-[740px] px-5 sm:px-8 py-10 sm:py-14">
          {/* Top Breadcrumb & Share Bar */}
          <div className="mb-8 sm:mb-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE2] pb-4">
            <nav
              aria-label="Writers breadcrumb"
              className="flex flex-wrap items-center gap-2 text-sm text-[#6B6258]"
            >
              <Link
                to="/writers"
                className="inline-flex items-center gap-1.5 transition-colors hover:text-[#16120F]"
              >
                <ArrowLeft className="h-4 w-4" />
                All Writers
              </Link>
              <span className="text-[#D9D1C5] select-none">/</span>
              <Link
                to="/writers/featured"
                className="font-medium text-[#24201C] transition-colors hover:text-[#9A5B13]"
              >
                Featured Writers
              </Link>
            </nav>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-[#6B6258] transition-colors hover:bg-[#FAF8F4] hover:text-[#16120F]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  <span className="text-emerald-700">Link copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="h-4 w-4" />
                  <span>Share Profile</span>
                </>
              )}
            </button>
          </div>

          {/* Editorial Biography Body (directly on white canvas) */}
          <section aria-label="Writer biography">
            <h2 className="sr-only">Biography</h2>
            {sanitizedBio ? (
              <div
                dir={bioAnalysis.isUrduBio ? "rtl" : "ltr"}
                className={`featured-editorial-prose ${bioAnalysis.isUrduBio ? "urdu" : ""}`}
                dangerouslySetInnerHTML={{ __html: sanitizedBio }}
              />
            ) : (
              <p className="text-sm italic text-[#6B6258]">No biography available yet.</p>
            )}
          </section>
        </div>
      </div>

      {/* ── Published Novels & Social Connect (Restored Original Cards) ── */}
      {(novels.length > 0 || socialHref) && (
        <div className="border-t border-[#EFEAE2] bg-background">
          <div className="mx-auto max-w-3xl px-5 py-12 md:py-16 space-y-12">
            {/* ── Published novels (exact original layout + link fallback) ── */}
            {novels.length > 0 && (
              <section aria-label="Published novels">
                <h2 className="mb-6 text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  Published Novels
                </h2>

                {novelsWithCovers.length > 0 && (
                  <div className="mb-6 grid grid-cols-3 gap-3 md:grid-cols-4 md:gap-4">
                    {novelsWithCovers.map((novel, idx) => (
                      <NovelCoverCard key={`cover-${idx}`} novel={novel} />
                    ))}
                  </div>
                )}

                {novelsWithoutCovers.length > 0 && (
                  <ul className="space-y-3">
                    {novelsWithoutCovers.map((novel, idx) => {
                      const newBadge = isNovelNew(novel);
                      const novelUrl = novel.resolved_published_url || novel.published_url;

                      return (
                        <li
                          key={`list-${idx}`}
                          className="flex items-start gap-3 rounded-xl border border-border bg-card px-5 py-4 shadow-soft"
                        >
                          <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                          <div className="flex-1 min-w-0">
                            {novelUrl ? (
                              <a
                                href={novelUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Read Urdu novel ${novel.novel_title} online`}
                                className="font-semibold text-primary hover:underline underline-offset-2 inline-flex items-center gap-1"
                              >
                                {novel.novel_title}
                                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                              </a>
                            ) : (
                              <span className="font-semibold">{novel.novel_title}</span>
                            )}
                            {newBadge && (
                              <span className="ml-2 inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-600 align-middle">
                                New
                              </span>
                            )}
                            {novel.novel_status === "Ongoing" && (
                              <span
                                className={`ml-2 inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider align-middle ${novel.is_completed ? "bg-emerald-100 text-emerald-800" : "bg-primary/10 text-primary"}`}
                              >
                                {novel.is_completed ? "Completed" : "Ongoing"} •{" "}
                                {novel.published_episode_count}{" "}
                                {novel.published_episode_count === 1 ? "episode" : "episodes"}
                              </span>
                            )}
                            {novel.genre && (
                              <span className="ml-1.5 text-xs text-muted-foreground align-middle">
                                · {novel.genre}
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            )}

            {/* ── Social media link (exact original card + Urdu non-italic safeguard) ── */}
            {socialHref &&
              (() => {
                const { name, Icon, actionText, colorClass, accentClass } =
                  getSocialPlatform(socialHref);
                const handle = extractHandle(socialHref, name);

                return (
                  <section aria-label="Social media">
                    <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-soft w-full">
                      <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${accentClass}`} />

                      <div className="p-6 pl-8">
                        <div className="flex items-center gap-2 mb-4">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                            Connect With
                          </span>
                        </div>

                        {displayNameIsUrdu ? (
                          <h2
                            dir="rtl"
                            className="urdu w-fit max-w-full text-2xl sm:text-3xl font-medium text-foreground mb-1 leading-[1.9]"
                          >
                            {displayName}
                          </h2>
                        ) : (
                          <h2 className="font-serif italic text-3xl font-medium text-foreground mb-1">
                            {displayName}
                          </h2>
                        )}

                        {handle && (
                          <p className="text-sm font-medium text-primary mb-4">{handle}</p>
                        )}

                        <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
                          Stay in touch with the writer for exclusive novel updates and new
                          releases.
                        </p>

                        <a
                          href={socialHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`block w-full rounded-xl px-4 py-3 text-center text-sm font-semibold transition-transform hover:scale-[1.02] active:scale-[0.98] ${colorClass}`}
                        >
                          {actionText}
                        </a>
                      </div>
                    </div>
                  </section>
                );
              })()}
          </div>
        </div>
      )}
    </div>
  );
}
