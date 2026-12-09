import type { DailyAggregate, PainEntry } from '@/db/models';
import { addDays } from '@/lib/dates';

import { buildSummary, LIMITS, type SummaryData } from './summary';
import { esc, summaryToHtml } from './summaryHtml';

const TODAY = '2026-12-06';

const entry = (n: number, o: Partial<PainEntry> = {}): PainEntry => ({
  id: `p${n}`,
  occurredAt: new Date(2026, 10, 7 + n, 14, 0).getTime(),
  day: addDays('2026-11-07', n),
  strength: 5,
  regions: [{ region: 'neck', strength: null }],
  types: [],
  triggers: [],
  durationKind: null,
  ongoing: false,
  mindState: null,
  note: null,
  ...o,
});

function data(o: Partial<SummaryData> = {}): SummaryData {
  return {
    today: TODAY,
    profile: { fullName: 'Sample Person', dateOfBirth: '1990-04-02', countryCode: 'GB' },
    conditions: [
      { id: 'c1', name: 'Sample condition A', kind: 'physical', sinceYear: 2015, note: null },
      {
        id: 'c2',
        name: 'Sample condition B',
        kind: 'mental',
        sinceYear: null,
        note: 'Worse on heavy days',
      },
    ],
    medications: [
      {
        id: 'm1',
        name: 'Sample medicine',
        dose: '10 mg',
        scheduleNote: 'Morning',
        prescriber: 'Dr Example',
        active: true,
      },
      {
        id: 'm2',
        name: 'Old medicine',
        dose: null,
        scheduleNote: null,
        prescriber: null,
        active: false,
      },
    ],
    allergies: [{ id: 'a1', substance: 'Sample allergen', reaction: 'Rash' }],
    clinicians: [
      {
        id: 'k1',
        name: 'Dr Example',
        speciality: 'Rheumatology',
        practice: 'Example Clinic',
        phone: '020 0000 0000',
        nextVisitDay: null,
      },
    ],
    emergencyContacts: [
      { id: 'e1', name: 'Sam', relationship: 'friend', phone: '07700 900123', sortOrder: 0 },
    ],
    pain: [
      entry(0, {
        strength: 7,
        regions: [
          { region: 'shoulder_right', strength: null },
          { region: 'neck', strength: null },
        ],
        triggers: ['stress'],
      }),
      entry(1, {
        strength: 4,
        regions: [{ region: 'neck', strength: null }],
        triggers: ['stress', 'poor_sleep'],
      }),
      entry(2, {
        strength: 8,
        regions: [{ region: 'lower_back', strength: null }],
        triggers: ['not_sure'],
      }),
    ],
    aggregates: [],
    plans: [],
    questions: ['Could physio help?', '  '],
    ...o,
  };
}

describe('buildSummary', () => {
  const s = buildSummary(data());

  it('keeps identity, active medication only, and her own questions', () => {
    expect(s.name).toBe('Sample Person');
    expect(s.medications.shown.map((m) => m.name)).toEqual(['Sample medicine']);
    expect(s.questions.shown).toEqual(['Could physio help?']);
    expect(s.emergency?.name).toBe('Sam');
  });

  it('counts pain by region, most often first', () => {
    expect(s.pain).toMatchObject({ entries: 3, days: 3, highest: 8 });
    expect(s.pain.regions.map((r) => [r.region, r.count])).toEqual([
      ['neck', 2],
      ['lower_back', 1],
      ['shoulder_right', 1],
    ]);
    expect(s.pain.regions[0]).toMatchObject({ label: 'Neck', max: 7 });
  });

  it('folds finer regions into the broad outline once per entry', () => {
    const fine = buildSummary(
      data({
        pain: [
          entry(1, {
            regions: [
              { region: 'forearm_left', strength: 8 },
              { region: 'elbow_left', strength: null },
            ],
          }),
          entry(2, { regions: [{ region: 'upper_arm_left', strength: null }], strength: 3 }),
        ],
      }),
    );
    expect(fine.pain.regions.map((r) => [r.region, r.count]).sort()).toEqual([
      ['elbow_left', 1],
      ['forearm_left', 1],
      ['upper_arm_left', 1],
    ]);
    expect(fine.pain.outline).toEqual([
      { region: 'arm_left', label: 'Left arm', count: 2, max: 8 },
    ]);
  });

  it('gives up to 3 patterns: facts about her entries, no causes', () => {
    expect(s.patterns).toEqual([
      'Pain was logged on 3 of the last 30 days; the highest was 8 out of 10.',
      'Most often affected: Neck (2), Lower back (1), Right shoulder (1).',
      'Triggers she noted most: stress (2), poor sleep (1).',
    ]);
    expect(s.patterns.join(' ')).not.toMatch(/because|causes|diagnos/i);
  });

  it('puts Lumen noticed insights first when there are enough data points', () => {
    const aggregates: DailyAggregate[] = [
      [4, 7],
      [4, 8],
      [3, 6],
      [8, 2],
      [7, 4],
    ].map(([sl, p], i) => ({
      day: addDays('2026-11-20', i),
      painCount: 1,
      painMax: p!,
      painAvg: p!,
      energy: 3,
      body: 3,
      mind: 3,
      sleepHours: sl!,
    }));
    const withInsight = buildSummary(data({ aggregates }));
    expect(withInsight.patterns[0]).toContain('Short sleep, sore day');
    expect(withInsight.patterns).toHaveLength(3);
  });

  it('says nothing about pain when there is none', () => {
    const empty = buildSummary(data({ pain: [] }));
    expect(empty.patterns).toEqual([]);
    expect(empty.pain).toMatchObject({ entries: 0, highest: null });
  });

  it('caps long lists and counts what did not fit', () => {
    const many = buildSummary(
      data({
        conditions: Array.from({ length: 12 }, (_, i) => ({
          id: `c${i}`,
          name: `C${i}`,
          kind: 'physical' as const,
          sinceYear: null,
          note: null,
        })),
        questions: Array.from({ length: 9 }, (_, i) => `Q${i}`),
      }),
    );
    expect(many.conditions.shown).toHaveLength(LIMITS.conditions);
    expect(many.conditions.more).toBe(6);
    expect(many.questions.more).toBe(4);
  });

  it('builds a 30 day series', () => {
    expect(s.series).toHaveLength(30);
  });
});

describe('summaryToHtml', () => {
  const html = summaryToHtml(buildSummary(data()));

  it('is one A4 page with the sections the prompt lists', () => {
    expect(html).toContain('@page { size: A4;');
    for (const h of [
      'Conditions',
      'Medication',
      'Allergies',
      'Care team',
      'Pain, last 30 days',
      'Pain and energy',
      'Top patterns noticed',
      'Questions to ask',
    ]) {
      expect(html).toContain(`<h2>${h}</h2>`);
    }
  });

  it('includes identity, records and her questions', () => {
    for (const text of [
      'Health summary: Sample Person',
      '2 April 1990',
      'Sample condition A',
      'Worse on heavy days',
      'Sample medicine',
      '10 mg',
      'prescribed by Dr Example',
      'Sample allergen',
      'Rash',
      'Dr Example',
      'Rheumatology',
      'Sam (friend), 07700 900123',
      'Could physio help?',
      'Sunday 6 December',
    ]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain('Old medicine');
    expect(html).toMatch(/Mental<\/span>/);
    expect(html).toMatch(/Physical<\/span>/);
  });

  it('draws the pain map with counts as numbers, and a chart with a dashed energy line and square markers', () => {
    const aggregates: DailyAggregate[] = [0, 1, 2].map((i) => ({
      day: addDays('2026-12-01', i),
      painCount: 1,
      painMax: 5 + i,
      painAvg: 5,
      energy: 2 + i,
      body: 3,
      mind: 3,
      sleepHours: null,
    }));
    const html = summaryToHtml(buildSummary(data({ aggregates })));
    expect(html).toContain('aria-label="Front"');
    expect(html).toContain('aria-label="Back"');
    expect(html).toMatch(/font-weight="700" fill="#FFFFFF" text-anchor="middle">2<\/text>/); // neck ×2
    expect(html).toContain('stroke-dasharray="6 4"');
    expect(html).toMatch(/<rect x="[\d.]+" y="[\d.]+" width="6" height="6"/);
    expect(html).toContain('Solid line with circles: pain');
  });

  it('shows only back-only regions on the back figure', () => {
    const back = html.split('aria-label="Back"')[1]!.split('</figure>')[0]!;
    expect(back).toMatch(/>1<\/text>/); // lower back
    const front = html.split('aria-label="Front"')[1]!.split('</figure>')[0]!;
    expect(front).toMatch(/>2<\/text>/);
  });

  it('escapes everything she typed', () => {
    const evil = '<script>alert(1)</script> & "quotes"';
    const h = summaryToHtml(
      buildSummary(
        data({
          profile: { fullName: evil, dateOfBirth: null, countryCode: null },
          questions: [evil],
          conditions: [{ id: 'x', name: evil, kind: 'physical', sinceYear: null, note: evil }],
        }),
      ),
    );
    expect(h).not.toContain('<script>');
    expect(h).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;quotes&quot;');
    expect(esc(null)).toBe('');
    expect(esc(42)).toBe('42');
  });

  it('is kind when there is little data, with writing lines for questions', () => {
    const h = summaryToHtml(
      buildSummary(
        data({
          conditions: [],
          medications: [],
          allergies: [],
          clinicians: [],
          emergencyContacts: [],
          pain: [],
          questions: [],
          profile: { fullName: '', dateOfBirth: null, countryCode: null },
        }),
      ),
    );
    expect(h).toContain('<h1>Health summary</h1>');
    expect(h).toContain('None added yet.');
    expect(h).toContain('No pain entries in the last 30 days.');
    expect(h).toContain('Not enough entries yet to point out a pattern.');
    expect(h).toContain('<div class="lines">');
    expect(h).toContain('Not added');
  });

  it('says it is not medical advice and notes anything that did not fit', () => {
    expect(html).toContain('not a medical record, a diagnosis or medical advice');
    const many = summaryToHtml(
      buildSummary(
        data({
          allergies: Array.from({ length: 9 }, (_, i) => ({
            id: `a${i}`,
            substance: `A${i}`,
            reaction: null,
          })),
        }),
      ),
    );
    expect(many).toContain('and 3 more in the app');
  });

  it('is deterministic and uses no external resources', () => {
    expect(summaryToHtml(buildSummary(data()))).toBe(html);
    expect(html).not.toMatch(/https?:\/\/|<script|<link|<img/);
  });
});
