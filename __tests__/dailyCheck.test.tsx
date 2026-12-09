import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { DailyPainCheck } from '@/features/pain/DailyPainCheck';
import { RepositoriesProvider } from '@/lib/repositories';
import { auditScreen } from '@/ui/auditTree';

const NOW = new Date(2026, 11, 6, 9, 0).getTime();

async function setup() {
  const { repos } = await createTestRepos();
  await repos.painEntries.create({
    occurredAt: new Date(2026, 11, 4, 9).getTime(),
    strength: 6,
    regions: [{ region: 'neck', strength: null }],
  });
  await render(
    <RepositoriesProvider repos={repos} now={() => NOW}>
      <DailyPainCheck />
    </RepositoriesProvider>,
  );
  await screen.findByText('Neck, day 3');
  return repos;
}

describe('DailyPainCheck', () => {
  it('asks about an open pain, kindly and with named buttons of at least 48dp', async () => {
    await setup();
    expect(screen.getByText('Is this still there?')).toBeTruthy();
    expect(screen.getByText(/Skipping is fine/)).toBeTruthy();
    expect(auditScreen()).toEqual([]);
  });

  it('"Still there" saves today\'s strength on the same episode', async () => {
    const repos = await setup();
    await fireEvent.press(screen.getByRole('button', { name: 'Increase pain strength' }));
    await fireEvent.press(screen.getByRole('button', { name: /Neck is still there/ }));
    await waitFor(async () =>
      expect(await repos.painEntries.listByDay('2026-12-06')).toHaveLength(1),
    );
    const [today] = await repos.painEntries.listByDay('2026-12-06');
    expect(today!.strength).toBe(5);
    expect(await repos.painEpisodes.listOpen()).toHaveLength(1);
    expect(await screen.findByText(/Neck is still there today/)).toBeTruthy();
  });

  it('"It has gone" ends it and says how many days it lasted', async () => {
    const repos = await setup();
    await fireEvent.press(screen.getByRole('button', { name: /Neck has gone/ }));
    expect(await screen.findByText(/lasted 3 days/)).toBeTruthy();
    expect(await repos.painEpisodes.listOpen()).toEqual([]);
  });

  it('"Not now" records nothing and hides the question for today', async () => {
    const repos = await setup();
    await fireEvent.press(screen.getByRole('button', { name: /Not now for Neck/ }));
    await waitFor(() => expect(screen.queryByText('Neck, day 3')).toBeNull());
    expect(await repos.painEntries.listByDay('2026-12-06')).toEqual([]);
    expect(await repos.painEpisodes.listOpen()).toHaveLength(1);
  });
});
