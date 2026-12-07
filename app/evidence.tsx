import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';

import { EvidenceScreen } from '@/features/insights';
import { isDayString } from '@/lib/dates';

export default function EvidenceRoute() {
  const router = useRouter();
  const p = useLocalSearchParams<{ title?: string; days?: string }>();
  const days = useMemo(() => (p.days ?? '').split(',').filter(isDayString), [p.days]);
  return <EvidenceScreen title={p.title ?? ''} days={days} onClose={() => router.back()} />;
}
