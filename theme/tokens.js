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
    // Near-neutral greys with a trace of green: the content carries the colour.
    background: "#F6F7F6",
    card: "#FFFFFF",
    muted: "#EEF1EF",
    foreground: "#171A18",
    mutedForeground: "#59615C",
    border: "#E2E6E3",
    input: "#868E89",
    // Pandan green — the only accent.
    primary: "#0B6E4F",
    primaryForeground: "#FFFFFF",
    primarySoft: "#E5F1EB",
    // Status colours: only ever mean close to / over a limit.
    caution: "#8A4B00",
    cautionSoft: "#FBF1E0",
    danger: "#B42318",
    dangerForeground: "#FFFFFF",
    dangerSoft: "#FBECEA",
    info: "#1D5FA8",
    infoSoft: "#EAF1F9",
    // Water, on the fluid tracker only.
    fluid: "#0E6A85",
    fluidSoft: "#E3F1F5",
    // Home's day plate: a white enamel plate on a banana-leaf green panel.
    hero: "#0B5A41",
    heroForeground: "#FFFFFF",
    plate: "#FFFFFF",
    shadow: "#101512",
  },
  dark: {
    background: "#121413",
    card: "#1B1E1C",
    muted: "#262A28",
    foreground: "#EAEDEB",
    mutedForeground: "#A5ADA8",
    border: "#2D322F",
    input: "#78817C",
    primary: "#5BBE93",
    primaryForeground: "#06140E",
    primarySoft: "#1B332A",
    caution: "#E2B062",
    cautionSoft: "#33291B",
    danger: "#EC8F87",
    dangerForeground: "#2A0907",
    dangerSoft: "#3A211F",
    info: "#86B3E3",
    infoSoft: "#1C2A39",
    fluid: "#62C3D3",
    fluidSoft: "#183037",
    hero: "#143D2F",
    heroForeground: "#F1F6F3",
    plate: "#1B1E1C",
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
 * Figtree: compact body, larger headlines, semibold (not heavy) emphasis.
 * Still never below 14px for older readers.
 */
const fontSize = {
  caption: [14, 20, 0],
  body: [16, 24, 0],
  title: [20, 26, -0.2],
  display: [28, 34, -0.5],
};

/** Figtree files, loaded in app/_layout.tsx. The file sets the weight, so never pair these with fontWeight. */
const font = { normal: "Figtree_400Regular", bold: "Figtree_600SemiBold" };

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

module.exports = { palettes, fixed, fontSize, font, space, radius, touch, remBase, textScales };
