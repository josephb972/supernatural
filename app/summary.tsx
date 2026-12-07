import { useRouter } from 'expo-router';

import { PassportGate, SummaryScreen } from '@/features/passport';

export default function SummaryRoute() {
  const router = useRouter();
  return (
    <PassportGate>
      <SummaryScreen onClose={() => router.back()} />
    </PassportGate>
  );
}
