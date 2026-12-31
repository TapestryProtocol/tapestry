import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { waitForNostr } from '../utils/nip07';
import { setSessionPubkey } from '../utils/signerGuard';
import LoginErrorModal from '../components/LoginErrorModal';
import { useConfig } from './ConfigContext';

const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}

// Login failures are categorized so the shared modal can show controlled,
// vendor-neutral copy instead of leaking raw extension/server strings.
//   NO_SIGNER       — no NIP-07 signer appeared (even after the injection wait)
//   SIGNER_DECLINED — the user rejected getPublicKey()/signEvent() in their signer
//   NOT_AUTHORIZED  — the server declined the pubkey or the signed challenge
//   UNKNOWN         — anything else (network, parse, …)
function makeLoginError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

// What the server says of a sign-in it refused, if anything. The refusal for want of HTTPS says it in `error`.
function serverSays(data) {
  return data.code === 'https-required' ? data.error : data.message;
}

// How long a sign-out waits for the server before the person is told that it didn't work.
const SIGN_OUT_WAIT_MS = 15000;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // { pubkey, classification, assistantPubkey, ownAssistantPubkey, customerStatus, signUpOpen, ownKeyUnreadable, profile }
  // AuthProvider sits inside ConfigProvider (main.jsx): refreshUser() also refreshes which key is the owner's own.
  const { refreshOwnerAssistant } = useConfig() || {};
  const [loading, setLoading] = useState(true);
  // Whether this install takes passkeys (ADR security-auth-exposure/0016). The status says so only while it does.
  const [passkeys, setPasskeys] = useState(false);
  // { code, message } | null — surfaced in the shared LoginErrorModal below so
  // every login entry point reports the reason instead of failing silently. A
  // sign-out that failed is shown there too, as SIGN_OUT_FAILED.
  const [loginError, setLoginError] = useState(null);

  // Check session status on mount
  useEffect(() => {
    checkStatus();
  }, []);

  // Publish the session pubkey to the signer guard so plain-util write paths
  // (profile tags, pins, NIP-51 exports) can refuse to sign as a drifted
  // extension account without threading it through every call site (issue #335).
  useEffect(() => {
    setSessionPubkey(user?.pubkey || null);
  }, [user?.pubkey]);

  // The sign-in page calls it too, once a passkey has opened a session.
  async function checkStatus() {
    try {
      setLoading(true);
      const res = await fetch('/api/auth/status');
      const data = await res.json();
      setPasskeys(data.passkeys === true);

      if (data.authenticated && data.pubkey) {
        // Get classification
        const classRes = await fetch('/api/auth/user-classification');
        const classData = await classRes.json();

        // Fetch profile (kind 0) via profiles API
        let profile = null;
        try {
          const profRes = await fetch(`/api/profiles?pubkeys=${data.pubkey}`);
          const profData = await profRes.json();
          if (profData.success && profData.profiles?.[data.pubkey]) {
            profile = profData.profiles[data.pubkey];
          }
        } catch (e) {
          console.warn('Could not fetch profile:', e);
        }

        setUser({
          pubkey: data.pubkey,
          classification: classData.classification || 'guest',
          assistantPubkey: classData.assistantPubkey || null,
          // The person's own Tapestry Assistant: the owner's own once they have asked, else the same key (ADR
          // owner-assistant/0003). The personal pages read this one; the owner's work and scores read assistantPubkey.
          ownAssistantPubkey: classData.ownAssistantPubkey || classData.assistantPubkey || null,
          // A guest's sign-up facts, for the Create your account page (ADR setup-create-account/0002 § 2).
          customerStatus: classData.customerStatus || null,
          signUpOpen: classData.signUpOpen === true,
          // The owner's only, before the ask: their key slot holds a file this instance can't read (ADR
          // owner-assistant/0005 decision 2).
          ownKeyUnreadable: classData.ownKeyUnreadable === true,
          profile,
        });
      } else {
        setUser(null);
      }
    } catch (err) {
      console.error('Auth status check failed:', err);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  const runLogin = useCallback(async () => {
    // Wait briefly for an asynchronously-injected signer before giving up —
    // an immediate check mis-reports late-injecting extensions (ADR 0021).
    const nostr = await waitForNostr();
    if (!nostr) {
      throw makeLoginError(
        'NO_SIGNER',
        'No Nostr signer detected. Signing in needs a NIP-07 signer — usually a browser extension that holds your Nostr keys. Install one, then try again.'
      );
    }

    // Step 1: Get pubkey from the signer (the user may decline here)
    let pubkey;
    try {
      pubkey = await nostr.getPublicKey();
    } catch {
      throw makeLoginError('SIGNER_DECLINED', 'Sign-in was cancelled in your signer. Try again when you’re ready.');
    }

    // Step 2: Verify with server — get challenge
    const verifyRes = await fetch('/api/auth/verify-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pubkey }),
    });
    const verifyData = await verifyRes.json();

    if (!verifyData.authorized) {
      throw makeLoginError('NOT_AUTHORIZED', serverSays(verifyData) || 'You’re not authorized to sign in here.');
    }

    // Step 3: Sign the challenge (the user may decline here too)
    const event = {
      kind: 22242,
      created_at: Math.floor(Date.now() / 1000),
      tags: [['challenge', verifyData.challenge]],
      content: 'Tapestry authentication',
      pubkey,
    };

    let signedEvent;
    try {
      signedEvent = await nostr.signEvent(event);
    } catch {
      throw makeLoginError('SIGNER_DECLINED', 'Sign-in was cancelled in your signer. Try again when you’re ready.');
    }

    // Step 4: Login with signed event
    const loginRes = await fetch('/api/auth/login-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: signedEvent }),
    });
    const loginData = await loginRes.json();

    if (!loginData.success) {
      throw makeLoginError('NOT_AUTHORIZED', serverSays(loginData) || 'Sign-in was rejected. Please try again.');
    }

    // Step 5: Refresh status
    await checkStatus();
  }, []);

  // Public login wrapper: records any failure (as a coded error) for the shared
  // modal, then re-throws so callers that branch on success — e.g. Tag.jsx
  // aborting a follow-up action — keep working unchanged.
  const login = useCallback(async () => {
    try {
      setLoginError(null);
      await runLogin();
    } catch (err) {
      setLoginError({ code: err?.code || 'UNKNOWN', message: err?.message || 'Sign-in failed. Please try again.' });
      throw err;
    }
  }, [runLogin]);

  // Re-read who the signed-in user is — their classification and assistant — without a sign-in check:
  // `loading` is never touched, so pages gated on it stay mounted. The Edit Assistant Profile page calls this after
  // creating an assistant, so the menus, the dashboard's setup check and the banner see it without a
  // reload (assistant-profile #4, ADR 0004).
  const refreshUser = useCallback(async () => {
    try {
      const data = await (await fetch('/api/auth/user-classification')).json();
      setUser((prev) => (prev && data && data.pubkey === prev.pubkey
        ? {
          ...prev,
          classification: data.classification || prev.classification,
          assistantPubkey: data.assistantPubkey || null,
          ownAssistantPubkey: data.ownAssistantPubkey || data.assistantPubkey || null,
          customerStatus: data.customerStatus || null,
          signUpOpen: data.signUpOpen === true,
          ownKeyUnreadable: data.ownKeyUnreadable === true,
        }
        : prev));
    } catch {
      // The next full sign-in check catches up.
    }
    // After the owner's ask, every avatar learns their own Tapestry Assistant at once (ADR owner-assistant/0005
    // decision 1).
    try { await refreshOwnerAssistant?.(); } catch { /* the next load catches up */ }
  }, [refreshOwnerAssistant]);

  // After a good sign-out the page loads again, so the server decides what a visitor sees at this address, and nothing
  // this page held stays. Until the new page arrives this one still runs, so a save that waits for a signature is told
  // that nobody is signed in. The promise doesn't settle: whoever waits for it would draw once more before the page goes.
  // After a sign-out that failed the session may still stand, so the person stays signed in here and is told.
  const logout = useCallback(async () => {
    setLoginError(null);
    let ended = false;
    try {
      ended = (await fetch('/api/auth/logout', { method: 'POST', signal: AbortSignal.timeout?.(SIGN_OUT_WAIT_MS) })).ok;
    } catch (e) {
      console.error('Logout error:', e);
    }
    if (ended) {
      setSessionPubkey(null);
      window.location.reload();
      return new Promise(() => {});
    }
    setLoginError({ code: 'SIGN_OUT_FAILED' });
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, passkeys, login, logout, refreshUser, checkStatus }}>
      {children}
      <LoginErrorModal error={loginError} onClose={() => setLoginError(null)} />
    </AuthContext.Provider>
  );
}
