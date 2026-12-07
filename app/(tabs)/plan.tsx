import { useRouter } from 'expo-router';

import { PlanScreen } from '@/features/plan';

export default function PlanRoute() {
  const router = useRouter();
  return (
    <PlanScreen
      onOpenCheckIn={() => router.push('/today')}
      onOpenCalendar={() => router.push('/calendar')}
    />
  );
}
