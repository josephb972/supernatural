import { render, screen } from '@testing-library/react-native';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { PlanScreen } from '@/features/plan';
import { RepositoriesProvider } from '@/lib/repositories';

const NOW = new Date(2026, 11, 6, 9, 0).getTime();

it('rebuilds the plan when the tab is shown again after a check-in', async () => {
  const { repos } = await createTestRepos();
  const tree = (token: number) => (
    <RepositoriesProvider repos={repos} now={() => NOW}>
      <PlanScreen onOpenCheckIn={() => {}} refreshToken={token} />
    </RepositoriesProvider>
  );
  const view = await render(tree(0));
  expect(await screen.findByText(/Open today’s check-in/)).toBeTruthy();

  await repos.checkIns.save({
    day: '2026-12-06',
    energy: 3,
    body: 3,
    mind: 3,
    sleepHours: null,
    notes: null,
  });
  await view.rerender(tree(1));
  expect(await screen.findByText('Energy budget')).toBeTruthy();
  expect(screen.queryByText(/Open today’s check-in/)).toBeNull();
});
