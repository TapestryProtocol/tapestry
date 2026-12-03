/**
 * The instance's publish policy: whether it sends its events to relays other than its own.
 *
 * Read in one place (ADR publish-switch/0001 § 1, after ADR event-tagging/0002 and ADR assistant-profile/0002). The
 * endpoint, every server-side publisher and, through GET /api/publish-policy, the browser's publish path answer from it,
 * so none can read it differently. In this order:
 *
 *   1. settings.json exists and can't be read or parsed   → local-only, source 'unreadable' (fail closed)
 *   2. settings.json holds publishPolicy.allowExternalPublish as a boolean, the owner's switch
 *                                                          → !value, source 'owner'
 *   3. process.env.BRAINSTORM_PUBLISH_LOCAL_ONLY is defined → === 'true', source 'configuration'
 *   4. brainstorm.conf has the line                        → === 'true', source 'configuration'
 *   5. otherwise                                           → publish outside, source 'default'
 *
 * Only the exact string 'true' engages the guard in rows 3-4, and an explicitly-set empty string counts as present.
 * The operator's value (rows 3-4) is the starting point; once the owner uses the switch, theirs wins.
 *
 * Every read goes to the files, so a change reaches the next publish with no restart.
 */

/** The owner's stored choice: true, false, or null when it isn't set (or isn't a boolean). Throws on a corrupt file. */
function readOwnerChoice() {
  const overrides = require('../../config/settings').getOverridesStrict();
  const policy = overrides && overrides.publishPolicy;
  if (!policy || typeof policy !== 'object' || Array.isArray(policy)) return null;
  return typeof policy.allowExternalPublish === 'boolean' ? policy.allowExternalPublish : null;
}

/** @returns {{ localOnly: boolean, source: 'unreadable'|'owner'|'configuration'|'default' }} */
function getPublishPolicy() {
  let owner;
  try {
    owner = readOwnerChoice();
  } catch {
    return { localOnly: true, source: 'unreadable' };
  }
  if (owner !== null) return { localOnly: !owner, source: 'owner' };
  const fromEnv = process.env.BRAINSTORM_PUBLISH_LOCAL_ONLY;
  if (fromEnv !== undefined) return { localOnly: fromEnv === 'true', source: 'configuration' };
  const { getConfigFromFile } = require('../../utils/config');
  const fromConf = getConfigFromFile('BRAINSTORM_PUBLISH_LOCAL_ONLY', null);
  if (fromConf !== null) return { localOnly: fromConf === 'true', source: 'configuration' };
  return { localOnly: false, source: 'default' };
}

function isPublishLocalOnly() {
  return getPublishPolicy().localOnly;
}

function policyAnswer() {
  const { localOnly, source } = getPublishPolicy();
  return { success: true, allowExternalPublish: !localOnly, source };
}

/**
 * GET /api/publish-policy — public. { success, allowExternalPublish, source }.
 */
function handleGetPublishPolicy(req, res) {
  try {
    return res.json(policyAnswer());
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

const BAD_BODY = 'Send { "allowExternalPublish": true } or { "allowExternalPublish": false }.';

/**
 * PUT /api/publish-policy — owner-only in the route table (the owner and direct-local callers), ADR § 2.
 * Body exactly { allowExternalPublish: <boolean> }. The only route that writes publishPolicy.
 */
function handlePutPublishPolicy(req, res) {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)
      || Object.keys(body).length !== 1 || typeof body.allowExternalPublish !== 'boolean') {
      return res.status(400).json({ success: false, code: 'bad-request', error: BAD_BODY });
    }
    const settings = require('../../config/settings');
    try {
      settings.getOverridesStrict();
    } catch {
      // updateOverrides would replace a corrupt file with this one key, losing every other override.
      return res.status(500).json({ success: false, code: 'settings-unreadable', error: "This instance's settings file can't be read, so nothing was changed." });
    }
    settings.updateOverrides({ publishPolicy: { allowExternalPublish: body.allowExternalPublish } });
    return res.json(policyAnswer());
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

module.exports = { handleGetPublishPolicy, handlePutPublishPolicy, getPublishPolicy, isPublishLocalOnly };
