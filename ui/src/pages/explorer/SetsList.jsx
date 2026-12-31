import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Virtuoso } from 'react-virtuoso';
import { WORDS, FILLS, fill, parts, within } from '@tapestry/explorerWords';
import { byName } from '@tapestry/explorerConcept';
import { opensNothing, valueText } from '@tapestry/explorerNonWord';
import { previewRowKey } from '@tapestry/explorerPanels';
import {
  addChoices, changingLine, emptyLineParts, listLineParts, listTitle, lockLine, matching, rowControls, tagControls, tagHintParts,
  takeOutRows, valuesLine,
} from '@tapestry/explorerSetsWorkspace';
import AddToSetChooser from './AddToSetChooser';
import ChangeFailure, { TechnicalDetails, useReload } from './ChangeFailure';
import { Button } from './ds/Button';
import { Card } from './ds/Card';
import FailurePanel from './FailurePanel';
import LockLine from './LockLine';
import MoveOutChooser from './MoveOutChooser';
import Parts from './Parts';
import { Runs } from './Runs';
import SetTag from './SetTag';
import Skeleton from './Skeleton';
import TakeOutCard from './TakeOutCard';
import useTagHint from './useTagHint';
import { controlId } from './useWorkspaceChange';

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
 *
 * Story concept-sets-workspace #4 (ADR concept-sets-workspace/0004 Decisions 1 and 4 to 9): given `ctx` (what the reader
 * may change: explorerSetsWorkspace's { writes, places, index, gone, selection, addRefused, conceptName }) and `change`
 * (useWorkspaceChange), the list offers the changes. Under CH413 and the bar of selected sets, the lock line CH451
 * (explorerSetsWorkspace.lockLine, over the whole result): its first sentence in a LockLine while firmware's tags have no ×, then its second while any
 * tag has none. Each tag of the concept's own sets has its × (CH418), and a tag whose × or move is taken away has its
 * hint (CH450, useTagHint). Before "Preview": "Add to a set…" and "Move out of {set}…" (AddToSetChooser,
 * MoveOutChooser). Under the row: CH422 while its change goes, in a polite live region that stands a render before its
 * words; the take-out's card (TakeOutCard); or a refusal's panel (ChangeFailure), its sentence as runs. While a change goes every change control is aria-disabled. The
 * title takes focus (tabIndex -1) when a change's row leaves the result.
 *
 * Story concept-sets-workspace #5 (ADR concept-sets-workspace/0005 Decision 1): `dragProps(element)` (useSetDrag) makes a
 * row draggable, by its name too: the name's link doesn't drag itself.
 *
 * Story concept-sets-workspace #6: a row's change controls and "Preview" stand in one box at its right end, so they go to
 * the next line together where its tags leave them no room.
 */

const LONG = 200;

/** A polite status line that stands empty for one render, then reads `words`, so a screen reader hears them. */
function ChangingLine({ words }) {
  const [on, setOn] = useState(false);
  useEffect(() => { setOn(true); }, []);
  return <p role="status" aria-live="polite" className="body-small explorer-set-list-changing">{on ? words : null}</p>;
}

export default function SetsList({
  selection, names, conceptName, conceptKey, elements, tally, supersetKey, onSelectAlone, onToggleSet, onClear, link,
  narrow, openPreview, selectedPreviewKey, ctx = null, change = null, onReadStatus, dragProps = () => ({}), onReload = null,
}) {
  const reload = useReload(onReload);
  const id = useId();
  const tagHint = useTagHint();
  const off = !!(change && change.busy);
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
  const shown = text ? result.filter((e) => (e.name || valueText(e) || '').toLowerCase().includes(text)) : result;
  const line = listLineParts(selection, names, conceptName, result.length);
  const several = selection.kind === 'sets' && selection.keys.length > 1;
  const lock = ctx && tally ? lockLine(result, ctx) : { firmware: 0, anyLocked: false };
  const now = change ? change.change : null;

  // A refusal's ways on (Decision 7): the element's page, the other concept's Sets tab, the add CH446 offers, "Try
  // again", or the technical details.
  const ways = (panel, e, name) => panel.ways.map((w, i) => {
    if (w.way === 'open') return <Link key={i} className="explorer-text-control body-small" {...link({ node: e.tapestryKey, from: conceptKey }, { table: 'sets', name })}>{w.label}</Link>;
    if (w.way === 'other') return <Link key={i} className="explorer-text-control body-small" {...link({ concept: w.concept.tapestryKey, tab: 'sets' }, { table: 'sets', name: w.concept.name || WORDS.X84 })}>{w.label}</Link>;
    if (w.way === 'add-to') return <button key={i} type="button" className="explorer-text-control body-small" aria-disabled={off || undefined} onClick={change.addTo}>{w.label}</button>;
    if (w.way === 'reload') return <Button key={i} variant="secondary" type="button" onClick={reload}>{w.label}</Button>;
    if (w.way === 'retry') return <Button key={i} variant="secondary" type="button" aria-disabled={off || undefined} onClick={change.tryAgain}>{w.label}</Button>;
    return <TechnicalDetails key={i} detail={(panel.answer && panel.answer.code) || 'unknown'} />;
  });

  // What stands under a row: CH422 while its change goes, the take-out's card, or a refusal's panel.
  const under = (e, name) => {
    const mine = now && now.element && now.element.tapestryKey === e.tapestryKey;
    if (mine && now.confirmed) {
      return (
        <TakeOutCard
          name={now.element.name}
          set={now.set.name}
          rows={takeOutRows(now.plan, ctx.index, conceptName)}
          values={valuesLine(now.plan, now.element.name, conceptName)}
          going={now.phase !== 'confirm'}
          off={now.phase !== 'confirm'}
          onTake={change.confirm}
          onKeep={change.keep}
        />
      );
    }
    if (mine && change.busy) {
      return <ChangingLine words={changingLine(now.kind, { name: now.element.name, set: now.set ? now.set.name : null, to: now.to ? now.to.name : null })} />;
    }
    const panel = change && change.panel && change.panel.element.tapestryKey === e.tapestryKey ? change.panel : null;
    if (!panel) return null;
    return (
      <ChangeFailure
        answer={panel.answer}
        title={panel.titleRuns || panel.title}
        sentence={panel.lock ? <LockLine sentence={panel.runs} sentOff={!!panel.lock.cameOn} /> : <Runs of={panel.runs} />}
        titleRef={change.panelTitleRef}
        ways={ways(panel, e, name)}
        onReload={onReload}
        dryRun={!!panel.dryRun}
      />
    );
  };

  const row = (e) => {
    const name = e.name || valueText(e) || WORDS.X84;
    const tags = byName((e.sets || []).filter((s) => s.tapestryKey && s.tapestryKey !== supersetKey));
    const previewed = selectedPreviewKey !== null && selectedPreviewKey === previewRowKey({ kind: 'word', key: e.tapestryKey });
    const rc = ctx && change ? rowControls(e, selection, ctx) : { add: false, move: null };
    const ref = (control, setKey) => (change ? change.refFor(controlId(e.tapestryKey, control, setKey)) : undefined);
    const fromName = rc.move ? ((e.sets || []).find((s) => s.tapestryKey === rc.move.from) || {}).name || WORDS.X84 : null;
    const below = ctx && change ? under(e, name) : null;
    return (
      <>
        <div className="explorer-set-list-row" {...dragProps(e)}>
          {opensNothing(e)
            ? <span ref={ref('name')} tabIndex={-1} className="explorer-set-list-name body-small">{name}</span>
            : <Link ref={ref('name')} draggable={false} className="explorer-set-list-name body-small" {...link({ node: e.tapestryKey, from: conceptKey }, { table: 'sets', name })}>{name}</Link>}
          <span className="explorer-set-list-tags">
            {tags.map((s) => {
              const set = s.name || WORDS.X84;
              const tc = ctx && change ? tagControls(e, s, ctx) : { takeOut: false, hint: null };
              const hint = tc.hint ? tagHintParts(e, s, ctx) : [];
              return (
                <SetTag
                  key={s.tapestryKey}
                  name={set}
                  onSelect={() => onSelectAlone(s.tapestryKey)}
                  onTakeOut={tc.takeOut ? () => { change.takeOut(e, { tapestryKey: s.tapestryKey, name: set }); } : null}
                  takeOutLabel={fill(WORDS.CH418[1], { name, set })}
                  hint={hint.length ? { parts: hint, ...tagHint.bind(`${e.tapestryKey}|${s.tapestryKey}`) } : null}
                  off={off}
                  xRef={ref('x', s.tapestryKey)}
                />
              );
            })}
          </span>
          {rc.add || rc.move ? <span className="explorer-set-list-break" aria-hidden="true" /> : null}
          <span className="explorer-set-list-end">
            {rc.add || rc.move ? (
              <span className="explorer-set-list-controls">
                {rc.add ? (
                  <AddToSetChooser
                    name={name}
                    choices={addChoices(e, ctx.index, ctx.places)}
                    conceptName={conceptName}
                    off={off}
                    onChoose={(set) => { change.add(e, set); }}
                    buttonRef={ref('add')}
                  />
                ) : null}
                {rc.move ? (
                  <MoveOutChooser
                    node={e.tapestryKey}
                    name={name}
                    from={rc.move.from}
                    fromName={fromName}
                    label={rc.move.label}
                    conceptKey={conceptKey}
                    conceptName={conceptName}
                    off={off}
                    onChoose={(to) => { change.move(e, rc.move.from, to); }}
                    onRefused={(code, author) => change.moveRefused(e, rc.move.from, code, author)}
                    onReadStatus={onReadStatus}
                    buttonRef={ref('move')}
                  />
                ) : null}
              </span>
            ) : null}
            {opensNothing(e) ? null : (
              <button
                type="button"
                className="explorer-text-control body-small explorer-set-list-preview"
                aria-pressed={previewed}
                aria-label={fill(WORDS.AN1, { name })}
                onClick={(ev) => openPreview({ kind: 'word', key: e.tapestryKey, name, fromConceptKey: conceptKey, fromConceptName: conceptName, row: e }, ev ? ev.currentTarget : null)}
              >
                {WORDS.X69}
              </button>
            )}
          </span>
        </div>
        {below ? <div className="explorer-set-list-under">{below}</div> : null}
      </>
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
        <h2 ref={change ? change.titleRef : undefined} tabIndex={-1} className="h4 explorer-set-list-title">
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
        {lock.firmware || lock.anyLocked ? (
          <p className="body-small explorer-set-lock-line">
            {lock.firmware ? <LockLine sentence={fill(WORDS.CH451[0], { n: lock.firmware.toLocaleString('en-US') })} /> : null}
            {lock.firmware && lock.anyLocked ? ' ' : null}
            {lock.anyLocked ? <span>{WORDS.CH451[1]}</span> : null}
          </p>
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
