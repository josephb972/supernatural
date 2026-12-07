import {
  AtkinsonHyperlegible_400Regular,
  AtkinsonHyperlegible_700Bold,
  useFonts,
} from '@expo-google-fonts/atkinson-hyperlegible';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import type { Repositories } from '@/db';
import { openLumen } from '@/db/expo';
import { PlaceholderScreen } from '@/lib/placeholder-screen';
import { NotificationProvider } from '@/features/reminders';
import { expoNotificationPort } from '@/features/reminders/expo';
import { ReminderRuntime } from '@/features/reminders/Runtime';
import { LockProvider } from '@/features/passport';
import { PlatformProvider } from '@/lib/platform/context';
import { expoAuthPort, expoPdfPort } from '@/lib/platform/expo';
import { CalendarProvider } from '@/lib/calendar/context';
import { expoCalendarPort } from '@/lib/calendar/expo';
import { RepositoriesProvider } from '@/lib/repositories';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts({
    AtkinsonHyperlegible_400Regular,
    AtkinsonHyperlegible_700Bold,
  });
  const [repos, setRepos] = useState<Repositories | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    openLumen()
      .then(setRepos)
      .catch(() => setFailed(true)); // no details: error text must never carry health data
  }, []);

  useEffect(() => {
    // If the font fails to load we still show the app (system font) rather than block.
    if ((loaded || error) && (repos || failed)) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error, repos, failed]);

  if (!loaded && !error) return null;
  if (!repos) {
    return failed ? (
      <PlaceholderScreen
        title="Lumen could not open your data"
        hint="Nothing has been deleted. Please close and reopen the app."
      />
    ) : null;
  }

  return (
    <RepositoriesProvider repos={repos}>
      <CalendarProvider port={Platform.OS === 'web' ? null : expoCalendarPort}>
        <PlatformProvider
          auth={Platform.OS === 'web' ? null : expoAuthPort}
          pdf={Platform.OS === 'web' ? null : expoPdfPort}
        >
          <LockProvider>
            <NotificationProvider port={Platform.OS === 'web' ? null : expoNotificationPort}>
              <ReminderRuntime />
              <StatusBar style="dark" />
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen
                  name="log"
                  options={{
                    presentation: 'formSheet',
                    sheetAllowedDetents: [0.92],
                    sheetGrabberVisible: true,
                  }}
                />
              </Stack>
            </NotificationProvider>
          </LockProvider>
        </PlatformProvider>
      </CalendarProvider>
    </RepositoriesProvider>
  );
}
