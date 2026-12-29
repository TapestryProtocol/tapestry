import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, FILLS, fill, parts } from '@tapestry/explorerWords';
import { typesNote } from '@tapestry/explorerWord';
import {
  MOVE_FIXED, addToast, canChange, countsAmong, fillRuns, lineStates, moveBackLine, moveBacks, moveControls, moveOutcome,
  moveSentence, placeShown, takeOutRefusal, takeOutToast,
} from '@tapestry/explorerChange';
import { LOCK_CODES } from '@tapestry/explorerSafety';
import { Card } from './ds/Card';
import { Button } from './ds/Button';
import ChangeFailure, { Runs, TechnicalDetails, boldWords, useReload } from './ChangeFailure';
import FailurePanel from './FailurePanel';
import { useSafetyFollow } from './FirmwareSafetyContext';
import LockLine from './LockLine';
import MoveElement from './MoveElement';
import Parts from './Parts';
import PlaceAddCard from './PlaceAddCard';
import { Bars, Status } from './Reading';
import SquareTag from './SquareTag';
import { FAILED, IN, READING, useReadOne } from './readAll';
import failureOf from './relationshipFailure';
import { useToast } from './ToastContext';
import useChange from './useChange';
import useElementMoves from './useElementMoves';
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
 *
 * Story tapestry-explorer-change #10 (ADR tapestry-explorer-change/0010 Decisions 2 to 6): for the owner and admins, the
 * card also reads graph list-element-moves, and each line's text ends with "Move {name} to another set" (CH11) for each
 * set explorerChange.moveControls says the word may leave. A control opens the card "Move {name} out of {set}"
 * (MoveElement.jsx) under its line, one at a time; the move goes through move-element. From the send until its answer
 * shows, every control, the card's buttons and the panel's "Try again" are aria-disabled and a press does nothing
 * (`out`): the answer is settled once, by the press that sent it, and a null from useChange is never read as one. Moved, the card closes, both reads read again keeping
 * the lines shown, focus goes to the card's head and the toast says so (CH132, or CH133 for already-moved). Refused,
 * the failure panel stands in the card's place, titled CH134, and takes focus; after firmware-membership (CH334) or
 * author-claim (CH136), that line's control is not drawn again while the page is open.
 *
 * Firmware safety (story firmware-safety-switch #3; ADR firmware-safety-switch/0003 §§ 4 and 5): a firmware lock's
 * refusal, of a move (CH334) or a take-out (CH336), stands in a LockLine. A change of the switch reads list-element-moves
 * again and forgets the moves a firmware lock refused (`gone`), so their controls come back when the new read allows
 * them; the take-outs it refused are WordPage's to forget (`placing`).
 *
 * The two stories share one line (design guide, "Placing a word in a concept, and taking it out": CH6 at the right end
 * of each line, after the set's CH11): the line's text block holds the sentence (explorer-concept-sentence) and then
 * its CH11 controls (explorer-concept-controls); CH6, or the last concept's CH241, follows the block; a move's card or
 * panel falls under the line. While any of the card's changes goes, every control of the card is aria-disabled.
 *
 * A membership's way back (story firmware-safety-switch #4; ADR firmware-safety-switch/0004 § 5c and Amendment 1; design
 * guide, "Story 4: a membership's way back", decisions 73 and 76): for the owner, `firmwareEdits` is the page's
 * lifecycle firmware-edits answer. For each moved membership explorerChange.moveBacks finds, CH355 stands under its
 * concept's line, before CH241 when that shows and after CH6 otherwise. "Move it back" (CH356) follows it when the line
 * holds the word in one set and list-element-moves offers the move from there to firmware's set; it opens that set's
 * move card with firmware's set chosen, and the move goes as any move. Moved, `refreshEdits` reads the edits again.
 * Nothing shows while the edits read goes, or when it fails.
 */



const CONCEPTS = '/api/tapestry/graph/list-node-concepts';
const ADD = '/api/tapestry/graph/add-to-concept';
const REMOVE = '/api/tapestry/graph/remove-from-concept';
const MOVE = '/api/tapestry/graph/move-element';
const NO_REFUSED = new Set();

const named = (name) => (typeof name === 'string' && name !== '' ? name : WORDS.X84);
const typeText = (t) => (typeof t === 'string' ? t : JSON.stringify(t));
const pairOf = (concept, from) => `${concept}:${from}`;
const backKeyOf = (concept, to) => `back:${concept}:${to}`;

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

function Rows({ data, rows, states = null, control = null, moves = null, back = null, panel = null }) {
  const types = Array.isArray(data.wordTypes) ? data.wordTypes : [];
  const note = typesNote(data.wordTypes, data.concepts.map((c) => c.key));
  return (
    <>
      <ul className="explorer-card-list">
        {rows.map((c, i) => {
          const m = moves ? moves(c) : null;
          const b = back ? back(c) : null;
          if (!control && !m && !b) return <li key={c.tapestryKey} className="body-small"><LineText c={c} /></li>;
          const last = !!control && !!states && states[i] === 'last';
          const cls = [control ? 'explorer-place-line' : null, last ? 'explorer-place-line-last' : null, m || b ? 'explorer-concept-line' : null, 'body-small'];
          return (
            <li key={c.tapestryKey} className={cls.filter(Boolean).join(' ')}>
              <div className="explorer-place-text">
                <p className={m ? 'explorer-concept-sentence' : undefined}><LineText c={c} /></p>
                {m ? m.controls : null}
              </div>
              {last ? b : null}
              {control ? control(c, i) : null}
              {last ? null : b}
              {m ? m.card : null}
            </li>
          );
        })}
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

export default function WordConcepts({ nodeKey, name, author = null, order, onReadStatus, role = null, place = null, node = null, placing = null, refreshPage = null, deleteWord = null, firmwareEdits = null, refreshEdits = null, onReload = null }) {
  const reload = useReload(onReload);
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
  const writes = canChange('owner-and-admins', role);
  const moves = useElementMoves(nodeKey, writes, onReadStatus);
  const move = useChange(MOVE);
  const [moveOpen, setMoveOpen] = useState(null);
  const [movePanel, setMovePanel] = useState(null);
  // The moves refused for good this visit, each { pair, code }: a change of the switch forgets the firmware locks'.
  const [gone, setGone] = useState([]);
  const [focusTo, setFocusTo] = useState(null);
  const [pending, setPending] = useState(false);
  const out = useRef(null);
  const lastMove = useRef(null);
  const mounted = useRef(true);
  const chooserRef = useRef(null);
  const movePanelRef = useRef(null);
  const controlEls = useRef(new Map());
  const moveOff = pending || move.sending;
  const busy = add.sending || remove.sending || moveOff;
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
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  // A move's focus (ADR tapestry-explorer-change/0010 Decision 6): the card's head, the chooser, the panel or a control.
  useEffect(() => {
    if (!focusTo) return;
    const target = focusTo === 'head' ? titleRef.current
      : focusTo === 'chooser' ? chooserRef.current
        : focusTo === 'panel' ? movePanelRef.current
          : controlEls.current.get(focusTo);
    if (target && typeof target.focus === 'function') target.focus();
    setFocusTo(null);
  }, [focusTo, moveOpen, movePanel]);
  const focusAfter = (to, o = {}) => { if (placing) placing.focus.current = { to, card: read.value, order, ...o }; };
  const readAgain = () => { read.refresh(); moves.refresh(); if (refreshPage) refreshPage(); };
  useSafetyFollow(() => {
    moves.refresh();
    setGone((g) => g.filter((x) => !LOCK_CODES.includes(x.code)));
  });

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
      // The word left that concept, so its move card or move panel goes with the line, and does not come back open if the
      // word is put back in the concept during the visit (review 2, R2.3).
      setMoveOpen((o) => (o && o.concept === line.tapestryKey ? null : o));
      setMovePanel((m) => (m && m.ctx.concept === line.tapestryKey ? null : m));
      focusAfter('title');
      readAgain();
      return;
    }
    const p = takeOutRefusal(a, { name: word, concept, conceptKey: line.tapestryKey, deleteShown: !!(deleteWord && deleteWord.shown) });
    if (p.hide && placing) placing.refuse(line.tapestryKey, a.code);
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

  // Moving the word between sets of one concept (story tapestry-explorer-change #10), as staging's card had it.
  const controls = writes && data ? moveControls(data.concepts, moves.answer, gone.map((x) => x.pair)) : null;

  const settle = useCallback(async (a, ctx) => {
    if (a === null) return;
    const o = moveOutcome(a);
    if (o.kind === 'gate') { onReadStatus(o.status); return; }
    if (o.kind === 'moved' || o.kind === 'same') {
      const said = o.kind === 'moved'
        ? { template: WORDS.CH132, name: word, values: { set: ctx.fromName, to: ctx.toName }, change: o.change ? link({ node: o.change.id }, { name: WORDS.CH34 }) : null }
        : { template: WORDS.CH133, name: word, values: { to: ctx.toName } };
      if (!mounted.current) { if (o.kind === 'moved') toast.show(said); return; }
      setMoveOpen(null);
      setMovePanel(null);
      read.refresh();
      moves.refresh();
      if (refreshEdits) refreshEdits();
      setFocusTo('head');
      toast.show(said);
      return;
    }
    if (!mounted.current) return;
    // The move may be saved: the card reads the word again under the panel.
    if (o.kind === 'unknown') { read.refresh(); moves.refresh(); if (refreshPage) refreshPage(); }
    if (o.kind === 'refused' && MOVE_FIXED.includes(o.code)) setGone((g) => [...g, { pair: ctx.pair, code: o.code }]);
    const panelShown = await failureOf(o, [{ tapestryKey: ctx.concept, name: ctx.conceptName }]);
    if (!mounted.current) return;
    setMovePanel({
      ...panelShown,
      ctx,
      // author-claim names the letter of the node's own author (authorClaim reads facts.author), and a row the read
      // refuses draws no control, so the author is the page's.
      sentence: moveSentence(o, { name: word, set: ctx.fromName, author }, WORDS),
      lock: a.lock || null,
    });
    setFocusTo('panel');
  }, [onReadStatus, word, link, toast, read, moves, author, refreshEdits, refreshPage]);

  // A press is held from the send until its answer is settled, the lookup a held refusal may need included: while
  // `out` is held every control and the card's buttons are aria-disabled, and a press does nothing.
  const go = useCallback(async (ctx) => {
    if (out.current || add.sending || remove.sending) return;
    lastMove.current = ctx;
    const work = (async () => {
      const a = await move.send({ node: nodeKey, from: ctx.from, to: ctx.to });
      await settle(a, ctx);
    })();
    out.current = work;
    setPending(true);
    try { await work; } finally {
      out.current = null;
      if (mounted.current) setPending(false);
    }
  }, [move, add.sending, remove.sending, nodeKey, settle]);

  const moveToggle = (c, m) => {
    if (out.current || busy) return;
    const pair = pairOf(c.tapestryKey, m.from.tapestryKey);
    setMovePanel(null);
    if (moveOpen && moveOpen.pair === pair && !moveOpen.back) { setMoveOpen(null); setFocusTo(pair); return; }
    setMoveOpen({ pair, concept: c.tapestryKey });
    setFocusTo('chooser');
  };

  // "Move it back" (CH356) opens the move card of the set the word sits in now, with firmware's set chosen; pressed
  // again, it closes it. `back` names the control, where focus goes back.
  const backToggle = (c, m, b) => {
    if (out.current || busy) return;
    const pair = pairOf(c.tapestryKey, m.from.tapestryKey);
    const back = backKeyOf(c.tapestryKey, b.to.tapestryKey);
    setMovePanel(null);
    if (moveOpen && moveOpen.back === back) { setMoveOpen(null); setFocusTo(back); return; }
    setMoveOpen({ pair, concept: c.tapestryKey, back, to: b.to.tapestryKey });
    setFocusTo('chooser');
  };

  const moveCard = (c, mine) => {
    if (movePanel && movePanel.ctx.concept === c.tapestryKey) {
      return (
        <div className="explorer-move-element-failure" tabIndex={-1} ref={movePanelRef}>
          <ChangeFailure
            answer={movePanel.answer}
            concept={movePanel.concept}
            name={word}
            title={fill(WORDS.CH134, { name: word, set: movePanel.ctx.fromName })}
            sentence={movePanel.lock ? <LockLine sentence={movePanel.sentence} sentOff={movePanel.lock.sentOff} /> : movePanel.sentence}
            onTryAgain={() => { if (lastMove.current) go(lastMove.current); }}
            onReload={onReload}
            off={busy}
          />
        </div>
      );
    }
    if (!moveOpen || moveOpen.concept !== c.tapestryKey) return null;
    const m = mine.find((x) => pairOf(c.tapestryKey, x.from.tapestryKey) === moveOpen.pair);
    if (!m) return null;
    const fromName = named(m.from.name);
    return (
      <MoveElement
        key={moveOpen.back || moveOpen.pair}
        name={word}
        set={fromName}
        to={m.to}
        initial={moveOpen.back ? m.to.find((t) => t.tapestryKey === moveOpen.to) || null : null}
        conceptName={named(c.name)}
        off={busy}
        chooserRef={chooserRef}
        onCancel={() => { setMoveOpen(null); setFocusTo(moveOpen.back || moveOpen.pair); }}
        onMove={(t) => go({
          pair: moveOpen.pair,
          concept: c.tapestryKey,
          conceptName: named(c.name),
          from: m.from.tapestryKey,
          fromName,
          to: t.tapestryKey,
          toName: named(t.name),
        })}
      />
    );
  };

  // A line's move controls and card, or null for a reader who may not move it or before the moves read is in.
  const moveFor = controls ? (c) => {
    const mine = controls[c.tapestryKey] || [];
    const buttons = mine.length ? (
      <span className="explorer-concept-controls">
        {mine.map((m) => {
          const pair = pairOf(c.tapestryKey, m.from.tapestryKey);
          const isOpen = !!moveOpen && moveOpen.pair === pair && !moveOpen.back;
          return (
            <button
              key={m.from.tapestryKey}
              type="button"
              ref={(el) => { if (el) controlEls.current.set(pair, el); else controlEls.current.delete(pair); }}
              className={isOpen ? 'explorer-text-control body-small explorer-control-open' : 'explorer-text-control body-small'}
              aria-expanded={isOpen}
              aria-label={fill(WORDS.CH127, { name: word, set: named(m.from.name) })}
              aria-disabled={busy || undefined}
              onClick={() => moveToggle(c, m)}
            >
              {fill(WORDS.CH11, { name: word })}
            </button>
          );
        })}
      </span>
    ) : null;
    return { controls: buttons, card: moveCard(c, mine) };
  } : null;

  // The way back of each moved membership (ADR firmware-safety-switch/0004 § 5c), for the owner once the edits read is in:
  // CH355, and CH356 where the line holds the word in one set and list-element-moves offers the move to firmware's set.
  const backs = canChange('owner-only', role) && data && firmwareEdits ? moveBacks(firmwareEdits, nodeKey, data.concepts) : [];
  const offered = (c, b) => (controls && b.from ? (controls[c.tapestryKey] || []).find((m) => m.from.tapestryKey === b.from.tapestryKey
    && Array.isArray(m.to) && m.to.some((t) => t.tapestryKey === b.to.tapestryKey)) || null : null);
  const backFor = backs.length ? (c) => {
    const mine = backs.filter((b) => b.concept === c.tapestryKey);
    if (!mine.length) return null;
    return mine.map((b) => {
      const line = moveBackLine(b, word, WORDS);
      const m = line.control ? offered(c, b) : null;
      const key = backKeyOf(c.tapestryKey, b.to.tapestryKey);
      const isOpen = !!moveOpen && moveOpen.back === key;
      return (
        <p key={key} className="body-small explorer-move-back">
          <Runs of={line.sentence} />
          {m ? (
            <>
              {' '}
              <button
                type="button"
                ref={(el) => { if (el) controlEls.current.set(key, el); else controlEls.current.delete(key); }}
                className={isOpen ? 'explorer-text-control body-small explorer-control-open' : 'explorer-text-control body-small'}
                aria-expanded={isOpen}
                aria-label={line.label}
                aria-disabled={busy || undefined}
                onClick={() => backToggle(c, m, b)}
              >
                {line.control}
              </button>
            </>
          ) : null}
        </p>
      );
    });
  } : null;

  let panelNode = null;
  if (shown && panel) {
    const ways = panel.ways.map((w) => {
      if (w.do === 'take-out') {
        return <button key="take-out" type="button" className="explorer-text-control body-small" aria-disabled={off} onClick={() => { takeOut({ tapestryKey: w.concept, name: w.name }); }}>{fill(WORDS.CH6, { name: word, concept: w.name })}</button>;
      }
      if (w.do === 'add') return <span key="add">{addControl('panel', null)}</span>;
      if (w.do === 'delete') return <span key="delete">{deleteControl()}</span>;
      if (w.do === 'reload') return <Button key="reload" variant="secondary" type="button" onClick={reload}>{WORDS.CH507}</Button>;
      if (w.do === 'try-again') return <Button key="retry" variant="secondary" type="button" aria-disabled={off} onClick={() => { takeOut(panel.line); }}>{WORDS.X33}</Button>;
      return <TechnicalDetails key="details" detail={w.code} />;
    });
    panelNode = (
      <div className="explorer-place-panel">
        <ChangeFailure
          answer={panel.answer}
          title={panel.title}
          sentence={panel.answer.lock
            ? <LockLine sentence={fillRuns(panel.sentence)} sentOff={panel.answer.lock.sentOff} />
            : <Runs of={fillRuns(panel.sentence)} />}
          ways={ways}
          titleRef={panelRef}
          onReload={onReload}
        />
      </div>
    );
  }

  let body;
  if (data) body = <Rows data={data} rows={rows} states={states} control={shown ? control : null} moves={moveFor} back={backFor} panel={panelNode} />;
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
          current={rows.filter(countsAmong).map((c) => named(c.name))}
          send={add.send}
          sending={add.sending}
          locked={remove.sending || moveOff}
          onAdded={onAdded}
          onUnknown={readAgain}
          onCancel={() => toggle(openBy)}
          onReadStatus={onReadStatus}
          onReload={onReload}
        />
      ) : null}
      {body}
    </Card>
  );
}
