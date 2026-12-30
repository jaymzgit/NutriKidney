const tokens = require("./theme/tokens");

// "#0F6A47" → "15 106 71" so colours work with opacity modifiers (bg-primary/10).
const toRgb = (hex) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ");

const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

const colorVars = (palette) =>
  Object.fromEntries(
    Object.entries(palette).map(([k, v]) => [`--color-${kebab(k)}`, toRgb(v)])
  );

const colors = Object.fromEntries(
  Object.keys(tokens.palettes.light).map((k) => [
    kebab(k),
    `rgb(var(--color-${kebab(k)}) / <alpha-value>)`,
  ])
);

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  // Replaced by the utilities below, so only the token scale is available.
  corePlugins: { fontSize: false, fontWeight: false },
  theme: {
    extend: {
      colors,
      borderRadius: Object.fromEntries(
        Object.entries(tokens.radius).map(([k, v]) => [k, `${v}px`])
      ),
      // 8-point grid: p-1 = 4, p-2 = 8, p-4 = 16 px. In rem, so the Text size
      // setting scales spacing too (1 rem is 14 px here, not Tailwind's 16).
      spacing: Object.fromEntries(
        [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 20, 24, 28, 32, 40, 48, 56, 64]
          .map((n) => [n, `${(n * 4) / tokens.remBase}rem`])
      ),
      minHeight: { touch: `${tokens.touch}px` },
      minWidth: { touch: `${tokens.touch}px` },
    },
  },
  plugins: [
    ({ addBase, addUtilities }) => {
      addBase({
        ":root": colorVars(tokens.palettes.light),
        ".dark:root": colorVars(tokens.palettes.dark),
      });
      // In rem (not px) so the Text size setting can scale them at runtime.
      addUtilities(
        Object.fromEntries(
          Object.entries(tokens.fontSize).map(([k, [size, lh, ls]]) => [
            `.text-${k}`,
            {
              fontFamily: tokens.font.normal,
              fontSize: `${size / tokens.remBase}rem`,
              lineHeight: `${lh / tokens.remBase}rem`,
              letterSpacing: `${ls}px`,
            },
          ])
        )
      );
      // After the sizes, so `text-body font-bold` ends up bold.
      addUtilities({
        ".font-normal": { fontFamily: tokens.font.normal },
        ".font-bold": { fontFamily: tokens.font.bold },
      });
    },
  ],
};
