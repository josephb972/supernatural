/** Pilot feedback copy. Three short questions, all optional, never nagging. */
export const feedbackStrings = {
  title: 'Pilot feedback',
  intro:
    'Three quick questions, only if you feel like it. Skipping a day is completely fine. There is nothing to keep up and no reminder.',
  q1: {
    heading: '1. How did Lumen feel to use today?',
    labels: ['Very hard', 'Hard', 'Okay', 'Easy', 'Very easy'] as const,
    group: 'How it felt to use',
  },
  q2: { heading: '2. One thing that helped', label: 'What helped' },
  q3: { heading: '3. One thing that got in the way', label: 'What got in the way' },
  save: 'Save today’s feedback',
  saved: 'Saved. Thank you.',
  error: 'That did not save. Nothing is lost; you can try again.',
  earlier: 'Earlier days',
  none: 'Nothing saved yet.',
  shareHeading: 'Send it to the person running the pilot',
  shareBody:
    'This opens your phone’s share sheet with the text below. It only contains what you wrote here, but it may mention your health, so please read it first.',
  share: 'Share my feedback',
  shared: 'Opened the share sheet.',
  back: 'Close',
} as const;
