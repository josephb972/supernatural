import { useRouter } from 'expo-router';

import { PatternsScreen } from '@/features/insights';

export default function PatternsRoute() {
  const router = useRouter();
  return (
    <PatternsScreen
      onOpenEvidence={(i) =>
        router.push({ pathname: '/evidence', params: { title: i.title, days: i.days.join(',') } })
      }
      onLogPain={() => router.push('/log')}
      onCheckIn={() => router.push('/checkin')}
    />
  );
}
