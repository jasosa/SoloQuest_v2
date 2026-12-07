import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { board } from '../../engine/board/board';
import { Furniture } from '../board/Furniture';
import { Dialog } from '../shared/Frame';
import { color } from '../shared/tokens';
import { MONSTER_LETTER } from '../play/monsterCodes';
import { ThemeScope } from './activeTheme';
import { checkPack, type PictureSize } from './check';
import {
  BoardArt,
  blockPiece,
  doorPiece,
  edgeDoorPiece,
  floorCell,
  squarePiece,
  teamTokenBox,
  tilePiece,
  tokenBox,
  tunnelPiece,
} from './draw';
import { expansionLayout, expansionMissing, type ExpansionLayout } from './expansion';
import { manifestFiles, themeFromPack, type PackManifest, type StoredPack } from './pack';
import {
  adjustableSlots,
  GROUP_NAMES,
  isNoTune,
  NO_TUNE,
  tuneOfSlot,
  withTune,
  type SlotGroup,
  type SlotTune,
} from './tune';
import { OFFSET_MAX, SCALE_MAX, SCALE_MIN, type Theme } from './theme';
import {
  COLS,
  OX,
  OY,
  ROWS,
  SAMPLE_BLOCKS,
  SAMPLE_DOORS,
  SAMPLE_FURNITURE,
  SAMPLE_MONSTERS,
  SAMPLE_TRAPS,
  U,
  teamSample,
  slotBox,
  type Box,
} from './previewSample';
import { t } from '../../i18n/t';

/**
 * The pack preview (backlog, decision 78): a sample board that shows every slot of a pack with the same
 * drawing code the game uses, a check of the pictures (too small, wrong shape for the board) and the
 * slots the pack leaves empty. It is how a pack author sees the result without opening a quest.
 */

/** The view that zooms in on a picture: a few squares around it, 3 wide for every 2 high. */
function closeUpView(box: Box, cols = board.width, rows = board.height): string {
  let w = Math.max(6 * U, box.w + 2 * U);
  let h = (w * 2) / 3;
  if (h < box.h + U) {
    h = box.h + U;
    w = h * 1.5;
  }
  // never past the edge of the board, where there is nothing to draw
  const x = Math.min(Math.max(0, box.x + box.w / 2 - w / 2), Math.max(0, cols * U - w));
  const y = Math.min(Math.max(0, box.y + box.h / 2 - h / 2), Math.max(0, rows * U - h));
  return `${x} ${y} ${w} ${h}`;
}

/**
 * The sample of an expansion pack: its own slots on plain floor. Enemy tokens and the block, the entry
 * and exit doors on a wall line, the ice tunnel designs, and the tile pictures at their footprint.
 */
function ExpansionSample({
  theme,
  layout,
  selected,
  onSelect,
  view,
}: {
  theme: Theme;
  layout: ExpansionLayout;
  selected: string | null;
  onSelect(id: string): void;
  view?: string | null;
}) {
  const tag = (id: string, node: ReactNode, key = id) => (
    <g
      key={key}
      data-slot={id}
      className={selected === id ? 'pv-sel' : undefined}
      style={{ cursor: 'pointer' }}
      onClick={() => onSelect(id)}
    >
      {node}
    </g>
  );
  const nodes: ReactNode[] = [];
  for (let y = 0; y < layout.rows; y++)
    for (let x = 0; x < layout.cols; x++)
      nodes.push(floorCell(theme, x, y, U, false, `f${x},${y}`));
  // tiles first, so the tokens and doors lie over them
  for (const it of layout.items) {
    if (it.kind !== 'tile') continue;
    const cells: [number, number][] = [];
    for (let y = 0; y < it.h; y++) for (let x = 0; x < it.w; x++) cells.push([it.x + x, it.y + y]);
    nodes.push(tag(it.slot, tilePiece(theme, it.key, cells, U), `tile-${it.id}-${it.x}-${it.y}`));
  }
  for (const it of layout.items) {
    if (it.kind === 'enemy') {
      const href = theme.enemy?.[it.id];
      if (!href) continue;
      nodes.push(
        tag(
          `enemy.${it.id}`,
          <image
            href={href}
            {...tokenBox(theme, 'goblin', (it.x + 0.5) * U, (it.y + 0.5) * U, U, it.id)}
            preserveAspectRatio="xMidYMid meet"
          />,
        ),
      );
    } else if (it.kind === 'team') {
      const pic = teamTokenBox(theme, it.id, (it.x + 0.5) * U, (it.y + 0.5) * U, U);
      if (!pic) continue;
      nodes.push(tag(`team.${it.id}`, <image {...pic} preserveAspectRatio="xMidYMid meet" />));
    } else if (it.kind === 'block') {
      nodes.push(
        tag(
          'block.single',
          squarePiece(theme, { group: 'block', key: 'single' }, it.x, it.y, U, 'block'),
        ),
      );
    } else if (it.kind === 'edgeDoor') {
      const kind = it.id === 'ironEntry' ? 'ironEntry' : 'woodenExit';
      const wx = it.x * U;
      const wy = (it.y + 0.5) * U;
      nodes.push(
        tag(
          `edgeDoor.${kind}`,
          <g>
            <line
              x1={wx}
              y1={it.y * U}
              x2={wx}
              y2={(it.y + 1) * U}
              stroke={color.ink}
              strokeWidth={2.5}
            />
            {edgeDoorPiece(theme, kind, false, wx, wy, 1, 0, U)}
          </g>,
        ),
      );
    } else if (it.kind === 'tunnel') {
      nodes.push(tag(`tunnel.${it.id}`, tunnelPiece(theme, Number(it.id), it.x, it.y, U)));
    }
  }
  return (
    <svg
      viewBox={view ?? `0 0 ${layout.cols * U} ${layout.rows * U}`}
      width="100%"
      role="img"
      aria-label={t('theme.PackPreview.sampleBoard', 'Sample board')}
      data-testid="pack-sample"
      style={{ display: 'block', border: '1.5px solid var(--ink)', background: color.floor }}
    >
      {nodes}
    </svg>
  );
}

/** The sample board: every slot of the theme, with the built-in drawing where the pack has no picture. */
function Sample({
  theme,
  selected,
  onSelect,
  view,
}: {
  theme: Theme;
  selected: string | null;
  onSelect(id: string): void;
  /** A `viewBox` to zoom in with; the whole sample when left out. */
  view?: string | null;
}) {
  /** A picture of the sample that can be clicked to adjust it. */
  const tag = (id: string, key: string, node: ReactNode) => (
    <g
      key={key}
      data-slot={id}
      className={selected === id ? 'pv-sel' : undefined}
      style={{ cursor: 'pointer' }}
      onClick={() => onSelect(id)}
    >
      {node}
    </g>
  );
  const nodes: ReactNode[] = [];

  // the floor
  if (theme.board)
    nodes.push(
      <rect
        key="bg"
        x={0}
        y={0}
        width={board.width * U}
        height={board.height * U}
        fill="url(#pv-board)"
      />,
    );
  else
    for (let sy = 0; sy < ROWS; sy++)
      for (let sx = 0; sx < COLS; sx++)
        nodes.push(floorCell(theme, sx + OX, sy + OY, U, false, `f${sx},${sy}`, 'pv-board'));

  // furniture
  for (const f of SAMPLE_FURNITURE)
    nodes.push(tag(`furniture.${f.type}`, f.id, <Furniture f={f} board={board} />));

  // monsters, row 9
  for (const { type: mt, cell } of SAMPLE_MONSTERS) {
    const x = (cell[0] + 0.5) * U;
    const y = (cell[1] + 0.5) * U;
    const href = theme.monster?.[mt];
    const item = href ? (
      <image href={href} {...tokenBox(theme, mt, x, y, U)} preserveAspectRatio="xMidYMid meet" />
    ) : (
      <g>
        <circle
          cx={x}
          cy={y}
          r={13.5}
          fill="var(--green)"
          stroke={color.tokenText}
          strokeWidth={2}
        />
        <text
          x={x}
          y={y + 4.2}
          textAnchor="middle"
          fill={color.tokenText}
          fontFamily="Bonum"
          fontWeight={700}
          fontSize={11.5}
        >
          {MONSTER_LETTER[mt]}
        </text>
      </g>
    );
    nodes.push(tag(`monster.${mt}`, `m${mt}`, item));
  }

  // team pictures, row 4: the core heroes (a letter coin where the pack has no picture), then other members
  for (const { id, cell } of teamSample(Object.keys(theme.team ?? {}))) {
    const x = (cell[0] + 0.5) * U;
    const y = (cell[1] + 0.5) * U;
    const pic = teamTokenBox(theme, id, x, y, U);
    nodes.push(
      tag(
        `team.${id}`,
        `team-${id}`,
        pic ? (
          <image {...pic} preserveAspectRatio="xMidYMid meet" />
        ) : (
          <g>
            <circle cx={x} cy={y} r={13.5} fill={color.ink} />
            <text
              x={x}
              y={y + 4.2}
              textAnchor="middle"
              fill={color.tokenText}
              fontFamily="Bonum"
              fontWeight={700}
              fontSize={11.5}
            >
              {id.charAt(0).toUpperCase()}
            </text>
          </g>
        ),
      ),
    );
  }

  // blocks: a single square, two side by side, two standing (as play draws them)
  const blockSquare = (x: number, y: number) => (
    <rect
      key={`${x},${y}`}
      x={x * U + 2}
      y={y * U + 2}
      width={U - 4}
      height={U - 4}
      fill={color.white}
      stroke={color.ink}
      strokeWidth={1.5}
    />
  );
  for (const b of SAMPLE_BLOCKS) {
    const together = b.key === 'double' ? blockPiece(theme, b.cells, U, b.id) : null;
    nodes.push(
      tag(
        `block.${b.key}`,
        b.id,
        together ?? (
          <g>
            {b.cells.map(([x, y]) => (
              <g key={`${x},${y}`}>
                {squarePiece(theme, { group: 'block', key: 'single' }, x, y, U, 'block') ??
                  blockSquare(x, y)}
              </g>
            ))}
          </g>
        ),
      ),
    );
  }

  // doors on a short wall line: closed, open, secret and false door, then closed and secret in a vertical wall
  for (const d of SAMPLE_DOORS) {
    const x = d.ex * U;
    const y = d.ey * U;
    const v = d.vertical;
    const builtIn = (
      <g>
        <rect
          x={x - (v ? 5 : 12)}
          y={y - (v ? 12 : 5)}
          width={v ? 10 : 24}
          height={v ? 24 : 10}
          fill={d.kind === 'open' ? color.floor : color.white}
          stroke={color.ink}
          strokeWidth={1.6}
          strokeDasharray={d.kind === 'secret' ? '3 2' : undefined}
        />
        {d.kind === 'falseDoor' && (
          <path
            d={`M ${x - 5} ${y - 5} L ${x + 5} ${y + 5} M ${x + 5} ${y - 5} L ${x - 5} ${y + 5}`}
            stroke={color.ink}
            strokeWidth={1.6}
          />
        )}
      </g>
    );
    nodes.push(
      tag(
        `door.${d.kind}`,
        d.id,
        <g>
          <line
            x1={v ? x : x - U / 2}
            y1={v ? y - U / 2 : y}
            x2={v ? x : x + U / 2}
            y2={v ? y + U / 2 : y}
            stroke={color.ink}
            strokeWidth={2.5}
          />
          {doorPiece(theme, d.kind, x, y, v, U) ?? builtIn}
        </g>,
      ),
    );
  }

  // traps, row 10
  for (const { key: k, cell } of SAMPLE_TRAPS) {
    const [x, y] = cell;
    nodes.push(
      tag(
        `trap.${k}`,
        `t${k}`,
        squarePiece(theme, { group: 'trap', key: k }, x, y, U, 'trap') ?? (
          <g>
            <polygon
              points={`${(x + 0.5) * U},${(y + 0.5) * U - 13} ${(x + 0.5) * U + 13},${(y + 0.5) * U + 10} ${(x + 0.5) * U - 13},${(y + 0.5) * U + 10}`}
              fill={color.white}
              stroke={color.ink}
              strokeWidth={1.8}
              strokeLinejoin="round"
            />
            <text
              x={(x + 0.5) * U}
              y={(y + 0.5) * U + 7}
              textAnchor="middle"
              fill={color.ink}
              fontFamily="Bonum"
              fontWeight={700}
              fontSize={14}
            >
              ?
            </text>
          </g>
        ),
      ),
    );
  }

  return (
    <svg
      viewBox={view ?? `${OX * U} ${OY * U} ${COLS * U} ${ROWS * U}`}
      width="100%"
      role="img"
      aria-label={t('theme.PackPreview.sampleBoard', 'Sample board')}
      data-testid="pack-sample"
      style={{ display: 'block', border: '1.5px solid var(--ink)', background: color.floor }}
    >
      <defs>
        <BoardArt id="pv-board" theme={theme} w={board.width} h={board.height} size={U} />
      </defs>
      {nodes}
    </svg>
  );
}

/**
 * One knob: a slider with - and + buttons (44 px, so a finger can make small steps) and its value. A tap
 * on a button moves it one step (1%); held down it repeats, and after a second it moves in steps of five.
 */
function Knob({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format(v: number): string;
  onChange(v: number): void;
}) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v * 100) / 100)));
  // the repeat reads the value as it is now, not as it was when the button was pressed
  const now = useRef(value);
  useLayoutEffect(() => {
    now.current = value;
  });
  const timer = useRef(0);
  const stop = () => {
    window.clearTimeout(timer.current);
    window.clearInterval(timer.current);
    timer.current = 0;
  };
  useEffect(() => stop, []);
  const hold = (dir: 1 | -1) => {
    stop();
    set(now.current + dir * step);
    let ticks = 0;
    timer.current = window.setTimeout(() => {
      timer.current = window.setInterval(() => {
        ticks += 1;
        set(now.current + dir * step * (ticks > 12 ? 5 : 1));
      }, 70);
    }, 450);
  };
  return (
    <div className="pv-knob">
      <div className="pv-kh">
        <span className="pv-kl">{label}</span>
        <output className="pv-kv">{format(value)}</output>
      </div>
      <div className="pv-kr">
        <button
          className="chip"
          aria-label={`${label}: less`}
          onPointerDown={(e) => {
            e.preventDefault();
            hold(-1);
          }}
          onPointerUp={stop}
          onPointerLeave={stop}
          onPointerCancel={stop}
          onClick={(e) => {
            // a click from the keyboard has no pointer press before it
            if (e.detail === 0) set(now.current - step);
          }}
        >
          {'\u2212'}
        </button>
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => set(Number(e.target.value))}
        />
        <button
          className="chip"
          aria-label={`${label}: more`}
          onPointerDown={(e) => {
            e.preventDefault();
            hold(1);
          }}
          onPointerUp={stop}
          onPointerLeave={stop}
          onPointerCancel={stop}
          onClick={(e) => {
            if (e.detail === 0) set(now.current + step);
          }}
        >
          +
        </button>
      </div>
    </div>
  );
}

export function PackPreview({
  pack,
  onClose,
  onSave,
}: {
  pack: StoredPack;
  onClose(): void;
  /** Keep the adjusted manifest (the dialog that opened this preview stores the pack). */
  onSave?: (manifest: PackManifest) => Promise<void>;
}) {
  const [draft, setDraft] = useState<PackManifest>(pack.manifest);
  const [slot, setSlot] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // while a picture is picked the sample zooms in on it (it is hard to judge at the size of the sample)
  const [closeUp, setCloseUp] = useState(true);
  // every picture of the pack as an object URL, made once (an adjustment must not read the files
  // again) and freed when the preview closes. The free waits one tick, so a development re-run of
  // the effect (React strict mode) keeps the URLs.
  const urls = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(pack.files).map(([name, f]) => [
          name,
          URL.createObjectURL(new Blob([f.bytes as BlobPart], { type: f.mime })),
        ]),
      ),
    [pack.files],
  );
  const freeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    clearTimeout(freeTimer.current);
    return () => {
      freeTimer.current = setTimeout(
        () => Object.values(urls).forEach((u) => URL.revokeObjectURL(u)),
        0,
      );
    };
  }, [urls]);
  const theme = useMemo(
    () => themeFromPack({ manifest: draft, files: pack.files }, (file) => urls[file] ?? ''),
    [draft, pack, urls],
  );
  const files = useMemo(() => manifestFiles(pack.manifest), [pack]);
  const [sizes, setSizes] = useState<Record<string, PictureSize>>({});
  const fileBytes = useMemo(
    () => Object.fromEntries(Object.entries(pack.files).map(([name, f]) => [name, f.bytes.length])),
    [pack],
  );
  // the real size of every picture, to tell which ones would look soft
  useEffect(() => {
    let live = true;
    const found: Record<string, PictureSize> = {};
    let left = files.length;
    if (left === 0 || Object.keys(urls).length === 0) return;
    for (const file of files) {
      const img = new Image();
      const done = () => {
        left -= 1;
        if (left === 0 && live) setSizes({ ...found });
      };
      img.onload = () => {
        found[file] = { w: img.naturalWidth, h: img.naturalHeight };
        done();
      };
      img.onerror = done;
      img.src = urls[file] ?? '';
    }
    return () => {
      live = false;
    };
  }, [files, urls]);
  // an expansion pack extends a core pack: it is shown with its own slots, and the core slots are not missing
  const expansion = draft.box !== undefined;
  const check = useMemo(() => {
    const c = checkPack(draft, sizes, fileBytes);
    return expansion ? { ...c, missing: expansionMissing(draft) } : c;
  }, [draft, sizes, fileBytes, expansion]);
  const layout = useMemo(() => (expansion ? expansionLayout(theme) : null), [expansion, theme]);
  const boardSize = pack.manifest.board ? sizes[pack.manifest.board] : undefined;

  const slots = useMemo(() => adjustableSlots(draft), [draft]);
  const current = slot && slots.some((s) => s.id === slot) ? slot : null;
  const tune = current ? tuneOfSlot(draft, current) : NO_TUNE;
  const eb = current && layout ? layout.boxes[current] : undefined;
  const box = current
    ? eb
      ? { x: eb.x * U, y: eb.y * U, w: eb.w * U, h: eb.h * U }
      : layout
        ? null
        : slotBox(current, Object.keys(theme.team ?? {}))
    : null;
  const view =
    box && closeUp
      ? layout
        ? closeUpView(box, layout.cols, layout.rows)
        : closeUpView(box)
      : null;
  const changed = JSON.stringify(draft) !== JSON.stringify(pack.manifest);
  const change = (next: Partial<SlotTune>) => {
    if (!current) return;
    setDraft((m) => withTune(m, current, { ...tuneOfSlot(m, current), ...next }));
  };
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const sq = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(2)} square`;

  return (
    <Dialog
      title={t('theme.PackPreview.preview', 'Preview: {name}', { name: pack.manifest.name })}
      wide
      onClose={changed ? undefined : onClose}
      foot={
        <>
          {changed && onSave && (
            <span className="pv-unsaved" role="status">
              {t('theme.PackPreview.unsavedChanges', 'Unsaved changes')}
            </span>
          )}
          <button className="btn alt" autoFocus={!changed} onClick={onClose}>
            {changed
              ? t('theme.PackPreview.closeWithoutSaving', 'Close without saving')
              : t('theme.PackPreview.close', 'Close')}
          </button>
          {onSave && (
            <button
              className="btn"
              disabled={!changed || saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await onSave(draft);
                } finally {
                  setSaving(false);
                }
              }}
            >
              {t('theme.PackPreview.saveChanges', 'Save changes')}
            </button>
          )}
        </>
      }
    >
      <ThemeScope theme={theme}>
        <div data-testid="pack-preview">
          <div className="lbl">{t('theme.PackPreview.check', 'Check')}</div>
          {check.warnings.length === 0 ? (
            <p className="fr-help" role="status">
              {t('theme.PackPreview.noProblemsFoundWith', 'No problems found with the pictures.')}
            </p>
          ) : (
            <div role="status">
              <ul className="pv-warnings">
                {check.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          {check.missing.length > 0 && (
            <p className="fr-help" data-testid="pack-missing">
              {t(
                'theme.PackPreview.notInThisPack',
                'Not in this pack (the built-in drawing is used): {names}.',
                { names: check.missing.join(', ') },
              )}
            </p>
          )}
          <div
            className={
              onSave && slots.length > 0 ? (current ? 'pv-work pinned' : 'pv-work') : undefined
            }
            data-testid="pack-work"
          >
            <div className="pv-left">
              <div className="pv-views">
                <div className="lbl">
                  {view
                    ? t('theme.PackPreview.closeUp', 'Close-up')
                    : t('theme.PackPreview.onTheBoard', 'On the board')}
                </div>
                {box && (
                  <button
                    className="chip"
                    data-testid="pack-closeup"
                    aria-pressed={closeUp}
                    onClick={() => setCloseUp(!closeUp)}
                  >
                    {closeUp
                      ? t('theme.PackPreview.showTheWholeSample', 'Show the whole sample')
                      : t('theme.PackPreview.closeUp', 'Close-up')}
                  </button>
                )}
              </div>
              {layout ? (
                <ExpansionSample
                  theme={theme}
                  layout={layout}
                  selected={current}
                  onSelect={setSlot}
                  view={view}
                />
              ) : (
                <Sample theme={theme} selected={current} onSelect={setSlot} view={view} />
              )}
            </div>
            {onSave && slots.length > 0 && (
              <div className="pv-adjust" data-testid="pack-adjust">
                <div className="lbl">
                  {t('theme.PackPreview.adjustAPicture', 'Adjust a picture')}
                </div>
                <select
                  className="fr-sel"
                  aria-label={t('theme.PackPreview.pictureToAdjust', 'Picture to adjust')}
                  value={current ?? ''}
                  onChange={(e) => setSlot(e.target.value || null)}
                >
                  <option value="">
                    {t('theme.PackPreview.chooseAPicture', 'Choose a picture')}
                  </option>
                  {(Object.keys(GROUP_NAMES) as SlotGroup[]).map((g) => {
                    const inGroup = slots.filter((x) => x.group === g);
                    return inGroup.length === 0 ? null : (
                      <optgroup key={g} label={GROUP_NAMES[g]}>
                        {inGroup.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.label}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
                {current ? (
                  <>
                    <Knob
                      label={t('theme.PackPreview.size', 'Size')}
                      value={tune.scale}
                      min={SCALE_MIN}
                      max={SCALE_MAX}
                      step={0.01}
                      format={pct}
                      onChange={(v) => change({ scale: v })}
                    />
                    <Knob
                      label={t('theme.PackPreview.right', 'Right')}
                      value={tune.offset[0]}
                      min={-OFFSET_MAX}
                      max={OFFSET_MAX}
                      step={0.01}
                      format={sq}
                      onChange={(v) => change({ offset: [v, tune.offset[1]] })}
                    />
                    <Knob
                      label={t('theme.PackPreview.down', 'Down')}
                      value={tune.offset[1]}
                      min={-OFFSET_MAX}
                      max={OFFSET_MAX}
                      step={0.01}
                      format={sq}
                      onChange={(v) => change({ offset: [tune.offset[0], v] })}
                    />
                    <button
                      className="btn alt"
                      disabled={isNoTune(tune)}
                      onClick={() => change(NO_TUNE)}
                    >
                      {t('theme.PackPreview.resetThisPicture', 'Reset this picture')}
                    </button>
                  </>
                ) : (
                  <p className="fr-help">
                    {t(
                      'theme.PackPreview.chooseAPictureHere',
                      'Choose a picture here, or tap one in the sample.',
                    )}
                  </p>
                )}
              </div>
            )}
          </div>
          <p className="fr-help">
            {layout
              ? t(
                  'theme.PackPreview.squaresAre34PxExpansion',
                  'Squares are 34 px; the real board shows them up to twice as big. Rows: enemy tokens and the block, team pictures, then the entry and exit doors on a wall line and the ice tunnels, then the tiles at their size. Tap an enemy, door, tunnel or tile to adjust it.',
                )
              : t(
                  'theme.PackPreview.squaresAre34PxSample',
                  'Squares are 34 px; the real board shows them up to twice as big. From the top: furniture (one bookcase standing the other way), a double block standing, the stairs, team pictures (the four heroes, then the other members the pack has), doors on a wall line (closed, open, secret, false, then closed and secret in a vertical wall), monsters with a single and a double block, then traps (hidden, then one per kind). Tap a picture to adjust it.',
                )}
          </p>
          {pack.manifest.board && (
            <>
              <div className="lbl pv-gap">
                {t('theme.PackPreview.boardPicture', 'Board picture{size}', {
                  size: boardSize ? ` (${boardSize.w} x ${boardSize.h} px)` : '',
                })}
              </div>
              <img
                className="pv-board"
                src={urls[pack.manifest.board] ?? ''}
                alt={t('theme.PackPreview.theBoardPicture', 'The board picture')}
              />
            </>
          )}
        </div>
      </ThemeScope>
    </Dialog>
  );
}
