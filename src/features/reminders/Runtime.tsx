import { useEffect } from 'react';

import { useRepositories, useNow } from '@/lib/repositories';

import { useNotifications } from './context';
import { handleResponse, syncReminders } from './service';

/** Keeps the schedule fresh when the app opens and answers notification buttons. Renders nothing. */
export function ReminderRuntime() {
  const repos = useRepositories();
  const port = useNotifications();
  const now = useNow();

  useEffect(() => {
    if (!port) return;
    syncReminders(repos, port, now()).catch(() => {});
    return port.onResponse((r) => {
      handleResponse(repos, port, r, now()).catch(() => {});
    });
  }, [repos, port, now]);

  return null;
}
