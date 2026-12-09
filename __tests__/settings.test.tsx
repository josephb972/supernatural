import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, Text } from 'react-native';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { PrivacyCover } from '@/features/privacy/PrivacyCover';
import { NotificationProvider } from '@/features/reminders';
import { fakeNotifications } from '@/features/reminders/testing';
import { SettingsScreen } from '@/features/settings';
import { CalendarProvider } from '@/lib/calendar/context';
import { fakeCalendar } from '@/lib/calendar/testing';
import { fakeFiles, type FakeFiles } from '@/lib/files/testing';
import { PlatformProvider } from '@/lib/platform/context';
import { RepositoriesProvider } from '@/lib/repositories';
import { auditScreen } from '@/ui/auditTree';

const NOW = new Date(2026, 11, 6, 12, 0).getTime();
type Repos = Awaited<ReturnType<typeof createTestRepos>>['repos'];

async function seed(r: Repos) {
  await r.profile.save({ fullName: 'Sample Person', dateOfBirth: '1990-04-02', countryCode: 'GB' });
  await r.conditions.add({
    name: 'Sample condition',
    kind: 'physical',
    sinceYear: null,
    note: null,
  });
  await r.painEntries.create({
    occurredAt: NOW - 1000,
    strength: 5,
    regions: [{ region: 'neck', strength: null }],
    note: 'private note',
  });
  await r.painEntries.create({
    occurredAt: NOW - 2000,
    strength: 4,
    regions: [{ region: 'neck', strength: null }],
  });
}

async function open(o: { files?: FakeFiles | null; onErased?: () => void } = {}) {
  const { repos } = await createTestRepos();
  await seed(repos);
  const files = o.files === undefined ? fakeFiles() : o.files;
  const notifications = fakeNotifications();
  const calendar = fakeCalendar('granted');
  await render(
    <RepositoriesProvider repos={repos} now={() => NOW}>
      <CalendarProvider port={calendar}>
        <PlatformProvider auth={null} pdf={null} files={files}>
          <NotificationProvider port={notifications}>
            <SettingsScreen version="1.2.3" onErased={o.onErased} />
          </NotificationProvider>
        </PlatformProvider>
      </CalendarProvider>
    </RepositoriesProvider>,
  );
  return { repos, files, notifications, calendar };
}

describe('SettingsScreen layout', () => {
  it('offers Reminders as a row when the screen can open it', async () => {
    const { repos } = await createTestRepos();
    const onOpenReminders = jest.fn();
    await render(
      <RepositoriesProvider repos={repos} now={() => NOW}>
        <CalendarProvider port={fakeCalendar('granted')}>
          <PlatformProvider auth={null} pdf={null} files={fakeFiles()}>
            <NotificationProvider port={fakeNotifications()}>
              <SettingsScreen version="1.0.0" onOpenReminders={onOpenReminders} />
            </NotificationProvider>
          </PlatformProvider>
        </CalendarProvider>
      </RepositoriesProvider>,
    );
    await fireEvent.press(screen.getByRole('button', { name: /Gentle reminders/ }));
    expect(onOpenReminders).toHaveBeenCalled();
    for (const h of ['Reminders', 'Your privacy', 'Your data', 'About']) {
      expect(screen.getByRole('header', { name: h })).toBeTruthy();
    }
  });
});

describe('SettingsScreen', () => {
  it('states the privacy promises plainly, including "not a medical device"', async () => {
    await open();
    expect(screen.getByText(/stays on this phone, in an encrypted database/)).toBeTruthy();
    expect(screen.getByText(/no analytics and no tracking/)).toBeTruthy();
    expect(screen.getByText(/not a medical device/)).toBeTruthy();
    expect(screen.getByText('Lumen version 1.2.3')).toBeTruthy();
  });

  it('exports one JSON file, warns it is not encrypted, and deletes the temp file afterwards', async () => {
    const { files } = await open();
    expect(screen.getByText(/not encrypted/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Export everything' }));
    expect(await screen.findByText(/Your export is ready/)).toBeTruthy();
    const f = files as FakeFiles;
    expect(f.shared).toHaveLength(1);
    expect(f.shared[0]).toMatchObject({ mimeType: 'application/json', title: 'Lumen export' });
    expect(f.shared[0]!.uri).toContain('lumen-export-2026-12-06.json');
    const parsed = JSON.parse(f.shared[0]!.text!);
    expect(parsed.app).toBe('lumen');
    expect(parsed.tables.pain_entry).toHaveLength(2);
    expect(f.files.size).toBe(0);
  });

  it('still removes the temp file and says so kindly if sharing fails', async () => {
    const files = fakeFiles();
    files.failShare = true;
    await open({ files });
    await fireEvent.press(screen.getByRole('button', { name: 'Export everything' }));
    expect(await screen.findByText(/could not make the export just now/)).toBeTruthy();
    expect(files.files.size).toBe(0);
  });

  it('import: previews what is inside, needs a confirm, then replaces everything', async () => {
    const { repos, files } = await open();
    const exported = await repos.data.exportJson();
    await repos.data.eraseAll();
    await repos.painEntries.create({
      occurredAt: NOW,
      strength: 1,
      regions: [{ region: 'head', strength: null }],
    });
    (files as FakeFiles).next = exported;
    await fireEvent.press(screen.getByRole('button', { name: 'Choose a file' }));
    expect(await screen.findByText('2 pain entries')).toBeTruthy();
    expect(screen.getByText('1 condition')).toBeTruthy();
    expect(screen.getByText(/replaces everything currently on this phone/)).toBeTruthy();
    // Nothing has changed yet.
    expect(await repos.painEntries.listByDay('2026-12-06')).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Replace my data' }));
    expect(await screen.findByText(/Your data has been restored/)).toBeTruthy();
    expect((await repos.painEntries.listBetween('2026-12-06', '2026-12-06')).length).toBe(2);
  });

  it('import: cancelling the picker or the confirm changes nothing', async () => {
    const { repos, files } = await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Choose a file' }));
    expect(await screen.findByText(/No file chosen. Nothing was changed/)).toBeTruthy();
    (files as FakeFiles).next = await repos.data.exportJson();
    await fireEvent.press(screen.getByRole('button', { name: 'Choose a file' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Choose a file' })).toBeTruthy();
    expect(await repos.painEntries.listBetween('2026-12-06', '2026-12-06')).toHaveLength(2);
  });

  it.each([
    ['not json', /could not be read/],
    ['{"app":"other"}', /not a Lumen export/],
    [JSON.stringify({ app: 'lumen', schemaVersion: 999, tables: {} }), /newer version/],
  ])(
    'import: a bad file (%s) is refused in plain English and nothing changes',
    async (text, msg) => {
      const { repos, files } = await open();
      (files as FakeFiles).next = text;
      await fireEvent.press(screen.getByRole('button', { name: 'Choose a file' }));
      expect(await screen.findByText(msg)).toBeTruthy();
      expect(screen.getByText(/Nothing was changed/)).toBeTruthy();
      expect(await repos.conditions.list()).toHaveLength(1);
    },
  );

  it('import: a file that fails halfway keeps the current data (all or nothing)', async () => {
    const { repos, files } = await open();
    const good = JSON.parse(await repos.data.exportJson());
    good.tables.pain_entry[0].strength = 99;
    (files as FakeFiles).next = JSON.stringify(good);
    await fireEvent.press(screen.getByRole('button', { name: 'Choose a file' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Replace my data' }));
    expect(await screen.findByText(/could not read that file/)).toBeTruthy();
    expect(await repos.painEntries.listBetween('2026-12-06', '2026-12-06')).toHaveLength(2);
  });

  it('erase: asks first, and "Keep my data" changes nothing', async () => {
    const { repos } = await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Erase everything' }));
    expect(screen.getByText('Erase everything?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep my data' }));
    expect(await repos.conditions.list()).toHaveLength(1);
  });

  it('erase: removes health data, settings, reminders, Lumen calendar copies and temp files, but not her own calendar', async () => {
    const onErased = jest.fn();
    const { repos, files, notifications, calendar } = await open({ onErased });
    calendar.own = [
      { id: 'own-1', title: 'Her event', startAt: NOW, endAt: NOW + 1, allDay: false },
    ];
    const copyId = await calendar.createLumenEvent('lumen-cal', {
      title: 'Copy',
      startAt: 1,
      endAt: 2,
    });
    await repos.settings.set('calendar.copy.item-1', JSON.stringify({ eventId: copyId }));
    await repos.settings.set('reminders.config', '{}');
    (files as FakeFiles).files.set('file:///cache/old.pdf', 'x');
    await fireEvent.press(screen.getByRole('button', { name: 'Erase everything' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, erase everything' }));
    expect(await screen.findByText(/Everything has been erased/)).toBeTruthy();
    expect(onErased).toHaveBeenCalled();
    expect(await repos.conditions.list()).toEqual([]);
    expect(await repos.painEntries.listBetween('2026-01-01', '2026-12-31')).toEqual([]);
    expect((await repos.profile.get()).fullName).toBe('');
    expect(await repos.settings.keysWithPrefix('')).toEqual([]);
    expect(notifications.scheduled).toEqual([]);
    expect(notifications.calls).toContain('replaceAll');
    expect(calendar.lumen.size).toBe(0);
    expect(calendar.own).toHaveLength(1);
    expect((files as FakeFiles).cleared).toBe(1);
  });

  it('says so when files are not available, and is accessible', async () => {
    await open({ files: null });
    expect(screen.getByText(/Files are not available on this device/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Export everything' })).toBeNull();
    expect(auditScreen()).toEqual([]);
  });

  it('is accessible with everything open', async () => {
    const { files } = await open();
    (files as FakeFiles).next = '{"app":"lumen","schemaVersion":1,"tables":{}}';
    await fireEvent.press(screen.getByRole('button', { name: 'Choose a file' }));
    await screen.findByRole('button', { name: 'Replace my data' });
    expect(auditScreen()).toEqual([]);
  });
});

describe('PrivacyCover', () => {
  function withState(initial: string) {
    let handler: (s: string) => void = () => {};
    const original = AppState.currentState;
    Object.defineProperty(AppState, 'currentState', { value: initial, configurable: true });
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation(((
      _t: string,
      cb: (s: string) => void,
    ) => {
      handler = cb;
      return { remove: () => {} };
    }) as never);
    return {
      emit: (s: string) => act(async () => handler(s)),
      restore: () => {
        spy.mockRestore();
        Object.defineProperty(AppState, 'currentState', { value: original, configurable: true });
      },
    };
  }

  it('covers the screen whenever the app is not active (app switcher, notification shade)', async () => {
    const h = withState('active');
    try {
      await render(
        <PrivacyCover>
          <Text>Secret pain note</Text>
        </PrivacyCover>,
      );
      expect(screen.queryByTestId('privacy-cover', { hidden: true })).toBeNull();
      await h.emit('inactive');
      expect(screen.getByTestId('privacy-cover', { hidden: true })).toBeTruthy();
      await h.emit('background');
      expect(screen.getByTestId('privacy-cover', { hidden: true })).toBeTruthy();
      await h.emit('active');
      expect(screen.queryByTestId('privacy-cover', { hidden: true })).toBeNull();
    } finally {
      h.restore();
    }
  });

  it('starts covered if the app opens in the background', async () => {
    const h = withState('background');
    try {
      await render(
        <PrivacyCover>
          <Text>x</Text>
        </PrivacyCover>,
      );
      expect(screen.getByTestId('privacy-cover', { hidden: true })).toBeTruthy();
    } finally {
      h.restore();
    }
  });
});
