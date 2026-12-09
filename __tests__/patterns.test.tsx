import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { EvidenceScreen, PatternsScreen } from '@/features/insights';
import { addDays } from '@/lib/dates';
import { RepositoriesProvider } from '@/lib/repositories';

const TODAY = '2026-12-06';
const NOW = new Date(2026, 11, 6, 20, 0).getTime();

type Repos = Awaited<ReturnType<typeof createTestRepos>>['repos'];

async function seedWeek(repos: Repos, opts: { shortSleep?: boolean } = {}) {
  const spec: [number, number, number][] = [
    [-6, 4, 7],
    [-5, 4.5, 8],
    [-4, 8, 3],
    [-3, 7, 2],
    [-2, 7.5, 4],
    [-1, 3, 6],
  ];
  for (const [off, sleep, pain] of spec) {
    const day = addDays(TODAY, off);
    await repos.checkIns.save({
      day,
      energy: pain > 5 ? 2 : 4,
      body: 3,
      mind: 3,
      sleepHours: opts.shortSleep === false ? 8 : sleep,
      notes: null,
    });
    await repos.painEntries.create({
      occurredAt: new Date(2026, 11, 6 + off, 14, 0).getTime(),
      strength: pain,
      regions: [{ region: 'neck', strength: null }],
      note: off === -6 ? 'after typing' : null,
    });
  }
}

async function open(seed?: (r: Repos) => Promise<void>) {
  const { repos } = await createTestRepos();
  await seed?.(repos);
  const onOpenEvidence = jest.fn();
  await render(
    <RepositoriesProvider repos={repos} now={() => NOW}>
      <PatternsScreen onOpenEvidence={onOpenEvidence} />
    </RepositoriesProvider>,
  );
  await screen.findByRole('header', { name: 'What your body is telling you' });
  return { repos, onOpenEvidence };
}

describe('PatternsScreen', () => {
  it('shows a kind empty state before there is any data', async () => {
    await open();
    expect(
      await screen.findByText(/Patterns appear after a few days of check-ins. No rush./),
    ).toBeTruthy();
    expect(screen.getByText(/needs about a week of entries/)).toBeTruthy();
    expect(screen.queryByRole('image')).toBeNull();
  });

  it('shows the chart, mood strip and a "Lumen noticed" card with its evidence link', async () => {
    const { onOpenEvidence } = await open(seedWeek);
    expect(await screen.findByText('Short sleep, sore day')).toBeTruthy();
    const chart = screen.getByRole('image');
    expect(chart.props.accessibilityLabel).toMatch(
      /Pain and energy\. Pain: logged on 6 days, highest 8/,
    );
    expect(screen.getByLabelText(/^Mood\. /)).toBeTruthy();
    expect(screen.getByText(/^We noticed pain logged on 6 days, highest 8 of 10/)).toBeTruthy();
    expect(screen.getByText(/^We noticed mood logged on/)).toBeTruthy();
    expect(screen.getByText(/pain was 6 or higher on 3 of 3 days/)).toBeTruthy();
    await fireEvent.press(
      screen.getByRole('button', { name: 'See the entries behind: Short sleep, sore day' }),
    );
    expect(onOpenEvidence).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Short sleep, sore day',
        days: expect.arrayContaining([addDays(TODAY, -6), addDays(TODAY, -1)]),
      }),
    );
  });

  it('shows no insight when sleep was fine, and says so kindly', async () => {
    await open((r) => seedWeek(r, { shortSleep: false }));
    expect(await screen.findByText('Pain is often logged around 13:00')).toBeTruthy();
    expect(screen.queryByText('Short sleep, sore day')).toBeNull();
  });

  it('switches range and reloads', async () => {
    await open(seedWeek);
    await screen.findByRole('image');
    await fireEvent.press(screen.getByRole('radio', { name: '3 months' }));
    await waitFor(() =>
      expect(screen.getByRole('image').props.accessibilityLabel).toMatch(/weeks/),
    );
    await fireEvent.press(screen.getByRole('radio', { name: '30 days' }));
    await waitFor(() =>
      expect(screen.getByRole('image').props.accessibilityLabel).toMatch(/logged on 6 days/),
    );
  });

  it('offers the numbers as text, so the chart is not the only way to read it', async () => {
    await open(seedWeek);
    await fireEvent.press(await screen.findByRole('button', { name: 'Show the numbers' }));
    expect(screen.getByText('11/30: pain 7, energy 2')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Hide the numbers' }));
    expect(screen.queryByText('11/30: pain 7, energy 2')).toBeNull();
  });

  it('uses shapes as well as colour: the chart draws dashes and squares for energy', async () => {
    await open(seedWeek);
    const all = JSON.stringify(screen.toJSON());
    expect(all).toMatch(/strokeDasharray/);
    expect(all).toMatch(/Rect|rect/);
    expect(screen.getByText('Pain, solid line', { hidden: true })).toBeTruthy();
    expect(screen.getByText('Energy, dashed line', { hidden: true })).toBeTruthy();
  });

  it('shows a kind error and can retry', async () => {
    const { repos } = await createTestRepos();
    const spy = jest.spyOn(repos.stats, 'dailyAggregates').mockRejectedValueOnce(new Error('x'));
    await render(
      <RepositoriesProvider repos={repos} now={() => NOW}>
        <PatternsScreen onOpenEvidence={() => {}} />
      </RepositoriesProvider>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load your patterns/);
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/No rush/)).toBeTruthy();
    spy.mockRestore();
  });

  it('is accessible and never makes medical claims', async () => {
    await open(seedWeek);
    await screen.findByText('Short sleep, sore day');
    const headers = screen.getAllByRole('header').map((h) => String(h.props.children));
    expect(headers).toEqual([
      'What your body is telling you',
      'Pain and energy',
      'Mood',
      'Lumen noticed',
      'Short sleep, sore day',
      'Pain is often logged around 13:00',
    ]);
    expect(screen.getByLabelText('Time range')).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByText(/not medical advice/)).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/missed|failed|overdue|streak|causes/i);
  });
});

describe('EvidenceScreen', () => {
  it('lists the check-in and pain entries for the days behind an insight', async () => {
    const { repos } = await createTestRepos();
    await seedWeek(repos);
    const onClose = jest.fn();
    await render(
      <RepositoriesProvider repos={repos} now={() => NOW}>
        <EvidenceScreen
          title="Short sleep, sore day"
          days={[addDays(TODAY, -6), addDays(TODAY, -3), addDays(TODAY, 3)]}
          onClose={onClose}
        />
      </RepositoriesProvider>,
    );
    expect(await screen.findByText('Monday 30 November')).toBeTruthy();
    expect(
      screen.getByText('Check-in: energy 2 of 5, body 3 of 5, mind 3 of 5, sleep 4 hours'),
    ).toBeTruthy();
    expect(screen.getByText(/14:00: Neck, 7 of 10 \(Severe\) — “after typing”/)).toBeTruthy();
    // A day with no entries is left out rather than shown empty.
    expect(screen.queryByText('Wednesday 9 December')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('says so when nothing is found', async () => {
    const { repos } = await createTestRepos();
    await render(
      <RepositoriesProvider repos={repos} now={() => NOW}>
        <EvidenceScreen title="x" days={['2026-12-01']} onClose={() => {}} />
      </RepositoriesProvider>,
    );
    expect(await screen.findByText('No entries found for these days.')).toBeTruthy();
  });
});
