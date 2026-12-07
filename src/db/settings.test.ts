import { createTestRepos } from './testing/nodeSqlite';

describe('settings', () => {
  it('finds keys by prefix (and treats % and _ literally) and clears everything', async () => {
    const { repos } = await createTestRepos();
    for (const k of [
      'calendar.copy.a',
      'calendar.copy.b',
      'calendar.choice',
      'calendar_copy.x',
      'cal%',
    ]) {
      await repos.settings.set(k, '1');
    }
    expect(await repos.settings.keysWithPrefix('calendar.copy.')).toEqual([
      'calendar.copy.a',
      'calendar.copy.b',
    ]);
    expect(await repos.settings.keysWithPrefix('cal%')).toEqual(['cal%']);
    expect(await repos.settings.keysWithPrefix('nope')).toEqual([]);
    await repos.settings.clear();
    expect(await repos.settings.keysWithPrefix('')).toEqual([]);
    expect(await repos.settings.get('calendar.choice')).toBeNull();
  });
});
