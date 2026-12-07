import { useEffect, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { colors, Text } from '@/ui';

/**
 * Hides the app's contents whenever it is not in the foreground, so the phone's app switcher
 * (recent apps) never shows health information. The cover is opaque and shows only the name.
 */
export function PrivacyCover({ children }: { children: ReactNode }) {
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

const styles = StyleSheet.create({
  fill: { flex: 1 },
  cover: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
