/**
 * Server-side event signing and publishing to local strfry.
 * POST /api/strfry/publish
 * Body: { event, signAs: "assistant" | "client" }
 *   assistant — sign with Tapestry Assistant key, then publish. Never a kind 0: an assistant's
 *               profile has one writer, the Edit Assistant Profile page's publish (ADR assistant-profile/0005)
 *   client — event is already signed by client (NIP-07), just publish
 */
const { exec } = require('child_process');
const { getOwnerAssistantKeys } = require('../../../utils/assistantKeys');
const { getOwnerPubkey } = require('../../../utils/config');
const { maybeBrainWriteTapestry } = require('../tapestryBrainWrite');
const { EDIT_ASSISTANT_PROFILE_PAGE } = require('../../../utils/assistantPages');
const { answerFailure } = require('../../../lib/answer-failure');
const firmware = require('../../../lib/routeFirmware');
const firmwareLock = require('../../../lib/routeFirmwareLock');
const { asksDeletion, deletionLockRefusal } = require('../../../lib/firmwareDeletionLock');

const ASSISTANT_PROFILE_REFUSAL =
  `This endpoint does not sign kind 0 profiles. An assistant's profile is published only on ${EDIT_ASSISTANT_PROFILE_PAGE}.`;

// Lazy-load nostr-tools by name (ADR graph-operations-first-slice/0068 Decision 1): node finds the
// install's copy inside the container and the checkout's everywhere else.
let _nt = null;
function getNostrTools() {
  if (!_nt) {
    _nt = require('nostr-tools');
  }
  return _nt;
}

// Owner-only: the owner's own session, never an admin. Deliberately not the owner-or-admin alias middleware/auth
// exports under the same name: signing as the instance's assistant is the owner's alone (ADR security-auth-exposure/0005,
// owner's decision 3; settles OPEN.md row 269).
function isOwner(req) {
  const ownerPubkey = getOwnerPubkey();
  return !!(ownerPubkey && req.session && req.session.authenticated && req.session.pubkey === ownerPubkey);
}

function scanStrfryByIds(ids) {
  return new Promise((resolve, reject) => {
    const safeFilter = JSON.stringify({ ids }).replace(/'/g, "'\\''");
    exec(`strfry scan '${safeFilter}'`, { maxBuffer: 10 * 1024 * 1024, timeout: 10000 }, (error, stdout) => {
      if (error) return reject(error);
      const events = [];
      for (const line of String(stdout || '').trim().split('\n')) {
        if (!line) continue;
        try { events.push(JSON.parse(line)); } catch {}
      }
      resolve(events);
    });
  });
}

/** Answers a deletion or request to vanish the firmware lock refuses, before it is signed or published; true when it did. */
async function refuseFirmwareDeletion(res, ev, req) {
  if (!asksDeletion(ev) || firmwareLock.isInstallRequest(req)) return false;
  await firmware.load();
  const refusal = await deletionLockRefusal(ev, {
    read: (cypher, params) => require('../../../lib/neo4j-driver').runCypher(cypher, params, { timeout: 15000 }),
    scanIds: scanStrfryByIds,
  });
  if (!refusal) return false;
  res.status(refusal.status).json({ success: false, ...(refusal.status === 409 ? { code: refusal.code } : {}), error: refusal.message });
  return true;
}

async function handlePublishEvent(req, res) {
  try {
    const { event, signAs } = req.body;

    if (!event) {
      return res.status(400).json({ success: false, error: 'Missing event' });
    }

    // An assistant's profile (kind 0) is never signed here, for anyone: it is published only from the
    // Edit Assistant Profile page, through /api/assistant/publish-profile (ADR assistant-profile/0005). Refused
    // before the owner gate and before any key is read. Only a number can be signed as a kind, and every
    // number that serializes as 0 (-0 included) is === 0.
    if (signAs === 'assistant' && event.kind === 0) {
      return res.status(403).json({ success: false, code: 'one-writer', error: ASSISTANT_PROFILE_REFUSAL });
    }

    let signedEvent;

    if (signAs === 'assistant') {
      // Signing as the Tapestry Assistant is privileged: only the owner (session)
      // or a genuinely-direct-local caller (req.localTrusted, stamped by the auth
      // middleware) may mint TA-signed events; an admin is refused (ADR 0005). Client-
      // signed publishing below is permissionless. (ADR security-auth-exposure/0002.)
      if (!isOwner(req) && !req.localTrusted) {
        return res.status(403).json({ success: false, error: 'Only the owner can sign as the assistant.' });
      }
      // Sign with Tapestry Assistant private key
      const taKeys = await getOwnerAssistantKeys();
      if (!taKeys || !taKeys.privkey) {
        return res.status(500).json({ success: false, error: 'Tapestry Assistant key not configured' });
      }

      const nt = getNostrTools();
      const privBytes = Uint8Array.from(Buffer.from(taKeys.privkey, 'hex'));

      const template = {
        kind: event.kind,
        created_at: event.created_at || Math.floor(Date.now() / 1000),
        tags: event.tags || [],
        content: event.content || '',
      };

      const taPubkey = nt.getPublicKey(privBytes);
      if (firmwareLock.eventAddresses(template, taPubkey).length && !firmwareLock.isInstallRequest(req)) {
        await firmware.load();
        if (firmwareLock.refuseLockedWrite(res, null, template, { req, pubkey: taPubkey })) return;
      }
      if (await refuseFirmwareDeletion(res, template, req)) return;
      if (await firmwareLock.refuseRecordReference(res, template.tags, { req })) return;

      signedEvent = nt.finalizeEvent(template, privBytes);
      
    } else if (signAs === 'client' || !signAs) {
      // Event should already be signed by the client (NIP-07)
      if (!event.sig || !event.id || !event.pubkey) {
        return res.status(400).json({ success: false, error: 'Client-signed event must include id, sig, and pubkey' });
      }
      // Authenticity, not authorization: the signature must be valid for the CLAIMED pubkey.
      // Any validly-signed event from any author still publishes (permissionless — ADR
      // security-auth-exposure/0002); a forged one is rejected HERE, before the relay import
      // AND before maybeBrainWriteTapestry, so it reaches neither the relay, Neo4j, nor LMDB.
      // Verify a JSON round-trip so a client-attached verifiedSymbol cache can't be trusted;
      // strfry import cannot be relied on (it exits 0 even when it rejects a bad-sig event).
      // (ADR event-authenticity/0001.)
      const nt = getNostrTools();
      let verified = false;
      try { verified = nt.verifyEvent(JSON.parse(JSON.stringify(event))) === true; } catch { verified = false; }
      if (!verified) {
        return res.status(400).json({ success: false, error: 'Event signature verification failed' });
      }
      signedEvent = event;
      if (!firmwareLock.isInstallRequest(req)) {
        const taPub = firmware.getTAPubkey();
        if (taPub && signedEvent.pubkey === taPub) {
          if (firmwareLock.eventAddresses(signedEvent, signedEvent.pubkey).length) {
            await firmware.load();
            if (firmwareLock.refuseLockedWrite(res, null, signedEvent, { req, pubkey: taPub })) return;
          }
          if (await refuseFirmwareDeletion(res, signedEvent, req)) return;
          if (await firmwareLock.refuseRecordReference(res, signedEvent.tags, { req })) return;
        }
      }
    } else {
      return res.status(400).json({ success: false, error: `Unknown signAs value: ${signAs}` });
    }

    // Publish to local strfry via stdin import
    const eventJson = JSON.stringify(signedEvent);

    try {
      await new Promise((resolve, reject) => {
        const child = exec('strfry import', { timeout: 10000 }, (error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
        // strfry import may exit before it reads the event (where strfry isn't installed, the shell exits at once):
        // the write then fails with EPIPE, which with no listener would stop the server. Its exit, in the callback
        // above, is what reports; the stream's error is dropped (story graph-operations-first-slice #121).
        child.stdin.on('error', () => {});
        child.stdin.write(eventJson + '\n');
        child.stdin.end();
      });
    } catch (importError) {
      return answerFailure(res, importError, { label: 'publish import', status: 200, body: { success: false, error: 'The event could not be saved on this relay.' } });
    }

    console.log('Published event to strfry:', signedEvent.id?.slice(0, 16));

    // Brain-first authoring hook (ADR tapestries/0007): if this letter is one
    // of the instance's own tapestry elements, the brain learns it BEFORE we
    // respond (the story's flow-completion bar) — awaited on purpose. A hook
    // failure is reported alongside publish success, never conflated with it:
    // strfry has already accepted the letter and it cannot be unsent.
    const brainWrite = await maybeBrainWriteTapestry(signedEvent);

    return res.json({ success: true, event: signedEvent, ...(brainWrite ? { brainWrite } : {}) });

  } catch (error) {
    return answerFailure(res, error, { label: 'publish event', body: { success: false, error: 'The event could not be published.' } });
  }
}

module.exports = { handlePublishEvent };
