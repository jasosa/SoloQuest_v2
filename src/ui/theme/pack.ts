import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { z } from 'zod';
import { FURNITURE_TYPES, MONSTER_TYPES, TRAP_KINDS } from '../../engine/quest/schema';
import {
  CORNERS,
  EDGE_DOOR_SLOTS,
  OFFSET_MAX,
  SCALE_MAX,
  SCALE_MIN,
  TILE_KEYS,
  TUNNEL_DESIGNS,
  type Theme,
  type ThemeTune,
  type TilePicture,
  type Tune,
} from './theme';

/**
 * The texture pack file (decision 78): `.sqtextures`, a zip with `theme.json` and the pictures it
 * names (png, webp or jpeg). Reading never throws: a bad file gives a sentence for the person.
 * Pure code (no DOM), so it is tested without a browser.
 */

export const PACK_EXTENSION = '.sqtextures';
/** The most a pack may hold after unzipping (decision 78: about 10 MB). */
export const PACK_MAX_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 300;
const MANIFEST_MAX_BYTES = 64 * 1024;

/** A file name inside the zip: plain relative path, no `..`, no leading slash. */
const FileName = z
  .string()
  .min(1)
  .max(120)
  .refine((n) => !n.startsWith('/') && !n.includes('\\') && !n.split('/').includes('..'), {
    message: 'unsafe file name',
  })
  .refine((n) => /\.(png|webp|jpe?g)$/i.test(n), {
    message: 'a picture must be png, webp or jpeg',
  });

const Files = z.array(FileName).min(1).max(40);

const ScaleSchema = z.number().min(SCALE_MIN).max(SCALE_MAX);
const OffsetSchema = z.tuple([
  z.number().min(-OFFSET_MAX).max(OFFSET_MAX),
  z.number().min(-OFFSET_MAX).max(OFFSET_MAX),
]);

/** A picture slot: a file name, or the file with how it is scaled and moved. */
const SlotSchema = z.union([
  FileName,
  z
    .object({ file: FileName, scale: ScaleSchema.optional(), offset: OffsetSchema.optional() })
    .strict(),
]);
type Slot = z.infer<typeof SlotSchema>;
const fileOf = (s: Slot): string => (typeof s === 'string' ? s : s.file);

/** One picture of a tile: the file, and its footprint in squares as the picture is drawn. */
const TilePictureSchema = z
  .object({
    file: FileName,
    cells: z.tuple([z.number().int().min(1).max(8), z.number().int().min(1).max(8)]),
    scale: ScaleSchema.optional(),
    offset: OffsetSchema.optional(),
  })
  .strict();
type TileEntry = z.infer<typeof TilePictureSchema>;
/** A tile slot is one picture, or a list (a tile that comes in two sizes has a picture of each). */
const TileSlotSchema = z.union([TilePictureSchema, z.array(TilePictureSchema).min(1).max(4)]);
export const tileEntries = (v: TileEntry | TileEntry[]): TileEntry[] =>
  Array.isArray(v) ? v : [v];

/** An enemy id as quests write it (`iceGremlin`). */
const EnemyKey = z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,40}$/);

/**
 * A member of the team as the app names it (decision 121): a core hero, `hero:<slug>`, `merc:<slug>`,
 * `ally:<slug>`, or a quest companion `npc:<id>`. A repeated type has its number left off (`merc:swordsman`).
 */
const TeamKey = z
  .string()
  .regex(
    /^(barbarian|dwarf|elf|wizard|(hero|merc|ally):[a-z0-9][a-z0-9-]{0,39}|npc:[A-Za-z][A-Za-z0-9_-]{0,40})$/,
    'use a hero id (barbarian) or hero:, merc:, ally: or npc: and a name',
  );

export const PackManifestSchema = z
  .object({
    format: z.literal('sqtextures'),
    version: z.literal(1),
    id: z.string().regex(/^[a-z0-9][a-z0-9-]{1,40}$/, 'use lowercase letters, digits and dashes'),
    name: z.string().trim().min(1).max(60),
    origin: z.enum(['official', 'fan']).default('fan'),
    author: z.string().max(80).optional(),
    /**
     * The quest pack this one dresses (an id like `frozen-horror`): an expansion pack. Left out: a core
     * pack, which dresses every quest. An expansion pack always has `extends` (decision 99).
     */
    box: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]{1,40}$/)
      .optional(),
    /**
     * The family of packs this one belongs to (a short id like `ah-2021`). A core pack names the family it
     * starts; an expansion pack names the family of its core pack and is used only with it (decision 99).
     */
    family: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]{1,40}$/)
      .optional(),
    /** Expansion packs only: the id of the ONE core texture pack this pack is made for and needs applied. */
    extends: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]{1,40}$/)
      .optional(),
    board: FileName.optional(),
    floor: Files.optional(),
    corridor: Files.optional(),
    rock: FileName.optional(),
    wall: FileName.optional(),
    door: z
      .object({
        closed: SlotSchema.optional(),
        open: SlotSchema.optional(),
        secret: SlotSchema.optional(),
        /** A false door, where it is known to be false (Zargon view, editor). */
        falseDoor: SlotSchema.optional(),
      })
      .optional(),
    block: z.object({ single: SlotSchema.optional(), double: SlotSchema.optional() }).optional(),
    trap: z.partialRecord(z.enum(['armed', ...TRAP_KINDS]), SlotSchema).optional(),
    monster: z.partialRecord(z.enum(MONSTER_TYPES), SlotSchema).optional(),
    /** A whole token by enemy id (an enemy of its own kind has no core type). Wins over `monster`. */
    enemy: z.record(EnemyKey, SlotSchema).optional(),
    /** A whole picture of a team member by id (heroes, mercenaries, allies, companions), for the team strip. */
    team: z.record(TeamKey, SlotSchema).optional(),
    /** The doors in the outer wall of the board: the iron entry and the wooden exit. */
    edgeDoor: z.partialRecord(z.enum(EDGE_DOOR_SLOTS), SlotSchema).optional(),
    /** An ice tunnel end by design number (`"1"`). */
    tunnel: z.partialRecord(z.enum(TUNNEL_DESIGNS), SlotSchema).optional(),
    /** Pictures of tiles, drawn once over their squares. */
    tile: z.partialRecord(z.enum(TILE_KEYS), TileSlotSchema).optional(),
    furniture: z
      .partialRecord(
        z.enum(FURNITURE_TYPES),
        z.object({
          file: FileName,
          corner: z.enum(CORNERS).optional(),
          scale: ScaleSchema.optional(),
          offset: OffsetSchema.optional(),
          cells: z
            .tuple([z.number().int().min(1).max(6), z.number().int().min(1).max(6)])
            .optional(),
        }),
      )
      .optional(),
  })
  .strict()
  .superRefine((m, ctx) => {
    // the family rule (decision 99): a core pack stands alone, an expansion pack depends on one core pack
    if (m.box !== undefined && m.extends === undefined)
      ctx.addIssue({
        code: 'custom',
        path: ['extends'],
        message: 'An expansion pack needs the core pack it is made for.',
      });
    if (m.box !== undefined && m.extends !== undefined && m.family === undefined)
      ctx.addIssue({
        code: 'custom',
        path: ['family'],
        message: 'An expansion pack needs the family of its core pack.',
      });
    if (m.box === undefined && m.extends !== undefined)
      ctx.addIssue({
        code: 'custom',
        path: ['extends'],
        message: 'A core pack cannot extend another pack.',
      });
  });
export type PackManifest = z.infer<typeof PackManifestSchema>;

export interface PackFile {
  readonly mime: string;
  readonly bytes: Uint8Array;
}

/** A pack as kept on the device: the manifest and the picture files. */
export interface StoredPack {
  readonly manifest: PackManifest;
  readonly files: Readonly<Record<string, PackFile>>;
}

export type PackResult = { ok: true; pack: StoredPack } | { ok: false; message: string };

export function mimeOf(name: string, b: Uint8Array): string | undefined {
  const ext = name.toLowerCase().split('.').pop();
  const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const jpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const webp =
    b[0] === 0x52 &&
    b[1] === 0x49 &&
    b[2] === 0x46 &&
    b[3] === 0x46 &&
    b[8] === 0x57 &&
    b[9] === 0x45;
  if (ext === 'png' && png) return 'image/png';
  if ((ext === 'jpg' || ext === 'jpeg') && jpeg) return 'image/jpeg';
  if (ext === 'webp' && webp) return 'image/webp';
  return undefined;
}

/** Every picture file a manifest names. */
export function manifestFiles(m: PackManifest): string[] {
  const out: (string | undefined)[] = [
    m.board,
    ...(m.floor ?? []),
    ...(m.corridor ?? []),
    m.rock,
    m.wall,
    ...Object.values(m.door ?? {}).map((s) => s && fileOf(s)),
    ...Object.values(m.block ?? {}).map((s) => s && fileOf(s)),
    ...Object.values(m.trap ?? {}).map((s) => s && fileOf(s)),
    ...Object.values(m.monster ?? {}).map((s) => s && fileOf(s)),
    ...Object.values(m.enemy ?? {}).map((s) => s && fileOf(s)),
    ...Object.values(m.team ?? {}).map((s) => s && fileOf(s)),
    ...Object.values(m.edgeDoor ?? {}).map((s) => s && fileOf(s)),
    ...Object.values(m.tunnel ?? {}).map((s) => s && fileOf(s)),
    ...Object.values(m.tile ?? {}).flatMap((v) => (v ? tileEntries(v).map((e) => e.file) : [])),
    ...Object.values(m.furniture ?? {}).map((f) => f?.file),
  ];
  return [...new Set(out.filter((n): n is string => n !== undefined))];
}

export function readPack(data: Uint8Array): PackResult {
  let entries: Record<string, Uint8Array>;
  let total = 0;
  let count = 0;
  try {
    entries = unzipSync(data, {
      // refuse before unzipping: too many files or too big (a zip bomb)
      filter: (f) => {
        count += 1;
        total += f.originalSize;
        if (count > MAX_FILES) throw new Error('too many files');
        if (total > PACK_MAX_BYTES) throw new Error('too big');
        return true;
      },
    });
  } catch (e) {
    const why = (e as Error).message;
    if (why === 'too big')
      return { ok: false, message: 'This texture pack is bigger than 10 MB when unzipped.' };
    if (why === 'too many files')
      return { ok: false, message: 'This texture pack has too many files.' };
    return { ok: false, message: 'This file is not a texture pack (it is not a zip file).' };
  }
  const raw = entries['theme.json'];
  if (!raw) return { ok: false, message: 'This texture pack has no theme.json.' };
  if (raw.length > MANIFEST_MAX_BYTES)
    return { ok: false, message: 'The theme.json of this texture pack is too big.' };
  let json: unknown;
  try {
    json = JSON.parse(strFromU8(raw));
  } catch {
    return { ok: false, message: 'The theme.json of this texture pack is not valid JSON.' };
  }
  const parsed = PackManifestSchema.safeParse(json);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return {
      ok: false,
      message: `The theme.json is not right: ${i?.path.join('.') || 'file'}: ${(i?.message ?? 'invalid').replace(/\.$/, '')}.`,
    };
  }
  const manifest = parsed.data;
  const files: Record<string, PackFile> = {};
  for (const name of manifestFiles(manifest)) {
    const bytes = entries[name];
    if (!bytes) return { ok: false, message: `The picture ${name} is missing from the pack.` };
    const mime = mimeOf(name, bytes);
    if (!mime)
      return { ok: false, message: `The file ${name} is not a real png, webp or jpeg picture.` };
    files[name] = { mime, bytes };
  }
  return { ok: true, pack: { manifest, files } };
}

/** The pack as a file to save. Pictures are already compressed, so they are stored as they are. */
export function writePack(pack: StoredPack): Uint8Array {
  const out: Parameters<typeof zipSync>[0] = {
    'theme.json': strToU8(JSON.stringify(pack.manifest, null, 2)),
  };
  for (const [name, f] of Object.entries(pack.files)) out[name] = [f.bytes, { level: 0 }];
  return zipSync(out);
}

/** A theme from a pack. `url` turns a file name into something an `<image>` can load. */
export function themeFromPack(pack: StoredPack, url: (file: string) => string): Theme {
  const m = pack.manifest;
  const some = <T extends object>(o: T): T | undefined => (Object.keys(o).length ? o : undefined);
  const tuneOf = (s: Slot): Tune | undefined =>
    typeof s === 'string' || (s.scale === undefined && s.offset === undefined)
      ? undefined
      : {
          ...(s.scale !== undefined ? { scale: s.scale } : {}),
          ...(s.offset ? { offset: s.offset } : {}),
        };
  /** The urls of a group of slots, and the tune of those that have one. Empty groups are left out. */
  const group = <K extends string>(src: Partial<Record<K, Slot | undefined>> | undefined) => {
    const hrefs: Partial<Record<K, string>> = {};
    const tunes: Partial<Record<K, Tune>> = {};
    for (const [k, slot] of Object.entries(src ?? {}) as [K, Slot | undefined][]) {
      if (slot === undefined) continue;
      hrefs[k] = url(fileOf(slot));
      const t = tuneOf(slot);
      if (t) tunes[k] = t;
    }
    return { hrefs: some(hrefs), tunes: some(tunes) };
  };
  const board = m.board ? url(m.board) : undefined;
  const rock = m.rock ? url(m.rock) : undefined;
  const wall = m.wall ? url(m.wall) : undefined;
  const door = group(m.door);
  const block = group(m.block);
  const trap = group(m.trap);
  const monster = group(m.monster);
  const enemy = group(m.enemy);
  const team = group(m.team);
  const edgeDoor = group(m.edgeDoor);
  const tunnel = group(m.tunnel);
  const tile = some(
    Object.fromEntries(
      Object.entries(m.tile ?? {}).map(([k, v]) => [
        k,
        tileEntries(v as TileEntry | TileEntry[]).map((e): TilePicture => ({
          href: url(e.file),
          cells: e.cells,
          ...(e.scale !== undefined ? { scale: e.scale } : {}),
          ...(e.offset ? { offset: e.offset } : {}),
        })),
      ]),
    ),
  );
  const tune: ThemeTune = {
    ...(monster.tunes ? { monster: monster.tunes } : {}),
    ...(door.tunes ? { door: door.tunes } : {}),
    ...(block.tunes ? { block: block.tunes } : {}),
    ...(trap.tunes ? { trap: trap.tunes } : {}),
    ...(enemy.tunes ? { enemy: enemy.tunes } : {}),
    ...(team.tunes ? { team: team.tunes } : {}),
    ...(edgeDoor.tunes ? { edgeDoor: edgeDoor.tunes } : {}),
    ...(tunnel.tunes ? { tunnel: tunnel.tunes } : {}),
  };
  const furniture = some(
    Object.fromEntries(
      Object.entries(m.furniture ?? {}).map(([t, f]) => [
        t,
        {
          href: url(f.file),
          ...(f.cells ? { cells: f.cells } : {}),
          ...(f.corner ? { corner: f.corner } : {}),
          ...(f.scale !== undefined ? { scale: f.scale } : {}),
          ...(f.offset ? { offset: f.offset } : {}),
        },
      ]),
    ),
  );
  return {
    id: m.id,
    name: m.name,
    ...(m.box ? { box: m.box } : {}),
    ...(board ? { board } : {}),
    ...(m.floor ? { floor: m.floor.map(url) } : {}),
    ...(m.corridor ? { corridor: m.corridor.map(url) } : {}),
    ...(rock ? { rock } : {}),
    ...(wall ? { wall } : {}),
    ...(door.hrefs ? { door: door.hrefs } : {}),
    ...(block.hrefs ? { block: block.hrefs } : {}),
    ...(trap.hrefs ? { trap: trap.hrefs } : {}),
    ...(monster.hrefs ? { monster: monster.hrefs } : {}),
    ...(enemy.hrefs ? { enemy: enemy.hrefs } : {}),
    ...(team.hrefs ? { team: team.hrefs } : {}),
    ...(edgeDoor.hrefs ? { edgeDoor: edgeDoor.hrefs } : {}),
    ...(tunnel.hrefs ? { tunnel: tunnel.hrefs } : {}),
    ...(tile ? { tile } : {}),
    ...(furniture ? { furniture } : {}),
    ...(some(tune) ? { tune } : {}),
  };
}
