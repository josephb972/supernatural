import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { loadDone } from '@/features/plan/done';
import { fakeNotifications } from '@/features/reminders/testing';
import { NotificationProvider } from '@/features/reminders';
import { TodayScreen } from '@/features/today/TodayScreen';
import { RepositoriesProvider } from '@/lib/repositories';

const TODAY = '2026-12-06';

async function mount(o: { checkIn?: 1 | 2 | 3 | 4 | 5; hour?: number; items?: boolean } = {}) {
  const { repos } = await createTestRepos();
  if (o.checkIn) {
    await repos.checkIns.save({
      day: TODAY,
      energy: o.checkIn,
      body: 3,
      mind: 3,
      sleepHours: 7,
      notes: null,
    });
  }
  if (o.items) {
    await repos.planItems.create({
      title: 'Short walk',
      day: TODAY,
      startAt: new Date(2026, 11, 6, 14, 0).getTime(),
      endAt: new Date(2026, 11, 6, 14, 30).getTime(),
      costPoints: 2,
      kind: 'task',
      demand: 'physical',
      essential: false,
      calendarEventId: null,
    });
  }
  await repos.medications.add({
    name: 'Sample medicine',
    dose: null,
    scheduleNote: null,
    prescriber: null,
    active: true,
  });
  const cbs = {
    onCheckIn: jest.fn(),
    onOpenPlan: jest.fn(),
    onOpenReminders: jest.fn(),
    onOpenSettings: jest.fn(),
    onLogPain: jest.fn(),
    onLogMood: jest.fn(),
  };
  const t = new Date(2026, 11, 6, o.hour ?? 9, 0).getTime();
  await render(
    <RepositoriesProvider repos={repos} now={() => t}>
      <NotificationProvider port={fakeNotifications()}>
        <TodayScreen {...cbs} />
      </NotificationProvider>
    </RepositoriesProvider>,
  );
  await screen.findByRole('switch', { name: 'Flare mode' });
  return { repos, ...cbs };
}

describe('Today home', () => {
  it.each([
    [9, 'Good morning'],
    [14, 'Good afternoon'],
    [19, 'Good evening'],
    [2, 'Hello'],
  ])('greets at %i:00 with %s and shows the date', async (hour, greeting) => {
    await mount({ hour });
    expect(screen.getByRole('header', { name: greeting })).toBeTruthy();
    expect(screen.getByText('Sunday 6 December')).toBeTruthy();
  });

  it('without a check-in: a hero card with one Check in button', async () => {
    const { onCheckIn } = await mount();
    expect(await screen.findByRole('header', { name: 'How are you today?' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Check in' }));
    expect(onCheckIn).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Next up')).toBeNull();
  });

  it('after a check-in: today’s mode as a big word, the points ring, and a way to change it', async () => {
    const { onCheckIn } = await mount({ checkIn: 2 });
    expect(await screen.findByText('Gentle')).toBeTruthy();
    expect(screen.getByLabelText(/^Today looks like Gentle day/)).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: /of 8 points planned/ })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Change how I feel' }));
    expect(onCheckIn).toHaveBeenCalledTimes(1);
  });

  it('shows the next step and marks it done, with an Undo', async () => {
    const { repos } = await mount({ checkIn: 4, items: true });
    expect(await screen.findByText('Next up')).toBeTruthy();
    expect(screen.getByText('Short walk')).toBeTruthy();
    expect(screen.getByText('Around 14:00')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Mark Short walk as done' }));
    expect(await screen.findByText('Short walk marked done.')).toBeTruthy();
    expect([...(await loadDone(repos, TODAY))]).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => expect((await loadDone(repos, TODAY)).size).toBe(0));
  });

  it('says it kindly when there is nothing planned', async () => {
    await mount({ checkIn: 1 });
    expect(await screen.findByText('Next up')).toBeTruthy();
  });

  it('opens the whole plan', async () => {
    const { onOpenPlan } = await mount({ checkIn: 3, items: true });
    await fireEvent.press(await screen.findByRole('button', { name: 'See the whole plan' }));
    expect(onOpenPlan).toHaveBeenCalledTimes(1);
  });

  it('Quick log: pain, mood, medication taken (records only) and a rest timer', async () => {
    const { repos, onLogPain, onLogMood } = await mount({ checkIn: 3 });
    await fireEvent.press(await screen.findByRole('button', { name: 'Pain' }));
    expect(onLogPain).toHaveBeenCalledWith(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Mood' }));
    expect(onLogMood).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Medication taken' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'I took Sample medicine' }));
    expect(await screen.findByText(/Lumen only records it/)).toBeTruthy();
    expect(await repos.medicationLog.listByDay(TODAY)).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Close Medication taken' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Rest' }));
    expect(await screen.findByRole('button', { name: '10 minutes' })).toBeTruthy();
  });

  it('the floating Log pain button opens the normal pain log', async () => {
    const { onLogPain } = await mount({ checkIn: 3 });
    await fireEvent.press(await screen.findByRole('button', { name: 'Log pain' }));
    expect(onLogPain).toHaveBeenCalledWith(false);
  });

  it('reminders and settings are in the app bar', async () => {
    const { onOpenReminders, onOpenSettings } = await mount();
    await fireEvent.press(screen.getByRole('button', { name: 'Reminders' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Settings and privacy' }));
    expect(onOpenReminders).toHaveBeenCalledTimes(1);
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('says so kindly if today cannot load, and Try again reloads', async () => {
    const { repos } = await createTestRepos();
    jest.spyOn(repos.checkIns, 'get').mockRejectedValueOnce(new Error('disk'));
    await render(
      <RepositoriesProvider repos={repos} now={() => new Date(2026, 11, 6, 9).getTime()}>
        <NotificationProvider port={null}>
          <TodayScreen
            onCheckIn={jest.fn()}
            onOpenPlan={jest.fn()}
            onOpenReminders={jest.fn()}
            onLogPain={jest.fn()}
          />
        </NotificationProvider>
      </RepositoriesProvider>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load today/);
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('header', { name: 'How are you today?' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('never shows streaks, gaps or guilt wording', async () => {
    await mount({ checkIn: 2, items: true });
    await screen.findByText('Next up');
    expect(JSON.stringify(screen.toJSON())).not.toMatch(
      /missed|failed|overdue|streak|late|behind/i,
    );
  });
});
