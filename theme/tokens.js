/**
 * NutriKidney design tokens — the single source of truth for the UI.
 *
 * Consumed by:
 *  - tailwind.config.js → class names (bg-card, text-body, rounded-md …) and
 *    the light/dark CSS variables behind every colour class.
 *  - lib/theme.tsx      → raw values for places className can't reach
 *    (icon colours, SVG, navigation options, shadows).
 *
 * Designed for older adults with CKD: every text/background pair below is
 * WCAG AA or better (most are AAA ≥ 7:1), input borders are ≥ 3:1, and the
 * type scale never goes below 14px.
 *
 * Kept as CommonJS so tailwind.config.js can require() it directly.
 */

const palettes = {
  light: {
    // Cool tinted page so white cards lift off it.
    background: "#F3F6FA",
    card: "#FFFFFF",
    muted: "#EDF1F6",
    foreground: "#1F2328",
    mutedForeground: "#56606B",
    border: "#E1E6EE",
    input: "#8A929C",
    primary: "#0B6E4F",
    primaryForeground: "#FFFFFF",
    primarySoft: "#E3F3EB",
    // Additional accent colors for splash
    accent: "#FF6B6B", // warm accent
    accentSoft: "#FFE8E8",
    secondary: "#1E3A8A", // deep blue accent
    secondarySoft: "#EFF6FF",
    caution: "#8A4B00",
    cautionSoft: "#FFF2DB",
    danger: "#B42318",
    dangerForeground: "#FFFFFF",
    dangerSoft: "#FDEBEA",
    info: "#1D5FA8",
    infoSoft: "#E6F0FB",
    // Playful per-topic hues (text-safe ≥ 4.5:1 on white and on their soft tint).
    potassium: "#6D28D9",
    potassiumSoft: "#F1EBFF",
    phosphorus: "#C2410C",
    phosphorusSoft: "#FFEEE2",
    sodium: "#1D4ED8",
    sodiumSoft: "#E7EEFF",
    protein: "#047857",
    proteinSoft: "#E2F6EE",
    fluid: "#0E7490",
    fluidSoft: "#E0F4F9",
    gold: "#935904",
    goldSoft: "#FEF5D6",
    // HeroCard colour wash (score + profile cards): green → indigo.
    heroFrom: "#0B6E4F",
    heroVia: "#0E7490",
    heroTo: "#4338CA",
    shadow: "#1F2A44",
  },
  dark: {
    // Blue-grey rather than pure black; accents toned down so nothing glares.
    background: "#0F1418",
    card: "#182027",
    muted: "#212A32",
    foreground: "#E6EAEE",
    mutedForeground: "#A3ADB7",
    border: "#2A343D",
    input: "#76818C",
    primary: "#4DB487",
    primaryForeground: "#06140E",
    primarySoft: "#16302A",
    // Additional accent colors for splash
    accent: "#E8807A",
    accentSoft: "#3A1C1C",
    secondary: "#6E9BE0",
    secondarySoft: "#1A2640",
    caution: "#E2B062",
    cautionSoft: "#33281A",
    danger: "#EC8F87",
    dangerForeground: "#2A0907",
    dangerSoft: "#3A1E1D",
    info: "#86B3E3",
    infoSoft: "#182A3C",
    potassium: "#AE9FEA",
    potassiumSoft: "#262240",
    phosphorus: "#E8A873",
    phosphorusSoft: "#35261A",
    sodium: "#8BB2E8",
    sodiumSoft: "#1A2740",
    protein: "#5FC49E",
    proteinSoft: "#15302A",
    fluid: "#62C3D3",
    fluidSoft: "#132F37",
    gold: "#DDB85A",
    goldSoft: "#332B17",
    heroFrom: "#155E47",
    heroVia: "#14505F",
    heroTo: "#33307A",
    shadow: "#000000",
  },
};

/** Fixed colours that don't follow the theme (camera UI sits on a live photo). */
const fixed = {
  white: "#FFFFFF",
  black: "#000000",
  scrim: "rgba(0,0,0,0.55)",
  scrimLight: "rgba(0,0,0,0.35)",
  // Distinct hues for detection boxes drawn over meal photos.
  detection: ["#0F6A47", "#B7791F", "#1E5A9E", "#A8201A", "#6D28D9", "#BE185D", "#047857", "#C2410C"],
};

/**
 * Type scale — max 4 sizes, 2 weights. [fontSize, lineHeight, letterSpacing] in px.
 * Modern/Airbnb-like: compact body, big tight headlines, semibold (not heavy) emphasis.
 * Still never below 14px for older readers.
 */
const fontSize = {
  caption: [14, 20, 0],
  body: [16, 24, 0],
  title: [20, 26, -0.2],
  display: [28, 34, -0.5],
};

const fontWeight = /** @type {const} */ ({ normal: "400", bold: "600" });

/** 8-point grid. */
const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 };

const radius = { sm: 12, md: 16, lg: 24 };

/** Minimum touch target (pt) — above the 44pt guideline for older hands. */
const touch = 48;

/**
 * px per rem at 100% text size. Tailwind spacing (p-4, h-12 …) and the type
 * scale are in rem, so the Text size setting scales both together.
 */
const remBase = 14;

/** Options for Profile → Display → Text size. */
const textScales = [
  { value: 0.9, label: "Smaller" },
  { value: 1, label: "Default" },
  { value: 1.15, label: "Larger" },
  { value: 1.3, label: "Largest" },
];

module.exports = { palettes, fixed, fontSize, fontWeight, space, radius, touch, remBase, textScales };
