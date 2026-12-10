'use strict';
/**
 * The conf and the server's environment (ADR graph-operations-first-slice/0071 Decisions 5 and 6, story 71 AC5, AC8,
 * AC9).
 *
 *   makeSecrets(random)   the Neo4j password and the session secret: 32 random bytes each, in hex
 *   confValues(run)       the values config/brainstorm.conf.from-checkout.example refers to
 *   renderConf(values)    the example rendered by tools/render-conf-template.js, run as a child whose environment holds
 *                         those values and nothing else; a refusal throws with the renderer's own message
 *   parseConf(text)       the conf's assignments, [[name, value]] in order; throws on any line that is not a comment, a
 *                         blank, an assignment or an `export` of a name, so the server's environment and the conf agree
 *   serverEnv(...)        the server's environment, built from nothing
 */

const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const EXAMPLE = path.join(ROOT, 'config', 'brainstorm.conf.from-checkout.example');
const RENDERER = path.join(ROOT, 'tools', 'render-conf-template.js');

/** Where nothing listens: the discard port on the machine itself. */
const NOWHERE = '127.0.0.1:9';

function makeSecrets(random) {
  return { neo4jPassword: Buffer.from(random(32)).toString('hex'), sessionSecret: Buffer.from(random(32)).toString('hex') };
}

/**
 * The values the example refers to.
 * @param {{ checkout, runDir, ports: { server, bolt, redis }, admins: string[], owner: string|null,
 *           assistant: { pubkey, npub }, secrets: { neo4jPassword, sessionSecret } }} run
 */
function confValues({ checkout, runDir, ports, admins, owner, assistant, secrets }) {
  const nip19 = require('nostr-tools/nip19');
  return {
    BRAINSTORM_MODULE_BASE_DIR: checkout.endsWith('/') ? checkout : `${checkout}/`,
    BRAINSTORM_BASE_DIR: path.join(runDir, 'data'),
    BRAINSTORM_LOG_DIR: path.join(runDir, 'logs'),
    NEO4J_BOLT_PORT: String(ports.bolt),
    REDIS_PORT: String(ports.redis),
    NEO4J_PASSWORD: secrets.neo4jPassword,
    SESSION_SECRET: secrets.sessionSecret,
    OWNER_PUBKEY: owner || 'unassigned',
    OWNER_NPUB: owner ? nip19.npubEncode(owner) : 'unassigned',
    ADMIN_PUBKEYS: admins.join(','),
    RELAY_PUBKEY: assistant.pubkey,
    RELAY_NPUB: assistant.npub,
  };
}

/** The example rendered with `values`. Throws with the renderer's message, which names variables and never values. */
function renderConf(values, { template = EXAMPLE, execPath = process.execPath } = {}) {
  const r = spawnSync(execPath, [RENDERER, template], { env: { ...values }, encoding: 'utf8', timeout: 30000 });
  if (r.status !== 0) {
    const said = String(r.stderr || '').trim().split('\n').filter(Boolean).pop() || `exit ${r.status}`;
    throw new Error(`the conf was not rendered: ${said}`);
  }
  return r.stdout;
}

const NAME = '[A-Za-z_][A-Za-z0-9_]*';
const ASSIGNMENT = new RegExp(`^(?:export\\s+)?(${NAME})=(.*)$`);
const EXPORT_ONLY = new RegExp(`^export\\s+${NAME}$`);

/** A value as bash reads it, for the shapes a rendered conf holds; null for any other shape. */
function valueOf(raw) {
  if (raw === '') return '';
  let m = /^"([^"$`\\]*)"$/.exec(raw);
  if (m) return m[1];
  m = /^'([^']*)'$/.exec(raw);
  if (m) return m[1];
  if (/^[A-Za-z0-9_.,:/@%+=-]+$/.test(raw)) return raw;
  return null;
}

/** The conf's assignments, [[name, value]], in order. Throws, naming the line's number alone, on any other line. */
function parseConf(text) {
  const out = [];
  String(text).split('\n').forEach((line, i) => {
    const t = line.trim();
    if (t === '' || t.startsWith('#') || EXPORT_ONLY.test(t)) return;
    const m = ASSIGNMENT.exec(t);
    const value = m ? valueOf(m[2]) : null;
    if (value === null) throw new Error(`the conf's line ${i + 1} is not an assignment the run can read; nothing was started from it`);
    out.push([m[1], value]);
  });
  return out;
}

/** The names the server gets beside PATH, LANG and the conf's (ADR 0071 Decision 6). */
const RUN_SETTINGS = Object.freeze([
  'BRAINSTORM_CONF_PATH', 'BRAINSTORM_ROUTER_CONFIG_PATH', 'TAPESTRY_LMDB_LEGACY_PATH', 'BRAINSTORM_SECURE_STORAGE_ENV', 'HOME',
  'CONTROL_PANEL_HOST', 'CONTROL_PANEL_PORT', 'TAPESTRY_LOCAL_TRUST', 'TAPESTRY_API_BASE', 'MEILI_URL', 'TMPDIR',
]);

/**
 * The server's environment, built from nothing: PATH and LANG from the caller, every assignment of the conf, and the
 * run's settings. TA_PUBKEY, TAPESTRY_SETTINGS_PATH, TAPESTRY_LMDB_PATH, TAPESTRY_BACKUPS_DIR and
 * TAPESTRY_SECURE_KEYS_DIR are never set, so each place is the one under the data folder.
 */
function serverEnv({ callerEnv, assignments, runDir, port }) {
  const env = {};
  for (const k of ['PATH', 'LANG']) if (typeof callerEnv[k] === 'string' && callerEnv[k] !== '') env[k] = callerEnv[k];
  for (const [k, v] of assignments) env[k] = v;
  Object.assign(env, {
    BRAINSTORM_CONF_PATH: path.join(runDir, 'brainstorm.conf'),
    BRAINSTORM_ROUTER_CONFIG_PATH: path.join(runDir, 'router', 'strfry-router-tapestry.config'),
    TAPESTRY_LMDB_LEGACY_PATH: path.join(runDir, 'home', '.tapestry', 'lmdb'),
    BRAINSTORM_SECURE_STORAGE_ENV: path.join(runDir, 'secure-storage.env'),
    HOME: path.join(runDir, 'home'),
    CONTROL_PANEL_HOST: '127.0.0.1',
    CONTROL_PANEL_PORT: String(port),
    TAPESTRY_LOCAL_TRUST: 'off',
    TAPESTRY_API_BASE: `http://127.0.0.1:${port}`,
    MEILI_URL: `http://${NOWHERE}`,
    TMPDIR: path.join(runDir, 'tmp'),
  });
  return env;
}

module.exports = { EXAMPLE, RENDERER, NOWHERE, RUN_SETTINGS, makeSecrets, confValues, renderConf, parseConf, serverEnv };
