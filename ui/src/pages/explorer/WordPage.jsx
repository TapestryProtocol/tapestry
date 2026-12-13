import { useCallback, useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { nodePath } from '@tapestry/explorerAddress';
import { WORDS, FILLS, fill, parts } from '@tapestry/explorerWords';
import { kindLine, orderChecks, seenFrom, sentenceOf, titleFail, wordOutcome } from '@tapestry/explorerWord';
import { isNonWordKind } from '@tapestry/explorerNonWord';
import FailurePanel from './FailurePanel';
import KindLine from './KindLine';
import Mark from './Mark';
import NotFound from './NotFound';
import { NonWordHead } from './NonWordPage';
import { Bars } from './Reading';
import { Card } from './ds/Card';
import { Sentence } from './ValidationNodes';
import WordTabs from './WordTabs';
import { IN, readAnswer, useReadOne } from './readAll';
import { useTrailLinks } from './useTrail';

/**
 * /explorer/node/{key}: one word's or non-word node's page shell (tapestry-explorer-read #5, #6;
 * tapestry-explorer-connections #5; tapestry-explorer-nodes #2, ADR tapestry-explorer-nodes/0002).
 */

const PAGE = '/api/tapestry/graph/list-validation-nodes';
const CHECK = '/api/tapestry/graph/check-node';
const NON_WORD = '/api/tapestry/graph/describe-non-word';
const KEY_RE = /^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$/;

const named = (name) => (typeof name === 'string' && name !== '' ? name : WORDS.X84);

function Head({ data, fail }) {
  const line = kindLine(data.concepts.map((c) => ({ ...c, name: named(c.name) })), { relationshipRecord: data.relationshipRecord === true });
  return (
    <>
      <div className="explorer-head">
        <KindLine kind={line.id === 'K19' ? WORDS.K19.kind : parts(WORDS[line.id], line.fills)} />
        <h1 className="h2">{named(data.node && data.node.name)}</h1>
        <p className="body-small explorer-sentence">{line.id === 'K19' ? WORDS.K19.sentence : WORDS.T2}</p>
      </div>
      {fail && (
        <div className="explorer-title-fail">
          <p className="explorer-title-fail-reason">
            <Mark mark="fails" />
            <span className="body-small"><Sentence of={sentenceOf(fail.reason, WORDS)} /></span>
          </p>
          {fail.line && <p className="body-small">{WORDS[fail.line]}</p>}
        </div>
      )}
    </>
  );
}

// A word with a row: the check read runs for both the head's title-fail block and Overview's marks.
function CheckedWord({ nodeKey, data, seen, keptFrom, onReadStatus }) {
  const check = useReadOne(CHECK, { node: nodeKey, pov: 'everyone' }, (answer) => (Array.isArray(answer.checks) ? answer : null), onReadStatus);
  const answer = check.state === IN ? check.value : null;
  const rows = answer ? orderChecks(data.validationNodes, answer.checks).map((c, i) => ({ node: data.validationNodes[i], check: c })) : [];
  const fail = answer ? titleFail(rows, seen, answer, WORDS) : null;
  const title = named(data.node && data.node.name);
  return (
    <>
      <Head data={data} fail={fail} />
      <WordTabs nodeKey={nodeKey} title={title} from={keptFrom} />
      <Outlet context={{ nodeKey, data, seen, check, onReadStatus }} />
    </>
  );
}

// A word with no row: nothing checks it, and the check read is not sent.
function UncheckedWord({ nodeKey, data, seen, keptFrom, onReadStatus }) {
  const title = named(data.node && data.node.name);
  return (
    <>
      <Head data={data} fail={null} />
      <WordTabs nodeKey={nodeKey} title={title} from={keptFrom} />
      <Outlet context={{ nodeKey, data, seen, check: null, onReadStatus }} />
    </>
  );
}

function NonWordShell({ nodeKey, data, onReadStatus }) {
  const location = useLocation();
  const relPath = nodePath(nodeKey, null, 'relationships');
  if (data.kind === 'change-entry' && location.pathname === relPath) {
    return <Navigate to={`${nodePath(nodeKey)}${location.search}`} replace />;
  }
  const title = typeof data.workedOutName === 'string' && data.workedOutName !== '' ? data.workedOutName : WORDS.X84;
  return (
    <>
      <NonWordHead data={data} />
      {data.kind === 'change-entry'
        ? <span className="explorer-tab explorer-tab-plain explorer-advanced-solo body-small">{WORDS.X126[2]}</span>
        : <WordTabs nodeKey={nodeKey} title={title} from={null} />}
      <Outlet context={{ nodeKey, nonWord: data, onReadStatus }} />
    </>
  );
}

export default function WordPage() {
  const { key } = useParams();
  return <OneWord key={key} nodeKey={key} />;
}

function OneWord({ nodeKey }) {
  const { onReadStatus } = useOutletContext();
  const { here } = useTrailLinks();
  const [search] = useSearchParams();
  const from = search.get('from');
  const navigate = useNavigate();
  const location = useLocation();
  const [page, setPage] = useState({ outcome: 'reading', data: null });
  const [run, setRun] = useState(1);
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      const { status, body } = await readAnswer(PAGE, { node: nodeKey, pov: 'everyone' });
      if (!live) return;
      let outcome = wordOutcome(status, body);
      if (outcome === 'refused') { onReadStatus(status); setPage({ outcome, data: null }); return; }
      if (outcome === 'not-word' || (outcome === 'not-found' && KEY_RE.test(nodeKey))) {
        const nw = await readAnswer(NON_WORD, { node: nodeKey, pov: 'everyone' });
        if (!live) return;
        if (nw.status === 401 || nw.status === 403) { onReadStatus(nw.status); setPage({ outcome: 'refused', data: null }); return; }
        if (nw.status === 404 && nw.body && nw.body.code === 'unknown-node') { setPage({ outcome: 'not-found', data: null }); return; }
        if (nw.status !== 200 || !nw.body || nw.body.success !== true || !nw.body.data || typeof nw.body.data.kind !== 'string') {
          setPage({ outcome: 'failed', data: null });
          return;
        }
        if (isNonWordKind(nw.body.data.kind)) {
          setPage({ outcome: 'non-word', data: nw.body.data });
          return;
        }
        setPage({ outcome: 'not-word', data: nw.body.data });
        return;
      }
      if (outcome === 'word' && !Array.isArray(body.data.validationNodes)) outcome = 'failed';
      setPage({ outcome, data: outcome === 'word' ? body.data : null });
    })();
    return () => { live = false; };
  }, [nodeKey, run, onReadStatus]);

  useEffect(() => {
    if (page.outcome === 'not-found') here({ key: nodeKey, gone: true });
    else if (page.outcome === 'non-word') {
      const data = page.data;
      here({ key: nodeKey, name: data.workedOutName || (data.node && data.node.name) || null, place: null });
    } else if (page.outcome === 'word' || page.outcome === 'not-word') {
      const data = page.data;
      here({ key: nodeKey, name: data.node && data.node.name, place: data.place === undefined ? null : data.place });
    }
  }, [here, nodeKey, page]);

  const seen = page.outcome === 'word' ? seenFrom(page.data.concepts, from) : null;
  const pathname = location.pathname;
  const query = location.search;
  const state = location.state;
  useEffect(() => {
    if (!seen || typeof from !== 'string' || from === '' || from === seen) return;
    const next = new URLSearchParams(query);
    next.set('from', seen);
    navigate(`${pathname}?${next}`, { replace: true, state });
  }, [seen, from, pathname, navigate, query, state]);

  const readAgain = useCallback(() => {
    setPage({ outcome: 'reading', data: null });
    setRun((n) => n + 1);
  }, []);

  const keptFrom = typeof from === 'string' && from !== '' ? seen : null;
  const reading = page.outcome === 'reading';
  let body = null;
  if (reading) {
    body = (
      <>
        <span className="explorer-bar explorer-bar-long" aria-hidden="true" />
        <Card className="explorer-mounted-card"><Bars /></Card>
      </>
    );
  } else if (page.outcome === 'failed') {
    body = <FailurePanel pageTitle title={fill(WORDS.X43, { name: FILLS.thisWord })} onTryAgain={readAgain} />;
  } else if (page.outcome === 'not-found') {
    body = <NotFound title={WORDS.X49} lines={[fill(WORDS.X50, { tapestryKey: nodeKey })]} />;
  } else if (page.outcome === 'not-word') {
    body = <NotFound title={named(page.data.node && page.data.node.name)} />;
  } else if (page.outcome === 'non-word') {
    body = <NonWordShell nodeKey={nodeKey} data={page.data} onReadStatus={onReadStatus} />;
  } else if (page.outcome === 'word') {
    const Word = page.data.validationNodes.length ? CheckedWord : UncheckedWord;
    body = <Word nodeKey={nodeKey} data={page.data} seen={seen} keptFrom={keptFrom} onReadStatus={onReadStatus} />;
  }

  return (
    <>
      <p role="status" className="explorer-status body-small">{reading && captionOn ? fill(WORDS.X85[3], { name: FILLS.thisWord }) : null}</p>
      {body}
    </>
  );
}
