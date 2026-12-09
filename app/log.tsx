import { useLocalSearchParams, useRouter } from 'expo-router';

import { PainLogScreen } from '@/features/pain';

export default function LogScreen() {
  const router = useRouter();
  const { simple, edit } = useLocalSearchParams<{ simple?: string; edit?: string }>();
  return (
    <PainLogScreen
      simple={simple === '1'}
      editId={edit || undefined}
      onClose={() => router.back()}
      onOpenEntry={(id) => router.push({ pathname: '/pain-entry', params: { id } })}
    />
  );
}
