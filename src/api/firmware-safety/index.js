'use strict';
/**
 * The owner's firmware safety switch (ADR firmware-safety-switch/0002 § 1).
 *
 * With safety on, which is the default, the graph operations keep firmware's own concepts, memberships, set links and
 * nodes locked. With safety off, everyone who can write may change them, except for a load-bearing few that need
 * `acceptBreaking` (src/operations/catalog/graph/_firmwareSafety.js).
 *
 * The owner's choice is kept in settings.json as firmwareSafety: { on: <boolean> }, after the publish switch's pattern
 * (ADR publish-switch/0001). Read on every call, with no cache, so a flip reaches the next graph operation with no
 * restart:
 *
 *   1. settings.json exists and can't be read or parsed, or isn't a JSON object → on, source 'unreadable' (fail safe)
 *   2. firmwareSafety is an object whose `on` is a boolean, the owner's switch  → that value, source 'owner'
 *   3. otherwise (no key, or a malformed one)                                     → on, source 'default'
 *
 * There is no environment or brainstorm.conf layer. Safety is off only when firmwareSafety.on === false.
 */

const { answerFailure } = require('../../lib/answer-failure');

/** @returns {{ on: boolean, source: 'unreadable'|'owner'|'default' }} */
function readFirmwareSafety() {
  let overrides;
  try {
    overrides = require('../../config/settings').getOverridesStrict();
  } catch {
    return { on: true, source: 'unreadable' };
  }
  const choice = overrides && overrides.firmwareSafety;
  if (choice && typeof choice === 'object' && !Array.isArray(choice) && typeof choice.on === 'boolean') {
    return { on: choice.on, source: 'owner' };
  }
  return { on: true, source: 'default' };
}

function isFirmwareSafetyOn() {
  return readFirmwareSafety().on;
}

function safetyAnswer() {
  const { on, source } = readFirmwareSafety();
  return { success: true, on, source };
}

/**
 * GET /api/firmware-safety — an owner read in the route table (the owner, admins and direct-local callers).
 * { success, on, source }.
 */
function handleGetFirmwareSafety(req, res) {
  try {
    return res.json(safetyAnswer());
  } catch (err) {
    return answerFailure(res, err, { label: 'firmware safety read', body: { success: false, error: 'Firmware safety could not be read.' } });
  }
}

const BAD_BODY = 'Send { "on": true } or { "on": false }.';

/**
 * PUT /api/firmware-safety — owner-only in the route table (the owner and direct-local callers), ADR § 1.
 * Body exactly { on: <boolean> }. The only route that writes firmwareSafety. Nothing reacts to it: every lock reads
 * the switch fresh.
 */
function handlePutFirmwareSafety(req, res) {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)
      || Object.keys(body).length !== 1 || typeof body.on !== 'boolean') {
      return res.status(400).json({ success: false, code: 'bad-request', error: BAD_BODY });
    }
    const settings = require('../../config/settings');
    try {
      settings.getOverridesStrict();
    } catch {
      // updateOverrides would replace a corrupt file with this one key, losing every other override.
      return res.status(500).json({ success: false, code: 'settings-unreadable', error: "This instance's settings file can't be read, so nothing was changed." });
    }
    settings.updateOverrides({ firmwareSafety: { on: body.on } });
    return res.json(safetyAnswer());
  } catch (err) {
    return answerFailure(res, err, { label: 'firmware safety change', body: { success: false, error: 'Firmware safety could not be changed.' } });
  }
}

module.exports = {
  readFirmwareSafety,
  isFirmwareSafetyOn,
  handleGetFirmwareSafety,
  handlePutFirmwareSafety,
  BAD_BODY,
};
