/** Domain types and vocabularies. Vocabularies are TypeScript unions, not SQL constraints. */

export const PAIN_TYPES = [
  'burning',
  'aching',
  'stabbing',
  'throbbing',
  'tingling',
  'pressure',
  'cramping',
  'numb',
] as const;
export type PainType = (typeof PAIN_TYPES)[number];

export const PAIN_TRIGGERS = [
  'poor_sleep',
  'stress',
  'weather',
  'activity',
  'hormones',
  'food',
  'not_sure',
] as const;
export type PainTrigger = (typeof PAIN_TRIGGERS)[number];

export const DURATION_KINDS = [
  'just_now',
  'an_hour',
  'few_hours',
  'all_day',
  'on_and_off',
] as const;
export type DurationKind = (typeof DURATION_KINDS)[number];

/**
 * Body regions are `<part>_<side>` or `<part>` codes; the body map and list share this vocabulary.
 * Codes are only ever added, never renamed or removed, so entries and exports made by older
 * versions stay valid (see LEGACY_REGIONS). Left and right are the person's own.
 */
export const BODY_REGIONS = [
  'head',
  'neck',
  'jaw',
  'shoulder_left',
  'shoulder_right',
  'upper_back',
  'lower_back',
  'chest',
  'abdomen',
  'arm_left',
  'arm_right',
  'hand_left',
  'hand_right',
  'hip_left',
  'hip_right',
  'thigh_left',
  'thigh_right',
  'knee_left',
  'knee_right',
  'leg_left',
  'leg_right',
  'ankle_left',
  'ankle_right',
  'foot_left',
  'foot_right',
  // Finer regions (added after the first version).
  'chest_left',
  'chest_right',
  'pelvis',
  'ribs_left',
  'ribs_right',
  'wrist_left',
  'wrist_right',
  'upper_arm_left',
  'upper_arm_right',
  'elbow_left',
  'elbow_right',
  'forearm_left',
  'forearm_right',
  'buttock_left',
  'buttock_right',
  'hamstring_left',
  'hamstring_right',
  'shin_left',
  'shin_right',
  'calf_left',
  'calf_right',
] as const;
export type BodyRegion = (typeof BODY_REGIONS)[number];

/**
 * Broad regions from the first version. Old entries still use them, so they stay valid and keep
 * their labels, but the map and the list no longer offer them: the finer regions replace them.
 */
export const LEGACY_REGIONS = [
  'chest',
  'arm_left',
  'arm_right',
  'leg_left',
  'leg_right',
] as const satisfies readonly BodyRegion[];

/** The regions the map and list offer today. */
export const OFFERED_REGIONS: readonly BodyRegion[] = BODY_REGIONS.filter(
  (r) => !(LEGACY_REGIONS as readonly BodyRegion[]).includes(r),
);

/**
 * Where a finer region counts on the simple outline in the one-page PDF, which only has the
 * broad regions. Anything not listed counts as itself.
 */
const OUTLINE_PARENT: Partial<Record<BodyRegion, BodyRegion>> = {
  chest_left: 'chest',
  chest_right: 'chest',
  pelvis: 'abdomen',
  ribs_left: 'chest',
  ribs_right: 'chest',
  wrist_left: 'hand_left',
  wrist_right: 'hand_right',
  upper_arm_left: 'arm_left',
  elbow_left: 'arm_left',
  forearm_left: 'arm_left',
  upper_arm_right: 'arm_right',
  elbow_right: 'arm_right',
  forearm_right: 'arm_right',
  buttock_left: 'hip_left',
  buttock_right: 'hip_right',
  hamstring_left: 'thigh_left',
  hamstring_right: 'thigh_right',
  shin_left: 'leg_left',
  calf_left: 'leg_left',
  shin_right: 'leg_right',
  calf_right: 'leg_right',
};

export function outlineRegion(r: BodyRegion): BodyRegion {
  return OUTLINE_PARENT[r] ?? r;
}

export const DAY_MODES = ['rest', 'gentle', 'steady', 'good', 'full'] as const;
export type DayMode = (typeof DAY_MODES)[number];

export const PLAN_ITEM_KINDS = ['event', 'task', 'rest', 'meal', 'medication'] as const;
export type PlanItemKind = (typeof PLAN_ITEM_KINDS)[number];

/** What kind of effort an item asks for. Used to split the day's energy points. */
export const PLAN_DEMANDS = ['physical', 'attention', 'emotional', 'rest'] as const;
export type PlanDemand = (typeof PLAN_DEMANDS)[number];

export const PLAN_ITEM_STATUSES = ['kept', 'shortened', 'moved', 'optional', 'bonus'] as const;
export type PlanItemStatus = (typeof PLAN_ITEM_STATUSES)[number];

export const CONDITION_KINDS = ['physical', 'mental'] as const;
export type ConditionKind = (typeof CONDITION_KINDS)[number];

/** `YYYY-MM-DD` in the user's local calendar. */
export type DayString = string;
/** Epoch milliseconds (UTC). */
export type EpochMs = number;

export type Scale5 = 1 | 2 | 3 | 4 | 5;

export interface Profile {
  fullName: string;
  dateOfBirth: DayString | null;
  countryCode: string | null;
}

export interface CheckIn {
  day: DayString;
  energy: Scale5;
  body: Scale5;
  mind: Scale5;
  sleepHours: number | null;
  notes: string | null;
}

export interface PainRegion {
  region: BodyRegion;
  /** Optional per-marker intensity; when null the entry strength applies. */
  strength: number | null;
}

export interface PainEntry {
  id: string;
  occurredAt: EpochMs;
  day: DayString;
  strength: number;
  regions: PainRegion[];
  types: PainType[];
  triggers: PainTrigger[];
  durationKind: DurationKind | null;
  ongoing: boolean;
  mindState: Scale5 | null;
  note: string | null;
}

/** One pain in one place, from the day it started until the day she said it was gone. */
export interface PainEpisode {
  id: string;
  region: BodyRegion;
  startedDay: DayString;
  /** null while it is still there. */
  endedDay: DayString | null;
}

export interface DayPlan {
  day: DayString;
  mode: DayMode;
  budget: number;
  reasoning: string;
}

export interface PlanItem {
  id: string;
  /** null = backlog (not yet placed on a day). */
  day: DayString | null;
  calendarEventId: string | null;
  title: string;
  startAt: EpochMs | null;
  endAt: EpochMs | null;
  costPoints: number;
  kind: PlanItemKind;
  demand: PlanDemand;
  essential: boolean;
  status: PlanItemStatus;
  originDay: DayString | null;
  originStartAt: EpochMs | null;
  originEndAt: EpochMs | null;
}

export interface Condition {
  id: string;
  name: string;
  kind: ConditionKind;
  sinceYear: number | null;
  note: string | null;
}

export interface Medication {
  id: string;
  name: string;
  dose: string | null;
  scheduleNote: string | null;
  prescriber: string | null;
  active: boolean;
}

export interface Allergy {
  id: string;
  substance: string;
  reaction: string | null;
}

export interface Clinician {
  id: string;
  name: string;
  speciality: string | null;
  practice: string | null;
  phone: string | null;
  nextVisitDay: DayString | null;
}

export interface EmergencyContact {
  id: string;
  name: string;
  relationship: string | null;
  phone: string;
  sortOrder: number;
}

export interface DailyAggregate {
  day: DayString;
  painCount: number;
  painMax: number | null;
  painAvg: number | null;
  energy: number | null;
  body: number | null;
  mind: number | null;
  sleepHours: number | null;
}

export const MEDICATION_STATUSES = ['taken', 'skipped'] as const;
export type MedicationStatus = (typeof MEDICATION_STATUSES)[number];

export interface MedicationLogEntry {
  id: string;
  medicationId: string;
  day: DayString;
  /** The reminder time this answers, `HH:MM`, or null for a dose logged without a reminder. */
  scheduledTime: string | null;
  status: MedicationStatus;
  loggedAt: EpochMs;
}
