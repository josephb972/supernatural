import { useRouter } from 'expo-router';

import { FeedbackScreen } from '@/features/feedback';

export default function FeedbackRoute() {
  const router = useRouter();
  return <FeedbackScreen onClose={() => router.back()} />;
}
