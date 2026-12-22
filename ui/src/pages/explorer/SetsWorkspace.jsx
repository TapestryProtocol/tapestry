import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { WORDS, FILLS, parts, within } from '@tapestry/explorerWords';
import { setsPath, setsSelectionOf } from '@tapestry/explorerAddress';
import { indexSets, modKey, outlineSize, selectAlone, settleSelection, tally as tallyOf, toggleSet } from '@tapestry/explorerSetsWorkspace';
import { Card } from './ds/Card';
import FailurePanel from './FailurePanel';
import Parts from './Parts';
import SetOutline from './SetOutline';
import SetsList from './SetsList';
import Skeleton from './Skeleton';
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
  const { concept, onReadStatus } = useOutletContext();
  const name = concept.name || WORDS.X84;
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { link } = useTrailLinks();
  const { openPreview, selectedPreviewKey } = usePanels();
  const narrow = useNarrow();
  const { sets, elements, links } = useWorkspaceReads(concept.key, onReadStatus);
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
  const top = useTop(workspaceRef, ready);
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
  const supersetKey = ready ? index.superset.tapestryKey : null;
  const openPlaces = open || new Set(supersetKey ? [supersetKey] : []);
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
      <SetOutline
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
    <Card className="explorer-set-card explorer-set-tree">
      <div className="explorer-set-pad explorer-set-card-top">
        <div className="explorer-set-card-head">
          <h2 className="h4">{WORDS.CH401[0]}</h2>
          {narrow ? (
            <button type="button" className="explorer-text-control body-small" aria-expanded={!foldedNow} onClick={() => setFolded((f) => !f)}>
              {foldedNow ? WORDS.CH411[1] : WORDS.CH411[0]}
            </button>
          ) : null}
        </div>
        {foldedNow ? null : <p className="caption explorer-set-tree-caption"><Parts of={parts(WORDS.CH401[1], { concept: name, key: modKey(platformOf()) })} /></p>}
      </div>
      {foldedNow ? null : treeBody}
    </Card>
  );

  if (!ready) return <div ref={workspaceRef} className="explorer-sets-workspace" style={workspaceStyle}>{treeCard}</div>;
  const names = selection.keys.map((k) => (index.byKey.get(k) || {}).name || WORDS.X84);
  return (
    <div ref={workspaceRef} className="explorer-sets-workspace" style={workspaceStyle}>
      {treeCard}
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
      />
    </div>
  );
}
