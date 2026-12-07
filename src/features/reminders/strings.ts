/** All reminder copy in one place. Kind, optional, never guilt. */
export const reminderStrings = {
  title: 'Reminders',
  subtitle: 'Gentle and optional. Lumen never counts what you skip, and you can pause everything.',
  quiet: {
    heading: 'Quiet mode',
    on: (until: string) => `Reminders are paused ${until}.`,
    onForever: 'Reminders are paused until you turn them back on.',
    off: 'Reminders are on.',
    day1: 'Pause for 1 day',
    day3: 'Pause for 3 days',
    forever: 'Pause until I turn it back on',
    resume: 'Turn reminders back on',
  },
  limit: {
    heading: 'Daily limit',
    value: (n: number) => `${n} reminders a day at most`,
    less: 'Fewer reminders a day',
    more: 'More reminders a day',
    dropped: (n: number) =>
      `${n} reminder${n === 1 ? '' : 's'} over the daily limit ${n === 1 ? 'was' : 'were'} left out. You can raise the limit if you want them.`,
  },
  allow: 'Allow notifications',
  allowBody:
    'Lumen needs your permission to send reminders. You can say no and still use everything else.',
  denied:
    'Notifications are off for Lumen. You can turn them on in your phone’s settings whenever you like.',
  morning: { heading: 'Morning check-in nudge', label: 'A gentle nudge to check in' },
  evening: { heading: 'Evening prompt', label: 'An evening “how was today?”' },
  time: 'Time (24-hour, like 08:30)',
  badTime: 'Please use hours and minutes, like 08:30.',
  medication: {
    heading: 'Medication reminders',
    note: 'Lumen only reminds you and records what you tell it. It cannot advise on medication.',
    none: 'Add medication in your passport first.',
    add: 'Add a time',
    addFor: (name: string) => `Add a reminder time for ${name}`,
    remove: (name: string, t: string) => `Remove ${t} reminder for ${name}`,
    noTimes: 'No reminder times.',
    tooMany: 'That is the most times for one medication.',
  },
  flareNote: 'Flare mode is on, so only medication reminders are sent.',
} as const;
