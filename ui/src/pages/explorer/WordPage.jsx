import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { advancedOf, nodeAddressOf, nodePath, readRoute } from '@tapestry/explorerAddress';
import { WORDS, FILLS, fill, parts } from '@tapestry/explorerWords';
import { kindLine, orderChecks, seenFrom, sentenceOf, titleFail, wordOutcome } from '@tapestry/explorerWord';
import { routeSeenFrom } from '@tapestry/explorerTrail';
import { isNonWordKind } from '@tapestry/explorerNonWord';
import { isOutsideTapestry } from '@tapestry/explorerTapestry';
import { partHead } from '@tapestry/explorerPart';
import { isGraphFailure } from '@tapestry/explorerFailure';
import { LOCK_CODES } from '@tapestry/explorerSafety';
import { AdvancedShell } from './AdvancedPage';
import FailurePanel from './FailurePanel';
import GraphFailurePanel from './GraphFailurePanel';
import { useGraph } from './GraphContext';
import KindLine from './KindLine';
import Mark from './Mark';
import NoNode from './NoNode';
import NotFound from './NotFound';
import { NonWordHead, nonWordHeadOf } from './NonWordPage';
import Parts from './Parts';
import PageColumns from './PageColumns';
import PageLine from './PageLine';
import { Bars, PageReading } from './Reading';
import SeenFromSwitch from './SeenFromSwitch';
import { Card } from './ds/Card';
import ConfirmDelete, { DeleteControl } from './ConfirmDelete';
import RestoreCard, { RestoreControl } from './RestoreFirmware';
import { useSafetyFollow } from './FirmwareSafetyContext';
import { Sentence } from './ValidationNodes';
import WordTabs from './WordTabs';
import { IN, failureOf, readAnswer, useReadOne } from './readAll';
import { useTrailLinks } from './useTrail';
import useDeleteWord from './useDeleteWord';
import useFirmwareEdits from './useFirmwareEdits';
import useRestoreFirmware from './useRestoreFirmware';

/**
 * /explorer/node/{key}: one word's or non-word node's page shell (tapestry-explorer-read #5, #6;
 * tapestry-explorer-connections #5; tapestry-explorer-nodes #2, ADR tapestry-explorer-nodes/0002).
 *
 * Before it mounts, the guard reads the node's address as it arrived (nodeAddressOf; ADR
 * tapestry-explorer-connections/0005 Decision 2 and Amendment 3): a key in another form moves to its short address,
 * and no key or two keys show the not-found card with no read. A key that names no node, or that is no tapestryKey at
 * all, draws the not-found card of P14 (NoNode, ADR tapestry-explorer-connections/0005 Decision 3).
 *
 * With ?advanced in its address (advancedOf; ADR tapestry-explorer-nodes/0004 Decision 3) the page is the node's
 * Advanced: once the head reads, AdvancedShell stands in place of the word's or non-word node's shell, with the same
 * kind line and title, and no check read, no tab of the node page and no switch.
 *
 * Deleting the word (tapestry-explorer-change #7; ADR tapestry-explorer-change/0007 Decisions 1 and 2): a word's head
 * (CheckedWord, UncheckedWord) holds "Delete {name}…" at the right end of its title row when useDeleteWord shows it,
 * and its confirm card under the head, over the tabs. A non-word node and Advanced hold neither.
 *
 * Editing the word's fields (tapestry-explorer-change #20; ADR tapestry-explorer-change/0020 Decision 7): OneWord holds
 * `version` and `refreshWord()`, which the outlet hands on. Raising `version` reads the page again quietly, keeping what
 * it shows until the answer comes, and the check read, the Fields card's reads and describe-section read again with it.
 *
 * A change of firmware safety (story firmware-safety-switch #3; ADR firmware-safety-switch/0003 § 4) reads a word's page
 * again the same way, so every switch-following read under it follows, and drops the refusals a firmware lock gave from
 * the card's memory, `placing`; an author's claim stays for the visit.
 *
 * Restoring firmware's version (story firmware-safety-switch #4; ADR firmware-safety-switch/0004 §§ 3a, 4a and 5c, and
 * Amendment 1): for the owner on a word of its own, the head reads lifecycle firmware-edits after each read of the page
 * (useFirmwareEdits), and "Restore firmware's version…" stands in the title row before "Delete {name}…" when
 * useRestoreFirmware shows it, its confirm card under the head where the delete's stands. Opening one card closes the
 * other. The outlet hands the edits answer on as `firmwareEdits`, with `refreshEdits`, so the card "Concepts {name} is
 * an element of" offers a moved membership's way back and reads the edits again after a move.
 */

const PAGE = '/api/tapestry/graph/list-validation-nodes';
const CHECK = '/api/tapestry/graph/check-node';
const NON_WORD = '/api/tapestry/graph/describe-non-word';
const KEY_RE = /^(?:[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}|(?:[a-z][a-z0-9-]{0,62}#)?[1-9][0-9]{0,15}(?![0-9A-Za-z-]))$/;

const named = (name) => (typeof name === 'string' && name !== '' ? name : WORDS.X84);

// A word's kind line and block sentence, as its page and its Advanced both draw them (ADR tapestry-explorer-nodes/0004
// Decision 3): a relationship's record (K19), a concept part (partHead), or a word of its concepts (kindLine).
function wordHeadOf(data) {
  const line = kindLine(data.concepts.map((c) => ({ ...c, name: named(c.name) })), { relationshipRecord: data.relationshipRecord === true });
  const pHead = line && line.id === 'K19' ? null : partHead(data.place, data.tapestry === true, WORDS);
  const kind = line && line.id === 'K19'
    ? WORDS.K19.kind
    : (pHead
      ? (pHead.isCompound ? parts(WORDS[pHead.kindId].kind, pHead.fills) : parts(WORDS[pHead.kindId], pHead.fills))
      : parts(WORDS[line.id], line.fills));
  const sentence = line && line.id === 'K19'
    ? WORDS.K19.sentence
    : (pHead ? (pHead.isCompound ? WORDS[pHead.sentenceId].sentence : WORDS[pHead.sentenceId]) : WORDS.T2);
  return { kind, sentence };
}

// A word's page: its head and `tabs` in the left column, and at the top of the content the card of a delete or a restore
// (ADR tapestry-explorer-finish/0010 Decision 2).
function Head({ data, fail, seen, onChooseSeen, del = null, restore = null, tabs, children }) {
  const concepts = Array.isArray(data.concepts) ? data.concepts : [];
  const { kind: kindValue, sentence: sentenceValue } = wordHeadOf(data);
  const name = named(data.node && data.node.name);
  const head = (
    <>
      <div className="explorer-head">
        <div className="explorer-title-row">
          <h1 className="h2" ref={del ? del.pageTitleRef : undefined} tabIndex={(del && del.titleTakesFocus) || (restore && restore.titleTakesFocus) ? -1 : undefined}>{named(data.node && data.node.name)}</h1>
          <KindLine kind={kindValue} />
          {concepts.length > 1 && <SeenFromSwitch concepts={concepts} seen={seen} onChoose={onChooseSeen} />}
          {(restore && restore.shown) || (del && del.shown) ? (
            // The restore and "Delete {name}…" stand together, as a concept's title controls do, so under 1024 px they
            // share one row under the title and wrap (FirmwareSafety.dc.html's .fs-ctls; review round 1, finding 18).
            // The group stands whenever either does, so neither control changes parent when the other comes or goes.
            <div className="explorer-title-controls">
              {restore && restore.shown ? <RestoreControl open={restore.open} onPress={restore.press} controlRef={restore.controlRef} /> : null}
              {del && del.shown ? <DeleteControl name={name} open={del.open} onPress={del.press} controlRef={del.controlRef} /> : null}
            </div>
          ) : null}
        </div>
        <p className="body-small explorer-sentence">{sentenceValue}</p>
        {concepts.length === 1 && (
          <p className="body-small explorer-seen-line">
            <Parts of={parts(WORDS.X125, { concept: named(concepts[0].name) })} />
          </p>
        )}
      </div>
      {fail && (
        <div className="explorer-title-fail">
          <p className="explorer-title-fail-reason">
            <Mark mark="fails" />
            <span className="body-small"><Sentence of={sentenceOf(fail.reason, WORDS)} /></span>
          </p>
          {fail.line && <p className="body-small"><Sentence of={sentenceOf({ id: fail.line, fills: {} }, WORDS)} /></p>}
        </div>
      )}
    </>
  );
  return (
    <PageColumns head={head} controls={tabs} title={name} phone>
      {del && del.open ? (
        <ConfirmDelete
          name={name}
          phase={del.phase}
          outcome={del.outcome}
          dryRun={del.dryRun}
          heldConcept={del.heldConcept}
          titleRef={del.titleRef}
          placeRef={del.placeRef}
          onDelete={del.confirm}
          onKeep={del.keep}
          onTryAgain={del.retry}
        />
      ) : null}
      {restore && restore.open ? (
        <RestoreCard
          name={name}
          card={restore.card}
          phase={restore.phase}
          failure={restore.failure}
          titleRef={restore.titleRef}
          placeRef={restore.placeRef}
          onRestore={restore.confirm}
          onKeep={restore.keep}
          onTryAgain={restore.retry}
        />
      ) : null}
      {children}
    </PageColumns>
  );
}

// A word's head changes (story firmware-safety-switch #4): the delete (useDeleteWord), the edits read and the restore. The
// restore card closes the delete card as it opens, and the delete control (in the title row, or the last concept's in
// the card "Concepts {name} is an element of") closes the restore card, so the two never stand together. While the
// delete is out its card cannot close, so closeDelete answers false and the restore's press does nothing (review round
// 1, finding 2).
function useWordHead({ nodeKey, data, role, name, onReadStatus, refreshWord }) {
  const del = useDeleteWord({ nodeKey, data, role, name, onReadStatus });
  const edits = useFirmwareEdits({ nodeKey, data, role });
  const restore = useRestoreFirmware({
    nodeKey, data, role, name, edits: edits.answer, onReadStatus, refreshWord, pageTitleRef: del.pageTitleRef,
    closeDelete: () => {
      if (!del.open) return true;
      if (del.phase === 'sending') return false;
      del.keep();
      return true;
    },
  });
  const pressDelete = (from) => { restore.close(); del.press(from); };
  return { del: { ...del, press: pressDelete }, restore, edits };
}

// A word with a row: the check read runs for both the head's title-fail block and Overview's marks.
function CheckedWord({ nodeKey, data, seen, keptFrom, onChooseSeen, onReadStatus, role, placing, refresh, version, refreshWord }) {
  const check = useReadOne(CHECK, { node: nodeKey, pov: 'everyone' }, (answer) => (Array.isArray(answer.checks) ? answer : null), onReadStatus, { again: version });
  const answer = check.state === IN ? check.value : null;
  const rows = answer ? orderChecks(data.validationNodes, answer.checks).map((c, i) => ({ node: data.validationNodes[i], check: c })) : [];
  const fail = answer ? titleFail(rows, seen, answer, WORDS) : null;
  const title = named(data.node && data.node.name);
  const { del, restore, edits } = useWordHead({ nodeKey, data, role, name: title, onReadStatus, refreshWord });
  return (
    <Head data={data} fail={fail} seen={seen} onChooseSeen={onChooseSeen} del={del} restore={restore} tabs={<WordTabs nodeKey={nodeKey} title={title} from={keptFrom} />}>
      <Outlet context={{ nodeKey, data, seen, check, onReadStatus, role, placing, refresh, deleteWord: { shown: del.shown, press: del.press }, version, refreshWord, firmwareEdits: edits.answer, refreshEdits: edits.refresh }} />
    </Head>
  );
}

// A word with no row: nothing checks it, and the check read is not sent.
function UncheckedWord({ nodeKey, data, seen, keptFrom, onChooseSeen, onReadStatus, role, placing, refresh, version, refreshWord }) {
  const title = named(data.node && data.node.name);
  const { del, restore, edits } = useWordHead({ nodeKey, data, role, name: title, onReadStatus, refreshWord });
  return (
    <Head data={data} fail={null} seen={seen} onChooseSeen={onChooseSeen} del={del} restore={restore} tabs={<WordTabs nodeKey={nodeKey} title={title} from={keptFrom} />}>
      <Outlet context={{ nodeKey, data, seen, check: null, onReadStatus, role, placing, refresh, deleteWord: { shown: del.shown, press: del.press }, version, refreshWord, firmwareEdits: edits.answer, refreshEdits: edits.refresh }} />
    </Head>
  );
}

function NonWordShell({ nodeKey, data, onReadStatus }) {
  const location = useLocation();
  const { advanced } = useTrailLinks();
  const relPath = nodePath(nodeKey, null, 'relationships');
  if (data.kind === 'change-entry' && location.pathname === relPath) {
    return <Navigate to={`${nodePath(nodeKey)}${location.search}`} replace />;
  }
  // A node that is no word has no Atoms to draw (ADR node-reduction-verdict/0003 Decision 5).
  if (location.pathname === nodePath(nodeKey, null, 'graphical')) {
    return <Navigate to={`${nodePath(nodeKey)}${location.search}`} replace />;
  }
  const title = (data.node && typeof data.node.name === 'string' && data.node.name !== '' ? data.node.name : null)
    || (typeof data.workedOutName === 'string' && data.workedOutName !== '' ? data.workedOutName : WORDS.X84);
  const controls = data.kind === 'change-entry'
    ? <Link to={advanced(nodeKey, null)} className="explorer-tab explorer-advanced-solo body-small"><span className="explorer-tab-words">{WORDS.X126[2]}</span></Link>
    : <WordTabs nodeKey={nodeKey} title={title} from={null} word={false} />;
  return (
    <PageColumns head={<NonWordHead data={data} column />} controls={controls} title={title} phone>
      <Outlet context={{ nodeKey, nonWord: data, onReadStatus }} />
    </PageColumns>
  );
}

// The guard (ADR tapestry-explorer-connections/0005 Decision 2, as its Amendments 1 and 3 change it) reads the address
// as it arrived, from the pathname rather than the router's param. One tapestryKey in another form moves to its short
// address with replace, so Back skips what arrived; no key or two keys draw the not-found card with what the address
// held, and send no read. More path after a key written so moves to the word's address, or to its tab when the path
// is that tab in other letters, keeping the query, before the page reads (Amendment 3, item 2, as review round 4
// rewrote it). What the routes take as they are opens the page.
export default function WordPage() {
  const { pathname, search } = useLocation();
  const at = nodeAddressOf(pathname);
  if (at && at.form === 'found') return <Navigate to={nodePath(at.key)} replace />;
  if (at && at.form === 'more') return <Navigate to={`${nodePath(at.key, null, at.tab)}${search}`} replace />;
  if (at && at.form === 'none') return <div className="explorer-phone-page" data-explorer-phone=""><PageLine /><NoNode tapestryKey={at.held} /></div>;
  const key = at && at.form === 'open' ? at.key : null;
  return <OneWord key={key} nodeKey={key} />;
}

/**
 * What the card "Concepts {name} is an element of" keeps for the word's visit (story tapestry-explorer-change #19; ADR
 * tapestry-explorer-change/0019 Decisions 1 and 5): the concepts whose take-out was refused for a firmware or an
 * author's membership, whose lines show no "Remove {name} from {concept}" till the page loads again, and where focus
 * goes once the card has read again. OneWord is keyed by the node, so each word has its own; it outlives the Overview
 * remounting when a re-read moves the word between CheckedWord and UncheckedWord.
 *
 * `refused` maps each concept key to the refusal's code, so dropLocks() can forget the firmware locks' alone when the
 * switch changes (ADR firmware-safety-switch/0003 § 4).
 */
function usePlacingMemory() {
  const [refused, setRefused] = useState(() => new Map());
  const focus = useRef(null);
  const refuse = useCallback((key, code) => setRefused((m) => new Map(m).set(key, code)), []);
  const dropLocks = useCallback(() => setRefused((m) => new Map([...m].filter(([, code]) => !LOCK_CODES.includes(code)))), []);
  return useMemo(() => ({ refused, refuse, dropLocks, focus }), [refused, refuse, dropLocks]);
}

function OneWord({ nodeKey }) {
  const { onReadStatus, role } = useOutletContext();
  const { here } = useTrailLinks();
  const { graphKey, tapestryName, heldConceptKeys, leaveTapestry } = useGraph();
  const [search] = useSearchParams();
  const from = search.get('from');
  const navigate = useNavigate();
  const location = useLocation();
  const [page, setPage] = useState({ outcome: 'reading', key: nodeKey, data: null });
  const [run, setRun] = useState(1);
  // A read raised by refreshWord keeps the page as it stands until the answer comes (ADR 0020 Decision 7), and a failure
  // of that read keeps the old data (ADR tapestry-explorer-change/0019 Decision 5).
  const [version, setVersion] = useState(0);
  const quiet = useRef(false);
  const placing = usePlacingMemory();

  useEffect(() => {
    let live = true;
    const keep = quiet.current;
    quiet.current = false;
    if (!keep) setPage({ outcome: 'reading', key: nodeKey, data: null, failure: null });
    (async () => {
      const { status, body, error } = await readAnswer(PAGE, { node: nodeKey, pov: 'everyone' });
      if (!live) return;
      let outcome = wordOutcome(status, body);
      if (keep) {
        if (outcome === 'word' && Array.isArray(body.data.validationNodes)) setPage({ outcome, key: nodeKey, data: body.data, failure: null });
        return;
      }
      if (outcome === 'refused') { onReadStatus(status); setPage({ outcome, key: nodeKey, data: null, failure: null }); return; }
      if (outcome === 'not-word' || (outcome === 'not-found' && KEY_RE.test(nodeKey))) {
        const nw = await readAnswer(NON_WORD, { node: nodeKey, pov: 'everyone' });
        if (!live) return;
        if (nw.status === 401 || nw.status === 403) { onReadStatus(nw.status); setPage({ outcome: 'refused', key: nodeKey, data: null, failure: null }); return; }
        if (nw.status === 404 && nw.body && nw.body.code === 'unknown-node') { setPage({ outcome: 'not-found', key: nodeKey, data: null, failure: null }); return; }
        if (nw.status !== 200 || !nw.body || nw.body.success !== true || !nw.body.data || typeof nw.body.data.kind !== 'string') {
          setPage({ outcome: 'failed', key: nodeKey, data: null, failure: failureOf(nw.status, nw.body, nw.error) });
          return;
        }
        if (isNonWordKind(nw.body.data.kind)) {
          setPage({ outcome: 'non-word', key: nodeKey, data: nw.body.data, failure: null });
          return;
        }
        setPage({ outcome: 'not-word', key: nodeKey, data: nw.body.data, failure: null });
        return;
      }
      if (outcome === 'word' && !Array.isArray(body.data.validationNodes)) outcome = 'failed';
      const failure = outcome === 'failed' ? failureOf(status, body, error) : null;
      setPage({ outcome, key: nodeKey, data: outcome === 'word' ? body.data : null, failure });
    })();
    return () => { live = false; };
  }, [nodeKey, run, version, onReadStatus]);

  const activePage = page.key === nodeKey ? page : { outcome: 'reading', key: nodeKey, data: null };
  const routeFrom = routeSeenFrom(readRoute(search.get('route')));
  const seen = activePage.outcome === 'word' ? seenFrom(activePage.data.concepts, from, routeFrom) : null;

  useEffect(() => {
    if (activePage.outcome === 'not-found') here({ key: nodeKey, gone: true });
    else if (activePage.outcome === 'non-word') {
      const data = activePage.data;
      here({ key: nodeKey, name: (data.node && data.node.name) || data.workedOutName || null, place: null });
    } else if (activePage.outcome === 'word' || activePage.outcome === 'not-word') {
      const data = activePage.data;
      here({
        key: nodeKey,
        name: data.node && data.node.name,
        place: data.place === undefined ? null : data.place,
        ...(activePage.outcome === 'word' && seen ? { seen } : {}),
      });
    }
  }, [here, nodeKey, activePage, seen]);

  const pathname = location.pathname;
  const query = location.search;
  const state = location.state;
  useEffect(() => {
    if (!seen || typeof from !== 'string' || from === '' || from === seen) return;
    const next = new URLSearchParams(query);
    next.set('from', seen);
    navigate(`${pathname}?${next}`, { replace: true, state });
  }, [seen, from, pathname, navigate, query, state]);

  const chooseSeen = useCallback((nextConcept) => {
    if (!nextConcept || nextConcept === seen) return;
    const next = new URLSearchParams(query);
    next.set('from', nextConcept);
    if (graphKey && isOutsideTapestry(heldConceptKeys, nextConcept)) {
      const conceptObj = activePage.data && Array.isArray(activePage.data.concepts)
        ? activePage.data.concepts.find((c) => c.tapestryKey === nextConcept)
        : null;
      const conceptTitle = (conceptObj && conceptObj.name) || nextConcept.slice(0, 8);
      leaveTapestry({
        tapestryKey: graphKey,
        tapestryName,
        nodeKey,
        nodeName: conceptTitle,
        backHref: `${pathname}${query}`,
      });
      next.delete('graph');
      navigate(`${pathname}?${next}`, { replace: false, state });
      return;
    }
    navigate(`${pathname}?${next}`, { replace: false, state });
  }, [seen, pathname, query, navigate, state, graphKey, tapestryName, heldConceptKeys, leaveTapestry, activePage.data, nodeKey]);

  const refreshWord = useCallback(() => {
    quiet.current = true;
    setVersion((n) => n + 1);
  }, []);

  // A change of firmware safety reads a word's page again quietly; a page still reading, or not a word's, has nothing
  // to keep, and its own read stands.
  useSafetyFollow(() => {
    placing.dropLocks();
    if (activePage.outcome === 'word') refreshWord();
  });

  const readAgain = useCallback(() => {
    setPage({ outcome: 'reading', key: nodeKey, data: null });
    setRun((n) => n + 1);
  }, [nodeKey]);
  // A change on the card "Concepts {name} is an element of" (story tapestry-explorer-change #19) reads the word again as
  // an edit does: the page quietly, and the check read and the Fields card's reads with it, since an add or a take-out
  // gives or takes a section.
  const refresh = refreshWord;

  const keptFrom = typeof from === 'string' && from !== '' ? seen : null;
  const advTab = advancedOf(location.search);
  const inAdvanced = advTab !== null;
  const reading = activePage.outcome === 'reading';
  let body = null;
  if (reading) {
    return (
      <PageColumns head={<span className="explorer-bar explorer-bar-long" aria-hidden="true" />} phone>
        <PageReading words={fill(WORDS.X85[3], { name: inAdvanced ? FILLS.thisNode : FILLS.thisWord })} />
        <Card className="explorer-mounted-card"><Bars /></Card>
      </PageColumns>
    );
  } else if (activePage.outcome === 'failed') {
    body = isGraphFailure(activePage.failure)
      ? <GraphFailurePanel failure={activePage.failure} onTryAgain={readAgain} />
      : <FailurePanel pageTitle title={fill(WORDS.X43, { name: FILLS.thisWord })} onTryAgain={readAgain} />;
  } else if (activePage.outcome === 'not-found') {
    body = <NoNode tapestryKey={nodeKey} />;
  } else if (activePage.outcome === 'not-word') {
    body = <NotFound title={named(activePage.data.node && activePage.data.node.name)} />;
  } else if (activePage.outcome === 'non-word' && inAdvanced) {
    const { kind, title, caption } = nonWordHeadOf(activePage.data);
    return <AdvancedShell nodeKey={nodeKey} kind={kind} title={title} caption={caption} word={false} tab={advTab} from={null} onReadStatus={onReadStatus} />;
  } else if (activePage.outcome === 'non-word') {
    return <NonWordShell nodeKey={nodeKey} data={activePage.data} onReadStatus={onReadStatus} />;
  } else if (activePage.outcome === 'word' && inAdvanced) {
    const { kind } = wordHeadOf(activePage.data);
    const title = named(activePage.data.node && activePage.data.node.name);
    return <AdvancedShell nodeKey={nodeKey} kind={kind} title={title} caption={false} word tab={advTab} from={keptFrom} role={role} onReadStatus={onReadStatus} />;
  } else if (activePage.outcome === 'word') {
    const Word = activePage.data.validationNodes.length ? CheckedWord : UncheckedWord;
    return <Word nodeKey={nodeKey} data={activePage.data} seen={seen} keptFrom={keptFrom} onChooseSeen={chooseSeen} onReadStatus={onReadStatus} role={role} placing={placing} refresh={refresh} version={version} refreshWord={refreshWord} />;
  }

  // A page with nothing of the word to show has no left column, so the line that says where it is stands here.
  return body ? <div className="explorer-phone-page" data-explorer-phone=""><PageLine />{body}</div> : null;
}
