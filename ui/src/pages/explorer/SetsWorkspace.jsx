import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { WORDS, FILLS, fill, parts, within } from '@tapestry/explorerWords';
import { setsPath, setsSelectionOf } from '@tapestry/explorerAddress';
import { canChange, setChoices, setPlaces } from '@tapestry/explorerChange';
import {
  altWord, focusAfter, indexSets, matching, modKey, noAddLine, outlineRows, outlineSize, rowControls, selectAlone,
  settleSelection, tagControls, tally as tallyOf, toggleSet,
} from '@tapestry/explorerSetsWorkspace';
import { boldWords } from './ChangeFailure';
import { Card } from './ds/Card';
import FailurePanel from './FailurePanel';
import NewSetForm from './NewSetForm';
import Parts from './Parts';
import SetDropTree from './SetDropTree';
import SetsList from './SetsList';
import Skeleton from './Skeleton';
import useSetDrag from './useSetDrag';
import useWorkspaceChange from './useWorkspaceChange';
import useWorkspaceReads from './useWorkspaceReads';
import { useTrailLinks } from './useTrail';
import { usePanels } from './PanelsContext';

/**
 * The sets workspace, the Sets tab's Tree view (story concept-sets-workspace #3; ADR concept-sets-workspace/0003
 * Decisions 2, 3, 6, 7, 8 and 9; design guide, "A concept's sets workspace (A12.16)"): the tree card, the concept's sets
 * as the graph nests them, beside the list card, the elements of what is selected. It reads three bulk reads once
 * (useWorkspaceReads) and works on what they hold.
 *
 * The selection lives in the address (select): a press selects a set alone and a ⌘- or Ctrl-press or "∩" toggles it,
 * each pushing a history entry, so Back and Forward move between selections. Once the sets are read, the selection the
 * address names settles against them, and the address is rewritten once, with replace, when that changed it. Which rows
 * are open lives here: the superset's place at first, kept while the selection changes. Under 1024 px the tree card
 * folds with CH411 and the long list scrolls with the window; the fold ends when the window widens.
 *
 * At 1024 px and over each card fills the window's height under the tabs, at least 480 px, and scrolls in its own box
 * (ADR Decision 10): the workspace measures its own top, from the page's top, on mount (before the first paint) and on
 * resize, and sets it as the custom property --sets-top, which the cards' rule reads with the page body's foot padding.
 *
 * Story concept-sets-workspace #4 (ADR concept-sets-workspace/0004 Decisions 1, 4 and 9): an owner or an admin
 * (canChange, the outlet's role) changes what the sets hold, once list-set-links is in (setPlaces). The workspace holds
 * the one change (useWorkspaceChange) and hands the controls to the list. When every add is refused, CH452 by its
 * reason stands under the view switch, over both cards. "New set" (CH10) stands at the tree card's foot and opens
 * NewSetForm there, on the selected set when one of the concept's own sets is selected alone, else on the superset;
 * once a set is made the three reads come back and the new set is selected alone, its holders' rows opened, and focus
 * is on "New set". While another change goes, the form's "Make the set" is aria-disabled and does nothing. While the
 * form is open the tree card (.explorer-set-forming) grows to hold it and its chooser, and the outline scrolls in a box
 * of its own (review round 1 of the story, Blocking 1 and 3, non-blocking 2).
 *
 * Story concept-sets-workspace #5 (ADR concept-sets-workspace/0005): an element's row can be dragged onto a set
 * (useSetDrag, SetDropTree) while the tree shows and no change goes. A drop is one of story 4's changes: an add, or a move
 * when {alt} is held. The tree card's caption says so (CH401's third form) to a reader who can add.
 */

const NARROW = '(max-width: 1023px)';
const SUPERSET = { kind: 'superset', keys: [] };
const NONE = { kind: 'none', keys: [] };
const tokensOf = (s) => (s.kind === 'sets' ? s.keys : s.kind === 'none' ? ['none'] : []);

/** The element's top from the page's top, measured before the first paint and kept up to date on resize: what
 *  --sets-top holds. */
function useTop(ref, again) {
  const [top, setTop] = useState(null);
  useLayoutEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const measure = () => {
      const el = ref.current;
      if (!el || typeof el.getBoundingClientRect !== 'function') return;
      const scrolled = window.scrollY || window.pageYOffset || 0;
      setTop(Math.round(el.getBoundingClientRect().top + scrolled));
    };
    measure();
    if (typeof window.addEventListener !== 'function') return undefined;
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [ref, again]);
  return top;
}

/** Whether the window is under 1024 px, kept up to date. */
function useNarrow() {
  const query = () => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
    try { return window.matchMedia(NARROW); } catch { return null; }
  };
  const [narrow, setNarrow] = useState(() => { const m = query(); return !!(m && m.matches); });
  useEffect(() => {
    const m = query();
    if (!m) return undefined;
    const onChange = (e) => setNarrow(!!(e && e.matches));
    setNarrow(!!m.matches);
    if (typeof m.addEventListener !== 'function') return undefined;
    m.addEventListener('change', onChange);
    return () => m.removeEventListener('change', onChange);
  }, []);
  return narrow;
}

function platformOf() {
  if (typeof navigator === 'undefined') return '';
  return (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
}

export default function SetsWorkspace() {
  const { concept, onReadStatus, role } = useOutletContext();
  const name = concept.name || WORDS.X84;
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { link } = useTrailLinks();
  const { openPreview, selectedPreviewKey } = usePanels();
  const narrow = useNarrow();
  const { sets, elements, links, refreshAll } = useWorkspaceReads(concept.key, onReadStatus);
  const [open, setOpen] = useState(null);
  const [treeFilter, setTreeFilter] = useState('');
  const [folded, setFolded] = useState(false);
  // A fold is for a narrow window: it ends when the window widens.
  useEffect(() => { if (!narrow) setFolded(false); }, [narrow]);
  const foldedNow = narrow && folded;
  const workspaceRef = useRef(null);
  // The status region stands in the card from its first render and takes X85 a render later, so a screen reader hears it.
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);

  const setsIn = sets.state === 'in';
  const linkRows = links.state === 'in' ? links.rows : null;
  const index = useMemo(() => (setsIn ? indexSets(sets.rows, linkRows, concept.key) : null), [setsIn, sets.rows, linkRows, concept.key]);
  const ready = !!(index && index.superset);
  const tokenText = setsSelectionOf(search).join('.');
  const selection = ready ? settleSelection(tokenText ? tokenText.split('.') : [], index) : SUPERSET;
  const tally = useMemo(() => (ready ? tallyOf(index, elements.rows) : null), [ready, index, elements.rows]);
  const supersetKey = ready ? index.superset.tapestryKey : null;

  // Who may change what (Decision 1), and the one change (Decision 4).
  const writes = canChange('owner-and-admins', role);
  const places = useMemo(() => (writes && ready && links.state === 'in' ? setPlaces(sets.rows, links.rows, supersetKey) : null), [writes, ready, links.state, links.rows, sets.rows, supersetKey]);
  const result = tally ? matching(elements.rows, selection, tally) : [];
  const target = useRef(() => 'title');
  const change = useWorkspaceChange({ conceptKey: concept.key, conceptName: name, index, refreshAll, onReadStatus, focusTarget: (f) => target.current(f) });
  const ctx = {
    writes, places, index, gone: change.gone, selection, addRefused: elements.addRefused, conceptName: name, conceptKey: concept.key, alt: altWord(platformOf()),
  };
  // Where focus goes after a change (Decision 9), from what this render draws.
  target.current = ({ elementKey, control, setKey }) => {
    const el = result.find((e) => e.tapestryKey === elementKey);
    if (!el) return focusAfter({ control: false, row: false });
    let shows = false;
    if (control === 'add') shows = rowControls(el, selection, ctx).add;
    else if (control === 'move') { const m = rowControls(el, selection, ctx).move; shows = !!m && m.from === setKey; }
    else if (control === 'x') { const s = (el.sets || []).find((x) => x.tapestryKey === setKey); shows = !!s && tagControls(el, s, ctx).takeOut; }
    return focusAfter({ control: shows, row: true });
  };
  // A panel, or a card waiting on the reader, goes once its element leaves the result.
  const resultKeys = result.map((e) => e.tapestryKey).join(' ');
  useEffect(() => {
    const keys = new Set(resultKeys ? resultKeys.split(' ') : []);
    change.keepIn((k) => keys.has(k));
  }, [resultKeys]); // eslint-disable-line react-hooks/exhaustive-deps

  // The drag (ADR 0005), and the change a drop sends: a move leaves the set the drag's facts name.
  const drag = useSetDrag({ rows: elements.rows, selection, ctx, off: change.busy || foldedNow, onReadStatus });
  const onDrop = (kind, row) => {
    const set = { tapestryKey: row.key, name: row.name };
    if (kind === 'move') change.move(drag.element, drag.facts.from.key, set, { control: 'drop' });
    else change.add(drag.element, set, { control: 'drop', asked: kind === 'add-not-moved' ? 'move' : null });
  };

  const noAdd = writes && places ? noAddLine(elements.addRefused, name) : null;
  const [formOpen, setFormOpen] = useState(false);
  const newSetRef = useRef(null);
  const [reveal, setReveal] = useState(null);
  // "Cancel" returns focus to "New set" once the button stands again.
  const [focusNew, setFocusNew] = useState(false);
  useEffect(() => {
    if (!focusNew) return;
    setFocusNew(false);
    if (newSetRef.current && typeof newSetRef.current.focus === 'function') newSetRef.current.focus();
  }, [focusNew]);

  const top = useTop(workspaceRef, `${ready}:${noAdd || ''}`);
  const workspaceStyle = top === null ? undefined : { '--sets-top': `${top}px` };

  // Once the sets are read, the address names the settled selection; one rewrite, with replace, when settling changed it.
  useEffect(() => {
    if (!ready) return;
    const settled = tokensOf(settleSelection(tokenText ? tokenText.split('.') : [], index));
    if (settled.join('.') !== tokenText) navigate(setsPath(concept.key, { select: settled }, search), { replace: true });
  }, [ready, index, tokenText, concept.key, navigate, search]);

  const go = (next) => {
    const to = setsPath(concept.key, { select: tokensOf(next) }, search);
    if (to !== `${pathname}${search}`) navigate(to);
  };
  const onPress = (row, e) => {
    if (row.kind === 'superset') go(SUPERSET);
    else if (row.kind === 'none') go(NONE);
    else if (e && (e.metaKey || e.ctrlKey)) go(toggleSet(selection, row.key));
    else go(selectAlone(row.key));
  };
  const onToggleSet = (key) => go(toggleSet(selection, key));
  const openPlaces = open || new Set(supersetKey ? [supersetKey] : []);
  // A set made under another selection is selected alone once the tree shows it: its holders' rows open (ADR 0004,
  // "States the story leaves open").
  useEffect(() => {
    if (!reveal || !index || !index.byKey.has(reveal)) return;
    setReveal(null);
    const holders = new Set((index.byKey.get(reveal).inside || []).map((h) => h && h.tapestryKey).filter(Boolean));
    const add = outlineRows(index, openPlaces, '').filter((r) => r.kind === 'set' && holders.has(r.key) && !r.isOpen).map((r) => r.place);
    if (add.length) setOpen(new Set([...openPlaces, ...add]));
  }, [reveal, index]); // eslint-disable-line react-hooks/exhaustive-deps

  // "New set" (Decision 9): the form opens on the selected set when one of the concept's own sets is selected alone.
  // It waits for the first page's addRefused, so it never shows on word or graphContext and then goes. Nor does it show on
  // atom or tapestry value, whose superset takes no set (linkRefused).
  const noSets = !!(links.rows || []).find((l) => l.tapestryKey === supersetKey && l.linkRefused);
  const canMake = !!(places && !noSets && elements.addRefused !== undefined && elements.addRefused !== 'reserved-key');
  const alone = selection.kind === 'sets' && selection.keys.length === 1 && places && places[selection.keys[0]] && places[selection.keys[0]].mine ? selection.keys[0] : null;
  const supersetChoice = ready ? { tapestryKey: supersetKey, name: index.superset.name || WORDS.X84 } : null;
  const start = alone ? { tapestryKey: alone, name: (index.byKey.get(alone) || {}).name || WORDS.X84 } : supersetChoice;
  const closeForm = () => { setFormOpen(false); setFocusNew(true); };
  const made = (set) => {
    setFormOpen(false);
    change.madeSet(() => {
      setFocusNew(true);
      if (!set || !set.tapestryKey) return;
      setReveal(set.tapestryKey);
      navigate(setsPath(concept.key, { select: [set.tapestryKey] }, search));
    });
  };
  const onToggleOpen = (place) => {
    const next = new Set(openPlaces);
    if (next.has(place)) next.delete(place); else next.add(place);
    setOpen(next);
  };

  let treeBody;
  if (sets.state === 'failed') {
    treeBody = <div className="explorer-set-pad"><FailurePanel title={parts(within(WORDS.X43, 'name', FILLS.setsOf), { concept: name })} onTryAgain={sets.retry} /></div>;
  } else if (!setsIn) {
    treeBody = (
      <div className="explorer-set-scroll explorer-set-pad">
        <p role="status" className="body-small">{captionOn ? <Parts of={parts(within(WORDS.X85[3], 'name', FILLS.setsOf), { concept: name })} /> : null}</p>
        <Skeleton />
      </div>
    );
  } else if (!ready) {
    treeBody = <p className="body-small explorer-set-pad explorer-set-outline-note"><Parts of={parts(WORDS.CH409, { concept: name })} /></p>;
  } else {
    treeBody = (
      <SetDropTree
        facts={drag.facts}
        onDrop={onDrop}
        onEnd={drag.end}
        index={index}
        open={openPlaces}
        onToggleOpen={onToggleOpen}
        filter={treeFilter}
        onFilter={setTreeFilter}
        showFilter={outlineSize(index, 11) > 10}
        selection={selection}
        onPress={onPress}
        onToggleSet={onToggleSet}
        tally={tally}
        countState={elements.state === 'in' ? 'in' : elements.state === 'failed' || elements.retrying ? 'failed' : 'reading'}
        conceptName={name}
        link={link}
        linksFailed={links.state === 'failed'}
        onLinksRetry={links.retry}
      />
    );
  }

  const treeCard = (
    <Card className={!foldedNow && ready && canMake && formOpen ? 'explorer-set-card explorer-set-tree explorer-set-forming' : 'explorer-set-card explorer-set-tree'}>
      <div className="explorer-set-pad explorer-set-card-top">
        <div className="explorer-set-card-head">
          <h2 className="h4">{WORDS.CH401[0]}</h2>
          {narrow ? (
            <button type="button" className="explorer-text-control body-small" aria-expanded={!foldedNow} onClick={() => setFolded((f) => !f)}>
              {foldedNow ? WORDS.CH411[1] : WORDS.CH411[0]}
            </button>
          ) : null}
        </div>
        {foldedNow ? null : (
          <p className="caption explorer-set-tree-caption">
            <Parts of={parts(WORDS.CH401[1], { concept: name, key: modKey(platformOf()) })} />
            {writes && places && elements.addRefused === null ? <span> {fill(WORDS.CH401[2], { alt: ctx.alt })}</span> : null}
          </p>
        )}
      </div>
      {foldedNow ? null : treeBody}
      {!foldedNow && ready && canMake ? (
        <div className="explorer-set-pad explorer-set-tree-foot">
          {formOpen ? (
            <NewSetForm
              concept={concept}
              conceptName={name}
              choices={setChoices(sets.rows, places, [])}
              superset={supersetChoice}
              start={start}
              onDone={made}
              onCancel={closeForm}
              onReadStatus={onReadStatus}
              onSending={change.formSending}
              held={change.busy && !(change.change && change.change.kind === 'new-set')}
            />
          ) : (
            <button
              type="button"
              ref={newSetRef}
              className="explorer-chooser-button explorer-set-new body-small"
              aria-disabled={change.busy || undefined}
              onClick={() => { if (!change.busy) setFormOpen(true); }}
            >
              {WORDS.CH10}
            </button>
          )}
        </div>
      ) : null}
    </Card>
  );

  const noAddLineEl = noAdd ? <p className="body-small explorer-sets-no-add">{boldWords(noAdd)}</p> : null;
  const names = ready ? selection.keys.map((k) => (index.byKey.get(k) || {}).name || WORDS.X84) : [];
  // One shape before and after the sets are read, so the tree card keeps its place.
  return (
    <>
      {noAddLineEl}
      <div ref={workspaceRef} className="explorer-sets-workspace" style={workspaceStyle}>
        {treeCard}
        {ready ? (
          <SetsList
            selection={selection}
            names={names}
            conceptName={name}
            conceptKey={concept.key}
            elements={elements}
            tally={tally}
            supersetKey={supersetKey}
            onSelectAlone={(key) => go(selectAlone(key))}
            onToggleSet={onToggleSet}
            onClear={() => go(SUPERSET)}
            link={link}
            narrow={narrow}
            openPreview={openPreview}
            selectedPreviewKey={selectedPreviewKey}
            ctx={writes && places ? ctx : null}
            change={change}
            dragProps={drag.dragProps}
            onReadStatus={onReadStatus}
          />
        ) : null}
      </div>
    </>
  );
}
