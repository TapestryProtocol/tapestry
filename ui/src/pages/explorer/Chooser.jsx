import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { WORDS, fill } from '@tapestry/explorerWords';
import { announceFloatingOpen, onOtherFloatingOpen } from '@tapestry/explorerFloating';
import { boldWords } from './ChangeFailure';
import { Button } from './ds/Button';
import { useReadAll, IN, FAILED } from './readAll';
import Skeleton from './Skeleton';

/**
 * The chooser of a field whose values are a concept's elements (story tapestry-explorer-change #4, AC2; ADR
 * tapestry-explorer-change/0004 Decision 4; design guide, "The chooser"). A secondary button that reads "Choose a
 * {concept}" until a choice is made, then the chosen element's name; pressed, a floating card under it with the filter
 * box (CH30), one row for each element of the concept, its name and its tapestryKey cut to 8 in mono, and the caption
 * CH31. Choosing closes it, and so does Esc; either way focus returns to the button. One floating thing is open at a time
 * (src/lib/explorerFloating.js). The value a choice gives is tapestry:<tapestryKey>, the form the operation's guard reads;
 * the reader never sees it. For a property whose values have a format (enumerates.format, such as breed.slug), the list
 * is read with valuesFor, a choice gives the value the brain answers for the element, and one with none isn't offered
 * (ADR graph-operations-first-slice/0136 Decision 9).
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

/**
 * The floating card of a chooser whose caller reads its rows (story tapestry-explorer-change #19; ADR
 * tapestry-explorer-change/0019 Decision 6): the filter box, a row for each row given that the filter keeps, its name,
 * its note (such as "superset") and its key cut to 8 in mono, then the caption, or `nothingCaption(words)` when the
 * filter keeps none. While the rows read, `readingCaption` over still bars; a failed read, `failedTitle` and "Try
 * again" when `onTryAgain` is given.
 */
export function ChooserCard({ state, rows, current = null, rowKey = (r) => r.tapestryKey, rowName = nameOf, rowNote = null, caption = null, nothingCaption = null, readingCaption = null, failedTitle, onTryAgain = null, onChoose, onClose }) {
  const [filter, setFilter] = useState('');
  const kept = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return (rows || []).filter((r) => !q || rowName(r).toLowerCase().includes(q));
  }, [rows, filter, rowName]);
  const nothing = state === IN && nothingCaption && filter.trim() !== '' && kept.length === 0;
  return (
    <ChooserShell filter={filter} onFilter={setFilter} onClose={onClose} caption={nothing ? nothingCaption(filter.trim()) : caption}>
      {state === IN ? (
        <ul className="explorer-chooser-rows">
          {kept.map((r) => (
            <li key={rowKey(r)}>
              <button
                type="button"
                className={rowKey(r) === current ? 'explorer-chooser-row explorer-chooser-row-current body-small' : 'explorer-chooser-row body-small'}
                onClick={() => onChoose(r)}
              >
                <span>{rowName(r)}</span>
                {rowNote ? rowNote(r) : null}
                <span className="mono explorer-chooser-key">{String(rowKey(r)).slice(0, 8)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : state === FAILED ? (
        <>
          <p className="body-small">{failedTitle}</p>
          {onTryAgain ? <Button variant="secondary" type="button" onClick={onTryAgain}>{WORDS.X33}</Button> : null}
        </>
      ) : (
        <>
          {readingCaption ? <p className="body-small">{readingCaption}</p> : null}
          <Skeleton />
        </>
      )}
    </ChooserShell>
  );
}

/** Whether a chooser's field takes its values in a format, and the read that lists its elements, with each one's value then. */
export const hasFormat = (entry) => !!(entry && entry.enumerates && entry.enumerates.format && entry.property);
// With a format the list is the owner's own point of view's: only elements that count may give a value or its name, since
// anyone may publish one that repeats another's text.
export const choicesQuery = (entry) => ({ concept: entry.enumerates.concept, pov: hasFormat(entry) ? 'owner' : 'everyone', limit: '200', ...(hasFormat(entry) ? { valuesFor: entry.property } : {}) });
/** What the field holds to name the element of a row. */
const valueFor = (entry, r) => (hasFormat(entry) ? r.value : `tapestry:${r.tapestryKey}`);

function Choices({ entry, conceptName, value, onChoose, onClose, onReadStatus }) {
  const read = useReadAll(LIST, choicesQuery(entry), 'elements', onReadStatus);
  const format = hasFormat(entry);
  const rows = useMemo(() => (format ? (read.rows || []).filter((r) => typeof r.value === 'string') : read.rows), [format, read.rows]);
  const held = format ? (rows || []).find((r) => r.value === value) : null;
  const current = held ? held.tapestryKey : typeof value === 'string' && value.startsWith('tapestry:') ? value.slice('tapestry:'.length) : null;
  return (
    <ChooserCard
      state={read.state}
      rows={rows}
      current={current}
      caption={boldWords(fill(WORDS.CH31, { concept: conceptName }))}
      failedTitle={fill(WORDS.X43, { name: conceptName })}
      onChoose={onChoose}
      onClose={onClose}
    />
  );
}

/**
 * The chooser of a field that holds a list of a concept's elements (ADR fibercode-v2/0008): the elements chosen, in the
 * order they are held, each with "Move up" but the first and "Remove", over the chooser's button, which adds one at the
 * end. The order is the author's and an element may be chosen twice, as a sentence may hold a word twice; what the JSON
 * Schema refuses of either comes back under the input. `value` is a list of tapestry:<tapestryKey>, or of values in the property's format, `names` each one's
 * name by its value. After a move or a removal focus goes to the button, since the control pressed may be gone.
 */
export function ListChooser({ entry, conceptName, value, names, onChange, disabled, buttonProps, onReadStatus }) {
  const list = Array.isArray(value) ? value : [];
  const known = names && typeof names === 'object' ? names : {};
  const button = useRef(null);
  const nameOfValue = (v) => (Object.hasOwn(known, v) && known[v]) || (v.startsWith('tapestry:') ? `${v.slice('tapestry:'.length, 'tapestry:'.length + 8)}…` : v);
  const { ref: outerRef, ...rest } = buttonProps || {};
  const setRef = (node) => {
    button.current = node;
    if (typeof outerRef === 'function') outerRef(node);
    else if (outerRef) outerRef.current = node;
  };
  const change = (next) => {
    onChange(next, known);
    if (button.current) button.current.focus();
  };
  return (
    <>
      {list.length ? (
        <ol className="explorer-chosen body-small">
          {list.map((v, i) => {
            const words = { name: nameOfValue(v), field: entry.label };
            return (
              <li key={`${i}-${v}`}>
                <span className="explorer-chosen-name">{words.name}</span>
                {i > 0 ? (
                  <button type="button" className="explorer-text-control body-small" disabled={disabled} aria-label={fill(WORDS.CH501[1], words)} onClick={() => change([...list.slice(0, i - 1), v, list[i - 1], ...list.slice(i + 1)])}>
                    {WORDS.CH501[0]}
                  </button>
                ) : null}
                <button type="button" className="explorer-text-control body-small" disabled={disabled} aria-label={fill(WORDS.CH502[1], words)} onClick={() => change(list.filter((x, at) => at !== i))}>
                  {WORDS.CH502[0]}
                </button>
              </li>
            );
          })}
        </ol>
      ) : null}
      <ChooserFrame
        label={list.length ? fill(WORDS.CH500, { concept: conceptName }) : `Choose ${article(conceptName)} ${conceptName}`}
        disabled={disabled}
        buttonProps={{ ...rest, ref: setRef }}
        card={(close) => (
          <Choices
            entry={entry}
            conceptName={conceptName}
            value={null}
            onClose={close}
            onReadStatus={onReadStatus}
            onChoose={(r) => {
              const v = valueFor(entry, r);
              onChange([...list, v], { ...known, [v]: nameOf(r) });
              close();
            }}
          />
        )}
      />
    </>
  );
}

export default function Chooser({ entry, conceptName, value, valueName, onChange, disabled, buttonProps, onReadStatus }) {
  return (
    <ChooserFrame
      label={valueName || `Choose ${article(conceptName)} ${conceptName}`}
      disabled={disabled}
      buttonProps={buttonProps}
      card={(close) => (
        <Choices
          entry={entry}
          conceptName={conceptName}
          value={value}
          onClose={close}
          onReadStatus={onReadStatus}
          onChoose={(r) => { onChange(valueFor(entry, r), nameOf(r)); close(); }}
        />
      )}
    />
  );
}
