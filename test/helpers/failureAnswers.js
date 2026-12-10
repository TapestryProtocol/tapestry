'use strict';
/**
 * Shared by story security-auth-exposure #14's suites (a failure answer is a fixed sentence; ADR
 * security-auth-exposure/0008): the people, the markers, a throwaway instance folder, the runtime walk's child
 * (test/helpers/failureWalkChild.js) and what counts as a trace of a failure in an answer or a log.
 *
 *   people()             the signed-in person and the owner, each with a Tapestry Assistant: { SIGNED_IN, OWNER }
 *   marker()             { core, text }: a random marker; `text` adds shell characters, `core` is what is searched for
 *   instance(people)     a temp folder with a conf naming the owner: { dir, conf, env } where env is what a child gets
 *   runWalk(scenario)    run the child with this scenario (see failureWalkChild.js); resolves { status, stderr, data }
 *   traces(text, core)   what of a failure a text holds: the marker, Node's "Command failed", a stack frame
 *   CONF_READ            the stand-in rule that answers the conf reader's `source` fallback with nothing, so a read of
 *                        a key the conf lacks is not taken for a route reaching a child process
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const CHILD = path.join(ROOT, 'test/helpers/failureWalkChild.js');
const nostr = require(path.join(ROOT, 'node_modules/nostr-tools'));

function person() {
  const sk = nostr.generateSecretKey();
  const pubkey = nostr.getPublicKey(sk);
  const ask = nostr.generateSecretKey();
  const apk = nostr.getPublicKey(ask);
  return {
    pubkey,
    npub: nostr.nip19.npubEncode(pubkey),
    secret: Buffer.from(sk).toString('hex'),
    assistant: { privkey: Buffer.from(ask).toString('hex'), pubkey: apk, npub: nostr.nip19.npubEncode(apk), nsec: nostr.nip19.nsecEncode(ask) },
  };
}

function people() {
  return { SIGNED_IN: person(), OWNER: person() };
}

function marker() {
  const core = `Mk${crypto.randomBytes(10).toString('hex')}`;
  return { core, text: `${core} $HOME;|&'"\`<>` };
}

const EVENT_ID = 'e7'.repeat(32);

function instance(who) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'failure-answers-'));
  const conf = path.join(dir, 'brainstorm.conf');
  fs.mkdirSync(path.join(dir, 'log'), { recursive: true });
  fs.writeFileSync(conf, [
    `export BRAINSTORM_OWNER_PUBKEY="${who.OWNER.pubkey}"`,
    'export NEO4J_URI="bolt://fa-neo4j.invalid:7687"',
    'export NEO4J_USER="neo4j"',
    'export NEO4J_PASSWORD="fa-not-a-secret"',
    `export BRAINSTORM_LOG_DIR="${path.join(dir, 'log')}"`,
    `export BRAINSTORM_BASE_DIR="${dir}"`,
    `export BRAINSTORM_MODULE_BASE_DIR="${ROOT}/"`,
    `export BRAINSTORM_MODULE_MANAGE_DIR="${path.join(ROOT, 'src/manage')}"`,
    'export BRAINSTORM_RELAY_URL="wss://fa-relay.invalid"',
    'export STRFRY_DOMAIN="fa-relay.invalid"',
    'export BRAINSTORM_PUBLIC_INSTANCE="false"',
    '',
  ].join('\n'));
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(NEO4J_|TASK_QUEUE_ENABLED$|BRAINSTORM_|TAPESTRY_)/.test(k)) delete env[k];
  Object.assign(env, {
    HOME: dir,
    NODE_ENV: 'production',
    BRAINSTORM_CONF_PATH: conf,
    BRAINSTORM_BASE_DIR: dir,
    BRAINSTORM_LOG_DIR: path.join(dir, 'log'),
    TAPESTRY_SETTINGS_PATH: path.join(dir, 'settings.json'),
    TAPESTRY_LMDB_PATH: path.join(dir, 'lmdb'),
    TAPESTRY_LMDB_LEGACY_PATH: path.join(dir, 'legacy-lmdb'),
  });
  return { dir, conf, env };
}

const CONF_READ = { match: 'source "\\$1"', stdout: '\n' };

/** Run the walk child with this scenario; { status, stderr, data }. */
function runWalk(scenario, { timeoutMs = 300000 } = {}) {
  const inst = scenario.instance || instance(scenario.people);
  const file = path.join(inst.dir, `scenario-${crypto.randomBytes(4).toString('hex')}.json`);
  const out = `${file}.out.json`;
  const { instance: _i, ...rest } = scenario;
  void _i;
  fs.writeFileSync(file, JSON.stringify({ eventId: EVENT_ID, ...rest, out, dir: inst.dir }));
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [CHILD, file], { cwd: ROOT, env: inst.env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (d) => { stderr += d; });
    child.stdout.on('data', () => {});
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.on('close', (status) => {
      clearTimeout(timer);
      let data = null;
      try { data = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* reported by the caller */ }
      resolve({ status, stderr, data, dir: inst.dir });
    });
  });
}

const STACK_FRAME = /\bat\s+(?:[\w$.<>\[\] ]+\s+\()?(?:\/|file:|node:)[^\s)'"]*:\d+:\d+/;

/** What of a failure a text holds; [] when it holds none. */
function traces(text, core) {
  const t = String(text || '');
  const found = [];
  if (core && t.includes(core)) found.push('the marker');
  if (t.includes('Command failed')) found.push("Node's \"Command failed\"");
  if (STACK_FRAME.test(t) || STACK_FRAME.test(t.replace(/\\n/g, '\n'))) found.push('a stack frame');
  return found;
}

function cleanUp(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ }
}

module.exports = { people, marker, instance, runWalk, traces, cleanUp, CONF_READ, EVENT_ID, ROOT };
