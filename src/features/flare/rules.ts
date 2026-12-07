/** When to gently offer Flare mode. Pure. Never switches it on by itself. */
import type { CheckIn, DayString, PainEntry } from '@/db/models';
import { addDays } from '@/lib/dates';

export const FLARE_PAIN = 8;

/** A hard day: worst pain 8 or more, or energy 1. */
export function isHardDay(
  day: DayString,
  checkIns: readonly CheckIn[],
  pain: readonly PainEntry[],
): boolean {
  const c = checkIns.find((x) => x.day === day);
  const worst = pain.filter((p) => p.day === day).reduce((m, p) => Math.max(m, p.strength), -1);
  return worst >= FLARE_PAIN || c?.energy === 1;
}

/**
 * Offer when two days in a row were hard: today and yesterday, or (if today has nothing logged
 * yet) yesterday and the day before.
 */
export function shouldOfferFlare(
  today: DayString,
  checkIns: readonly CheckIn[],
  pain: readonly PainEntry[],
): boolean {
  const d1 = addDays(today, -1);
  const d2 = addDays(today, -2);
  const hard = (d: DayString) => isHardDay(d, checkIns, pain);
  return (hard(today) && hard(d1)) || (hard(d1) && hard(d2));
}

/** Gentle breathing: in for 4, out for 6. Text only, so there is no motion to switch off. */
export const BREATH_PHASES = [
  { label: 'Breathe in', seconds: 4 },
  { label: 'Breathe out', seconds: 6 },
] as const;

export function breathingPhase(elapsedSeconds: number): {
  label: string;
  remaining: number;
  cycles: number;
} {
  const cycle = BREATH_PHASES.reduce((s, p) => s + p.seconds, 0);
  const t = Math.max(0, Math.floor(elapsedSeconds));
  let into = t % cycle;
  for (const p of BREATH_PHASES) {
    if (into < p.seconds)
      return { label: p.label, remaining: p.seconds - into, cycles: Math.floor(t / cycle) };
    into -= p.seconds;
  }
  /* istanbul ignore next */
  return { label: BREATH_PHASES[0].label, remaining: BREATH_PHASES[0].seconds, cycles: 0 };
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
