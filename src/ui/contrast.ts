/** WCAG 2.x contrast helpers. Pure, so they can be unit tested and run in CI. */
import { colors } from './tokens';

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

/** Every foreground/background pairing the UI uses. */
export const pairs: Pair[] = [
  { name: 'ink on background', fg: colors.ink, bg: colors.background, min: TEXT },
  { name: 'ink on surface', fg: colors.ink, bg: colors.surface, min: TEXT },
  { name: 'muted on background', fg: colors.muted, bg: colors.background, min: TEXT },
  { name: 'muted on surface', fg: colors.muted, bg: colors.surface, min: TEXT },
  { name: 'teal on background (quiet link)', fg: colors.teal, bg: colors.background, min: TEXT },
  { name: 'teal on surface', fg: colors.teal, bg: colors.surface, min: TEXT },
  { name: 'teal on teal-soft (active tab)', fg: colors.teal, bg: colors.tealSoft, min: TEXT },
  { name: 'muted on teal-soft', fg: colors.muted, bg: colors.tealSoft, min: TEXT },
  { name: 'white on teal', fg: colors.onTeal, bg: colors.teal, min: TEXT },
  { name: 'light teal text on teal', fg: colors.onTealMuted, bg: colors.teal, min: TEXT },
  { name: 'ink on amber (primary button)', fg: colors.ink, bg: colors.amber, min: TEXT },
  { name: 'white on mind purple', fg: colors.onTeal, bg: colors.mind, min: TEXT },
  { name: 'mind purple on surface', fg: colors.mind, bg: colors.surface, min: TEXT },
  { name: 'severe on background', fg: colors.severe, bg: colors.background, min: TEXT },
  { name: 'severe on surface', fg: colors.severe, bg: colors.surface, min: TEXT },
  { name: 'white on severe', fg: colors.onTeal, bg: colors.severe, min: TEXT },
  { name: 'Tag essential', fg: colors.tealDeep, bg: colors.tealSoft, min: TEXT },
  { name: 'Tag kept', fg: colors.keptDeep, bg: colors.keptSoft, min: TEXT },
  { name: 'Tag moved/shortened', fg: colors.movedDeep, bg: colors.movedSoft, min: TEXT },
  { name: 'Tag later/optional', fg: colors.laterDeep, bg: colors.laterSoft, min: TEXT },
  { name: 'Tag bonus', fg: colors.mindDeep, bg: colors.mindSoft, min: TEXT },
  {
    name: 'control border on surface (non-text)',
    fg: colors.controlBorder,
    bg: colors.surface,
    min: UI,
  },
  {
    name: 'control border on background (non-text)',
    fg: colors.controlBorder,
    bg: colors.background,
    min: UI,
  },
  { name: 'teal on background (non-text)', fg: colors.teal, bg: colors.background, min: UI },
];

export function report(): string {
  return pairs
    .map((p) => {
      const r = contrastRatio(p.fg, p.bg);
      return `${r >= p.min ? 'PASS' : 'FAIL'}  ${r.toFixed(2).padStart(5)}:1  (need ${p.min})  ${p.name}`;
    })
    .join('\n');
}
