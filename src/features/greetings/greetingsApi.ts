import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type { Database } from "@/lib/supabase.types";
import type {
  GreetingAnimationStyle,
  GreetingThemeId,
  SeasonalGreeting,
  SeasonalGreetingInput,
} from "./types";
import { isGreetingInWindow } from "./types";

interface GreetingsDatabase {
  public: {
    Tables: {
      seasonal_greetings: Database["public"]["Tables"]["seasonal_greetings"];
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
}

const greetingsDb = supabase as unknown as SupabaseClient<GreetingsDatabase>;

export const GREETINGS_ACTIVE_QUERY_KEY = ["seasonal_greetings", "active"] as const;
export const GREETINGS_ADMIN_QUERY_KEY = ["seasonal_greetings", "admin"] as const;

export type GreetingsApiResult<T> = { success: true; data: T } | { success: false; error: string };

const DEMO_STORAGE_KEY = "unb_demo_seasonal_greetings_v1";

function getErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "message" in err && typeof err.message === "string") {
    return err.message || fallback;
  }
  return fallback;
}

function getDemoSeed(): SeasonalGreeting[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: "demo-new-year-2027",
      campaign_key: "new-year-2027",
      name: "New Year 2027",
      is_active: false,
      theme_id: "new_year_gold",
      animation_style: "confetti",
      eyebrow: "خوش آمدید 2027!",
      title: "نیا سال، نئے خواب، نئی تحریریں",
      message:
        "قلم کی روشنی کبھی ماند نہ پڑے، خیالوں کے دریچے کبھی بند نہ ہوں، اور آپ کے لفظ ہمیشہ کسی نہ کسی دل تک پہنچتے رہیں۔",
      signature: "اردو ناول بینک",
      cta_label: "شکریہ، آگے بڑھیں",
      starts_at: null,
      ends_at: null,
      display_version: 1,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];
}

function readDemoGreetings(): SeasonalGreeting[] {
  if (typeof window === "undefined") return getDemoSeed();
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      const seed = getDemoSeed();
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as SeasonalGreeting[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : getDemoSeed();
  } catch {
    return getDemoSeed();
  }
}

function writeDemoGreetings(items: SeasonalGreeting[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors in demo mode
  }
}

export function normalizeCampaignKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeRow(row: SeasonalGreeting): SeasonalGreeting {
  const validThemes: GreetingThemeId[] = ["new_year_gold", "festive_emerald", "literary_parchment"];
  const validAnimations: GreetingAnimationStyle[] = ["confetti", "sparkles", "none"];
  return {
    ...row,
    theme_id: validThemes.includes(row.theme_id) ? row.theme_id : "new_year_gold",
    animation_style: validAnimations.includes(row.animation_style)
      ? row.animation_style
      : "confetti",
  };
}

/**
 * Public: Fetch the single active & in-window seasonal greeting for the Homepage.
 */
export async function getActiveSeasonalGreeting(): Promise<
  GreetingsApiResult<SeasonalGreeting | null>
> {
  if (!isSupabaseConfigured) {
    const items = readDemoGreetings();
    const match = items.find((item) => isGreetingInWindow(item)) ?? null;
    return { success: true, data: match ? normalizeRow(match) : null };
  }

  try {
    const { data, error } = await greetingsDb
      .from("seasonal_greetings")
      .select("*")
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      return { success: false, error: error.message };
    }

    if (!data) {
      return { success: true, data: null };
    }

    const normalized = normalizeRow(data);
    return {
      success: true,
      data: isGreetingInWindow(normalized) ? normalized : null,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: getErrorMessage(err, "Failed to load active seasonal greeting."),
    };
  }
}

/**
 * Admin: List all saved seasonal greeting campaigns.
 */
export async function listSeasonalGreetings(): Promise<GreetingsApiResult<SeasonalGreeting[]>> {
  if (!isSupabaseConfigured) {
    const items = readDemoGreetings().sort((a, b) => {
      if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
      return b.updated_at.localeCompare(a.updated_at);
    });
    return { success: true, data: items.map(normalizeRow) };
  }

  try {
    const { data, error } = await greetingsDb
      .from("seasonal_greetings")
      .select("*")
      .order("is_active", { ascending: false })
      .order("updated_at", { ascending: false });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data: (data ?? []).map(normalizeRow) };
  } catch (err: unknown) {
    return {
      success: false,
      error: getErrorMessage(err, "Failed to load seasonal greetings."),
    };
  }
}

/**
 * Admin: Create or update a seasonal greeting campaign.
 */
export async function saveSeasonalGreeting(
  input: SeasonalGreetingInput,
): Promise<GreetingsApiResult<SeasonalGreeting>> {
  const campaignKey = normalizeCampaignKey(input.campaign_key);
  const name = input.name.trim();
  const title = input.title.trim();
  const message = input.message.trim();
  const eyebrow = input.eyebrow.trim();
  const signature = input.signature.trim();
  const ctaLabel = input.cta_label.trim() || "شکریہ، آگے بڑھیں";

  if (!name) return { success: false, error: "Campaign name is required." };
  if (!campaignKey) return { success: false, error: "Campaign key (slug) is required." };
  if (!title) return { success: false, error: "Greeting title is required." };
  if (!message) return { success: false, error: "Greeting message is required." };

  if (input.starts_at && input.ends_at) {
    const startMs = new Date(input.starts_at).getTime();
    const endMs = new Date(input.ends_at).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      return { success: false, error: "End date must be after start date." };
    }
  }

  if (!isSupabaseConfigured) {
    const items = readDemoGreetings();
    const duplicate = items.find(
      (item) => item.campaign_key === campaignKey && item.id !== input.id,
    );
    if (duplicate) {
      return {
        success: false,
        error: "A greeting campaign with this campaign key already exists.",
      };
    }

    const nowIso = new Date().toISOString();
    let updatedList = input.is_active
      ? items.map((item) =>
          item.id !== input.id && item.is_active
            ? { ...item, is_active: false, updated_at: nowIso }
            : item,
        )
      : [...items];

    let saved: SeasonalGreeting;
    if (input.id) {
      const existing = updatedList.find((item) => item.id === input.id);
      if (!existing) {
        return { success: false, error: "Greeting campaign not found." };
      }
      saved = {
        ...existing,
        campaign_key: campaignKey,
        name,
        is_active: input.is_active,
        theme_id: input.theme_id,
        animation_style: input.animation_style,
        eyebrow,
        title,
        message,
        signature,
        cta_label: ctaLabel,
        starts_at: input.starts_at,
        ends_at: input.ends_at,
        display_version: input.display_version ?? existing.display_version,
        updated_at: nowIso,
      };
      updatedList = updatedList.map((item) => (item.id === saved.id ? saved : item));
    } else {
      saved = {
        id: crypto.randomUUID(),
        campaign_key: campaignKey,
        name,
        is_active: input.is_active,
        theme_id: input.theme_id,
        animation_style: input.animation_style,
        eyebrow,
        title,
        message,
        signature,
        cta_label: ctaLabel,
        starts_at: input.starts_at,
        ends_at: input.ends_at,
        display_version: input.display_version ?? 1,
        created_at: nowIso,
        updated_at: nowIso,
      };
      updatedList = [saved, ...updatedList];
    }

    writeDemoGreetings(updatedList);
    return { success: true, data: normalizeRow(saved) };
  }

  try {
    const payload = {
      campaign_key: campaignKey,
      name,
      is_active: input.is_active,
      theme_id: input.theme_id,
      animation_style: input.animation_style,
      eyebrow,
      title,
      message,
      signature,
      cta_label: ctaLabel,
      starts_at: input.starts_at,
      ends_at: input.ends_at,
    };

    const query = input.id
      ? greetingsDb.from("seasonal_greetings").update(payload).eq("id", input.id).select().single()
      : greetingsDb.from("seasonal_greetings").insert(payload).select().single();

    const { data, error } = await query;

    if (error) {
      if (error.code === "23505") {
        return {
          success: false,
          error: "A greeting campaign with this campaign key already exists.",
        };
      }
      if (error.code === "23514") {
        return {
          success: false,
          error: "Please check your schedule dates (end date must be after start date).",
        };
      }
      return { success: false, error: error.message };
    }

    return { success: true, data: normalizeRow(data) };
  } catch (err: unknown) {
    return {
      success: false,
      error: getErrorMessage(err, "Failed to save greeting campaign."),
    };
  }
}

/**
 * Admin: Instant 1-click ON/OFF toggle.
 * DB trigger atomically deactivates any previously active campaign when enabling.
 */
export async function toggleSeasonalGreetingActive(
  id: string,
  isActive: boolean,
): Promise<GreetingsApiResult<SeasonalGreeting>> {
  if (!isSupabaseConfigured) {
    const nowIso = new Date().toISOString();
    const items = readDemoGreetings();
    let updatedTarget: SeasonalGreeting | null = null;
    const next = items.map((item) => {
      if (item.id === id) {
        updatedTarget = { ...item, is_active: isActive, updated_at: nowIso };
        return updatedTarget;
      }
      if (isActive && item.is_active) {
        return { ...item, is_active: false, updated_at: nowIso };
      }
      return item;
    });
    if (!updatedTarget) {
      return { success: false, error: "Greeting campaign not found." };
    }
    writeDemoGreetings(next);
    return { success: true, data: normalizeRow(updatedTarget) };
  }

  try {
    const { data, error } = await greetingsDb
      .from("seasonal_greetings")
      .update({ is_active: isActive })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data: normalizeRow(data) };
  } catch (err: unknown) {
    return {
      success: false,
      error: getErrorMessage(err, "Failed to update greeting status."),
    };
  }
}

/**
 * Admin: Bump display_version so visitors who previously dismissed can see it once again.
 */
export async function bumpSeasonalGreetingVersion(
  id: string,
  nextVersion: number,
): Promise<GreetingsApiResult<SeasonalGreeting>> {
  if (!isSupabaseConfigured) {
    const nowIso = new Date().toISOString();
    const items = readDemoGreetings();
    let updatedTarget: SeasonalGreeting | null = null;
    const next = items.map((item) => {
      if (item.id === id) {
        updatedTarget = { ...item, display_version: nextVersion, updated_at: nowIso };
        return updatedTarget;
      }
      return item;
    });
    if (!updatedTarget) {
      return { success: false, error: "Greeting campaign not found." };
    }
    writeDemoGreetings(next);
    return { success: true, data: normalizeRow(updatedTarget) };
  }

  try {
    const { data, error } = await greetingsDb
      .from("seasonal_greetings")
      .update({ display_version: nextVersion })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data: normalizeRow(data) };
  } catch (err: unknown) {
    return {
      success: false,
      error: getErrorMessage(err, "Failed to bump greeting display version."),
    };
  }
}

/**
 * Admin: Delete a seasonal greeting campaign.
 */
export async function deleteSeasonalGreeting(id: string): Promise<GreetingsApiResult<null>> {
  if (!isSupabaseConfigured) {
    const items = readDemoGreetings().filter((item) => item.id !== id);
    writeDemoGreetings(items);
    return { success: true, data: null };
  }

  try {
    const { error } = await greetingsDb.from("seasonal_greetings").delete().eq("id", id);
    if (error) {
      return { success: false, error: error.message };
    }
    return { success: true, data: null };
  } catch (err: unknown) {
    return {
      success: false,
      error: getErrorMessage(err, "Failed to delete greeting campaign."),
    };
  }
}
