import { createContext, useContext, type ReactNode } from 'react';

import type { NotificationPort } from './ports';

const Ctx = createContext<NotificationPort | null>(null);

export function NotificationProvider({
  port,
  children,
}: {
  port: NotificationPort | null;
  children: ReactNode;
}) {
  return <Ctx.Provider value={port}>{children}</Ctx.Provider>;
}

export const useNotifications = () => useContext(Ctx);
