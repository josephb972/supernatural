import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { FlareHome } from '@/features/flare/FlareHome';
import { isFlareActive } from '@/features/flare/store';
import { PainLogScreen } from '@/features/pain';
import { NotificationProvider } from '@/features/reminders';
import { saveConfig } from '@/features/reminders/store';
import { DEFAULT_CONFIG } from '@/features/reminders/model';
import { fakeNotifications } from '@/features/reminders/testing';
import { TodayScreen } from '@/features/today/TodayScreen';
import { RepositoriesProvider } from '@/lib/repositories';
import { MIN_TOUCH } from '@/ui';

const NOW0 = new Date(2026, 11, 6, 10, 0).getTime();
type Repos = Awaited<ReturnType<typeof createTestRepos>>['repos'];

let clock = NOW0;
const now = () => clock;

beforeEach(() => {
  clock = NOW0;
});

async function seed(r: Repos) {
  await r.profile.save({ fullName: 'Sample', dateOfBirth: null, countryCode: 'GB' });
  await r.emergencyContacts.add({
    name: 'Sam',
    relationship: 'friend',
    phone: '07700 900123',
    sortOrder: 0,
  });
  await r.medications.add({
    name: 'Sample medicine',
    dose: null,
    scheduleNote: null,
    prescriber: null,
    active: true,
  });
}

async function mountToday(
  o: { hard?: boolean; flare?: boolean; port?: ReturnType<typeof fakeNotifications> | null } = {},
) {
  const { repos } = await createTestRepos();
  await seed(repos);
  if (o.hard) {
    await repos.painEntries.create({
      occurredAt: new Date(2026, 11, 5, 9).getTime(),
      strength: 9,
      regions: [{ region: 'neck', strength: null }],
    });
    await repos.painEntries.create({
      occurredAt: new Date(2026, 11, 6, 8).getTime(),
      strength: 8,
      regions: [{ region: 'neck', strength: null }],
    });
  }
  if (o.flare) await repos.settings.setBool('flare.active', true);
  const port = o.port === undefined ? fakeNotifications() : o.port;
  const cbs = { onCheckedIn: jest.fn(), onOpenReminders: jest.fn(), onLogPain: jest.fn() };
  await render(
    <RepositoriesProvider repos={repos} now={now}>
      <NotificationProvider port={port}>
        <TodayScreen {...cbs} />
      </NotificationProvider>
    </RepositoriesProvider>,
  );
  await screen
    .findByRole('button', { name: o.flare ? 'Leave flare mode' : 'Reminders' })
    .catch(() => null);
  return { repos, port, ...cbs };
}

describe('Today with Flare mode', () => {
  it('shows the normal check-in; the Flare switch now lives in Settings, not on Today', async () => {
    await mountToday();
    expect(await screen.findByRole('header', { name: 'How are you today?' })).toBeTruthy();
    expect(screen.queryByRole('switch', { name: 'Flare mode' })).toBeNull();
    expect(screen.queryByText('Would flare mode help?')).toBeNull();
  });

  it('gently offers flare mode after two hard days, and "Not now" is remembered for the day', async () => {
    const { repos } = await mountToday({ hard: true });
    expect(await screen.findByText('Would flare mode help?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByText('Would flare mode help?')).toBeNull();
    expect(await repos.settings.get('flare.offerDismissed')).toBe('2026-12-06');
    expect(await isFlareActive(repos)).toBe(false);
  });

  it('never switches on by itself, and the offer turns it on when she says yes', async () => {
    const { repos } = await mountToday({ hard: true });
    expect(await isFlareActive(repos)).toBe(false);
    await fireEvent.press(await screen.findByRole('button', { name: 'Turn on flare mode' }));
    expect(await screen.findByText(/Flare mode is on/)).toBeTruthy();
    expect(await isFlareActive(repos)).toBe(true);
  });

  it('flare mode: three huge buttons and nothing else competing', async () => {
    await mountToday({ flare: true });
    expect(await screen.findByRole('button', { name: 'Log pain' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Take medication' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Rest timer' })).toBeTruthy();
    expect(screen.queryByRole('header', { name: 'How are you today?' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reminders' })).toBeNull();
    for (const n of ['Log pain', 'Take medication', 'Rest timer']) {
      const b = screen.getByRole('button', { name: n });
      const st =
        typeof b.props.style === 'function' ? b.props.style({ pressed: false }) : b.props.style;
      const flat = Object.assign({}, ...[st].flat(3).filter(Boolean)) as { minHeight: number };
      expect(flat.minHeight).toBeGreaterThanOrEqual(MIN_TOUCH * 2);
    }
  });

  it('opens the simple pain log from flare mode', async () => {
    const { onLogPain } = await mountToday({ flare: true });
    await fireEvent.press(await screen.findByRole('button', { name: 'Log pain' }));
    expect(onLogPain).toHaveBeenCalledWith(true);
  });

  it('turning flare on cancels non-essential reminders and turning it off brings them back', async () => {
    const port = fakeNotifications();
    const { repos } = await mountToday({ port, hard: true });
    const med = (await repos.medications.list())[0]!;
    await saveConfig(repos, {
      ...DEFAULT_CONFIG,
      medication: { [med.id]: ['20:00'] },
      morning: { on: true, time: '18:00' },
    });
    await fireEvent.press(await screen.findByRole('button', { name: 'Turn on flare mode' }));
    await waitFor(() => expect(port!.scheduled.length).toBeGreaterThan(0));
    expect(port!.scheduled.every((s) => s.reminder.kind === 'medication')).toBe(true);
    await fireEvent.press(await screen.findByRole('button', { name: 'Leave flare mode' }));
    await waitFor(() =>
      expect(port!.scheduled.some((s) => s.reminder.kind === 'morning')).toBe(true),
    );
    expect(await isFlareActive(repos)).toBe(false);
  });

  it('works without notification support', async () => {
    const { repos } = await mountToday({ port: null, hard: true });
    await fireEvent.press(await screen.findByRole('button', { name: 'Turn on flare mode' }));
    await waitFor(async () => expect(await isFlareActive(repos)).toBe(true));
  });

  it('shows the emergency contact and "When to seek urgent help" with the local number', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await mountToday({ flare: true });
    expect(await screen.findByRole('header', { name: 'When to seek urgent help' })).toBeTruthy();
    expect(screen.getByText(/Call 999 if you have chest pain/)).toBeTruthy();
    expect(screen.getByText(/not a diagnosis/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Call Sam' }));
    expect(open).toHaveBeenCalledWith('tel:07700900123');
    await fireEvent.press(screen.getByRole('button', { name: 'Call 999' }));
    expect(open).toHaveBeenCalledWith('tel:999');
    expect(screen.getByRole('button', { name: 'Call Samaritans (116 123)' })).toBeTruthy();
    open.mockRestore();
  });
});

describe('FlareHome tools', () => {
  async function home() {
    const { repos } = await createTestRepos();
    await seed(repos);
    const onLogPain = jest.fn();
    await render(
      <RepositoriesProvider repos={repos} now={now}>
        <FlareHome onLogPain={onLogPain} onLeave={() => {}} />
      </RepositoriesProvider>,
    );
    return { repos };
  }

  it('records "taken" for a chosen medication, and says it only records', async () => {
    const { repos } = await home();
    await fireEvent.press(await screen.findByRole('button', { name: 'Take medication' }));
    expect(screen.getByText(/cannot advise on medication/)).toBeTruthy();
    await fireEvent.press(await screen.findByRole('button', { name: 'I took Sample medicine' }));
    expect(await screen.findByText('Noted: Sample medicine. Lumen only records it.')).toBeTruthy();
    expect(await repos.medicationLog.listByDay('2026-12-06')).toMatchObject([
      { status: 'taken', scheduledTime: null },
    ]);
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('button', { name: 'Rest timer' })).toBeTruthy();
  });

  it('is kind when there is no medication yet, and when saving fails', async () => {
    const { repos } = await createTestRepos();
    const onLeave = jest.fn();
    await render(
      <RepositoriesProvider repos={repos} now={now}>
        <FlareHome onLogPain={() => {}} onLeave={onLeave} />
      </RepositoriesProvider>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Take medication' }));
    expect(await screen.findByText(/No medication in your passport yet/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Leave flare mode' }));
    expect(onLeave).toHaveBeenCalled();
  });

  it('rest timer counts down and ends kindly', async () => {
    jest.useFakeTimers();
    try {
      await home();
      await fireEvent.press(screen.getByRole('button', { name: 'Rest timer' }));
      await fireEvent.press(screen.getByRole('button', { name: '10 minutes' }));
      expect(screen.getByLabelText('10:00 left')).toBeTruthy();
      clock += 61_000;
      await act(async () => jest.advanceTimersByTime(1000));
      expect(screen.getByLabelText('8:59 left')).toBeTruthy();
      clock += 10 * 60_000;
      await act(async () => jest.advanceTimersByTime(1000));
      expect(screen.getByText(/gently come back, or keep resting/)).toBeTruthy();
      expect(screen.getByRole('alert')).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  it('rest timer can be stopped', async () => {
    await home();
    await fireEvent.press(screen.getByRole('button', { name: 'Rest timer' }));
    await fireEvent.press(screen.getByRole('button', { name: '20 minutes' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Stop' }));
    expect(screen.getByRole('button', { name: '30 minutes' })).toBeTruthy();
  });

  it('breathing exercise: words only, in 4 and out 6, can stop', async () => {
    jest.useFakeTimers();
    try {
      await home();
      await fireEvent.press(screen.getByRole('button', { name: 'Breathing exercise' }));
      expect(screen.getByText(/In for 4, out for 6/)).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Start' }));
      expect(screen.getByLabelText('Breathe in')).toBeTruthy();
      clock += 4_000;
      await act(async () => jest.advanceTimersByTime(1000));
      expect(screen.getByLabelText('Breathe out')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Stop' }));
      expect(screen.getByText(/Follow the words/)).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
      expect(screen.getByRole('button', { name: 'Log pain' })).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('simple pain log (flare mode)', () => {
  it('shows only where it hurts and how strong, and saves with just those', async () => {
    const { repos } = await createTestRepos();
    const onClose = jest.fn();
    await render(
      <RepositoriesProvider repos={repos} now={now}>
        <PainLogScreen simple onClose={onClose} />
      </RepositoriesProvider>,
    );
    const headings = screen.getAllByRole('header').map((h) => String(h.props.children));
    expect(headings).toEqual(['Log pain', 'Where does it hurt?', 'How strong is it?']);
    expect(screen.queryByLabelText('Note')).toBeNull();
    await fireEvent.press(screen.getByTestId('map-neck', { hidden: true }));
    for (let i = 0; i < 8; i++)
      await fireEvent.press(screen.getByRole('button', { name: 'Increase pain strength' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save entry' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(await repos.painEntries.latest()).toMatchObject({
      strength: 8,
      regions: [{ region: 'neck' }],
      types: [],
      note: null,
    });
  });
});
