import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { PackManifestSchema, type StoredPack } from '../ui/theme/pack';
import { DexieThemeStore, isQuotaError } from './themes';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const pack = (id: string): StoredPack => ({
  manifest: PackManifestSchema.parse({
    format: 'sqtextures',
    version: 1,
    id,
    name: id,
    board: 'b.png',
  }),
  files: { 'b.png': { mime: 'image/png', bytes: PNG } },
});

describe('the pack store in IndexedDB', () => {
  it('keeps a pack after the store is opened again, and lists it from the small rows', async () => {
    const a = new DexieThemeStore('themes-reload');
    await a.save(pack('stones'));
    const b = new DexieThemeStore('themes-reload');
    expect((await b.list()).map((p) => [p.id, p.bytes])).toEqual([['stones', PNG.length]]);
    expect((await b.load('stones'))?.files['b.png']?.bytes).toEqual(PNG);
    await b.remove('stones');
    expect(await b.list()).toEqual([]);
    expect(await b.load('stones')).toBeUndefined();
  });

  it('gives a pack saved before the small rows existed its row when the store upgrades', async () => {
    const old = new Dexie('themes-upgrade');
    old.version(1).stores({ packs: 'id, updatedAt' });
    await old.table('packs').put({ id: 'old', updatedAt: 1, pack: pack('old') });
    old.close();
    const store = new DexieThemeStore('themes-upgrade');
    expect((await store.list()).map((p) => p.id)).toEqual(['old']);
    expect((await store.load('old'))?.manifest.id).toBe('old');
  });
});

describe('isQuotaError', () => {
  it('knows a full device, also inside a wrapped error', () => {
    expect(isQuotaError({ name: 'QuotaExceededError' })).toBe(true);
    expect(isQuotaError({ name: 'DexieError', inner: { name: 'QuotaExceededError' } })).toBe(true);
    expect(isQuotaError(new Error('other'))).toBe(false);
    expect(isQuotaError(null)).toBe(false);
  });
});
