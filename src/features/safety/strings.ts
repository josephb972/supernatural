/** Crisis-support copy. Calm, non-judgemental, never alarming. */
export const crisisStrings = {
  heading: 'You are not alone',
  body: 'It sounds like things may feel very heavy right now. Whatever you wrote is saved and nothing is wrong with writing it. If you might hurt yourself, please reach out to someone now.',
  emergency: (label: string) => `If you are in danger, call ${label} now.`,
  callEmergency: (label: string) => `Call ${label}`,
  callContact: (name: string) => `Call ${name}`,
  callLine: (name: string) => `Call ${name}`,
  otherCountries: 'To find a helpline in your country, visit findahelpline.com.',
} as const;
