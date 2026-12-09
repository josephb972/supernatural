import { useLocalSearchParams, useRouter } from 'expo-router';

import { PainLogScreen } from '@/features/pain';

export default function LogScreen() {
  const router = useRouter();
  const { simple, focus } = useLocalSearchParams<{ simple?: string; focus?: string }>();
  return (
    <PainLogScreen
      simple={simple === '1'}
      detailsOpen={focus === 'mind'}
      onClose={() => router.back()}
    />
  );
}
