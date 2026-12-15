import DOMPurify from "dompurify";

const TRUSTED_YOUTUBE_ORIGINS = new Set([
  "https://www.youtube.com",
  "https://youtube.com",
  "https://www.youtube-nocookie.com",
]);

function isTrustedVideoEmbedUrl(rawSrc: string): boolean {
  const trimmed = rawSrc.trim();
  if (!trimmed) return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;

    if (TRUSTED_YOUTUBE_ORIGINS.has(parsed.origin)) {
      return parsed.pathname.startsWith("/embed/") && parsed.pathname.length > "/embed/".length;
    }

    if (parsed.origin === "https://player.vimeo.com") {
      return parsed.pathname.startsWith("/video/") && parsed.pathname.length > "/video/".length;
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * Rewrites Google Blogger / Google UserContent CDN image URLs to target a specific
 * width (e.g. /s400/ or /s420/) instead of full-resolution (~1537px) original files,
 * drastically reducing byte payload and boosting Core Web Vitals (LCP/FCP).
 */
export function optimizeCoverImageUrl(url: string | null | undefined, targetWidth = 400): string {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";

  // Check for Google Blogger / Google UserContent URLs (e.g. blogger.googleusercontent.com, bp.blogspot.com, lh3.googleusercontent.com)
  if (/(?:googleusercontent\.com|blogspot\.com)/i.test(trimmed)) {
    // Match sizing path segments like /s1537/, /s1600/, /s320/, /w1200-h800/, etc.
    return trimmed.replace(
      /\/(s\d+(?:-[a-z0-9]+)*|w\d+-h\d+(?:-[a-z0-9]+)*)\//i,
      `/s${targetWidth}/`,
    );
  }

  return trimmed;
}

export function sanitizeHtml(content: string): string {
  DOMPurify.removeAllHooks();

  DOMPurify.addHook("afterSanitizeAttributes", function (node) {
    // Enforce secure external links
    if ("target" in node && node.nodeName === "A") {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer");
    }

    // Optimize rich text images for performance & Core Web Vitals
    if (node.nodeName === "IMG") {
      node.setAttribute("loading", "lazy");
      node.setAttribute("decoding", "async");
    }

    // Strict allowlist for YouTube / Vimeo embed iframes only
    if (node.nodeName === "IFRAME") {
      const src = node.getAttribute("src") || "";
      if (!isTrustedVideoEmbedUrl(src)) {
        node.remove();
        return;
      }

      node.setAttribute("loading", "lazy");
      node.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    }
  });

  try {
    return DOMPurify.sanitize(content, {
      ADD_TAGS: ["iframe"],
      FORBID_TAGS: ["style"],
      ADD_ATTR: [
        "target",
        "style",
        "data-align",
        "dir",
        "class",
        "id",
        "data-video-embed",
        "data-video-src",
        "data-video-platform",
        "allow",
        "allowfullscreen",
        "frameborder",
        "referrerpolicy",
        "title",
        "src",
        "loading",
        "decoding",
      ],
    });
  } finally {
    DOMPurify.removeAllHooks();
  }
}
