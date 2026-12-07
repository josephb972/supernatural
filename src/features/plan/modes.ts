import type { DayMode, Scale5 } from '@/db/models';

/** Energy points available per day mode (concept: Rest 4, Gentle 8, Steady 12, Good 14, Full 16). */
export const MODE_BUDGET: Record<DayMode, number> = {
  rest: 4,
  gentle: 8,
  steady: 12,
  good: 14,
  full: 16,
};

export const MODE_NAME: Record<DayMode, string> = {
  rest: 'Rest day',
  gentle: 'Gentle day',
  steady: 'Steady day',
  good: 'Good day',
  full: 'Full day',
};

export const MODE_SHORT: Record<DayMode, string> = {
  rest: 'Rest',
  gentle: 'Gentle',
  steady: 'Steady',
  good: 'Good',
  full: 'Full',
};

export const MODE_TEXT: Record<DayMode, string> = {
  rest: 'Only the essentials. Everything else is moved, never lost.',
  gentle: 'Your plan, made lighter: small wins and long rests.',
  steady: 'Your plan as it is, with breaks built in.',
  good: 'Your plan plus one thing you enjoy.',
  full: 'Everything, plus a bonus, with a reserve so tomorrow is safe.',
};

const BY_ENERGY: Record<Scale5, DayMode> = {
  1: 'rest',
  2: 'gentle',
  3: 'steady',
  4: 'good',
  5: 'full',
};

/** The day mode that today's energy answer points to, before anything else is considered. */
export function modeForEnergy(energy: Scale5): DayMode {
  return BY_ENERGY[energy];
}
