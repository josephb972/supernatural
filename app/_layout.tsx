import {
  AtkinsonHyperlegible_400Regular,
  AtkinsonHyperlegible_700Bold,
  useFonts,
} from '@expo-google-fonts/atkinson-hyperlegible';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ComponentProps } from 'react';
import { Platform } from 'react-native';

import type { Repositories } from '@/db';
import { openLumen } from '@/db/expo';
import { PlaceholderScreen } from '@/lib/placeholder-screen';
import { NotificationProvider } from '@/features/reminders';
import { expoNotificationPort } from '@/features/reminders/expo';
import { ReminderRuntime } from '@/features/reminders/Runtime';
import { PrivacyCover } from '@/features/privacy/PrivacyCover';
import { expoFilesPort } from '@/lib/files/expo';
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

  const native = Platform.OS !== 'web';
  const sheet: ComponentProps<typeof Stack.Screen>['options'] = {
    presentation: 'formSheet',
    sheetAllowedDetents: [0.92],
    sheetGrabberVisible: true,
  };

  return (
    <RepositoriesProvider repos={repos}>
      <CalendarProvider port={native ? expoCalendarPort : null}>
        <PlatformProvider
          auth={native ? expoAuthPort : null}
          pdf={native ? expoPdfPort : null}
          files={native ? expoFilesPort : null}
        >
          <LockProvider>
            <NotificationProvider port={native ? expoNotificationPort : null}>
              <ReminderRuntime />
              <PrivacyCover>
                <StatusBar style="dark" />
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="log" options={sheet} />
                  <Stack.Screen name="calendar" options={sheet} />
                  <Stack.Screen name="pain-history" options={{ presentation: 'modal' }} />
                  <Stack.Screen name="pain-entry" options={{ presentation: 'modal' }} />
                  <Stack.Screen name="evidence" options={{ presentation: 'modal' }} />
                  <Stack.Screen name="summary" options={{ presentation: 'modal' }} />
                  <Stack.Screen name="reminders" options={{ presentation: 'modal' }} />
                  <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
                  <Stack.Screen name="feedback" options={{ presentation: 'modal' }} />
                  <Stack.Screen name="clinician" options={{ presentation: 'fullScreenModal' }} />
                </Stack>
              </PrivacyCover>
            </NotificationProvider>
          </LockProvider>
        </PlatformProvider>
      </CalendarProvider>
    </RepositoriesProvider>
  );
}
