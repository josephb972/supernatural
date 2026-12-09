import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { PlanScreen } from '@/features/plan';

export default function PlanRoute() {
  const router = useRouter();
  // Tabs stay mounted, so rebuild the plan every time this tab comes into view.
  const [token, setToken] = useState(0);
  useFocusEffect(useCallback(() => setToken((n) => n + 1), []));
  return (
    <PlanScreen
      refreshToken={token}
      onOpenCheckIn={() => router.navigate('/today')}
      onOpenCalendar={() => router.push('/calendar')}
    />
  );
}
