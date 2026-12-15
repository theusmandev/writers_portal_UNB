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
  allowDropCap: boolean;
} {
  if (!sanitizedHtml.trim() || typeof DOMParser === "undefined") {
    return { plainText: "", isUrduBio: false, allowDropCap: false };
  }

  const doc = new DOMParser().parseFromString(sanitizedHtml, "text/html");
  const body = doc.body;
  const plainText = (body.textContent || "").replace(/\s+/g, " ").trim();

  const urduCount = (plainText.match(URDU_CHAR_GLOBAL_REGEX) || []).length;
  const latinCount = (plainText.match(LATIN_CHAR_GLOBAL_REGEX) || []).length;
  const isUrduBio = urduCount > 0 && urduCount >= latinCount;

  const firstEl = body.firstElementChild as HTMLElement | null;
  const firstElText = (firstEl?.textContent || "").trim();
  const firstElAlign = firstEl?.style?.textAlign?.toLowerCase() || "";
  const firstElDir = firstEl?.getAttribute("dir")?.toLowerCase() || "";

  const allowDropCap =
    !isUrduBio &&
    firstEl?.tagName === "P" &&
    !firstEl.querySelector("img, iframe, [data-video-embed]") &&
    (!firstElDir || firstElDir === "ltr") &&
    (!firstElAlign || firstElAlign === "left") &&
    /^[A-Za-z]/.test(firstElText) &&
    firstElText.length >= 40;

  return { plainText, isUrduBio, allowDropCap };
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
  const titleIsUrdu = hasUrduScript(novel.novel_title);

  return (
    <div className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#E6D8C3] bg-[#FFFCF5] shadow-soft transition-all hover:-translate-y-1 hover:border-primary/35 hover:shadow-md dark:border-border dark:bg-card">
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
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-muted/20 p-5 text-center">
            <BookOpen className="mb-3 h-8 w-8 text-muted-foreground/30" />
            <span className="font-serif text-sm font-medium text-muted-foreground line-clamp-3">
              {novel.novel_title}
            </span>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <h3
          dir={titleIsUrdu ? "rtl" : "ltr"}
          className={`text-sm sm:text-base font-semibold text-foreground line-clamp-2 ${
            titleIsUrdu ? "urdu leading-[1.9]" : "font-serif leading-snug"
          }`}
        >
          {novel.novel_title}
        </h3>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {newBadge && (
            <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              New
            </span>
          )}
          {novel.novel_status === "Ongoing" && (
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider ${
                novel.is_completed
                  ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                  : "bg-primary/10 text-primary"
              }`}
            >
              {novel.is_completed ? "Completed" : "Ongoing"} &middot;{" "}
              {novel.published_episode_count} {novel.published_episode_count === 1 ? "ep" : "eps"}
            </span>
          )}
          {novel.genre && (
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {novel.genre}
            </span>
          )}
        </div>
        <div className="mt-auto pt-3.5">
          {novelUrl ? (
            <a
              href={novelUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Read Urdu novel ${novel.novel_title} online`}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-primary/20 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
            >
              Read Novel
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            </a>
          ) : (
            <span className="inline-flex w-full items-center justify-center rounded-xl bg-muted px-3 py-2 text-xs font-semibold text-muted-foreground">
              Coming Soon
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
      <div>
        <SEO
          type="profile"
          title="Featured Writer — Urdu Novel Bank"
          description="Loading featured writer profile."
        />

        <section className="bg-hero text-primary-foreground border-b border-primary/20">
          <div className="mx-auto max-w-4xl px-5 py-12 sm:py-16">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
              <div className="size-20 sm:size-24 shrink-0 animate-pulse rounded-full border-2 border-primary-foreground/30 bg-primary-foreground/15" />
              <div className="flex-1 space-y-3">
                <div className="h-4 w-44 animate-pulse rounded bg-primary-foreground/25" />
                <div className="h-9 w-64 max-w-full animate-pulse rounded-lg bg-primary-foreground/25" />
                <div className="flex gap-2">
                  <div className="h-6 w-28 animate-pulse rounded-full bg-primary-foreground/20" />
                  <div className="h-6 w-24 animate-pulse rounded-full bg-primary-foreground/20" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-4xl px-5 py-10 md:py-12 space-y-10">
          <div className="flex items-center justify-between gap-3">
            <div className="h-5 w-44 animate-pulse rounded bg-muted" />
            <div className="h-9 w-32 animate-pulse rounded-lg bg-muted" />
          </div>

          <div className="rounded-2xl border border-[#E6D8C3] bg-[#FFFCF5] p-6 shadow-sm sm:p-10 md:p-12 dark:border-border dark:bg-card">
            <div className="mb-6 h-4 w-32 animate-pulse rounded bg-muted" />
            <div className="space-y-3">
              <div className="h-4 w-full animate-pulse rounded bg-muted/80" />
              <div className="h-4 w-11/12 animate-pulse rounded bg-muted/80" />
              <div className="h-4 w-4/5 animate-pulse rounded bg-muted/80" />
              <div className="mt-6 aspect-video w-full animate-pulse rounded-xl bg-muted/60" />
              <div className="h-4 w-full animate-pulse rounded bg-muted/80" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-muted/80" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 sm:gap-5">
            {[0, 1, 2, 3].map((item) => (
              <div
                key={item}
                className="aspect-[2/3] animate-pulse rounded-2xl border border-[#E6D8C3] bg-muted/40 dark:border-border"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ── Not found / fetch error ───────────────────────────────────────────────
  if (notFound || fetchError || !writer) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-4xl items-center justify-center px-5 py-16">
        <SEO
          noindex
          title="Writer Not Found — Urdu Novel Bank"
          description="The featured writer you're looking for could not be found."
        />

        <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E6D8C3] bg-[#FFFCF5] text-center shadow-elegant dark:border-border dark:bg-card">
          <div
            className="h-1.5 w-full"
            style={{ background: "var(--gradient-hero)" }}
            aria-hidden="true"
          />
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
              <Button asChild size="sm" variant="outline" className="bg-background">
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
  const primaryGenres = Array.from(
    new Set(novels.map((n) => n.genre?.trim()).filter((g): g is string => Boolean(g))),
  ).slice(0, 3);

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
    <div className="bg-background text-foreground">
      <SEO
        title={`${displayName} — Featured Writer — Urdu Novel Bank`}
        description={seoDescription}
        type="profile"
        image={seoImage}
        jsonLd={profileJsonLd}
      />

      {/* ── Literary Hero ── */}
      <section className="bg-hero text-primary-foreground border-b border-primary/20">
        <div className="mx-auto max-w-4xl px-5 py-12 sm:py-16">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
            {/* Circular Monogram Medallion */}
            <div
              aria-hidden="true"
              className="flex size-20 sm:size-24 shrink-0 items-center justify-center rounded-full border-2 border-primary-foreground/35 bg-primary-foreground/15 shadow-elegant backdrop-blur-sm"
            >
              <span
                className={
                  displayNameIsUrdu
                    ? "urdu text-3xl sm:text-4xl font-semibold text-primary-foreground leading-none"
                    : "font-display text-2xl sm:text-3xl font-bold tracking-tight text-primary-foreground"
                }
              >
                {getAuthorInitials(displayName)}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground/80">
                  Featured Writer
                </span>
                <span aria-hidden="true" className="text-xs text-primary-foreground/45 select-none">
                  &bull;
                </span>
                <span
                  dir="rtl"
                  className="urdu rounded-full border border-primary-foreground/25 bg-primary-foreground/15 px-2.5 py-0.5 text-xs text-primary-foreground leading-[1.8]"
                >
                  نمایاں ادیب
                </span>
              </div>

              {displayNameIsUrdu ? (
                <h1
                  dir="rtl"
                  className="urdu w-fit max-w-full mt-2 text-3xl font-semibold text-primary-foreground sm:text-4xl leading-[2.0]"
                >
                  {displayName}
                </h1>
              ) : (
                <h1 className="mt-2 font-display text-3xl font-semibold leading-tight text-balance sm:text-4xl lg:text-[2.65rem]">
                  {displayName}
                </h1>
              )}

              {fullNameIsDistinct && (
                <p
                  dir={fullNameIsUrdu ? "rtl" : "ltr"}
                  className={`mt-1 text-sm sm:text-base text-primary-foreground/85 ${
                    fullNameIsUrdu ? "urdu leading-[1.9]" : ""
                  }`}
                >
                  {writer.full_name}
                </p>
              )}

              {(novels.length > 0 || primaryGenres.length > 0) && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {novels.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-foreground/25 bg-primary-foreground/15 px-3 py-1 text-xs font-medium text-primary-foreground backdrop-blur-sm">
                      <BookOpen className="h-3.5 w-3.5 shrink-0" />
                      {novels.length} {novels.length === 1 ? "Published Novel" : "Published Novels"}
                    </span>
                  )}
                  {primaryGenres.map((genre) => (
                    <span
                      key={genre}
                      className="inline-flex items-center rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1 text-xs font-medium text-primary-foreground/90"
                    >
                      {genre}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── Body ── */}
      <div className="mx-auto max-w-4xl space-y-10 px-5 py-10 md:py-12">
        {/* Top Breadcrumb & Share Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
          <nav
            aria-label="Writers breadcrumb"
            className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
          >
            <Link
              to="/writers"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-primary"
            >
              <ArrowLeft className="h-4 w-4" />
              All Writers
            </Link>
            <span className="text-border select-none">/</span>
            <Link
              to="/writers/featured"
              className="font-medium text-foreground/80 transition-colors hover:text-primary"
            >
              Featured Writers
            </Link>
          </nav>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleShare()}
            className="border-[#D8C5AE] bg-[#FFFCF5] hover:bg-card dark:border-border dark:bg-card"
          >
            {copied ? (
              <>
                <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-700 dark:text-emerald-400">Link copied!</span>
              </>
            ) : (
              <>
                <Share2 className="mr-1.5 h-3.5 w-3.5 text-primary" />
                <span>Share Profile</span>
              </>
            )}
          </Button>
        </div>

        {/* ── Framed Editorial Biography Card ── */}
        <section
          aria-label="Writer biography"
          className="rounded-2xl border border-[#E6D8C3] bg-[#FFFCF5] p-6 shadow-sm sm:p-10 md:p-12 dark:border-border dark:bg-card"
        >
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3.5">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
              About the Author
            </h2>
            <span dir="rtl" className="urdu text-sm text-muted-foreground leading-[1.8]">
              مصنف کا تعارف
            </span>
          </div>

          {sanitizedBio ? (
            <div
              dir={bioAnalysis.isUrduBio ? "rtl" : "ltr"}
              className={`flow-root prose prose-lg prose-stone max-w-none dark:prose-invert prose-a:text-primary prose-a:underline-offset-4 hover:prose-a:text-primary/80 prose-blockquote:border-primary/40 prose-img:rounded-xl prose-img:border prose-img:border-[#E6D8C3] ${
                bioAnalysis.isUrduBio
                  ? "urdu leading-[2.1] prose-headings:font-urdu prose-headings:leading-[1.9] prose-p:leading-[2.1]"
                  : `font-sans leading-relaxed prose-headings:font-display [&_[dir=rtl]]:font-urdu [&_[dir=rtl]]:text-right [&_[dir=rtl]]:leading-[2.1] ${
                      bioAnalysis.allowDropCap
                        ? "[&>p:first-child::first-letter]:float-left [&>p:first-child::first-letter]:mr-3.5 [&>p:first-child::first-letter]:mt-1 [&>p:first-child::first-letter]:font-display [&>p:first-child::first-letter]:text-5xl [&>p:first-child::first-letter]:font-semibold [&>p:first-child::first-letter]:leading-[0.85] [&>p:first-child::first-letter]:text-primary"
                        : ""
                    }`
              }`}
              dangerouslySetInnerHTML={{ __html: sanitizedBio }}
            />
          ) : (
            <div className="rounded-xl border border-dashed border-[#D8C5AE] bg-[#FAF4EA]/60 px-6 py-8 text-center dark:border-border dark:bg-muted/20">
              <p className="text-sm text-muted-foreground">
                Author biography is currently being updated. Explore their published novels below.
              </p>
              <p
                dir="rtl"
                className="urdu mt-1.5 text-center text-sm text-muted-foreground leading-[2.0]"
              >
                مصنف کا تفصیلی تعارف جلد شامل کر دیا جائے گا۔ ذیل میں ان کے شائع شدہ ناولز ملاحظہ
                فرمائیں۔
              </p>
            </div>
          )}
        </section>

        {/* ── Published Novels Showcase ── */}
        {novels.length > 0 && (
          <section aria-label="Published novels" className="space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/70 pb-3">
              <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Published Novels ({novels.length})
              </h2>
              <span dir="rtl" className="urdu text-sm text-muted-foreground leading-[1.8]">
                شائع شدہ ناولز
              </span>
            </div>

            {novelsWithCovers.length > 0 && (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 md:grid-cols-4">
                {novelsWithCovers.map((novel, idx) => (
                  <NovelCoverCard key={`cover-${novel.novel_title}-${idx}`} novel={novel} />
                ))}
              </div>
            )}

            {novelsWithoutCovers.length > 0 && (
              <ul className="space-y-3">
                {novelsWithoutCovers.map((novel, idx) => {
                  const newBadge = isNovelNew(novel);
                  const novelUrl = novel.resolved_published_url || novel.published_url;
                  const titleIsUrdu = hasUrduScript(novel.novel_title);

                  return (
                    <li
                      key={`list-${novel.novel_title}-${idx}`}
                      className="flex flex-col gap-3 rounded-xl border border-[#E6D8C3] bg-[#FFFCF5] px-5 py-4 shadow-soft sm:flex-row sm:items-center sm:justify-between dark:border-border dark:bg-card"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <BookOpen className="mt-1 h-4 w-4 shrink-0 text-primary" />
                        <div className="min-w-0">
                          {novelUrl ? (
                            <a
                              href={novelUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Read Urdu novel ${novel.novel_title} online`}
                              dir={titleIsUrdu ? "rtl" : "ltr"}
                              className={`inline-flex items-center gap-1.5 font-semibold text-primary underline-offset-4 hover:underline ${
                                titleIsUrdu ? "urdu text-base leading-[1.9]" : ""
                              }`}
                            >
                              <span>{novel.novel_title}</span>
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                            </a>
                          ) : (
                            <span
                              dir={titleIsUrdu ? "rtl" : "ltr"}
                              className={`font-semibold text-foreground ${
                                titleIsUrdu ? "urdu text-base leading-[1.9]" : ""
                              }`}
                            >
                              {novel.novel_title}
                            </span>
                          )}

                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            {newBadge && (
                              <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                New
                              </span>
                            )}
                            {novel.novel_status === "Ongoing" && (
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                                  novel.is_completed
                                    ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                                    : "bg-primary/10 text-primary"
                                }`}
                              >
                                {novel.is_completed ? "Completed" : "Ongoing"} &middot;{" "}
                                {novel.published_episode_count}{" "}
                                {novel.published_episode_count === 1 ? "episode" : "episodes"}
                              </span>
                            )}
                            {novel.genre && (
                              <span className="text-xs font-medium text-muted-foreground">
                                {novel.genre}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {novelUrl && (
                        <Button asChild size="sm" variant="outline" className="shrink-0 bg-card">
                          <a href={novelUrl} target="_blank" rel="noopener noreferrer">
                            Read Novel
                            <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                          </a>
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {/* ── Social Media / Connect Card ── */}
        {socialHref &&
          (() => {
            const { name, Icon, actionText, colorClass, accentClass } =
              getSocialPlatform(socialHref);
            const handle = extractHandle(socialHref, name);

            return (
              <section aria-label="Social media">
                <div className="relative w-full overflow-hidden rounded-2xl border border-[#E6D8C3] bg-[#FFFCF5] shadow-soft dark:border-border dark:bg-card">
                  <div className={`absolute bottom-0 left-0 top-0 w-1.5 ${accentClass}`} />

                  <div className="p-6 pl-8 sm:p-8 sm:pl-10">
                    <div className="mb-3 flex items-center gap-2">
                      <Icon className="h-4 w-4 text-muted-foreground" />
                      <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                        Connect With the Author
                      </span>
                    </div>

                    {displayNameIsUrdu ? (
                      <h2
                        dir="rtl"
                        className="urdu w-fit max-w-full mb-1 text-2xl sm:text-3xl font-semibold text-foreground leading-[2.0]"
                      >
                        {displayName}
                      </h2>
                    ) : (
                      <h2 className="mb-1 font-display text-2xl sm:text-3xl font-semibold text-foreground">
                        {displayName}
                      </h2>
                    )}

                    {handle && <p className="mb-3 text-sm font-medium text-primary">{handle}</p>}

                    <p className="mb-6 max-w-xl text-sm leading-relaxed text-muted-foreground">
                      Stay in touch with <bdi>{displayName}</bdi> for exclusive story updates,
                      behind-the-scenes notes, and new releases.
                    </p>

                    <a
                      href={socialHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex w-full sm:w-auto items-center justify-center rounded-xl px-6 py-3 text-sm font-semibold transition-transform hover:scale-[1.01] active:scale-[0.99] ${colorClass}`}
                    >
                      {actionText}
                      <ExternalLink className="ml-2 h-4 w-4" />
                    </a>
                  </div>
                </div>
              </section>
            );
          })()}
      </div>
    </div>
  );
}
