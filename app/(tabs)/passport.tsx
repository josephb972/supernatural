import { useRouter } from 'expo-router';

import { PassportGate, PassportScreen } from '@/features/passport';

export default function PassportRoute() {
  const router = useRouter();
  return (
    <PassportGate>
      <PassportScreen
        onShare={() => router.push('/summary')}
        onClinician={() => router.push('/clinician')}
      />
    </PassportGate>
  );
}
