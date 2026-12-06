import { useRouter } from 'expo-router';

import { CheckInScreen } from '@/features/checkin';

export default function TodayScreen() {
  const router = useRouter();
  return <CheckInScreen onDone={() => router.push('/plan')} />;
}
