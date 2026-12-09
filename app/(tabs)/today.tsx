import { useRouter } from 'expo-router';

import { TodayScreen } from '@/features/today/TodayScreen';

export default function TodayRoute() {
  const router = useRouter();
  return (
    <TodayScreen
      onCheckedIn={() => router.push('/plan')}
      onOpenDiary={() => router.push('/pain-history')}
      onOpenReminders={() => router.push('/reminders')}
      onOpenSettings={() => router.push('/settings')}
      onLogPain={(simple) => router.push(simple ? '/log?simple=1' : '/log')}
    />
  );
}
