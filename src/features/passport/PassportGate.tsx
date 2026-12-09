import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { usePreventScreenCapture } from 'expo-screen-capture';

import { Button, space, Text, makeStyles } from '@/ui';

import { useLock } from './LockProvider';
import { passportStrings as t } from './strings';

/** Shows its children only when the passport is unlocked. Asks once on arrival, then on request. */
export function PassportGate({ children }: { children: ReactNode }) {
  const styles = useStyles();
  const { status, unlock } = useLock();
  const [message, setMessage] = useState<string | null>(null);
  const asked = useRef(false);

  async function tryUnlock() {
    const ok = await unlock();
    setMessage(ok ? null : t.lock.notUnlocked);
  }

  useEffect(() => {
    if (status === 'locked' && !asked.current) {
      asked.current = true;
      void tryUnlock();
    }
    if (status === 'open') asked.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  if (status === 'open') return <Protected>{children}</Protected>;
  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" size="title" bold>
        {t.lock.title}
      </Text>
      <Text tone="muted">{status === 'checking' ? t.lock.checking : t.lock.body}</Text>
      {message && (
        <Text accessibilityRole="alert" bold tone="teal">
          {message}
        </Text>
      )}
      {status === 'locked' && <Button title={t.lock.unlock} onPress={() => void tryUnlock()} />}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  screen: {
    flex: 1,
    backgroundColor: c.background,
    padding: space.xxl,
    gap: space.lg,
    justifyContent: 'center',
  },
}));

/** While health details are on screen, block screenshots and screen recording (Android) and hide them from the app switcher. */
function Protected({ children }: { children: ReactNode }) {
  usePreventScreenCapture('lumen-passport');
  return <>{children}</>;
}
