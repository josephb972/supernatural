/** Flare-mode copy. Short, calm, nothing to read twice. */
export const flareStrings = {
  switchLabel: 'Flare mode',
  switchHint: 'Fewer things on screen, and only medication reminders.',
  on: 'Flare mode is on. Be gentle with yourself. Nothing else is needed.',
  offer: {
    heading: 'Would flare mode help?',
    body: 'The last two days look hard. Flare mode keeps only what you need on screen. It is entirely up to you.',
    yes: 'Turn on flare mode',
    no: 'Not now',
  },
  buttons: {
    pain: 'Log pain',
    medication: 'Take medication',
    rest: 'Rest timer',
    breathe: 'Breathing exercise',
  },
  medication: {
    heading: 'Which medication?',
    none: 'No medication in your passport yet. You can add it when you feel up to it.',
    taken: (name: string) => `I took ${name}`,
    recorded: (name: string) => `Noted: ${name}. Lumen only records it.`,
    note: 'Lumen records what you tell it. It cannot advise on medication.',
    error: 'That did not save. Nothing is lost; you can try again.',
    back: 'Back',
  },
  rest: {
    heading: 'Rest timer',
    choose: 'How long?',
    minutes: (n: number) => `${n} minutes`,
    start: 'Start',
    stop: 'Stop',
    left: (t: string) => `${t} left`,
    done: 'Time to gently come back, or keep resting. Either is fine.',
    back: 'Back',
  },
  breathe: {
    heading: 'Breathing',
    start: 'Start',
    stop: 'Stop',
    intro: 'In for 4, out for 6. Follow the words. Stop whenever you like.',
    back: 'Back',
  },
  help: {
    heading: 'When to seek urgent help',
    intro: (n: string) =>
      `Call ${n} if you have chest pain or pressure that does not ease, trouble breathing, sudden weakness, confusion or trouble speaking, a severe allergic reaction, or heavy bleeding.`,
    unsure:
      'If you are not sure, it is okay to call. This is general information, not a diagnosis.',
    crisis:
      'If you are thinking of hurting yourself, please call or text a crisis line now. You deserve support.',
    call: (n: string) => `Call ${n}`,
    contact: (name: string) => `Call ${name}`,
    contactHeading: 'Your emergency contact',
    noContact: 'No emergency contact yet. You can add one in your passport.',
  },
  exit: 'Leave flare mode',
} as const;
