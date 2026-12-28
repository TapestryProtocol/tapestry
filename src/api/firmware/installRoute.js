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
 * install, not when this file loads. When seed-firmware's commit can't be confirmed, here or with keepFirmwareEdits,
 * the route answers 500 outcome-unknown, seed-firmware's own code, in words that say the write may or may not be saved.
 *
 * The install stops for firmware edits (story firmware-safety-switch #1, ADR firmware-safety-switch/0001 Decision 2).
 * Before it starts, the route reads the edits the older install would undo (src/operations/catalog/lifecycle/_edits.js):
 * nodes and relationships seed-firmware keeps that a graph operation's change entry names. Two inputs, each a boolean
 * when given and never both true, else 400 bad-request:
 *   undoFirmwareEdits  run the install anyway, as it ran before; the answer gains nothing
 *   keepFirmwareEdits  with edits, skip the older install and run seed-firmware alone, which keeps them: 200
 *                      { success, skipped: 'firmware-edits', note, edits, list }. The boot install sends it.
 * With edits and neither input, a run that writes (anything but a dry run, a single pass included) answers 409
 * firmware-edited with the edits and words saying how to go ahead, and writes nothing. A dry run runs as before and adds
 * the edits. With no edits every answer is as before. Edits that can't be read answer 500 edits-unreadable, and nothing
 * runs: a reinstall never goes ahead blind. Local trust off still refuses first.
 *
 * On firmware v2 the route answers 409 not-v1 and nothing runs: this install would put firmware v1 beside it.
 */

const { localTrustOn } = require('../../lib/instance-access');
const { answerFailure } = require('../../lib/answer-failure');
const installedFirmware = require('../../lib/installedFirmware');
const { NOT_ON_V2, handleFirmwareInstall } = require('../../firmware/install');

const LOCAL_TRUST_OFF = 'Firmware was not installed. This route installs through calls the server makes to itself, which '
  + 'it accepts only while local trust is on, and local trust is off here (TAPESTRY_LOCAL_TRUST=off). Put firmware in '
  + 'with lifecycle seed-firmware instead. Nothing changed.';
const MIGRATION = 'lifecycle migrate --migration installed-firmware-list';
const BAD_INPUT = 'Firmware was not installed: undoFirmwareEdits and keepFirmwareEdits are each true or false when '
  + 'given, and not both true. Nothing changed.';
const EDITS_UNREADABLE = "Firmware wasn't installed: whether the graph holds firmware edits couldn't be read. Nothing changed.";
const KEPT_NOTE = "The graph holds firmware edits someone made, so the older install didn't run: lifecycle seed-firmware "
  + 'ran alone, which installs firmware and keeps them.';
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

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

/** The 409 firmware-edited answer's words, with the edits' counts. */
function editedWords(edits) {
  return `Firmware wasn't reinstalled: the graph holds ${plural(edits.count, 'firmware edit', 'firmware edits')} someone made `
    + `(${plural(edits.nodes, 'node', 'nodes')}, ${plural(edits.relationships, 'relationship', 'relationships')}), which the older `
    + 'install would undo. To install firmware and keep them, run lifecycle seed-firmware. To bring them back in line with '
    + 'firmware first, run lifecycle seed-firmware with take (the nodes to bring back) or takeAll. To reinstall and undo '
    + 'them, send undoFirmwareEdits: true. Nothing changed.';
}

/** The two inputs, or { bad: true } when either isn't a boolean or both are true. */
function editInputs(body) {
  const b = body && typeof body === 'object' ? body : {};
  const { undoFirmwareEdits: undo, keepFirmwareEdits: keep } = b;
  if ((undo !== undefined && typeof undo !== 'boolean') || (keep !== undefined && typeof keep !== 'boolean')) return { bad: true };
  if (undo === true && keep === true) return { bad: true };
  return { undo: undo === true, keep: keep === true };
}

/** The list-not-written answer's words, with why the list wasn't written. */
function notWritten(why) {
  return `Firmware was installed, but its installed-firmware list wasn't written: ${String(why).replace(/\.$/, '')}. Until it is, firmware's own nodes can't be told from the instance's. Run ${MIGRATION}.`;
}

/** Whether seed-firmware answered that its commit can't be confirmed: what it wrote may or may not be saved. */
const unconfirmed = (body) => body.code === 'outcome-unknown';
const RUN_AGAIN = 'Running lifecycle seed-firmware again is safe: it leaves what is already installed as it is.';
/** The words then, for the list after an install, and for seed-firmware run alone to keep the edits. */
const listUnconfirmed = (words) => `Firmware was installed, but whether its installed-firmware list was written isn't known. ${words} ${RUN_AGAIN}`;
const keptUnconfirmed = (words) => 'The graph holds firmware edits, so lifecycle seed-firmware ran alone to keep them, and whether '
  + `it installed firmware isn't known. ${words} ${RUN_AGAIN}`;

/** Run `after` once the response has finished or closed, as the operations routes do. */
function afterResponse(res, after, op, runAfterAnswer) {
  if (!after || !after.length) return;
  let ran = false;
  const go = () => { if (ran) return; ran = true; runAfterAnswer(after, op); };
  if (res.writableFinished || res.destroyed) { go(); return; }
  res.on('finish', go);
  res.on('close', go);
}

/** lifecycle seed-firmware, run through the operations module as the caller → { op, answer, runAfterAnswer }. */
async function seedFirmware(req) {
  const { findOperation, callOperation, runAfterAnswer } = require('../../operations');
  const { callerOf } = require('../../operations/http');
  const op = findOperation('lifecycle', 'seed-firmware');
  const answer = op ? await callOperation(op, {}, { via: 'http', caller: callerOf(req) }, { source: 'body' })
    : { status: 500, body: { success: false, error: 'lifecycle seed-firmware isn\'t among the operations' }, after: [] };
  return { op, answer, runAfterAnswer };
}

/** The list part of an answer from seed-firmware's 200. */
function listOf(body) {
  const d = body.data || {};
  return { state: d.change ? 'written' : 'unchanged', version: d.version, counts: d.counts, change: d.change, note: d.note };
}

/** With edits, keepFirmwareEdits: seed-firmware alone, which keeps them; the older install doesn't run. */
async function keepEdits(req, res, edits) {
  let run;
  try {
    run = await seedFirmware(req);
  } catch (err) {
    answerFailure(res, err, { label: 'firmware install keep edits', body: { success: false, code: 'list-not-written', error: keptNotWritten('lifecycle seed-firmware failed'), edits } });
    return undefined;
  } finally {
    installedFirmware.invalidate();
  }
  const { op, answer, runAfterAnswer } = run;
  const body = answer.body || {};
  if (unconfirmed(body)) {
    res.status(500).json({ success: false, code: body.code, error: keptUnconfirmed(body.error), edits });
  } else if (answer.status !== 200 || body.success !== true) {
    res.status(500).json({ success: false, code: 'list-not-written', error: keptNotWritten(body.error || `seed-firmware answered ${answer.status}`), edits });
  } else {
    res.status(200).json({ success: true, skipped: 'firmware-edits', note: KEPT_NOTE, edits, list: listOf(body) });
  }
  afterResponse(res, answer.after, op, runAfterAnswer);
  return undefined;
}

/** The words when seed-firmware, run alone to keep the edits, didn't install. */
function keptNotWritten(why) {
  return `Firmware wasn't installed: the graph holds firmware edits, so the older install didn't run, and lifecycle seed-firmware, run alone to keep them, didn't finish: ${String(why).replace(/\.$/, '')}. Run lifecycle seed-firmware.`;
}

async function firmwareInstallRoute(req, res) {
  if (installedFirmware.isV2()) return res.status(409).json({ success: false, code: 'not-v1', error: NOT_ON_V2 });
  if (!localTrustOn()) {
    return res.status(409).json({ success: false, code: 'local-trust-off', error: LOCAL_TRUST_OFF });
  }
  const inputs = editInputs(req.body);
  if (inputs.bad) return res.status(400).json({ success: false, code: 'bad-request', error: BAD_INPUT });

  let edits;
  try {
    const { readFirmwareEdits } = require('../../operations/catalog/lifecycle/_edits');
    const graph = require('../../operations/graph');
    edits = await readFirmwareEdits((cypher, params) => graph.read(cypher, params));
  } catch (err) {
    // A throw's words stay in the server's log (ADR security-auth-exposure/0008): the answer is a fixed sentence.
    answerFailure(res, err, { label: 'firmware install edits', body: { success: false, code: 'edits-unreadable', error: EDITS_UNREADABLE } });
    return undefined;
  }
  const edited = !!edits && edits.count > 0;
  const { dryRun = false } = req.body && typeof req.body === 'object' ? req.body : {};
  if (edited && !inputs.undo && !dryRun) {
    if (inputs.keep) return keepEdits(req, res, edits);
    return res.status(409).json({ success: false, code: 'firmware-edited', error: editedWords(edits), edits });
  }

  const held = heldResponse();
  try {
    await handleFirmwareInstall(req, held);
    const install = held.body;
    if (held.statusCode >= 400 || !install || install.success !== true) return res.status(held.statusCode).json(install);

    const why = notRun(req.body);
    if (why) return res.status(held.statusCode).json({ ...install, list: { state: 'not-run', why }, ...(dryRun && edited ? { edits } : {}) });

    let run;
    try {
      run = await seedFirmware(req);
    } catch (err) {
      // A throw's words stay in the server's log (ADR security-auth-exposure/0008): the answer is a fixed sentence.
      answerFailure(res, err, { label: 'firmware install list', body: { success: false, code: 'list-not-written', error: notWritten('lifecycle seed-firmware failed'), install } });
      return undefined;
    }
    const { op, answer, runAfterAnswer } = run;
    const body = answer.body || {};
    if (unconfirmed(body)) {
      res.status(500).json({ success: false, code: body.code, error: listUnconfirmed(body.error), install });
    } else if (answer.status !== 200 || body.success !== true) {
      res.status(500).json({ success: false, code: 'list-not-written', error: notWritten(body.error || `seed-firmware answered ${answer.status}`), install });
    } else {
      res.status(held.statusCode).json({ ...install, list: listOf(body) });
    }
    afterResponse(res, answer.after, op, runAfterAnswer);
    return undefined;
  } finally {
    installedFirmware.invalidate();
  }
}

module.exports = { firmwareInstallRoute };
