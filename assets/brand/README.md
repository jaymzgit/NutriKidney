# NutriKidney logo

## Idea

A bowl of food inside a camera scan frame. That is what the app does: you point the phone at a meal and it checks the meal.

The food has one big mound, one small mound and a dip between them. With the round bowl underneath, the food and bowl together make the outline of a kidney lying on its side. It is meant to be found, not announced.

## Colours

All of them come from `theme/tokens.js`.

| Part | Colour | Token |
|---|---|---|
| Background | `#0B6E4F` pandan green | `light.primary` |
| Frame and bowl | `#FFFEFB` rice white | `light.card` |
| Food | `#F3D172` mango | `dark.mango` |
| Name, light background | `#1D1B17` | `light.foreground` |
| Name, dark background | `#F3F0EA` | `dark.foreground` |

The logo does not change colour in dark mode. The name is set in Figtree SemiBold, saved as outlines.

## Files

| File | Use |
|---|---|
| `logo.svg` | Master. Square, no rounded corners |
| `wordmark.svg`, `wordmark-dark.svg` | Logo with the name, for light and dark backgrounds |
| `mark-mono.svg` | One colour, no background |
| `../icon.png` | App icon, 1024 px, no transparency |
| `../adaptive-icon.png` | Android icon front layer, on `#0B6E4F` |
| `../adaptive-icon-mono.png` | Android themed icon |
| `../splash-icon.png` | Launch screen, on `#0B6E4F` |
| `../favicon.png` | Browser tab, 48 px |

In the app use `<Logo size={48} />` from `components/Logo.tsx`. It is a vector, so no screen loads `icon.png`. If the shapes in `logo.svg` change, change them there too and export the PNGs again. In the Android layers the logo is scaled to 72% so the frame stays inside the safe circle.

## Space and size

- Keep clear space around the logo of at least one quarter of its width.
- Smallest size is 24 px with the background. For the logo with the name, 24 px high.

## Don't

- Don't use the food and bowl without the scan frame.
- Don't add a face, a medical cross, sparkles, shadows or gradients.
- Don't put text inside the icon.
- Don't recolour the food red, amber or green. In the app those colours say how close a meal is to a limit.
- Don't stretch, tilt or flip it.
