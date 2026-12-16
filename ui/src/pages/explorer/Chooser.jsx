import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { WORDS, fill } from '@tapestry/explorerWords';
import { announceFloatingOpen, onOtherFloatingOpen } from '@tapestry/explorerFloating';
import { boldWords } from './ChangeFailure';
import { useReadAll, IN, FAILED } from './readAll';
import Skeleton from './Skeleton';

/**
 * The chooser of a field whose values are a concept's elements (story tapestry-explorer-change #4, AC2; ADR
 * tapestry-explorer-change/0004 Decision 4; design guide, "The chooser"). A secondary button that reads "Choose a
 * {concept}" until a choice is made, then the chosen element's name; pressed, a floating card under it with the filter
 * box (CH30), one row for each element of the concept, its name and its tapestryKey cut to 8 in mono, and the caption
 * CH31. Choosing closes it, and so does Esc; either way focus returns to the button. One floating thing is open at a time
 * (src/lib/explorerFloating.js). The value a choice gives is tapestry:<tapestryKey>, the form the operation's guard reads;
 * the reader never sees it.
 */

const LIST = '/api/tapestry/graph/list-elements';
const article = (w) => (/^[aeiou]/i.test(String(w)) ? 'an' : 'a');
const nameOf = (row) => (typeof row.name === 'string' && row.name !== '' ? row.name : WORDS.X84);

/**
 * The floating card every chooser shares (story tapestry-explorer-change #8; ADR tapestry-explorer-change/0008 Decision
 * 5): the filter box (CH30), what the chooser lists, and its caption. Esc closes it and goes no further, so a form
 * around it stays open; Enter in the filter box only filters, since a browser would otherwise submit the form around it
 * (review 1 of story #4, blocking 1).
 *
 * `inline` (story tapestry-explorer-change #16; ADR tapestry-explorer-change/0016 Decision 7) draws it as a card's
 * content rather than floating, .explorer-chooser-inline, and puts focus in the filter box as it opens.
 */
export function ChooserShell({ filter, onFilter, onClose, caption = null, inline = false, children }) {
  const filterId = useId();
  const box = useRef(null);
  useEffect(() => { if (inline && box.current) box.current.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const onKeyDown = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
  };
  const onFilterKeyDown = (e) => {
    if (e.key === 'Enter') e.preventDefault();
  };
  return (
    <div className={inline ? 'explorer-chooser explorer-chooser-inline' : 'explorer-chooser'} onKeyDown={onKeyDown}>
      <label htmlFor={filterId} className="body-small explorer-chooser-label">{WORDS.CH30}</label>
      <input id={filterId} ref={box} className="explorer-input" value={filter} onChange={(e) => onFilter(e.target.value)} onKeyDown={onFilterKeyDown} autoComplete="off" />
      {children}
      {caption !== null ? <p className="caption explorer-chooser-caption">{caption}</p> : null}
    </div>
  );
}

/**
 * A chooser's button and its card, one floating thing open at a time (src/lib/explorerFloating.js). `label` is what the
 * button reads; `card(close)` draws the card, and close() shuts it with focus back on the button, as a choice and Esc
 * both do. `name`, given once a choice is made, is the button's own words: its accessible name is then `name` followed
 * by the choice, through aria-labelledby (story tapestry-explorer-change #8; ADR tapestry-explorer-change/0008
 * Decision 4; review 1, NB1).
 */
export function ChooserFrame({ label, name = null, disabled, buttonProps, card }) {
  const [open, setOpen] = useState(false);
  const [focusBack, setFocusBack] = useState(false);
  const id = useId();
  const nameId = `${id}-name`;
  const valueId = `${id}-value`;
  const button = useRef(null);
  useEffect(() => onOtherFloatingOpen(`chooser-${id}`, () => setOpen(false)), [id]);
  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);
  // Focus returns once the card has closed and the button reads the choice, so the button focused is the one drawn.
  useEffect(() => {
    if (!focusBack) return;
    setFocusBack(false);
    if (button.current) button.current.focus();
  }, [focusBack]);
  const close = () => {
    setOpen(false);
    setFocusBack(true);
  };
  const toggle = () => {
    if (!open) announceFloatingOpen(`chooser-${id}`);
    setOpen((o) => !o);
  };
  const { ref: outerRef, ...rest } = buttonProps || {};
  const setRef = (node) => {
    button.current = node;
    if (typeof outerRef === 'function') outerRef(node);
    else if (outerRef) outerRef.current = node;
  };
  return (
    <div className="explorer-chooser-wrap">
      {name !== null ? <span id={nameId} hidden>{name}</span> : null}
      <button
        type="button"
        className="explorer-chooser-button body-small"
        aria-expanded={open}
        aria-labelledby={name !== null ? `${nameId} ${valueId}` : undefined}
        disabled={disabled}
        onClick={toggle}
        ref={setRef}
        {...rest}
      >
        {name !== null ? <span id={valueId}>{label}</span> : label}
      </button>
      {open ? card(close) : null}
    </div>
  );
}

function Choices({ conceptKey, conceptName, current, onChoose, onClose, onReadStatus }) {
  const read = useReadAll(LIST, { concept: conceptKey, pov: 'everyone', limit: '200' }, 'elements', onReadStatus);
  const [filter, setFilter] = useState('');
  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return read.rows.filter((r) => !q || nameOf(r).toLowerCase().includes(q));
  }, [read.rows, filter]);
  return (
    <ChooserShell filter={filter} onFilter={setFilter} onClose={onClose} caption={boldWords(fill(WORDS.CH31, { concept: conceptName }))}>
      {read.state === IN ? (
        <ul className="explorer-chooser-rows">
          {rows.map((r) => (
            <li key={r.tapestryKey}>
              <button
                type="button"
                className={r.tapestryKey === current ? 'explorer-chooser-row explorer-chooser-row-current body-small' : 'explorer-chooser-row body-small'}
                onClick={() => onChoose(r)}
              >
                <span>{nameOf(r)}</span>
                <span className="mono explorer-chooser-key">{String(r.tapestryKey).slice(0, 8)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : read.state === FAILED ? (
        <p className="body-small">{fill(WORDS.X43, { name: conceptName })}</p>
      ) : <Skeleton />}
    </ChooserShell>
  );
}

export default function Chooser({ entry, conceptName, value, valueName, onChange, disabled, buttonProps, onReadStatus }) {
  const current = typeof value === 'string' && value.startsWith('tapestry:') ? value.slice('tapestry:'.length) : null;
  return (
    <ChooserFrame
      label={valueName || `Choose ${article(conceptName)} ${conceptName}`}
      disabled={disabled}
      buttonProps={buttonProps}
      card={(close) => (
        <Choices
          conceptKey={entry.enumerates.concept}
          conceptName={conceptName}
          current={current}
          onClose={close}
          onReadStatus={onReadStatus}
          onChoose={(r) => { onChange(`tapestry:${r.tapestryKey}`, nameOf(r)); close(); }}
        />
      )}
    />
  );
}
