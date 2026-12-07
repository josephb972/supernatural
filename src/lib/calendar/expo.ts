/** expo-calendar adapter. Reads only id, title and times; writes only to the "Lumen" calendar. */
import * as Calendar from 'expo-calendar';
import { Platform } from 'react-native';

import { colors } from '@/ui/tokens';

import type { CalendarAccess, CalendarEventLite, CalendarPort } from './port';

export const LUMEN_CALENDAR_TITLE = 'Lumen';
export const GENERIC_TITLE = 'Moved by Lumen';

/** On-device sources only: `isLocalAccount` (Android) or a local source type (iOS). */
export const isLocalSource = (
  s: { isLocalAccount?: boolean; type?: string } | undefined,
): boolean => !!s && (s.isLocalAccount === true || String(s.type).toLowerCase() === 'local');

const toAccess = (status: string): CalendarAccess =>
  status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined';

const ms = (d: string | Date) => new Date(d).getTime();

async function findLumen(): Promise<Calendar.ExpoCalendar | undefined> {
  const all = await Calendar.getCalendars();
  return all.find((c) => c.title === LUMEN_CALENDAR_TITLE && c.allowsModifications);
}

export const expoCalendarPort: CalendarPort = {
  async access() {
    return toAccess((await Calendar.getCalendarPermissions()).status);
  },
  async requestAccess() {
    return toAccess((await Calendar.requestCalendarPermissions()).status);
  },

  async listEvents(from, to) {
    const lumen = await findLumen();
    const cals = (await Calendar.getCalendars()).filter((c) => c.id !== lumen?.id);
    if (cals.length === 0) return [];
    const events = await Calendar.listEvents(cals, new Date(from), new Date(to));
    // Pick only what the plan needs; nothing else leaves this function.
    return events.map((e): CalendarEventLite => ({
      id: e.id,
      title: e.title,
      startAt: ms(e.startDate),
      endAt: ms(e.endDate),
      allDay: e.allDay,
    }));
  },

  async ensureLumenCalendar() {
    const existing = await findLumen();
    if (existing) return existing.id;
    // Prefer a source that stays on the phone, so event titles are not uploaded to a cloud account.
    const localSource = Calendar.getSourcesSync().find((x) => isLocalSource(x));
    const source =
      localSource ??
      (Platform.OS === 'ios'
        ? Calendar.getDefaultCalendarSync().source
        : { isLocalAccount: true, name: LUMEN_CALENDAR_TITLE, type: 'LOCAL' });
    const created = await Calendar.createCalendar({
      title: LUMEN_CALENDAR_TITLE,
      name: LUMEN_CALENDAR_TITLE,
      color: colors.teal,
      source: source as Calendar.Source,
      ownerAccount: LUMEN_CALENDAR_TITLE,
      accessLevel: Calendar.CalendarAccessLevel.OWNER,
    });
    return created.id;
  },

  async createLumenEvent(calendarId, e) {
    const cal = await Calendar.ExpoCalendar.get(calendarId);
    // A calendar kept in a cloud account (iCloud, Google) would upload the title, so only keep the
    // real title when the Lumen calendar is stored on the phone itself.
    const local = isLocalSource(cal.source);
    const ev = await cal.createEvent({
      title: local ? e.title : GENERIC_TITLE,
      startDate: new Date(e.startAt),
      endDate: new Date(e.endAt),
    });
    return ev.id;
  },

  async updateLumenEvent(eventId, e) {
    const ev = await Calendar.ExpoCalendarEvent.get(eventId);
    await ev.update({ startDate: new Date(e.startAt), endDate: new Date(e.endAt) });
  },

  async deleteLumenEvent(eventId) {
    const ev = await Calendar.ExpoCalendarEvent.get(eventId);
    await ev.delete();
  },
};
