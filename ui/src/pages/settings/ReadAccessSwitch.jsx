import { useEffect, useId, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { onReadAccessSaved, sayReadAccessSaved } from '../../utils/readAccessSaved';
import './ReadAccessSwitch.css';

/**
 * Who can read this brain, at the top of Settings → Accounts (security-auth-exposure #34, ADR
 * security-auth-exposure/0015).
 *
 * It reads GET /api/read-access and always shows the server's state. Choosing the other value asks once, in place, and
 * only the answer that agrees sends PUT /api/read-access. After a save, and after a save made by the notice of an upgrade
 * (components/ReadAccessNotice.jsx), it reads the state again. Only the owner may change it (the route table refuses
 * anyone else); an admin sees it, disabled.
 */

// Approved with story security-auth-exposure #34; the tests read these word for word.
export const READ_ACCESS_COPY = {
  label: 'Who can read this brain',
  private: 'Only me and my admins',
  public: 'Anyone with the address',
  starting: 'This is how this brain started. Change it here and your choice wins.',
  confirmPublic: 'Open this brain to anyone with its address? Anyone who has the address can read everything in it.',
  confirmPublicYes: 'Open it',
  confirmPublicNo: 'Keep it private',
  confirmPrivate: 'Make this brain private? Only you and your admins can read it after this.',
  confirmPrivateYes: 'Make it private',
  confirmPrivateNo: 'Keep it open',
  ownerOnly: 'Only the owner can change this.',
  unreadable: "This brain's settings can't be read, so it is staying private.",
  failedPrefix: "Couldn't change it: ",
  loadFailedPrefix: "Couldn't read this brain's setting: ",
};
const COPY = READ_ACCESS_COPY;

const ROUTE = '/api/read-access';
const MODES = ['private', 'public'];
const ASK = {
  public: { words: COPY.confirmPublic, yes: COPY.confirmPublicYes, no: COPY.confirmPublicNo },
  private: { words: COPY.confirmPrivate, yes: COPY.confirmPrivateYes, no: COPY.confirmPrivateNo },
};

/**
 * One request: { mode, source } when it went well, else { error, refused }. `refused` is true when the server itself said
 * no; without it the request may have gone through and only its answer was lost.
 */
async function request(options) {
  try {
    const res = await fetch(ROUTE, { cache: 'no-store', ...options });
    const body = await res.json().catch(() => null);
    if (res.ok && MODES.includes(body?.mode)) return { mode: body.mode, source: body.source };
    return { error: String(body?.error || `HTTP ${res.status}`), refused: body?.success === false };
  } catch (err) {
    return { error: err.message, refused: false };
  }
}

export default function ReadAccessSwitch() {
  const { user } = useAuth();
  const isOwner = user?.classification === 'owner';
  const id = useId();
  const [access, setAccess] = useState(null); // the server's { mode, source }
  const [loadError, setLoadError] = useState(null);
  const [pending, setPending] = useState(null); // the mode that waits for an answer, or null
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const lastRead = useRef(0);
  const chosen = useRef(null);
  const wasAsking = useRef(false);

  /**
   * Reads the server's state and shows it. When it can't be read, neither choice is shown and no question stays open. A read
   * that a later one has overtaken shows nothing.
   */
  async function read() {
    const turn = ++lastRead.current;
    const answer = await request();
    if (turn !== lastRead.current) return answer;
    setLoadError(answer.error || null);
    setAccess(answer.error ? null : answer);
    // A question about what is already so has nothing left to ask.
    setPending((mode) => (answer.error || mode === answer.mode ? null : mode));
    return answer;
  }

  useEffect(() => {
    read();
    return onReadAccessSaved(() => {
      setError(null); // what an earlier save could not do no longer matters
      read();
    });
  }, []);

  // The question takes the focus when it opens. When it closes, the focus goes back to the choice in force.
  useEffect(() => {
    if (pending !== null) wasAsking.current = true;
    else if (wasAsking.current && !busy) {
      wasAsking.current = false;
      chosen.current?.focus();
    }
  }, [pending, busy]);

  function choose(mode) {
    if (!isOwner || busy || !access || mode === access.mode) return;
    setError(null);
    setPending(mode);
  }

  function keep() {
    if (!busy) setPending(null);
  }

  async function save() {
    if (!isOwner || busy || pending === null) return;
    const mode = pending;
    setBusy(true);
    const answer = await request({
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode }),
    });
    let saved = !answer.error;
    let known = true; // whether the page can tell if the change was made
    if (saved) setAccess(answer);
    else {
      const now = await read();
      saved = !answer.refused && now.mode === mode;
      known = answer.refused || !now.error;
    }
    if (saved) sayReadAccessSaved(); // the effect above hears this too, and reads the state again
    else if (known) setError(answer.error);
    setPending(null);
    setBusy(false);
  }

  const disabled = !isOwner || busy || !access;
  /** The choice in force stands out also when both are disabled, since an admin only sees them so. */
  const look = (mode) => {
    if (access?.mode === mode) return ' is-in-force';
    return disabled ? ' is-dimmed' : '';
  };

  // The starting line speaks to the owner. With an unreadable settings file it wouldn't be true: the brain can't be opened.
  const starts = isOwner && access && access.source !== 'owner' && access.source !== 'unreadable';

  return (
    <div className="settings-group" style={{ padding: '1rem' }}>
      <div role="radiogroup" aria-labelledby={`${id}-label`}>
        <div id={`${id}-label`} style={{ marginBottom: '0.5rem' }}>{COPY.label}</div>
        {MODES.map((mode) => (
          <label key={mode} className={`radio-label settings-read-access-choice${look(mode)}`}>
            <input
              type="radio"
              name={`${id}-mode`}
              value={mode}
              ref={access?.mode === mode ? chosen : undefined}
              checked={access?.mode === mode}
              onChange={() => choose(mode)}
              disabled={disabled}
            />
            <span>{COPY[mode]}</span>
          </label>
        ))}
      </div>
      {access?.source === 'unreadable' && <p className="settings-hint" style={{ margin: '0.5rem 0 0' }}>{COPY.unreadable}</p>}
      {starts && <p className="settings-hint" style={{ margin: '0.5rem 0 0' }}>{COPY.starting}</p>}
      {!isOwner && <p className="settings-hint" style={{ margin: '0.5rem 0 0' }}>{COPY.ownerOnly}</p>}
      {loadError && <p className="settings-hint" role="status" style={{ margin: '0.5rem 0 0' }}>{COPY.loadFailedPrefix}{loadError}</p>}
      {pending !== null && (
        <div
          role="alertdialog"
          aria-labelledby={`${id}-question`}
          style={{ marginTop: '0.75rem' }}
          onKeyDown={(e) => { if (e.key === 'Escape') keep(); }}
        >
          <p id={`${id}-question`} style={{ margin: '0 0 0.5rem' }}>{ASK[pending].words}</p>
          <div className="settings-read-access-answers">
            <button type="button" className="btn" onClick={save} disabled={busy}>{ASK[pending].yes}</button>
            {/* The answer that changes nothing has the focus. */}
            <button type="button" className="btn btn-primary" onClick={keep} disabled={busy} autoFocus>{ASK[pending].no}</button>
          </div>
        </div>
      )}
      {error && <p className="settings-hint" role="status" style={{ margin: '0.5rem 0 0' }}>{COPY.failedPrefix}{error}</p>}
    </div>
  );
}
