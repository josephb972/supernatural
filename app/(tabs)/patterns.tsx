import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { PatternsScreen } from '@/features/insights';

export default function PatternsRoute() {
  const router = useRouter();
  // Tabs stay mounted, so read the latest entries every time this tab comes into view.
  const [token, setToken] = useState(0);
  useFocusEffect(useCallback(() => setToken((n) => n + 1), []));
  return (
    <PatternsScreen
      refreshToken={token}
      onOpenDiary={(view) => router.push({ pathname: '/pain-history', params: { view } })}
      onOpenEvidence={(i) =>
        router.push({ pathname: '/evidence', params: { title: i.title, days: i.days.join(',') } })
      }
    />
  );
}
