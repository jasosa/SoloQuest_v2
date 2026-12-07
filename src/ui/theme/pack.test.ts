import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { PackManifestSchema, readPack, themeFromPack, writePack, PACK_MAX_BYTES } from './pack';
import { BLOCK_SLOTS, DOOR_SLOTS } from './theme';

// The first bytes of real files are enough: the reader checks the signature, not the whole picture.
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);

const manifest = {
  format: 'sqtextures',
  version: 1,
  id: 'stone-dungeon',
  name: 'Stone dungeon',
  floor: ['f1.png', 'f2.webp'],
  board: 'board.png',
  wall: 'w.png',
  door: { closed: 'door.png', secret: 'secret.png' },
  block: { single: 'b1.png', double: 'b2.png' },
  trap: { armed: 'q.png', pit: 'pit.png', spear: 'spear.png' },
  monster: { orc: { file: 'orc.png', scale: 1.5, offset: [0, -0.2] }, goblin: 'orc.png' },
  furniture: {
    table: { file: 'table.png', cells: [2, 1], scale: 0.85 },
    stairs: { file: 'stairs.png', corner: 'topLeft' },
  },
};

function zip(m: unknown, extra: Record<string, Uint8Array> = {}, skip: string[] = []): Uint8Array {
  const files: Record<string, Uint8Array> = {
    'theme.json': strToU8(JSON.stringify(m)),
    'f1.png': PNG,
    'f2.webp': WEBP,
    'w.png': PNG,
    'orc.png': PNG,
    'table.png': PNG,
    'stairs.png': PNG,
    'board.png': PNG,
    'door.png': PNG,
    'secret.png': PNG,
    'b1.png': PNG,
    'b2.png': PNG,
    'q.png': PNG,
    'pit.png': PNG,
    'spear.png': PNG,
    ...extra,
  };
  for (const s of skip) delete files[s];
  return zipSync(files);
}

describe('readPack', () => {
  it('reads a good pack', () => {
    const r = readPack(zip(manifest));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.pack.manifest.name).toBe('Stone dungeon');
    expect(r.pack.manifest.origin).toBe('fan');
    expect(r.pack.files['f2.webp']?.mime).toBe('image/webp');
  });

  it('says so when the file is not a zip', () => {
    const r = readPack(strToU8('hello'));
    expect(r).toEqual({ ok: false, message: expect.stringContaining('not a zip') });
  });

  it('needs a theme.json', () => {
    const r = readPack(zipSync({ 'a.png': PNG }));
    expect(r.ok).toBe(false);
  });

  it('refuses a theme.json that is not valid JSON or not the format', () => {
    expect(readPack(zipSync({ 'theme.json': strToU8('{ nope') })).ok).toBe(false);
    expect(readPack(zip({ ...manifest, version: 2 })).ok).toBe(false);
    expect(readPack(zip({ ...manifest, id: 'Bad Id' })).ok).toBe(false);
    expect(readPack(zip({ ...manifest, surprise: 1 })).ok).toBe(false);
  });

  it('refuses unsafe file names and files that are not pictures', () => {
    expect(readPack(zip({ ...manifest, wall: '../w.png' })).ok).toBe(false);
    expect(readPack(zip({ ...manifest, wall: '/w.png' })).ok).toBe(false);
    expect(readPack(zip({ ...manifest, wall: 'w.exe' })).ok).toBe(false);
  });

  it('refuses a picture that is missing or is not what its name says', () => {
    const missing = readPack(zip(manifest, {}, ['orc.png']));
    expect(missing).toEqual({ ok: false, message: expect.stringContaining('orc.png') });
    const fake = readPack(zip(manifest, { 'orc.png': strToU8('<script>alert(1)</script>') }));
    expect(fake).toEqual({ ok: false, message: expect.stringContaining('not a real') });
  });

  it('refuses an unknown monster or furniture type', () => {
    expect(readPack(zip({ ...manifest, monster: { dragon: 'orc.png' } })).ok).toBe(false);
    expect(readPack(zip({ ...manifest, trap: { lava: 'pit.png' } })).ok).toBe(false);
    // scale and offset have limits, and a slot object takes nothing else
    const slot = (extra: object) => ({
      ...manifest,
      monster: { orc: { file: 'orc.png', ...extra } },
    });
    expect(readPack(zip(slot({ scale: 2.5 }))).ok).toBe(true);
    expect(readPack(zip(slot({ scale: 3 }))).ok).toBe(false);
    expect(readPack(zip(slot({ scale: 0.2 }))).ok).toBe(false);
    expect(readPack(zip(slot({ offset: [1.5, 0] }))).ok).toBe(false);
    expect(readPack(zip(slot({ colour: 'red' }))).ok).toBe(false);
    expect(
      readPack(zip({ ...manifest, furniture: { table: { file: 'table.png', scale: 5 } } })).ok,
    ).toBe(false);
    expect(readPack(zip({ ...manifest, furniture: { sofa: { file: 'table.png' } } })).ok).toBe(
      false,
    );
  });

  it('refuses a pack that is too big when unzipped', () => {
    const big = new Uint8Array(PACK_MAX_BYTES + 1); // zeros: tiny in the zip, huge unzipped
    const r = readPack(zip(manifest, { 'big.bin': big }));
    expect(r).toEqual({ ok: false, message: expect.stringContaining('bigger than 10 MB') });
  });
});

describe('writePack and themeFromPack', () => {
  it('a written pack reads back the same', () => {
    const r = readPack(zip(manifest));
    if (!r.ok) throw new Error('setup');
    const again = readPack(writePack(r.pack));
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(again.pack.manifest).toEqual(r.pack.manifest);
    expect(Object.keys(again.pack.files).sort()).toEqual(Object.keys(r.pack.files).sort());
    expect([...again.pack.files['w.png']!.bytes]).toEqual([...PNG]);
  });

  it('turns a pack into a theme with the file names resolved', () => {
    const r = readPack(zip(manifest));
    if (!r.ok) throw new Error('setup');
    const theme = themeFromPack(r.pack, (f) => `blob:${f}`);
    expect(theme.id).toBe('stone-dungeon');
    expect(theme.floor).toEqual(['blob:f1.png', 'blob:f2.webp']);
    expect(theme.wall).toBe('blob:w.png');
    expect(theme.monster?.orc).toBe('blob:orc.png');
    expect(theme.monster?.goblin).toBe('blob:orc.png');
    // only the slots that were adjusted have a tune
    expect(theme.tune).toEqual({ monster: { orc: { scale: 1.5, offset: [0, -0.2] } } });
    expect(theme.furniture?.table).toEqual({
      href: 'blob:table.png',
      cells: [2, 1],
      scale: 0.85,
    });
    expect(theme.furniture?.stairs).toEqual({ href: 'blob:stairs.png', corner: 'topLeft' });
    expect(theme.board).toBe('blob:board.png');
    expect(theme.door).toEqual({ closed: 'blob:door.png', secret: 'blob:secret.png' });
    expect(theme.block).toEqual({ single: 'blob:b1.png', double: 'blob:b2.png' });
    expect(theme.trap).toEqual({
      armed: 'blob:q.png',
      pit: 'blob:pit.png',
      spear: 'blob:spear.png',
    });
    expect(theme.rock).toBeUndefined();
  });

  it('reads a false door picture, with its scale and offset, and needs its file', () => {
    const m = {
      ...manifest,
      door: { closed: 'door.png', falseDoor: { file: 'false.png', scale: 1.2, offset: [0, 0.1] } },
    };
    const r = readPack(zip(m, { 'false.png': PNG }));
    if (!r.ok) throw new Error(r.message);
    expect(Object.keys(r.pack.files)).toContain('false.png');
    const theme = themeFromPack(r.pack, (f) => `blob:${f}`);
    expect(theme.door).toEqual({ closed: 'blob:door.png', falseDoor: 'blob:false.png' });
    expect(theme.tune?.door).toEqual({ falseDoor: { scale: 1.2, offset: [0, 0.1] } });
    // the picture must be in the pack
    expect(readPack(zip(m))).toEqual({
      ok: false,
      message: 'The picture false.png is missing from the pack.',
    });
  });
});

describe('PackManifestSchema', () => {
  it('has exactly the door and block slots the theme draws', () => {
    const shape = PackManifestSchema.shape;
    expect(Object.keys(shape.door.unwrap().shape)).toEqual([...DOOR_SLOTS]);
    expect(Object.keys(shape.block.unwrap().shape)).toEqual([...BLOCK_SLOTS]);
  });
});

describe('team pictures in a pack', () => {
  const team = {
    barbarian: 'orc.png',
    'hero:female-barbarian': { file: 'orc.png', scale: 1.2 },
    'merc:swordsman': 'orc.png',
    'ally:wolf': 'orc.png',
    'npc:sir-ragnar': 'orc.png',
  };
  it('reads keys by member id, and rejects other keys', () => {
    expect(PackManifestSchema.safeParse({ ...manifest, team }).success).toBe(true);
    for (const bad of ['Barbarian', 'knight', 'hero:', 'merc:Bad Name', 'hero:a.b'])
      expect(
        PackManifestSchema.safeParse({ ...manifest, team: { [bad]: 'orc.png' } }).success,
      ).toBe(false);
  });
  it('reads the files and turns them into a theme with their tune', () => {
    const r = readPack(zip({ ...manifest, team }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const theme = themeFromPack(r.pack, (f) => `blob:${f}`);
    expect(theme.team?.['hero:female-barbarian']).toBe('blob:orc.png');
    expect(Object.keys(theme.team ?? {})).toHaveLength(5);
    expect(theme.tune?.team).toEqual({ 'hero:female-barbarian': { scale: 1.2 } });
  });
  it('refuses a team picture that is not in the zip', () => {
    expect(readPack(zip({ ...manifest, team: { elf: 'nope.png' } })).ok).toBe(false);
  });
});
