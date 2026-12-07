import { useRouter } from 'expo-router';

import { CalendarExplainerScreen } from '@/features/plan/CalendarExplainerScreen';

export default function CalendarRoute() {
  const router = useRouter();
  return <CalendarExplainerScreen onDone={() => router.back()} />;
}
