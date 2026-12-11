'use strict';
/**
 * The measurement's environment (ADR graph-operations-first-slice/0091 Decision 6, step 2): every file it writes in one
 * scratch folder, Neo4j on the throwaway container's port, every other service dead, and the owner, admin and assistant
 * keys the test suites use. Nothing here names a path on any machine.
 *
 *   MEASURE_DIR        the scratch folder (default: <the system's temp folder>/list-misfits-measure)
 *   MEASURE_PORT       the container's bolt port on 127.0.0.1 (default 17978)
 *   MEASURE_CHECKOUT   the checkout whose code is measured (default: the one this script is in)
 *
 * It sets the process's environment before anything from the checkout is required, so require it first.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const DIR = path.resolve(process.env.MEASURE_DIR || path.join(os.tmpdir(), 'list-misfits-measure'));
const PORT = Number(process.env.MEASURE_PORT || 17978);
const ROOT = path.resolve(process.env.MEASURE_CHECKOUT || path.join(__dirname, '..', '..', '..'));
const OWNER = 'aa'.repeat(32);
const ADMIN = 'bb'.repeat(32);
const TA = 'dd'.repeat(32);
const DEAD = 'http://127.0.0.1:9';

fs.mkdirSync(DIR, { recursive: true });
const conf = path.join(DIR, 'brainstorm.conf');
fs.writeFileSync(conf, [
  `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"`,
  `export NEO4J_URI="bolt://127.0.0.1:${PORT}"`,
  'export NEO4J_USER="neo4j"',
  'export NEO4J_PASSWORD="none"',
  'export REDIS_HOST="127.0.0.1"',
  'export REDIS_PORT="9"',
  '',
].join('\n'));
fs.writeFileSync(path.join(DIR, 'settings.json'), JSON.stringify({ adminPubkeys: [ADMIN] }));
Object.assign(process.env, {
  BRAINSTORM_CONF_PATH: conf,
  TAPESTRY_SETTINGS_PATH: path.join(DIR, 'settings.json'),
  BRAINSTORM_BASE_DIR: DIR,
  TAPESTRY_LMDB_PATH: path.join(DIR, 'lmdb'),
  TAPESTRY_BACKUPS_DIR: path.join(DIR, 'backups'),
  BRAINSTORM_BASE_URL: DEAD,
  TAPESTRY_BASE: DEAD,
  MEILI_URL_HOST: DEAD,
  TA_PUBKEY: TA,
  NEO4J_URI: `bolt://127.0.0.1:${PORT}`,
  REDIS_HOST: '127.0.0.1',
  REDIS_PORT: '9',
  HOME: DIR,
});
delete process.env.TASK_QUEUE_ENABLED;

// The config loader's own lines, which say nothing about the measurement.
const say = console.log;
console.log = (...a) => { if (!/^(Reading config|Found |Using )/.test(String(a[0]))) say(...a); };

/** An operation called as the owner through the CLI's path, and what it leaves to run after its answer. */
async function call(group, name, raw, source = 'body') {
  const I = require(path.join(ROOT, 'src/operations/index.js'));
  const op = I.findOperation(group, name);
  if (!op) throw new Error(`no operation ${group} ${name} in ${ROOT}`);
  const r = await I.callOperation(op, raw, { via: 'cli', caller: { role: 'owner', pubkey: OWNER } }, { source });
  await I.runAfterAnswer(r.after, op);
  return r;
}

/** A Neo4j session runner on the container, rows as plain objects. */
function cypher() {
  const { getDriver, toJS } = require(path.join(ROOT, 'src/lib/neo4j-driver'));
  const driver = getDriver();
  const run = async (text, params = {}) => {
    const s = driver.session();
    try { return (await s.run(text, params)).records.map((r) => toJS(r.toObject())); } finally { await s.close(); }
  };
  return { run, close: () => driver.close() };
}

module.exports = { ROOT, DIR, PORT, OWNER, ADMIN, TA, call, cypher };
