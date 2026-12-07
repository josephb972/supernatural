# Contrast report (design tokens)

Generated from `src/ui/contrast.ts` (WCAG 2.x). Text needs 4.5:1, non-text UI needs 3:1. CI fails if any pair regresses (`src/ui/contrast.test.ts`).

Note: the concept's unselected pill outline (#CFC5B3) is only about 1.6:1 on white, so controls use `controlBorder` (#8A8071, 3.88:1) instead.

```
PASS  13.15:1  (need 4.5)  ink on background
PASS  14.66:1  (need 4.5)  ink on surface
PASS   5.70:1  (need 4.5)  muted on background
PASS   6.35:1  (need 4.5)  muted on surface
PASS   6.55:1  (need 4.5)  teal on background (quiet link)
PASS   7.30:1  (need 4.5)  teal on surface
PASS   5.95:1  (need 4.5)  teal on teal-soft (active tab)
PASS   5.17:1  (need 4.5)  muted on teal-soft
PASS   7.30:1  (need 4.5)  white on teal
PASS   5.65:1  (need 4.5)  light teal text on teal
PASS   8.19:1  (need 4.5)  ink on amber (primary button)
PASS   7.45:1  (need 4.5)  white on mind purple
PASS   7.45:1  (need 4.5)  mind purple on surface
PASS   4.65:1  (need 4.5)  severe on background
PASS   5.18:1  (need 4.5)  severe on surface
PASS   5.18:1  (need 4.5)  white on severe
PASS   8.43:1  (need 4.5)  Tag essential
PASS   7.65:1  (need 4.5)  Tag kept
PASS   7.45:1  (need 4.5)  Tag moved/shortened
PASS   7.23:1  (need 4.5)  Tag later/optional
PASS   8.96:1  (need 4.5)  Tag bonus
PASS   3.88:1  (need 3)  control border on surface (non-text)
PASS   3.49:1  (need 3)  control border on background (non-text)
PASS   6.55:1  (need 3)  teal on background (non-text)
```
