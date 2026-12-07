import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { CheckInScreen } from '@/features/checkin';
import { RepositoriesProvider } from '@/lib/repositories';
import { MIN_TOUCH } from '@/ui';

const NOW = new Date(2026, 11, 6, 9, 0).getTime();
const TODAY = '2026-12-06';

async function setup(prior?: { energy: 1 | 2 | 3 | 4 | 5 }) {
  const { repos } = await createTestRepos();
  if (prior) {
    await repos.checkIns.save({
      day: TODAY,
      energy: prior.energy,
      body: 4,
      mind: 5,
      sleepHours: 6.5,
      notes: 'keep me',
    });
  }
  const onDone = jest.fn();
  await render(
    <RepositoriesProvider repos={repos} now={() => NOW}>
      <CheckInScreen onDone={onDone} />
    </RepositoriesProvider>,
  );
  await screen.findByRole('header', { name: 'How are you today?' });
  return { repos, onDone };
}

describe('CheckInScreen', () => {
  it('shows the concept defaults and the mode they point to', async () => {
    await setup();
    expect(screen.getByLabelText('Energy 2 of 5, Low').props.accessibilityState.checked).toBe(true);
    expect(screen.getByLabelText('Mind 3 of 5, Okay').props.accessibilityState.checked).toBe(true);
    expect(screen.getByText('Gentle day')).toBeTruthy();
    expect(screen.getByText('8 energy points')).toBeTruthy();
    expect(screen.getByText('Sunday 6 December')).toBeTruthy();
  });

  it.each([
    [1, 'Rest day', 4],
    [2, 'Gentle day', 8],
    [3, 'Steady day', 12],
    [4, 'Good day', 14],
    [5, 'Full day', 16],
  ] as const)('energy %i shows %s with %i points', async (n, name, pts) => {
    await setup();
    await fireEvent.press(screen.getByLabelText(new RegExp(`^Energy ${n} of 5`)));
    expect(screen.getByText(name)).toBeTruthy();
    expect(screen.getByText(`${pts} energy points`)).toBeTruthy();
  });

  it('saves answers and goes on when she builds her day', async () => {
    const { repos, onDone } = await setup();
    await fireEvent.press(screen.getByLabelText(/^Energy 4 of 5/));
    await fireEvent.press(screen.getByLabelText(/^Body 5 of 5/));
    await fireEvent.press(screen.getByLabelText(/^Mind 1 of 5/));
    await fireEvent.press(screen.getByRole('button', { name: 'Build my day' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(await repos.checkIns.get(TODAY)).toMatchObject({ energy: 4, body: 5, mind: 1 });
  });

  it('building the day again forgets a mode picked earlier on the plan screen', async () => {
    const { repos, onDone } = await setup({ energy: 3 });
    await repos.settings.set(`plan.override.${TODAY}`, 'rest');
    await repos.settings.set(`plan.pinned.${TODAY}`, '["x"]');
    await fireEvent.press(screen.getByRole('button', { name: 'Update my day' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(await repos.settings.get(`plan.override.${TODAY}`)).toBeNull();
    expect(await repos.settings.get(`plan.pinned.${TODAY}`)).toBeNull();
  });

  it('flare link saves energy 1 and keeps the other answers', async () => {
    const { repos, onDone } = await setup();
    await fireEvent.press(screen.getByLabelText(/^Mind 5 of 5/));
    await fireEvent.press(
      screen.getByRole('button', { name: 'In a flare? Skip questions, just plan rest' }),
    );
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(await repos.checkIns.get(TODAY)).toMatchObject({ energy: 1, body: 2, mind: 5 });
  });

  it('shows an earlier answer and allows editing without losing sleep or notes', async () => {
    const { repos, onDone } = await setup({ energy: 4 });
    expect(screen.getByText(/You checked in earlier/)).toBeTruthy();
    expect(screen.getByLabelText('Energy 4 of 5, Good').props.accessibilityState.checked).toBe(
      true,
    );
    expect(screen.getByText('Good day')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^Energy 2 of 5/));
    await fireEvent.press(screen.getByRole('button', { name: 'Update my day' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(await repos.checkIns.get(TODAY)).toMatchObject({
      energy: 2,
      body: 4,
      mind: 5,
      sleepHours: 6.5,
      notes: 'keep me',
    });
  });

  it('shows a kind message and stays put if saving fails', async () => {
    const { repos, onDone } = await setup();
    jest.spyOn(repos.checkIns, 'save').mockRejectedValueOnce(new Error('disk'));
    await fireEvent.press(screen.getByRole('button', { name: 'Build my day' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/did not save/);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('uses no guilt wording', async () => {
    await setup();
    const text = JSON.stringify(screen.toJSON());
    expect(text).not.toMatch(/missed|failed|overdue|streak|should have/i);
  });

  describe('accessibility', () => {
    it('has one header, labelled radio groups and buttons', async () => {
      await setup();
      expect(screen.getAllByRole('header')).toHaveLength(1);
      for (const g of ['Energy', 'Body', 'Mind']) {
        expect(screen.getByLabelText(g, { exact: true })).toBeTruthy();
      }
      expect(screen.getAllByRole('radio')).toHaveLength(15);
      expect(screen.getAllByRole('button')).toHaveLength(2);
    });

    it('reads in a sensible order: Energy, Body, Mind, summary, build, flare', async () => {
      await setup();
      const order = screen
        .getAllByRole('radio')
        .map((r) => (r.props.accessibilityLabel as string).split(' ')[0]);
      expect(order).toEqual([
        ...Array(5).fill('Energy'),
        ...Array(5).fill('Body'),
        ...Array(5).fill('Mind'),
      ]);
      const buttons = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
      expect(buttons).toEqual(['Build my day', 'In a flare? Skip questions, just plan rest']);
    });

    it('summary card is one labelled element', async () => {
      await setup();
      expect(screen.getByLabelText(/^Today looks like Gentle day, 8 energy points/)).toBeTruthy();
    });

    it('buttons meet the minimum touch size', async () => {
      await setup();
      for (const b of screen.getAllByRole('button')) {
        const flat = Object.assign({}, ...[b.props.style].flat(2).filter(Boolean));
        expect(flat.minHeight ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH);
      }
    });
  });
});
