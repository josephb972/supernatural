import { useRouter } from 'expo-router';

import { PlanScreen } from '@/features/plan';

export default function PlanRoute() {
  const router = useRouter();
  return (
    <PlanScreen
      onOpenCheckIn={() => router.push('/checkin')}
      onOpenCalendar={() => router.push('/calendar')}
      onLogPain={() => router.push('/log')}
    />
  );
}
