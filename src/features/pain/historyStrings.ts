import type { Band, Direction } from './history';

/** Pain diary copy in one place for review. Observations only; nothing says why. */
export const historyStrings = {
  title: 'Pain diary',
  openDiary: 'Open your pain diary',
  diaryCardTitle: 'Pain diary',
  diaryCardBody: 'See, change or delete what you have logged.',
  seeInDiary: 'See it in your diary',
  logNew: 'Log pain',
  views: { diary: 'Entries', areas: 'By place', label: 'Diary view' },
  ranges: { label: 'Time range', '7d': '7 days', '30d': '30 days', '90d': '3 months' },
  week: {
    heading: 'This week',
    nothing: (weekday: string) => `${weekday}: nothing logged`,
    some: (weekday: string, worst: number, count: number) =>
      `${weekday}: worst ${worst} of 10, ${count} ${count === 1 ? 'entry' : 'entries'}`,
    note: 'A dashed circle means nothing was logged. It does not mean no pain.',
  },
  totals: (entries: number, days: number) =>
    `${entries} ${entries === 1 ? 'entry' : 'entries'} on ${days} ${days === 1 ? 'day' : 'days'}`,
  empty: 'No entries yet in this time. When you log pain it appears here.',
  emptyFiltered: 'Nothing matches these filters.',
  loadError: 'We could not load your entries. Nothing is lost; try again.',
  retry: 'Try again',
  filters: {
    heading: 'Filter',
    place: 'Place',
    feel: 'Feel',
    strength: 'Strength',
    clear: 'Show everything',
    bands: {
      mild: 'Mild (0–3)',
      moderate: 'Moderate (4–6)',
      severe: 'Severe (7–10)',
    } satisfies Record<Band, string>,
  },
  dayHeading: (label: string, count: number) =>
    `${label}, ${count} ${count === 1 ? 'entry' : 'entries'}`,
  row: {
    open: (time: string, where: string, strength: number, label: string) =>
      `${time}, ${where}, ${strength} of 10, ${label}. Open`,
    ongoing: 'still happening',
  },
  showOlder: 'Show older entries',
  areas: {
    intro:
      'What you logged for each place in this time, compared with the same length of time before.',
    none: 'No places logged in this time.',
    summary: (count: number, days: number, average: number, worst: number) =>
      `Logged ${count} ${count === 1 ? 'time' : 'times'} on ${days} ${days === 1 ? 'day' : 'days'}. Average ${average}, strongest ${worst} of 10.`,
    direction: {
      higher: (before) => `We noticed it was a bit higher than before (average ${before}).`,
      lower: (before) => `We noticed it was a bit lower than before (average ${before}).`,
      similar: (before) => `We noticed it was about the same as before (average ${before}).`,
      new: () => 'Nothing logged here in the time before.',
    } satisfies Record<Direction, (before: number | null) => string>,
    see: (place: string) => `See ${place} entries`,
    note: 'These are only what you logged. They do not say why, and they are not medical advice.',
  },
  detail: {
    title: 'Pain entry',
    stillThere: 'Still happening now',
    when: 'When',
    where: 'Where',
    strength: 'Strength',
    feel: 'Feel',
    duration: 'How long',
    triggers: 'Possible triggers',
    mind: 'Mind at the time',
    note: 'Note',
    none: 'Not recorded',
    overall: (v: number, label: string) => `${v} of 10, ${label}`,
    place: (name: string, v: number) => `${name}: ${v} of 10`,
    edit: 'Edit',
    delete: 'Delete',
    confirm: 'Delete this entry? This cannot be undone.',
    confirmYes: 'Yes, delete it',
    confirmNo: 'Keep it',
    deleteError: 'That did not delete. Nothing has changed; you can try again.',
    gone: 'That entry is no longer here.',
    back: 'Back',
  },
} as const;
