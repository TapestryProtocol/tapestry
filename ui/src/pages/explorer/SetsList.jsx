import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Virtuoso } from 'react-virtuoso';
import { WORDS, FILLS, fill, parts, within } from '@tapestry/explorerWords';
import { byName } from '@tapestry/explorerConcept';
import { previewRowKey } from '@tapestry/explorerPanels';
import { emptyLineParts, listLineParts, listTitle, matching } from '@tapestry/explorerSetsWorkspace';
import { Button } from './ds/Button';
import { Card } from './ds/Card';
import FailurePanel from './FailurePanel';
import Parts from './Parts';
import SetTag from './SetTag';
import Skeleton from './Skeleton';

/**
 * The list card of the sets workspace (story concept-sets-workspace #3; ADR concept-sets-workspace/0003 Decisions 6, 7,
 * 8 and 9; design guide, "A concept's sets workspace (A12.16)"). Its title and line name what is selected (CH412,
 * CH413); with two sets or more, the bar of selected sets (CH414); then the elements every selected set holds, A to Z,
 * each with its name as a link, its direct sets but the superset as tags that select that set (CH419), and "Preview".
 * The head (title, line, bar, the strip and the filter box) stays; the card's scroll box holds the rows. Past 200 rows
 * only the rows in view are drawn (Virtuoso): in that scroll box at 1024 px and wider, and in the window's scroll
 * under 1024 px. It offers nothing to change.
 *
 * The filter box shows when the result holds more than 10 rows, and filters only then. Its text belongs to one
 * selection: a new selection clears it. A filter that matches nothing reads X80 with "Clear the filter" (B34), which
 * empties the box and moves focus to it, as the tables' does.
 *
 * While the first page of elements reads: X85 over still bars, then CH416. A failed first page: X43 with "Try again".
 * A later page that failed: CH417 over the rows read so far, with "Try again", which reads them again from the first
 * page while the rows stay. A selection that holds nothing: CH415; a concept with no elements: X107 and X108.
 */

const LONG = 200;

export default function SetsList({
  selection, names, conceptName, conceptKey, elements, tally, supersetKey, onSelectAlone, onToggleSet, onClear, link,
  narrow, openPreview, selectedPreviewKey,
}) {
  const id = useId();
  const selectionKey = selection.kind === 'sets' ? `sets:${selection.keys.join('.')}` : selection.kind;
  const [filter, setFilter] = useState('');
  const [filterFor, setFilterFor] = useState(selectionKey);
  if (filterFor !== selectionKey) {
    setFilterFor(selectionKey);
    setFilter('');
  }
  const [scroller, setScroller] = useState(null);
  const filterRef = useRef(null);
  const clearFilter = () => {
    setFilter('');
    if (filterRef.current) filterRef.current.focus();
  };
  // The status region stands in the card from its first render and takes X85 a render later, so a screen reader hears it.
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);

  const result = tally ? matching(elements.rows, selection, tally) : [];
  const firstRead = elements.state === 'reading' && !elements.retrying;
  const firstFailed = elements.state === 'failed' && !elements.rows.length;
  const boxShows = !firstRead && !firstFailed && result.length > 10;
  const text = boxShows ? filter.toLowerCase() : '';
  const shown = text ? result.filter((e) => typeof e.name === 'string' && e.name.toLowerCase().includes(text)) : result;
  const line = listLineParts(selection, names, conceptName, result.length);
  const several = selection.kind === 'sets' && selection.keys.length > 1;

  const row = (e) => {
    const name = e.name || WORDS.X84;
    const tags = byName((e.sets || []).filter((s) => s.tapestryKey && s.tapestryKey !== supersetKey));
    const previewed = selectedPreviewKey !== null && selectedPreviewKey === previewRowKey({ kind: 'word', key: e.tapestryKey });
    return (
      <div className="explorer-set-list-row">
        <Link className="explorer-set-list-name body-small" {...link({ node: e.tapestryKey, from: conceptKey }, { table: 'sets', name })}>{name}</Link>
        <span className="explorer-set-list-tags">
          {tags.map((s) => <SetTag key={s.tapestryKey} name={s.name || WORDS.X84} onSelect={() => onSelectAlone(s.tapestryKey)} />)}
        </span>
        <button
          type="button"
          className="explorer-text-control body-small explorer-set-list-preview"
          aria-pressed={previewed}
          aria-label={fill(WORDS.AN1, { name })}
          onClick={() => openPreview({ kind: 'word', key: e.tapestryKey, name, fromConceptKey: conceptKey, fromConceptName: conceptName, row: e })}
        >
          {WORDS.X69}
        </button>
      </div>
    );
  };

  let body;
  if (firstRead) {
    body = (
      <div className="explorer-set-pad">
        <p role="status" className="body-small">{captionOn ? <Parts of={parts(WORDS.X85[2], { concept: conceptName })} /> : null}</p>
        {elements.read ? <p className="body-small">{fill(WORDS.CH416, { m: elements.read.toLocaleString('en-US') })}</p> : null}
        <Skeleton />
      </div>
    );
  } else if (firstFailed) {
    body = <div className="explorer-set-pad"><FailurePanel title={parts(within(WORDS.X43, 'name', FILLS.elementsOf), { concept: conceptName })} onTryAgain={elements.retry} /></div>;
  } else {
    const empty = result.length ? null : emptyLineParts(selection, names, conceptName, tally ? tally.all : elements.rows.length);
    body = (
      <>
        {empty ? (
          <div className="explorer-set-pad explorer-set-list-empty">
            <p className="body">{empty.title}</p>
            <p className="body-small"><Parts of={empty.sentence} /></p>
            {several ? <button type="button" className="explorer-text-control body-small" aria-label={WORDS.CH414[3]} onClick={onClear}>{WORDS.CH414[2]}</button> : null}
          </div>
        ) : null}
        {result.length && !shown.length ? (
          <div className="explorer-nothing">
            <p className="body-small">{fill(WORDS.X80, { thing: FILLS.elementThing, text: filter })}</p>
            <span><Button variant="secondary" onClick={clearFilter}>{WORDS.B34}</Button></span>
          </div>
        ) : null}
        {shown.length > LONG ? (
          <Virtuoso
            data={shown}
            computeItemKey={(i, e) => e.tapestryKey}
            itemContent={(i, e) => row(e)}
            increaseViewportBy={{ top: 480, bottom: 480 }}
            {...(narrow ? { useWindowScroll: true } : { customScrollParent: scroller || undefined })}
          />
        ) : shown.length ? (
          <ul className="explorer-set-list-rows">{shown.map((e) => <li key={e.tapestryKey}>{row(e)}</li>)}</ul>
        ) : null}
      </>
    );
  }

  return (
    <Card className="explorer-set-card explorer-set-list">
      <div className="explorer-set-pad explorer-set-card-top">
        <h2 className="h4 explorer-set-list-title">
          {selection.kind === 'superset' ? <Parts of={parts(WORDS.CH412[0], { concept: conceptName })} /> : listTitle(selection, names, conceptName)}
        </h2>
        <p className="body-small explorer-set-list-line">
          {line.count}
          {line.sentence ? ' ' : null}
          {line.sentence ? <Parts of={line.sentence} /> : null}
        </p>
        {several ? (
          <div className="explorer-set-bar">
            <span className="body-small">{WORDS.CH414[0]}</span>
            {selection.keys.map((k, i) => (
              <SetTag
                key={k}
                name={names[i]}
                onSelect={() => onSelectAlone(k)}
                onTakeOut={() => onToggleSet(k)}
                takeOutLabel={fill(WORDS.CH414[1], { set: names[i] })}
              />
            ))}
            <button type="button" className="explorer-text-control body-small" aria-label={WORDS.CH414[3]} onClick={onClear}>{WORDS.CH414[2]}</button>
          </div>
        ) : null}
        {!firstRead && elements.state === 'failed' && elements.rows.length ? (
          <FailurePanel strip title={parts(WORDS.CH417, { concept: conceptName, m: elements.rows.length.toLocaleString('en-US') })} onTryAgain={elements.retry} />
        ) : null}
        {boxShows ? (
          <span className="explorer-filter explorer-set-list-filter">
            <label htmlFor={`${id}-filter`} className="body-small">{WORDS.X79[2]}</label>
            <input ref={filterRef} id={`${id}-filter`} className="explorer-input body-small" value={filter} onChange={(e) => setFilter(e.target.value)} />
          </span>
        ) : null}
      </div>
      <div ref={setScroller} className="explorer-set-scroll">
        {body}
      </div>
    </Card>
  );
}
