import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { board } from '../../engine/board/board';
import type { FurnitureDef } from '../../engine/quest/schema';
import { Furniture } from '../board/Furniture';
import { Dialog } from '../shared/Frame';
import { color } from '../shared/tokens';
import { t } from '../../i18n/t';
import { ThemeScope } from './activeTheme';
import { RockPattern } from './draw';
import type { StoredPack } from './pack';
import { replacementPairs, type BuiltIn, type Pair } from './pairs';
import { CLASSIC_THEME } from './theme';

/**
 * The preview of a package (decision 125): for every element it replaces, the built-in drawing on the
 * left and the picture of the package on the right, at the same size, with the element's name and size.
 */

/** The widest a picture is drawn, in px; a square is drawn at twice its size on the board (68 px) unless the element is large. */
const MAX_PX = 220;
const SQUARE = 34;

/** Furniture is drawn by the board's own component, so it needs squares of the real board to stand on. */
function furnitureAt(type: FurnitureDef['type'], w: number, h: number): FurnitureDef {
  const cells: [number, number][] = [];
  const x0 = type === 'stairs' ? 1 : 3;
  const y0 = type === 'stairs' ? 14 : 10;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cells.push([x0 + x, y0 + y]);
  return { id: 'preview', type, cells };
}

/** How the app draws the element with no pack, in a box of `w` x `h` squares of `s` px. */
function BuiltInDrawing({ pair, s }: { pair: Pair; s: number }) {
  const [w, h] = pair.cells;
  const W = w * s;
  const H = h * s;
  const b: BuiltIn = pair.builtIn;
  const k = s / SQUARE; // the drawings below are made for 34 px a square
  const inSquare = (draw: ReactNode) => (
    <g transform={`scale(${k})`}>
      <g transform={`translate(${(w * SQUARE) / 2 - SQUARE / 2} ${(h * SQUARE) / 2 - SQUARE / 2})`}>
        {draw}
      </g>
    </g>
  );
  let body: ReactNode = null;
  switch (b.kind) {
    case 'board':
      body = (
        <>
          <rect width={W} height={H} fill={color.floor} stroke={color.ink} strokeWidth={2} />
          <rect
            x={W * 0.08}
            y={H * 0.1}
            width={W * 0.4}
            height={H * 0.45}
            fill="none"
            stroke={color.ink}
            strokeWidth={1.5}
          />
          <rect
            x={W * 0.55}
            y={H * 0.3}
            width={W * 0.35}
            height={H * 0.5}
            fill="none"
            stroke={color.ink}
            strokeWidth={1.5}
          />
        </>
      );
      break;
    case 'floor':
      body = (
        <rect
          width={W}
          height={H}
          fill={b.corridor ? color.corridor : color.floor}
          stroke={color.cellLine}
          strokeWidth={1}
        />
      );
      break;
    case 'rock':
      body = (
        <>
          <defs>
            <RockPattern id={`pr-${pair.id}`} theme={CLASSIC_THEME} size={s} />
          </defs>
          <rect width={W} height={H} fill={`url(#pr-${pair.id})`} />
        </>
      );
      break;
    case 'wall':
      body = (
        <line
          x1={0}
          y1={H / 2}
          x2={W}
          y2={H / 2}
          stroke={color.ink}
          strokeWidth={3.2}
          strokeLinecap="square"
        />
      );
      break;
    case 'door':
      body = inSquare(
        <>
          <rect
            x={5}
            y={12}
            width={24}
            height={10}
            fill={color.white}
            stroke={color.ink}
            strokeWidth={1.6}
            strokeDasharray={b.which === 'secret' ? '3 2' : undefined}
            opacity={b.which === 'open' ? 0.45 : 1}
          />
          {b.which === 'false' && (
            <path
              d="M 12 12 L 22 22 M 22 12 L 12 22"
              fill="none"
              stroke={color.ink}
              strokeWidth={1.6}
            />
          )}
        </>,
      );
      break;
    case 'block':
      body = (
        <>
          {Array.from({ length: b.double ? 2 : 1 }, (_, i) => (
            <g key={i} transform={`translate(${i * s} 0) scale(${k})`}>
              <rect
                x={2}
                y={2}
                width={30}
                height={30}
                fill={color.white}
                stroke={color.ink}
                strokeWidth={1.5}
              />
              {[1, 2, 3].map((n) => (
                <line
                  key={n}
                  x1={2}
                  y1={2 + n * 7.5}
                  x2={32}
                  y2={2 + n * 7.5}
                  stroke={color.ink}
                  strokeWidth={1}
                />
              ))}
            </g>
          ))}
        </>
      );
      break;
    case 'trap':
      body = inSquare(
        <>
          <polygon
            points="17,4 30,27 4,27"
            fill={color.white}
            stroke={color.ink}
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <text
            x={17}
            y={24}
            textAnchor="middle"
            fill={color.ink}
            fontFamily="Bonum"
            fontWeight={700}
            fontSize={14}
          >
            ?
          </text>
        </>,
      );
      break;
    case 'monster':
      body = inSquare(
        <>
          <circle
            cx={17}
            cy={17}
            r={13.5}
            fill={b.ice ? 'var(--ice)' : 'var(--green)'}
            stroke={color.tokenText}
            strokeWidth={2}
          />
          <text
            x={17}
            y={21}
            textAnchor="middle"
            fill={color.tokenText}
            fontFamily="Bonum"
            fontWeight={700}
            fontSize={11.5}
          >
            {b.letter}
          </text>
        </>,
      );
      break;
    case 'team':
      body = inSquare(
        <>
          <circle
            cx={17}
            cy={17}
            r={15}
            fill={b.style === 'hero' ? color.ink : 'var(--paper-3)'}
            stroke={color.ink}
            strokeWidth={2}
            strokeDasharray={b.style === 'npc' ? '4 3' : undefined}
          />
          <text
            x={17}
            y={21.5}
            textAnchor="middle"
            fill={b.style === 'hero' ? color.tokenText : color.ink}
            fontFamily="Bonum"
            fontWeight={700}
            fontSize={13}
          >
            {b.letter}
          </text>
        </>,
      );
      break;
    case 'furniture':
      body = (
        <ThemeScope theme={CLASSIC_THEME}>
          <svg
            width={W}
            height={H}
            viewBox={`${(b.type === 'stairs' ? 1 : 3) * SQUARE} ${(b.type === 'stairs' ? 14 : 10) * SQUARE} ${w * SQUARE} ${h * SQUARE}`}
          >
            <Furniture f={furnitureAt(b.type, w, h)} board={board} />
          </svg>
        </ThemeScope>
      );
      break;
    case 'tile':
      body = (
        <>
          <rect
            x={2}
            y={2}
            width={W - 4}
            height={H - 4}
            fill="var(--ice)"
            fillOpacity={0.3}
            stroke="var(--ice)"
            strokeWidth={2.5}
            strokeDasharray="7 4"
          />
          <text
            x={W / 2}
            y={H / 2 + 3}
            textAnchor="middle"
            fill={color.ink}
            stroke={color.paper}
            strokeWidth={3}
            paintOrder="stroke"
            fontFamily="Bonum"
            fontWeight={700}
            fontSize={9}
          >
            {b.label.toUpperCase()}
          </text>
        </>
      );
      break;
    case 'tunnel':
      body = inSquare(
        <>
          <rect
            x={3}
            y={3}
            width={28}
            height={28}
            rx={5}
            fill="var(--ice)"
            stroke={color.ink}
            strokeWidth={1.5}
          />
          <ellipse
            cx={17}
            cy={17}
            rx={9.5}
            ry={6.5}
            transform="rotate(-30 17 17)"
            fill="none"
            stroke={color.tokenText}
            strokeWidth={1.4}
            strokeDasharray="3 2"
          />
          <text
            x={17}
            y={21.5}
            textAnchor="middle"
            fill={color.tokenText}
            fontFamily="Bonum"
            fontWeight={700}
            fontSize={13}
          >
            {b.design}
          </text>
        </>,
      );
      break;
    case 'edgeDoor': {
      const iron = b.door === 'ironEntry';
      body = inSquare(
        <>
          <rect
            x={11}
            y={2}
            width={12}
            height={30}
            fill={iron ? color.ink : color.white}
            stroke={color.ink}
            strokeWidth={1.6}
          />
          <polygon
            points={iron ? '17,17 8,11 8,23' : '17,17 26,11 26,23'}
            fill={iron ? color.white : color.ink}
          />
        </>,
      );
      break;
    }
  }
  return (
    <svg
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={t('theme.PackPairs.builtIn', 'Built-in drawing of {name}', { name: pair.name })}
      data-pair-builtin={pair.id}
    >
      {body}
    </svg>
  );
}

/** The pack's pictures as object URLs, freed when the preview closes. */
function useUrls(pack: StoredPack): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    const made: Record<string, string> = {};
    for (const [name, f] of Object.entries(pack.files))
      made[name] = URL.createObjectURL(new Blob([f.bytes as BlobPart], { type: f.mime }));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- object URLs are made on the client and freed on cleanup
    setUrls(made);
    return () => Object.values(made).forEach((u) => URL.revokeObjectURL(u));
  }, [pack]);
  return urls;
}

export function PackPairs({
  pack,
  onClose,
  onAdjust,
  onExport,
  onDelete,
}: {
  pack: StoredPack;
  onClose(): void;
  /** Left out: no knobs for this package (an expansion package, or one with no core pictures). */
  onAdjust?: (() => void) | undefined;
  onExport(): void;
  /** Left out: the package cannot be deleted (it ships with the app). */
  onDelete?: (() => void) | undefined;
}) {
  const { pairs, kept } = useMemo(() => replacementPairs(pack.manifest), [pack]);
  const urls = useUrls(pack);
  const [deleting, setDeleting] = useState(false);
  const groups = [...new Set(pairs.map((p) => p.group))];

  return (
    <Dialog
      title={t('theme.PackPairs.preview', 'Preview: {name}', { name: pack.manifest.name })}
      wide
      onClose={onClose}
      foot={
        <>
          <button className="btn alt" onClick={onExport}>
            {t('theme.PackPairs.export', 'Export')}
          </button>
          {onAdjust && (
            <button className="btn alt" onClick={onAdjust}>
              {t('theme.PackPairs.adjust', 'Adjust pictures')}
            </button>
          )}
          {onDelete &&
            (deleting ? (
              <button className="btn alt" onClick={onDelete}>
                {t('theme.PackPairs.reallyDelete', 'Really delete')}
              </button>
            ) : (
              <button className="btn alt" onClick={() => setDeleting(true)}>
                {t('theme.PackPairs.delete', 'Delete')}
              </button>
            ))}
          <button className="btn" autoFocus onClick={onClose}>
            {t('theme.PackPairs.close', 'Close')}
          </button>
        </>
      }
    >
      <p className="fr-help" data-testid="pairs-summary">
        {t(
          'theme.PackPairs.replaces',
          'Replaces {n} built-in drawings. Left: the built-in drawing. Right: this package.',
          {
            n: pairs.length,
          },
        )}
      </p>
      <div data-testid="pairs">
        {groups.map((g) => (
          <section key={g} className="pp-group">
            <h3 className="pp-head">{g}</h3>
            {pairs
              .filter((p) => p.group === g)
              .map((p) => {
                const s = Math.min(2 * SQUARE, MAX_PX / Math.max(p.cells[0], p.cells[1]));
                return (
                  <div key={p.id} className="pp-row" data-pair={p.id}>
                    <div className="pp-name">{p.name}</div>
                    <div className="pp-cell">
                      <BuiltInDrawing pair={p} s={s} />
                    </div>
                    <span className="pp-arrow" aria-hidden="true">
                      {'→'}
                    </span>
                    <div className="pp-cell">
                      {urls[p.file] && (
                        <img
                          src={urls[p.file]}
                          alt={t('theme.PackPairs.picture', 'Picture of {name}', { name: p.name })}
                          width={p.cells[0] * s}
                          height={p.cells[1] * s}
                          style={{ objectFit: 'contain' }}
                          data-pair-image={p.id}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
          </section>
        ))}
      </div>
      {kept.length > 0 && (
        <p className="fr-help" data-testid="pairs-kept">
          {t('theme.PackPairs.keeps', 'Keeps the built-in look: {names}.', {
            names: kept.join(', '),
          })}
        </p>
      )}
    </Dialog>
  );
}
