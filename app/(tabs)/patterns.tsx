import { useRouter } from 'expo-router';

import { View } from 'react-native';

import { PatternsScreen } from '@/features/insights';
import { Fab } from '@/ui';

export default function PatternsRoute() {
  const router = useRouter();
  return (
    <View style={{ flex: 1 }}>
      <PatternsScreen
        onOpenEvidence={(i) =>
          router.push({ pathname: '/evidence', params: { title: i.title, days: i.days.join(',') } })
        }
      />
      <Fab label="Log pain" onPress={() => router.push('/log')} />
    </View>
  );
}
