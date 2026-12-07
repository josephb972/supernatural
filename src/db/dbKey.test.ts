import { getOrCreateDbKey, keyPragma, type KeyStore } from './dbKey';

const memoryStore = (): KeyStore & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, get: async (k) => data.get(k) ?? null, set: async (k, v) => void data.set(k, v) };
};
const bytes = (fill: number) => (n: number) => new Uint8Array(n).fill(fill);

describe('database key', () => {
  it('makes a 256-bit key once and reuses it', async () => {
    const store = memoryStore();
    const a = await getOrCreateDbKey(store, bytes(171));
    expect(a).toBe('ab'.repeat(32));
    const b = await getOrCreateDbKey(store, bytes(1));
    expect(b).toBe(a);
    expect(store.data.size).toBe(1);
  });

  it('refuses a damaged stored key instead of silently making a new one (that would hide the data)', async () => {
    const store = memoryStore();
    store.data.set('lumen.db.key.v1', 'nope');
    await expect(getOrCreateDbKey(store, bytes(1))).rejects.toThrow(/damaged/);
  });

  it('refuses a weak random source', async () => {
    await expect(getOrCreateDbKey(memoryStore(), () => new Uint8Array(4))).rejects.toThrow(
      /secure key/,
    );
  });

  it('only ever inlines a hex key into SQL', () => {
    expect(keyPragma('0f'.repeat(32))).toBe(`PRAGMA key = "x'${'0f'.repeat(32)}'"`);
    expect(() => keyPragma(`a'; DROP TABLE x; --`)).toThrow();
    expect(() => keyPragma('AB'.repeat(32))).toThrow();
  });
});
