import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { NotificationProvider, RemindersScreen } from '@/features/reminders';
import { loadConfig, loadQuiet } from '@/features/reminders/store';
import { fakeNotifications, type FakeNotifications } from '@/features/reminders/testing';
import { RepositoriesProvider } from '@/lib/repositories';

const NOW = new Date(2026, 11, 6, 7, 0).getTime();

async function open(port: FakeNotifications | null = fakeNotifications()) {
  const { repos } = await createTestRepos();
  await repos.medications.add({
    name: 'Sample medicine',
    dose: null,
    scheduleNote: null,
    prescriber: null,
    active: true,
  });
  await render(
    <RepositoriesProvider repos={repos} now={() => NOW}>
      <NotificationProvider port={port}>
        <RemindersScreen />
      </NotificationProvider>
    </RepositoriesProvider>,
  );
  await screen.findByRole('header', { name: 'Reminders' });
  await screen.findByText('Sample medicine');
  return { repos, port };
}

describe('RemindersScreen', () => {
  it('is gentle: optional wording, no streaks or counts of skipped doses', async () => {
    await open();
    expect(screen.getByText(/Gentle and optional/)).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/missed|failed|overdue|streak|in a row/i);
  });

  it('adds and removes medication times, and re-schedules', async () => {
    const { repos, port } = await open();
    await fireEvent.changeText(
      screen.getByLabelText('Time (24-hour, like 08:30) for Sample medicine'),
      '08:30',
    );
    await fireEvent.press(
      screen.getByRole('button', { name: 'Add a reminder time for Sample medicine' }),
    );
    expect(await screen.findByText('08:30')).toBeTruthy();
    const med = (await repos.medications.list())[0]!;
    expect((await loadConfig(repos)).medication[med.id]).toEqual(['08:30']);
    expect((port as FakeNotifications).scheduled.length).toBe(7);
    await fireEvent.press(
      screen.getByRole('button', { name: 'Remove 08:30 reminder for Sample medicine' }),
    );
    await waitFor(async () => expect((await loadConfig(repos)).medication[med.id]).toBeUndefined());
    expect((port as FakeNotifications).scheduled).toEqual([]);
  });

  it('rejects a bad time kindly and keeps what was typed', async () => {
    await open();
    const field = screen.getByLabelText('Time (24-hour, like 08:30) for Sample medicine');
    await fireEvent.changeText(field, '8am');
    await fireEvent.press(
      screen.getByRole('button', { name: 'Add a reminder time for Sample medicine' }),
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please use hours and minutes, like 08:30.',
    );
    expect(field.props.value).toBe('8am');
  });

  it('Quiet mode: 1 day, 3 days, until turned back on, and resume', async () => {
    const { repos, port } = await open();
    await fireEvent.changeText(
      screen.getByLabelText('Time (24-hour, like 08:30) for Sample medicine'),
      '20:00',
    );
    await fireEvent.press(
      screen.getByRole('button', { name: 'Add a reminder time for Sample medicine' }),
    );
    await screen.findByText('20:00');
    await fireEvent.press(screen.getByRole('button', { name: 'Pause for 1 day' }));
    expect(await screen.findByText(/Reminders are paused until Monday 7 December/)).toBeTruthy();
    expect((await loadQuiet(repos)).kind).toBe('until');
    expect((port as FakeNotifications).scheduled).toEqual([]);
    await fireEvent.press(screen.getByRole('button', { name: 'Turn reminders back on' }));
    expect(await screen.findByText('Reminders are on.')).toBeTruthy();
    expect((port as FakeNotifications).scheduled.length).toBe(7);
    await fireEvent.press(screen.getByRole('button', { name: 'Pause for 3 days' }));
    expect(await screen.findByText(/until Wednesday 9 December/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Turn reminders back on' }));
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Pause until I turn it back on' }),
    );
    expect(
      await screen.findByText('Reminders are paused until you turn them back on.'),
    ).toBeTruthy();
    expect(await loadQuiet(repos)).toEqual({ kind: 'indefinite' });
  });

  it('daily limit: starts at 4, can change, says when reminders were left out', async () => {
    const { repos } = await open();
    expect(screen.getByText('4 reminders a day at most')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Fewer reminders a day' }));
    expect(await screen.findByText('3 reminders a day at most')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'More reminders a day' }));
    expect((await loadConfig(repos)).maxPerDay).toBe(4);
    for (const time of ['07:30', '08:30', '09:30', '10:30', '11:30']) {
      await fireEvent.changeText(
        screen.getByLabelText('Time (24-hour, like 08:30) for Sample medicine'),
        time,
      );
      await fireEvent.press(
        screen.getByRole('button', { name: 'Add a reminder time for Sample medicine' }),
      );
      await screen.findByText(time);
    }
    expect(await screen.findByText(/over the daily limit/)).toBeTruthy();
  });

  it('morning and evening nudges are off until switched on', async () => {
    const { repos } = await open();
    expect(screen.queryByLabelText(/Morning check-in nudge: Time/)).toBeNull();
    await fireEvent(
      screen.getByRole('switch', { name: 'A gentle nudge to check in' }),
      'valueChange',
      true,
    );
    expect(
      await screen.findByLabelText('Morning check-in nudge: Time (24-hour, like 08:30)'),
    ).toBeTruthy();
    expect((await loadConfig(repos)).morning.on).toBe(true);
    await fireEvent.changeText(
      screen.getByLabelText('Morning check-in nudge: Time (24-hour, like 08:30)'),
      '07:45',
    );
    await fireEvent(
      screen.getByLabelText('Morning check-in nudge: Time (24-hour, like 08:30)'),
      'submitEditing',
    );
    await waitFor(async () => expect((await loadConfig(repos)).morning.time).toBe('07:45'));
  });

  it('asks permission only when she taps, and says kindly if she declines', async () => {
    const port = fakeNotifications('undetermined', 'denied');
    await open(port);
    expect(port.calls).toEqual([]);
    expect(screen.getByText(/needs your permission/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Allow notifications' }));
    expect(await screen.findByText(/Notifications are off for Lumen/)).toBeTruthy();
    expect(port.calls).toEqual(['request']);
  });

  it('works without notification support at all', async () => {
    await open(null);
    expect(screen.getByText(/Notifications are off for Lumen/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Allow notifications' })).toBeNull();
  });

  it('is accessible: headings, labelled switches and buttons', async () => {
    await open();
    expect(screen.getAllByRole('header').length).toBeGreaterThanOrEqual(5);
    for (const b of screen.getAllByRole('button')) expect(b.props.accessibilityLabel).toBeTruthy();
    for (const s of screen.getAllByRole('switch')) expect(s.props.accessibilityLabel).toBeTruthy();
  });
});
