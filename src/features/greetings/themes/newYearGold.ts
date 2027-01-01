import type { GreetingThemeDefinition } from "../types";

export const newYearGoldTheme: GreetingThemeDefinition = {
  id: "new_year_gold",
  label: "New Year Gold",
  subtitle: "Deep espresso & champagne gold",
  swatchColors: ["#18110D", "#DFB363", "#FAF3E7"],
  particleColors: ["#F3D9A4", "#DFB363", "#FAF3E7", "#C69043", "#E8C39E"],
  cardBackground: "linear-gradient(165deg, rgba(24, 17, 13, 0.94) 0%, rgba(16, 11, 8, 0.97) 100%)",
  cardBorderColor: "rgba(230, 194, 122, 0.24)",
  innerFrameColor: "rgba(230, 194, 122, 0.14)",
  cardShadow:
    "0 32px 80px -20px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(230, 194, 122, 0.08), inset 0 1px 0 rgba(255, 245, 224, 0.08)",
  ornamentColor: "#DFB363",
  eyebrowColor: "#E6C27A",
  eyebrowBackground: "rgba(230, 194, 122, 0.08)",
  eyebrowBorderColor: "rgba(230, 194, 122, 0.24)",
  titleColor: "#FAF3E7",
  messageColor: "rgba(250, 243, 231, 0.80)",
  signatureColor: "#E6C27A",
  signatureRuleColor: "rgba(230, 194, 122, 0.34)",
  closeButtonColor: "rgba(250, 243, 231, 0.68)",
  closeButtonHoverBg: "rgba(230, 194, 122, 0.14)",
  ctaBackground: "linear-gradient(135deg, #E7C785 0%, #CFA052 100%)",
  ctaTextColor: "#1B1410",
  ctaShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 8px 20px -8px rgba(0, 0, 0, 0.55)",
  topSpecularGradient:
    "linear-gradient(90deg, transparent 0%, rgba(230, 194, 122, 0.55) 50%, transparent 100%)",
  ambientGlowGradient:
    "radial-gradient(ellipse 75% 55% at 50% 0%, rgba(230, 194, 122, 0.14) 0%, transparent 72%)",
  watermarkColor: "#F3D9A4",
};
