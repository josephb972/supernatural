/** WCAG 2.x contrast helpers. Pure, so they can be unit tested and run in CI. */
import { colors, eveningColors, type Palette } from './tokens';

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function luminance(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16);
  return (
    0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
  );
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export type Pair = { name: string; fg: string; bg: string; min: number };

const TEXT = 4.5;
const UI = 3;

/** Every foreground/background pairing the UI uses, for one palette. */
export function pairsFor(c: Palette): Pair[] {
  const t = (name: string, fg: string, bg: string): Pair => ({ name, fg, bg, min: TEXT });
  const u = (name: string, fg: string, bg: string): Pair => ({ name, fg, bg, min: UI });
  return [
    t('ink on background', c.ink, c.background),
    t('ink on surfaceLow', c.ink, c.surfaceLow),
    t('ink on surface', c.ink, c.surface),
    t('ink on surfaceHigh', c.ink, c.surfaceHigh),
    t('muted on background', c.muted, c.background),
    t('muted on surfaceLow', c.muted, c.surfaceLow),
    t('muted on surface', c.muted, c.surface),
    t('muted on surfaceHigh', c.muted, c.surfaceHigh),
    t('teal text on background (quiet link)', c.tealText, c.background),
    t('teal text on surface', c.tealText, c.surface),
    t('teal text on surfaceHigh', c.tealText, c.surfaceHigh),
    t('teal text on teal-soft', c.tealText, c.tealSoft),
    t('muted on teal-soft', c.muted, c.tealSoft),
    t('white on teal fill', c.onTeal, c.teal),
    t('light teal text on teal fill', c.onTealMuted, c.teal),
    t('ink on tealContainer', c.ink, c.tealContainer),
    t('on-tealContainer on tealContainer', c.onTealContainer, c.tealContainer),
    t('on-tealContainer on surfaceLow (nav icon)', c.onTealContainer, c.surfaceLow),
    t('on-amber on amber (primary button, FAB)', c.onAmber, c.amber),
    t('on-amberContainer on amberContainer', c.onAmberContainer, c.amberContainer),
    t('white on mind fill', c.onTeal, c.mind),
    t('mind text on surface', c.mindText, c.surface),
    t('on-mindContainer on mindContainer', c.onMindContainer, c.mindContainer),
    t('severe text on background', c.severeText, c.background),
    t('severe text on surface', c.severeText, c.surface),
    t('white on severe fill', c.onTeal, c.severe),
    t('on-severeContainer on severeContainer', c.onSevereContainer, c.severeContainer),
    t('Tag essential', c.tealDeep, c.tealSoft),
    t('Tag kept', c.keptDeep, c.keptSoft),
    t('Tag moved/shortened', c.movedDeep, c.movedSoft),
    t('Tag later/optional', c.laterDeep, c.laterSoft),
    t('Tag bonus', c.mindDeep, c.mindSoft),
    t('Snackbar text (background on ink)', c.background, c.ink),
    u('control border on surface (non-text)', c.controlBorder, c.surface),
    u('control border on surfaceLow (non-text)', c.controlBorder, c.surfaceLow),
    u('control border on background (non-text)', c.controlBorder, c.background),
    u('teal text on background (non-text)', c.tealText, c.background),
    u('teal text on surface (ring, icons, outline)', c.tealText, c.surface),
    u('severe text on surface (ring over limit)', c.severeText, c.surface),
  ];
}

export const schemes = { light: colors, evening: eveningColors } as const;

/** Light-palette pairs (kept for the older import). */
export const pairs: Pair[] = pairsFor(colors);

export function report(c: Palette = colors): string {
  return pairsFor(c)
    .map((p) => {
      const r = contrastRatio(p.fg, p.bg);
      return `${r >= p.min ? 'PASS' : 'FAIL'}  ${r.toFixed(2).padStart(5)}:1  (need ${p.min})  ${p.name}`;
    })
    .join('\n');
}
