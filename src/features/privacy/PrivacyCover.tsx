import { useEffect, useState, type ReactNode } from 'react';
import { AppState, View } from 'react-native';

import { Text, makeStyles } from '@/ui';

/**
 * Hides the app's contents whenever it is not in the foreground, so the phone's app switcher
 * (recent apps) never shows health information. The cover is opaque and shows only the name.
 */
export function PrivacyCover({ children }: { children: ReactNode }) {
  const styles = useStyles();
  const [active, setActive] = useState(
    AppState.currentState === 'active' || AppState.currentState == null,
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub?.remove();
  }, []);

  return (
    <View style={styles.fill}>
      {children}
      {!active && (
        <View
          style={styles.cover}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          testID="privacy-cover"
        >
          <Text size="title" bold tone="teal">
            Lumen
          </Text>
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  fill: { flex: 1 },
  cover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: c.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
