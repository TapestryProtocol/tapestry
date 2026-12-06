/**
 * The instance's publish policy: whether it sends its events to relays other than its own.
 *
 * Read in one place (ADR publish-switch/0001 § 1, after ADR event-tagging/0002 and ADR assistant-profile/0002). The
 * endpoint, every server-side publisher and, through GET /api/publish-policy, the browser's publish path answer from it,
 * so none can read it differently. In this order:
 *
 *   1. settings.json exists and can't be read or parsed, or isn't a JSON object
 *                                                          → local-only, source 'unreadable' (fail closed)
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

/**
 * How a saved direction runs under the policy (ADR publish-switch/0002 § 1). While local-only, `both` runs as `down`
 * and `up` doesn't run at all (`dir: null`): an upload-only stream or sync must not turn into a download nobody asked
 * for. `paused` says the direction was changed. The saved direction itself is never rewritten.
 * @param {'both'|'up'|'down'} dir
 * @param {boolean} localOnly
 * @returns {{ dir: 'both'|'up'|'down'|null, paused: boolean }}
 */
function directionUnderPolicy(dir, localOnly) {
  if (!localOnly || dir === 'down') return { dir, paused: false };
  if (dir === 'both') return { dir: 'down', paused: true };
  return { dir: null, paused: true };
}

// ADR publish-switch/0002 § 5: what the syncs and the kind-10040 routes say while local-only.
const LOCAL_ONLY_SYNC_NOTE = 'Ran download-only: this instance publishes to its own relay only.';
const LOCAL_ONLY_SYNC_SKIP = 'Not run: this instance publishes to its own relay only, so nothing is uploaded.';
const LOCAL_ONLY_10040_NOTE = "Sent to this instance's own relay only: it publishes to its own relay only.";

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

/**
 * The running router follows the switch with no other action (ADR publish-switch/0002 § 2): after the answer is sent,
 * re-apply its saved streams under the new policy. Not awaited, and a failure never undoes the saved choice.
 */
function reapplyRouter() {
  let routerConfig;
  try {
    routerConfig = require('../strfry/routerConfig');
  } catch (err) {
    console.error(`[publish-policy] router re-apply failed: ${err.message}`);
    return;
  }
  Promise.resolve()
    .then(() => routerConfig.applyPublishPolicy())
    .then((result) => console.log(`[publish-policy] router re-applied: ${result && result.applied}`))
    .catch((err) => console.error(`[publish-policy] router re-apply failed: ${err && err.message}`));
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
    res.json(policyAnswer());
    reapplyRouter();
    return undefined;
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

module.exports = {
  handleGetPublishPolicy,
  handlePutPublishPolicy,
  getPublishPolicy,
  isPublishLocalOnly,
  directionUnderPolicy,
  LOCAL_ONLY_SYNC_NOTE,
  LOCAL_ONLY_SYNC_SKIP,
  LOCAL_ONLY_10040_NOTE,
};
