'use strict';
/**
 * The read access of this brain, over HTTP (ADR security-auth-exposure/0012). src/lib/readAccess.js decides; these routes
 * only show it and save the owner's choice.
 *
 *   GET /api/read-access   { success, mode, source, leftPublicByUpgrade, leftPublicSince }. Owner-only in the route table,
 *                          which lets a genuinely local caller read it too.
 *   PUT /api/read-access   the owner's choice: a body of exactly { "mode": "private" } or { "mode": "public" }. Owner-only
 *                          in the route table. The only route that writes readAccess. Answers as GET does.
 */

const { getReadAccess, isMode } = require('../../lib/readAccess');
const { answerFailure } = require('../../lib/answer-failure');

const BAD_BODY = 'Send { "mode": "private" } or { "mode": "public" }.';
const UNREADABLE = "This instance's settings file can't be read, so nothing was changed.";

const answer = () => ({ success: true, ...getReadAccess() });

function handleGetReadAccess(req, res) {
  try {
    return res.json(answer());
  } catch (err) {
    return answerFailure(res, err, { label: 'read access', body: { success: false, error: "The read access can't be shown." } });
  }
}

function handlePutReadAccess(req, res) {
  try {
    const { body } = req;
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 || !isMode(body.mode)) {
      return res.status(400).json({ success: false, code: 'bad-request', error: BAD_BODY });
    }
    // updateOverrides would replace a file it can't read with this one key, losing every other setting.
    if (getReadAccess().source === 'unreadable') {
      return res.status(500).json({ success: false, code: 'settings-unreadable', error: UNREADABLE });
    }
    require('../../config/settings').updateOverrides({ readAccess: { mode: body.mode } });
    return res.json(answer());
  } catch (err) {
    return answerFailure(res, err, { label: 'read access change', body: { success: false, error: "The read access can't be changed." } });
  }
}

module.exports = { handleGetReadAccess, handlePutReadAccess };
