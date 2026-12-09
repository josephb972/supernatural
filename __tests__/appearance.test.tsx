import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { NotificationProvider } from '@/features/reminders';
import { fakeNotifications } from '@/features/reminders/testing';
import { AppearanceProvider, SettingsScreen } from '@/features/settings';
import { CalendarProvider } from '@/lib/calendar/context';
import { fakeCalendar } from '@/lib/calendar/testing';
import { fakeFiles } from '@/lib/files/testing';
import { PlatformProvider } from '@/lib/platform/context';
import { RepositoriesProvider } from '@/lib/repositories';
import { eveningColors, Text, colors } from '@/ui';
import { auditScreen } from '@/ui/auditTree';

const NOW = new Date(2026, 11, 6, 12, 0).getTime();

async function open(
  seed?: (r: Awaited<ReturnType<typeof createTestRepos>>['repos']) => Promise<void>,
) {
  const { repos } = await createTestRepos();
  await seed?.(repos);
  await render(
    <RepositoriesProvider repos={repos} now={() => NOW}>
      <AppearanceProvider>
        <CalendarProvider port={fakeCalendar('granted')}>
          <PlatformProvider auth={null} pdf={null} files={fakeFiles()}>
            <NotificationProvider port={fakeNotifications()}>
              <SettingsScreen version="1.0.0" onOpenReminders={() => {}} />
              <Text testID="sample">Sample</Text>
            </NotificationProvider>
          </PlatformProvider>
        </CalendarProvider>
      </AppearanceProvider>
    </RepositoriesProvider>,
  );
  return repos;
}

const inkOf = () => {
  const style = screen.getByTestId('sample').props.style;
  return Object.assign({}, ...[style].flat(3).filter(Boolean)).color;
};

describe('Appearance settings', () => {
  it('offers System, Light and Evening, starting on Match phone', async () => {
    await open();
    expect(
      screen.getByRole('radio', { name: 'Match phone' }).props.accessibilityState.checked,
    ).toBe(true);
    expect(screen.getByRole('radio', { name: 'Light' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Evening' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Appearance' })).toBeTruthy();
  });

  it('switches to Evening at once and remembers it on the device', async () => {
    const repos = await open();
    expect(inkOf()).toBe(colors.ink);
    await fireEvent.press(screen.getByRole('radio', { name: 'Evening' }));
    expect(inkOf()).toBe(eveningColors.ink);
    await waitFor(async () => expect(await repos.settings.get('ui.theme')).toBe('evening'));
    expect(auditScreen()).toEqual([]);
  });

  it('restores a saved choice', async () => {
    await open((r) => r.settings.set('ui.theme', 'evening'));
    await waitFor(() => expect(inkOf()).toBe(eveningColors.ink));
    expect(screen.getByRole('radio', { name: 'Evening' }).props.accessibilityState.checked).toBe(
      true,
    );
  });

  it('can turn the gentle vibration off, and remembers it', async () => {
    const repos = await open();
    const sw = screen.getByRole('switch', { name: /Gentle vibration/ });
    expect(sw.props.value).toBe(true);
    await fireEvent(sw, 'valueChange', false);
    await waitFor(async () => expect(await repos.settings.getBool('ui.haptics', true)).toBe(false));
  });

  it('ignores an unknown saved value', async () => {
    await open((r) => r.settings.set('ui.theme', 'neon'));
    expect(
      screen.getByRole('radio', { name: 'Match phone' }).props.accessibilityState.checked,
    ).toBe(true);
  });

  it('hides the Appearance group when no provider is mounted', async () => {
    const { repos } = await createTestRepos();
    await render(
      <RepositoriesProvider repos={repos} now={() => NOW}>
        <CalendarProvider port={fakeCalendar('granted')}>
          <PlatformProvider auth={null} pdf={null} files={fakeFiles()}>
            <NotificationProvider port={fakeNotifications()}>
              <SettingsScreen version="1.0.0" />
            </NotificationProvider>
          </PlatformProvider>
        </CalendarProvider>
      </RepositoriesProvider>,
    );
    expect(screen.queryByRole('header', { name: 'Appearance' })).toBeNull();
  });
});
