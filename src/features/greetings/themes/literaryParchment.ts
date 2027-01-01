import type { GreetingThemeDefinition } from "../types";

export const literaryParchmentTheme: GreetingThemeDefinition = {
  id: "literary_parchment",
  label: "Literary Parchment",
  subtitle: "Warm book paper & espresso ink",
  swatchColors: ["#FDF7EC", "#B87A3D", "#261B14"],
  particleColors: ["#D4A24C", "#B87A3D", "#E5C68E", "#9F5405", "#E8C2B0"],
  cardBackground:
    "linear-gradient(165deg, rgba(253, 247, 236, 0.97) 0%, rgba(246, 235, 214, 0.98) 100%)",
  cardBorderColor: "rgba(184, 122, 61, 0.28)",
  innerFrameColor: "rgba(184, 122, 61, 0.18)",
  cardShadow:
    "0 28px 72px -20px rgba(24, 15, 8, 0.42), 0 0 0 1px rgba(184, 122, 61, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.72)",
  ornamentColor: "#B87A3D",
  eyebrowColor: "#9F5405",
  eyebrowBackground: "rgba(184, 122, 61, 0.08)",
  eyebrowBorderColor: "rgba(184, 122, 61, 0.24)",
  titleColor: "#261B14",
  messageColor: "rgba(38, 27, 20, 0.78)",
  signatureColor: "#9F5405",
  signatureRuleColor: "rgba(184, 122, 61, 0.34)",
  closeButtonColor: "rgba(38, 27, 20, 0.62)",
  closeButtonHoverBg: "rgba(184, 122, 61, 0.12)",
  ctaBackground: "linear-gradient(135deg, #261B14 0%, #3A291E 100%)",
  ctaTextColor: "#FAF3E7",
  ctaShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 8px 20px -8px rgba(38, 27, 20, 0.36)",
  topSpecularGradient:
    "linear-gradient(90deg, transparent 0%, rgba(184, 122, 61, 0.45) 50%, transparent 100%)",
  ambientGlowGradient:
    "radial-gradient(ellipse 75% 55% at 50% 0%, rgba(212, 162, 76, 0.14) 0%, transparent 72%)",
  watermarkColor: "#8A5A2B",
};
