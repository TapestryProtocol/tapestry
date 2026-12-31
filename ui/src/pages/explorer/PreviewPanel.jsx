import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, fill, parts } from '@tapestry/explorerWords';
import { relationshipPath } from '@tapestry/explorerAddress';
import { COUNTS, choiceOf, countText, sitsUnderParts } from '@tapestry/explorerConcepts';
import { typeCell, requiredWords, valuesFromParts } from '@tapestry/explorerConcept';
import { cutPubkey, nonWordMeta, previewTagValue, whoLabel } from '@tapestry/explorerNonWord';
import { GRAPHICAL_WORDS } from '@tapestry/explorerConceptGraph';
import { previewBars, previewSummaryKind, setPreviewRow } from '@tapestry/explorerPanels';
import { sentenceFor } from '@tapestry/explorerRelationship';
import { markOf, reasonsOf, sentenceOf } from '@tapestry/explorerWord';
import FailurePanel from './FailurePanel';
import Mark from './Mark';
import Parts from './Parts';
import PreviewBars from './PreviewBars';
import PreviewJson from './PreviewJson';
import { Sentence } from './ValidationNodes';
import { Status } from './Reading';
import { FAILED, IN, READING, readAll, readAnswer } from './readAll';
import { usePanels } from './PanelsContext';
import useSheet from './useSheet';
import useDocked from './useDocked';
import { useTrailLinks } from './useTrail';

const CONCEPTS_API = '/api/tapestry/graph/list-concepts';
const CHECK_NODE_API = '/api/tapestry/graph/check-node';
const NODE_CONCEPTS_API = '/api/tapestry/graph/list-node-concepts';
const VAL_NODES_API = '/api/tapestry/graph/list-validation-nodes';
const DESCRIBE_REL_API = '/api/tapestry/graph/describe-relationship';
const DESCRIBE_NON_WORD_API = '/api/tapestry/graph/describe-non-word';
const LIST_SETS_API = '/api/tapestry/graph/list-sets';
const LIST_PROPS_API = '/api/tapestry/graph/list-properties';

function PreviewField({ label, value }) {
  return (
    <div className="explorer-preview-field">
      <dt className="caption explorer-preview-label">{label}</dt>
      <dd className="body-small explorer-preview-val">{value}</dd>
    </div>
  );
}

/**
 * A count as a large figure beside its label. `says` is one line that tells what it counts. Only a count the page holds is a
 * figure: one that is still read is the bar its cell has in the list, and one that isn't there says so in the cell's words.
 */
function PreviewCount({ label, n, waiting = false, says = null }) {
  const missing = waiting ? <span className="explorer-bar explorer-bar-count" aria-hidden="true" /> : WORDS.X40[0];
  return (
    <div className="explorer-preview-count">
      <dt className="body-small">{label}</dt>
      {typeof n === 'number'
        ? <dd className="explorer-preview-figure">{countText(n)}</dd>
        : <dd className="caption explorer-preview-uncounted">{missing}</dd>}
      {says && <dd className="caption explorer-preview-soft">{says}</dd>}
    </div>
  );
}

/** The words of "Sits under" with no link in them: a preview has one way on, and that is "Open". */
const withoutLinks = (said) => said.map(({ text, bold }) => ({ text, bold }));

function kindCaptionFor(summaryKind, target) {
  switch (summaryKind) {
    case 'concept':
    case 'concept-no-superset':
      return WORDS.K3.kind;
    case 'set':
      return WORDS.X183[4];
    case 'property':
      return WORDS.X183[3];
    case 'relationship':
      return WORDS.K20.kind;
    case 'tag-node':
      return WORDS.K21;
    case 'change-entry':
      return WORDS.K22;
    case 'person-node':
      return WORDS.K23;
    case 'placeholder':
      return WORDS.K24;
    case 'atom':
      return WORDS.K28;
    case 'tapestry-value':
      return WORDS.K29;
    case 'dashed-join':
      return WORDS.L9;
    case 'own-properties':
      return WORDS.X177[3];
    case 'headers-concept':
      return WORDS.K3.kind;
    case 'headers-line':
    case 'headers-self-instance':
    case 'headers-count':
      return null;
    default:
      return (target && target.roleCaption) || WORDS.X169[0];
  }
}

// The rows "Behind this line" of the picture "Concept headers only" (ADR tapestry-explorer-concept-headers-only/0001
// Decision 5; B14): each relationship as its type, a link named L30 to its page, and its plain sentence (RT1 to RT4).
function RouteRows({ rows, onFollow }) {
  return (
    <ul className="explorer-preview-join-list">
      {rows.map((row, idx) => (
        <li key={idx} className="explorer-preview-join-row">
          <Link
            to={relationshipPath(row.type, row.from.tapestryKey, row.to.tapestryKey)}
            className="explorer-preview-row-link body-small mono"
            aria-label={row.label}
            onClick={onFollow}
          >
            {row.type}
          </Link>
          <p className="body-small"><Parts of={parts(row.template, row.values)} /></p>
        </li>
      ))}
    </ul>
  );
}

// An Atom and a tapestry value have no field of their own to show: their sentence says what each is (NW9, NW10).
const BARE_KINDS = ['atom', 'tapestry-value'];

const ATOM_KINDS = ['word-atom', 'word-value'];

// The two tabs of a preview that asks for `json` (ledger row 2026-12-26-graphical-view-panel-shows-json), and the third of
// one that asks for `atoms` too. One panel is ever mounted, so the ids are fixed.
const JSON_TABS = [['overview', WORDS.X126[0]], ['json', WORDS.X205[2]]];
const ATOMS_TAB = ['atoms', GRAPHICAL_WORDS.atomization];
const TAB_PANEL_ID = 'explorer-preview-tabpanel';
const tabId = (tab) => `explorer-preview-tab-${tab}`;

/** The arrow keys go from tab to tab, and from the last to the first and back. */
function PreviewTabs({ name, tabs, tab, onTab }) {
  const onKeyDown = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const at = tabs.findIndex(([id]) => id === tab);
    const next = (at + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
    e.currentTarget.parentElement.children[next].focus();
    onTab(tabs[next][0]);
  };
  return (
    <div role="tablist" aria-label={fill(WORDS.L4, { name })} className="explorer-tabs">
      {tabs.map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={tabId(id)}
          aria-selected={id === tab}
          aria-controls={TAB_PANEL_ID}
          tabIndex={id === tab ? 0 : -1}
          className={`explorer-tab explorer-preview-tab body-small${id === tab ? ' explorer-tab-current' : ''}`}
          onClick={() => onTab(id)}
          onKeyDown={onKeyDown}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

const HEADERS_KINDS = ['headers-concept', 'headers-line', 'headers-count', 'headers-self-instance'];

/**
 * Right PreviewPanel (story tapestry-explorer-finish/1; ADR tapestry-explorer-finish/0001; design guide B14, B34).
 * The picture "Concept headers only" adds four kinds (ADR tapestry-explorer-concept-headers-only/0001 Decision 5 and
 * Amendment 2): a concept, with "Open" as a concept has it, its preview then X265's block, which comes from the
 * picture's own answer and so stands whatever the concept's read does (B34); and a line, a count and X258, each with
 * "Close" and no "Open" and no kind caption, as they are worked out and never stored. Its X184 opens `own-properties`
 * with each property a link.
 *
 * A word's tab "Graphical View" adds two kinds (ADR node-reduction-verdict/0003 Decision 5): `word-atom` and
 * `word-value`, an Atom or a value of the picture, made or proposed. Each brings its kind line, its field and its whole
 * value, so nothing is read, and `opens`, whether the graph has a page for it.
 *
 * An Atom, and a tapestry value whose key is a UUID, show their kind line and their sentence (story node-reduction-verdict
 * #2; ADR node-reduction-verdict/0002 Decision 9).
 *
 * A target may ask for `wide`, the wider panel, and for `json`, the tabs "Overview" and "Tapestry JSON" under the title. Only
 * the "Graphical View" of a concept and of a graph ask for them. A concept's also asks for `atoms` on an element that is a
 * word: the third tab, "Atomization", which stands empty here and is filled by the view (`setTabSlot`; ADR
 * concept-graphical-view/0002 Decision 3). The tab stays from one node to the next while the panel stands open. A node
 * without it shows "Overview", and the next that has it shows it again.
 *
 * On the folded rows of the concepts page it is a sheet under the row that was pressed (useSheet.js; ADR
 * tapestry-explorer-finish/0009 Decision 4).
 */
export default function PreviewPanel({ onReadStatus }) {
  const { preview, closePreview, opener, sheet, layoutMode, previewFacts, setTabSlot } = usePanels();
  const { link } = useTrailLinks();

  const [state, setState] = useState({ status: IN, data: null, check: null });
  const [run, setRun] = useState(1);
  const { panel, close } = useSheet({ on: sheet, preview, opener, held: state.data });
  useDocked({ on: Boolean(preview) && !sheet && !layoutMode.previewFloat, panel, preview });
  const [chosenTab, setTab] = useState('overview');

  useEffect(() => {
    if (!preview) return undefined;
    let live = true;
    const sk = previewSummaryKind(preview);

    const load = async () => {
      // Pre-populated picture joins, own properties, or complete concept/set/property rows load cleanly,
      // while word/non-word/relationship/picture-concept enrich via existing catalog GET endpoints.
      if (sk === 'dashed-join' || sk === 'own-properties' || sk === 'headers-line' || sk === 'headers-count' || sk === 'headers-self-instance' || ATOM_KINDS.includes(sk)) {
        if (live) setState({ status: IN, data: preview, check: null });
        return;
      }

      if (sk === 'tag-node' || sk === 'change-entry' || sk === 'person-node' || sk === 'placeholder' || BARE_KINDS.includes(sk)) {
        setState({ status: READING, data: preview, check: null });
        const { status, body } = await readAnswer(DESCRIBE_NON_WORD_API, { node: preview.key, pov: 'everyone' });
        if (!live) return;
        if (status === 401 || status === 403) { onReadStatus(status); return; }
        if (status !== 200 || !body || !body.data) { setState({ status: FAILED, data: preview, check: null }); return; }
        setState({ status: IN, data: body.data, check: null });
        return;
      }

      if (sk === 'relationship') {
        if (preview.row && preview.row.from && preview.row.to && preview.sentence) {
          setState({ status: IN, data: preview.row, check: null });
          return;
        }
        setState({ status: READING, data: preview, check: null });
        const r = preview.relationship || {};
        const { status, body } = await readAnswer(DESCRIBE_REL_API, { type: r.type, from: r.from, to: r.to, pov: 'everyone' });
        if (!live) return;
        if (status === 401 || status === 403) { onReadStatus(status); return; }
        if (status !== 200 || !body || !body.data) { setState({ status: FAILED, data: preview, check: null }); return; }
        setState({ status: IN, data: body.data, check: null });
        return;
      }

      if (sk === 'word') {
        const base = {
          name: preview.name || (preview.row && preview.row.name) || WORDS.X84,
          description: (preview.row && preview.row.description) || null,
          sets: (preview.row && Array.isArray(preview.row.sets) ? preview.row.sets : null),
          fromConceptKey: preview.fromConceptKey || null,
          fromConceptName: preview.fromConceptName || null,
        };
        setState({ status: IN, data: base, check: preview.fromConceptKey ? 'checking' : null });

        if (!base.sets) {
          const nc = await readAnswer(NODE_CONCEPTS_API, { node: preview.key, pov: 'everyone' });
          if (!live) return;
          if (nc.status === 401 || nc.status === 403) { onReadStatus(nc.status); return; }
          if (nc.status === 200 && nc.body && nc.body.data) {
            const concepts = nc.body.data.concepts || [];
            const match = base.fromConceptKey ? concepts.find((c) => c.tapestryKey === base.fromConceptKey) : concepts[0];
            if (match && Array.isArray(match.sets)) base.sets = match.sets;
          }
        }
        if (base.description === null) {
          const vn = await readAnswer(VAL_NODES_API, { node: preview.key, pov: 'everyone' });
          if (!live) return;
          // An element's row gives no kind, and an Atom is an element and no word (ADR node-reduction-verdict/0002
          // Decision 6): its kind is read as a node that is not a word.
          if (vn.status === 200 && vn.body && vn.body.data && vn.body.data.isWord === false) {
            const nw = await readAnswer(DESCRIBE_NON_WORD_API, { node: preview.key, pov: 'everyone' });
            if (!live) return;
            if (nw.status === 401 || nw.status === 403) { onReadStatus(nw.status); return; }
            const kind = nw.status === 200 && nw.body && nw.body.data ? nw.body.data.kind : null;
            if (!BARE_KINDS.includes(kind)) { setState({ status: FAILED, data: preview, check: null }); return; }
            setState({ status: IN, data: nw.body.data, check: null, kind });
            return;
          }
          if (vn.status === 200 && vn.body && vn.body.data && vn.body.data.word) {
            base.description = vn.body.data.word.description || null;
          }
        }
        if (preview.fromConceptKey) {
          const ck = await readAnswer(CHECK_NODE_API, { node: preview.key, pov: 'everyone' });
          if (!live) return;
          if (ck.status === 401 || ck.status === 403) { onReadStatus(ck.status); return; }
          const answer = ck.status === 200 && ck.body ? ck.body.data : null;
          const checks = Array.isArray(answer) ? answer : (answer && Array.isArray(answer.checks) ? answer.checks : null);
          if (!checks) {
            setState({ status: IN, data: { ...base }, check: { outcome: 'none', reason: null } });
            return;
          }
          const hit = checks.find((x) => ((x.concept && x.concept.tapestryKey) || x.concept) === preview.fromConceptKey) || checks[0] || null;
          const out = hit ? markOf(hit) : null;
          if (out) {
            const reasons = reasonsOf(hit, Array.isArray(answer) ? { built: true, json: 'present' } : answer, WORDS);
            setState({ status: IN, data: { ...base }, check: { outcome: out, reason: reasons[0] || null } });
          } else {
            setState({ status: IN, data: { ...base }, check: { outcome: 'none', reason: null } });
          }
        } else {
          setState({ status: IN, data: { ...base }, check: null });
        }
        return;
      }

      if ((sk === 'concept' || sk === 'concept-no-superset' || sk === 'headers-concept') && !preview.row) {
        setState({ status: READING, data: preview, check: null });
        const { status, body } = await readAnswer(CONCEPTS_API, { concept: preview.key, counts: 'true', placement: 'true', pov: 'everyone' });
        if (!live) return;
        if (status === 401 || status === 403) { onReadStatus(status); return; }
        const row = status === 200 && body && body.data && body.data.concepts && body.data.concepts[0];
        if (!row) { setState({ status: FAILED, data: preview, check: null }); return; }
        setState({ status: IN, data: row, check: null });
        return;
      }

      if (sk === 'set' && !preview.row && preview.conceptKey) {
        setState({ status: READING, data: preview, check: null });
        const rows = [];
        const end = await readAll(LIST_SETS_API, { concept: preview.conceptKey, pov: 'everyone', limit: '200' }, 'sets', () => live, (page) => rows.push(...page));
        if (end === null || !live) return;
        if (end.refused) { onReadStatus(end.refused); return; }
        const row = end === IN ? rows.find((s) => s.tapestryKey === preview.key) : null;
        if (!row) { setState({ status: FAILED, data: preview, check: null }); return; }
        setState({ status: IN, data: setPreviewRow(row, rows), check: null });
        return;
      }

      if (sk === 'property' && !preview.row && preview.conceptKey) {
        setState({ status: READING, data: preview, check: null });
        const { status, body } = await readAnswer(LIST_PROPS_API, { concept: preview.conceptKey, pov: 'everyone' });
        if (!live) return;
        if (status === 401 || status === 403) { onReadStatus(status); return; }
        const row = (body && body.data && body.data.properties || []).find((p) => p.tapestryKey === preview.key);
        if (!row) { setState({ status: FAILED, data: preview, check: null }); return; }
        setState({ status: IN, data: row, check: null });
        return;
      }

      setState({ status: IN, data: preview.row || preview, check: null });
    };

    load();
    return () => { live = false; };
  }, [preview, run, onReadStatus]);

  const retry = useCallback(() => setRun((n) => n + 1), []);
  if (!preview) return null;

  const summaryKind = state.kind || previewSummaryKind(preview);
  const name = preview.name || (state.data && state.data.name) || WORDS.X84;
  const cls = ['explorer-card', 'explorer-preview-panel', preview.wide && 'explorer-preview-wide', sheet ? 'explorer-preview-sheet' : layoutMode.previewFloat && 'explorer-panel-floating'].filter(Boolean).join(' ');

  const tabs = preview.atoms ? [...JSON_TABS, ATOMS_TAB] : JSON_TABS;
  const tab = tabs.some(([id]) => id === chosenTab) ? chosenTab : 'overview';
  const showJson = Boolean(preview.json) && tab === 'json';
  const showAtoms = Boolean(preview.json) && tab === 'atoms';
  const status = showJson || showAtoms ? null : state.status;
  const tabPanel = preview.json ? { role: 'tabpanel', id: TAB_PANEL_ID, 'aria-labelledby': tabId(tab) } : {};

  // What the page has told of the row since the preview opened on it.
  const facts = previewFacts && preview.row && previewFacts.key === preview.key ? previewFacts : null;
  const held = facts ? facts.row : state.data;
  const placement = (held && held.placement) || null;
  const bars = previewBars(preview, summaryKind, { name, placement, choice: choiceOf({ placement }), noName: WORDS.X84 });

  let openTarget = null;
  if (summaryKind === 'concept' || summaryKind === 'concept-no-superset' || summaryKind === 'headers-concept') {
    openTarget = link({ concept: preview.key }, { name, route: preview.route === false ? false : undefined });
  } else if (summaryKind === 'relationship' && preview.relationship) {
    openTarget = link({ relationship: preview.relationship }, {});
  } else if (summaryKind !== 'dashed-join' && summaryKind !== 'own-properties' && !HEADERS_KINDS.includes(summaryKind) && !(ATOM_KINDS.includes(summaryKind) && !preview.opens) && preview.key) {
    openTarget = link({ node: preview.key, from: preview.fromConceptKey || undefined }, { name, route: preview.route === false ? false : undefined });
  }

  return (
    <aside ref={panel} role="region" aria-label={name} className={cls}>
      <div className="explorer-panel-head">
        <div className="explorer-preview-title-wrap">
          {kindCaptionFor(summaryKind, preview) && <p className="caption explorer-preview-kind">{kindCaptionFor(summaryKind, preview)}</p>}
          <h2 className="h4 explorer-preview-name">{name}</h2>
        </div>
        <button
          ref={close}
          type="button"
          className="explorer-text-control body-small"
          aria-label={WORDS.AN5}
          onClick={closePreview}
        >
          {WORDS.X194[1]}
        </button>
      </div>

      {preview.json && <PreviewTabs name={name} tabs={tabs} tab={tab} onTab={setTab} />}

      {showJson && (
        <div className="explorer-panel-body" {...tabPanel}>
          <PreviewJson key={preview.key} nodeKey={preview.key} name={name} onReadStatus={onReadStatus} />
        </div>
      )}

      {showAtoms && <div className="explorer-panel-body" {...tabPanel} ref={setTabSlot} />}

      {status === READING && (
        <div className="explorer-panel-body" {...tabPanel}>
          <Status caption={fill(WORDS.X195[0], { name })} />
          <div className="explorer-panel-skeleton" aria-hidden="true">
            <span className="explorer-bar explorer-preview-bar-1" />
            <span className="explorer-bar explorer-preview-bar-2" />
            <span className="explorer-bar explorer-preview-bar-3" />
          </div>
        </div>
      )}

      {status === FAILED && (
        <div className="explorer-panel-body" {...tabPanel}>
          <FailurePanel title={fill(WORDS.X43, { name })} onTryAgain={retry} />
        </div>
      )}

      {status === IN && state.data && (
        <div className="explorer-panel-body" {...tabPanel}>
          {summaryKind === 'concept-no-superset' && (
            <div className="explorer-preview-fields">
              <p className="body-small">{WORDS.X92}</p>
              <p className="body-small">{WORDS.X100}</p>
            </div>
          )}

          {bars && <PreviewBars {...bars} label={summaryKind === 'word' ? WORDS.X168[3] : WORDS.X86[4]} />}

          {(summaryKind === 'concept' || summaryKind === 'headers-concept') && (() => {
            const c = held;
            const singular = (c.names && c.names.singular) || c.name || WORDS.X84;
            const plural = (c.names && c.names.plural) || c.name || WORDS.X84;
            const counts = c.counts || {};
            const waiting = Boolean(facts) && facts.counts === COUNTS.pending;
            const unread = facts && facts.placement === COUNTS.pending ? <span className="explorer-bar explorer-bar-sits" aria-hidden="true" /> : WORDS.X40[1];
            return (
              <>
                {c.placement && <p className="body-small explorer-preview-under"><Parts of={withoutLinks(sitsUnderParts(c.placement, WORDS))} /></p>}
                <dl className="explorer-preview-dl">
                  {!c.placement && <PreviewField label={WORDS.X86[4]} value={unread} />}
                  <PreviewField label={WORDS.X93[0]} value={fill(WORDS.X93[1], { singular, plural })} />
                  {c.description && <PreviewField label={WORDS.X93[2]} value={<span className="explorer-preview-desc">{c.description}</span>} />}
                </dl>
                <dl className="explorer-preview-counts">
                  <PreviewCount label={WORDS.X86[1]} n={counts.sets} waiting={waiting} says={WORDS.X304[0]} />
                  <PreviewCount label={WORDS.X86[2]} n={counts.properties} waiting={waiting} says={WORDS.X304[1]} />
                  <PreviewCount label={WORDS.X86[3]} n={counts.elements} waiting={waiting} says={WORDS.X304[2]} />
                </dl>
              </>
            );
          })()}

          {summaryKind === 'word' && (() => {
            const d = state.data;
            const setsText = Array.isArray(d.sets) && d.sets.length ? d.sets.map((s) => s.name || WORDS.X84).join(', ') : WORDS.X83;
            return (
              <dl className="explorer-preview-dl">
                {d.description && <PreviewField label={WORDS.X127[1]} value={<span className="explorer-preview-desc">{d.description}</span>} />}
                {state.check === 'checking' && (
                  <PreviewField label={WORDS.W3[0]} value={WORDS.X104[0]} />
                )}
                {state.check && state.check !== 'checking' && state.check.outcome !== 'none' && (
                  <PreviewField
                    label={WORDS.X130[0]}
                    value={(
                      <div className="explorer-preview-mark">
                        <Mark mark={state.check.outcome} />
                        {state.check.reason && <p className="body-small"><Sentence of={sentenceOf(state.check.reason, WORDS)} /></p>}
                      </div>
                    )}
                  />
                )}
                <PreviewField label={WORDS.X102[1]} value={setsText} />
              </dl>
            );
          })()}

          {summaryKind === 'set' && (() => {
            const s = state.data;
            const inside = Array.isArray(s.inside) && s.inside.length ? s.inside.map((p) => p.name || WORDS.X84).join(', ') : WORDS.X148;
            return (
              <>
                <dl className="explorer-preview-dl">
                  <PreviewField label={WORDS.X147[0]} value={inside} />
                </dl>
                <dl className="explorer-preview-counts">
                  <PreviewCount label={WORDS.X147[2]} n={s.elements} />
                  <PreviewCount label={WORDS.X147[1]} n={s.setsInside} />
                </dl>
              </>
            );
          })()}

          {summaryKind === 'property' && (() => {
            const p = state.data;
            return (
              <dl className="explorer-preview-dl">
                <PreviewField label={WORDS.X150[1]} value={typeCell(p.type, WORDS).text || WORDS.X83} />
                <PreviewField label={WORDS.X150[2]} value={requiredWords(p.required, WORDS) || WORDS.X83} />
                <PreviewField label={WORDS.X150[6]} value={valuesFromParts(p.valuesFrom, WORDS).text} />
              </dl>
            );
          })()}

          {summaryKind === 'relationship' && (() => {
            const r = state.data;
            const sent = preview.sentence || sentenceFor(r, WORDS);
            return (
              <div className="explorer-preview-fields">
                {sent && <p className="body-small">{sent.id ? <Parts of={parts(WORDS[sent.id], sent.fills || {})} /> : sent}</p>}
                <dl className="explorer-preview-dl">
                  <PreviewField label={WORDS.X159[2]} value={(r.from && r.from.name) || WORDS.X84} />
                  <PreviewField label={WORDS.X159[1]} value={<code className="mono">{r.type}</code>} />
                  <PreviewField label={WORDS.X159[3]} value={(r.to && r.to.name) || WORDS.X84} />
                </dl>
              </div>
            );
          })()}

          {summaryKind === 'tag-node' && (() => {
            const tag = state.data.tag || {};
            const val = previewTagValue(tag.value);
            return (
              <dl className="explorer-preview-dl">
                <PreviewField label={WORDS.X162[0]} value={tag.type || WORDS.X83} />
                <PreviewField label={WORDS.X162[1]} value={val.text !== null ? val.text : WORDS.X83} />
                <PreviewField label={WORDS.X162[2]} value={(tag.belongsTo && tag.belongsTo.name) || WORDS.X84} />
              </dl>
            );
          })()}

          {summaryKind === 'change-entry' && (() => {
            const ch = state.data.change || {};
            return (
              <dl className="explorer-preview-dl">
                <PreviewField label={WORDS.X163[0]} value={ch.at || WORDS.X83} />
                <PreviewField label={WORDS.X163[2]} value={ch.operation || whoLabel(ch.by, WORDS)} />
                <PreviewField label={WORDS.X163[3]} value={countText(Number(ch.touchedCount || 0))} />
              </dl>
            );
          })()}

          {summaryKind === 'person-node' && (() => {
            const ps = state.data.person || {};
            return (
              <dl className="explorer-preview-dl">
                <PreviewField label={WORDS.X166} value={<code className="mono">{cutPubkey(ps.pubkey || '') || WORDS.X83}</code>} />
              </dl>
            );
          })()}

          {summaryKind === 'placeholder' && (() => {
            const ph = state.data.placeholder || {};
            return (
              <dl className="explorer-preview-dl">
                <PreviewField label={WORDS.X167[0]} value={ph.standsFor || WORDS.X83} />
              </dl>
            );
          })()}

          {BARE_KINDS.includes(summaryKind) && (
            <div className="explorer-preview-fields">
              {nonWordMeta({ kind: summaryKind }, WORDS).sentenceIds.map((id) => <p key={id} className="body-small">{WORDS[id]}</p>)}
            </div>
          )}

          {ATOM_KINDS.includes(summaryKind) && (
            <dl className="explorer-preview-dl">
              {preview.field && <PreviewField label={WORDS.AT11[0]} value={<span className="mono explorer-preview-whole">{preview.field}</span>} />}
              {preview.value !== null && <PreviewField label={WORDS.AT11[1]} value={<span className="explorer-preview-whole">{preview.value}</span>} />}
            </dl>
          )}

          {summaryKind === 'dashed-join' && (
            <ul className="explorer-preview-join-list">
              {(preview.items || []).map((item, idx) => (
                <li key={idx} className="explorer-preview-join-row">
                  <p className="body-small">{item.sentence}</p>
                  {preview.inTapestry && (
                    <p className="caption">{item.inTapestry ? WORDS.X187[0] : WORDS.X187[1]}</p>
                  )}
                  <Link
                    to={relationshipPath(item.type, item.fromKey, item.toKey)}
                    className="explorer-preview-row-link body-small"
                    onClick={closePreview}
                  >
                    {item.linkLabel || item.type}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {summaryKind === 'headers-line' && (
            <div className="explorer-preview-fields">
              <p className="body-small">{preview.sentence}</p>
              <p className="body-small explorer-preview-label">{WORDS.X268}</p>
              <RouteRows rows={preview.rows || []} onFollow={closePreview} />
            </div>
          )}

          {summaryKind === 'headers-self-instance' && (
            <RouteRows rows={preview.rows || []} onFollow={closePreview} />
          )}

          {summaryKind === 'headers-count' && (
            <div className="explorer-preview-fields">
              {preview.names && <p className="body-small">{preview.names}</p>}
              <ul className="explorer-preview-join-list">
                {(preview.concepts || []).map((c) => (
                  <li key={c.key} className="explorer-preview-join-row">
                    <Link {...link({ concept: c.key }, { name: c.name })} className="explorer-preview-row-link body-small" onClick={closePreview}>{c.name}</Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {summaryKind === 'own-properties' && (
            <ul className="explorer-preview-join-list">
              {(preview.items || []).map((item, idx) => (
                <li key={idx} className="explorer-preview-join-row">
                  <p className="body-small">{item.template ? <Parts of={parts(item.template, item.values)} /> : item.sentence}</p>
                  <Link
                    {...link({ node: item.key }, { name: item.name })}
                    className="explorer-preview-row-link body-small"
                    onClick={closePreview}
                  >
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {summaryKind === 'headers-concept' && !showJson && (
        <div className="explorer-panel-body">
          <div className="explorer-preview-fields explorer-headers-preview-lines">
            <p className="body-small explorer-preview-label">{WORDS.X265[0]}</p>
            {(preview.lines || []).length === 0 ? (
              <p className="body-small">{WORDS.X266}</p>
            ) : (
              <ul className="explorer-preview-join-list">
                {preview.lines.map((row) => (
                  <li key={row.label} className="explorer-preview-join-row">
                    <p className="caption explorer-preview-label">{row.label}</p>
                    {row.count ? (
                      <p className="body-small">{row.count}</p>
                    ) : (
                      <p className="body-small explorer-headers-preview-names">
                        {row.concepts.map((c, i) => (
                          <span key={c.key}>
                            {i > 0 && ', '}
                            <Link {...link({ concept: c.key }, { name: c.name })} className="explorer-link" onClick={closePreview}>{c.name}</Link>
                          </span>
                        ))}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {openTarget && (
        <div className="explorer-preview-foot">
          <Link
            {...openTarget}
            className="explorer-open-link body-small"
            aria-label={fill(WORDS.AN4, { name })}
            onClick={closePreview}
          >
            {WORDS.X194[0]}
          </Link>
        </div>
      )}
    </aside>
  );
}
