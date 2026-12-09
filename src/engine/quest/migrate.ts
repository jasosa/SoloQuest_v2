import { FORMAT_VERSION, SCHEMA_VERSION } from './schema';

export class QuestVersionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuestVersionError';
  }
}

type Raw = Record<string, unknown>;

/**
 * One step per format version: `MIGRATIONS[n]` turns a version n file into a version n + 1 file.
 * Version 1 is the current shape, so the table is empty. To change the shape: raise
 * `FORMAT_VERSION` in schema.ts, add `MIGRATIONS[oldVersion]` here, and a test for it.
 */
export const MIGRATIONS: Readonly<Record<number, (raw: Raw) => Raw>> = {};

/** The format version a file says it has: a missing field is version 1. Throws on a bad value. */
export function formatVersionOf(raw: unknown): number {
  const v = (raw as { formatVersion?: unknown }).formatVersion;
  if (v === undefined) return 1;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1)
    throw new QuestVersionError('formatVersion must be a whole number, 1 or more.');
  return v;
}

/**
 * Run the migration steps from the version of the file up to `target`. A file from a newer version
 * is refused. `table` and `target` are parameters so a test can try a future shape.
 */
export function migrateFormat(
  raw: Raw,
  table: Readonly<Record<number, (raw: Raw) => Raw>> = MIGRATIONS,
  target: number = FORMAT_VERSION,
): Raw {
  let v = formatVersionOf(raw);
  if (v > target)
    throw new QuestVersionError(
      `This quest file is format version ${v}. This app reads up to version ${target}. Update the app to open it.`,
    );
  let out = raw;
  while (v < target) {
    const step = table[v];
    if (!step)
      throw new QuestVersionError(`No way to upgrade a quest file from format version ${v}.`);
    out = step(out);
    v += 1;
  }
  // A file with no field stays as it is (it reads as version 1); one that says it is stamped.
  return 'formatVersion' in out || out !== raw ? { ...out, formatVersion: target } : out;
}

/**
 * Bring raw quest data to the current schema and format version. Throws QuestVersionError with a
 * plain message for a file that is not an object, has no schemaVersion, or is from a newer version.
 */
export function migrateQuest(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
    throw new QuestVersionError('Quest file must be a JSON object.');
  const v = (raw as { schemaVersion?: unknown }).schemaVersion;
  if (v === undefined) throw new QuestVersionError('Quest file has no schemaVersion.');
  if (v !== SCHEMA_VERSION)
    throw new QuestVersionError(
      `Unsupported quest schemaVersion ${JSON.stringify(v)}. This app reads version ${SCHEMA_VERSION}.`,
    );
  return dropLegacy(migrateFormat(raw as Raw));
}

/** Same-version cleanups (decision 66): `zargonInfo` is gone, marker `zargon` became `editor`. */
export function dropLegacy(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return raw;
  const rest = { ...(raw as Record<string, unknown>) };
  delete rest.zargonInfo;
  if (Array.isArray(rest.markers))
    rest.markers = rest.markers.map((m: unknown) =>
      typeof m === 'object' && m !== null && (m as { visible?: unknown }).visible === 'zargon'
        ? { ...m, visible: 'editor' }
        : m,
    );
  const out = moveChasmToRoomTile(dropCage(rest));
  if (Array.isArray(out.maps))
    out.maps = out.maps.map((m: unknown) => moveChasmToRoomTile(dropCage(m)));
  return out;
}

/**
 * Decision 94: chasm squares laid one by one are gone from the editor. A chasm that fills a plain
 * 4 x 4 square becomes the Bottomless Chasm Room tile (when the map has none yet). Anything else
 * stays as it is: the validator warns about it and the owner decides.
 */
function moveChasmToRoomTile(map: unknown): Record<string, unknown> {
  if (typeof map !== 'object' || map === null) return map as Record<string, unknown>;
  const m = { ...map } as Record<string, unknown>;
  if (!Array.isArray(m.boardTiles)) return m;
  const tiles = m.boardTiles as { type?: unknown; cells?: unknown }[];
  const rooms: { type?: unknown; cells?: unknown }[] = Array.isArray(m.roomTiles)
    ? [...(m.roomTiles as { type?: unknown }[])]
    : [];
  const keep: unknown[] = [];
  for (const t of tiles) {
    // a chasm with a flag or `blocks` stays as it is: the room tile has no such fields
    const plain = Object.keys(t).every((k) => k === 'type' || k === 'cells');
    const cells =
      t.type === 'chasm' && plain && Array.isArray(t.cells) ? (t.cells as number[][]) : null;
    if (cells && cells.length === 16 && !rooms.some((r) => r.type === 'chasmRoom')) {
      const xs = cells.map((c) => c[0]!);
      const ys = cells.map((c) => c[1]!);
      const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
      const full =
        Math.max(...xs) - x0 === 3 &&
        Math.max(...ys) - y0 === 3 &&
        new Set(cells.map((c) => `${c[0]},${c[1]}`)).size === 16;
      if (full) {
        rooms.push({ type: 'chasmRoom', cells: cells.map((c) => [c[0], c[1]]) });
        continue;
      }
    }
    keep.push(t);
  }
  if (keep.length !== tiles.length) {
    m.boardTiles = keep;
    m.roomTiles = rooms;
  }
  return m;
}

/**
 * Decision 94: there is no cage piece and no sight-blocking tile. Old files may still have a
 * `cage` board tile, or `blocks` and `hiddenWhen` on a tile: they are dropped on load (the quest
 * notes tell the players, like the old bounty rule).
 */
function dropCage(map: unknown): Record<string, unknown> {
  if (typeof map !== 'object' || map === null) return map as Record<string, unknown>;
  const m = { ...map } as Record<string, unknown>;
  if (!Array.isArray(m.boardTiles)) return m;
  m.boardTiles = (m.boardTiles as Record<string, unknown>[])
    .filter((t) => t.type !== 'cage')
    .map((t) => {
      const { blocks: _blocks, hiddenWhen: _hidden, ...rest } = t;
      void _blocks;
      void _hidden;
      return rest;
    });
  return m;
}
