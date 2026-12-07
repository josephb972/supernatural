import { createTestRepos } from '@/db/testing/nodeSqlite';
import { localDay } from '@/lib/dates';

import { setFlareActive } from '../flare/store';
import {
  DEFAULT_CONFIG,
  planReminders,
  reminderText,
  quietActive,
  quietFor,
  type PlanInput,
  type ReminderConfig,
} from './model';
import { handleResponse, syncReminders } from './service';
import { loadConfig, loadQuiet, saveConfig, saveQuiet } from './store';
import { fakeNotifications } from './testing';

const NOW = new Date(2026, 12 - 1, 6, 7, 0).getTime();
const TODAY = '2026-12-06';
const cfg = (o: Partial<ReminderConfig> = {}): ReminderConfig => ({ ...DEFAULT_CONFIG, ...o });
const input = (o: Partial<PlanInput> = {}): PlanInput => ({
  config: cfg(),
  activeMedicationIds: new Set(['m1']),
  quiet: { kind: 'off' },
  flare: false,
  now: NOW,
  today: TODAY,
  ...o,
});

describe('planReminders', () => {
  it('plans nothing when nothing is set up', () => {
    expect(planReminders(input())).toEqual({ planned: [], dropped: [], paused: false });
  });

  it('schedules medication at exact times for 7 days, skipping times already past today', () => {
    const p = planReminders(
      input({
        now: new Date(2026, 11, 6, 9, 0).getTime(),
        config: cfg({ medication: { m1: ['08:00', '20:00'] } }),
      }),
    );
    expect(p.planned).toHaveLength(13); // 14 minus this morning
    expect(p.planned[0]).toMatchObject({
      day: TODAY,
      time: '20:00',
      kind: 'medication',
      medicationId: 'm1',
    });
    expect(new Date(p.planned[0]!.at).getHours()).toBe(20);
    expect(p.planned.at(-1)!.day).toBe('2026-12-12');
  });

  it('ignores medication she is no longer taking', () => {
    expect(
      planReminders(input({ config: cfg({ medication: { gone: ['08:00'] } }) })).planned,
    ).toEqual([]);
  });

  it('adds the morning and evening nudges only when switched on', () => {
    const p = planReminders(
      input({
        config: cfg({ morning: { on: true, time: '09:00' }, evening: { on: true, time: '20:30' } }),
      }),
    );
    expect(p.planned.filter((x) => x.kind === 'morning')).toHaveLength(7);
    expect(p.planned.filter((x) => x.kind === 'evening')).toHaveLength(7);
    expect(
      planReminders(input({ config: cfg({ morning: { on: true, time: '09:00' } }) })).planned.every(
        (x) => x.kind === 'morning',
      ),
    ).toBe(true);
  });

  describe('never more than the daily limit (default 4)', () => {
    const many = cfg({
      medication: { m1: ['08:00', '12:00', '16:00', '20:00'] },
      morning: { on: true, time: '07:30' },
      evening: { on: true, time: '21:00' },
    });
    it('keeps 4 a day, medication first', () => {
      const p = planReminders(input({ config: many, now: NOW - 3_600_000 }));
      const perDay = new Map<string, number>();
      for (const r of p.planned) perDay.set(r.day, (perDay.get(r.day) ?? 0) + 1);
      expect([...perDay.values()].every((n) => n <= 4)).toBe(true);
      expect(p.planned.filter((r) => r.kind === 'medication')).toHaveLength(28);
      expect(p.planned.some((r) => r.kind !== 'medication')).toBe(false);
      expect(p.dropped).toHaveLength(14);
    });
    it('drops the evening nudge before the morning one, and the limit can be raised', () => {
      const three = cfg({
        medication: { m1: ['08:00', '12:00', '16:00'] },
        morning: { on: true, time: '07:30' },
        evening: { on: true, time: '21:00' },
      });
      const p = planReminders(input({ config: three, now: NOW - 3_600_000 }));
      expect(p.dropped.every((d) => d.kind === 'evening')).toBe(true);
      const raised = planReminders(
        input({ config: { ...three, maxPerDay: 5 }, now: NOW - 3_600_000 }),
      );
      expect(raised.dropped).toEqual([]);
    });
  });

  describe('Quiet mode', () => {
    const setup = cfg({ medication: { m1: ['08:00'] }, morning: { on: true, time: '09:00' } });
    it('pauses everything for 1 day, 3 days, or until turned back on', () => {
      expect(planReminders(input({ config: setup, quiet: quietFor(1, NOW) })).paused).toBe(true);
      expect(planReminders(input({ config: setup, quiet: quietFor(3, NOW) })).planned).toEqual([]);
      expect(
        planReminders(input({ config: setup, quiet: { kind: 'indefinite' } })).planned,
      ).toEqual([]);
    });
    it('1 day and 3 days end on time', () => {
      expect(quietActive(quietFor(1, NOW), NOW + 23 * 3_600_000)).toBe(true);
      expect(quietActive(quietFor(1, NOW), NOW + 25 * 3_600_000)).toBe(false);
      expect(quietActive(quietFor(3, NOW), NOW + 71 * 3_600_000)).toBe(true);
      expect(quietActive(quietFor(3, NOW), NOW + 73 * 3_600_000)).toBe(false);
      expect(quietActive({ kind: 'indefinite' }, NOW + 1e12)).toBe(true);
      expect(quietActive({ kind: 'off' }, NOW)).toBe(false);
    });
    it('plans normally again once an expired pause has passed', () => {
      const past = { kind: 'until', until: NOW - 1 } as const;
      expect(planReminders(input({ config: setup, quiet: past })).planned.length).toBeGreaterThan(
        0,
      );
    });
  });

  it('Flare mode keeps medication but pauses the nudges', () => {
    const p = planReminders(
      input({
        flare: true,
        config: cfg({
          medication: { m1: ['08:00'] },
          morning: { on: true, time: '09:00' },
          evening: { on: true, time: '20:00' },
        }),
        now: NOW - 3_600_000,
      }),
    );
    expect(p.planned.every((r) => r.kind === 'medication')).toBe(true);
    expect(p.planned.length).toBe(7);
  });

  it('gives stable ids so re-planning replaces instead of duplicating, and ignores bad times', () => {
    const c = cfg({ medication: { m1: ['08:00', '8am', '25:00'] } });
    const a = planReminders(input({ config: c }));
    expect(a.planned.map((p) => p.id)).toEqual(
      planReminders(input({ config: c })).planned.map((p) => p.id),
    );
    expect(a.planned.every((p) => p.time === '08:00')).toBe(true);
  });

  it('puts no names or health details in the notification text', () => {
    expect(JSON.stringify(reminderText)).not.toMatch(
      /missed|failed|overdue|streak|you forgot|late|mg\b/i,
    );
  });
});

describe('store', () => {
  it('round-trips config and quiet, and survives damaged data', async () => {
    const { repos } = await createTestRepos();
    expect(await loadConfig(repos)).toEqual(DEFAULT_CONFIG);
    const c = cfg({
      medication: { m1: ['20:00', '08:00', '08:00'] },
      maxPerDay: 6,
      morning: { on: true, time: '07:15' },
    });
    await saveConfig(repos, c);
    expect(await loadConfig(repos)).toMatchObject({
      medication: { m1: ['08:00', '20:00'] },
      maxPerDay: 6,
      morning: { on: true, time: '07:15' },
    });
    await repos.settings.set(
      'reminders.config',
      JSON.stringify({
        medication: { a: ['bad'], b: 'x' },
        maxPerDay: 99,
        morning: { on: 'yes', time: 'nope' },
      }),
    );
    expect(await loadConfig(repos)).toEqual(DEFAULT_CONFIG);
    await repos.settings.set('reminders.config', '{bad');
    expect(await loadConfig(repos)).toEqual(DEFAULT_CONFIG);
    await repos.settings.set('reminders.config', 'null');
    expect(await loadConfig(repos)).toEqual(DEFAULT_CONFIG);

    expect(await loadQuiet(repos)).toEqual({ kind: 'off' });
    await saveQuiet(repos, { kind: 'indefinite' });
    expect(await loadQuiet(repos)).toEqual({ kind: 'indefinite' });
    await saveQuiet(repos, { kind: 'until', until: 123 });
    expect(await loadQuiet(repos)).toEqual({ kind: 'until', until: 123 });
    await saveQuiet(repos, { kind: 'off' });
    expect(await loadQuiet(repos)).toEqual({ kind: 'off' });
    await repos.settings.set('reminders.quiet', 'banana');
    expect(await loadQuiet(repos)).toEqual({ kind: 'off' });
  });
});

describe('syncReminders and responses', () => {
  async function setup() {
    const { repos, clock } = await createTestRepos();
    clock.set(NOW);
    const med = await repos.medications.add({
      name: 'Sample medicine',
      dose: null,
      scheduleNote: null,
      prescriber: null,
      active: true,
    });
    await saveConfig(
      repos,
      cfg({ medication: { [med.id]: ['08:00', '20:00'] }, morning: { on: true, time: '09:00' } }),
    );
    const port = fakeNotifications();
    return { repos, clock, med, port };
  }

  it('does nothing until notifications are allowed', async () => {
    const { repos, port } = await setup();
    port.access_ = 'undetermined';
    expect(await syncReminders(repos, port, NOW)).toBeNull();
    expect(port.calls).toEqual([]);
  });

  it('replaces the whole schedule each time, with kind text and no medication name', async () => {
    const { repos, port } = await setup();
    await syncReminders(repos, port, NOW);
    const first = port.scheduled.length;
    expect(first).toBeGreaterThan(14);
    await syncReminders(repos, port, NOW);
    expect(port.scheduled).toHaveLength(first);
    expect(port.calls).toEqual(['replaceAll', 'replaceAll']);
    expect(JSON.stringify(port.scheduled)).not.toContain('Sample medicine');
    expect(port.scheduled.find((s) => s.reminder.kind === 'medication')).toMatchObject({
      title: 'A gentle reminder',
    });
  });

  it('Quiet mode and Flare mode change what is scheduled', async () => {
    const { repos, port } = await setup();
    await saveQuiet(repos, { kind: 'indefinite' });
    await syncReminders(repos, port, NOW);
    expect(port.scheduled).toEqual([]);
    await saveQuiet(repos, { kind: 'off' });
    await setFlareActive(repos, true);
    await syncReminders(repos, port, NOW);
    expect(port.scheduled.every((s) => s.reminder.kind === 'medication')).toBe(true);
  });

  it('stops reminding for medication she marked as no longer taking', async () => {
    const { repos, port, med } = await setup();
    await repos.medications.update({ ...med, active: false });
    await syncReminders(repos, port, NOW);
    expect(port.scheduled.every((s) => s.reminder.kind !== 'medication')).toBe(true);
  });

  const resp = (action: 'taken' | 'skipped' | 'snooze' | 'open', medId: string, snoozes = 0) => ({
    action,
    item: { id: 'x', kind: 'medication' as const, medicationId: medId, time: '08:00', snoozes },
  });

  it('records "taken" and "skip" without judging', async () => {
    const { repos, port, med } = await setup();
    await handleResponse(repos, port, resp('taken', med.id), NOW);
    await handleResponse(repos, port, resp('skipped', med.id), NOW);
    expect(
      (await repos.medicationLog.listByDay(localDay(NOW))).map((e) => [e.status, e.scheduledTime]),
    ).toEqual([
      ['taken', '08:00'],
      ['skipped', '08:00'],
    ]);
  });

  it('snoozes for 10 minutes, at most twice', async () => {
    const { repos, port, med } = await setup();
    await handleResponse(repos, port, resp('snooze', med.id), NOW);
    expect(port.scheduled.at(-1)).toMatchObject({ at: NOW + 600_000, snoozes: 1 });
    await handleResponse(repos, port, resp('snooze', med.id, 1), NOW);
    expect(port.scheduled.at(-1)).toMatchObject({ snoozes: 2 });
    const n = port.scheduled.length;
    await handleResponse(repos, port, resp('snooze', med.id, 2), NOW);
    expect(port.scheduled).toHaveLength(n);
  });

  it('tapping the notification itself records nothing, and other kinds are ignored', async () => {
    const { repos, port, med } = await setup();
    await handleResponse(repos, port, resp('open', med.id), NOW);
    await handleResponse(
      repos,
      port,
      { action: 'taken', item: { id: 'y', kind: 'morning', time: '09:00', snoozes: 0 } },
      NOW,
    );
    expect(await repos.medicationLog.listByDay(localDay(NOW))).toEqual([]);
  });
});
