import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { BarChart2, ExternalLink, Home, LinkIcon, Loader2, Lock, RefreshCw } from "lucide-react";
import { getWriterDashboardByToken } from "@/services/portalApi";
import type { WriterDashboardData } from "@/lib/supabase.types";
import { BrandLogo } from "@/components/portal/BrandLogo";
import { Button } from "@/components/ui/button";
import { SEO } from "@/components/SEO";

// ── Constants ─────────────────────────────────────────────────────────────────

/** Every failure mode resolves to this exact string — no variation. */
const INVALID_MSG = "This link isn't valid or has expired.";
const INVALID_MSG_UR = "یہ نجی لنک دستیاب نہیں ہے یا اس کی میعاد ختم ہو چکی ہے۔";

/** Hold skeleton briefly after Looker Studio shell fires onLoad so GA4 charts finish painting. */
const REVEAL_HOLD_MS = 1600;
const SLOW_LOAD_MS = 10000;

// ── Shared Skeleton Visual ────────────────────────────────────────────────────

function AnalyticsSkeletonGrid() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none flex h-full w-full select-none flex-col justify-between gap-4 opacity-85"
    >
      {/* Top report bar placeholder */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6D8C3] bg-[#FAF4EA]/90 px-4 py-3 dark:border-border dark:bg-card/50">
        <div className="h-4 w-44 animate-pulse rounded-md bg-[#E8D9BE]/80 dark:bg-muted" />
        <div className="flex gap-2">
          <div className="h-6 w-24 animate-pulse rounded-md bg-[#E8D9BE]/70 dark:bg-muted" />
          <div className="h-6 w-28 animate-pulse rounded-md bg-[#E8D9BE]/70 dark:bg-muted" />
        </div>
      </div>

      {/* Centered Total Views KPI skeleton */}
      <div className="mx-auto flex w-full max-w-xs flex-col items-center justify-center gap-2.5 rounded-xl border border-[#E6D8C3] bg-[#FAF4EA]/95 p-5 shadow-xs dark:border-border dark:bg-card/60">
        <div className="h-3 w-24 animate-pulse rounded bg-[#D8C5AE]/75 dark:bg-muted" />
        <div className="h-9 w-32 animate-pulse rounded-lg bg-[#D4A24C]/25 dark:bg-primary/20" />
        <div className="h-2.5 w-20 animate-pulse rounded bg-[#E8D9BE]/80 dark:bg-muted" />
      </div>

      {/* Two side-by-side table skeletons */}
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1].map((col) => (
          <div
            key={col}
            className="space-y-3 rounded-xl border border-[#E6D8C3] bg-[#FAF4EA]/95 p-4 dark:border-border dark:bg-card/60"
          >
            <div className="flex items-center justify-between border-b border-[#E6D8C3]/80 pb-2.5">
              <div className="h-3.5 w-32 animate-pulse rounded bg-[#D8C5AE]/80 dark:bg-muted" />
              <div className="h-3.5 w-16 animate-pulse rounded bg-[#E8D9BE]/80 dark:bg-muted" />
            </div>
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="flex items-center justify-between gap-3">
                <div className="h-3 flex-1 animate-pulse rounded bg-[#E8D9BE]/75 dark:bg-muted" />
                <div className="h-3 w-12 animate-pulse rounded bg-[#D4A24C]/20 dark:bg-muted" />
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Two bottom donut-chart skeletons */}
      <div className="grid flex-1 gap-4 md:grid-cols-2">
        {[0, 1].map((chart) => (
          <div
            key={chart}
            className="flex flex-col items-center justify-center gap-4 rounded-xl border border-[#E6D8C3] bg-[#FAF4EA]/95 p-5 dark:border-border dark:bg-card/60"
          >
            <div className="h-3.5 w-36 self-start animate-pulse rounded bg-[#D8C5AE]/75 dark:bg-muted" />
            <div className="flex w-full flex-1 flex-wrap items-center justify-center gap-6">
              <div className="relative flex size-32 shrink-0 items-center justify-center rounded-full border-[14px] border-[#D8C5AE]/65 bg-transparent animate-pulse dark:border-muted">
                <div className="size-12 rounded-full bg-[#F5EDE0] dark:bg-background" />
              </div>
              <div className="w-28 space-y-2.5">
                <div className="h-2.5 w-full animate-pulse rounded bg-[#E8D9BE]/80 dark:bg-muted" />
                <div className="h-2.5 w-4/5 animate-pulse rounded bg-[#D4A24C]/25 dark:bg-muted" />
                <div className="h-2.5 w-3/4 animate-pulse rounded bg-[#E8D9BE]/70 dark:bg-muted" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function WriterStatsPage() {
  const { token } = useParams<{ token: string }>();
  const [dashboard, setDashboard] = useState<WriterDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  // Single boolean: valid or not. No third state that leaks information.
  const [valid, setValid] = useState(false);

  const [isIframeLoading, setIsIframeLoading] = useState(true);
  const [showSlowNotice, setShowSlowNotice] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);

  const revealTimerRef = useRef<number | null>(null);
  const slowTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    if (slowTimerRef.current !== null) {
      window.clearTimeout(slowTimerRef.current);
      slowTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    clearTimers();
    setLoading(true);
    setValid(false);
    setDashboard(null);
    setIsIframeLoading(true);
    setShowSlowNotice(false);
    setIframeKey(0);

    async function load() {
      // Treat missing / empty token identically to a bad token.
      if (!token?.trim()) {
        if (!cancelled) setLoading(false);
        return;
      }

      const res = await getWriterDashboardByToken(token);
      if (cancelled) return;

      // Both res.success=false (network error swallowed) and res.data=null
      // (unrecognised token) map to the same invalid state.
      if (res.success && res.data) {
        setDashboard(res.data);
        setValid(true);
      }
      setLoading(false);
    }

    void load();

    return () => {
      cancelled = true;
      clearTimers();
    };
  }, [token, clearTimers]);

  const embedUrl = dashboard?.looker_studio_embed_url?.trim() || "";
  const featuredSlug = dashboard?.featured_slug?.trim() || "";
  const displayName = dashboard?.pen_name?.trim() || dashboard?.full_name?.trim() || "Writer";

  useEffect(() => {
    if (loading || !valid || !embedUrl) {
      clearTimers();
      return;
    }

    slowTimerRef.current = window.setTimeout(() => {
      setShowSlowNotice(true);
    }, SLOW_LOAD_MS);

    return () => {
      clearTimers();
    };
  }, [loading, valid, embedUrl, iframeKey, clearTimers]);

  const handleReload = useCallback(() => {
    clearTimers();
    setShowSlowNotice(false);
    setIsIframeLoading(true);
    setIframeKey((k) => k + 1);
  }, [clearTimers]);

  const handleIframeLoad = useCallback(() => {
    if (slowTimerRef.current !== null) {
      window.clearTimeout(slowTimerRef.current);
      slowTimerRef.current = null;
    }
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
    }

    // Looker Studio fires onLoad before GA4 charts finish painting; hold skeleton briefly.
    revealTimerRef.current = window.setTimeout(() => {
      revealTimerRef.current = null;
      setIsIframeLoading(false);
      setShowSlowNotice(false);
    }, REVEAL_HOLD_MS);
  }, []);

  // ── Loading (initial token validation) ─────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <SEO
          noindex
          title="Loading… | Urdu Novel Bank"
          description="Loading analytics dashboard."
        />

        <header className="border-b border-border/70 bg-background/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-center gap-3.5">
              <BrandLogo className="h-11 w-11 shrink-0 rounded-full shadow-sm sm:h-12 sm:w-12" />
              <div className="space-y-2">
                <div className="h-5 w-52 animate-pulse rounded-md bg-muted" />
                <div className="h-4 w-40 animate-pulse rounded-md bg-muted/70" />
              </div>
            </div>
            <div className="flex gap-2">
              <div className="h-8 w-24 animate-pulse rounded-md bg-muted/70" />
              <div className="h-8 w-28 animate-pulse rounded-md bg-muted/70" />
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6 pb-16 sm:px-6 sm:py-8 sm:pb-20">
          <div className="overflow-hidden rounded-2xl border border-[#E6D8C3] bg-card shadow-elegant dark:border-border">
            <div
              className="h-1.5 w-full"
              style={{ background: "var(--gradient-hero)" }}
              aria-hidden="true"
            />
            <div className="bg-[#FAF4EA] p-2 sm:p-3.5 dark:bg-muted/20">
              <div className="relative h-[760px] min-h-[720px] w-full overflow-hidden rounded-xl border border-[#D8C5AE] bg-[#F5EDE0] p-4 sm:h-[860px] sm:p-6 lg:h-[980px] dark:border-border dark:bg-background">
                <AnalyticsSkeletonGrid />
                <div className="absolute inset-0 flex items-center justify-center p-4">
                  <div className="w-full max-w-md rounded-2xl border border-[#D8C5AE] bg-card/95 p-6 text-center shadow-elegant backdrop-blur-sm dark:border-border">
                    <Loader2 className="mx-auto size-7 animate-spin text-primary" />
                    <p className="mt-3 text-sm font-semibold text-foreground">
                      Verifying your private dashboard…
                    </p>
                    <p dir="rtl" className="urdu mt-1 text-sm text-muted-foreground leading-[2.1]">
                      آپ کا نجی ڈیش بورڈ لوڈ ہو رہا ہے…
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ── Invalid / not found ───────────────────────────────────────────────────
  // Identical DOM structure and wording regardless of why the token failed.
  if (!valid || !dashboard) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-16 text-foreground">
        <SEO
          noindex
          title="Link Unavailable | Urdu Novel Bank"
          description="The analytics link you followed is not available."
        />

        <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E6D8C3] bg-card shadow-elegant dark:border-border">
          <div
            className="h-1.5 w-full"
            style={{ background: "var(--gradient-hero)" }}
            aria-hidden="true"
          />
          <div className="px-6 py-8 text-center sm:px-8">
            <Link to="/" className="mx-auto inline-block" aria-label="Urdu Novel Bank">
              <BrandLogo className="h-14 w-14 rounded-full shadow-sm" />
            </Link>

            <div className="mx-auto mt-5 flex h-12 w-12 items-center justify-center rounded-full border border-border bg-muted/50">
              <LinkIcon className="h-5 w-5 text-muted-foreground" />
            </div>

            <h1 className="mt-4 font-display text-xl font-semibold text-foreground">
              Link Unavailable
            </h1>
            <p className="mt-2.5 text-sm text-muted-foreground">{INVALID_MSG}</p>
            <p
              dir="rtl"
              className="urdu mt-1.5 text-center text-sm text-muted-foreground leading-[2.1]"
            >
              {INVALID_MSG_UR}
            </p>

            <div className="mt-6">
              <Button asChild variant="outline" className="w-full sm:w-auto">
                <Link to="/">
                  <Home className="mr-1.5 size-4" />
                  Portal Home
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Valid dashboard ───────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SEO
        noindex
        title={`${displayName}'s Analytics | Urdu Novel Bank`}
        description="Private reader analytics dashboard."
      />

      {/* ── Branded Editorial Header ── */}
      <header className="border-b border-border/70 bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5 sm:items-center min-w-0">
            <Link
              to="/"
              className="shrink-0 transition-opacity hover:opacity-90"
              aria-label="Urdu Novel Bank Portal Home"
            >
              <BrandLogo className="h-11 w-11 rounded-full shadow-sm sm:h-12 sm:w-12" />
            </Link>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-lg font-semibold leading-tight text-foreground sm:text-xl">
                  {displayName}&rsquo;s Reader Analytics
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 dark:text-amber-300">
                  <Lock className="size-3 shrink-0" />
                  Private Dashboard
                </span>
              </div>
              <p
                dir="rtl"
                className="urdu w-fit max-w-full text-sm text-muted-foreground sm:text-base leading-[2.1]"
              >
                آپ کے ناولز کے لائیو قارئین کے اعداد و شمار
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {embedUrl && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleReload}
                className="bg-card whitespace-nowrap"
              >
                <RefreshCw className={`mr-1.5 size-3.5 ${isIframeLoading ? "animate-spin" : ""}`} />
                Reload
              </Button>
            )}
            {featuredSlug && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="border-primary/25 bg-card text-primary hover:bg-primary/5 whitespace-nowrap"
              >
                <Link to={`/writers/featured/${featuredSlug}`}>
                  View Public Profile
                  <ExternalLink className="ml-1.5 size-3.5" />
                </Link>
              </Button>
            )}
            <Button asChild variant="outline" size="sm" className="bg-card whitespace-nowrap">
              <Link to="/">
                <Home className="mr-1.5 size-3.5" />
                Portal Home
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* ── Main Dashboard Container ── */}
      <main className="mx-auto max-w-6xl px-4 py-6 pb-16 sm:px-6 sm:py-8 sm:pb-20">
        {embedUrl ? (
          <div className="overflow-hidden rounded-2xl border border-[#E6D8C3] bg-card shadow-elegant dark:border-border">
            <div
              className="h-1.5 w-full"
              style={{ background: "var(--gradient-hero)" }}
              aria-hidden="true"
            />

            {/* Minimal Editorial Inset Bezel Around Iframe */}
            <div className="bg-[#FAF4EA] p-2 sm:p-3.5 dark:bg-muted/20">
              <div className="relative h-[760px] min-h-[720px] w-full overflow-hidden rounded-xl border border-[#D8C5AE] bg-[#F5EDE0] dark:border-border dark:bg-background sm:h-[860px] lg:h-[980px]">
                <iframe
                  key={iframeKey}
                  src={embedUrl}
                  title={`${displayName} — Reader Analytics`}
                  onLoad={handleIframeLoad}
                  className={`block h-full w-full border-0 transition-opacity duration-500 ${
                    isIframeLoading ? "opacity-0" : "opacity-100"
                  }`}
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                />

                {/* Analytics Skeleton & Reveal Overlay */}
                <div
                  aria-busy={isIframeLoading}
                  className={`absolute inset-0 z-10 bg-[#F5EDE0]/95 p-4 transition-opacity duration-500 sm:p-6 dark:bg-background/95 ${
                    isIframeLoading ? "opacity-100" : "pointer-events-none opacity-0"
                  }`}
                >
                  <AnalyticsSkeletonGrid />

                  <div className="absolute inset-0 flex items-center justify-center p-4">
                    <div className="w-full max-w-md rounded-2xl border border-[#D8C5AE] bg-card/95 p-6 text-center shadow-elegant backdrop-blur-sm dark:border-border">
                      <Loader2 className="mx-auto size-7 animate-spin text-primary" />
                      <p className="mt-3 text-sm font-semibold text-foreground sm:text-base">
                        Loading your live reader analytics...
                      </p>
                      <p
                        dir="rtl"
                        className="urdu mt-1 text-center text-sm text-muted-foreground sm:text-base leading-[2.1]"
                      >
                        قارئین کے لائیو اعداد و شمار لوڈ ہو رہے ہیں، براہِ کرم چند سیکنڈ انتظار
                        کریں...
                      </p>

                      {showSlowNotice && (
                        <div className="mt-4 border-t border-amber-500/25 pt-4">
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            Charts are taking a little longer than usual to load, or browser privacy
                            settings may be pausing the embed.
                          </p>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={handleReload}
                            className="mt-3 bg-background"
                          >
                            <RefreshCw className="mr-1.5 size-3.5" />
                            Reload Dashboard
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Bilingual Reassurance & Privacy Bar */}
            <div className="flex flex-col gap-3 border-t border-[#E6D8C3] bg-[#FAF4EA]/80 px-4 py-3.5 sm:px-6 md:flex-row md:items-center md:justify-between dark:border-border dark:bg-muted/10">
              <div className="flex items-start gap-2.5 min-w-0">
                <Lock className="mt-0.5 size-4 shrink-0 text-primary" />
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    Live data powered by Google Analytics &amp; Looker Studio &mdash; charts may
                    take a few seconds to load. If blank, tap Reload or allow third-party cookies.
                  </p>
                  <p
                    dir="rtl"
                    className="urdu w-fit max-w-full text-xs text-foreground/85 sm:text-sm leading-[2.1]"
                  >
                    اگر چارٹ چند سیکنڈ میں ظاہر نہ ہو تو{" "}
                    <bdi dir="ltr" className="font-sans text-[0.92em] font-semibold">
                      Reload
                    </bdi>{" "}
                    دبائیں۔ یہ لنک نجی ہے، اسے شیئر نہ کریں۔
                  </p>
                </div>
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleReload}
                className="shrink-0 self-start bg-card whitespace-nowrap md:self-center"
              >
                <RefreshCw className="mr-1.5 size-3.5" />
                Reload Chart
              </Button>
            </div>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#E6D8C3] bg-card shadow-elegant dark:border-border">
            <div
              className="h-1.5 w-full"
              style={{ background: "var(--gradient-hero)" }}
              aria-hidden="true"
            />
            <div className="bg-[#FAF4EA] p-3 sm:p-5 dark:bg-muted/20">
              <div className="flex min-h-[420px] flex-col items-center justify-center rounded-xl border border-[#D8C5AE] bg-[#FFFCF5] px-6 py-12 text-center dark:border-border dark:bg-card">
                <div className="flex size-12 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                  <BarChart2 className="size-6" />
                </div>
                <h2 className="mt-4 font-display text-lg font-semibold text-foreground">
                  Analytics Setup in Progress
                </h2>
                <p className="mt-2 max-w-md text-sm text-muted-foreground">
                  Your analytics dashboard is being set up. Check back soon.
                </p>
                <p
                  dir="rtl"
                  className="urdu mt-1.5 max-w-md text-center text-sm text-muted-foreground leading-[2.1]"
                >
                  آپ کا اینالیٹکس ڈیش بورڈ تیار کیا جا رہا ہے۔ براہِ کرم جلد دوبارہ چیک کریں۔
                </p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
