import { useEffect, useState } from 'react';
import { safeNext } from '@tapestry/signInReturn';
import { useAuth } from '../context/AuthContext';
import { usePageSkin } from '../skins/skin';
import '../skins/linen.css';
import '../skins/kilim.css';

/** The page a visitor of a private brain signs in on (ADR security-auth-exposure/0012), and then goes back from.
 * It asks whether this browser may read before it shows anything. One that may, signed in or not, goes straight on, so
 * the page says that a brain is private only when it is. It wears LoginErrorModal's classes, so it follows the Appearance
 * setting with them, and its own look, Linen, comes from skins/linen.css (ADR tapestry-explorer-finish/0004). */

// Whether the server lets this browser read: 204 or 401. Anything else is no answer.
async function askMayRead() {
  try {
    const { status } = await fetch('/api/read-access/check', { cache: 'no-store' });
    if (status === 204) return true;
    if (status === 401) return false;
  } catch { /* no answer */ }
  return null;
}

export default function SignIn() {
  usePageSkin();
  const { user, loading, login, logout } = useAuth();
  const [answer, setAnswer] = useState(null);
  const [busy, setBusy] = useState(false);
  // The server's answer about whoever is signed in now, or nobody. An older one doesn't count.
  const answered = !loading && answer !== null && answer.user === user && answer.may !== true;

  // Asks once when the page loads, and again after each sign-in or sign-out.
  useEffect(() => {
    if (loading) return undefined;
    let current = true;
    askMayRead().then((may) => {
      if (!current) return;
      setAnswer({ user, may });
      if (may) {
        // A full page load, so that every provider asks again as this visitor.
        const next = new URLSearchParams(window.location.search).get('next');
        window.location.replace(safeNext(next, window.location.origin));
      }
    });
    return () => { current = false; };
  }, [user, loading]);

  async function run(action) {
    setBusy(true);
    try { await action(); } catch { /* AuthProvider shows why, in LoginErrorModal */ }
    setBusy(false);
  }

  const place = { display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' };
  if (!answered) return <main className="bsp-page" style={place} />;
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
            {answer.may === false && <p className="bs-login-error-message">This brain is private. Sign in as its owner or an admin.</p>}
            <button className="bs-login-error-btn" disabled={busy} onClick={() => run(login)}>Sign in</button>
          </>
        )}
      </div>
    </main>
  );
}
