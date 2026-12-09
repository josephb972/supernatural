import { useRouter } from 'expo-router';

import { CheckInScreen } from '@/features/checkin';

export default function CheckInRoute() {
  const router = useRouter();
  return (
    <CheckInScreen
      onClose={() => router.back()}
      onDone={() => {
        router.back();
        router.navigate('/plan');
      }}
    />
  );
}
