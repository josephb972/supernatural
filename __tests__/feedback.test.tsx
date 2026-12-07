import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { FeedbackScreen } from '@/features/feedback';
import { feedbackText, loadFeedback, saveFeedback } from '@/features/feedback/store';
import { RepositoriesProvider } from '@/lib/repositories';
import { auditScreen } from '@/ui/auditTree';

const NOW = new Date(2026, 11, 6, 20, 0).getTime();

async function open() {
  const { repos } = await createTestRepos();
  const onClose = jest.fn();
  await render(
    <RepositoriesProvider repos={repos} now={() => NOW}>
      <FeedbackScreen onClose={onClose} />
    </RepositoriesProvider>,
  );
  await screen.findByRole('header', { name: 'Pilot feedback' });
  return { repos, onClose };
}

describe('FeedbackScreen', () => {
  it('is kind: three questions, all optional, nothing to keep up, no reminder', async () => {
    await open();
    expect(
      screen.getByText(/only if you feel like it. Skipping a day is completely fine/),
    ).toBeTruthy();
    expect(screen.getByText(/nothing to keep up and no reminder/)).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/missed|overdue|failed|you should/i);
    expect(
      screen.getAllByRole('header').filter((h) => /^\d\./.test(String(h.props.children))),
    ).toHaveLength(3);
  });

  it('saves with only one answer, or none (nothing is required)', async () => {
    const { repos } = await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Save today’s feedback' }));
    expect(await screen.findByText('Saved. Thank you.')).toBeTruthy();
    expect(await loadFeedback(repos)).toEqual([]);
    await fireEvent.press(screen.getByLabelText(/^How it felt to use 4 of 5/));
    await fireEvent.press(screen.getByRole('button', { name: 'Save today’s feedback' }));
    await waitFor(async () =>
      expect(await loadFeedback(repos)).toEqual([
        { day: '2026-12-06', ease: 4, helped: '', hard: '' },
      ]),
    );
  });

  it('saves all three, re-opens them for editing, and keeps one entry per day', async () => {
    const { repos } = await open();
    await fireEvent.press(screen.getByLabelText(/^How it felt to use 2 of 5/));
    await fireEvent.changeText(screen.getByLabelText('What helped'), '  The quick pain choices ');
    await fireEvent.changeText(
      screen.getByLabelText('What got in the way'),
      'Small buttons on the map',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Save today’s feedback' }));
    await screen.findByText('Saved. Thank you.');
    await fireEvent.changeText(screen.getByLabelText('What got in the way'), 'Nothing today');
    await fireEvent.press(screen.getByRole('button', { name: 'Save today’s feedback' }));
    await waitFor(async () => expect((await loadFeedback(repos))[0]!.hard).toBe('Nothing today'));
    expect(await loadFeedback(repos)).toEqual([
      { day: '2026-12-06', ease: 2, helped: 'The quick pain choices', hard: 'Nothing today' },
    ]);
  });

  it('shows earlier days and previews exactly what will be shared before sharing', async () => {
    const { repos } = await createTestRepos();
    await saveFeedback(repos, {
      day: '2026-12-04',
      ease: 5,
      helped: 'Reminders were gentle',
      hard: '',
    });
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
    await render(
      <RepositoriesProvider repos={repos} now={() => NOW}>
        <FeedbackScreen onClose={() => {}} />
      </RepositoriesProvider>,
    );
    expect(await screen.findByText('2026-12-04')).toBeTruthy();
    expect(screen.getByText('Very easy (5 of 5)')).toBeTruthy();
    expect(screen.getByText(/may mention your health, so please read it first/)).toBeTruthy();
    expect(screen.getByText(/Day 1 \(2026-12-04\)/)).toBeTruthy();
    expect(share).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Share my feedback' }));
    expect(share).toHaveBeenCalledTimes(1);
    expect((share.mock.calls[0]![0] as { message: string }).message).toBe(
      feedbackText(await loadFeedback(repos)),
    );
    expect(await screen.findByText('Opened the share sheet.')).toBeTruthy();
    share.mockRestore();
  });

  it('says so kindly if sharing or saving fails', async () => {
    const { repos } = await open();
    const share = jest.spyOn(Share, 'share').mockRejectedValue(new Error('x'));
    await fireEvent.press(screen.getByRole('button', { name: 'Share my feedback' }));
    expect(await screen.findByText(/did not save|Nothing is lost/)).toBeTruthy();
    share.mockRestore();
    jest.spyOn(repos.settings, 'set').mockRejectedValueOnce(new Error('x'));
    await fireEvent.press(screen.getByLabelText(/^How it felt to use 3 of 5/));
    await fireEvent.press(screen.getByRole('button', { name: 'Save today’s feedback' }));
    expect(await screen.findByText(/did not save/)).toBeTruthy();
  });

  it('is accessible and can be closed', async () => {
    const { onClose } = await open();
    expect(auditScreen()).toEqual([]);
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe('feedback store', () => {
  it('caps text, ignores damaged data, and writes a readable summary', async () => {
    const { repos } = await createTestRepos();
    await saveFeedback(repos, { day: '2026-12-01', ease: 1, helped: 'x'.repeat(900), hard: 'b' });
    expect((await loadFeedback(repos))[0]!.helped).toHaveLength(500);
    await repos.settings.set('pilot.feedback', '{bad');
    expect(await loadFeedback(repos)).toEqual([]);
    await repos.settings.set(
      'pilot.feedback',
      JSON.stringify([{ day: '2026-12-02', ease: 9, helped: 5 }, 'x', null, { nope: 1 }]),
    );
    expect(await loadFeedback(repos)).toEqual([
      { day: '2026-12-02', ease: null, helped: '', hard: '' },
    ]);
    await repos.settings.set('pilot.feedback', '"str"');
    expect(await loadFeedback(repos)).toEqual([]);
    expect(feedbackText([])).toBe('Lumen pilot feedback: nothing to share yet.');
    expect(feedbackText([{ day: '2026-12-03', ease: 3, helped: 'a', hard: 'b' }])).toBe(
      'Lumen pilot feedback\n\nDay 1 (2026-12-03)\nHow it felt to use: 3 of 5, Okay\nHelped: a\nGot in the way: b',
    );
  });
});
