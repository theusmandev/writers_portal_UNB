import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(iso: string) {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const EPISODE_BATCH_WINDOW_MS = 2 * 60 * 1000;

/** Returns true when a timestamp string is date-only (`YYYY-MM-DD`) without a time component. */
export function isDateOnlyTimestamp(value: string): boolean {
  return DATE_ONLY_PATTERN.test(value.trim());
}

function parseCalendarDate(value: string): Date | null {
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const localDate = new Date(year, month - 1, day);
  if (
    isNaN(localDate.getTime()) ||
    localDate.getFullYear() !== year ||
    localDate.getMonth() !== month - 1 ||
    localDate.getDate() !== day
  ) {
    return null;
  }
  return localDate;
}

/**
 * Formats an ISO timestamp as date + time (`Dec 25, 2026, 01:28 PM`),
 * matching the Status History display format.
 * Legacy date-only values (`YYYY-MM-DD`) render as date-only without `12:00 AM`.
 */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const trimmed = iso.trim();
  if (!trimmed) return "";

  if (isDateOnlyTimestamp(trimmed)) {
    const localDate = parseCalendarDate(trimmed);
    if (!localDate) return iso;
    return localDate.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  const date = new Date(trimmed);
  if (isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export interface EpisodeBatch<T extends { episode_number: number; created_at: string }> {
  key: string;
  timestamp: string;
  episodes: T[];
}

function parseEpisodeTimestamp(raw: string | null | undefined): {
  trimmed: string;
  isDateOnly: boolean;
  sortMs: number;
  valid: boolean;
} {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) {
    return { trimmed: "", isDateOnly: false, sortMs: Number.MAX_SAFE_INTEGER, valid: false };
  }

  if (isDateOnlyTimestamp(trimmed)) {
    const localDate = parseCalendarDate(trimmed);
    return {
      trimmed,
      isDateOnly: true,
      sortMs: localDate ? localDate.getTime() : Number.MAX_SAFE_INTEGER,
      valid: localDate !== null,
    };
  }

  const ms = new Date(trimmed).getTime();
  return {
    trimmed,
    isDateOnly: false,
    sortMs: isNaN(ms) ? Number.MAX_SAFE_INTEGER : ms,
    valid: !isNaN(ms),
  };
}

/**
 * Groups episodes uploaded together in the same submission batch (within ~2 minutes)
 * while keeping legacy date-only (`YYYY-MM-DD`) records grouped separately by date.
 */
export function groupEpisodesByBatch<T extends { episode_number: number; created_at: string }>(
  episodes: T[],
): EpisodeBatch<T>[] {
  if (episodes.length === 0) return [];

  const sorted = episodes
    .map((ep) => ({ ep, meta: parseEpisodeTimestamp(ep.created_at) }))
    .sort((a, b) => {
      if (a.meta.sortMs !== b.meta.sortMs) return a.meta.sortMs - b.meta.sortMs;
      if (a.meta.isDateOnly !== b.meta.isDateOnly) return a.meta.isDateOnly ? -1 : 1;
      return a.ep.episode_number - b.ep.episode_number;
    });

  const groups: Array<{
    key: string;
    timestamp: string;
    isDateOnly: boolean;
    valid: boolean;
    anchorMs: number;
    episodes: T[];
  }> = [];

  for (const { ep, meta } of sorted) {
    const last = groups[groups.length - 1];

    if (!meta.valid) {
      if (last && !last.valid) {
        last.episodes.push(ep);
      } else {
        groups.push({
          key: `unknown-${groups.length}`,
          timestamp: meta.trimmed,
          isDateOnly: false,
          valid: false,
          anchorMs: meta.sortMs,
          episodes: [ep],
        });
      }
      continue;
    }

    if (meta.isDateOnly) {
      if (last && last.valid && last.isDateOnly && last.timestamp === meta.trimmed) {
        last.episodes.push(ep);
      } else {
        groups.push({
          key: `date-${meta.trimmed}-${groups.length}`,
          timestamp: meta.trimmed,
          isDateOnly: true,
          valid: true,
          anchorMs: meta.sortMs,
          episodes: [ep],
        });
      }
      continue;
    }

    if (
      last &&
      last.valid &&
      !last.isDateOnly &&
      meta.sortMs - last.anchorMs <= EPISODE_BATCH_WINDOW_MS
    ) {
      last.episodes.push(ep);
    } else {
      groups.push({
        key: `batch-${meta.sortMs}-${groups.length}`,
        timestamp: meta.trimmed,
        isDateOnly: false,
        valid: true,
        anchorMs: meta.sortMs,
        episodes: [ep],
      });
    }
  }

  return groups.map(({ key, timestamp, episodes: batchEpisodes }) => ({
    key,
    timestamp,
    episodes: batchEpisodes.sort((a, b) => a.episode_number - b.episode_number),
  }));
}

/** Converts a display name to a URL-friendly slug */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "") // strip special chars
    .replace(/\s+/g, "-") // spaces → hyphens
    .replace(/-+/g, "-"); // collapse consecutive hyphens
}

/** Generates a predicate function for date range filtering */
export function getDateFilterPredicate(filter: string) {
  if (filter === "All time" || !filter) return () => true;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const thisMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const lastMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const lastMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0, 23, 59, 59, 999);

  return (dateStr: string) => {
    const targetDate = new Date(dateStr);
    if (isNaN(targetDate.getTime())) return false;

    if (filter === "Today") return targetDate >= today;
    if (filter === "Yesterday") return targetDate >= yesterday && targetDate < today;
    if (filter === "Last 7 Days") return targetDate >= sevenDaysAgo;
    if (filter === "This Month") return targetDate >= thisMonthStart;
    if (filter === "Last Month") return targetDate >= lastMonthStart && targetDate <= lastMonthEnd;
    return true;
  };
}
