import Constants from 'expo-constants';
import { useRouter } from 'expo-router';

import { SettingsScreen } from '@/features/settings';

export default function SettingsRoute() {
  const router = useRouter();
  return (
    <SettingsScreen
      version={Constants.expoConfig?.version ?? '1.0.0'}
      onOpenFeedback={() => router.push('/feedback')}
      onOpenReminders={() => router.push('/reminders')}
      onClose={() => router.back()}
      onErased={() => router.replace('/')}
    />
  );
}
