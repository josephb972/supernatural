/** All Patterns copy in one place for review. Observations only, never medical claims. */
export const insightStrings = {
  title: 'What your body is telling you',
  subtitle: 'Lumen learns your patterns as you log. It notices; it never diagnoses.',
  rangeLabel: 'Time range',
  chartTitle: 'Pain and energy',
  legendPain: 'Pain, solid line',
  legendEnergy: 'Energy, dashed line',
  gapNote:
    'A gap means nothing was logged that day, not that there was no pain. Energy is drawn at twice its 1 to 5 score.',
  showNumbers: 'Show the numbers',
  hideNumbers: 'Hide the numbers',
  moodTitle: 'Mood',
  moodNone: 'Nothing logged yet.',
  moodScale: 'Mind score 1 (heavy) to 5 (bright). A dash means not logged.',
  noticedHeading: 'Lumen noticed',
  noticedNone:
    'Nothing to point out yet. Lumen needs about a week of entries before it notices anything, and there is no rush.',
  seeEntries: 'See the entries',
  seeEntriesLabel: (title: string) => `See the entries behind: ${title}`,
  empty:
    'Nothing to show yet. Log pain or answer a check-in and your patterns will start to appear here.',
  loadError: 'We could not load your patterns just now. Nothing is lost; you can try again.',
  retry: 'Try again',
  summaryNote:
    'These are observations from your own entries, not medical advice. Talk to your doctors about anything that worries you.',
  diary: 'Pain diary',
  diaryByPlace: 'Places over time',
  evidenceTitle: 'The entries behind this',
  evidenceNone: 'No entries found for these days.',
  checkInLine: (e: number, b: number, m: number, sleep: number | null) =>
    `Check-in: energy ${e} of 5, body ${b} of 5, mind ${m} of 5${sleep === null ? '' : `, sleep ${sleep} hours`}`,
  painLine: (time: string, where: string, strength: number, label: string) =>
    `${time}: ${where}, ${strength} of 10 (${label})`,
  back: 'Back',
  byPlace: {
    heading: 'Pain by place',
    intro:
      'Each pain is counted in days, from the day you first logged it until you said it had gone.',
    none: 'No pain in this time range.',
    episodes: (n: number) => (n === 1 ? '1 time' : `${n} times`),
    daysOf: (n: number) => (n === 1 ? '1 day' : `${n} days`),
    nowOpen: (day: number) => `Now: day ${day}, still there`,
    longest: (days: string) => `Longest: ${days}`,
    usual: (days: string) => `Usually lasts: ${days}`,
    usualNone: 'Usual length: none finished yet',
    peak: (n: number, label: string) => `Strongest: ${n} of 10 (${label})`,
    show: 'Show each time',
    hide: 'Hide',
    showLabel: (place: string) => `Show each time for ${place}`,
    hideLabel: (place: string) => `Hide the list for ${place}`,
    episodeLine: (from: string, to: string | null, days: string, peak: number) =>
      `${from} to ${to ?? 'now (still there)'}: ${days}, strongest ${peak} of 10`,
    dayLine: (n: number, strength: number, label: string) =>
      `Day ${n}: ${strength} of 10 (${label})`,
    noStrength: 'No strength logged',
    barLabel: (place: string, peak: number) => `${place}, strongest ${peak} of 10`,
  },
} as const;
