# Contrast report (design tokens)

Generated from `src/ui/contrast.ts` (WCAG 2.x). Text needs 4.5:1, non-text UI needs 3:1. CI fails if any pair regresses in either palette (`src/ui/contrast.test.ts`).

Notes:
- The concept's unselected pill outline (#CFC5B3) is only about 1.6:1 on white, so controls use `controlBorder` instead of `border` (decorative only).
- `teal`, `mind` and `severe` are **fills** that carry white text. For text, icons and outlines on a surface use `tealText`, `mindText` and `severeText` (identical in Light, lighter in Evening).
- Evening is warm charcoal, never pure black. Both palettes define exactly the same keys (tested).

## Light ("Soft daylight")

```
PASS  13.15:1  (need 4.5)  ink on background
PASS  13.73:1  (need 4.5)  ink on surfaceLow
PASS  14.66:1  (need 4.5)  ink on surface
PASS  12.03:1  (need 4.5)  ink on surfaceHigh
PASS   5.70:1  (need 4.5)  muted on background
PASS   5.94:1  (need 4.5)  muted on surfaceLow
PASS   6.35:1  (need 4.5)  muted on surface
PASS   5.21:1  (need 4.5)  muted on surfaceHigh
PASS   6.55:1  (need 4.5)  teal text on background (quiet link)
PASS   7.30:1  (need 4.5)  teal text on surface
PASS   5.99:1  (need 4.5)  teal text on surfaceHigh
PASS   5.95:1  (need 4.5)  teal text on teal-soft
PASS   5.17:1  (need 4.5)  muted on teal-soft
PASS   7.30:1  (need 4.5)  white on teal fill
PASS   5.65:1  (need 4.5)  light teal text on teal fill
PASS  11.15:1  (need 4.5)  ink on tealContainer
PASS   9.44:1  (need 4.5)  on-tealContainer on tealContainer
PASS  11.63:1  (need 4.5)  on-tealContainer on surfaceLow (nav icon)
PASS   8.19:1  (need 4.5)  on-amber on amber (primary button, FAB)
PASS   9.84:1  (need 4.5)  on-amberContainer on amberContainer
PASS   7.45:1  (need 4.5)  white on mind fill
PASS   7.45:1  (need 4.5)  mind text on surface
PASS  10.61:1  (need 4.5)  on-mindContainer on mindContainer
PASS   4.65:1  (need 4.5)  severe text on background
PASS   5.18:1  (need 4.5)  severe text on surface
PASS   5.18:1  (need 4.5)  white on severe fill
PASS   8.28:1  (need 4.5)  on-severeContainer on severeContainer
PASS   8.43:1  (need 4.5)  Tag essential
PASS   7.65:1  (need 4.5)  Tag kept
PASS   7.45:1  (need 4.5)  Tag moved/shortened
PASS   7.23:1  (need 4.5)  Tag later/optional
PASS   8.96:1  (need 4.5)  Tag bonus
PASS  13.15:1  (need 4.5)  Snackbar text (background on ink)
PASS   3.88:1  (need 3)  control border on surface (non-text)
PASS   3.64:1  (need 3)  control border on surfaceLow (non-text)
PASS   3.49:1  (need 3)  control border on background (non-text)
PASS   6.55:1  (need 3)  teal text on background (non-text)
PASS   7.30:1  (need 3)  teal text on surface (ring, icons, outline)
PASS   5.18:1  (need 3)  severe text on surface (ring over limit)
```

## Evening

```
PASS  14.79:1  (need 4.5)  ink on background
PASS  14.00:1  (need 4.5)  ink on surfaceLow
PASS  12.66:1  (need 4.5)  ink on surface
PASS  10.69:1  (need 4.5)  ink on surfaceHigh
PASS   8.46:1  (need 4.5)  muted on background
PASS   8.01:1  (need 4.5)  muted on surfaceLow
PASS   7.24:1  (need 4.5)  muted on surface
PASS   6.11:1  (need 4.5)  muted on surfaceHigh
PASS   9.42:1  (need 4.5)  teal text on background (quiet link)
PASS   8.06:1  (need 4.5)  teal text on surface
PASS   6.80:1  (need 4.5)  teal text on surfaceHigh
PASS   6.07:1  (need 4.5)  teal text on teal-soft
PASS   5.45:1  (need 4.5)  muted on teal-soft
PASS   5.40:1  (need 4.5)  white on teal fill
PASS   4.66:1  (need 4.5)  light teal text on teal fill
PASS   7.66:1  (need 4.5)  ink on tealContainer
PASS   7.49:1  (need 4.5)  on-tealContainer on tealContainer
PASS  13.70:1  (need 4.5)  on-tealContainer on surfaceLow (nav icon)
PASS   8.19:1  (need 4.5)  on-amber on amber (primary button, FAB)
PASS   7.44:1  (need 4.5)  on-amberContainer on amberContainer
PASS   5.75:1  (need 4.5)  white on mind fill
PASS   8.15:1  (need 4.5)  mind text on surface
PASS   8.44:1  (need 4.5)  on-mindContainer on mindContainer
PASS   7.90:1  (need 4.5)  severe text on background
PASS   6.76:1  (need 4.5)  severe text on surface
PASS   5.18:1  (need 4.5)  white on severe fill
PASS   9.59:1  (need 4.5)  on-severeContainer on severeContainer
PASS   8.40:1  (need 4.5)  Tag essential
PASS   8.34:1  (need 4.5)  Tag kept
PASS   8.41:1  (need 4.5)  Tag moved/shortened
PASS   8.50:1  (need 4.5)  Tag later/optional
PASS   8.75:1  (need 4.5)  Tag bonus
PASS  14.79:1  (need 4.5)  Snackbar text (background on ink)
PASS   4.72:1  (need 3)  control border on surface (non-text)
PASS   5.22:1  (need 3)  control border on surfaceLow (non-text)
PASS   5.51:1  (need 3)  control border on background (non-text)
PASS   9.42:1  (need 3)  teal text on background (non-text)
PASS   8.06:1  (need 3)  teal text on surface (ring, icons, outline)
PASS   6.76:1  (need 3)  severe text on surface (ring over limit)
```
