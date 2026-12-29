import type { GreetingThemeDefinition, GreetingThemeId } from "../types";
import { newYearGoldTheme } from "./newYearGold";
import { festiveEmeraldTheme } from "./festiveEmerald";
import { literaryParchmentTheme } from "./literaryParchment";

export const GREETING_THEMES: Record<GreetingThemeId, GreetingThemeDefinition> = {
  new_year_gold: newYearGoldTheme,
  festive_emerald: festiveEmeraldTheme,
  literary_parchment: literaryParchmentTheme,
};

export const GREETING_THEME_LIST: readonly GreetingThemeDefinition[] = [
  newYearGoldTheme,
  festiveEmeraldTheme,
  literaryParchmentTheme,
];

/** Resolves a theme definition with a safe fallback to New Year Gold. */
export function getGreetingTheme(themeId: GreetingThemeId): GreetingThemeDefinition {
  switch (themeId) {
    case "festive_emerald":
      return festiveEmeraldTheme;
    case "literary_parchment":
      return literaryParchmentTheme;
    case "new_year_gold":
    default:
      return newYearGoldTheme;
  }
}
