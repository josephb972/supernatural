import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { TodayScreen } from '@/features/today/TodayScreen';

export default function TodayRoute() {
  const router = useRouter();
  const [refreshKey, setRefreshKey] = useState(0);
  const first = useRef(true);
  // Reload when she comes back to this tab (after a check-in, a log or a plan change).
  useFocusEffect(
    useCallback(() => {
      if (first.current) first.current = false;
      else setRefreshKey((k) => k + 1);
    }, []),
  );
  return (
    <TodayScreen
      refreshKey={refreshKey}
      onCheckIn={() => router.push('/checkin')}
      onOpenPlan={() => router.navigate('/plan')}
      onOpenReminders={() => router.push('/reminders')}
      onOpenSettings={() => router.push('/settings')}
      onLogPain={(simple) => router.push(simple ? '/log?simple=1' : '/log')}
      onLogMood={() => router.push('/log?focus=mind')}
    />
  );
}
