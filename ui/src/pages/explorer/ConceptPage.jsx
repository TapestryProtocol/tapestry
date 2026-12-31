import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Outlet, useLocation, useOutletContext, useParams } from 'react-router-dom';
import { conceptPath } from '@tapestry/explorerAddress';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { pageOutcome } from '@tapestry/explorerConcept';
import { isGraphFailure } from '@tapestry/explorerFailure';
import FailurePanel from './FailurePanel';
import GraphFailurePanel from './GraphFailurePanel';
import KindLine from './KindLine';
import NoNode from './NoNode';
import NotFound from './NotFound';
import PageColumns from './PageColumns';
import PageLine from './PageLine';
import { Bars, PageReading } from './Reading';
import { Card } from './ds/Card';
import ConceptHead from './ConceptHead';
import Tabs from './Tabs';
import { failureOf, readAnswer, readPageResult } from './readAll';
import { useTrailLinks } from './useTrail';

/**
 * /explorer/concept/{key}: one concept's page (tapestry-explorer-read #3; ADR tapestry-explorer-read/0003 Decisions 5, 6
 * and 7). It stays mounted across its tabs, and starts afresh for each key, so its own read runs once a concept.
 *
 * The page read runs first. While it runs, the content reads "Reading this concept…" (X85), a render after its status
 * region so a screen reader hears it, over a mounted card of three bars, with a bar for the title in the left column
 * (design guide, Page frame), and no other read starts. It answers one of four ways (pageOutcome): a concept with a superset shows
 * the head (K3's kind line, the name, K3's sentence no wider than --container-prose), the tabs and the tab in view,
 * through the outlet; a key that names no node, or that is no tapestryKey at all, shows the not-found card of P14
 * (NoNode, ADR tapestry-explorer-connections/0005 Decision 3); a header
 * with no superset shows its name and X100; a node of another kind shows its name, which the resolve read gives. Each
 * of the last three offers "Go to Concepts" and nothing else. A failed read shows X43 for "this concept" with "Try
 * again", which repeats that read alone. A 401 or a 403 goes to the gate.
 *
 * Once its read answers, the page reports its node to the trail (ADR tapestry-explorer-connections/0001 Decision 4):
 * its name, the resolve read's for a node of another kind, or that the graph holds none for X49.
 *
 * The page read asks identity: true, so a concept's head (ConceptHead) shows "Rename {concept}" and "Delete
 * {concept}…" from its facts (story tapestry-explorer-change #11; ADR tapestry-explorer-change/0011 Decisions 1, 2
 * and 6). Renamed, the page patches its row with the answer's names at once, reads again quietly (the head stays drawn
 * and a failed re-read changes nothing), and raises `version`, which remounts the tab in view so it reads again.
 */

const LIST = '/api/tapestry/graph/list-concepts';
const RESOLVE = '/api/tapestry/graph/resolve';

const named = (name) => (typeof name === 'string' && name !== '' ? name : WORDS.X84);

export default function ConceptPage() {
  const { key } = useParams();
  return <OneConcept key={key} conceptKey={key} />;
}

function OneConcept({ conceptKey }) {
  const { onReadStatus, role } = useOutletContext();
  const { here } = useTrailLinks();
  const location = useLocation();
  // { outcome, key, row }: outcome 'reading', 'refused', 'failed' or one of pageOutcome's.
  const [page, setPage] = useState({ outcome: 'reading', key: conceptKey, row: null });
  const [pageRun, setPageRun] = useState(1);
  // A quiet re-read after a rename: the head stays drawn, and only a concept's answer replaces the row.
  const quiet = useRef(false);
  const [version, setVersion] = useState(0);
  // The name of a node of another kind: { state: 'reading' | 'in' | 'failed', name }.
  const [other, setOther] = useState({ state: 'reading', name: null });
  const [otherRun, setOtherRun] = useState(0);
  // What the page has counted, by tab: the Overview's three counts, then each table's own total as it reads (ADR
  // tapestry-explorer-finish/0010 Decision 3).
  const [counts, setCounts] = useState({});
  const onCounts = useCallback((some) => setCounts((c) => ({ ...c, ...some })), []);

  useEffect(() => {
    let live = true;
    const still = quiet.current;
    quiet.current = false;
    if (!still) setPage({ outcome: 'reading', key: conceptKey, row: null, failure: null });
    (async () => {
      const { status, body, error } = await readAnswer(LIST, { concept: conceptKey, pov: 'everyone', identity: 'true' });
      if (!live) return;
      const outcome = pageOutcome(status, body);
      if (still) {
        if (outcome === 'concept') setPage({ outcome, key: conceptKey, row: body.data.concepts[0], failure: null });
        else if (outcome === 'refused') onReadStatus(status);
        return;
      }
      if (outcome === 'refused') { onReadStatus(status); setPage({ outcome, key: conceptKey, row: null, failure: null }); return; }
      const row = outcome === 'concept' || outcome === 'no-superset' ? body.data.concepts[0] : null;
      const failure = outcome === 'failed' ? failureOf(status, body, error) : null;
      setPage({ outcome, key: conceptKey, row, failure });
      if (outcome === 'other-kind') setOtherRun((n) => n + 1);
    })();
    return () => { live = false; };
  }, [conceptKey, pageRun, onReadStatus]);

  useEffect(() => {
    if (!otherRun) return undefined;
    let live = true;
    setOther({ state: 'reading', name: null, failure: null });
    (async () => {
      const res = await readPageResult(RESOLVE, { ref: conceptKey, pov: 'everyone', limit: '1' }, null);
      if (!live) return;
      if (res.refused) { onReadStatus(res.refused); return; }
      if (!res.data || !Array.isArray(res.data.candidates)) {
        setOther({ state: 'failed', name: null, failure: res.failure || failureOf(200, res.data, 'No candidate') });
        return;
      }
      const found = res.data.candidates[0];
      setOther({ state: 'in', name: found ? found.name : null, failure: null });
    })();
    return () => { live = false; };
  }, [conceptKey, otherRun, onReadStatus]);

  const readAgain = useCallback(() => {
    setPage({ outcome: 'reading', key: conceptKey, row: null });
    setPageRun((n) => n + 1);
  }, [conceptKey]);
  // Renamed: the answer's names at once, then a quiet re-read and the tab in view afresh.
  const renamed = useCallback((data) => {
    const names = data && data.concept && data.concept.names ? data.concept.names : null;
    if (names) setPage((p) => (p.row ? { ...p, row: { ...p.row, name: names.singular || p.row.name, names: { ...(p.row.names || {}), ...names } } } : p));
    quiet.current = true;
    setPageRun((n) => n + 1);
    setVersion((n) => n + 1);
  }, []);
  const resolveAgain = useCallback(() => {
    setOther({ state: 'reading', name: null });
    setOtherRun((n) => n + 1);
  }, []);

  const activePage = page.key === conceptKey ? page : { outcome: 'reading', key: conceptKey, row: null };
  const row = activePage.row;
  const title = named(row && row.name);
  useEffect(() => {
    if (activePage.outcome === 'not-found') here({ key: conceptKey, gone: true });
    else if (activePage.outcome === 'concept' || activePage.outcome === 'no-superset') here({ key: conceptKey, name: row && row.name });
    else if (activePage.outcome === 'other-kind' && other.state === 'in') here({ key: conceptKey, name: other.name });
  }, [here, conceptKey, activePage.outcome, row, other.state, other.name]);
  // role passes on to the tabs: the Elements tab shows its change control by it (ADR tapestry-explorer-change/0004).
  const context = useMemo(() => ({
    onReadStatus,
    role,
    onCounts,
    concept: row ? { key: conceptKey, name: typeof row.name === 'string' && row.name !== '' ? row.name : null, names: row.names, description: row.description, retired: typeof row.retired === 'string' ? row.retired : null, hasSuperset: activePage.outcome === 'concept', atomsOnly: row.atomsOnly === true } : null,
  }), [onReadStatus, role, onCounts, conceptKey, row, activePage.outcome]);

  const reading = activePage.outcome === 'reading' || (activePage.outcome === 'other-kind' && other.state === 'reading');
  let body = null;
  if (reading) {
    return (
      <PageColumns head={<span className="explorer-bar explorer-bar-long" aria-hidden="true" />} phone>
        <PageReading words={fill(WORDS.X85[3], { name: FILLS.thisConcept })} />
        <Card className="explorer-mounted-card"><Bars /></Card>
      </PageColumns>
    );
  } else if (activePage.outcome === 'failed') {
    body = isGraphFailure(activePage.failure)
      ? <GraphFailurePanel failure={activePage.failure} onTryAgain={readAgain} />
      : <FailurePanel pageTitle title={fill(WORDS.X43, { name: FILLS.thisConcept })} onTryAgain={readAgain} />;
  } else if (activePage.outcome === 'not-found') {
    body = <NoNode tapestryKey={conceptKey} />;
  } else if (activePage.outcome === 'no-superset') {
    const overviewPath = conceptPath(conceptKey);
    const relPath = conceptPath(conceptKey, 'relationships');
    if (location.pathname !== overviewPath && location.pathname !== relPath) {
      return <Navigate to={`${overviewPath}${location.search}`} replace />;
    }
    const head = (
      <div className="explorer-head">
        <div className="explorer-title-row">
          <h1 className="h2">{title}</h1>
          <KindLine kind={WORDS.K4} />
        </div>
        <p className="body-small explorer-sentence">{WORDS.X100}</p>
        <p className="body-small explorer-sentence">{WORDS.X101}</p>
      </div>
    );
    return (
      <PageColumns head={head} controls={<Tabs conceptKey={conceptKey} title={title} noSuperset />} title={title} phone>
        <Outlet context={context} />
      </PageColumns>
    );
  } else if (activePage.outcome === 'other-kind' && other.state === 'failed') {
    body = isGraphFailure(other.failure)
      ? <GraphFailurePanel failure={other.failure} onTryAgain={resolveAgain} />
      : <FailurePanel pageTitle title={fill(WORDS.X43, { name: FILLS.thisConcept })} onTryAgain={resolveAgain} />;
  } else if (activePage.outcome === 'other-kind' && other.state === 'in') {
    body = <NotFound title={named(other.name)} />;
  } else if (activePage.outcome === 'concept') {
    return (
      <ConceptHead
        row={row}
        conceptKey={conceptKey}
        role={role}
        onReadStatus={onReadStatus}
        onRenamed={renamed}
        tabs={<Tabs conceptKey={conceptKey} title={title} counts={counts} />}
      >
        <Outlet key={version} context={context} />
      </ConceptHead>
    );
  }

  // A page with nothing of the concept to show has no left column, so the line that says where it is stands here.
  return body ? <div className="explorer-phone-page" data-explorer-phone=""><PageLine />{body}</div> : null;
}
