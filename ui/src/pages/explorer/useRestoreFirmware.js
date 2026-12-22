import { useCallback, useEffect, useRef, useState } from 'react';
import { firmwareEdits, restoreCard, restoreInputs, restoreOutcome, restoreShown } from '@tapestry/explorerChange';
import { WORDS, fill } from '@tapestry/explorerWords';
import { useToast } from './ToastContext';
import useChange from './useChange';

/**
 * "Restore firmware's version…" on a word's page (story firmware-safety-switch #4; ADR firmware-safety-switch/0004 §§ 4a
 * and 5c, Amendment 1 item 3; design guide, 'Story 4: "Restore firmware's version"', decisions 74 to 76). `edits` is the
 * page's lifecycle firmware-edits answer (useFirmwareEdits), sorted by explorerChange.firmwareEdits against the word's
 * concepts: a moved membership is the card "Concepts {name} is an element of"'s to move back, and every other change is
 * the restore's. The control shows for the owner when restoreShown says so, with safety on or off.
 *
 * Pressing the control opens the confirm card under the title row (restoreCard's words), and closes the delete card
 * (`closeDelete`); `close` is for the delete control, so the two never stand together. While the delete is out its
 * card cannot close: closeDelete answers false and the press does nothing. "Restore {name}" sends
 * lifecycle seed-firmware with restoreInputs through useChange. Restored: the card closes, the toast reads CH353 with
 * "Close" alone, the page reads the word again (`refreshWord`, and with it the edits read), and focus goes to the page's
 * title, `pageTitleRef`, which takes it (titleTakesFocus). Refused or not reached: ChangeFailure stands in the card's
 * place, titled CH43 (restoreOutcome: CH52 with "Try again", which sends the same body, or CH54 with the code). A 401
 * or a 403 goes to the gate. Esc and "Keep this version" close the card and put focus back on the control. Restored
 * once the page has gone, the toast still shows where the reader is, without the read and the focus move.
 *
 * It returns what the head draws: { shown, open, press, keep, close, confirm, retry, phase, failure, card, titleRef,
 * controlRef, placeRef, titleTakesFocus }. phase is confirm, sending or failed.
 */

const SEED = '/api/tapestry/lifecycle/seed-firmware';

export default function useRestoreFirmware({ nodeKey, data, role, name, edits, onReadStatus, refreshWord, pageTitleRef, closeDelete }) {
  const conceptKeys = data && Array.isArray(data.concepts) ? data.concepts.map((c) => c.tapestryKey) : [];
  const view = firmwareEdits(edits, nodeKey, conceptKeys);
  const shown = restoreShown(role, view);
  const card = restoreCard(name, view, edits ? edits.wouldAdd : 0, WORDS);
  const seed = useChange(SEED);
  const { show } = useToast();
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState('confirm');
  const [failure, setFailure] = useState(null);
  const [titleTakesFocus, setTitleTakesFocus] = useState(false);
  const openNow = useRef(false);
  const phaseNow = useRef('confirm');
  const last = useRef(null);
  const focusNext = useRef(null);
  const titleRef = useRef(null);
  const controlRef = useRef(null);
  const placeRef = useRef(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  // Focus moves in the render that draws its target: the card's title, the panel, the control, or the page's title.
  useEffect(() => {
    const to = focusNext.current;
    if (!to) return;
    const target = { title: titleRef, place: placeRef, control: controlRef, page: pageTitleRef }[to];
    if (target && target.current && typeof target.current.focus === 'function') {
      focusNext.current = null;
      target.current.focus();
    }
  });

  const toPhase = useCallback((to) => { phaseNow.current = to; setPhase(to); }, []);
  const close = useCallback(() => {
    openNow.current = false;
    setOpen(false);
    setFailure(null);
    if (phaseNow.current !== 'sending') toPhase('confirm');
  }, [toPhase]);
  const keep = useCallback(() => {
    if (phaseNow.current === 'sending') return;
    close();
    focusNext.current = 'control';
  }, [close]);
  const press = () => {
    if (open) { keep(); return; }
    // A delete card that cannot close (its delete is out) keeps the restore's closed.
    if (closeDelete && closeDelete() === false) return;
    openNow.current = true;
    setOpen(true);
    setFailure(null);
    if (phaseNow.current !== 'sending') toPhase('confirm');
    focusNext.current = 'title';
  };

  const sendSeed = seed.send;
  const send = useCallback(async (body) => {
    last.current = body;
    setFailure(null);
    toPhase('sending');
    const a = await sendSeed(body);
    if (a === null) return;
    const o = restoreOutcome(a);
    // Once the page has gone, a restore's toast still shows where the reader is, with no focus move and no read, as a
    // delete's does (useConfirmDelete); any other answer is dropped (review round 1, finding 5).
    if (!mounted.current) {
      if (o.kind === 'restored') show({ template: WORDS.CH353[0], name, closeLabel: fill(WORDS.CH353[1], { name }) });
      return;
    }
    toPhase('confirm');
    if (o.kind === 'gate') { onReadStatus(o.status); return; }
    if (o.kind === 'restored') {
      openNow.current = false;
      setOpen(false);
      show({ template: WORDS.CH353[0], name, closeLabel: fill(WORDS.CH353[1], { name }) });
      setTitleTakesFocus(true);
      focusNext.current = 'page';
      if (refreshWord) refreshWord();
      return;
    }
    if (!openNow.current) return;
    setFailure(o);
    toPhase('failed');
    focusNext.current = 'place';
  }, [sendSeed, toPhase, onReadStatus, show, name, refreshWord]);

  const confirm = () => {
    if (phaseNow.current === 'sending') return;
    send(restoreInputs(nodeKey, view));
  };
  const retry = () => { if (last.current && phaseNow.current !== 'sending') send(last.current); };

  return {
    shown,
    open: open && shown,
    press,
    keep,
    close,
    confirm,
    retry,
    phase,
    failure,
    card,
    titleRef,
    controlRef,
    placeRef,
    titleTakesFocus,
  };
}
