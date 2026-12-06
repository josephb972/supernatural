import { useRouter } from 'expo-router';

import { PainLogScreen } from '@/features/pain';

export default function LogScreen() {
  const router = useRouter();
  return <PainLogScreen onClose={() => router.back()} />;
}
