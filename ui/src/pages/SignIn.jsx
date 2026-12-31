import { useEffect, useRef, useState } from 'react';
import { WORDS } from '@tapestry/brainHomeWords';
import { refusalOf, secretIn } from '@tapestry/passkeyPages';
import { safeNext } from '@tapestry/signInReturn';
import PasskeySetup from '../components/PasskeySetup';
import { useAuth } from '../context/AuthContext';
import { approveWithPasskey, askBrain, canUsePasskeys } from '../utils/passkeys';
import { usePageSkin } from '../skins/skin';
import '../skins/linen.css';
import '../skins/kilim.css';

/** The page a visitor of a private brain signs in on (ADR security-auth-exposure/0012), and then goes back from.
 * It asks whether this browser may read before it shows anything. One that may, signed in or not, goes straight on, so
 * the page says that a brain is private only when it is. It wears LoginErrorModal's classes, so it follows the Appearance
 * setting with them, and its own look, Linen, comes from skins/linen.css (ADR tapestry-explorer-finish/0004).
 *
 * While passkeys are on it has a second button, and at the address of a one-time link, /sign-in#setup=<secret>, it shows
 * the page that adds a passkey (ADR security-auth-exposure/0016, story #36). */

// Whether the server lets this browser read: 204 or 401. Anything else is no answer.
async function askMayRead() {
  try {
    const { status } = await fetch('/api/read-access/check', { cache: 'no-store' });
    if (status === 204) return true;
    if (status === 401) return false;
  } catch { /* no answer */ }
  return null;
}

/** The page the visitor asked for, or null. The server never sees what follows a #, and the browser keeps it on this
 * page's own address, so it is put back here, unless it is a one-time link's. */
function pageAskedFor({ search, hash }) {
  const next = new URLSearchParams(search).get('next');
  return next && hash && !next.includes('#') && !secretIn(hash) ? next + hash : next;
}

const W = WORDS.passkeys.signIn;
const PASSKEY_SAYS = { cancelled: W.cancelled, removed: W.removed, notReached: WORDS.admins.refusals.notReached };

/** Why the owner was not signed in with a passkey, or null. */
async function signInWithPasskey() {
  const first = await askBrain('/sign-in/options', {});
  const refused = refusalOf(first);
  if (refused) return refused;
  const answer = await approveWithPasskey(first.body.options);
  return answer ? refusalOf(await askBrain('/sign-in', { answer })) : 'cancelled';
}

/** The secret of the one-time link this page was opened with, or null; also when one is opened in a tab that is here. */
function useSetupSecret(passkeys) {
  const [secret, setSecret] = useState(() => secretIn(window.location.hash));
  useEffect(() => {
    if (!passkeys) return undefined;
    const look = () => {
      const found = secretIn(window.location.hash);
      if (!found) return;
      setSecret(found);
      // It leaves the address bar, and so the browser's history. A browser that can't use it keeps it, because "open in
      // another browser" takes the address along.
      if (canUsePasskeys()) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    };
    look();
    window.addEventListener('hashchange', look);
    return () => window.removeEventListener('hashchange', look);
  }, [passkeys]);
  return passkeys ? secret : null;
}

export default function SignIn() {
  usePageSkin();
  const { user, loading, passkeys, login, logout, checkStatus } = useAuth();
  const secret = useSetupSecret(passkeys);
  const [answer, setAnswer] = useState(null);
  const [busy, setBusy] = useState(false);
  const [says, setSays] = useState(null); // what the last press of the passkey button came to
  const passkeyButton = useRef(null);
  // The server's answer about whoever is signed in now, or nobody. An older one doesn't count.
  const answered = !loading && answer !== null && answer.user === user && answer.may !== true;

  // Asks once when the page loads, and again after each sign-in or sign-out.
  useEffect(() => {
    if (loading || secret) return undefined;
    let current = true;
    askMayRead().then((may) => {
      if (!current) return;
      setAnswer({ user, may });
      if (may) {
        // A full page load, so that every provider asks again as this visitor.
        window.location.replace(safeNext(pageAskedFor(window.location), window.location.origin));
      }
    });
    return () => { current = false; };
  }, [user, loading, secret]);

  // A button that is off loses the focus, so it takes it back when the press is over.
  useEffect(() => { if (says && !busy) passkeyButton.current?.focus(); }, [says, busy]);

  async function run(action) {
    setSays(null);
    setBusy(true);
    try { await action(); } catch { /* AuthProvider shows why, in LoginErrorModal */ }
    setBusy(false);
  }

  async function onPasskey() {
    setBusy(true);
    setSays(W.waiting);
    const why = await signInWithPasskey();
    setSays(why ? PASSKEY_SAYS[why] || W.unavailable : null);
    if (!why) await checkStatus();
    setBusy(false);
  }

  const place = { display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' };
  if (secret && !loading) {
    return (
      <main className="bsp-page" style={place}>
        <div className="bs-login-error-modal">
          <PasskeySetup
            key={secret}
            secret={secret}
            host={window.location.host}
            onDone={() => window.location.replace('/')}
            onSaved={() => window.location.replace('/sign-in')}
          />
        </div>
      </main>
    );
  }
  if (!answered) return <main className="bsp-page" style={place} />;
  const signIn = <button className="bs-login-error-btn" disabled={busy} onClick={() => run(login)}>Sign in</button>;
  return (
    <main className="bsp-page" style={place}>
      <div className="bs-login-error-modal">
        <h1 className="bs-login-error-title">Sign in</h1>
        {user && answer.may === false ? (
          <>
            <p className="bs-login-error-message" role="status">This account can&apos;t open this brain.</p>
            <button className="bs-login-error-btn" disabled={busy} onClick={() => run(logout)}>Use another account</button>
          </>
        ) : (
          <>
            {(says || answer.may === false) && (
              <p className="bs-login-error-message" role={passkeys ? 'status' : undefined}>{says || 'This brain is private. Sign in as its owner or an admin.'}</p>
            )}
            {passkeys && canUsePasskeys() ? (
              <div className="bs-login-error-choices">
                {signIn}
                <button ref={passkeyButton} className="bs-login-error-btn bs-login-error-btn-second" disabled={busy} onClick={onPasskey}>{W.button}</button>
              </div>
            ) : signIn}
          </>
        )}
      </div>
    </main>
  );
}
