import { StyleSheet, View } from 'react-native';

import { CheckInScreen } from '@/features/checkin';
import { Button, colors } from '@/ui';

type Props = {
  onCheckedIn: () => void;
  onOpenReminders: () => void;
};

/** The Today tab: the check-in, with a quiet way to reach reminders. */
export function TodayScreen({ onCheckedIn, onOpenReminders }: Props) {
  return (
    <View style={styles.screen}>
      <CheckInScreen onDone={onCheckedIn} />
      <Button title="Reminders" variant="quiet" onPress={onOpenReminders} />
    </View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.background } });
