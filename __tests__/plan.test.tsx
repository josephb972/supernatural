import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { PlanScreen } from '@/features/plan';
import { localStartOfDay } from '@/lib/dates';
import { RepositoriesProvider } from '@/lib/repositories';
import { MIN_TOUCH } from '@/ui';

const DAY = '2026-12-06';
const NOW = new Date(2026, 11, 6, 15, 0).getTime();
const at = (h: number, m = 0) => localStartOfDay(DAY) + (h * 60 + m) * 60_000;

type Repos = Awaited<ReturnType<typeof createTestRepos>>['repos'];

async function setup(opts: { checkIn?: boolean; energy?: 1 | 2 | 3 | 4 | 5 } = {}) {
  const { repos } = await createTestRepos();
  if (opts.checkIn !== false) {
    await repos.checkIns.save({
      day: DAY,
      energy: opts.energy ?? 3,
      body: 3,
      mind: 3,
      sleepHours: null,
      notes: null,
    });
  }
  const ids = {
    med: (
      await repos.planItems.create({
        title: 'Medication and breakfast',
        kind: 'medication',
        day: DAY,
        costPoints: 1,
        startAt: at(9),
        endAt: at(9, 15),
        essential: true,
      })
    ).id,
    physio: (
      await repos.planItems.create({
        title: 'Physio call',
        kind: 'event',
        day: DAY,
        costPoints: 5,
        startAt: at(16),
        endAt: at(17),
      })
    ).id,
    admin: (
      await repos.planItems.create({
        title: 'Admin',
        kind: 'task',
        day: DAY,
        costPoints: 4,
        startAt: at(17, 30),
        endAt: at(18, 30),
      })
    ).id,
    walk: (
      await repos.planItems.create({
        title: 'Short walk',
        kind: 'task',
        day: DAY,
        costPoints: 1,
        status: 'optional',
        startAt: at(19),
        endAt: at(19, 20),
      })
    ).id,
  };
  const onOpenCheckIn = jest.fn();
  const ui = (r: Repos) => (
    <RepositoriesProvider repos={r} now={() => NOW}>
      <PlanScreen onOpenCheckIn={onOpenCheckIn} />
    </RepositoriesProvider>
  );
  await render(ui(repos));
  return { repos, ids, onOpenCheckIn, ui };
}

const mode = (name: string) => screen.getByRole('radio', { name });
const isOn = (name: string) => mode(name).props.accessibilityState.checked === true;

describe('PlanScreen', () => {
  it('asks for a check-in when there is none', async () => {
    const { onOpenCheckIn } = await setup({ checkIn: false });
    expect(await screen.findByRole('header', { name: 'Your plan for today' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Open today’s check-in' }));
    expect(onOpenCheckIn).toHaveBeenCalled();
  });

  it('shows the header, mode, budget, why text and tagged items', async () => {
    await setup({ energy: 3 });
    expect(await screen.findByText('Rebuilt for a steady day.')).toBeTruthy();
    expect(isOn('Steady')).toBe(true);
    expect(screen.getByText('11 of 12 points planned')).toBeTruthy();
    expect(screen.getByText(/You said your energy is okay/)).toBeTruthy();
    expect(
      screen.getByLabelText(/^Step 1, Medication and breakfast, Essential, 1 pt$/),
    ).toBeTruthy();
    expect(screen.getByLabelText(/^Step \d+, Physio call, Kept, 5 pts$/)).toBeTruthy();
    expect(screen.getByLabelText(/Short walk, .*Optional, 1 pt$/)).toBeTruthy();
    expect(screen.queryByText('Moved, not lost')).toBeNull();
  });

  it('switching to Rest re-runs the engine, shows where things went and offers undo', async () => {
    const { repos, ids } = await setup({ energy: 3 });
    await screen.findByText('Rebuilt for a steady day.');
    await fireEvent.press(mode('Rest'));
    expect(await screen.findByText('Rebuilt for a rest day.')).toBeTruthy();
    expect(isOn('Rest')).toBe(true);
    expect(screen.getByText('Moved, not lost')).toBeTruthy();
    expect(screen.getByText('Monday 7 December, 16:00')).toBeTruthy();
    expect(screen.getByLabelText(/Admin, 30 minutes instead of 60, Shortened/)).toBeTruthy();
    expect(screen.getByText(/Nothing is deleted/)).toBeTruthy();
    expect(await repos.planItems.get(ids.physio)).toMatchObject({
      status: 'moved',
      day: '2026-12-07',
    });
    expect(await repos.dayPlans.get(DAY)).toMatchObject({ mode: 'rest', budget: 4 });

    await fireEvent.press(screen.getByRole('button', { name: 'Undo move of Physio call' }));
    expect(await screen.findByText(/Physio call is back on today/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Undo move of Physio call' })).toBeNull();
    expect(await repos.planItems.get(ids.physio)).toMatchObject({
      status: 'kept',
      day: DAY,
      startAt: at(16),
    });
    // It stays after a reload, because she chose it.
    await waitFor(async () => expect((await repos.planItems.get(ids.physio))!.day).toBe(DAY));
  });

  it('keeps her chosen mode when the screen is opened again', async () => {
    const { repos, ui } = await setup({ energy: 3 });
    await screen.findByText('Rebuilt for a steady day.');
    await fireEvent.press(mode('Gentle'));
    await screen.findByText('Rebuilt for a gentle day.');
    await render(ui(repos));
    await waitFor(() =>
      expect(
        screen.getAllByRole('radio', { name: 'Gentle', checked: true }).length,
      ).toBeGreaterThan(0),
    );
  });

  it('"Lighten the rest of today" lowers one mode and leaves earlier items alone', async () => {
    const { repos, ids } = await setup({ energy: 3 });
    await screen.findByText('Rebuilt for a steady day.');
    await fireEvent.press(
      screen.getByRole('button', { name: 'Feeling worse? Lighten the rest of today' }),
    );
    expect(await screen.findByText('Rebuilt for a gentle day.')).toBeTruthy();
    expect(screen.getByLabelText(/^Step 1, Medication and breakfast, Essential/)).toBeTruthy();
    expect(await repos.planItems.get(ids.med)).toMatchObject({ day: DAY, status: 'kept' });
    expect(screen.getByText(/of 8 points planned/)).toBeTruthy();
  });

  it('says kindly when it is already the lightest plan', async () => {
    await setup({ energy: 1 });
    await screen.findByText('Rebuilt for a rest day.');
    await fireEvent.press(
      screen.getByRole('button', { name: 'Feeling worse? Lighten the rest of today' }),
    );
    expect(await screen.findByText(/already the lightest plan/)).toBeTruthy();
    expect(isOn('Rest')).toBe(true);
  });

  it('shows a Full day with its reserve and a bonus from the backlog', async () => {
    const { repos } = await setup({ energy: 5 });
    await repos.planItems.create({ title: 'Coffee with a friend', kind: 'task', costPoints: 2 });
    await screen.findByText('Rebuilt for a full day.');
    expect(screen.getByText('3 points kept in reserve for tomorrow')).toBeTruthy();
    await fireEvent.press(mode('Good'));
    expect(await screen.findByLabelText(/Coffee with a friend, .*Bonus/)).toBeTruthy();
  });

  it('shows a kind message and a retry when the plan cannot be built', async () => {
    const { repos } = await createTestRepos();
    jest.spyOn(repos.checkIns, 'get').mockRejectedValue(new Error('x'));
    await render(
      <RepositoriesProvider repos={repos} now={() => NOW}>
        <PlanScreen onOpenCheckIn={() => {}} />
      </RepositoriesProvider>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not build the plan/);
    jest.spyOn(repos.checkIns, 'get').mockResolvedValue(null);
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Open today’s check-in' })).toBeTruthy();
  });

  it('uses no guilt wording', async () => {
    await setup({ energy: 1 });
    await screen.findByText('Rebuilt for a rest day.');
    expect(JSON.stringify(screen.toJSON())).not.toMatch(
      /missed|failed|overdue|streak|should have|behind/i,
    );
  });

  describe('accessibility', () => {
    it('has headings in order and labelled controls', async () => {
      await setup({ energy: 3 });
      await screen.findByText('Rebuilt for a steady day.');
      await fireEvent.press(mode('Rest'));
      await screen.findByText('Moved, not lost');
      const headers = screen.getAllByRole('header').map((h) => String(h.props.children));
      expect(headers).toEqual([
        'Your plan for today',
        'Energy by kind of effort',
        'Why this plan',
        'Today',
        'Moved, not lost',
      ]);
      expect(screen.getByLabelText('Day mode')).toBeTruthy();
      expect(screen.getAllByRole('radio')).toHaveLength(5);
      const bar = screen.getByRole('progressbar', { name: 'Energy budget' });
      expect(bar.props.accessibilityValue.text).toMatch(/of 4 points planned/);
    });

    it('never relies on colour: every item carries a tag word and a cost', async () => {
      await setup({ energy: 3 });
      await screen.findByText('Rebuilt for a steady day.');
      for (const w of ['Essential', 'Kept', 'Optional'])
        expect(screen.getAllByText(w).length).toBeGreaterThan(0);
      const rows = screen.getAllByLabelText(/, \d+ pts?/);
      expect(rows.length).toBeGreaterThanOrEqual(4);
    });

    it('buttons and mode options meet the 48dp touch minimum', async () => {
      await setup({ energy: 3 });
      await screen.findByText('Rebuilt for a steady day.');
      const flat = (el: { props: { style?: unknown } }) => {
        const st =
          typeof el.props.style === 'function'
            ? (el.props.style as (s: { pressed: boolean }) => unknown)({ pressed: false })
            : el.props.style;
        return Object.assign({}, ...[st].flat(3).filter(Boolean)) as { minHeight?: number };
      };
      for (const b of screen.getAllByRole('button'))
        expect(flat(b).minHeight ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH);
      for (const r of screen.getAllByRole('radio'))
        expect(flat(r).minHeight ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH);
    });

    it('reads: mode switch, budget, why, items, then the lighten button last', async () => {
      await setup({ energy: 3 });
      await screen.findByText('Rebuilt for a steady day.');
      const buttons = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
      expect(buttons[buttons.length - 1]).toBe('Feeling worse? Lighten the rest of today');
      expect(
        within(screen.getByLabelText('Day mode'))
          .getAllByRole('radio')
          .map((r) => r.props.accessibilityLabel),
      ).toEqual(['Rest', 'Gentle', 'Steady', 'Good', 'Full']);
    });
  });
});
