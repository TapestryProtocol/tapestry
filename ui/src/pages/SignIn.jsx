import { useEffect, useState } from 'react';
import { safeNext } from '@tapestry/signInReturn';
import { useAuth } from '../context/AuthContext';

/** The page a visitor of a private brain signs in on (ADR security-auth-exposure/0012), and then goes back from.
 * It wears LoginErrorModal's classes, so it follows the Appearance setting with them. */

// Whether the server lets this session read: 204 or 401. Anything else is no answer.
async function askMayRead() {
  try {
    const { status } = await fetch('/api/read-access/check', { cache: 'no-store' });
    if (status === 204) return true;
    if (status === 401) return false;
  } catch { /* no answer */ }
  return null;
}

export default function SignIn() {
  const { user, loading, login, logout } = useAuth();
  const [refusedUser, setRefusedUser] = useState(null);
  const [busy, setBusy] = useState(false);
  const refused = !!user && refusedUser === user;

  // Asks once for each sign-in: AuthContext gives a new `user` each time it reads one.
  useEffect(() => {
    if (loading || !user) return undefined;
    let current = true;
    askMayRead().then((may) => {
      if (!current) return;
      if (may === false) setRefusedUser(user);
      if (may) {
        // A full page load, so that every provider asks again as the person signed in.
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

  return (
    <main className="bsp-page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
      <div className="bs-login-error-modal">
        <h1 className="bs-login-error-title">Sign in</h1>
        {refused ? (
          <>
            <p className="bs-login-error-message" role="status">This account can&apos;t open this brain.</p>
            <button className="bs-login-error-btn" disabled={busy} onClick={() => run(logout)}>Use another account</button>
          </>
        ) : (
          <>
            <p className="bs-login-error-message">This brain is private. Sign in as its owner or an admin.</p>
            <button className="bs-login-error-btn" disabled={busy || loading} onClick={() => run(login)}>Sign in</button>
          </>
        )}
      </div>
    </main>
  );
}
