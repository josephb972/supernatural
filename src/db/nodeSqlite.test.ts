import { createMemoryDb, fakeServices } from './testing/nodeSqlite';

describe('test adapters', () => {
  it('refuses nested transactions and rolls back on error', async () => {
    const db = createMemoryDb();
    await db.exec('CREATE TABLE t (a INTEGER)');
    await expect(db.transaction(() => db.transaction(async () => {}))).rejects.toThrow(/Nested/);
    await expect(
      db.transaction(async () => {
        await db.run('INSERT INTO t VALUES (1)');
        throw new Error('x');
      }),
    ).rejects.toThrow('x');
    expect(await db.all('SELECT * FROM t')).toEqual([]);
    expect(await db.transaction(async () => 'ok')).toBe('ok');
  });

  it('fake services are deterministic', () => {
    const s = fakeServices(1000);
    expect([s.newId(), s.newId()]).toEqual(['id-1', 'id-2']);
    s.set(5);
    expect(s.now()).toBe(5);
  });
});
