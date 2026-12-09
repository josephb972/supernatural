import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { CheckInScreen } from '@/features/checkin';
import { RepositoriesProvider } from '@/lib/repositories';
import { MIN_TOUCH } from '@/ui';

const NOW = new Date(2026, 11, 6, 9, 0).getTime();
const TODAY = '2026-12-06';

async function setup(prior?: { energy: 1 | 2 | 3 | 4 | 5 }, withClose = false) {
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
  const onClose = jest.fn();
  await render(
    <RepositoriesProvider repos={repos} now={() => NOW}>
      <CheckInScreen onDone={onDone} onClose={withClose ? onClose : undefined} />
    </RepositoriesProvider>,
  );
  await screen.findByRole('header', { name: 'How are you today?' });
  return { repos, onDone, onClose };
}

const next = () => fireEvent.press(screen.getByRole('button', { name: 'Next' }));

describe('CheckInScreen (one question at a time)', () => {
  it('starts on Energy with the concept default and shows progress as text and dots', async () => {
    await setup();
    expect(screen.getByRole('header', { name: 'Energy' })).toBeTruthy();
    expect(screen.getByText('1 of 3')).toBeTruthy();
    expect(screen.getByLabelText('Question 1 of 3: Energy')).toBeTruthy();
    expect(screen.getByLabelText('Energy 2 of 5, Low').props.accessibilityState.checked).toBe(true);
    expect(screen.getByText('Sunday 6 December')).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(5);
  });

  it('moves Energy, Body, Mind with Next and Back, keeping each answer', async () => {
    await setup();
    await fireEvent.press(screen.getByLabelText(/^Energy 4 of 5/));
    await next();
    expect(screen.getByRole('header', { name: 'Body' })).toBeTruthy();
    expect(screen.getByText('2 of 3')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^Body 5 of 5/));
    await next();
    expect(screen.getByRole('header', { name: 'Mind' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByLabelText('Body 5 of 5, Great').props.accessibilityState.checked).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByLabelText('Energy 4 of 5, Good').props.accessibilityState.checked).toBe(
      true,
    );
  });

  it.each([
    [1, 'Rest day', 4],
    [2, 'Gentle day', 8],
    [3, 'Steady day', 12],
    [4, 'Good day', 14],
    [5, 'Full day', 16],
  ] as const)('energy %i shows %s with %i points on the last step', async (n, name, pts) => {
    await setup();
    await fireEvent.press(screen.getByLabelText(new RegExp(`^Energy ${n} of 5`)));
    await next();
    await next();
    expect(screen.getByText(name)).toBeTruthy();
    expect(screen.getByText(`${pts} energy points`)).toBeTruthy();
  });

  it('saves answers and goes on when she builds her day', async () => {
    const { repos, onDone } = await setup();
    await fireEvent.press(screen.getByLabelText(/^Energy 4 of 5/));
    await next();
    await fireEvent.press(screen.getByLabelText(/^Body 5 of 5/));
    await next();
    await fireEvent.press(screen.getByLabelText(/^Mind 1 of 5/));
    await fireEvent.press(screen.getByRole('button', { name: 'Build my day' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(await repos.checkIns.get(TODAY)).toMatchObject({ energy: 4, body: 5, mind: 1 });
  });

  it('Skip keeps the shown answer and moves on; on the last step it builds the day', async () => {
    const { repos, onDone } = await setup();
    await fireEvent.press(screen.getByRole('button', { name: 'Skip this question' }));
    expect(screen.getByRole('header', { name: 'Body' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Skip this question' }));
    expect(screen.getByRole('header', { name: 'Mind' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Skip and build my day' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(await repos.checkIns.get(TODAY)).toMatchObject({ energy: 2, body: 2, mind: 3 });
  });

  it('building the day again forgets a mode picked earlier on the plan screen', async () => {
    const { repos, onDone } = await setup({ energy: 3 });
    await repos.settings.set(`plan.override.${TODAY}`, 'rest');
    await repos.settings.set(`plan.pinned.${TODAY}`, '["x"]');
    await next();
    await next();
    await fireEvent.press(screen.getByRole('button', { name: 'Update my day' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(await repos.settings.get(`plan.override.${TODAY}`)).toBeNull();
    expect(await repos.settings.get(`plan.pinned.${TODAY}`)).toBeNull();
  });

  it('flare link (first question only) saves energy 1 and keeps the other answers', async () => {
    const { repos, onDone } = await setup();
    await next();
    expect(screen.queryByRole('button', { name: /In a flare/ })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    await fireEvent.press(
      screen.getByRole('button', { name: 'In a flare? Skip questions, just plan rest' }),
    );
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(await repos.checkIns.get(TODAY)).toMatchObject({ energy: 1, body: 2, mind: 3 });
  });

  it('shows an earlier answer and allows editing without losing sleep or notes', async () => {
    const { repos, onDone } = await setup({ energy: 4 });
    expect(screen.getByText(/You checked in earlier/)).toBeTruthy();
    expect(screen.getByLabelText('Energy 4 of 5, Good').props.accessibilityState.checked).toBe(
      true,
    );
    await fireEvent.press(screen.getByLabelText(/^Energy 2 of 5/));
    await next();
    await next();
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

  it('back on the first question closes without saving', async () => {
    const { repos, onClose, onDone } = await setup(undefined, true);
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
    expect(await repos.checkIns.get(TODAY)).toBeNull();
  });

  it('shows a kind message and stays put if saving fails', async () => {
    const { repos, onDone } = await setup();
    jest.spyOn(repos.checkIns, 'save').mockRejectedValueOnce(new Error('disk'));
    await next();
    await next();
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
    it('has labelled radios for the question, large buttons, and Skip is always there', async () => {
      await setup();
      for (let i = 0; i < 3; i++) {
        expect(screen.getAllByRole('radio')).toHaveLength(5);
        expect(screen.getByRole('button', { name: /^Skip/ })).toBeTruthy();
        for (const b of screen.getAllByRole('button')) {
          const flat = Object.assign({}, ...[b.props.style].flat(2).filter(Boolean));
          expect(flat.minHeight ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH);
        }
        if (i < 2) await next();
      }
    });

    it('the last step summary is one labelled element', async () => {
      await setup();
      await next();
      await next();
      expect(screen.getByLabelText(/^Today looks like Gentle day, 8 energy points/)).toBeTruthy();
    });

    it('progress is announced as one sentence', async () => {
      await setup();
      await next();
      expect(screen.getByLabelText('Question 2 of 3: Body')).toBeTruthy();
    });
  });
});
