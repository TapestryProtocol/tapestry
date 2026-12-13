import { useCallback, useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { WORDS, FILLS, fill, parts } from '@tapestry/explorerWords';
import { kindLine, orderChecks, seenFrom, sentenceOf, titleFail, wordOutcome } from '@tapestry/explorerWord';
import { NODE_PATH, nodeAddressOf, nodePath } from '@tapestry/explorerAddress';
import FailurePanel from './FailurePanel';
import KindLine from './KindLine';
import Mark from './Mark';
import NoNode from './NoNode';
import NotFound from './NotFound';
import { Bars } from './Reading';
import { Card } from './ds/Card';
import ValidationNodes, { Sentence } from './ValidationNodes';
import WordConcepts from './WordConcepts';
import WordFields from './WordFields';
import { IN, readAnswer, useReadOne } from './readAll';
import { useTrailLinks } from './useTrail';

/**
 * /explorer/node/{key}: one word's page (tapestry-explorer-read #5; ADR tapestry-explorer-read/0005 Decisions 6 and 7).
 * It starts afresh for each key, so its own read runs once a word; ?from={concept key} names the concept the word is
 * seen from. Before it mounts, the guard reads the node's address as it arrived (nodeAddressOf; ADR
 * tapestry-explorer-connections/0002 Decision 2): a key in another form moves to its short address, and no key or two
 * keys show the not-found card with no read.
 *
 * The page read, graph list-validation-nodes, runs first. While it runs, the main area reads "Reading this word…"
 * (X85), a render after its status region, over a bar for the title and a mounted card of bars, as the concept page.
 * It answers one of four ways (wordOutcome):
 *   - a word: the head (K5 or K6, the name, T2), the fail under the title, the tier line, the card "Fields" and X128
 *     (WordFields, story 6), the card "Validation nodes" and the card "Which concepts it belongs to". A from that names
 *     no concept of the word shows it seen from the first concept of B11's order and rewrites the address with
 *     replace; with no from, the address stands.
 *   - a node no concept reaches: its name as the title and "Go to Concepts", nothing else;
 *   - a key that names no node, or that is no tapestryKey at all: the not-found card of P14 (NoNode, ADR
 *     tapestry-explorer-connections/0002 Decision 3);
 *   - a failure: X43 for "this word" with "Try again", which repeats the page read alone.
 * A 401 or a 403 goes to the gate. The rewrite of from changes from alone, and keeps the rest of the address, its route
 * included (ADR tapestry-explorer-connections/0001 Decision 6). Once its read answers, the page reports its node to the
 * trail: its name and where it sits, `place`, which rule (f) builds the trail from, or that the graph holds none for X49
 * (Decision 4).
 *
 * Once a word has a row, the check read, graph check-node, starts beside the card's read; with no row it is not
 * sent. Its answer gives each row its mark and, under the title, the first reason of the seen-from concept's fail and
 * that reason's line (titleFail). Nothing stands there while the marks read, when they fail, or when that concept passes
 * or could not be checked.
 */

const PAGE = '/api/tapestry/graph/list-validation-nodes';
const CHECK = '/api/tapestry/graph/check-node';

const named = (name) => (typeof name === 'string' && name !== '' ? name : WORDS.X84);

function Head({ data, fail }) {
  const line = kindLine(data.concepts.map((c) => ({ ...c, name: named(c.name) })));
  return (
    <>
      <div className="explorer-head">
        <KindLine kind={parts(WORDS[line.id], line.fills)} />
        <h1 className="h2">{named(data.node && data.node.name)}</h1>
        <p className="body-small explorer-sentence">{WORDS.T2}</p>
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

function Cards({ nodeKey, data, seen, check, onReadStatus }) {
  return (
    <div className="explorer-word-cards">
      <ValidationNodes nodes={data.validationNodes} concepts={data.concepts} seen={seen} check={check} />
      <WordConcepts nodeKey={nodeKey} order={data.concepts} onReadStatus={onReadStatus} />
    </div>
  );
}

// A word with a row: the check read runs beside the card's.
function CheckedWord({ nodeKey, data, seen, onReadStatus }) {
  const check = useReadOne(CHECK, { node: nodeKey, pov: 'everyone' }, (answer) => (Array.isArray(answer.checks) ? answer : null), onReadStatus);
  const answer = check.state === IN ? check.value : null;
  const rows = answer ? orderChecks(data.validationNodes, answer.checks).map((c, i) => ({ node: data.validationNodes[i], check: c })) : [];
  const fail = answer ? titleFail(rows, seen, answer, WORDS) : null;
  return (
    <>
      <Head data={data} fail={fail} />
      <WordFields nodeKey={nodeKey} data={data} seen={seen} check={check} onReadStatus={onReadStatus} />
      <Cards nodeKey={nodeKey} data={data} seen={seen} check={check} onReadStatus={onReadStatus} />
    </>
  );
}

// A word with no row: nothing checks it, and the check read is not sent.
function UncheckedWord({ nodeKey, data, seen, onReadStatus }) {
  return (
    <>
      <Head data={data} fail={null} />
      <WordFields nodeKey={nodeKey} data={data} seen={seen} check={null} onReadStatus={onReadStatus} />
      <Cards nodeKey={nodeKey} data={data} seen={seen} check={null} onReadStatus={onReadStatus} />
    </>
  );
}

// The guard (ADR tapestry-explorer-connections/0002 Decision 2, as its Amendment 1 changes it) reads the address as it
// arrived, from the pathname rather than the router's param. One tapestryKey in another form moves to its short address
// with replace, so Back skips what arrived; no key or two keys draw the not-found card with what the address held, and
// send no read; one segment opens the page as before.
export default function WordPage() {
  const { pathname } = useLocation();
  const at = nodeAddressOf(pathname);
  if (at && at.form === 'found') return <Navigate to={nodePath(at.key)} replace />;
  if (at && at.form === 'none') return <NoNode tapestryKey={at.held} />;
  const key = at && at.form === 'open' ? at.key : null;
  return <OneWord key={key} nodeKey={key} />;
}

function OneWord({ nodeKey }) {
  const { onReadStatus } = useOutletContext();
  const { here } = useTrailLinks();
  const [search] = useSearchParams();
  const from = search.get('from');
  const navigate = useNavigate();
  const location = useLocation();
  // { outcome, data }: outcome 'reading', or one of wordOutcome's.
  const [page, setPage] = useState({ outcome: 'reading', data: null });
  const [run, setRun] = useState(1);
  // The status region stands from the first render and takes X85 a render later, as the concept page's does.
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      const { status, body } = await readAnswer(PAGE, { node: nodeKey, pov: 'everyone' });
      if (!live) return;
      let outcome = wordOutcome(status, body);
      if (outcome === 'refused') { onReadStatus(status); setPage({ outcome, data: null }); return; }
      if (outcome === 'word' && !Array.isArray(body.data.validationNodes)) outcome = 'failed';
      setPage({ outcome, data: outcome === 'word' || outcome === 'not-word' ? body.data : null });
    })();
    return () => { live = false; };
  }, [nodeKey, run, onReadStatus]);

  useEffect(() => {
    if (page.outcome === 'not-found') here({ key: nodeKey, gone: true });
    else if (page.outcome === 'word' || page.outcome === 'not-word') {
      const data = page.data;
      here({ key: nodeKey, name: data.node && data.node.name, place: data.place === undefined ? null : data.place });
    }
  }, [here, nodeKey, page]);

  const seen = page.outcome === 'word' ? seenFrom(page.data.concepts, from) : null;
  const query = location.search;
  const state = location.state;
  useEffect(() => {
    if (!seen || typeof from !== 'string' || from === '' || from === seen) return;
    const next = new URLSearchParams(query);
    next.set('from', seen);
    navigate(`${NODE_PATH}/${nodeKey}?${next}`, { replace: true, state });
  }, [seen, from, nodeKey, navigate, query, state]);

  const readAgain = useCallback(() => {
    setPage({ outcome: 'reading', data: null });
    setRun((n) => n + 1);
  }, []);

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
    body = <NoNode tapestryKey={nodeKey} />;
  } else if (page.outcome === 'not-word') {
    body = <NotFound title={named(page.data.node && page.data.node.name)} />;
  } else if (page.outcome === 'word') {
    const Word = page.data.validationNodes.length ? CheckedWord : UncheckedWord;
    body = <Word nodeKey={nodeKey} data={page.data} seen={seen} onReadStatus={onReadStatus} />;
  }

  return (
    <>
      <p role="status" className="explorer-status body-small">{reading && captionOn ? fill(WORDS.X85[3], { name: FILLS.thisWord }) : null}</p>
      {body}
    </>
  );
}
