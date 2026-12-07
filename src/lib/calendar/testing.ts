/** In-memory calendar for tests. Records every write so tests can prove her events are untouched. */
import type { CalendarAccess, CalendarEventLite, CalendarPort } from './port';

export interface FakeCalendar extends CalendarPort {
  /** Her own events (the test controls these). */
  own: CalendarEventLite[];
  /** Events Lumen wrote, by id. */
  lumen: Map<string, { calendarId: string; title: string; startAt: number; endAt: number }>;
  setAccess(a: CalendarAccess, afterPrompt?: CalendarAccess): void;
  calls: string[];
}

export function fakeCalendar(initial: CalendarAccess = 'granted'): FakeCalendar {
  let access = initial;
  let onPrompt: CalendarAccess = 'granted';
  let n = 0;
  const f: FakeCalendar = {
    own: [],
    lumen: new Map(),
    calls: [],
    setAccess(a, afterPrompt) {
      access = a;
      if (afterPrompt) onPrompt = afterPrompt;
    },
    async access() {
      return access;
    },
    async requestAccess() {
      f.calls.push('request');
      access = onPrompt;
      return access;
    },
    async listEvents(from, to) {
      f.calls.push('list');
      if (access !== 'granted') throw new Error('no access');
      return f.own.filter((e) => e.startAt >= from && e.startAt < to);
    },
    async ensureLumenCalendar() {
      f.calls.push('ensure');
      return 'lumen-cal';
    },
    async createLumenEvent(calendarId, e) {
      f.calls.push('create');
      const id = `lumen-ev-${++n}`;
      f.lumen.set(id, { calendarId, ...e });
      return id;
    },
    async updateLumenEvent(id, e) {
      f.calls.push('update');
      const cur = f.lumen.get(id);
      if (!cur) throw new Error('unknown event');
      f.lumen.set(id, { ...cur, ...e });
    },
    async deleteLumenEvent(id) {
      f.calls.push('delete');
      if (!f.lumen.delete(id)) throw new Error('unknown event');
    },
  };
  return f;
}
