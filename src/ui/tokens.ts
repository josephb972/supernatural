/** Design tokens from the concept (design/concept). Only place hex colours may appear. */
const lightColors = {
  background: '#F7F2EA',
  /** Tonal layers: surfaceLow sits just above the page, surface is a card, surfaceHigh is tinted (tracks, inputs). */
  surfaceLow: '#FBF7F0',
  surface: '#FFFFFF',
  surfaceHigh: '#EFE8DB',
  ink: '#1E2A32',
  muted: '#55616B',
  /** Fill colour (buttons, selected chips, accent card). White text on it passes 4.5:1. */
  teal: '#1F5F63',
  /** Teal as text, icon or outline on a surface. Same as `teal` in light; lighter in Evening. */
  tealText: '#1F5F63',
  tealSoft: '#DCEBEA',
  tealDeep: '#14474A',
  tealContainer: '#CFE5E3',
  onTealContainer: '#0E3A3D',
  amber: '#F2B84B',
  /** Text on amber (primary button). */
  onAmber: '#1E2A32',
  amberContainer: '#FBE3AE',
  onAmberContainer: '#4A2F00',
  mind: '#5B4B8A',
  mindText: '#5B4B8A',
  mindSoft: '#E8E3F3',
  mindDeep: '#3F2F73',
  mindContainer: '#E4DDF4',
  onMindContainer: '#2E2160',
  severe: '#C2410C',
  severeText: '#C2410C',
  severeContainer: '#F8D9CB',
  onSevereContainer: '#6E2306',
  /** Decorative dividers only (never the outline of a control). */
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
  /** Dim layer behind sheets. */
  scrim: 'rgba(30, 42, 50, 0.5)',
  shadow: '#1E2A32',
} as const;

export type Palette = { [K in keyof typeof lightColors]: string };

/** Light palette ("Soft daylight"). Screens not yet moved to `useTheme()` import this directly. */
export const colors: Palette = lightColors;

/**
 * Evening palette: warm charcoal (never pure black), same hue family. Every text pair is
 * checked in `contrast.ts`. `teal`, `mind` and `severe` stay fills that carry white text;
 * the `*Text` variants are the lighter accents used for text, icons and outlines.
 */
export const eveningColors: Palette = {
  background: '#1C1A17',
  surfaceLow: '#211F1C',
  surface: '#2A2723',
  surfaceHigh: '#37332D',
  ink: '#F3ECE0',
  muted: '#BDB4A5',
  teal: '#2E7478',
  tealText: '#86CBC8',
  tealSoft: '#23403F',
  tealDeep: '#BFE7E4',
  tealContainer: '#2A4F51',
  onTealContainer: '#D4F0EE',
  amber: '#F2B84B',
  onAmber: '#1E2A32',
  amberContainer: '#5A4311',
  onAmberContainer: '#FBE3AE',
  mind: '#6C5AA6',
  mindText: '#C6B8F0',
  mindSoft: '#35304D',
  mindDeep: '#DCD3F7',
  mindContainer: '#3E3763',
  onMindContainer: '#E6DFFA',
  severe: '#C2410C',
  severeText: '#F4977A',
  severeContainer: '#4A261A',
  onSevereContainer: '#FAD3C4',
  border: '#3D3932',
  controlBorder: '#9A907F',
  onTeal: '#FFFFFF',
  onTealMuted: '#E3F1F0',
  keptSoft: '#37332D',
  keptDeep: '#D9D2C4',
  movedSoft: '#4A3A14',
  movedDeep: '#F7DFA3',
  laterSoft: '#4A2A20',
  laterDeep: '#F6C9B8',
  scrim: 'rgba(0, 0, 0, 0.6)',
  shadow: '#000000',
};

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
/** Page rhythm: screen edge padding, gap between sections, padding inside cards. */
export const layout = { screen: 20, section: 24, card: 20 } as const;
export const radius = { xs: 12, sm: 16, md: 20, lg: 28, pill: 999 } as const;

/**
 * Type scale in sp. React Native scales these with the system font size; never cap it.
 * `Text` reads this through its `variant` prop.
 */
export const typeScale = {
  display: { size: 40, line: 48, bold: true },
  headline: { size: 28, line: 36, bold: true },
  title: { size: 22, line: 28, bold: true },
  body: { size: 16, line: 24, bold: false },
  label: { size: 14, line: 20, bold: true },
  caption: { size: 13, line: 18, bold: false },
} as const;
export type TypeVariant = keyof typeof typeScale;

/** At most two elevation levels. Prefer tonal layers; shadow only for the FAB and sheets. */
export const elevation = {
  none: {},
  raised: {
    shadowColor: lightColors.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
} as const;

/** Minimum touch target in dp. Everything tappable must meet it. */
export const MIN_TOUCH = 48;
/** Primary actions are larger (thumb-friendly on a bad day). */
export const PRIMARY_TOUCH = 56;
/** Navigation bar height (Material 3), before the safe-area inset. */
export const NAV_HEIGHT = 80;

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
