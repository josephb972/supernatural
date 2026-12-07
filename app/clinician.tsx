import { useRouter } from 'expo-router';

import { ClinicianScreen, PassportGate } from '@/features/passport';

export default function ClinicianRoute() {
  const router = useRouter();
  return (
    <PassportGate>
      <ClinicianScreen onClose={() => router.back()} />
    </PassportGate>
  );
}
