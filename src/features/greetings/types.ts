import type { SeasonalGreetingRow } from "@/lib/supabase.types";

export type GreetingThemeId = "new_year_gold" | "festive_emerald" | "literary_parchment";

export type GreetingAnimationStyle = "confetti" | "sparkles" | "none";

export type GreetingRuntimeStatus = "live" | "scheduled" | "expired" | "off";

export type SeasonalGreeting = SeasonalGreetingRow;

export interface SeasonalGreetingInput {
  id?: string | undefined;
  campaign_key: string;
  name: string;
  is_active: boolean;
  theme_id: GreetingThemeId;
  animation_style: GreetingAnimationStyle;
  eyebrow: string;
  title: string;
  message: string;
  signature: string;
  cta_label: string;
  starts_at: string | null;
  ends_at: string | null;
  display_version?: number | undefined;
}

export interface GreetingThemeDefinition {
  id: GreetingThemeId;
  label: string;
  subtitle: string;
  swatchColors: readonly [string, string, string];
  particleColors: readonly string[];
  cardBackground: string;
  cardBorderColor: string;
  innerFrameColor: string;
  cardShadow: string;
  ornamentColor: string;
  eyebrowColor: string;
  eyebrowBackground: string;
  eyebrowBorderColor: string;
  titleColor: string;
  messageColor: string;
  signatureColor: string;
  signatureRuleColor: string;
  closeButtonColor: string;
  closeButtonHoverBg: string;
  ctaBackground: string;
  ctaTextColor: string;
  ctaShadow: string;
  topSpecularGradient?: string | undefined;
  ambientGlowGradient?: string | undefined;
  watermarkColor?: string | undefined;
}

const URDU_SCRIPT_REGEX = /[\u0600-\u06FF]/;

/** Returns true when the text contains Arabic/Urdu script characters. */
export function containsUrduScript(text: string): boolean {
  return URDU_SCRIPT_REGEX.test(text);
}

/**
 * Computes the effective runtime status of a greeting campaign
 * from its active toggle and optional schedule window.
 */
export function getGreetingRuntimeStatus(
  greeting: Pick<SeasonalGreeting, "is_active" | "starts_at" | "ends_at">,
  now: Date = new Date(),
): GreetingRuntimeStatus {
  if (!greeting.is_active) {
    return "off";
  }

  const nowMs = now.getTime();

  if (greeting.starts_at) {
    const startMs = new Date(greeting.starts_at).getTime();
    if (!Number.isNaN(startMs) && startMs > nowMs) {
      return "scheduled";
    }
  }

  if (greeting.ends_at) {
    const endMs = new Date(greeting.ends_at).getTime();
    if (!Number.isNaN(endMs) && endMs < nowMs) {
      return "expired";
    }
  }

  return "live";
}

/** True only when a campaign is active and within its optional schedule window. */
export function isGreetingInWindow(
  greeting: Pick<SeasonalGreeting, "is_active" | "starts_at" | "ends_at">,
  now: Date = new Date(),
): boolean {
  return getGreetingRuntimeStatus(greeting, now) === "live";
}
