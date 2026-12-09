import { createTestRepos } from './testing/nodeSqlite';

const at = (d: number, h = 9) => new Date(2026, 11, d, h).getTime();
const log = (repos: Awaited<ReturnType<typeof createTestRepos>>['repos'], d: number, extra = {}) =>
  repos.painEntries.create({
    occurredAt: at(d),
    strength: 5,
    regions: [{ region: 'neck', strength: null }],
    ...extra,
  });

describe('pain episodes', () => {
  it('joins later logs of the same place to one open episode', async () => {
    const { repos } = await createTestRepos();
    await log(repos, 1);
    await log(repos, 2);
    await log(repos, 3);
    expect(await repos.painEpisodes.listOpen()).toMatchObject([
      { region: 'neck', startedDay: '2026-12-01', endedDay: null },
    ]);
  });

  it('"ended" closes it on that day, and a later pain starts a new episode', async () => {
    const { repos } = await createTestRepos();
    await log(repos, 1);
    await log(repos, 3, { ended: true });
    expect(await repos.painEpisodes.listOpen()).toEqual([]);
    await log(repos, 6);
    const all = await repos.painEpisodes.listOverlapping('2026-12-01', '2026-12-31');
    expect(all.map((e) => [e.startedDay, e.endedDay])).toEqual([
      ['2026-12-01', '2026-12-03'],
      ['2026-12-06', null],
    ]);
  });

  it('keeps places separate and ends one without touching the other', async () => {
    const { repos } = await createTestRepos();
    await repos.painEntries.create({
      occurredAt: at(1),
      strength: 5,
      regions: [
        { region: 'neck', strength: null },
        { region: 'head', strength: null },
      ],
    });
    const [neck] = (await repos.painEpisodes.listOpen()).filter((e) => e.region === 'neck');
    await repos.painEpisodes.end(neck!.id, '2026-12-02');
    expect((await repos.painEpisodes.listOpen()).map((e) => e.region)).toEqual(['head']);
  });

  it('never ends before it started', async () => {
    const { repos } = await createTestRepos();
    await log(repos, 5);
    const [e] = await repos.painEpisodes.listOpen();
    expect((await repos.painEpisodes.end(e!.id, '2026-12-01')).endedDay).toBe('2026-12-05');
  });

  it('a back-dated entry moves the start earlier', async () => {
    const { repos } = await createTestRepos();
    await log(repos, 5);
    await log(repos, 2);
    expect((await repos.painEpisodes.listOpen())[0]!.startedDay).toBe('2026-12-02');
  });

  it('editing keeps the episode; deleting the only entry removes it', async () => {
    const { repos } = await createTestRepos();
    const first = await log(repos, 1, { ended: true });
    await repos.painEntries.update(first.id, {
      occurredAt: at(1),
      strength: 7,
      regions: [{ region: 'neck', strength: null }],
      ended: true,
    });
    expect(await repos.painEpisodes.listOverlapping('2026-12-01', '2026-12-31')).toHaveLength(1);
    await repos.painEntries.delete(first.id);
    expect(await repos.painEpisodes.listOverlapping('2026-12-01', '2026-12-31')).toHaveLength(0);
  });

  it('survives export and import, and old files get episodes built from their entries', async () => {
    const { repos } = await createTestRepos();
    await log(repos, 1);
    await log(repos, 2, { ended: true });
    const file = await repos.data.exportAll();
    const again = await createTestRepos();
    await again.repos.data.importAll(file);
    expect(await again.repos.painEpisodes.listOverlapping('2026-12-01', '2026-12-31')).toHaveLength(
      1,
    );

    // An export from before episodes: no episode table rows, no episode_id.
    const old = JSON.parse(JSON.stringify(file));
    old.schemaVersion = 3;
    old.tables.pain_episode = [];
    for (const r of old.tables.pain_entry_region) delete r.episode_id;
    const third = await createTestRepos();
    await third.repos.data.importAll(old);
    const eps = await third.repos.painEpisodes.listOverlapping('2026-12-01', '2026-12-31');
    expect(eps.map((e) => e.startedDay).sort()).toEqual(['2026-12-01', '2026-12-02']);
  });
});
