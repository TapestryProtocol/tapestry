import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, FILLS, fill, parts } from '@tapestry/explorerWords';
import { typesNote } from '@tapestry/explorerWord';
import { MOVE_FIXED, canChange, moveControls, moveOutcome, moveSentence } from '@tapestry/explorerChange';
import ChangeFailure from './ChangeFailure';
import { Card } from './ds/Card';
import FailurePanel from './FailurePanel';
import MoveElement from './MoveElement';
import Parts from './Parts';
import { Bars, Status } from './Reading';
import SquareTag from './SquareTag';
import { FAILED, IN, READING, useReadOne } from './readAll';
import { useTrailLinks } from './useTrail';
import failureOf from './relationshipFailure';
import useChange from './useChange';
import useElementMoves from './useElementMoves';
import { useToast } from './ToastContext';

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
 * Story tapestry-explorer-change #10 (ADR tapestry-explorer-change/0010 Decisions 2 to 6): for the owner and admins, the
 * card also reads graph list-element-moves, and each line ends with "Move {name} to another set" (CH11) for each set
 * explorerChange.moveControls says the word may leave. A control opens the card "Move {name} out of {set}"
 * (MoveElement.jsx) under its line, one at a time; the move goes through move-element. From the send until its answer
 * shows, every control, the card's buttons and the panel's "Try again" are aria-disabled and a press does nothing
 * (`out`): the answer is settled once, by the press that sent it, and a null from useChange is never read as one. Moved, the card closes, both reads read again keeping
 * the lines shown, focus goes to the card's head and the toast says so (CH132, or CH133 for already-moved). Refused,
 * the failure panel stands in the card's place, titled CH134, and takes focus; after firmware-membership (CH135) or
 * author-claim (CH136), that line's control is not drawn again while the page is open.
 */

const CONCEPTS = '/api/tapestry/graph/list-node-concepts';
const MOVE = '/api/tapestry/graph/move-element';

const named = (name) => (typeof name === 'string' && name !== '' ? name : WORDS.X84);
const typeText = (t) => (typeof t === 'string' ? t : JSON.stringify(t));
const pairOf = (concept, from) => `${concept}:${from}`;

function Rows({ order, data, wordName, controls, move }) {
  const { link } = useTrailLinks();
  const rows = order.map((c) => data.concepts.find((x) => x.tapestryKey === c.tapestryKey)).filter(Boolean);
  const types = Array.isArray(data.wordTypes) ? data.wordTypes : [];
  const note = typesNote(data.wordTypes, data.concepts.map((c) => c.key));
  return (
    <>
      <ul className="explorer-card-list">
        {rows.map((c) => {
          const sets = Array.isArray(c.sets) ? c.sets : [];
          if (!sets.length) {
            return <li key={c.tapestryKey} className="body-small"><Parts of={parts(WORDS.L19, { concept: named(c.name) })} /></li>;
          }
          const raw = parts(WORDS.X135, { concept: named(c.name), sets: '{sets}' });
          const mine = controls ? controls[c.tapestryKey] || [] : null;
          const sentence = raw.map((p, i) => {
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
          if (mine === null) return <li key={c.tapestryKey} className="body-small">{sentence}</li>;
          return (
            <li key={c.tapestryKey} className="body-small explorer-concept-line">
              <span className="explorer-concept-sentence">{sentence}</span>
              {mine.length ? (
                <span className="explorer-concept-controls">
                  {mine.map((m) => {
                    const pair = pairOf(c.tapestryKey, m.from.tapestryKey);
                    const isOpen = move.open === pair;
                    return (
                      <button
                        key={m.from.tapestryKey}
                        type="button"
                        ref={move.controlRef(pair)}
                        className={isOpen ? 'explorer-text-control body-small explorer-control-open' : 'explorer-text-control body-small'}
                        aria-expanded={isOpen}
                        aria-label={fill(WORDS.CH127, { name: wordName, set: named(m.from.name) })}
                        aria-disabled={move.off || undefined}
                        onClick={() => move.toggle(c, m)}
                      >
                        {fill(WORDS.CH11, { name: wordName })}
                      </button>
                    );
                  })}
                </span>
              ) : null}
              {move.place(c, mine)}
            </li>
          );
        })}
      </ul>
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

export default function WordConcepts({ nodeKey, name, author = null, order, role = null, onReadStatus }) {
  const read = useReadOne(CONCEPTS, { node: nodeKey, pov: 'everyone' }, (data) => (Array.isArray(data.concepts) ? data : null), onReadStatus);
  const writes = canChange('owner-and-admins', role);
  const moves = useElementMoves(nodeKey, writes, onReadStatus);
  const change = useChange(MOVE);
  const toast = useToast();
  const { link } = useTrailLinks();
  const [open, setOpen] = useState(null);
  const [panel, setPanel] = useState(null);
  const [gone, setGone] = useState([]);
  const [focusTo, setFocusTo] = useState(null);
  const [pending, setPending] = useState(false);
  const out = useRef(null);
  const last = useRef(null);
  const mounted = useRef(true);
  const headRef = useRef(null);
  const chooserRef = useRef(null);
  const panelRef = useRef(null);
  const controlEls = useRef(new Map());
  const wordName = named(name);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  useEffect(() => {
    if (!focusTo) return;
    const target = focusTo === 'head' ? headRef.current
      : focusTo === 'chooser' ? chooserRef.current
        : focusTo === 'panel' ? panelRef.current
          : controlEls.current.get(focusTo);
    if (target && typeof target.focus === 'function') target.focus();
    setFocusTo(null);
  }, [focusTo, open, panel]);

  // A move clears the panel itself, and the page reading the word again draws a new card. A new reading of this card
  // takes no panel away: a refusal shown while the read after a move is out still stands once that read lands.
  const value = read.state === IN ? read.value : null;
  const controls = writes && value ? moveControls(value.concepts, moves.answer, gone) : null;
  const off = pending || change.sending;

  const settle = useCallback(async (a, ctx) => {
    if (a === null) return;
    const o = moveOutcome(a);
    if (o.kind === 'gate') { onReadStatus(o.status); return; }
    if (o.kind === 'moved' || o.kind === 'same') {
      const shown = o.kind === 'moved'
        ? { template: WORDS.CH132, name: wordName, values: { set: ctx.fromName, to: ctx.toName }, change: o.change ? link({ node: o.change.id }, { name: WORDS.CH34 }) : null }
        : { template: WORDS.CH133, name: wordName, values: { to: ctx.toName } };
      if (!mounted.current) { if (o.kind === 'moved') toast.show(shown); return; }
      setOpen(null);
      setPanel(null);
      read.refresh();
      moves.refresh();
      setFocusTo('head');
      toast.show(shown);
      return;
    }
    if (!mounted.current) return;
    if (o.kind === 'refused' && MOVE_FIXED.includes(o.code)) setGone((g) => [...g, ctx.pair]);
    const shown = await failureOf(o, [{ tapestryKey: ctx.concept, name: ctx.conceptName }]);
    if (!mounted.current) return;
    setPanel({
      ...shown,
      ctx,
      // author-claim names the letter of the node's own author (authorClaim reads facts.author), and a row the read
      // refuses draws no control, so the author is the page's.
      sentence: moveSentence(o, { name: wordName, set: ctx.fromName, author }, WORDS),
    });
    setFocusTo('panel');
  }, [onReadStatus, wordName, link, toast, read, moves, author]);

  // A press is held from the send until its answer is settled, the lookup a held refusal may need included (review 1,
  // Blocking 1): while `out` is held every control and the card's buttons are aria-disabled, and a press does nothing,
  // so no card opens or closes and no second move goes before the answer shows.
  const go = useCallback(async (ctx) => {
    if (out.current) return;
    last.current = ctx;
    const work = (async () => {
      const a = await change.send({ node: nodeKey, from: ctx.from, to: ctx.to });
      await settle(a, ctx);
    })();
    out.current = work;
    setPending(true);
    try { await work; } finally {
      out.current = null;
      if (mounted.current) setPending(false);
    }
  }, [change, nodeKey, settle]);

  const move = {
    open: open ? open.pair : null,
    off,
    controlRef: (pair) => (el) => { if (el) controlEls.current.set(pair, el); else controlEls.current.delete(pair); },
    toggle: (c, m) => {
      if (out.current) return;
      const pair = pairOf(c.tapestryKey, m.from.tapestryKey);
      setPanel(null);
      if (open && open.pair === pair) { setOpen(null); setFocusTo(pair); return; }
      setOpen({ pair, concept: c.tapestryKey });
      setFocusTo('chooser');
    },
    place: (c, mine) => {
      if (panel && panel.ctx.concept === c.tapestryKey) {
        return (
          <div className="explorer-move-element-failure" tabIndex={-1} ref={panelRef}>
            <ChangeFailure
              answer={panel.answer}
              concept={panel.concept}
              name={wordName}
              title={fill(WORDS.CH134, { name: wordName, set: panel.ctx.fromName })}
              sentence={panel.sentence}
              onTryAgain={() => { if (last.current) go(last.current); }}
              off={off}
            />
          </div>
        );
      }
      if (!open || open.concept !== c.tapestryKey) return null;
      const m = mine.find((x) => pairOf(c.tapestryKey, x.from.tapestryKey) === open.pair);
      if (!m) return null;
      const fromName = named(m.from.name);
      return (
        <MoveElement
          key={open.pair}
          name={wordName}
          set={fromName}
          to={m.to}
          conceptName={named(c.name)}
          off={off}
          chooserRef={chooserRef}
          onCancel={() => { setOpen(null); setFocusTo(open.pair); }}
          onMove={(t) => go({
            pair: open.pair,
            concept: c.tapestryKey,
            conceptName: named(c.name),
            from: m.from.tapestryKey,
            fromName,
            to: t.tapestryKey,
            toName: named(t.name),
          })}
        />
      );
    },
  };

  let body;
  if (read.state === IN) body = <Rows order={order} data={read.value} wordName={wordName} controls={controls} move={move} />;
  else if (read.state === FAILED) body = <FailurePanel title={fill(WORDS.X43, { name: FILLS.wordConcepts })} onTryAgain={read.retry} />;
  else body = <Bars />;
  return (
    <Card className="explorer-mounted-card">
      <h2 className="h4" ref={writes ? headRef : undefined} tabIndex={writes ? -1 : undefined}>{fill(WORDS.X134, { name: wordName })}</h2>
      <Status caption={read.state === READING ? fill(WORDS.X85[3], { name: FILLS.wordConcepts }) : null} />
      {body}
    </Card>
  );
}
