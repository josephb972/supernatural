/**
 * Crisis wording detection and local help lines.
 * Deliberately errs on the side of showing help: a calm notice on a false alarm costs little,
 * a missed one costs a lot. Detection runs on the device only and never blocks saving.
 */

const PATTERNS: RegExp[] = [
  /\bsuicid/i,
  /\bkill(ing)? myself\b/i, // not "killing me": a common way to describe pain
  /\bend(ing)? (my|this) life\b/i,
  /\bend it all\b/i,
  /\btake my own life\b/i,
  /\bwant(ed)? to die\b/i,
  /\bwish i (was|were) dead\b/i,
  /\bbetter off (dead|without me)\b/i,
  /\b(don'?t|do not|no longer) want to (be here|be alive|live|exist)\b/i,
  /\bno (reason|point) (to|in) (live|living|go on|going on)\b/i,
  /\bself[- ]?harm/i,
  /\b(hurt|harm|cut|injure|punish)(ing)? myself\b/i,
];

export function mentionsSelfHarm(text: string | null | undefined): boolean {
  if (!text) return false;
  return PATTERNS.some((p) => p.test(text));
}

export interface HelpLines {
  /** Spoken/dial form of the local emergency number. */
  emergencyNumber: string;
  /** Short name for the emergency number, e.g. "999". */
  emergencyLabel: string;
  /** A crisis or listening line, when we know a reliable one for the country. */
  crisisLine: { name: string; number: string } | null;
}

const TABLE: Record<string, HelpLines> = {
  GB: {
    emergencyNumber: '999',
    emergencyLabel: '999',
    crisisLine: { name: 'Samaritans', number: '116123' },
  },
  IE: {
    emergencyNumber: '999',
    emergencyLabel: '999',
    crisisLine: { name: 'Samaritans', number: '116123' },
  },
  US: {
    emergencyNumber: '911',
    emergencyLabel: '911',
    crisisLine: { name: '988 Suicide & Crisis Lifeline', number: '988' },
  },
  CA: {
    emergencyNumber: '911',
    emergencyLabel: '911',
    crisisLine: { name: '988 Suicide Crisis Helpline', number: '988' },
  },
  AU: {
    emergencyNumber: '000',
    emergencyLabel: '000',
    crisisLine: { name: 'Lifeline', number: '131114' },
  },
  NZ: {
    emergencyNumber: '111',
    emergencyLabel: '111',
    crisisLine: { name: 'Need to talk? 1737', number: '1737' },
  },
};

/** Used when the country is unknown: 112 reaches emergency services across the EU and on most mobile networks. */
const FALLBACK: HelpLines = { emergencyNumber: '112', emergencyLabel: '112', crisisLine: null };

export function helpLinesFor(countryCode: string | null | undefined): HelpLines {
  return (countryCode && TABLE[countryCode.toUpperCase()]) || FALLBACK;
}

/** Spoken-friendly digits, e.g. "116 123". */
export function spaceNumber(n: string): string {
  return n.length === 6 ? `${n.slice(0, 3)} ${n.slice(3)}` : n;
}
