import { createContext, useContext, type ReactNode } from 'react';

import type { CalendarPort } from './port';

const Ctx = createContext<CalendarPort | null>(null);

/** Supplies the device calendar, or null when the platform has none (the app still works). */
export function CalendarProvider({
  port,
  children,
}: {
  port: CalendarPort | null;
  children: ReactNode;
}) {
  return <Ctx.Provider value={port}>{children}</Ctx.Provider>;
}

export function useCalendar(): CalendarPort | null {
  return useContext(Ctx);
}
