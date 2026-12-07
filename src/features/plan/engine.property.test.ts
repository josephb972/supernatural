/** Property test: over many random days, nothing is ever lost and the budget always holds. */
import type { DayMode, PlanItem, PlanItemKind } from '@/db/models';
import { DAY_MODES } from '@/db/models';
import { addDays, localStartOfDay } from '@/lib/dates';

import { HIGH_COST, MIN_GAP_MIN, planDay, type EngineResult } from './engine';
import { MODE_BUDGET } from './modes';
import { DAY, NEXT, checkIn, input, item, pain } from './testing';

/** Small deterministic PRNG (mulberry32) so a failure always reproduces. */
function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: <T>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)]!,
    chance: (p: number) => next() < p,
  };
}

const KINDS: PlanItemKind[] = ['event', 'task', 'task', 'rest', 'meal', 'medication'];
const MIN = 60_000;

function randomCase(seed: number) {
  const r = rng(seed);
  const base = localStartOfDay(DAY);
  const items: PlanItem[] = [];
  for (let n = 0; n < r.int(0, 12); n++) {
    const kind = r.pick(KINDS);
    const timed = r.chance(0.8);
    const startMin = r.int(7 * 60, 21 * 60);
    const dur = r.pick([10, 15, 20, 30, 45, 60, 90, 120]);
    const moved = r.chance(0.1);
    items.push(
      item({
        id: `s${seed}-${n}`,
        kind,
        costPoints: kind === 'rest' ? 0 : r.int(0, 6),
        essential: r.chance(0.1),
        status: r.pick(['kept', 'kept', 'optional', 'moved'] as const),
        startAt: timed ? base + startMin * MIN : null,
        endAt: timed && r.chance(0.9) ? base + (startMin + dur) * MIN : null,
        // Some were moved or shortened by an earlier run.
        ...(moved && timed
          ? {
              day: NEXT,
              originDay: DAY,
              originStartAt: base + startMin * MIN,
              originEndAt: base + (startMin + dur) * MIN,
              status: 'moved' as const,
            }
          : {}),
      }),
    );
  }
  const backlog = Array.from({ length: r.int(0, 4) }, (_, n) =>
    item({ id: `b${seed}-${n}`, day: null, costPoints: r.int(0, 8) }),
  );
  const pains = r.chance(0.5) ? [pain(addDays(DAY, -1), r.int(0, 10))] : [];
  const override = r.chance(0.3) ? r.pick(DAY_MODES) : undefined;
  return {
    items,
    backlog,
    in: input({
      checkIn: checkIn(r.int(1, 5) as 1 | 2 | 3 | 4 | 5, {
        sleepHours: r.chance(0.5) ? r.int(2, 10) : null,
      }),
      recentPain: pains,
      items,
      backlog,
      modeOverride: override,
      pinned: items.filter(() => r.chance(0.1)).map((i) => i.id),
      ...(r.chance(0.2) ? { from: base + r.int(8, 18) * 60 * MIN } : {}),
    }),
  };
}

const CASES = 600;

describe(`engine properties over ${CASES} random days`, () => {
  const cases = Array.from({ length: CASES }, (_, i) => randomCase(i + 1));

  function check(fn: (c: ReturnType<typeof randomCase>, res: EngineResult) => void) {
    cases.forEach((c) => {
      const res = planDay(c.in);
      try {
        fn(c, res);
      } catch (e) {
        throw new Error(`case ${c.items[0]?.id ?? c.in.day}: ${(e as Error).message}`);
      }
    });
  }

  it('never loses an item: every input id appears exactly once', () => {
    check((c, res) => {
      const belongs = c.items.filter((i) => i.day === DAY || i.originDay === DAY).map((i) => i.id);
      const got = [
        ...res.items.filter((i) => !i.synthetic).map((i) => i.id),
        ...res.moved.map((i) => i.id),
        ...res.backlogLeft,
      ];
      // Bonus items come from the backlog and show up in `items`.
      const expected = [...belongs, ...c.backlog.map((b) => b.id)];
      expect([...got].sort()).toEqual([...expected].sort());
      expect(new Set(got).size).toBe(got.length);
    });
  });

  it('never exceeds the budget (essentials excepted, and then it says so)', () => {
    check((c, res) => {
      expect(res.budget).toBe(MODE_BUDGET[res.mode]);
      expect(res.usable).toBe(res.budget - res.reserve);
      expect(res.used).toBe(res.items.reduce((s, i) => s + i.costPoints, 0));
      if (res.overBudgetByEssentials) {
        // Fixed items alone are over budget: everything that can move has moved (or costs nothing).
        if (c.in.from === undefined) {
          const pinned = c.in.pinned ?? [];
          for (const i of res.items.filter(
            (x) => !x.essential && x.kind !== 'rest' && !pinned.includes(x.id),
          )) {
            expect(i.costPoints).toBe(0);
          }
        }
      } else {
        expect(res.used).toBeLessThanOrEqual(res.usable);
      }
    });
  });

  it('Full days always keep their reserve when nothing forces otherwise', () => {
    check((_c, res) => {
      if (res.mode === 'full' && !res.overBudgetByEssentials) {
        expect(res.budget - res.used).toBeGreaterThanOrEqual(3);
      }
    });
  });

  it('keeps every essential item, unshortened and on the day', () => {
    check((c, res) => {
      for (const src of c.items) {
        const essential = src.essential || src.kind === 'medication' || src.kind === 'meal';
        if (!essential || (src.day !== DAY && src.originDay !== DAY)) continue;
        if (src.day !== DAY && src.originDay === DAY && c.in.from !== undefined) continue; // frozen, left as stored
        const out = res.items.find((i) => i.id === src.id);
        expect(out).toBeDefined();
        expect(out!.status).not.toBe('shortened');
        expect(out!.costPoints).toBe(src.costPoints);
      }
      for (const id of c.in.pinned ?? []) {
        const src = c.items.find((i) => i.id === id)!;
        if (src.day !== DAY && src.originDay === DAY && c.in.from !== undefined) continue;
        if (src.day !== DAY && src.originDay !== DAY) continue;
        expect(res.items.find((i) => i.id === id)).toBeDefined();
      }
    });
  });

  it('moves items to the next day with their cost intact', () => {
    check((c, res) => {
      for (const m of res.moved) {
        const src = c.items.find((i) => i.id === m.id)!;
        // Items already moved away and left as stored (a re-plan from a time) keep their stored shape.
        if (c.in.from === undefined) expect(m.essential).toBe(false);
        expect(m.costPoints).toBe(src.costPoints);
        expect([NEXT, src.day]).toContain(m.day);
      }
    });
  });

  it('only lowers the mode by one step for pain, and only without an override', () => {
    check((c, res) => {
      const lo = DAY_MODES.indexOf(res.baseMode) - 1;
      const idx = DAY_MODES.indexOf(res.mode);
      expect(idx).toBeGreaterThanOrEqual(Math.max(0, lo));
      if (c.in.modeOverride) expect(res.mode).toBe(c.in.modeOverride as DayMode);
    });
  });

  it('adds at most one bonus, only on Good or Full days', () => {
    check((_c, res) => {
      const bonus = res.items.filter((i) => i.status === 'bonus' && !i.synthetic);
      expect(bonus.length).toBeLessThanOrEqual(1);
      if (bonus.length) expect(['good', 'full']).toContain(res.mode);
    });
  });

  it('never leaves two adjustable high-cost items back to back', () => {
    check((_c, res) => {
      const timed = res.items
        .filter((i) => !i.synthetic && i.kind !== 'rest' && i.startAt !== null && i.endAt !== null)
        .sort((a, b) => a.startAt! - b.startAt!);
      for (let i = 1; i < timed.length; i++) {
        const a = timed[i - 1]!;
        const b = timed[i]!;
        const gap = (b.startAt! - a.endAt!) / MIN;
        if (
          a.costPoints >= HIGH_COST &&
          b.costPoints >= HIGH_COST &&
          gap >= 0 &&
          gap < MIN_GAP_MIN
        ) {
          const fixed = (x: typeof a) => x.essential || x.kind === 'event';
          // Allowed only when neither could be adjusted (or a note explains it).
          expect(fixed(a) || fixed(b) || res.notes.length > 0 || a.status === 'shortened').toBe(
            true,
          );
        }
      }
    });
  });

  it('is deterministic', () => {
    cases.slice(0, 100).forEach((c) => {
      expect(planDay(c.in)).toEqual(planDay(c.in));
    });
  });

  it('does not mutate its input', () => {
    cases.slice(0, 100).forEach((c) => {
      const before = JSON.stringify(c.in);
      planDay(c.in);
      expect(JSON.stringify(c.in)).toBe(before);
    });
  });
});
