import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { PainHistoryScreen } from '@/features/pain';

export default function PainHistoryRoute() {
  const router = useRouter();
  const { view } = useLocalSearchParams<{ view?: string }>();
  const [reloadKey, setReloadKey] = useState(0);
  useFocusEffect(useCallback(() => setReloadKey((k) => k + 1), []));
  return (
    <PainHistoryScreen
      initialView={view === 'areas' ? 'areas' : 'diary'}
      reloadKey={reloadKey}
      onLog={() => router.push('/log')}
      onOpenEntry={(id) => router.push({ pathname: '/pain-entry', params: { id } })}
    />
  );
}
