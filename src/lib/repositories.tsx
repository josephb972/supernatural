import { createContext, useContext, type ReactNode } from 'react';

import type { Repositories } from '@/db';
import type { DayString } from '@/db/models';
import { localDay } from '@/lib/dates';

interface Value {
  repos: Repositories;
  /** Current time in epoch ms. Injected so tests are deterministic. */
  now: () => number;
}

const Ctx = createContext<Value | null>(null);

export function RepositoriesProvider({
  repos,
  now = Date.now,
  children,
}: {
  repos: Repositories;
  now?: () => number;
  children: ReactNode;
}) {
  return <Ctx.Provider value={{ repos, now }}>{children}</Ctx.Provider>;
}

function useCtx(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error('RepositoriesProvider is missing');
  return v;
}

export function useRepositories(): Repositories {
  return useCtx().repos;
}

export function useNow(): () => number {
  return useCtx().now;
}

/** Today's local day string, read once per render. */
export function useToday(): DayString {
  return localDay(useCtx().now());
}
