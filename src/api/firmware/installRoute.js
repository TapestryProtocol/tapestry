'use strict';
/**
 * POST /api/firmware/install, as both registrations pass it (src/api/normalize/index.js and src/api/firmware/index.js):
 * story graph-operations-first-slice #73, the answer to ADR graph-operations-first-slice/0070's open question.
 *
 * The install writes through requests the server hands to itself from loopback with no session (createInternalBridge
 * in src/firmware/install.js). With TAPESTRY_LOCAL_TRUST=off the central check refuses each of them, and the install
 * would answer success with nothing written. So while local trust is off the route refuses with a 409 before the
 * install starts. It runs in the handler's place, after the central check, so only the owner and an admin, who pass
 * that check, ever see it. With local trust on it hands the request to the install.
 *
 * The setting is read on each request, through src/lib/instance-access.js, as the central check reads it.
 *
 * An install leaves an installed-firmware list (story graph-operations-first-slice #110, ADR
 * graph-operations-first-slice/0110 Decision 7). The install answers into a stand-in response the route holds; once it
 * has answered success for both passes, the route runs lifecycle seed-firmware through the operations module, as the
 * caller, and adds `list` to the install's answer: { state: 'written' | 'unchanged', version, counts, change, note }.
 * A dry run or a single pass writes no list: `list` is { state: 'not-run', why }. An install that fails answers as it
 * did. When the list can't be written the route answers 500 list-not-written, holding the install's answer, since
 * firmware's own can't be told from the instance's until it is. The operations module is required on the first
 * install, not when this file loads.
 */

const { localTrustOn } = require('../../lib/instance-access');
const { answerFailure } = require('../../lib/answer-failure');
const { handleFirmwareInstall } = require('../../firmware/install');

const LOCAL_TRUST_OFF = 'Firmware was not installed. This route installs through calls the server makes to itself, which '
  + 'it accepts only while local trust is on, and local trust is off here (TAPESTRY_LOCAL_TRUST=off). Put firmware in '
  + 'with lifecycle seed-firmware instead. Nothing changed.';
const MIGRATION = 'lifecycle migrate --migration installed-firmware-list';

/** A response that keeps what the install answers: its status and body. */
function heldResponse() {
  return {
    statusCode: 200, body: undefined, answered: false, headersSent: false,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; this.answered = true; this.headersSent = true; return this; },
    send(body) { return this.json(body); },
    set() { return this; },
    setHeader() { return this; },
  };
}

/**
 * Why no list is written for this body, or null when the install runs both passes for real. The flags are read as
 * handleFirmwareInstall reads them, defaults and truthiness alike, so whatever the install takes for a dry run or a
 * single pass writes no list (review round 1, finding 4).
 */
function notRun(body) {
  const { pass1 = true, pass2 = true, dryRun = false } = body && typeof body === 'object' ? body : {};
  if (dryRun) return 'A dry run changes nothing, so no installed-firmware list was written.';
  if (!pass1 || !pass2) return `The install didn't run both passes, so no installed-firmware list was written. Run both, or ${MIGRATION}.`;
  return null;
}

/** The list-not-written answer's words, with why the list wasn't written. */
function notWritten(why) {
  return `Firmware was installed, but its installed-firmware list wasn't written: ${String(why).replace(/\.$/, '')}. Until it is, firmware's own nodes can't be told from the instance's. Run ${MIGRATION}.`;
}

/** Run `after` once the response has finished or closed, as the operations routes do. */
function afterResponse(res, after, op, runAfterAnswer) {
  if (!after || !after.length) return;
  let ran = false;
  const go = () => { if (ran) return; ran = true; runAfterAnswer(after, op); };
  if (res.writableFinished || res.destroyed) { go(); return; }
  res.on('finish', go);
  res.on('close', go);
}

async function firmwareInstallRoute(req, res) {
  if (!localTrustOn()) {
    return res.status(409).json({ success: false, code: 'local-trust-off', error: LOCAL_TRUST_OFF });
  }
  const held = heldResponse();
  await handleFirmwareInstall(req, held);
  const install = held.body;
  if (held.statusCode >= 400 || !install || install.success !== true) return res.status(held.statusCode).json(install);

  const why = notRun(req.body);
  if (why) return res.status(held.statusCode).json({ ...install, list: { state: 'not-run', why } });

  const { findOperation, callOperation, runAfterAnswer } = require('../../operations');
  const { callerOf } = require('../../operations/http');
  const op = findOperation('lifecycle', 'seed-firmware');
  let answer;
  try {
    answer = op ? await callOperation(op, {}, { via: 'http', caller: callerOf(req) }, { source: 'body' })
      : { status: 500, body: { success: false, error: 'lifecycle seed-firmware isn\'t among the operations' }, after: [] };
  } catch (err) {
    // A throw's words stay in the server's log (ADR security-auth-exposure/0008): the answer is a fixed sentence.
    answerFailure(res, err, { label: 'firmware install list', body: { success: false, code: 'list-not-written', error: notWritten('lifecycle seed-firmware failed'), install } });
    return undefined;
  }
  const body = answer.body || {};
  if (answer.status !== 200 || body.success !== true) {
    res.status(500).json({ success: false, code: 'list-not-written', error: notWritten(body.error || `seed-firmware answered ${answer.status}`), install });
  } else {
    const d = body.data || {};
    res.status(held.statusCode).json({ ...install, list: { state: d.change ? 'written' : 'unchanged', version: d.version, counts: d.counts, change: d.change, note: d.note } });
  }
  afterResponse(res, answer.after, op, runAfterAnswer);
  return undefined;
}

module.exports = { firmwareInstallRoute };
