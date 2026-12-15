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

function Choices({ conceptKey, conceptName, current, onChoose, onClose, onReadStatus }) {
  const read = useReadAll(LIST, { concept: conceptKey, pov: 'everyone', limit: '200' }, 'elements', onReadStatus);
  const [filter, setFilter] = useState('');
  const filterId = useId();
  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return read.rows.filter((r) => !q || nameOf(r).toLowerCase().includes(q));
  }, [read.rows, filter]);
  const onKeyDown = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
  };
  // Enter in the filter box only filters: a browser would otherwise submit the form around it and make the element with
  // this field still empty (review 1 of story #4, blocking 1).
  const onFilterKeyDown = (e) => {
    if (e.key === 'Enter') e.preventDefault();
  };
  return (
    <div className="explorer-chooser" onKeyDown={onKeyDown}>
      <label htmlFor={filterId} className="body-small explorer-chooser-label">{WORDS.CH30}</label>
      <input id={filterId} className="explorer-input" value={filter} onChange={(e) => setFilter(e.target.value)} onKeyDown={onFilterKeyDown} autoComplete="off" />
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
      <p className="caption explorer-chooser-caption">{boldWords(fill(WORDS.CH31, { concept: conceptName }))}</p>
    </div>
  );
}

export default function Chooser({ entry, conceptName, value, valueName, onChange, disabled, buttonProps, onReadStatus }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const button = useRef(null);
  useEffect(() => onOtherFloatingOpen(`chooser-${id}`, () => setOpen(false)), [id]);
  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);
  const current = typeof value === 'string' && value.startsWith('tapestry:') ? value.slice('tapestry:'.length) : null;
  const close = () => {
    setOpen(false);
    if (button.current) button.current.focus();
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
      <button
        type="button"
        className="explorer-chooser-button body-small"
        aria-expanded={open}
        disabled={disabled}
        onClick={toggle}
        ref={setRef}
        {...rest}
      >
        {valueName || `Choose ${article(conceptName)} ${conceptName}`}
      </button>
      {open ? (
        <Choices
          conceptKey={entry.enumerates.concept}
          conceptName={conceptName}
          current={current}
          onClose={close}
          onReadStatus={onReadStatus}
          onChoose={(r) => { onChange(`tapestry:${r.tapestryKey}`, nameOf(r)); close(); }}
        />
      ) : null}
    </div>
  );
}
