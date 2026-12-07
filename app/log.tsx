import { useLocalSearchParams, useRouter } from 'expo-router';

import { PainLogScreen } from '@/features/pain';

export default function LogScreen() {
  const router = useRouter();
  const { simple } = useLocalSearchParams<{ simple?: string }>();
  return <PainLogScreen simple={simple === '1'} onClose={() => router.back()} />;
}
