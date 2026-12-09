import {
  AtkinsonHyperlegible_400Regular,
  AtkinsonHyperlegible_700Bold,
  useFonts,
} from '@expo-google-fonts/atkinson-hyperlegible';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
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
import { AppearanceProvider } from '@/features/settings';
import { iconFont, useReducedMotion, useTheme } from '@/ui';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** Status and navigation bar follow the theme, so icons always contrast with the bar behind them. */
function ThemedBars() {
  const { scheme, colors } = useTheme();
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [colors.background]);
  return <StatusBar style={scheme === 'evening' ? 'light' : 'dark'} />;
}

/** Fade-through between screens; none at all when the phone asks for reduced motion. */
function ThemedStack({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reduced ? 'none' : 'fade',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      {children}
    </Stack>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    AtkinsonHyperlegible_400Regular,
    AtkinsonHyperlegible_700Bold,
    ...iconFont,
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
      <AppearanceProvider>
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
                  <ThemedBars />
                  <ThemedStack>
                    <Stack.Screen name="checkin" options={{ presentation: 'fullScreenModal' }} />
                    <Stack.Screen name="log" options={sheet} />
                    <Stack.Screen name="calendar" options={sheet} />
                    <Stack.Screen name="evidence" options={{ presentation: 'modal' }} />
                    <Stack.Screen name="summary" options={{ presentation: 'modal' }} />
                    <Stack.Screen name="reminders" options={{ presentation: 'modal' }} />
                    <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
                    <Stack.Screen name="feedback" options={{ presentation: 'modal' }} />
                    <Stack.Screen name="clinician" options={{ presentation: 'fullScreenModal' }} />
                  </ThemedStack>
                </PrivacyCover>
              </NotificationProvider>
            </LockProvider>
          </PlatformProvider>
        </CalendarProvider>
      </AppearanceProvider>
    </RepositoriesProvider>
  );
}
