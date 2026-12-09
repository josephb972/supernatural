/** All plan-screen copy in one place for review. Kind, short, no guilt. */
export const planStrings = {
  title: 'Your plan for today',
  subtitle: (modeName: string) => `Rebuilt for a ${modeName.toLowerCase()}.`,
  modeSwitch: 'Day mode',
  budget: 'Energy budget',
  budgetValue: (used: number, budget: number) => `${used} of ${budget} points planned`,
  reserve: (n: number) => `${n} points kept in reserve for tomorrow`,
  whyHeading: 'Why this plan',
  today: 'Today',
  empty: 'Nothing is planned yet. Rest blocks and your calendar items will appear here.',
  anytime: 'Anytime',
  points: (n: number) => (n === 1 ? '1 pt' : `${n} pts`),
  wasPoints: (n: number) => `was ${n}`,
  movedHeading: 'Moved, not lost',
  movedTo: (day: string, time: string | null) => (time ? `${day}, ${time}` : day),
  undo: 'Undo',
  undoLabel: (title: string) => `Undo move of ${title}`,
  undone: (title: string) => `${title} is back on today. It stays unless you move it.`,
  lighten: 'Feeling worse? Lighten the rest of today',
  lightenHint: 'Re-plans only the hours still ahead. Earlier items stay as they are.',
  lightest: 'This is already the lightest plan. Everything flexible has been moved, not lost.',
  noCheckIn: 'Your plan is built from your check-in. It takes three taps.',
  openCheckIn: 'Open today’s check-in',
  loadError: 'We could not build the plan just now. Nothing is lost; you can try again.',
  retry: 'Try again',
  notes: 'Worth knowing',
  step: (n: number) => `Step ${n}`,
  orderHint: 'Items run in this order. There is no clock to chase.',
  demandHeading: 'Energy by kind of effort',
  demandUse: (name: string, used: number, pool: number) => `${name}: ${used} of ${pool} points`,
  demandOver: (n: number) => `${n} over`,
  demandSplit: (physicalMore: boolean, mindMore: boolean) =>
    physicalMore && !mindMore
      ? 'Your body has more to give than your mind today, so physical tasks get more points.'
      : mindMore && !physicalMore
        ? 'Your mind has more to give than your body today, so attention and emotional tasks get more points.'
        : 'Body and mind feel about the same today, so points are shared evenly.',
  noCheckInTitle: 'No check-in yet today',
  done: 'Done',
  doneLabel: (title: string) => `Done: ${title}`,
  doneNote: 'Done',
  now: 'Now',
  nowLabel: (time: string) => `Now, ${time}`,
  movedHide: 'Hide moved items',
  movedShow: 'Show moved items',
  movedCount: (n: number) => (n === 1 ? '1 item moved' : `${n} items moved`),
  logPain: 'Log pain',
  demandNames: { physical: 'Physical', attention: 'Attention', emotional: 'Emotional' },
} as const;

export const calendarStrings = {
  title: 'Bring in your calendar?',
  optional: 'This is optional. Lumen works fine without it.',
  points: [
    {
      heading: 'What Lumen reads',
      body: 'The titles and times of today’s events, only to plan your day. Never notes, places or guests.',
    },
    {
      heading: 'What Lumen keeps',
      body: 'On your phone only: each event’s title and time. Nothing is sent anywhere.',
    },
    {
      heading: 'What Lumen changes',
      body: 'Nothing of yours. If a lighter plan moves an event, Lumen puts a copy in its own separate “Lumen” calendar. Your own events are never edited or deleted.',
    },
  ],
  allow: 'Allow calendar access',
  notNow: 'Not now',
  done: 'Done',
  result: {
    allowed: 'Connected. Your events will appear in your plan.',
    declined:
      'That is okay. Lumen works without it: you can add things by hand, and change this any time in your phone’s settings.',
    unavailable: 'This device has no calendar Lumen can use. You can add things by hand.',
    error:
      'We could not reach your calendar just now. Nothing was changed. You can try again later.',
  },
  card: 'Bring your calendar into the plan, or add things by hand.',
  connect: 'Connect your calendar',
  revoked: 'Calendar access is off in your phone’s settings, so only items you added show here.',
  failed: 'We could not reach your calendar just now. Your plan still works.',
} as const;

export const addItemStrings = {
  open: 'Add something to today',
  heading: 'Add to today',
  titleLabel: 'What is it?',
  titlePlaceholder: 'For example: Short walk',
  effortLabel: 'How much effort',
  effortHint: 'How much energy it takes you.',
  demandLabel: 'What kind of effort is it?',
  demandOptions: {
    physical: { label: 'Physically demanding', hint: 'Moving, lifting, cooking, walking' },
    attention: { label: 'Attention demanding', hint: 'Focus, admin, phone calls, thinking' },
    emotional: { label: 'Emotionally demanding', hint: 'Hard conversations, people, worries' },
    rest: { label: 'Rest or easy', hint: 'Costs nothing' },
  },
  effort: { light: 'Light', medium: 'Medium', heavy: 'Heavy', veryHeavy: 'Very heavy' },
  essential: 'It needs to happen today',
  add: 'Add to today',
  cancel: 'Cancel',
  needTitle: 'Give it a short name, then add it.',
  error: 'That did not save. Nothing is lost; you can try again.',
} as const;
