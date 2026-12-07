/** Design tokens from the concept (design/concept). Only place hex colours may appear. */
export const colors = {
  background: '#F7F2EA',
  surface: '#FFFFFF',
  ink: '#1E2A32',
  muted: '#55616B',
  teal: '#1F5F63',
  tealSoft: '#DCEBEA',
  tealDeep: '#14474A',
  amber: '#F2B84B',
  mind: '#5B4B8A',
  mindSoft: '#E8E3F3',
  mindDeep: '#3F2F73',
  severe: '#C2410C',
  border: '#E3DACB',
  /** Outline for interactive controls: 3:1 against surface (WCAG 1.4.11). */
  controlBorder: '#8A8071',
  onTeal: '#FFFFFF',
  onTealMuted: '#D4E6E5',
  keptSoft: '#ECE6DA',
  keptDeep: '#3C4750',
  movedSoft: '#FBE8BF',
  movedDeep: '#6B3F00',
  laterSoft: '#F6DCD2',
  laterDeep: '#7A2E10',
} as const;

/**
 * Half-sun slider look for levels 1 to 5: dusk to full daylight.
 * Colour is decoration only; the level is always also a number and a word.
 */
export const sunLevels = [
  { skyTop: '#222D45', skyBottom: '#56668A', sun: '#B9C2D9', glow: '#8E9BC0' },
  { skyTop: '#4B4A73', skyBottom: '#C98A86', sun: '#E8835A', glow: '#E8835A' },
  { skyTop: '#D9A27C', skyBottom: '#F6D3A0', sun: '#F2A33C', glow: '#F2A33C' },
  { skyTop: '#F4CE72', skyBottom: '#FCE9AE', sun: '#F7C531', glow: '#F7C531' },
  { skyTop: '#FFC93C', skyBottom: '#FFF1BC', sun: '#FFD93D', glow: '#FFD93D' },
] as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;
export const radius = { sm: 14, md: 20, pill: 999 } as const;

/** Minimum touch target in dp. Everything tappable must meet it. */
export const MIN_TOUCH = 48;
/** Primary actions are larger (thumb-friendly on a bad day). */
export const PRIMARY_TOUCH = 56;

export const fontFamily = {
  regular: 'AtkinsonHyperlegible_400Regular',
  bold: 'AtkinsonHyperlegible_700Bold',
} as const;

export const fontSize = {
  caption: 13,
  small: 14,
  body: 16,
  large: 18,
  title: 26,
  display: 30,
} as const;

/** Largest font scale we still design for (200% dynamic type, see Prompt 6.1). */
export const MAX_FONT_SCALE = 2;
