'use strict';
/**
 * The read access of this brain, over HTTP (ADR security-auth-exposure/0012). src/lib/readAccess.js decides; these routes
 * only show it and save the owner's choice.
 *
 *   GET /api/read-access   { success, mode, source, leftPublicByUpgrade, leftPublicSince }. For the owner and
 *                          admins in the route table (ADR security-auth-exposure/0015), which lets a genuinely local
 *                          caller read it too.
 *   PUT /api/read-access   the owner's choice: a body of exactly { "mode": "private" } or { "mode": "public" }. Owner-only
 *                          in the route table, so a direct-local caller can save one as the owner can. While the settings
 *                          file can't be read, `private` is still saved, since the record holds it, and `public` is
 *                          refused. The only route that writes readAccess. Answers as GET does, or with a
 *                          500: the status says whether the choice was saved, and `mode` in the body says what is in force.
 *   GET /api/read-access/check   whether this caller may read: 204 with no body, or the closed answer's 401. Public in the
 *                          route table, since it answers about the caller only. Never a redirect.
 */

const { getReadAccess, isMode, mayRead, saveOwnerChoice } = require('../../lib/readAccess');
const { answerClosed } = require('../../middleware/readAccessGate');
const { answerFailure, logFailure } = require('../../lib/answer-failure');

const BAD_BODY = 'Send { "mode": "private" } or { "mode": "public" }.';
const UNREADABLE = "This instance's settings file can't be read, so nothing was changed.";
const NOT_SAVED = "The read access can't be changed.";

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
    const { saved, error, unreadable } = saveOwnerChoice(body.mode);
    if (error) logFailure('read access change', error);
    if (saved) return res.json(answer());
    const why = unreadable ? { code: 'settings-unreadable', error: UNREADABLE } : { code: 'not-saved', error: NOT_SAVED };
    return res.status(500).json({ ...answer(), success: false, ...why });
  } catch (err) {
    return answerFailure(res, err, { label: 'read access change', body: { success: false, error: NOT_SAVED } });
  }
}

function handleCheckReadAccess(req, res) {
  if (!mayRead(req)) return answerClosed(res);
  res.setHeader('Cache-Control', 'no-store');
  return res.status(204).end();
}

module.exports = { handleGetReadAccess, handlePutReadAccess, handleCheckReadAccess };
