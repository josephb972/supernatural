import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { PainEntryScreen } from '@/features/pain';

export default function PainEntryRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [reloadKey, setReloadKey] = useState(0);
  useFocusEffect(useCallback(() => setReloadKey((k) => k + 1), []));
  return (
    <PainEntryScreen
      id={id ?? ''}
      reloadKey={reloadKey}
      onClose={() => router.back()}
      onEdit={(entryId) => router.push({ pathname: '/log', params: { edit: entryId } })}
    />
  );
}
