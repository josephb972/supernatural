import { aggregateQueries } from './aggregates';
import { exportImport } from './exportImport';
import { migrate } from './migrations';
import { checkInRepo } from './repos/checkIn';
import { dayPlanRepo } from './repos/dayPlan';
import { medicationLogRepo } from './repos/medicationLog';
import { painEntryRepo } from './repos/painEntry';
import { painEpisodeRepo } from './repos/painEpisode';
import {
  allergyRepo,
  clinicianRepo,
  conditionRepo,
  emergencyContactRepo,
  medicationRepo,
} from './repos/passport';
import { planItemRepo } from './repos/planItem';
import { profileRepo } from './repos/profile';
import { settingRepo } from './repos/setting';
import type { Db, Services } from './types';

export * from './models';
export * from './types';
export { migrate, LATEST_VERSION } from './migrations';
export { EXPORT_TABLES, type ExportFile } from './exportImport';
export type { PainEntryInput } from './repos/painEntry';

/** All repositories over one database. Call `migrate(db)` first (or use `openRepositories`). */
export function createRepositories(db: Db, services: Services) {
  return {
    profile: profileRepo(db, services),
    checkIns: checkInRepo(db, services),
    painEntries: painEntryRepo(db, services),
    painEpisodes: painEpisodeRepo(db, services),
    dayPlans: dayPlanRepo(db, services),
    planItems: planItemRepo(db, services),
    medicationLog: medicationLogRepo(db, services),
    conditions: conditionRepo(db, services),
    medications: medicationRepo(db, services),
    allergies: allergyRepo(db, services),
    clinicians: clinicianRepo(db, services),
    emergencyContacts: emergencyContactRepo(db, services),
    settings: settingRepo(db),
    stats: aggregateQueries(db),
    data: exportImport(db, services),
  };
}
export type Repositories = ReturnType<typeof createRepositories>;

export async function openRepositories(db: Db, services: Services): Promise<Repositories> {
  await migrate(db);
  return createRepositories(db, services);
}
