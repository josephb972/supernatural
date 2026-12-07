import type { CheckIn, DayMode, PlanItem } from '@/db/models';
import { localStartOfDay } from '@/lib/dates';

import {
  BREAK_AFTER_MIN,
  HIGH_COST,
  lowerMode,
  planDay,
  shortenedCost,
  type EngineResult,
} from './engine';
import { MODE_BUDGET } from './modes';
import { DAY, NEXT, at, checkIn, input, item, pain } from './testing';

const ids = (r: EngineResult) => r.items.filter((i) => !i.synthetic).map((i) => i.id);
const statusOf = (r: EngineResult, id: string) =>
  [...r.items, ...r.moved].find((i) => i.id === id)?.status;

describe('mode and budget', () => {
  it.each<[CheckIn['energy'], DayMode, number, number]>([
    [1, 'rest', 4, 4],
    [2, 'gentle', 8, 8],
    [3, 'steady', 12, 12],
    [4, 'good', 14, 14],
    [5, 'full', 16, 13],
  ])('energy %i -> %s, budget %i, usable %i', (e, mode, budget, usable) => {
    const r = planDay(input({ checkIn: checkIn(e) }));
    expect([r.mode, r.budget, r.usable]).toEqual([mode, budget, usable]);
    expect(r.budget).toBe(MODE_BUDGET[mode]);
  });

  it('Full days keep 3 points in reserve', () => {
    const r = planDay(input({ checkIn: checkIn(5) }));
    expect(r.reserve).toBe(3);
    expect(planDay(input({ checkIn: checkIn(4) })).reserve).toBe(0);
  });

  it.each<[string, number, CheckIn['energy'], DayMode]>([
    ['pain 7 yesterday lowers one step', 7, 5, 'good'],
    ['pain 10 yesterday still lowers only one step', 10, 5, 'good'],
    ['pain 6 yesterday does not lower', 6, 5, 'full'],
    ['already Rest stays Rest', 9, 1, 'rest'],
    ['gentle becomes rest', 8, 2, 'rest'],
  ])('%s', (_n, strength, energy, expected) => {
    const r = planDay(
      input({ checkIn: checkIn(energy), recentPain: [pain('2026-12-05', strength)] }),
    );
    expect(r.mode).toBe(expected);
  });

  it('only yesterday counts, not two days ago or today', () => {
    const r = planDay(
      input({
        checkIn: checkIn(4),
        recentPain: [pain('2026-12-04', 10), pain('2026-12-06', 10)],
      }),
    );
    expect(r.mode).toBe('good');
  });

  it('a chosen mode ignores energy and pain', () => {
    const r = planDay(
      input({
        checkIn: checkIn(1),
        recentPain: [pain('2026-12-05', 10)],
        modeOverride: 'steady',
      }),
    );
    expect(r.mode).toBe('steady');
    expect(r.why).toContain('You chose a steady day.');
  });

  it('lowerMode steps down and stops at rest', () => {
    expect(lowerMode('full')).toBe('good');
    expect(lowerMode('rest')).toBe('rest');
  });
});

describe('essential items are always kept', () => {
  const essentials = [
    item({ id: 'med', kind: 'medication', costPoints: 1, startAt: at(9), endAt: at(9, 10) }),
    item({ id: 'meal', kind: 'meal', costPoints: 1, startAt: at(12), endAt: at(12, 30) }),
    item({
      id: 'fixed',
      kind: 'event',
      essential: true,
      costPoints: 2,
      startAt: at(14),
      endAt: at(15),
    }),
  ];

  it.each<DayMode>(['rest', 'gentle', 'steady', 'good', 'full'])('in %s mode', (m) => {
    const extra = item({ id: 'big', kind: 'event', costPoints: 6, startAt: at(16), endAt: at(17) });
    const r = planDay(input({ modeOverride: m, items: [...essentials, extra] }));
    for (const e of essentials) {
      expect(ids(r)).toContain(e.id);
      expect(statusOf(r, e.id)).toBe('kept');
    }
  });

  it('keeps them all and says so when they alone exceed the budget', () => {
    const heavy = [1, 2, 3].map((n) =>
      item({ id: `e${n}`, kind: 'medication', costPoints: 2, startAt: at(8 + n) }),
    );
    const task = item({ id: 't', costPoints: 1 });
    const r = planDay(input({ modeOverride: 'rest', items: [...heavy, task] }));
    expect(r.overBudgetByEssentials).toBe(true);
    expect(ids(r)).toEqual(expect.arrayContaining(['e1', 'e2', 'e3']));
    expect(r.moved.map((m) => m.id)).toEqual(['t']);
    expect(r.why).toContain('(essentials and ones you chose to keep) use 6 of 4 points');
  });
});

describe('lighter modes shorten or move, never delete', () => {
  it('shortens a task that nearly fits (halved cost and time)', () => {
    const t = item({ id: 'stretch', costPoints: 6, startAt: at(10), endAt: at(11) });
    const r = planDay(input({ modeOverride: 'rest', items: [t] }));
    const s = r.items.find((i) => i.id === 'stretch')!;
    expect(s).toMatchObject({ status: 'shortened', costPoints: 3, originalCost: 6 });
    expect(s.endAt! - s.startAt!).toBe(30 * 60_000);
    expect(s.note).toBe('30 minutes instead of 60');
  });

  it('moves an event it cannot fit, keeping its time of day on the next day', () => {
    const ev = item({ id: 'physio', kind: 'event', costPoints: 5, startAt: at(14), endAt: at(15) });
    const r = planDay(input({ modeOverride: 'rest', items: [ev] }));
    expect(r.items).toHaveLength(0);
    expect(r.moved).toHaveLength(1);
    const m = r.moved[0]!;
    expect(m).toMatchObject({ id: 'physio', status: 'moved', day: NEXT, costPoints: 5 });
    expect(m.startAt).toBe(localStartOfDay(NEXT) + 14 * 3_600_000);
    expect(m.endAt! - m.startAt!).toBe(3_600_000);
    expect(m.note).toBe('Moved to Monday 7 December');
  });

  it('events are never shortened', () => {
    const ev = item({ kind: 'event', costPoints: 4, startAt: at(10), endAt: at(11) });
    const r = planDay(input({ modeOverride: 'rest', items: [ev] }));
    expect(r.items.every((i) => i.status !== 'shortened')).toBe(true);
  });

  it('moves optional items before tasks, and tasks before events', () => {
    const ev = item({ id: 'ev', kind: 'event', costPoints: 3, startAt: at(9), endAt: at(10) });
    const task = item({ id: 'task', costPoints: 4, startAt: at(11), endAt: at(12) });
    const opt = item({
      id: 'opt',
      costPoints: 3,
      status: 'optional',
      startAt: at(13),
      endAt: at(14),
    });
    const r = planDay(input({ modeOverride: 'gentle', items: [opt, task, ev] })); // usable 8
    expect(statusOf(r, 'ev')).toBe('kept');
    expect(statusOf(r, 'task')).toBe('kept');
    expect(statusOf(r, 'opt')).toBe('moved');
  });

  it('moves to a chosen day when asked', () => {
    const ev = item({ id: 'x', kind: 'event', costPoints: 9, startAt: at(9), endAt: at(10) });
    const r = planDay(input({ modeOverride: 'rest', items: [ev], moveTo: '2026-12-10' }));
    expect(r.moved[0]!.day).toBe('2026-12-10');
  });

  it('keeps everything in Steady when it fits', () => {
    const items = [
      item({ id: 'a', costPoints: 3, startAt: at(9), endAt: at(9, 45) }),
      item({ id: 'b', kind: 'event', costPoints: 2, startAt: at(14), endAt: at(14, 30) }),
    ];
    const r = planDay(input({ modeOverride: 'steady', items }));
    expect(r.moved).toHaveLength(0);
    expect(r.items.map((i) => i.status)).toEqual(['kept', 'kept']);
    expect(r.why).toContain('Your plan stays as written.');
  });

  it('shortenedCost halves, rounding up, and leaves 0 and 1 alone', () => {
    expect([0, 1, 2, 3, 4, 5].map(shortenedCost)).toEqual([0, 1, 1, 2, 2, 3]);
  });
});

describe('Full days keep 3 in reserve', () => {
  const mk = (n: number) =>
    Array.from({ length: n }, (_, i) =>
      item({ id: `t${i}`, costPoints: 1, startAt: at(9 + i * 1.5), endAt: at(9 + i * 1.5, 20) }),
    );
  it('13 points fit, the 14th moves', () => {
    const fits = planDay(input({ modeOverride: 'full', items: mk(13) }));
    expect(fits.used).toBe(13);
    expect(fits.moved).toHaveLength(0);
    const over = planDay(input({ modeOverride: 'full', items: mk(14) }));
    expect(over.used).toBeLessThanOrEqual(13);
    expect(over.moved).toHaveLength(1);
  });
  it('says so in the why text', () => {
    expect(planDay(input({ modeOverride: 'full' })).why).toContain(
      '3 points stay in reserve so tomorrow is safe.',
    );
  });
});

describe('bonus on Good and Full days', () => {
  const back = [
    item({ id: 'big', day: null, costPoints: 20 }),
    item({ id: 'coffee', day: null, costPoints: 2 }),
    item({ id: 'other', day: null, costPoints: 1 }),
  ];
  it.each<DayMode>(['good', 'full'])('adds exactly one that fits in %s mode', (m) => {
    const r = planDay(input({ modeOverride: m, backlog: back }));
    const bonus = r.items.filter((i) => i.status === 'bonus');
    expect(bonus.map((b) => b.id)).toEqual(['coffee']);
    expect(bonus[0]!.startAt).not.toBeNull();
    expect(r.backlogLeft).toEqual(['big', 'other']);
  });
  it.each<DayMode>(['rest', 'gentle', 'steady'])('adds none in %s mode', (m) => {
    const r = planDay(input({ modeOverride: m, backlog: back }));
    expect(r.items.some((i) => i.status === 'bonus')).toBe(false);
    expect(r.backlogLeft).toEqual(['big', 'coffee', 'other']);
  });
  it('adds none when nothing fits the points left', () => {
    const r = planDay(
      input({ modeOverride: 'good', backlog: [item({ day: null, costPoints: 20 })] }),
    );
    expect(r.items).toHaveLength(0);
  });
  it('adds none when the day has no free slot', () => {
    const blocker = item({ kind: 'event', costPoints: 0, startAt: at(8), endAt: at(21) });
    const r = planDay(input({ modeOverride: 'good', items: [blocker], backlog: back }));
    expect(r.items.some((i) => i.status === 'bonus')).toBe(false);
    expect(r.backlogLeft).toHaveLength(3);
  });
  it('does not put a bonus right next to a demanding item', () => {
    const hard = item({ id: 'hard', kind: 'event', costPoints: 4, startAt: at(9), endAt: at(10) });
    const r = planDay(input({ modeOverride: 'good', items: [hard], backlog: back }));
    const b = r.items.find((i) => i.status === 'bonus')!;
    expect(b.startAt! - at(10)).toBeGreaterThanOrEqual(10 * 60_000);
  });
});

describe('rest blocks after 90 minutes of demand', () => {
  const events = (...spans: [number, number, number, number][]) =>
    spans.map(([h1, m1, h2, m2], i) =>
      item({ id: `e${i}`, kind: 'event', costPoints: 1, startAt: at(h1, m1), endAt: at(h2, m2) }),
    );

  it('adds a rest once 90 minutes have built up', () => {
    // 60 + 45 minutes with a 5 minute gap: 105 minutes of demand.
    const r = planDay(
      input({ modeOverride: 'steady', items: events([9, 0, 10, 0], [10, 5, 10, 50]) }),
    );
    const rests = r.items.filter((i) => i.synthetic);
    expect(rests).toHaveLength(1);
    expect(rests[0]).toMatchObject({
      kind: 'rest',
      costPoints: 0,
      startAt: at(10, 50),
      endAt: at(11, 10),
    });
    expect(r.why).toContain('We added a rest');
  });

  it('adds none below 90 minutes', () => {
    const r = planDay(
      input({ modeOverride: 'steady', items: events([9, 0, 9, 45], [9, 50, 10, 20]) }),
    );
    expect(r.items.some((i) => i.synthetic)).toBe(false);
    expect(BREAK_AFTER_MIN).toBe(90);
  });

  it('a gap of 20 minutes or more counts as rest already', () => {
    const r = planDay(
      input({ modeOverride: 'steady', items: events([9, 0, 10, 0], [10, 30, 11, 30]) }),
    );
    expect(r.items.some((i) => i.synthetic)).toBe(false);
  });

  it('shortens a task to make room when nothing else can', () => {
    const a = item({ id: 'a', kind: 'event', costPoints: 1, startAt: at(9), endAt: at(10) });
    const b = item({ id: 'b', kind: 'task', costPoints: 2, startAt: at(10), endAt: at(11) });
    const c = item({ id: 'c', kind: 'event', costPoints: 1, startAt: at(11), endAt: at(11, 30) });
    const r = planDay(input({ modeOverride: 'steady', items: [a, b, c] }));
    const bb = r.items.find((i) => i.id === 'b')!;
    expect(bb.status).toBe('shortened');
    expect(bb.endAt).toBe(at(10, 45));
    expect(r.items.some((i) => i.synthetic && i.startAt === at(10, 45))).toBe(true);
  });

  it('never overlaps another item', () => {
    const r = planDay(
      input({
        modeOverride: 'steady',
        items: events([9, 0, 10, 0], [10, 5, 10, 50], [11, 0, 11, 30]),
      }),
    );
    const rest = r.items.find((i) => i.synthetic)!;
    for (const o of r.items.filter((i) => !i.synthetic)) {
      expect(rest.startAt! < o.endAt! && o.startAt! < rest.endAt!).toBe(false);
    }
  });
});

describe('no two high-cost items back to back', () => {
  const hard = (id: string, kind: PlanItem['kind'], s: number, e: number) =>
    item({ id, kind, costPoints: HIGH_COST, startAt: at(s), endAt: at(e) });

  it('shortens the first task and puts a rest between', () => {
    const r = planDay(
      input({
        modeOverride: 'steady',
        items: [hard('a', 'task', 9, 10), hard('b', 'event', 10, 11)],
      }),
    );
    expect(statusOf(r, 'a')).toBe('shortened');
    const a = r.items.find((i) => i.id === 'a')!;
    const b = r.items.find((i) => i.id === 'b')!;
    expect(b.startAt! - a.endAt!).toBeGreaterThanOrEqual(10 * 60_000);
    expect(r.items.some((i) => i.synthetic)).toBe(true);
  });

  it('moves the second task when the first is fixed', () => {
    const r = planDay(
      input({
        modeOverride: 'steady',
        items: [hard('a', 'event', 9, 10), hard('b', 'task', 10, 11)],
      }),
    );
    expect(statusOf(r, 'a')).toBe('kept');
    expect(statusOf(r, 'b')).toBe('moved');
  });

  it('a task shortened for the budget and then moved comes back whole', () => {
    // Gentle: 8 points. The event takes 3, so the task (6) is shortened to 3, then lands
    // back to back with the event and is moved: it must keep its original cost and length.
    const ev = hard('a', 'event', 9, 10);
    const task = item({ id: 'b', kind: 'task', costPoints: 6, startAt: at(10), endAt: at(11) });
    const r = planDay(input({ modeOverride: 'gentle', items: [ev, task] }));
    const m = r.moved.find((i) => i.id === 'b')!;
    expect(m).toMatchObject({ status: 'moved', costPoints: 6 });
    expect(m.endAt! - m.startAt!).toBe(60 * 60_000);
  });

  it('leaves two fixed demanding events alone and says so', () => {
    const r = planDay(
      input({
        modeOverride: 'steady',
        items: [hard('a', 'event', 9, 10), hard('b', 'event', 10, 11)],
      }),
    );
    expect(ids(r)).toEqual(['a', 'b']);
    expect(r.notes).toHaveLength(1);
    expect(r.notes[0]).toContain('both demanding and fixed');
  });

  it('is fine when there is a gap of 10 minutes', () => {
    const items = [
      hard('a', 'task', 9, 10),
      item({ id: 'b', costPoints: 3, kind: 'task', startAt: at(10, 10), endAt: at(11) }),
    ];
    const r = planDay(input({ modeOverride: 'steady', items }));
    expect(statusOf(r, 'a')).toBe('kept');
    expect(statusOf(r, 'b')).toBe('kept');
  });
});

describe('untimed items get a slot', () => {
  it('places untimed essentials and tasks without overlapping fixed items', () => {
    const fixed = item({ id: 'f', kind: 'event', costPoints: 1, startAt: at(9), endAt: at(10) });
    const med = item({ id: 'm', kind: 'medication', costPoints: 1 });
    const task = item({ id: 't', costPoints: 1 });
    const r = planDay(input({ modeOverride: 'steady', items: [fixed, med, task] }));
    const timed = r.items.filter((i) => !i.synthetic);
    expect(timed.every((i) => i.startAt !== null)).toBe(true);
    const med1 = timed.find((i) => i.id === 'm')!;
    expect(med1.startAt).toBeGreaterThanOrEqual(at(10));
  });

  it('leaves an item untimed rather than losing it when the day is full', () => {
    const blocker = item({ kind: 'event', costPoints: 0, startAt: at(8), endAt: at(21) });
    const task = item({ id: 't' });
    const r = planDay(input({ modeOverride: 'steady', items: [blocker, task] }));
    expect(r.items.find((i) => i.id === 't')!.startAt).toBeNull();
  });
});

describe('pinned items (kept by her choice)', () => {
  const ev = item({ id: 'p', kind: 'event', costPoints: 6, startAt: at(14), endAt: at(15) });
  const task = item({ id: 'q', costPoints: 6, startAt: at(10), endAt: at(11) });

  it('stay put even when they do not fit, and are flagged as over budget', () => {
    const plain = planDay(input({ modeOverride: 'rest', items: [ev, task] }));
    expect(plain.moved.map((m) => m.id)).toEqual(['p']);
    expect(statusOf(plain, 'q')).toBe('shortened');
    const r = planDay(input({ modeOverride: 'rest', items: [ev, task], pinned: ['p'] }));
    expect(statusOf(r, 'p')).toBe('kept');
    expect(r.items.find((i) => i.id === 'p')!.essential).toBe(false);
    expect(r.overBudgetByEssentials).toBe(true);
    expect(r.moved.map((m) => m.id)).toEqual(['q']);
  });

  it('are never shortened', () => {
    const r = planDay(input({ modeOverride: 'rest', items: [task], pinned: ['q'] }));
    expect(r.items[0]).toMatchObject({ status: 'kept', costPoints: 6 });
  });
});

describe('re-planning', () => {
  it('restores items it moved before, so switching mode plans from the originals', () => {
    const ev = item({ id: 'p', kind: 'event', costPoints: 5, startAt: at(14), endAt: at(15) });
    const rest = planDay(input({ modeOverride: 'rest', items: [ev] }));
    expect(rest.moved).toHaveLength(1);
    // As stored after place(): moved away, original slot remembered.
    const stored: PlanItem = {
      ...ev,
      day: NEXT,
      startAt: rest.moved[0]!.startAt,
      endAt: rest.moved[0]!.endAt,
      status: 'moved',
      originDay: DAY,
      originStartAt: ev.startAt,
      originEndAt: ev.endAt,
    };
    const steady = planDay(input({ modeOverride: 'steady', items: [stored] }));
    expect(steady.moved).toHaveLength(0);
    expect(steady.items[0]).toMatchObject({ id: 'p', status: 'kept', startAt: at(14) });
  });

  it('ignores items that belong to other days', () => {
    const other = item({ id: 'o', day: '2026-12-09' });
    expect(planDay(input({ items: [other] })).items).toHaveLength(0);
  });

  it('keeps items that were moved INTO today as moved', () => {
    const arrived = item({
      id: 'a',
      status: 'moved',
      originDay: '2026-12-05',
      originStartAt: at(-10),
      originEndAt: at(-9),
      startAt: at(10),
      endAt: at(11),
    });
    const r = planDay(input({ modeOverride: 'steady', items: [arrived] }));
    expect(r.items[0]).toMatchObject({ id: 'a', status: 'moved', startAt: at(10) });
  });

  it('"lighten the rest of today": earlier items stay put and still count', () => {
    const morning = item({ id: 'am', kind: 'event', costPoints: 3, startAt: at(9), endAt: at(10) });
    const pm1 = item({ id: 'pm1', kind: 'event', costPoints: 3, startAt: at(15), endAt: at(16) });
    const pm2 = item({ id: 'pm2', costPoints: 3, startAt: at(17), endAt: at(18) });
    const r = planDay(
      input({ modeOverride: 'gentle', from: at(12), items: [morning, pm1, pm2] }), // usable 8, 3 already spent
    );
    expect(statusOf(r, 'am')).toBe('kept');
    expect(r.used).toBeLessThanOrEqual(8);
    expect(r.items.find((i) => i.id === 'am')!.startAt).toBe(at(9));
  });

  it('bonus and untimed items are placed only after `from`', () => {
    const t = item({ id: 't' });
    const r = planDay(input({ modeOverride: 'steady', from: at(15), items: [t] }));
    expect(r.items.find((i) => i.id === 't')!.startAt).toBeGreaterThanOrEqual(at(15));
  });

  it('leaves an earlier item that was already moved away where it is', () => {
    const gone = item({
      id: 'g',
      day: NEXT,
      status: 'moved',
      originDay: DAY,
      originStartAt: at(9),
      originEndAt: at(10),
      startAt: localStartOfDay(NEXT) + 9 * 3_600_000,
      endAt: localStartOfDay(NEXT) + 10 * 3_600_000,
    });
    const r = planDay(input({ modeOverride: 'steady', from: at(12), items: [gone] }));
    expect(r.moved.map((m) => m.id)).toEqual(['g']);
    expect(r.moved[0]!.day).toBe(NEXT);
  });

  it('keeps a frozen shortened item at its shortened cost', () => {
    const s = item({
      id: 's',
      costPoints: 4,
      status: 'shortened',
      originDay: DAY,
      originStartAt: at(9),
      originEndAt: at(10),
      startAt: at(9),
      endAt: at(9, 30),
    });
    const r = planDay(input({ modeOverride: 'steady', from: at(12), items: [s] }));
    expect(r.items[0]).toMatchObject({ id: 's', status: 'shortened', costPoints: 2 });
  });
});

describe('the why text', () => {
  it('explains energy, pain and sleep as observations', () => {
    const r = planDay(
      input({
        checkIn: checkIn(2, { sleepHours: 4.5 }),
        recentPain: [pain('2026-12-05', 8)],
      }),
    );
    expect(r.why).toContain('You said your energy is low, which points to a gentle day.');
    expect(r.why).toContain('We noticed pain reached 8/10 yesterday');
    expect(r.why).toContain('rest day');
    expect(r.why).toContain('We noticed sleep was short (4.5 hours).');
  });

  it('uses recent sleep when today has none, and ignores normal sleep', () => {
    const short = planDay(input({ recentSleep: [{ day: '2026-12-05', hours: 3 }] }));
    expect(short.why).toContain('sleep was short (3 hours)');
    const fine = planDay(input({ recentSleep: [{ day: '2026-12-05', hours: 7 }] }));
    expect(fine.why).not.toContain('sleep');
  });

  it('counts what changed and promises nothing is deleted', () => {
    const items = [
      item({ kind: 'event', costPoints: 9, startAt: at(9), endAt: at(10) }),
      item({ costPoints: 6, startAt: at(11), endAt: at(12) }),
    ];
    const r = planDay(input({ modeOverride: 'rest', items }));
    expect(r.why).toContain('1 made shorter and 1 moved to Monday 7 December. Nothing is deleted');
  });

  it('never uses guilt wording or medical claims', () => {
    const r = planDay(
      input({ checkIn: checkIn(1, { sleepHours: 3 }), recentPain: [pain('2026-12-05', 9)] }),
    );
    expect(r.why).not.toMatch(/missed|failed|overdue|streak|because of your|causes?\b|diagnos/i);
  });
});

describe('purity', () => {
  it('does not mutate its input and is deterministic', () => {
    const i = input({
      modeOverride: 'rest',
      items: [
        item({ kind: 'event', costPoints: 6, startAt: at(9), endAt: at(10) }),
        item({ costPoints: 3 }),
      ],
      backlog: [item({ day: null })],
    });
    const frozen = JSON.stringify(i);
    const a = planDay(i);
    const b = planDay(i);
    expect(JSON.stringify(i)).toBe(frozen);
    expect(a).toEqual(b);
  });
});
