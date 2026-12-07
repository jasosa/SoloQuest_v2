import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isQuotaError,
  NO_SELECTION,
  type ActiveSelection,
  type PackSummary,
  type ThemeStore,
} from '../../persist/themes';
import { packs as questPacks } from '../packs';
import { Dialog } from '../shared/Frame';
import {
  applyPack,
  normalizeSelection,
  refreshTheme,
  removePack,
  selectionLine,
  stopPack,
  type Change,
} from './activate';
import { PackPairs } from './PackPairs';
import { PACK_EXTENSION, PACK_MAX_BYTES, readPack, writePack, type StoredPack } from './pack';
import { PackPreview } from './PackPreview';
import {
  familyBlocks,
  familyStatus,
  packStatus,
  type FamilyBlock,
  type PackStatus,
} from './status';
import { adjustableSlots } from './tune';
import { t } from '../../i18n/t';

function download(name: string, bytes: Uint8Array): void {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/zip' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A check or a cross: the shape says it, the colour only helps. */
function Mark({ ok }: { ok: boolean | undefined }) {
  if (ok === undefined) return <span className="tx-mark-gap" aria-hidden="true" />;
  return (
    <svg viewBox="0 0 24 24" width={26} height={26} aria-hidden="true" focusable="false">
      {ok ? (
        <path
          d="M4 12.5 L9.5 18 L20 6"
          fill="none"
          stroke="currentColor"
          strokeWidth={3.4}
          strokeLinecap="square"
        />
      ) : (
        <path
          d="M5 5 L19 19 M19 5 L5 19"
          fill="none"
          stroke="currentColor"
          strokeWidth={3.4}
          strokeLinecap="square"
        />
      )}
    </svg>
  );
}

function Eye() {
  return (
    <svg viewBox="0 0 28 20" width={28} height={20} aria-hidden="true" focusable="false">
      <path
        d="M2 10 C7 2 21 2 26 10 C21 18 7 18 2 10 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
      />
      <circle cx={14} cy={10} r={4} fill="currentColor" />
    </svg>
  );
}

/** The name a quest pack goes by, from the registry of quest packs ("Frozen Horror"). */
const boxName = (box: string) =>
  questPacks.packs.find((p) => p.manifest.id === box)?.manifest.name ?? box;

/**
 * Choose the look of the board (decisions 78, 99 and 125): the built-in one, or a family of texture
 * packages, each with a status, a preview of what it replaces, and its optional expansion packages.
 */
export function TexturesDialog({ store, onClose }: { store: ThemeStore; onClose(): void }) {
  const [packs, setPacks] = useState<PackSummary[]>([]);
  const [selection, setSelection] = useState<ActiveSelection>(NO_SELECTION);
  const [statuses, setStatuses] = useState<Record<string, PackStatus>>({});
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  /** The row whose problem is shown under it (a package id, or `family:key`). */
  const [shown, setShown] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState<StoredPack | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    const list = await store.list();
    setPacks(list);
    setSelection(normalizeSelection(await store.getSelection(), list));
  }, [store]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the list is read from the device store
    void refresh();
  }, [refresh]);

  // the status of every package: its pictures are all there and readable, its core package is right
  useEffect(() => {
    let live = true;
    void (async () => {
      const next: Record<string, PackStatus> = {};
      for (const p of packs) next[p.id] = packStatus(p, await store.load(p.id), packs);
      if (live) setStatuses(next);
    })();
    return () => {
      live = false;
    };
  }, [packs, store]);

  const inUse = (id: string) => selection.core === id || selection.expansions.includes(id);
  const blocks = familyBlocks(packs);

  const report = (r: Change) => {
    if (r.message) setMessage({ text: r.message, bad: !r.ok });
    else setMessage(null);
  };

  const stopAll = async () => {
    if (selection.core) report(await stopPack(store, selection.core));
    else setMessage(null);
    setShown(null);
    await refresh();
  };

  /** Use a family: its core package and every expansion package that is fine. */
  const selectFamily = async (b: FamilyBlock) => {
    const core = b.core;
    const st = core ? statuses[core.id] : undefined;
    if (!core || (st && !st.ok)) {
      setShown(`family:${b.key}`);
      return;
    }
    setShown(null);
    let result = await applyPack(store, core.id);
    for (const e of b.expansions) {
      // a package just imported may not be checked yet: check it now
      const es = statuses[e.id] ?? packStatus(e, await store.load(e.id), packs);
      if (result.ok && es.ok) {
        const r = await applyPack(store, e.id);
        if (!r.ok) result = r;
      }
    }
    report(result);
    await refresh();
  };

  /** An expansion package in the family in use is switched on or off. */
  const toggleExpansion = async (e: PackSummary) => {
    const st = statuses[e.id];
    if (st && !st.ok) {
      setShown(e.id);
      return;
    }
    setShown(null);
    report(inUse(e.id) ? await stopPack(store, e.id) : await applyPack(store, e.id));
    await refresh();
  };

  const onFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: string[] = [];
    const failed: string[] = [];
    let reload = false;
    for (const file of Array.from(files)) {
      if (file.size > PACK_MAX_BYTES + 1024 * 1024) {
        failed.push(
          t(
            'theme.TexturesDialog.thisFileIsToo',
            'This file is too big for a texture pack (about 10 MB at most).',
          ),
        );
        continue;
      }
      const r = readPack(new Uint8Array(await file.arrayBuffer()));
      if (!r.ok) {
        failed.push(r.message);
        continue;
      }
      try {
        await store.save(r.pack);
      } catch (e) {
        failed.push(
          isQuotaError(e)
            ? t(
                'theme.TexturesDialog.noSpaceForPack',
                'This device has no space left for this pack. Delete a pack or free space, then import it again.',
              )
            : t(
                'theme.TexturesDialog.theTexturePackCould',
                'The texture pack could not be stored on this device.',
              ),
        );
        continue;
      }
      // a replaced pack that is in use is loaded again, so the board shows the new pictures
      if (inUse(r.pack.manifest.id)) reload = true;
      added.push(r.pack.manifest.name);
    }
    if (reload) await refreshTheme(store);
    const parts = [
      added.length
        ? t('theme.TexturesDialog.added', 'Added {names}.', { names: added.join(', ') })
        : '',
      ...failed,
    ].filter(Boolean);
    setMessage({ text: parts.join(' '), bad: failed.length > 0 });
    await refresh();
  };

  const open = async (id: string) => {
    setAdjusting(false);
    setPreviewing((await store.load(id)) ?? null);
  };

  /** The reason a row with a problem gives. */
  const reasonOf = (key: string): string | undefined => {
    if (key.startsWith('family:')) {
      const b = blocks.find((x) => `family:${x.key}` === key);
      if (!b) return undefined;
      if (!b.core)
        return t('theme.TexturesDialog.needsCore', 'Needs the core pack {id}. Import it.', {
          id: b.coreId,
        });
      const bad = [b.core, ...b.expansions].find((p) => statuses[p.id] && !statuses[p.id]?.ok);
      return bad ? `${bad.name}: ${statuses[bad.id]?.reason ?? ''}` : undefined;
    }
    return statuses[key]?.reason;
  };

  const markButton = (key: string, label: string, ok: boolean | undefined) => (
    <button
      type="button"
      className="tx-mark"
      data-status={ok === undefined ? 'checking' : ok ? 'ok' : 'problem'}
      aria-label={
        ok === undefined
          ? t('theme.TexturesDialog.checking', '{name}: checking', { name: label })
          : ok
            ? t('theme.TexturesDialog.imported', '{name}: imported', { name: label })
            : t('theme.TexturesDialog.problem', '{name}: problem', { name: label })
      }
      disabled={ok === undefined}
      onClick={() => setShown((s) => (ok === false && s !== key ? key : null))}
    >
      <Mark ok={ok} />
    </button>
  );

  const reasonLine = (key: string) =>
    shown === key && reasonOf(key) ? (
      <p className="tx-reason" role="status" data-testid={`reason-${key}`}>
        {reasonOf(key)}
      </p>
    ) : null;

  const eye = (p: PackSummary) => (
    <button
      type="button"
      className="tx-eye"
      data-testid={`preview-${p.id}`}
      aria-label={t('theme.TexturesDialog.previewOf', 'Preview {name}', { name: p.name })}
      onClick={() => void open(p.id)}
    >
      <Eye />
    </button>
  );

  const adjustable = previewing && adjustableSlots(previewing.manifest).length > 0;

  return (
    <>
      <Dialog
        title={t('theme.TexturesDialog.texturePacks', 'Texture packs')}
        onClose={onClose}
        foot={
          <>
            <button className="btn alt" onClick={() => input.current?.click()}>
              {t('theme.TexturesDialog.import', 'Import')}
            </button>
            <button className="btn" onClick={onClose}>
              {t('theme.TexturesDialog.close', 'Close')}
            </button>
          </>
        }
      >
        <p className="fr-help">
          {t(
            'theme.TexturesDialog.aTexturePackChanges',
            'A texture pack changes how the board looks: floor, walls, doors, furniture and monster pictures. It never changes the rules or your saved games.',
          )}
        </p>
        <input
          ref={input}
          type="file"
          hidden
          multiple
          accept={`${PACK_EXTENSION},application/zip`}
          aria-label={t('theme.TexturesDialog.texturePackFile', 'Texture pack file')}
          onChange={(e) => {
            void onFiles(e.target.files);
            e.target.value = '';
          }}
        />
        {message && (
          <p className="fr-help" role={message.bad ? 'alert' : 'status'}>
            {message.text}
          </p>
        )}
        <p className="fr-help" data-testid="applied">
          {selectionLine(selection, packs) ??
            t('theme.TexturesDialog.builtInLook', 'Built-in look: no pack in use.')}
        </p>
        <ul className="tx-list" data-testid="pack-list">
          <li>
            <div className="tx-line">
              <span className="tx-mark-gap" aria-hidden="true" />
              <button
                type="button"
                className={'tx-row' + (selection.core === null ? ' on' : '')}
                data-testid="builtin"
                aria-pressed={selection.core === null}
                onClick={() => void stopAll()}
              >
                {t('theme.TexturesDialog.builtIn', 'Built-in')}
              </button>
            </div>
          </li>
          {blocks.map((b) => {
            const fam = familyStatus(b, statuses);
            const selected = b.core !== undefined && selection.core === b.core.id;
            const core = b.core;
            const coreStatus = core ? statuses[core.id] : { ok: false };
            return (
              <li key={b.key} className="tx-block" data-family={b.key}>
                <div className="tx-line">
                  {markButton(`family:${b.key}`, b.label, fam?.ok)}
                  <button
                    type="button"
                    className={'tx-row tx-family' + (selected ? ' on' : '')}
                    aria-pressed={selected}
                    onClick={() => void selectFamily(b)}
                  >
                    {b.label}
                  </button>
                </div>
                {reasonLine(`family:${b.key}`)}
                <div className="tx-line tx-core" data-pack={core?.id}>
                  <span className="tx-elbow" aria-hidden="true" />
                  {markButton(
                    core?.id ?? `core:${b.key}`,
                    t('theme.TexturesDialog.coreBox', 'Core Box'),
                    coreStatus?.ok,
                  )}
                  <button
                    type="button"
                    className={'tx-row' + (selected ? ' on' : '')}
                    aria-pressed={selected}
                    onClick={() => void selectFamily(b)}
                  >
                    {t('theme.TexturesDialog.coreBox', 'Core Box')}
                  </button>
                  {core ? eye(core) : <span className="tx-eye-gap" aria-hidden="true" />}
                </div>
                {core && reasonLine(core.id)}
                {b.expansions.map((e) => (
                  <div key={e.id} className="tx-sub">
                    <div className="tx-line tx-exp" data-pack={e.id}>
                      <span className="tx-elbow" aria-hidden="true" />
                      {markButton(e.id, boxName(e.box ?? e.name), statuses[e.id]?.ok)}
                      <button
                        type="button"
                        className={'tx-row' + (inUse(e.id) ? ' on' : '')}
                        aria-pressed={inUse(e.id)}
                        onClick={() => void toggleExpansion(e)}
                      >
                        {boxName(e.box ?? e.name)}
                      </button>
                      {eye(e)}
                    </div>
                    {reasonLine(e.id)}
                  </div>
                ))}
              </li>
            );
          })}
        </ul>
        {packs.length === 0 && (
          <p className="fr-help">
            {t(
              'theme.TexturesDialog.noTexturePackYet',
              'No texture pack yet. Import a {PACK_EXTENSION} file to add one.',
              { PACK_EXTENSION },
            )}
          </p>
        )}
      </Dialog>
      {previewing && !adjusting && (
        <PackPairs
          pack={previewing}
          onClose={() => setPreviewing(null)}
          onAdjust={adjustable ? () => setAdjusting(true) : undefined}
          onExport={() =>
            download(`${previewing.manifest.id}${PACK_EXTENSION}`, writePack(previewing))
          }
          onDelete={
            packs.find((p) => p.id === previewing.manifest.id)?.included
              ? undefined
              : async () => {
                  report(await removePack(store, previewing.manifest.id));
                  setPreviewing(null);
                  await refresh();
                }
          }
        />
      )}
      {previewing && adjusting && (
        <PackPreview
          pack={previewing}
          onClose={() => setAdjusting(false)}
          onSave={async (manifest) => {
            const next: StoredPack = { ...previewing, manifest };
            try {
              await store.save(next);
            } catch (e) {
              setMessage({
                text: isQuotaError(e)
                  ? t(
                      'theme.TexturesDialog.noSpaceForChanges',
                      'This device has no space left for these changes. Delete a pack or free space.',
                    )
                  : t(
                      'theme.TexturesDialog.theChangesCouldNot',
                      'The changes could not be stored on this device.',
                    ),
                bad: true,
              });
              return;
            }
            // a pack in use is loaded again, so the game shows the new sizes at once
            if (inUse(manifest.id)) await refreshTheme(store);
            setPreviewing(next);
            setMessage({
              text: t('theme.TexturesDialog.savedTheChangesTo', 'Saved the changes to {name}.', {
                name: manifest.name,
              }),
              bad: false,
            });
            await refresh();
          }}
        />
      )}
    </>
  );
}
