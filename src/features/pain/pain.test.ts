import type { PainEntry } from '@/db/models';

import { BODY_REGIONS } from '@/db/models';

import { spotsFor, MARKER, MAP_HEIGHT, MAP_WIDTH, type BodyView } from './bodyMapLayout';
import {
  describeEntry,
  emptyForm,
  formatClock,
  fromEntry,
  fromEntryForEdit,
  withRegionStrength,
  missingFields,
  missingMessage,
  toggleIn,
  toInput,
  whenOptions,
} from './form';

const NOW = new Date(2026, 11, 6, 19, 38).getTime();

describe('form validation', () => {
  it.each([
    [{}, ['region', 'strength'], 'Choose where it hurts and how strong it is, then save.'],
    [{ regions: ['neck'] }, ['strength'], 'Set how strong it is, then save.'],
    [{ strength: 4 }, ['region'], 'Choose where it hurts, then save.'],
    [{ regions: ['neck'], strength: 0 }, [], null],
  ] as const)('%j', (patch, missing, message) => {
    const f = { ...emptyForm(NOW), ...patch } as ReturnType<typeof emptyForm>;
    expect(missingFields(f)).toEqual(missing);
    expect(missingMessage(f)).toBe(message);
  });

  it('strength 0 counts as given', () => {
    expect(missingFields({ ...emptyForm(NOW), regions: ['head'], strength: 0 })).toEqual([]);
  });
});

describe('toInput', () => {
  it('builds a minimal entry from only region + strength', () => {
    const input = toInput({ ...emptyForm(NOW), regions: ['neck'], strength: 3 });
    expect(input).toEqual({
      occurredAt: NOW,
      strength: 3,
      regions: [{ region: 'neck', strength: null }],
      types: [],
      triggers: [],
      durationKind: null,
      ongoing: false,
      mindState: null,
      note: null,
    });
  });

  it('trims the note and turns blank into null', () => {
    const base = { ...emptyForm(NOW), regions: ['neck' as const], strength: 3 };
    expect(toInput({ ...base, note: '  sore  ' }).note).toBe('sore');
    expect(toInput({ ...base, note: '   ' }).note).toBeNull();
  });

  it('refuses to build when not ready', () => {
    expect(() => toInput(emptyForm(NOW))).toThrow();
  });
});

describe('quick-repeat', () => {
  const entry: PainEntry = {
    id: 'e1',
    occurredAt: NOW - 86_400_000,
    day: '2026-12-05',
    strength: 7,
    regions: [
      { region: 'shoulder_right', strength: 7 },
      { region: 'hand_right', strength: 5 },
    ],
    types: ['burning'],
    triggers: ['stress'],
    durationKind: 'few_hours',
    ongoing: true,
    mindState: 2,
    note: 'a private note',
  };

  it('copies what happened, resets the time and leaves the note out', () => {
    expect(fromEntry(entry, NOW)).toEqual({
      occurredAt: NOW,
      regions: ['shoulder_right', 'hand_right'],
      strength: 7,
      types: ['burning'],
      durationKind: 'few_hours',
      ongoing: true,
      triggers: ['stress'],
      mindState: 2,
      note: '',
      regionStrength: { shoulder_right: 7, hand_right: 5 },
    });
  });

  it('does not share arrays with the stored entry', () => {
    const f = fromEntry(entry, NOW);
    f.types.push('numb');
    expect(entry.types).toEqual(['burning']);
  });

  it('describes the entry in one line', () => {
    expect(describeEntry(entry)).toBe('Right shoulder, Right hand, 7 of 10 (Severe)');
  });
});

describe('helpers', () => {
  it('toggleIn adds once and removes', () => {
    expect(toggleIn(['a'], 'b', true)).toEqual(['a', 'b']);
    expect(toggleIn(['a', 'b'], 'b', true)).toEqual(['a', 'b']);
    expect(toggleIn(['a', 'b'], 'a', false)).toEqual(['b']);
  });

  it('formatClock pads', () => {
    expect(formatClock(new Date(2026, 0, 1, 7, 5).getTime())).toBe('07:05');
  });

  it('whenOptions offers now and earlier times, all in the past or now', () => {
    const opts = whenOptions(NOW);
    expect(opts.map((o) => o.key)).toEqual(['now', '30m', '1h', '3h', 'last-night']);
    expect(opts[0]!.at).toBe(NOW);
    expect(opts[1]!.at).toBe(NOW - 30 * 60_000);
    for (const o of opts) expect(o.at).toBeLessThanOrEqual(NOW);
    const night = new Date(opts[4]!.at);
    expect([night.getDate(), night.getHours()]).toEqual([5, 21]);
  });
});

describe('body map layout', () => {
  it.each<BodyView>(['front', 'back'])('%s view', (view) => {
    const spots = spotsFor(view);
    const regions = spots.map((s) => s.region);
    expect(new Set(regions).size).toBe(regions.length);

    // Every region is reachable on at least one side.
    const all = new Set([...spotsFor('front'), ...spotsFor('back')].map((s) => s.region));
    expect([...all].sort()).toEqual([...BODY_REGIONS].sort());

    for (const s of spots) {
      const w = Math.max(s.w ?? MARKER, MARKER);
      expect(s.x - w / 2).toBeGreaterThanOrEqual(0);
      expect(s.x + w / 2).toBeLessThanOrEqual(MAP_WIDTH);
      expect(s.y - MARKER / 2).toBeGreaterThanOrEqual(0);
      expect(s.y + MARKER / 2).toBeLessThanOrEqual(MAP_HEIGHT);
    }

    // Tap targets never overlap, so a tap is never ambiguous.
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) {
        const a = spots[i]!;
        const b = spots[j]!;
        const wa = Math.max(a.w ?? MARKER, MARKER);
        const wb = Math.max(b.w ?? MARKER, MARKER);
        const overlapX = Math.abs(a.x - b.x) < (wa + wb) / 2;
        const overlapY = Math.abs(a.y - b.y) < MARKER;
        expect(overlapX && overlapY).toBe(false);
      }
    }
  });

  it("puts the person's left on the viewer's right from the front, and left from the back", () => {
    const x = (v: BodyView) => spotsFor(v).find((s) => s.region === 'shoulder_left')!.x;
    expect(x('front')).toBeGreaterThan(MAP_WIDTH / 2);
    expect(x('back')).toBeLessThan(MAP_WIDTH / 2);
  });
});

describe('per-place strength and editing', () => {
  const base = {
    ...emptyForm(NOW),
    regions: ['shoulder_right' as const, 'hand_right' as const],
    strength: 7,
  };

  it('saves a place with its own strength and the others as null', () => {
    const input = toInput(withRegionStrength(base, 'hand_right', 4));
    expect(input.regions).toEqual([
      { region: 'shoulder_right', strength: null },
      { region: 'hand_right', strength: 4 },
    ]);
  });

  it('clears a place back to the overall strength', () => {
    const f = withRegionStrength(withRegionStrength(base, 'hand_right', 4), 'hand_right', null);
    expect(f.regionStrength).toEqual({});
  });

  it('does not change the original form', () => {
    withRegionStrength(base, 'hand_right', 4);
    expect(base.regionStrength).toEqual({});
  });

  it('editing keeps time, note and per-place strength', () => {
    const entry: PainEntry = {
      id: 'x',
      occurredAt: NOW - 5000,
      day: '2026-12-06',
      strength: 7,
      regions: [
        { region: 'shoulder_right', strength: null },
        { region: 'hand_right', strength: 4 },
      ],
      types: [],
      triggers: [],
      durationKind: null,
      ongoing: false,
      mindState: null,
      note: 'keep me',
    };
    const f = fromEntryForEdit(entry);
    expect(f.occurredAt).toBe(NOW - 5000);
    expect(f.note).toBe('keep me');
    expect(f.regionStrength).toEqual({ hand_right: 4 });
  });
});
