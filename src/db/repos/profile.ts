import type { Db, Services } from '../types';
import type { Profile } from '../models';
import { assertDay } from '../validate';

interface Row {
  full_name: string;
  date_of_birth: string | null;
  country_code: string | null;
}

export function profileRepo(db: Db, s: Services) {
  return {
    async get(): Promise<Profile> {
      const r = await db.get<Row>('SELECT * FROM profile WHERE id = 1');
      return r
        ? { fullName: r.full_name, dateOfBirth: r.date_of_birth, countryCode: r.country_code }
        : { fullName: '', dateOfBirth: null, countryCode: null };
    },
    async save(p: Profile): Promise<void> {
      if (p.dateOfBirth !== null) assertDay('dateOfBirth', p.dateOfBirth);
      await db.run(
        `INSERT INTO profile (id, full_name, date_of_birth, country_code, updated_at)
         VALUES (1, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET full_name = excluded.full_name,
           date_of_birth = excluded.date_of_birth, country_code = excluded.country_code,
           updated_at = excluded.updated_at`,
        [p.fullName, p.dateOfBirth, p.countryCode, s.now()],
      );
    },
  };
}
