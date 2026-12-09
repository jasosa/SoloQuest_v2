import { useEffect, useRef, useState } from 'react';
import type { ElementDetails } from './elementDetails';
import { t } from '../../i18n/t';

/**
 * The "Details" row of a margin note (decision 127): a toggle, closed by default, with what the
 * players may know about the element. Closes when another element is tapped (the note is
 * remounted with a new `key`).
 */
export function DetailsRow({ details }: { details: ElementDetails }) {
  const [open, setOpen] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  // a tall note scrolls inside: bring the opened details into view
  useEffect(() => {
    if (open) body.current?.scrollIntoView?.({ block: 'nearest' });
  }, [open]);
  return (
    <div className="dt">
      <button
        className="btn alt"
        aria-expanded={open}
        data-testid="details-toggle"
        onClick={() => setOpen(!open)}
      >
        {t('play.DetailsRow.details', 'Details')}
      </button>
      {open && (
        <div className="dt-body" data-testid="details" ref={body}>
          <p className="dt-what">{details.what}</p>
          {details.facts.map((f) => (
            <p key={f} className="dt-fact">
              {f}
            </p>
          ))}
          {details.buttons.length > 0 && (
            <p className="dt-fact">
              {t('play.DetailsRow.buttonsHere', 'Buttons here: {list}', {
                list: details.buttons.join(', '),
              })}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
