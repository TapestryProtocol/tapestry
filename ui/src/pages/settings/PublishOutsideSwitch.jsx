import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';

/**
 * The owner's switch for publishing to outside relays, at the top of Settings → Relays (publish-switch #1, ADR
 * publish-switch/0001 § 3).
 *
 * It reads GET /api/publish-policy and always shows the server's state: a change opens a confirmation, and only
 * Confirm sends PUT /api/publish-policy; a refused or failed save leaves the switch where the server says it is. Only
 * the owner may change it (the route table refuses anyone else); an admin sees it, disabled.
 */

// Approved with ADR publish-switch/0001 § 3; the tests read these word for word.
export const PUBLISH_OUTSIDE_COPY = {
  label: 'Publish to outside relays',
  description: "When this is on, events published from this instance, by its Assistants and by anyone signed in here, also go to outside relays. When it's off, they stay on this instance's own relay.",
  starting: "This is this server's starting setting. Change it here and your choice wins.",
  unreadable: "This instance's settings file can't be read, so it is keeping everything on its own relay.",
  confirmOn: 'Turn on publishing to outside relays? From now on, new events from this instance also go to outside relays. What was made while it was off stays on this instance.',
  confirmOff: "Turn off publishing to outside relays? From now on, new events stay on this instance's own relay. What has already been published to outside relays can't be recalled.",
  ownerOnly: 'Only the owner can change this.',
  failedPrefix: "Couldn't change it: ",
  loadFailedPrefix: "Couldn't read this instance's publish setting: ",
};
const COPY = PUBLISH_OUTSIDE_COPY;

// The Relays page's sections say what local-only means for uploads (ADR publish-switch/0002 § 5); word for word.
export const LOCAL_ONLY_UPLOAD_COPY = {
  UPLOADS_PAUSED: 'Uploads are paused while this instance publishes to its own relay only. Streams and syncs that upload run download-only until you turn on Publish to outside relays above.',
  DOWNLOAD_ONLY_BADGE: 'download-only for now',
  PAUSED_BADGE: 'paused for now',
};

async function readReason(res) {
  try {
    const body = await res.json();
    if (body && (body.error || body.message)) return String(body.error || body.message);
  } catch { /* not JSON */ }
  return `HTTP ${res.status}`;
}

/**
 * onPolicy (optional): called with { allowExternalPublish, source } after the first read and after each successful
 * save, so the page can say what local-only means for its other sections without asking the server again.
 */
export default function PublishOutsideSwitch({ onPolicy } = {}) {
  const { user, loading: authLoading } = useAuth();
  const isOwner = user?.classification === 'owner';
  const [policy, setPolicy] = useState(null); // { allowExternalPublish, source }
  const [loadError, setLoadError] = useState(null);
  const [pending, setPending] = useState(null); // the value awaiting Confirm, or null
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/publish-policy', { cache: 'no-store' });
        if (!res.ok) throw new Error(await readReason(res));
        const body = await res.json();
        if (typeof body?.allowExternalPublish !== 'boolean') throw new Error('the answer has no allowExternalPublish');
        if (cancelled) return;
        const read = { allowExternalPublish: body.allowExternalPublish, source: body.source || null };
        setPolicy(read);
        onPolicy?.(read);
      } catch (err) {
        if (!cancelled) setLoadError(err.message);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  function ask(e) {
    if (!isOwner || busy || !policy) return;
    setError(null);
    setPending(e.target.checked);
  }

  async function confirm() {
    if (pending === null) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/publish-policy', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ allowExternalPublish: pending }),
      });
      if (!res.ok) throw new Error(await readReason(res));
      const body = await res.json();
      const saved = { allowExternalPublish: body.allowExternalPublish === true, source: body.source || 'owner' };
      setPolicy(saved);
      onPolicy?.(saved);
      setPending(null);
    } catch (err) {
      setError(err.message);
      setPending(null);
    } finally {
      setBusy(false);
    }
  }

  const on = policy?.allowExternalPublish === true;
  const sourceLine = policy?.source === 'unreadable' ? COPY.unreadable
    : (policy?.source === 'configuration' || policy?.source === 'default') ? COPY.starting
      : null;

  return (
    <div className="settings-group" style={{ padding: '1rem', marginBottom: '1rem' }}>
      <label>
        <input type="checkbox" checked={on} onChange={ask} disabled={!isOwner || busy || !policy} />
        {' '}{COPY.label}
      </label>
      <p className="settings-hint" style={{ margin: '0.5rem 0 0' }}>{COPY.description}</p>
      {sourceLine && <p className="settings-hint" style={{ margin: '0.5rem 0 0' }}>{sourceLine}</p>}
      {/* Not while sign-in is still loading: the owner would see "Only the owner…" for a moment. */}
      {!authLoading && !isOwner && <p className="settings-hint" style={{ margin: '0.5rem 0 0' }}>{COPY.ownerOnly}</p>}
      {loadError && <p className="settings-hint" role="status" style={{ margin: '0.5rem 0 0' }}>{COPY.loadFailedPrefix}{loadError}</p>}
      {pending !== null && (
        <div role="alert" style={{ marginTop: '0.75rem' }}>
          <p style={{ margin: '0 0 0.5rem' }}>{pending ? COPY.confirmOn : COPY.confirmOff}</p>
          <button type="button" className="settings-action-btn" onClick={confirm} disabled={busy}>Confirm</button>
          {' '}
          <button type="button" className="settings-action-btn" onClick={() => setPending(null)} disabled={busy}>Cancel</button>
        </div>
      )}
      {error && <p className="settings-hint" role="status" style={{ margin: '0.5rem 0 0' }}>{COPY.failedPrefix}{error}</p>}
    </div>
  );
}
