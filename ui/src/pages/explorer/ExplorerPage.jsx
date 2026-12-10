import { useCallback, useEffect, useReducer } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  initialGate, classify, onCheckDone, onTrigger, onSignInStart, onSignInEnd, onReadStatus, opensTable, menuUser,
} from '@tapestry/explorerGate';
import { WORDS, fill } from '@tapestry/explorerWords';
import { Button } from './ds/Button';
import ExplorerFrame from './ExplorerFrame';
import ConceptsTable from './ConceptsTable';
import Refusal from './Refusal';
import FailurePanel from './FailurePanel';

/**
 * /explorer/concepts: the Explorer, the whole graph in Neo4j for the instance's owner and its admins
 * (tapestry-explorer-read #1, ADR tapestry-explorer-read/0001 Decisions 3 and 4).
 *
 * The page decides which state it shows from its own role check, the gate in src/lib/explorerGate.js. The reducer
 * applies each event to the gate. It also counts each time the gate opens the table, and the Concepts table mounts
 * afresh on each count, so its names read starts exactly then and a read of an earlier visit to the table never lands.
 * The effect that sends the role check keys on the gate's check number alone. The server refuses every Explorer read
 * to anyone else: this check chooses what the page shows and guards nothing.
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

// The name the account menu shows for the reader: the profile's name, else the pubkey's first eight characters.
const accountName = (reader) => (reader.profile && reader.profile.name) || `${reader.pubkey.slice(0, 8)}…`;

export default function ExplorerPage() {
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

  const host = window.location.host;
  const signInButton = <Button variant="primary" onClick={signIn} disabled={gate.signIn !== 'none'}>{WORDS.X28}</Button>;
  const [kindWord] = WORDS.K1.kind.split(' ');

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
      <>
        <div className="explorer-head">
          <p className="body-small">
            <span className="explorer-kind-word">{kindWord}</span>
            {WORDS.K1.kind.slice(kindWord.length)}
          </p>
          <h1 className="h2">{WORDS.K1.title}</h1>
        </div>
        <ConceptsTable key={opened} onReadStatus={readStatus} />
      </>
    );
  }

  // The status region stands in the main area on X212 and while a check runs, since X212 is the one state that moves
  // to a check. It holds X21 only while the check runs, so a screen reader hears X21 after X212's "Try again".
  const status = (state === 'checking' || state === 'failed') && (
    <div role="status" className="explorer-status">
      {state === 'checking' && <h1 className="body-small">{WORDS.X21}</h1>}
    </div>
  );

  return <ExplorerFrame gate={gate} onSignedOut={signedOut}>{status}{body}</ExplorerFrame>;
}
