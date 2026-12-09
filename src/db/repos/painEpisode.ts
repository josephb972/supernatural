import type { BodyRegion, DayString, PainEpisode } from '../models';
import { ValidationError, type Db, type Services } from '../types';

interface Row {
  id: string;
  region: string;
  started_day: string;
  ended_day: string | null;
}

const toModel = (r: Row): PainEpisode => ({
  id: r.id,
  region: r.region as BodyRegion,
  startedDay: r.started_day,
  endedDay: r.ended_day,
});

/** Episodes are created and linked by the pain entry repository; this reads and ends them. */
export function painEpisodeRepo(db: Db, s: Services) {
  return {
    async get(id: string): Promise<PainEpisode | null> {
      const r = await db.get<Row>('SELECT * FROM pain_episode WHERE id = ?', [id]);
      return r ? toModel(r) : null;
    },

    /** Pains that have not been marked as gone, oldest first. */
    async listOpen(): Promise<PainEpisode[]> {
      const rows = await db.all<Row>(
        'SELECT * FROM pain_episode WHERE ended_day IS NULL ORDER BY started_day, region',
      );
      return rows.map(toModel);
    },

    /** Episodes that overlap the days from..to (inclusive), oldest first. */
    async listOverlapping(from: DayString, to: DayString): Promise<PainEpisode[]> {
      const rows = await db.all<Row>(
        `SELECT * FROM pain_episode
         WHERE started_day <= ? AND (ended_day IS NULL OR ended_day >= ?)
         ORDER BY started_day, region`,
        [to, from],
      );
      return rows.map(toModel);
    },

    /** "It's gone": ends the episode on `day` (never before it started). */
    async end(id: string, day: DayString): Promise<PainEpisode> {
      const ep = await this.get(id);
      if (!ep) throw new ValidationError('That pain no longer exists');
      const ended = day < ep.startedDay ? ep.startedDay : day;
      await db.run('UPDATE pain_episode SET ended_day = ?, updated_at = ? WHERE id = ?', [
        ended,
        s.now(),
        id,
      ]);
      return { ...ep, endedDay: ended };
    },
  };
}
