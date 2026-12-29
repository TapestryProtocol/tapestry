import { useCallback, useEffect, useRef, useState } from 'react';
import { WORDS } from '@tapestry/explorerWords';
import { changeToast, goneKey, refusalPanel, takeOutPlan } from '@tapestry/explorerSetsWorkspace';
import { LOCK_CODES } from '@tapestry/explorerSafety';
import { announceFloatingOpen } from '@tapestry/explorerFloating';
import { useFirmwareSafety, useSafetyFollow } from './FirmwareSafetyContext';
import { useToast } from './ToastContext';
import useChange from './useChange';
import { useTrailLinks } from './useTrail';

/**
 * The sets workspace's one change (story concept-sets-workspace #4; ADR concept-sets-workspace/0004 Decisions 4 to 9):
 * an add, a move or a take-out of one element, or the form of a new set, from the press until the read-back is in.
 *
 * The change is { kind, control, element, set, to, phase }. kind is add, move, take-out or new-set; control the control
 * that started it (add, move or x, or drop for a drag's); element and set { tapestryKey, name }, set being the set it
 * leaves for a move; to the set a move goes to. phase:
 *   dry       the take-out's dry run is out
 *   confirm   its card is open (the change waits on the reader, and the other controls stay live)
 *   sending   the change is out
 *   reading   the read-back is out (refreshAll of the sets and the elements)
 * While it is dry, sending or reading (`busy`), every change control takes aria-disabled and its press does nothing.
 * Once a change is done (`done` or `same`) the reads come back, then the toast shows (explorerSetsWorkspace.changeToast)
 * and focus moves: to the control that started it while it still shows, else the row's name, else the list's title
 * (Decision 9). A refusal shows its panel (explorerSetsWorkspace.refusalPanel) under the element's row, its title
 * focused; a refusal that hides its control puts the membership in `gone` (a Map of goneKey to the refusal's code). The
 * panel goes when the next change starts or its element leaves the result (`keepIn`). When a panel or card goes as its
 * element leaves, focus moves to the list's title if focus was on an element as that read was drawn and the commit took
 * it; focus on the page's body (a click that takes no focus, as Safari's) or on what stays is left be. No call sends
 * tolerate or ruling. When the safety switch moves, the three reads come back, then `gone` empties.
 *
 * A change starting closes any open chooser (src/lib/explorerFloating.js: one floating thing at a time). The form of a
 * new set is the change while its call goes (`formSending`), and `madeSet` reads back after it. A set made while another
 * change is out, or a take-out's card waits, reads the three again and is selected, without taking that change over
 * (ADR Amendment 2).
 *
 * A drop (story concept-sets-workspace #5; ADR concept-sets-workspace/0005 Decision 5) is an `add` or a `move` with
 * `control: 'drop'`. `asked: 'move'` marks an add whose drop asked for a move with nothing to move out of, for its toast
 * (CH432). "Try again" sends the same again.
 *
 * `focusTarget({ elementKey, control, setKey })` says, from the latest reads, what still shows: control, name or
 * title. `refFor(id)` gives a control's ref by its id (controlId), `titleRef` the list's title and `panelTitleRef` the
 * panel's title, so focus can go to them.
 */

const ADD = '/api/tapestry/graph/add-to-concept';
const MOVE = '/api/tapestry/graph/move-element';
const TAKE = '/api/tapestry/graph/remove-from-concept';
const BUSY = ['dry', 'sending', 'reading'];

/** A control's id for focus: the element's add or move, a tag's ×, or the row's name. */
export const controlId = (elementKey, control, setKey) => (control === 'x' ? `${elementKey}|x|${setKey}` : `${elementKey}|${control}`);
// The element's author names the letter of an author claim (CH439), which move-element's refusal does not carry.
const elementOf = (e) => ({ tapestryKey: e.tapestryKey, name: e.name || WORDS.X84, author: typeof e.author === 'string' ? e.author : null });
/** Whether focus is on an element now, not on the page's body or nowhere. */
const focusOnElement = () => {
  const d = typeof document !== 'undefined' ? document : null;
  const a = d ? d.activeElement : null;
  return !!a && a !== d.body;
};

export default function useWorkspaceChange({ conceptKey, conceptName, index, refreshAll, onReadStatus, focusTarget }) {
  const adder = useChange(ADD);
  const mover = useChange(MOVE);
  const taker = useChange(TAKE);
  const checker = useChange(TAKE, { keepToast: true });
  const toast = useToast();
  const { link } = useTrailLinks();
  const safety = useFirmwareSafety();
  const [change, setChange] = useState(null);
  const [panel, setPanel] = useState(null);
  const [gone, setGone] = useState(() => new Map());
  const [focus, setFocus] = useState(null);
  const [toTitle, setToTitle] = useState(0);
  const changeRef = useRef(null);
  const panelNow = useRef(null);
  panelNow.current = panel;
  // Read as each render is drawn, before its commit can take the focused element away (keepIn).
  const focusAtDraw = useRef(false);
  focusAtDraw.current = focusOnElement();
  const busyRef = useRef(false);
  const again = useRef(null);
  const titleRef = useRef(null);
  const panelTitleRef = useRef(null);
  const nodes = useRef(new Map());
  const refs = useRef(new Map());
  // What the latest render knows, for the steps that run after an answer.
  const now = useRef(null);
  now.current = { conceptKey, conceptName, index, refreshAll, onReadStatus, focusTarget, link, toast, safety };

  const put = (c) => { changeRef.current = c; setChange(c); };
  const begin = (c) => {
    busyRef.current = true;
    announceFloatingOpen('sets-workspace-change');
    setPanel(null);
    put(c);
  };
  const finish = () => { busyRef.current = false; put(null); };
  const setName = (key) => {
    const row = now.current.index && now.current.index.byKey ? now.current.index.byKey.get(key) : null;
    return (row && row.name) || WORDS.X84;
  };

  const refuse = (c, answer, dryRun = false) => {
    const p = refusalPanel(c.kind, answer, {
      name: c.element.name, set: c.set ? c.set.name : null, to: c.to ? c.to.name : null, conceptName: now.current.conceptName, author: c.element.author,
    }, { dryRun });
    if (p.hideControl && c.set) {
      const key = goneKey(c.element, c.set.tapestryKey, c.kind === 'move' ? 'move' : 'take-out');
      setGone((g) => new Map(g).set(key, answer.code));
    }
    busyRef.current = false;
    put(null);
    setPanel({ ...p, kind: c.kind, element: c.element, set: c.set, to: c.to, answer, dryRun: !!dryRun });
    if (p.reread) now.current.refreshAll(['sets', 'elements']);
  };

  const settle = async (c, answer, dryRun = false) => {
    if (answer === null) { finish(); return; }
    if (answer.kind === 'gate') { finish(); now.current.onReadStatus(answer.status); return; }
    if (answer.kind !== 'done') { refuse(c, answer, dryRun); return; }
    put({ ...c, phase: 'reading' });
    await now.current.refreshAll(['sets', 'elements']);
    const { index: ix, conceptName: cn, conceptKey: ck, link: lk, toast: t } = now.current;
    const said = changeToast(c.kind, { data: answer.data }, {
      name: c.element.name, set: c.set ? c.set.name : null, to: c.to ? c.to.name : null,
      setKey: c.set ? c.set.tapestryKey : null, index: ix, conceptName: cn, conceptKey: ck, asked: c.asked,
    });
    const id = answer.data && answer.data.change && typeof answer.data.change.id === 'string' ? answer.data.change.id : null;
    t.show({
      template: said.template,
      name: said.name,
      values: said.values,
      runs: said.runs,
      change: said.see && id ? lk({ node: id }, { name: WORDS.CH34 }) : null,
      closeLabel: said.closeLabel,
    });
    finish();
    setFocus({ elementKey: c.element.tapestryKey, control: c.control, setKey: c.set ? c.set.tapestryKey : null });
  };

  const add = async (element, set, { control = 'add', asked = null } = {}) => {
    if (busyRef.current) return;
    const c = { kind: 'add', control, asked, element: elementOf(element), set: { tapestryKey: set.tapestryKey, name: set.name || WORDS.X84 }, to: null, phase: 'sending' };
    begin(c);
    again.current = () => add(element, set, { control, asked });
    settle(c, await adder.send({ node: c.element.tapestryKey, concept: now.current.conceptKey, set: c.set.tapestryKey }), false);
  };

  const move = async (element, from, to, { control = 'move' } = {}) => {
    if (busyRef.current) return;
    const c = { kind: 'move', control, element: elementOf(element), set: { tapestryKey: from, name: setName(from) }, to: { tapestryKey: to.tapestryKey, name: to.name || WORDS.X84 }, phase: 'sending' };
    begin(c);
    again.current = () => move(element, from, to, { control });
    settle(c, await mover.send({ node: c.element.tapestryKey, from, to: c.to.tapestryKey }), false);
  };

  // The take-out itself, once the dry run or the card let it go.
  const sendTakeOut = async (c) => {
    const next = { ...c, phase: 'sending' };
    busyRef.current = true;
    put(next);
    again.current = () => { if (!busyRef.current) { begin(next); sendTakeOut(next); } };
    settle(next, await taker.send(c.inputs), false);
  };

  const takeOut = async (element, set) => {
    if (busyRef.current) return;
    toast.clear();
    const el = elementOf(element);
    const inputs = { node: el.tapestryKey, concept: now.current.conceptKey, set: set.tapestryKey };
    const c = { kind: 'take-out', control: 'x', element: el, set: { tapestryKey: set.tapestryKey, name: set.name || WORDS.X84 }, to: null, phase: 'dry', inputs };
    begin(c);
    again.current = () => takeOut(element, set);
    const a = await checker.send({ ...inputs, dryRun: true });
    if (a === null || a.kind !== 'done') { settle(c, a, true); return; }
    const plan = takeOutPlan(a.data, { set: set.tapestryKey, concept: now.current.conceptKey });
    if (plan.step === 'already') { settle(c, a, true); return; }
    if (plan.step === 'send') { sendTakeOut(c); return; }
    busyRef.current = false;
    put({ ...c, phase: 'confirm', plan, confirmed: true });
  };

  const confirm = () => {
    const c = changeRef.current;
    if (!c || c.phase !== 'confirm' || busyRef.current) return;
    sendTakeOut(c);
  };
  const keep = () => {
    const c = changeRef.current;
    if (!c || c.phase !== 'confirm') return;
    finish();
    setFocus({ elementKey: c.element.tapestryKey, control: 'x', setKey: c.set.tapestryKey });
  };

  // A move whose row list-element-moves refuses (Decision 5): the move's panel for that code, with CH340 where the
  // elements read showed the move open; firmware's lock then reads the switch again, as a change's lock does.
  const moveRefused = (element, from, code, author) => {
    if (busyRef.current) return;
    const c = { kind: 'move', control: 'move', element: elementOf(element), set: { tapestryKey: from, name: setName(from) }, to: null };
    const answer = { kind: 'refused', code };
    if (typeof author === 'string') answer.author = author;
    if (LOCK_CODES.includes(code)) { answer.lock = { code, sentOff: true }; now.current.safety.recheck(); }
    refuse(c, answer, false);
  };

  const tryAgain = () => { if (!busyRef.current && again.current) again.current(); };
  const addTo = () => {
    if (!panel || !panel.to) return;
    add(panel.element, panel.to);
  };
  // The panel, and a card waiting on the reader, go once their element leaves the result (Decision 7). `has(key)` says
  // whether an element is in the result now.
  const keepIn = useCallback((has) => {
    const p = panelNow.current;
    const c = changeRef.current;
    const panelGoes = !!(p && !has(p.element.tapestryKey));
    const cardGoes = !!(c && c.phase === 'confirm' && !has(c.element.tapestryKey));
    if (panelGoes) setPanel(null);
    if (cardGoes) { busyRef.current = false; changeRef.current = null; setChange(null); }
    if ((panelGoes || cardGoes) && focusAtDraw.current && !focusOnElement()) setToTitle((n) => n + 1);
  }, []);

  // The form of a new set is the workspace's change while its call goes, and while the reads come back after it.
  const formSending = useCallback((on) => {
    const c = changeRef.current;
    if (on) {
      if (busyRef.current) return;
      busyRef.current = true;
      announceFloatingOpen('sets-workspace-change');
      setPanel(null);
      changeRef.current = { kind: 'new-set', phase: 'sending' };
      setChange(changeRef.current);
    } else if (c && c.kind === 'new-set' && c.phase === 'sending') {
      busyRef.current = false;
      changeRef.current = null;
      setChange(null);
    }
  }, []);
  const madeSet = async (go) => {
    // Another change is out, or a take-out's card waits for "Take" (the form's call went before it, as when the tree
    // folded the form away). It stays that change: the three are read again, so the index and the places hold the new
    // set, then it is selected.
    const c = changeRef.current;
    if (c && c.kind !== 'new-set') {
      await Promise.resolve(now.current.refreshAll(['sets', 'elements', 'links'])).catch(() => {});
      go();
      return;
    }
    busyRef.current = true;
    put({ kind: 'new-set', phase: 'reading' });
    await now.current.refreshAll(['sets', 'elements', 'links']);
    finish();
    go();
  };

  // A control a refusal hid stays hidden until the reads say whether its lock still holds.
  useSafetyFollow(() => {
    Promise.resolve(now.current.refreshAll(['sets', 'elements', 'links'])).finally(() => setGone(new Map()));
  });

  // A refusal's panel takes focus on its title once it stands, one render later: a chooser that closed on the same
  // answer puts focus back on its button in an effect of its own, and the order of a parent's and a child's effects in
  // one commit is not counted on.
  const [panelFocus, setPanelFocus] = useState(0);
  useEffect(() => { if (panel) setPanelFocus((n) => n + 1); }, [panel]);
  useEffect(() => {
    if (panelFocus && panelTitleRef.current && typeof panelTitleRef.current.focus === 'function') panelTitleRef.current.focus();
  }, [panelFocus]);
  // A panel or card that went as its element left the result: the list's title.
  useEffect(() => {
    if (toTitle && titleRef.current && typeof titleRef.current.focus === 'function') titleRef.current.focus();
  }, [toTitle]);
  // After a change, once the read-back is drawn: the control, else the row's name, else the list's title.
  useEffect(() => {
    if (!focus) return;
    setFocus(null);
    const where = now.current.focusTarget(focus);
    const ids = where === 'control' ? [controlId(focus.elementKey, focus.control, focus.setKey), controlId(focus.elementKey, 'name')]
      : where === 'name' ? [controlId(focus.elementKey, 'name')] : [];
    for (const id of ids) {
      const n = nodes.current.get(id);
      if (n && typeof n.focus === 'function') { n.focus(); return; }
    }
    if (titleRef.current && typeof titleRef.current.focus === 'function') titleRef.current.focus();
  }, [focus]);

  const refFor = useCallback((id) => {
    if (!refs.current.has(id)) {
      refs.current.set(id, (node) => { if (node) nodes.current.set(id, node); else nodes.current.delete(id); });
    }
    return refs.current.get(id);
  }, []);

  return {
    change,
    busy: !!(change && BUSY.includes(change.phase)),
    panel,
    gone,
    add,
    move,
    takeOut,
    confirm,
    keep,
    moveRefused,
    tryAgain,
    addTo,
    keepIn,
    formSending,
    madeSet,
    refFor,
    titleRef,
    panelTitleRef,
  };
}
