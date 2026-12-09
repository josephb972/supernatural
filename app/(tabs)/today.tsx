import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { TodayScreen } from '@/features/today/TodayScreen';

export default function TodayRoute() {
  const router = useRouter();
  const [token, setToken] = useState(0);
  useFocusEffect(useCallback(() => setToken((n) => n + 1), []));
  return (
    <TodayScreen
      refreshToken={token}
      onCheckedIn={() => router.navigate('/plan')}
      onOpenDiary={() => router.push('/pain-history')}
      onOpenReminders={() => router.push('/reminders')}
      onOpenSettings={() => router.push('/settings')}
      onLogPain={(simple) => router.push(simple ? '/log?simple=1' : '/log')}
    />
  );
}
