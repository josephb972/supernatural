import { useRouter } from 'expo-router';

import { PlaceholderScreen } from '@/lib/placeholder-screen';
import { Button } from '@/ui';

export default function LogScreen() {
  const router = useRouter();
  return (
    <>
      <PlaceholderScreen title="Log pain" hint="The 30-second pain log arrives in Prompt 3.2." />
      <Button title="Close" variant="quiet" onPress={() => router.back()} />
    </>
  );
}
