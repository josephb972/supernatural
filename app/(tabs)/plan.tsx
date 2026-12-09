import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { PlanScreen } from '@/features/plan';
import { Fab } from '@/ui';

export default function PlanRoute() {
  const router = useRouter();
  return (
    <View style={{ flex: 1 }}>
      <PlanScreen
        onOpenCheckIn={() => router.push('/checkin')}
        onOpenCalendar={() => router.push('/calendar')}
      />
      <Fab label="Log pain" onPress={() => router.push('/log')} />
    </View>
  );
}
