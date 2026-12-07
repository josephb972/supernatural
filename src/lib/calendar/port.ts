/**
 * What Lumen needs from a device calendar. Deliberately tiny: titles and times only.
 * Event notes, locations, attendees and links are never read.
 */
export type CalendarAccess = 'granted' | 'denied' | 'undetermined';

export interface CalendarEventLite {
  id: string;
  title: string;
  /** Epoch ms. */
  startAt: number;
  endAt: number;
  allDay: boolean;
}

export interface CalendarPort {
  access(): Promise<CalendarAccess>;
  /** Shows the system permission prompt. Call only after our own explainer. */
  requestAccess(): Promise<CalendarAccess>;
  /** Events from her own calendars (never from Lumen's calendar), titles and times only. */
  listEvents(from: number, to: number): Promise<CalendarEventLite[]>;
  /** The id of the separate "Lumen" calendar, creating it if needed. */
  ensureLumenCalendar(): Promise<string>;
  /** Writes into the Lumen calendar only. Returns the new event id. */
  createLumenEvent(
    calendarId: string,
    e: { title: string; startAt: number; endAt: number },
  ): Promise<string>;
  updateLumenEvent(eventId: string, e: { startAt: number; endAt: number }): Promise<void>;
  /** Deletes an event Lumen created. Never used on her own events. */
  deleteLumenEvent(eventId: string): Promise<void>;
}
