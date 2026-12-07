import * as Calendar from 'expo-calendar';

import { expoCalendarPort } from './expo';

jest.mock('expo-calendar', () => {
  const lumen = { id: 'lumen', title: 'Lumen', allowsModifications: true };
  const own = { id: 'own', title: 'Personal', allowsModifications: true };
  const created: unknown[] = [];
  const ev = { id: 'new-ev', update: jest.fn(), delete: jest.fn() };
  return {
    CalendarAccessLevel: { OWNER: 'owner' },
    getCalendarPermissions: jest.fn(async () => ({ status: 'undetermined' })),
    requestCalendarPermissions: jest.fn(async () => ({ status: 'granted' })),
    getDefaultCalendarSync: jest.fn(() => ({ source: { name: 'Default' } })),
    getCalendars: jest.fn(async () => [own, lumen]),
    listEvents: jest.fn(async () => [
      {
        id: 'e1',
        title: 'GP',
        startDate: '2026-12-06T14:00:00.000Z',
        endDate: new Date('2026-12-06T14:30:00.000Z'),
        allDay: false,
        notes: 'PRIVATE NOTES',
        location: 'PRIVATE PLACE',
        attendees: ['x'],
      },
    ]),
    createCalendar: jest.fn(async (d: unknown) => {
      created.push(d);
      return { id: 'made' };
    }),
    ExpoCalendar: { get: jest.fn(async () => ({ createEvent: jest.fn(async () => ev) })) },
    ExpoCalendarEvent: { get: jest.fn(async () => ev) },
    __created: created,
    __ev: ev,
  };
});

const mock = Calendar as unknown as {
  getCalendars: jest.Mock;
  listEvents: jest.Mock;
  createCalendar: jest.Mock;
  __ev: { update: jest.Mock; delete: jest.Mock };
};

describe('expoCalendarPort', () => {
  it('maps permission statuses', async () => {
    expect(await expoCalendarPort.access()).toBe('undetermined');
    expect(await expoCalendarPort.requestAccess()).toBe('granted');
  });

  it('reads only id, title and times, and never from the Lumen calendar', async () => {
    const events = await expoCalendarPort.listEvents(0, 1);
    expect(events).toEqual([
      {
        id: 'e1',
        title: 'GP',
        startAt: Date.parse('2026-12-06T14:00:00.000Z'),
        endAt: Date.parse('2026-12-06T14:30:00.000Z'),
        allDay: false,
      },
    ]);
    expect(JSON.stringify(events)).not.toMatch(/PRIVATE/);
    const queried = mock.listEvents.mock.calls[0][0] as { id: string }[];
    expect(queried.map((c) => c.id)).toEqual(['own']);
  });

  it('returns nothing when there are no calendars to read', async () => {
    mock.getCalendars.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    expect(await expoCalendarPort.listEvents(0, 1)).toEqual([]);
  });

  it('reuses the Lumen calendar when it exists, creates it when not', async () => {
    expect(await expoCalendarPort.ensureLumenCalendar()).toBe('lumen');
    mock.getCalendars.mockResolvedValueOnce([]);
    expect(await expoCalendarPort.ensureLumenCalendar()).toBe('made');
    expect(mock.createCalendar.mock.calls[0][0]).toMatchObject({
      title: 'Lumen',
      accessLevel: 'owner',
    });
  });

  it('writes, updates and deletes only through Lumen event handles', async () => {
    expect(
      await expoCalendarPort.createLumenEvent('lumen', { title: 'GP', startAt: 1, endAt: 2 }),
    ).toBe('new-ev');
    await expoCalendarPort.updateLumenEvent('new-ev', { startAt: 3, endAt: 4 });
    expect(mock.__ev.update).toHaveBeenCalledWith({ startDate: new Date(3), endDate: new Date(4) });
    await expoCalendarPort.deleteLumenEvent('new-ev');
    expect(mock.__ev.delete).toHaveBeenCalled();
  });
});
