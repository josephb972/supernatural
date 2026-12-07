import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/lib/platform/context';
import { useRepositories } from '@/lib/repositories';

import { getLockEnabled } from './data';
import { passportStrings as t } from './strings';

export type LockStatus = 'checking' | 'open' | 'locked';

interface Value {
  status: LockStatus;
  /** The lock is on but this phone has no screen lock, so it cannot work. */
  unavailable: boolean;
  /** Asks for biometrics. Resolves true when unlocked. */
  unlock: () => Promise<boolean>;
  /** Re-reads the setting (after she turns the lock on or off). */
  /** `stayOpen` keeps it unlocked: she has just turned the lock on herself. */
  refresh: (stayOpen?: boolean) => Promise<void>;
}

const Ctx = createContext<Value | null>(null);

/**
 * Holds whether the passport is unlocked. It locks again when the app goes to the background.
 * If the lock is on but the phone has no screen lock, the passport stays open (with a note):
 * locking her out of her own data would be worse than not locking.
 */
export function LockProvider({ children }: { children: ReactNode }) {
  const repos = useRepositories();
  const auth = useAuth();
  const [status, setStatus] = useState<LockStatus>('checking');
  const [unavailable, setUnavailable] = useState(false);
  const enabled = useRef(true);

  const refresh = useCallback(
    async (stayOpen = false) => {
      try {
        enabled.current = await getLockEnabled(repos);
        const can = auth ? await auth.available() : false;
        setUnavailable(enabled.current && !can);
        setStatus(!enabled.current || !can || stayOpen ? 'open' : 'locked');
      } catch {
        // If we cannot even read the setting, stay locked rather than open.
        setStatus('locked');
      }
    },
    [repos, auth],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background' && enabled.current && !unavailable) setStatus('locked');
    });
    return () => sub?.remove();
  }, [unavailable]);

  const unlock = useCallback(async () => {
    if (!auth) return false;
    try {
      const ok = await auth.authenticate(t.lock.reason);
      if (ok) setStatus('open');
      return ok;
    } catch {
      return false;
    }
  }, [auth]);

  return <Ctx.Provider value={{ status, unavailable, unlock, refresh }}>{children}</Ctx.Provider>;
}

export function useLock(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error('LockProvider is missing');
  return v;
}
