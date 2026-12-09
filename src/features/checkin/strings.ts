/** All check-in copy in one place for review. Kind, short, no guilt. */
export const checkInStrings = {
  title: 'How are you today?',
  already: 'You checked in earlier. You can change your answers any time.',
  subtitle: 'One question at a time. Skip anything you like.',
  stepOf: (n: number, total: number) => `${n} of ${total}`,
  stepLabel: (n: number, total: number, title: string) => `Question ${n} of ${total}: ${title}`,
  scoreOf: (n: number) => `${n} of 5`,
  startingNote: 'Starts at a middle answer. Change it, or skip to keep it.',
  rows: {
    energy: {
      title: 'Energy',
      hint: 'How much fuel is in the tank?',
      labels: ['Empty', 'Low', 'Okay', 'Good', 'Full'],
    },
    body: {
      title: 'Body',
      hint: 'Pain, stiffness, fatigue',
      labels: ['Flare', 'Sore', 'Okay', 'Good', 'Great'],
    },
    mind: {
      title: 'Mind',
      hint: 'Mood, anxiety, focus',
      labels: ['Heavy', 'Low', 'Okay', 'Steady', 'Bright'],
    },
  },
  summaryHeading: 'Today looks like',
  points: (n: number) => `${n} energy points`,
  next: 'Next',
  back: 'Back',
  skip: 'Skip',
  skipLabel: 'Skip this question',
  skipAndBuild: 'Skip and build my day',
  build: 'Build my day',
  update: 'Update my day',
  flare: 'In a flare? Skip questions, just plan rest',
  saveError: 'That did not save. Nothing is lost; you can try again.',
  loadError: 'We could not open today’s answers. You can still answer again.',
} as const;
