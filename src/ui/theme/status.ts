import type { PackSummary } from '../../persist/themes';
import { t } from '../../i18n/t';
import { manifestFiles, mimeOf, type StoredPack } from './pack';

/**
 * What the Textures dialog shows for each package (decision 125): a status (imported fine, or a
 * problem with its reason in plain words) and the family blocks the list is made of. Pure.
 */

export interface PackStatus {
  readonly ok: boolean;
  /** Why it is not fine. */
  readonly reason?: string;
}

const OK: PackStatus = { ok: true };
const bad = (reason: string): PackStatus => ({ ok: false, reason });

/** A picture the pack names that is missing or is not a real picture, or null when all are there. */
export function pictureProblem(pack: StoredPack | undefined): string | null {
  if (!pack)
    return t(
      'theme.status.couldNotLoad',
      'The pictures of this pack could not be loaded. Check your connection and try again.',
    );
  for (const name of manifestFiles(pack.manifest)) {
    const f = pack.files[name];
    if (!f || f.bytes.length === 0)
      return t('theme.status.pictureMissing', 'The picture {name} is missing.', { name });
    if (mimeOf(name, f.bytes) === undefined)
      return t('theme.status.pictureBroken', 'The file {name} is not a real picture.', { name });
  }
  return null;
}

/**
 * The status of one package: its pictures are all there and readable and, for an expansion package,
 * its core package is installed and is of the family the expansion package names.
 */
export function packStatus(
  summary: PackSummary,
  pack: StoredPack | undefined,
  list: readonly PackSummary[],
): PackStatus {
  const pictures = pictureProblem(pack);
  if (pictures) return bad(pictures);
  if (!summary.box) return OK;
  if (!summary.extends)
    return bad(
      t('theme.status.namesNoCorePack', 'This expansion pack names no core pack. Import it again.'),
    );
  const core = list.find((p) => p.id === summary.extends && !p.box);
  if (!core)
    return bad(
      t('theme.status.needsCorePack', 'Needs the core pack {id}. Import it.', {
        id: summary.extends,
      }),
    );
  if (!summary.family || summary.family !== core.family)
    return bad(
      t(
        'theme.status.otherFamily',
        'Made for the family {family}, but {name} is of another family.',
        {
          family: summary.family ?? '?',
          name: core.name,
        },
      ),
    );
  return OK;
}

/** A family as the dialog draws it: its core package and the expansion packages made for that core package. */
export interface FamilyBlock {
  /** Stable key for the list. */
  readonly key: string;
  /** The family id in capitals, or the name of a core package that has no family. */
  readonly label: string;
  /** The core package, or undefined when the expansion packages name one that is not installed. */
  readonly core: PackSummary | undefined;
  /** The id of the core package (the one the expansion packages name, when it is not installed). */
  readonly coreId: string;
  readonly expansions: readonly PackSummary[];
}

/** The blocks of the list: each core package with its expansion packages, then expansion packages with no core package. */
export function familyBlocks(list: readonly PackSummary[]): FamilyBlock[] {
  const cores = list.filter((p) => !p.box);
  const blocks: FamilyBlock[] = cores.map((core) => ({
    key: core.id,
    label: (core.family ?? core.name).toUpperCase(),
    core,
    coreId: core.id,
    expansions: list.filter((p) => p.box && p.extends === core.id),
  }));
  const orphans = list.filter((p) => p.box && !cores.some((c) => c.id === p.extends));
  for (const id of new Set(orphans.map((p) => p.extends ?? ''))) {
    const mine = orphans.filter((p) => (p.extends ?? '') === id);
    blocks.push({
      key: `missing:${id}`,
      label: (mine[0]?.family ?? id ?? '').toUpperCase(),
      core: undefined,
      coreId: id,
      expansions: mine,
    });
  }
  return blocks;
}

/** A family is fine only if every package of it is. */
export function familyStatus(
  block: FamilyBlock,
  statuses: Readonly<Record<string, PackStatus | undefined>>,
): PackStatus | undefined {
  const parts = [
    block.core
      ? statuses[block.core.id]
      : bad(t('theme.status.coreMissing', 'The core pack is not installed.')),
    ...block.expansions.map((e) => statuses[e.id]),
  ];
  if (parts.some((p) => p === undefined)) return undefined; // still being checked
  const first = parts.find((p) => p && !p.ok);
  return first ?? OK;
}
