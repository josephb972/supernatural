import { useRouter } from 'expo-router';

import { PatternsScreen } from '@/features/insights';

export default function PatternsRoute() {
  const router = useRouter();
  return (
    <PatternsScreen
      onOpenDiary={(view) => router.push({ pathname: '/pain-history', params: { view } })}
      onOpenEvidence={(i) =>
        router.push({ pathname: '/evidence', params: { title: i.title, days: i.days.join(',') } })
      }
    />
  );
}
