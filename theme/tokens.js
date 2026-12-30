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
    // Rice off-white and warm greys, so the app feels like a table, not a lab.
    background: "#F3F0E9",
    card: "#FFFEFB",
    muted: "#EAE6DD",
    foreground: "#1D1B17",
    mutedForeground: "#5A554C",
    border: "#DED8CC",
    input: "#878075",
    // Pandan green — the only accent for actions.
    primary: "#0B6E4F",
    primaryForeground: "#FFFFFF",
    primarySoft: "#DFEDE2",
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
    // Active logging streak flame only.
    flame: "#D4520A",
    // Food colours for icon spots and activities. Never a nutrient or a limit.
    telang: "#474B9C",
    telangSoft: "#E3E3F5",
    mango: "#5C4300",
    mangoSoft: "#FBE2A0",
    bandung: "#93305B",
    bandungSoft: "#F8DDE7",
    // Home's day plate: a white enamel plate on a banana-leaf green panel.
    hero: "#0B5A41",
    heroForeground: "#FFFFFF",
    // Light behind the content: warm from one side, leaf green from the other.
    glowWarm: "#F7DDA0",
    glowLeaf: "#BFE3CC",
    plate: "#FFFEFB",
    shadow: "#101512",
  },
  dark: {
    background: "#262421",
    card: "#312F2B",
    muted: "#3E3B36",
    foreground: "#F3F0EA",
    mutedForeground: "#C2BCB1",
    border: "#4B4842",
    input: "#9C958A",
    primary: "#6CCBA1",
    primaryForeground: "#06140E",
    primarySoft: "#27473A",
    caution: "#EBBB6E",
    cautionSoft: "#483A22",
    danger: "#F3A099",
    dangerForeground: "#2A0907",
    dangerSoft: "#50302D",
    info: "#9AC1EC",
    infoSoft: "#2A3E54",
    fluid: "#74CEDD",
    fluidSoft: "#24464F",
    flame: "#FF9A4D",
    telang: "#BDC0F4",
    telangSoft: "#3C3F68",
    mango: "#F3D172",
    mangoSoft: "#544722",
    bandung: "#F4B5CE",
    bandungSoft: "#5A3442",
    hero: "#1D5542",
    heroForeground: "#F1F6F3",
    glowWarm: "#5A4A22",
    glowLeaf: "#235141",
    plate: "#312F2B",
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
 * Type scale — 5 sizes, 2 weights. `score` is for the one number that matters most. [fontSize, lineHeight, letterSpacing] in px.
 * Figtree: compact body, larger headlines, semibold (not heavy) emphasis.
 * Still never below 14px for older readers.
 */
const fontSize = {
  caption: [14, 20, 0],
  body: [16, 22, 0],
  title: [19, 24, -0.2],
  display: [24, 30, -0.4],
  score: [40, 46, -1],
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
