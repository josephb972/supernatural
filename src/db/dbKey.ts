/**
 * The database encryption key. Platform-free: the key store (Keychain / Keystore) and the random
 * source are passed in, so this is tested without a phone. The key never leaves the device and is
 * never part of an export.
 */
export interface KeyStore {
  get(name: string): Promise<string | null>;
  set(name: string, value: string): Promise<void>;
}

const KEY_NAME = 'lumen.db.key.v1';
const KEY_BYTES = 32;
const HEX_RE = /^[0-9a-f]{64}$/;

const toHex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

/** Returns the existing key, or makes a new random one and stores it. */
export async function getOrCreateDbKey(
  store: KeyStore,
  randomBytes: (n: number) => Uint8Array,
): Promise<string> {
  const existing = await store.get(KEY_NAME);
  if (existing) {
    if (!HEX_RE.test(existing)) throw new Error('The stored database key is damaged.');
    return existing;
  }
  const bytes = randomBytes(KEY_BYTES);
  if (bytes.length !== KEY_BYTES) throw new Error('Could not make a secure key.');
  const key = toHex(bytes);
  await store.set(KEY_NAME, key);
  return key;
}

/** SQLCipher "raw key" statement. The key is hex we generated, so it is safe to inline. */
export const keyPragma = (hexKey: string): string => {
  if (!HEX_RE.test(hexKey)) throw new Error('Invalid database key.');
  return `PRAGMA key = "x'${hexKey}'"`;
};
