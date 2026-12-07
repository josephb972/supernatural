import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/ui/tokens';

type Props = { title: string; hint: string };

// Temporary shared placeholder until each feature screen is built.
export function PlaceholderScreen({ title, hint }: Props) {
  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.hint}>{hint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: colors.background },
  title: { fontSize: 30, color: colors.ink, marginBottom: 8 },
  hint: { fontSize: 16, color: colors.muted },
});
