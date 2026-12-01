import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { stampMyPicture, storeStampedAvatar } from '../utils/stampedAvatar';
import { useAssistantTarget } from '../context/AssistantTargetContext';
import { useAssistantAttention } from '../context/AssistantAttentionContext';
import { useAuth } from '../context/AuthContext';
import { ownerAssistantState } from '../config/avatarMenuLinks';
import { WHICH_ASSISTANT_COPY, profileEditorCase } from '../utils/whichAssistant';

// Story 2's branded image, served from the instance root — for the in-app preview
// only. The picture VALUE the editor offers is always the server's absolute
// status.defaults.picture: a relative path in a published profile resolves against
// the reader's own machine (ADR assistant-profile/0003).
const BRANDED_FALLBACK_SRC = '/ta-avatar.png';

// NIP-05 is omitted on purpose — the server computes it deterministically
// from the caller's name + the Assistant's pubkey, and on a public instance only
// publishes it and writes the matching /.well-known/nostr.json entry (ADR
// assistant-profile/0003). Users don't get to set it.
const PROFILE_FIELDS = [
  { key: 'name', label: 'Name', placeholder: 'e.g. Alice\'s Tapestry Assistant' },
  { key: 'display_name', label: 'Display name', placeholder: 'Shown in nostr clients' },
  { key: 'about', label: 'About', placeholder: 'Short description of what this assistant does', multiline: true },
  { key: 'picture', label: 'Picture URL', placeholder: 'https://example.com/avatar.png' },
  { key: 'banner', label: 'Banner URL', placeholder: 'https://example.com/banner.png' },
  { key: 'website', label: 'Website', placeholder: 'https://example.com' },
  { key: 'lud16', label: 'Lightning address', placeholder: 'name@example.com' },
];

// What each relay did with the profile, in the words the story uses: the server's `refused` is what a
// reader calls rejected (ADR assistant-profile/0002).
const RELAY_WORDS = {
  accepted: 'accepted',
  refused: 'rejected',
  unreachable: 'unreachable',
  timeout: 'timed out',
  skipped: 'skipped',
};

function relayOutcomeText(row) {
  const word = RELAY_WORDS[row.status] || row.status;
  if (row.status === 'skipped') return `${word} (${row.reason || 'local-only publish mode'})`;
  return row.reason ? `${word}: ${row.reason}` : word;
}

/** A partial or empty result must never read as a clean success. */
function publishResultTone(result) {
  if (!result || !result.ok) return 'error';
  if (result.outcome === 'kept-local') return 'info';
  const tried = (result.rows || []).filter((row) => row.status !== 'skipped');
  return tried.length > 0 && tried.every((row) => row.status === 'accepted') ? 'success' : 'warning';
}

const TONE_ICON = { success: '✅ ', warning: '⚠️ ', info: 'ℹ️ ', error: '❌ ' };
const TONE_STYLE = {
  warning: { backgroundColor: 'var(--bsp-warn-tint-2, rgba(245, 158, 11, 0.1))', border: '1px solid', borderColor: 'var(--bsp-warn-tint-4, rgba(245, 158, 11, 0.3))' },
  info: { backgroundColor: 'var(--bsp-wash-3, rgba(148, 163, 184, 0.1))', border: '1px solid', borderColor: 'var(--bsp-line-2, rgba(148, 163, 184, 0.3))' },
};

const labelStyle = { fontSize: '0.75rem', fontWeight: 600, display: 'block', marginBottom: '0.25rem' };
const inputStyle = {
  padding: '0.4rem 0.6rem',
  fontSize: '0.85rem',
  backgroundColor: 'var(--bsp-surface, var(--bg-primary, #0f0f23))',
  color: 'var(--bsp-ink, var(--text-primary, #e0e0e0))',
  border: '1px solid',
  borderColor: 'var(--bsp-border, var(--border, #444))',
  borderRadius: '4px',
  width: '100%',
  boxSizing: 'border-box',
};

function emptyForm() {
  return PROFILE_FIELDS.reduce((acc, f) => { acc[f.key] = ''; return acc; }, {});
}

function pickFields(source) {
  if (!source || typeof source !== 'object') return emptyForm();
  return PROFILE_FIELDS.reduce((acc, f) => {
    acc[f.key] = typeof source[f.key] === 'string' ? source[f.key] : '';
    return acc;
  }, {});
}

/**
 * The one assistant profile editor, hosted by the Edit Assistant Profile page (assistant-profile #4, ADR 0004; that
 * page moved to /assistant/profile/edit with assistant-management #1) and, for the SBA, by its owner-only Settings
 * page. It reads and publishes through its assistant target (ADR owner-assistant/0004 decision 3), and offers the ask
 * for a Tapestry Assistant of one's own only for the person's own. It edits the assistant its target names: on the
 * Edit Assistant Profile page the person's own Tapestry Assistant, which for the owner before the ask is the instance's
 * Second Brain Assistant (SBA) acting for them; on the SBA tab, the SBA. Its heading and line say which (ADR
 * owner-assistant/0005 decision 4).
 *
 * @param {object} props
 * @param {string} props.customerPubkey - the signed-in person
 * @param {boolean} [props.canCreateAssistant=false] - may they create an assistant here: an Admin or a Customer
 *   with none, or the Owner before the ask
 * @param {() => void} [props.onAssistantCreated] - called once a new assistant key exists
 */
export default function AssistantProfileEditor({ customerPubkey, canCreateAssistant = false, onAssistantCreated }) {
  const target = useAssistantTarget();
  const { api } = target;
  const { user } = useAuth();
  // The page's attention answer (the profile check behind the checklist, the Alert and the hub), asked again after a
  // publish, as the panels ask after theirs (owner-assistant #7).
  const attention = useAssistantAttention();
  const [status, setStatus] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState(null);
  const [provisioning, setProvisioning] = useState(false);
  const [provisionError, setProvisionError] = useState(null);
  // The stamped composite (ta-avatar #3). `composite` holds the preview until the
  // owner accepts it — generating publishes and stores nothing on its own.
  const [composite, setComposite] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [compositeNotice, setCompositeNotice] = useState(null);
  const [offerFallback, setOfferFallback] = useState(false);

  const loadStatus = useCallback(async () => {
    if (!customerPubkey) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${api.status}?customerPubkey=${customerPubkey}`);
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to load assistant status');
      setStatus(data);
      // Prefer existing published profile if present, else use server-provided defaults
      const source = data.hasProfile ? data.profile : data.defaults;
      setForm(pickFields(source));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [customerPubkey, api.status]);

  useEffect(() => { loadStatus(); }, [loadStatus]);

  function updateField(key, value) {
    setForm(prev => ({ ...prev, [key]: value }));
    setPublishResult(null);
  }

  /**
   * Build the stamped avatar and show it. Deliberately stores nothing: the person
   * sees the composite first and accepts it (AC1 — "before anything is published").
   */
  async function generateComposite() {
    setGenerating(true);
    setCompositeNotice(null);
    setOfferFallback(false);
    setComposite(null);
    try {
      // The shared flow (ui/src/utils/stampedAvatar.js): the person's own picture through the same-origin proxy, so
      // the canvas is not tainted, then stamped. Its 'no-picture' answer means the person has no picture — the
      // fallback path, not an error. Any other failure (a refusal, a picture host that failed, a picture that cannot
      // be stamped) is reported in the server's own words (assistant-profile #4, AC4).
      const stamped = await stampMyPicture();
      if (!stamped.ok) {
        setOfferFallback(true);
        if (stamped.reason === 'no-picture') {
          // The checklist's avatar panel's words (assistant-profile-checklist #3 § Copy).
          setCompositeNotice('Your nostr profile has no picture to stamp yet. Add one in your nostr app, then come back.');
        } else if (stamped.stage === 'build') {
          setCompositeNotice(`Could not build the composite (${stamped.message}). You can use the branded image instead.`);
        } else {
          setCompositeNotice(
            `Could not get your profile picture to stamp: ${stamped.message}. `
            + 'You can use the branded Tapestry image instead.');
        }
        return;
      }
      setComposite(stamped.composite);
    } catch (err) {
      setOfferFallback(true);
      setCompositeNotice(`Could not build the composite (${err.message}). You can use the branded image instead.`);
    } finally {
      setGenerating(false);
    }
  }

  /** Store the accepted composite and point the picture field at it (AC2). */
  async function useComposite() {
    if (!composite) return;
    setGenerating(true);
    setCompositeNotice(null);
    try {
      const stored = await storeStampedAvatar(composite.blob);
      // Only a publishable URL goes into the picture. With no public address the
      // instance returns none, and its relative path would be dead for everyone else.
      if (!stored.ok && stored.reason === 'no-public-address') {
        setComposite(null);
        setOfferFallback(true);
        setCompositeNotice('This instance has no public web address, so nostr clients elsewhere could not load '
          + 'an avatar stored here. Use the branded image instead.');
        return;
      }
      if (!stored.ok) throw new Error(stored.message || 'Upload failed');
      updateField('picture', stored.url);
      setCompositeNotice('Saved. Publish the profile to point your assistant at it.');
      setComposite(null);
    } catch (err) {
      setCompositeNotice(`Could not save the composite: ${err.message}`);
    } finally {
      setGenerating(false);
    }
  }

  function useBrandedFallback() {
    // The server's default picture is always the branded avatar at an absolute URL —
    // this instance's copy, or the reference deployment's when it is not public.
    const offered = status?.defaults?.picture;
    setOfferFallback(false);
    if (typeof offered === 'string' && offered) {
      updateField('picture', offered);
      setCompositeNotice('Using the branded Tapestry image.');
    } else {
      setCompositeNotice('This instance offered no branded image, so the picture was left as it was.');
    }
  }

  function resetToDefaults() {
    if (!status?.defaults) return;
    setForm(pickFields(status.defaults));
    setComposite(null);
    setOfferFallback(false);
    setCompositeNotice(null);
    setPublishResult(null);
  }

  async function provisionKey() {
    setProvisioning(true);
    setProvisionError(null);
    try {
      const res = await fetch('/api/assistant/provision-key', { method: 'POST' });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Provisioning failed');
      // Key created; reload status so the editor flips into the form view, then tell the host, so the
      // rest of the app (menus, the dashboard's check, the banner) learns about the new assistant.
      await loadStatus();
      if (onAssistantCreated) onAssistantCreated();
    } catch (err) {
      setProvisionError(err.message);
    } finally {
      setProvisioning(false);
    }
  }

  async function publish() {
    if (!customerPubkey) return;
    setPublishing(true);
    setPublishResult(null);
    try {
      const res = await fetch(api.publishProfile, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerPubkey, content: form }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Publish failed');
      setPublishResult({
        ok: true,
        outcome: data.outcome,
        message: data.message,
        rows: (data.relays && data.relays.results) || [],
      });
      // Reload status so the "currently published" section refreshes
      await loadStatus();
      attention.refresh();
    } catch (err) {
      setPublishResult({ ok: false, message: err.message });
    } finally {
      setPublishing(false);
    }
  }

  if (loading) {
    return <div className="settings-group"><p>Loading assistant profile…</p></div>;
  }

  if (error) {
    return (
      <div className="settings-group">
        <p style={{ color: 'var(--bsp-danger, #ef4444)' }}>Error: {error}</p>
        <button className="settings-action-btn" onClick={loadStatus}>Retry</button>
      </div>
    );
  }

  // Which assistant this editor names (ADR owner-assistant/0005 decision 4); null keeps an Admin's and a Customer's words.
  const kase = profileEditorCase({ which: target.which, isOwner: status?.isOwner, hasRelayKey: status?.hasRelayKey, ownAssistantAsked: status?.ownAssistantAsked });
  const words = kase ? WHICH_ASSISTANT_COPY.editor[kase] : null;

  if (!status?.hasRelayKey) {
    // No key behind the assistant the target names. Only what can succeed is offered (ADR assistant-profile/0004
    // sub-decision 4): on the SBA tab, and on the Owner's page before the ask, that is the SBA's key, which
    // provisioning cannot restore; otherwise only someone who may create an assistant of their own is offered to.
    if (kase === 'sba-missing') {
      return (
        <div className="settings-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <h3 style={{ margin: '0 0 0.25rem' }}>{words.heading}</h3>
          <p style={{ margin: 0, opacity: 'var(--bsp-opacity-soft, 0.8)' }}>{words.line}</p>
        </div>
      );
    }
    if (!canCreateAssistant) {
      return (
        <div className="settings-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <h3 style={{ margin: '0 0 0.25rem' }}>🤖 Your Tapestry Assistant Profile</h3>
          <p style={{ margin: 0, opacity: 'var(--bsp-opacity-soft, 0.8)' }}>
            You don't have a Tapestry Assistant on this instance, and your account can't create one here.
          </p>
        </div>
      );
    }
    return (
      <div className="settings-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <h3 style={{ margin: '0 0 0.25rem' }}>🤖 Your Tapestry Assistant Profile</h3>
        <p style={{ margin: 0, opacity: 'var(--bsp-opacity-soft, 0.8)' }}>
          You don't have a server-side Tapestry Assistant key yet. Create one to start publishing a kind 0
          profile and kind 30382 Trust Assertions from your Assistant.
        </p>
        <div>
          <button
            className="settings-action-btn"
            onClick={provisionKey}
            disabled={provisioning}
          >
            {provisioning ? 'Creating…' : 'Create my Tapestry Assistant key'}
          </button>
        </div>
        {provisionError && (
          <div className="settings-message settings-message-error" style={{ marginTop: 0 }}>
            ❌ {provisionError}
          </div>
        )}
      </div>
    );
  }

  const tone = publishResult ? publishResultTone(publishResult) : null;

  const shortPk = status.assistantPubkey
    ? `${status.assistantPubkey.slice(0, 12)}…${status.assistantPubkey.slice(-8)}`
    : '';

  return (
    <div className="settings-group" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div>
        <h3 style={{ margin: '0 0 0.25rem' }}>
          {words ? words.heading : '🤖 Your Tapestry Assistant Profile'}
        </h3>
        <p style={{ margin: 0, fontSize: '0.85rem', opacity: 'var(--bsp-opacity-soft, 0.75)' }}>
          {words
            ? words.line
            : 'The kind 0 profile published by your server-side Tapestry Assistant — the identity that signs your kind 30382 Trust Assertions.'}
        </p>
      </div>

      {/* The Owner may ask for a Tapestry Assistant of their own, apart from the instance's SBA, until they have
          (ADR owner-assistant/0003). The server mints one in the owner's own slot, or adopts a key already there.
          Never on the SBA's own page: the ask is about the person's own (ADR owner-assistant/0004 decision 3). */}
      {target.which === 'own' && status.isOwner && status.ownAssistantAsked === false && canCreateAssistant && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', padding: '0.75rem', border: '1px solid', borderColor: 'var(--bsp-border, var(--border, #444))', borderRadius: '6px' }}>
          <p style={{ margin: 0, fontSize: '0.85rem' }}>
            This assistant is the instance's own. You can have a Tapestry Assistant of your own as well: your
            profile, relay list, Duty Menu, self-Map and scores then belong to it, while your concepts, curated lists
            and Trusted Lists stay with the instance's. Your scores move once you sign your Treasure Map again.
          </p>
          {/* A key slot this instance can't read is told before the press (ADR owner-assistant/0005 decision 2). */}
          {ownerAssistantState(user) === 'unreadable' ? (
            <p style={{ margin: 0, fontSize: '0.85rem' }}>{WHICH_ASSISTANT_COPY.unreadable}</p>
          ) : (
            <>
              <div>
                <button className="settings-action-btn" onClick={provisionKey} disabled={provisioning}>
                  {provisioning ? 'Asking…' : 'Get a Tapestry Assistant of my own'}
                </button>
              </div>
              {provisionError && <p style={{ margin: 0, color: 'var(--bsp-danger, #ef4444)', fontSize: '0.85rem' }}>{provisionError}</p>}
            </>
          )}
        </div>
      )}

      <div style={{ fontSize: '0.8rem', opacity: 'var(--bsp-opacity-soft, 0.8)', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        <div>
          <strong>Assistant pubkey:</strong>{' '}
          <code>{shortPk}</code>{' '}
          {/* The public profile — the page search results link to, on the page's own (Brainstorm) side. */}
          <Link
            to={`/user/${status.assistantPubkey}`}
            style={{ color: 'var(--bsp-accent, #58a6ff)', textDecoration: 'none', marginLeft: '0.25rem' }}
          >
            View public profile →
          </Link>
        </div>
        {status.computedNip05?.address && (
          <div>
            <strong>NIP-05:</strong> <code>{status.computedNip05.address}</code>{' '}
            <span style={{ opacity: 'var(--bsp-opacity-dim, 0.6)' }}>(server-managed, updates on publish)</span>
          </div>
        )}
        {!status.computedNip05?.address && status.isPublicInstance === false && (
          <div>
            <strong>NIP-05:</strong> none — this instance has no public web address, so no NIP-05 is published.
          </div>
        )}
        <div>
          <strong>Currently published:</strong>{' '}
          {status.hasProfile
            ? <span style={{ color: 'var(--bsp-success, #22c55e)' }}>✅ Yes</span>
            : <span style={{ color: 'var(--bsp-warn, #f59e0b)' }}>⚠️ Not yet</span>}
        </div>
      </div>

      {/* The stamped composite: your avatar, wearing the mark (ta-avatar #3). Everyone's since
          assistant-profile-checklist #3 (ADR 0003 sub-decision 8): the proxy reads the signed-in person's OWN
          picture, so each person stamps their own picture for their own assistant. */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className="settings-action-btn settings-action-btn-secondary"
            onClick={generateComposite}
            disabled={generating || publishing}
          >
            {generating ? 'Working…' : '🎨 Generate badged avatar'}
          </button>
          <span style={{ fontSize: '0.8rem', opacity: 'var(--bsp-opacity-soft, 0.75)' }}>
            Stamps your own profile picture with the Tapestry mark.
          </span>
        </div>

        {composite && (
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <img
              className="ta-composite-preview"
              src={composite.dataUrl}
              alt="Preview of the assistant avatar: your picture with the Tapestry mark"
              width={96}
              height={96}
              style={{ borderRadius: '50%', border: '1px solid', borderColor: 'var(--bsp-border, var(--border, #444))' }}
            />
            <button className="settings-action-btn" onClick={useComposite} disabled={generating}>
              Use this avatar
            </button>
          </div>
        )}

        {offerFallback && (
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <img
              className="ta-composite-fallback"
              src={BRANDED_FALLBACK_SRC}
              alt="The branded Tapestry Assistant image"
              width={96}
              height={96}
              style={{ borderRadius: '50%', border: '1px solid', borderColor: 'var(--bsp-border, var(--border, #444))' }}
            />
            <button className="settings-action-btn" onClick={useBrandedFallback} disabled={generating}>
              Use the branded image instead
            </button>
          </div>
        )}

        {compositeNotice && (
          <div style={{ fontSize: '0.8rem', opacity: 'var(--bsp-opacity-soft, 0.85)' }}>{compositeNotice}</div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {PROFILE_FIELDS.map(field => (
          <div key={field.key}>
            <label style={labelStyle}>{field.label}</label>
            {field.multiline ? (
              <textarea
                value={form[field.key]}
                onChange={e => updateField(field.key, e.target.value)}
                placeholder={field.placeholder}
                rows={4}
                style={{ ...inputStyle, fontFamily: 'inherit', resize: 'vertical' }}
              />
            ) : (
              <input
                type="text"
                value={form[field.key]}
                onChange={e => updateField(field.key, e.target.value)}
                placeholder={field.placeholder}
                style={inputStyle}
              />
            )}
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <button
          className="settings-action-btn"
          onClick={publish}
          disabled={publishing}
        >
          {publishing ? 'Publishing…' : status.hasProfile ? 'Re-publish profile' : 'Publish profile'}
        </button>
        <button
          className="settings-action-btn settings-action-btn-secondary"
          onClick={resetToDefaults}
          disabled={publishing}
          type="button"
        >
          Reset to defaults
        </button>
      </div>

      {publishResult && (
        <div
          className={`settings-message${tone === 'success' ? ' settings-message-success' : ''}${tone === 'error' ? ' settings-message-error' : ''}`}
          style={{ marginTop: 0, ...(TONE_STYLE[tone] || null) }}
        >
          {TONE_ICON[tone] || ''}
          {publishResult.message}
          {publishResult.ok && (publishResult.rows || []).length > 0 && (
            <div style={{ fontSize: '0.75rem', marginTop: '0.4rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              {publishResult.rows.map(row => (
                <div key={row.relay}>
                  <code>{row.relay}</code> — {relayOutcomeText(row)}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
