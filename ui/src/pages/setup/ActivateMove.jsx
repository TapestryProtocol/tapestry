import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import TopBar from '../../components/TopBar';
import { useAuth } from '../../context/AuthContext';
import { useSetupStatus } from '../../context/SetupStatusContext';
import { getActiveSignerOrThrow, assertSignerMatches } from '../../utils/signerGuard';
import { publishEverywhere } from '../../utils/nostrPublish';
import { ACTIVATE_STEP } from './steps';

/**
 * The activate page's move (owner-assistant #3, Loom G5.9.c, ADR owner-assistant/0006 decision 4): for an owner who has
 * asked for a Tapestry Assistant of their own and whose Treasure Map still names the instance's SBA for their scores.
 *
 * Until their own Tapestry Assistant has landed scores here, it says so and links to the Scores page, where a
 * recalculation can be started; the Map is never pointed at a key with no scores. Then one press:
 *  1. the server builds the Map (POST /api/create-unsigned-kind10040, the session's pubkey): its 30382 rows name the
 *     key that signs the owner's scores, and every other entry is kept as found;
 *  2. it refuses, saying why, unless that key is the owner's own Tapestry Assistant;
 *  3. the signer is checked against the session, the owner signs, and the signed pubkey is checked too;
 *  4. it is published to this instance's relay and the publish relays, and /setup's answer is read again, so the step
 *     shows as done.
 * Every word comes from ACTIVATE_STEP (steps.js).
 */

function failureReason(err) {
  return err && err.message ? err.message : String(err);
}

export default function ActivateMove({ activate }) {
  const { user } = useAuth();
  const { refresh } = useSetupStatus();
  const [phase, setPhase] = useState('idle'); // idle | working | failed
  const [reason, setReason] = useState('');
  const running = useRef(false);
  const words = ACTIVATE_STEP.move;
  const viewer = user ? user.pubkey : null;
  const ownAssistantPubkey = user ? user.ownAssistantPubkey : null;

  async function press() {
    if (running.current || !viewer) return;
    running.current = true;
    setPhase('working');
    setReason('');
    try {
      const res = await fetch('/api/create-unsigned-kind10040', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body || body.success !== true || !body.data || !body.data.unsignedEvent) {
        throw new Error((body && (body.message || body.error)) || `this instance answered ${res.status}`);
      }
      if (!ownAssistantPubkey || body.data.relayPubkey !== ownAssistantPubkey) {
        throw new Error('it would not name your own Tapestry Assistant for your scores yet.');
      }
      await getActiveSignerOrThrow(viewer);
      const signed = await window.nostr.signEvent(body.data.unsignedEvent);
      assertSignerMatches(signed && signed.pubkey, viewer);
      const sent = await publishEverywhere(signed);
      const reached = (sent && sent.local && sent.local.success === true)
        || (sent && sent.external && Array.isArray(sent.external.successes) && sent.external.successes.length > 0);
      if (!reached) throw new Error('no relay accepted it.');
      setPhase('idle');
      refresh();
    } catch (err) {
      setReason(failureReason(err));
      setPhase('failed');
    } finally {
      running.current = false;
    }
  }

  return (
    <div className="bsp-page">
      <TopBar />
      <main className="bsp-content bs-setup-main">
        <Link to="/setup" className="bs-setup-back">← Back to setup</Link>
        <h1 className="bs-setup-title">{ACTIVATE_STEP.label}</h1>
        {activate && activate.ownScoresLanded === true ? (
          <div>
            <p className="bs-assistant-note">{words.line}</p>
            <button type="button" className="bs-link-btn" onClick={press} disabled={phase === 'working'}>
              {phase === 'working' ? words.busy : words.button}
            </button>
            {phase === 'failed' && (
              <p className="bs-error" role="alert" style={{ margin: '0.75rem 0 0' }}>{words.failure}{reason}</p>
            )}
          </div>
        ) : (
          <div>
            <p className="bs-assistant-note">{words.notYetLine}</p>
            <p><Link to="/assistant/trusted-assertions">{words.scoresLink}</Link></p>
          </div>
        )}
      </main>
    </div>
  );
}
