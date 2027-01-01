import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { SETUP_PATH } from '@tapestry/explorerAddress';
import { useAuth } from '../../context/AuthContext';
import {
  initialGate, classify, onCheckDone, onTrigger, onSignInStart, onSignInEnd, onReadStatus, opensTable, menuUser,
} from '@tapestry/explorerGate';
import { WORDS, fill } from '@tapestry/explorerWords';
import { Button } from './ds/Button';
import ExplorerFrame from './ExplorerFrame';
import Refusal from './Refusal';
import FailurePanel from './FailurePanel';
import PageLine from './PageLine';
import { useTrail, TrailContext, TrailLineContext } from './useTrail';
import { PanelsProvider, usePanels } from './PanelsContext';
import ListPanel from './ListPanel';
import PreviewPanel from './PreviewPanel';
import SearchBox from './SearchBox';
import { SearchFocusContext } from './SearchFocusContext';
import { GraphProvider, useGraph } from './GraphContext';
import GraphPicker from './GraphPicker';
import GraphTabs from './GraphTabs';
import NoticeLine from './NoticeLine';
import { ToastProvider } from './ToastContext';
import { FirmwareSafetyProvider } from './FirmwareSafetyContext';
import { usePageSkin } from '../../skins/skin';

/**
 * /explorer and every page under it: the Explorer, the whole graph in Neo4j for the instance's owner and its admins
 * (tapestry-explorer-read #1, ADR tapestry-explorer-read/0001 Decisions 3 and 4; ADR tapestry-explorer-read/0003
 * Decision 5).
 *
 * The page decides which state it shows from its own role check, the gate in src/lib/explorerGate.js. The reducer
 * applies each event to the gate. It also counts each time the gate opens, and the matched child route (explorerRoutes.jsx)
 * renders through <Outlet> keyed by that count, so its reads start exactly then and a read of an earlier visit never
 * lands. The outlet's context passes onReadStatus, so a 401 or a 403 from any read goes to the gate. A move between
 * Explorer pages keeps this page mounted and starts no role check.
 * The effect that sends the role check keys on the gate's check number alone. The server refuses every Explorer read
 * to anyone else: this check chooses what the page shows and guards nothing.
 *
 * While the gate is open, the owner's or an admin's, the bar has a second row on every page but Set up: the graph's
 * tabs, the graph picker and the search box. Those pages are as wide as the window (ADR tapestry-explorer-finish/0007
 * Decisions 1 and 2). The trail "Where you are" and "Copy link" (tapestry-explorer-connections #1) stand in the page: at
 * the head of its left column where it has one, over its content where it has none (COLUMNS below). useTrail
 * keeps the trail's names for the whole visit, and TrailContext wraps the outlet, so every page builds its links with
 * useTrailLinks(). ToastProvider wraps them both: the one toast a change shows (ADR tapestry-explorer-change/0004
 * Decision 9), and the outlet's context carries the reader's role beside onReadStatus (Decision 1).
 *
 * FirmwareSafetyProvider, inside GraphProvider, reads firmware safety once the gate opens and as each page opens, for
 * the frame's switch and every page's firmware controls; a 401 or a 403 from it goes to the gate as any read's does
 * (story firmware-safety-switch #3; ADR firmware-safety-switch/0003 § 1).
 *
 * usePageSkin puts the page's look on <html> while the page stands (tapestry-explorer-finish #6; ADR
 * tapestry-explorer-finish/0004 Decision 1).
 */

const CHECK = '/api/auth/user-classification';

// One event on the page, applied to the gate.
function step(gate, action) {
  switch (action.type) {
    case 'check-done': return onCheckDone(gate, action.number, action.answer);
    case 'trigger': return onTrigger(gate, action.reason);
    case 'sign-in-start': return onSignInStart(gate);
    case 'sign-in-end': return onSignInEnd(gate, action.ok);
    case 'read-status': return onReadStatus(gate, action.status);
    default: return gate;
  }
}

// The page's state: the gate, and how many times it opened the table.
function reducer(page, action) {
  const gate = step(page.gate, action);
  if (gate === page.gate) return page;
  return { gate, opened: opensTable(page.gate, gate) ? page.opened + 1 : page.opened };
}

const startPage = () => ({ gate: initialGate(), opened: 0 });

// The gate is open for the owner and for an admin alone.
const OPEN = ['owner', 'admin'];

// The name the account menu shows for the reader: the profile's name, else the pubkey's first eight characters.
const accountName = (reader) => (reader.profile && reader.profile.name) || `${reader.pubkey.slice(0, 8)}…`;

// The pages that place the trail themselves, in a left column where they have one (PageColumns.jsx).
const COLUMNS = /^\/explorer\/(concepts|concept|node|nodes|picture|health-audit|findings|wefts|search|relationship)(\/|$)/;

function ExplorerShell({ gate, signedOut, open, status, body, readStatus }) {
  const { listOpen, preview } = usePanels();
  // The Set up page stands before there is a graph to pick, search or link into.
  const settingUp = useLocation().pathname.replace(/\/+$/, '') === SETUP_PATH;
  const contextRow = open && !settingUp
    ? (
      <>
        <GraphTabs />
        <div className="explorer-context-tools"><GraphPicker /><SearchBox onReadStatus={readStatus} /></div>
      </>
    )
    : null;
  return (
    <ExplorerFrame
      gate={gate}
      onSignedOut={signedOut}
      contextRow={contextRow}
      wide={!settingUp}
      leftPanel={open && listOpen ? <ListPanel onReadStatus={readStatus} /> : null}
      rightPanel={open && preview ? <PreviewPanel onReadStatus={readStatus} /> : null}
    >
      {open ? (
        <>
          {status}
          {body}
        </>
      ) : (
        <div className="explorer-phone-page" data-explorer-phone="">
          {status}
          {body}
        </div>
      )}
    </ExplorerFrame>
  );
}

function ExplorerPageBody() {
  const { user: authUser, login } = useAuth();
  const [{ gate, opened }, dispatch] = useReducer(reducer, null, startPage);
  const { state, checkNumber } = gate;

  // The role check. The gate starts a check exactly when checkNumber rises. An answer that arrives after the number
  // changed or the page closed is dropped.
  useEffect(() => {
    let live = true;
    (async () => {
      let status = null;
      let body = null;
      let parseFailed = false;
      try {
        const res = await fetch(CHECK);
        status = res.status;
        try { body = await res.json(); } catch { parseFailed = true; }
      } catch {
        // A network failure leaves no status, and the gate reads that as a failed check.
      }
      if (live) dispatch({ type: 'check-done', number: checkNumber, answer: classify(status, body, parseFailed) });
    })();
    return () => { live = false; };
  }, [checkNumber]);

  // The page's own "Sign in". The gate keeps the button off from the press until the sign-in's check answers. A
  // login() that throws starts no check, and the product's shared sign-in error reports it.
  const signIn = useCallback(async () => {
    dispatch({ type: 'sign-in-start' });
    let ok = true;
    try { await login(); } catch { ok = false; }
    dispatch({ type: 'sign-in-end', ok });
  }, [login]);

  const signedOut = useCallback(() => dispatch({ type: 'trigger', reason: 'sign-out' }), []);
  const tryAgain = useCallback(() => dispatch({ type: 'trigger', reason: 'try-again' }), []);
  const readStatus = useCallback((status) => dispatch({ type: 'read-status', status }), []);
  // role is the gate's state, owner or admin whenever the pages render: a page shows a change control by it
  // (ADR tapestry-explorer-change/0004 Decision 1).
  const outletContext = useMemo(() => ({ onReadStatus: readStatus, role: state }), [readStatus, state]);
  const open = OPEN.includes(state);

  return (
    <GraphProvider active={open} onReadStatus={readStatus}>
      <FirmwareSafetyProvider active={open} role={state} onReadStatus={readStatus}>
        <ExplorerPageWithGraph
          gate={gate}
          opened={opened}
          authUser={authUser}
          signIn={signIn}
          signedOut={signedOut}
          tryAgain={tryAgain}
          readStatus={readStatus}
          outletContext={outletContext}
          open={open}
        />
      </FirmwareSafetyProvider>
    </GraphProvider>
  );
}

function ExplorerPageWithGraph({ gate, opened, authUser, signIn, signedOut, tryAgain, readStatus, outletContext, open }) {
  const { state } = gate;
  const { graphKey, tapestryName, leftTapestry, reportGone } = useGraph();
  const { pathname } = useLocation();
  const trail = useTrail({ active: open, onReadStatus: readStatus, graphKey, tapestryName, leftTapestry, onGone: reportGone });

  const line = useMemo(() => ({ items: trail.items, onMore: trail.onMore }), [trail.items, trail.onMore]);
  const inColumn = COLUMNS.test(pathname) || pathname.replace(/\/+$/, '') === SETUP_PATH;

  const host = window.location.host;
  const signInButton = <Button variant="primary" onClick={signIn} disabled={gate.signIn !== 'none'}>{WORDS.X28}</Button>;

  let body = null;
  if (state === 'failed') {
    body = <FailurePanel pageTitle title={WORDS.X212} onTryAgain={tryAgain} />;
  } else if (state === 'refused') {
    const reader = fill(WORDS.X24, { 'account name': accountName(menuUser(gate, authUser)) });
    body = <Refusal title={fill(WORDS.X22, { host })} lines={[reader, WORDS.X25]} />;
  } else if (state === 'signed-out') {
    body = <Refusal title={fill(WORDS.X26, { host })} lines={[WORDS.X27]}>{signInButton}</Refusal>;
  } else if (state === 'signed-out-during-visit') {
    body = <Refusal title={WORDS.X29} lines={[]}>{signInButton}</Refusal>;
  } else if (state !== 'checking') {
    body = (
      <TrailLineContext.Provider value={line}>
        {inColumn ? null : <PageLine />}
        <NoticeLine nodeNames={trail.names} />
        <ToastProvider>
          <TrailContext.Provider value={trail.links}><Outlet key={opened} context={outletContext} /></TrailContext.Provider>
        </ToastProvider>
      </TrailLineContext.Provider>
    );
  }

  // The status region stands in the main area on X212 and while a check runs, since X212 is the one state that moves
  // to a check. It holds X21 only while the check runs, so a screen reader hears X21 after X212's "Try again".
  const status = (state === 'checking' || state === 'failed') && (
    <div role="status" className="explorer-status">
      {state === 'checking' && <h1 className="body-small">{WORDS.X21}</h1>}
    </div>
  );

  const inputRef = useRef(null);
  const [clearSearch, setClearSearch] = useState(null);
  const focusSearch = useCallback(() => {
    if (clearSearch) clearSearch();
    if (inputRef.current && typeof inputRef.current.focus === 'function') inputRef.current.focus();
  }, [clearSearch]);
  const searchFocus = useMemo(() => ({ inputRef, focusSearch, setClearSearch }), [focusSearch]);

  return (
    <SearchFocusContext.Provider value={searchFocus}>
      <PanelsProvider>
        <ExplorerShell gate={gate} signedOut={signedOut} open={open} status={status} body={body} readStatus={readStatus} />
      </PanelsProvider>
    </SearchFocusContext.Provider>
  );
}

export default function ExplorerPage() {
  usePageSkin();
  return <ExplorerPageBody />;
}
