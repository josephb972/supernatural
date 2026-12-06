import { StyleSheet, Text, View } from 'react-native';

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
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#F7F2EA' },
  title: { fontSize: 30, color: '#1E2A32', marginBottom: 8 },
  hint: { fontSize: 16, color: '#55616B' },
});
