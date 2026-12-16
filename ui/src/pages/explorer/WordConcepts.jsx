import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, FILLS, fill, parts } from '@tapestry/explorerWords';
import { typesNote } from '@tapestry/explorerWord';
import { RESERVED_KEYS, addToast, fillRuns, lineStates, placeShown, takeOutRefusal, takeOutToast } from '@tapestry/explorerChange';
import { Card } from './ds/Card';
import { Button } from './ds/Button';
import ChangeFailure, { Runs, TechnicalDetails, boldWords } from './ChangeFailure';
import FailurePanel from './FailurePanel';
import Parts from './Parts';
import PlaceAddCard from './PlaceAddCard';
import { Bars, Status } from './Reading';
import SquareTag from './SquareTag';
import { FAILED, IN, READING, useReadOne } from './readAll';
import { useToast } from './ToastContext';
import useChange from './useChange';
import { useTrailLinks } from './useTrail';

/**
 * The card "Concepts {name} is an element of" (X134, with the word's name since tapestry-explorer-change #4) on a word's page (tapestry-explorer-read #5; ADR tapestry-explorer-read/0005
 * Decisions 4 and 7). Its own read, graph list-node-concepts, starts once the page read has answered. A row for each
 * concept in B11's order, the page read's, matched by tapestryKey though the read answers by name: X135 with the concept
 * in bold and the sets that hold the word itself as plain text, or L19 where the read gives no sets. Then X136 with
 * each word type as stored, a square tag in mono, or "Not set" (X83); then X137 when the word types name a concept
 * key the graph does not join the word to. Under the title, a status region stands in every state, as Overview's cards'
 * do: while the card reads, it holds X85's fourth form with FILLS.wordConcepts over still bars (B34), and it is empty
 * once the read lands or fails. A failed read shows X43 with "Try again", which repeats this read alone. A 401 or a
 * 403 goes to the gate.
 *
 * Placing the word in a concept and taking it out (story tapestry-explorer-change #19; ADR tapestry-explorer-change/0019
 * Decisions 1, 5, 6 and 9 to 11). For a writer, on a page whose place is an element, when list-node-concepts says the
 * operations take the node (explorerChange.placeShown), the title stands in a head row with "Add {name} to a concept"
 * (CH5) at its right end, which opens the add card (PlaceAddCard) under the head. Each line's text stands in a block,
 * then by its state (explorerChange.lineStates): "Remove {name} from {concept}" (CH6), which sends remove-from-concept
 * at once; or, on the last concept, CH241 with CH5 and "Delete {name}…" (CH14, when the title row shows it); or nothing.
 * While a change goes, every other control of the card is aria-disabled and ignores presses. After an answer that may
 * have changed the graph, the card and the page read again without blanking, the toast says what changed, and focus
 * goes to the opener or the title once both reads have landed. A take-out's refusal stands as one panel under the
 * lines (explorerChange.takeOutRefusal); a firmware or author's membership loses its CH6 for the visit (`placing`).
 */



const CONCEPTS = '/api/tapestry/graph/list-node-concepts';
const ADD = '/api/tapestry/graph/add-to-concept';
const REMOVE = '/api/tapestry/graph/remove-from-concept';
const NO_REFUSED = new Set();

const named = (name) => (typeof name === 'string' && name !== '' ? name : WORDS.X84);
const typeText = (t) => (typeof t === 'string' ? t : JSON.stringify(t));

/** A line's words: X135 with the concept in bold and the sets as links, or L19 where the read gives no sets. */
function LineText({ c }) {
  const { link } = useTrailLinks();
  const sets = Array.isArray(c.sets) ? c.sets : [];
  if (!sets.length) return <Parts of={parts(WORDS.L19, { concept: named(c.name) })} />;
  const raw = parts(WORDS.X135, { concept: named(c.name), sets: '{sets}' });
  return raw.map((p, i) => {
    if (p.bold) return <strong key={i}>{p.text}</strong>;
    const segs = p.text.split('{sets}');
    return (
      <span key={i}>
        {segs[0]}
        {segs.length > 1 && sets.map((s, j) => (
          <span key={s.tapestryKey || j}>
            {j > 0 ? (j === sets.length - 1 ? ' and ' : ', ') : null}
            {s.tapestryKey
              ? <Link {...link({ node: s.tapestryKey }, { name: named(s.name) })} className="explorer-link">{named(s.name)}</Link>
              : named(s.name)}
          </span>
        ))}
        {segs.slice(1).join('{sets}')}
      </span>
    );
  });
}

function Rows({ data, rows, states = null, control = null, panel = null }) {
  const types = Array.isArray(data.wordTypes) ? data.wordTypes : [];
  const note = typesNote(data.wordTypes, data.concepts.map((c) => c.key));
  return (
    <>
      <ul className="explorer-card-list">
        {rows.map((c, i) => (control
          ? (
            <li key={c.tapestryKey} className={states && states[i] === 'last' ? 'explorer-place-line explorer-place-line-last body-small' : 'explorer-place-line body-small'}>
              <div className="explorer-place-text"><p><LineText c={c} /></p></div>
              {control(c, i)}
            </li>
          )
          : <li key={c.tapestryKey} className="body-small"><LineText c={c} /></li>))}
      </ul>
      {panel}
      <div className="explorer-word-types">
        <p className="caption explorer-label">{WORDS.X136}</p>
        {types.length
          ? <p className="explorer-square-tags">{types.map((t, i) => <SquareTag key={i}>{typeText(t)}</SquareTag>)}</p>
          : <p className="body-small">{WORDS.X83}</p>}
      </div>
      {note && <p className="body-small">{fill(WORDS[note.id][note.form], note.fills)}</p>}
    </>
  );
}

export default function WordConcepts({ nodeKey, name, order, onReadStatus, role = null, place = null, node = null, placing = null, refreshPage = null, deleteWord = null }) {
  const read = useReadOne(CONCEPTS, { node: nodeKey, pov: 'everyone' }, (data) => (Array.isArray(data.concepts) ? data : null), onReadStatus);
  const data = read.state === IN ? read.value : null;
  const title = fill(WORDS.X134, { name: named(name) });
  const word = named(name);
  const rows = data ? order.map((c) => data.concepts.find((x) => x.tapestryKey === c.tapestryKey)).filter(Boolean) : [];
  const shown = !!data && !!placing && placeShown(role, { place }, data.takesMemberships);
  const states = lineStates(rows, placing ? placing.refused : NO_REFUSED);
  const lastAt = states.indexOf('last');
  const lastKey = lastAt >= 0 ? rows[lastAt].tapestryKey : null;
  const add = useChange(ADD);
  const remove = useChange(REMOVE);
  const busy = add.sending || remove.sending;
  const toast = useToast();
  const { link } = useTrailLinks();
  // Which control opened the add card: 'head', 'last:<concept key>' or 'panel'; null while it is closed.
  const [openBy, setOpenBy] = useState(null);
  const [going, setGoing] = useState(null);
  const [panel, setPanel] = useState(null);
  const titleRef = useRef(null);
  const headRef = useRef(null);
  const lastAddRef = useRef(null);
  const panelRef = useRef(null);

  // Focus after a change (ADR 0019 Decision 5; design decision 37): placing.focus names the target, and it moves once the
  // target is drawn; after a change, once both reads have answered again. An opener that is gone gives the title.
  useEffect(() => {
    const f = placing && placing.focus.current;
    if (!f) return;
    if (!f.now && (read.value === f.card || order === f.order)) return;
    let el = null;
    if (f.to === 'panel') el = panelRef.current;
    else if (f.to === 'opener' && f.opener === 'head') el = headRef.current;
    else if (f.to === 'opener' && f.opener === `last:${lastKey}`) el = lastAddRef.current;
    if (!el && f.to !== 'panel') el = titleRef.current;
    if (!el) return;
    placing.focus.current = null;
    el.focus();
  });
  const focusAfter = (to, o = {}) => { if (placing) placing.focus.current = { to, card: read.value, order, ...o }; };
  const readAgain = () => { read.refresh(); if (refreshPage) refreshPage(); };

  const toggle = (by) => {
    if (busy) return;
    if (openBy) { focusAfter('opener', { opener: openBy, now: true }); setOpenBy(null); return; }
    setPanel(null);
    setOpenBy(by);
  };

  const onAdded = (d, concept) => {
    const values = { concept: named(concept.name) };
    if (d && d.outcome === 'already-element') {
      toast.show({ template: WORDS.CH235, name: word, values, closeLabel: fill(WORDS.CH240, { name: word }), tick: false });
    } else {
      const t = addToast(d, { name: word, concept: values.concept });
      toast.show({ ...t, change: t.change ? link({ node: t.change.id }, { name: WORDS.CH34 }) : null });
    }
    focusAfter('opener', { opener: openBy });
    setOpenBy(null);
    readAgain();
  };

  const takeOut = async (line) => {
    if (busy) return;
    const concept = named(line.name);
    setPanel(null);
    setGoing(line.tapestryKey);
    const a = await remove.send({ node: nodeKey, concept: line.tapestryKey });
    setGoing(null);
    if (!a) return;
    if (a.kind === 'gate') { onReadStatus(a.status); return; }
    if (a.kind === 'done') {
      const d = a.data || {};
      if (d.outcome === 'already-removed') {
        toast.show({ template: WORDS.CH239, name: word, values: { concept }, closeLabel: fill(WORDS.CH240, { name: word }), tick: false });
      } else {
        const t = takeOutToast(d, { name: word, concept, conceptKey: line.tapestryKey });
        toast.show({ ...t, runs: fillRuns(t.template, { ...t.values, name: word }), change: t.change ? link({ node: t.change.id }, { name: WORDS.CH34 }) : null });
      }
      focusAfter('title');
      readAgain();
      return;
    }
    const p = takeOutRefusal(a, { name: word, concept, conceptKey: line.tapestryKey, deleteShown: !!(deleteWord && deleteWord.shown) });
    if (p.hide && placing) placing.refuse(line.tapestryKey);
    setPanel({ ...p, answer: a, line });
    focusAfter('panel', { now: true });
    if (p.reread) readAgain();
  };

  const off = busy || undefined;
  const addControl = (by, ref) => (
    <button
      type="button"
      ref={ref}
      className="explorer-text-control body-small explorer-place-opener"
      aria-expanded={openBy === by}
      aria-disabled={off}
      onClick={() => toggle(by)}
    >
      {fill(WORDS.CH5, { name: word })}
    </button>
  );
  const deleteControl = () => (deleteWord && deleteWord.shown ? (
    <button type="button" className="explorer-text-control body-small" aria-disabled={off} onClick={(e) => { if (!busy) deleteWord.press(e && e.currentTarget); }}>
      {fill(WORDS.CH14, { name: word })}
    </button>
  ) : null);

  const control = (c, i) => {
    if (states[i] === 'remove') {
      return (
        <button type="button" className="explorer-text-control body-small" aria-disabled={off} onClick={() => { takeOut(c); }}>
          {going === c.tapestryKey ? fill(WORDS.CH236, { name: word, concept: named(c.name) }) : fill(WORDS.CH6, { name: word, concept: named(c.name) })}
        </button>
      );
    }
    if (states[i] === 'last') {
      return (
        <div className="explorer-place-say">
          <p className="body-small">{boldWords(fill(WORDS.CH241, { name: word, concept: named(c.name), kind: 'word' }))}</p>
          <div className="explorer-place-ways">
            {addControl(`last:${c.tapestryKey}`, lastAddRef)}
            {deleteControl()}
          </div>
        </div>
      );
    }
    return null;
  };

  let panelNode = null;
  if (shown && panel) {
    const ways = panel.ways.map((w) => {
      if (w.do === 'take-out') {
        return <button key="take-out" type="button" className="explorer-text-control body-small" aria-disabled={off} onClick={() => { takeOut({ tapestryKey: w.concept, name: w.name }); }}>{fill(WORDS.CH6, { name: word, concept: w.name })}</button>;
      }
      if (w.do === 'add') return <span key="add">{addControl('panel', null)}</span>;
      if (w.do === 'delete') return <span key="delete">{deleteControl()}</span>;
      if (w.do === 'try-again') return <Button key="retry" variant="secondary" type="button" onClick={() => { takeOut(panel.line); }}>{WORDS.X33}</Button>;
      return <TechnicalDetails key="details" detail={w.code} />;
    });
    panelNode = (
      <div className="explorer-place-panel">
        <ChangeFailure answer={panel.answer} title={panel.title} sentence={<Runs of={fillRuns(panel.sentence)} />} ways={ways} titleRef={panelRef} />
      </div>
    );
  }

  let body;
  if (data) body = <Rows data={data} rows={rows} states={states} control={shown ? control : null} panel={panelNode} />;
  else if (read.state === FAILED) body = <FailurePanel title={fill(WORDS.X43, { name: FILLS.wordConcepts })} onTryAgain={read.retry} />;
  else body = <Bars />;
  const heading = <h2 className="h4" tabIndex={-1} ref={titleRef}>{title}</h2>;
  return (
    <Card className="explorer-mounted-card">
      {shown ? <div className="explorer-change-head">{heading}{addControl('head', headRef)}</div> : heading}
      <Status caption={read.state === READING ? fill(WORDS.X85[3], { name: FILLS.wordConcepts }) : null} />
      {shown && openBy ? (
        <PlaceAddCard
          nodeKey={nodeKey}
          name={word}
          node={node}
          lineKeys={data.concepts.map((c) => c.tapestryKey)}
          current={rows.filter((c) => !RESERVED_KEYS.includes(c.key)).map((c) => named(c.name))}
          send={add.send}
          sending={add.sending}
          locked={remove.sending}
          onAdded={onAdded}
          onCancel={() => toggle(openBy)}
          onReadStatus={onReadStatus}
        />
      ) : null}
      {body}
    </Card>
  );
}
