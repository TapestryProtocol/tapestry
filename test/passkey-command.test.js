'use strict';
/**
 * The host's passkey command, bin/passkey-link.js (story security-auth-exposure #35 AC-12, ADR security-auth-exposure/0016
 * Decisions 4 and 7): run as a program beside a running app on the same data folder.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const { startBuiltApp, makePerson } = require('./helpers/builtApp');
const { createDevice } = require('./helpers/passkeyDevice');
const { createStore } = require('../src/lib/passkeys/store');

const COMMAND = path.resolve(__dirname, '..', 'bin/passkey-link.js');
const NAME = 'brain.example.com';
const HERE = `https://${NAME}`;
const NL = String.fromCharCode(10);
const LINK = /https:\/\/brain\.example\.com\/sign-in#setup=([A-Za-z0-9_-]{43})/;

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);
function same(got, want, msg) { assert(show(got) === show(want), `${msg}: got ${show(got)}, want ${show(want)}`); }

const owner = makePerson();

/** A data folder and a conf file, and the command run on them. */
async function inPlace(fn) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'passkey-command-'));
  const data = path.join(root, 'data');
  fs.mkdirSync(data);
  const conf = path.join(root, 'brainstorm.conf');
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY="${owner.pubkey}"${NL}`);
  const command = (args = [], more = {}) => new Promise((resolve) => {
    const env = { ...process.env, HOME: root, BRAINSTORM_BASE_DIR: data, BRAINSTORM_CONF_PATH: conf, TAPESTRY_PASSKEYS: 'on', DOMAIN_NAME: NAME, ...more };
    if (!('BRAINSTORM_OWNER_PUBKEY' in more)) delete env.BRAINSTORM_OWNER_PUBKEY;
    const child = spawn(process.execPath, [COMMAND, ...args], { env });
    const r = { out: '', err: '' };
    child.stdout.on('data', (c) => { r.out += c; });
    child.stderr.on('data', (c) => { r.err += c; });
    child.on('close', (code) => resolve({ ...r, code }));
  });
  const store = createStore({ dir: path.join(data, 'passkeys') });
  const save = (id, more = {}) => store.add({
    id, publicKey: 'a', counter: 0, address: HERE, owner: owner.pubkey, handle: 'h', synced: true, keptIn: 'platform', transports: [], link: `link:${id}`, by: null, ...more,
  });
  try { await fn({ root, data, conf, command, store, save }); } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

test('it prints a link that the running app takes, and a removal the running app follows', () => inPlace(async ({ data, command }) => {
  const app = await startBuiltApp({
    readAccess: 'private', data, conf: [`export BRAINSTORM_OWNER_PUBKEY="${owner.pubkey}"`], env: { TAPESTRY_PASSKEYS: 'on', DOMAIN_NAME: NAME },
  });
  try {
    const made = await command();
    same([made.code, made.err], [0, ''], 'the command ends well');
    const [, secret] = LINK.exec(made.out) || [];
    assert(secret, `it prints the link; got ${made.out}`);
    assert(/15 minutes/.test(made.out) && /once/.test(made.out), `it says how long and how often it works; got ${made.out}`);
    assert(!/Reading config|BRAINSTORM_OWNER_PUBKEY/.test(made.out), 'it prints nothing of how it read its settings');
    assert(!fs.readFileSync(path.join(data, 'passkeys/link.json'), 'utf8').includes(secret), 'the file holds no secret');

    const post = (p, body, cookie) => app.ask({ method: 'POST', path: `/api/auth/passkey${p}`, body, cookie });
    const first = await post('/setup/options', { secret });
    const done = await post('/setup', { secret, answer: createDevice().create(first.json.options, { origin: HERE }) }, first.cookie);
    same(done.json, { success: true, passkey: 1 }, 'the app takes it');
    const list = () => app.ask({ path: '/api/auth/passkey/list', cookie: done.cookie });
    same((await list()).json.passkeys.length, 1, 'control: the session stands');

    const removed = await command(['--remove', '1']);
    same([removed.code, removed.err], [0, ''], 'the removal ends well');
    same((await list()).status, 401, 'the session it opened has ended');
    const events = fs.readFileSync(path.join(data, 'passkeys/audit.log'), 'utf8').trim().split(NL).map((l) => JSON.parse(l)).map((l) => [l.event, l.passkey, l.reason]);
    same(events, [['link-made', undefined, 'by-host'], ['added', 1, 'by-link'], ['removed', 1, 'by-host']], 'the audit lines');
  } finally { await app.stop(); }
}));

test('--minutes sets how long the link lasts, up to an hour', () => inPlace(async ({ data, command }) => {
  assert(/for 40 minutes/.test((await command(['--minutes', '40'])).out), 'it says 40 minutes');
  const left = Date.parse(JSON.parse(fs.readFileSync(path.join(data, 'passkeys/link.json'), 'utf8')).expires) - Date.now();
  assert(left > 38 * 60000 && left <= 40 * 60000, `it lasts 40 minutes; got ${left}`);
  for (const wrong of ['0', '61', '1.5', 'x', '']) {
    const r = await command(['--minutes', wrong]);
    assert(r.code === 2 && !LINK.test(r.out), `${show(wrong)} is refused; got ${show(r)}`);
  }
}));

test('while passkeys can\'t work it prints no link, makes no file, and says what to change', () => inPlace(async ({ data, conf, command }) => {
  const cases = [[{ TAPESTRY_PASSKEYS: '' }, /TAPESTRY_PASSKEYS/], [{ TAPESTRY_PASSKEYS: 'off' }, /TAPESTRY_PASSKEYS/], [{ DOMAIN_NAME: '' }, /DOMAIN_NAME/], [{ DOMAIN_NAME: '192.0.2.1' }, /DOMAIN_NAME/]];
  for (const [env, says] of cases) {
    const r = await command([], env);
    assert(r.code === 1 && r.out === '' && says.test(r.err), `${show(env)}: got ${show(r)}`);
  }
  fs.writeFileSync(conf, '');
  const r = await command();
  assert(r.code === 1 && r.out === '' && /owner/.test(r.err), `with no owner: got ${show(r)}`);
  assert(!fs.existsSync(path.join(data, 'passkeys')), 'no file is made');
}));

test('--list and --remove work with the setting off, and say which passkeys count', () => inPlace(async ({ command, store, save }) => {
  const off = { TAPESTRY_PASSKEYS: 'off' };
  assert(/no passkeys/i.test((await command(['--list'], off)).out), 'an empty list says so');
  save('first');
  save('second', { address: 'https://moved.example.com' });
  save('third', { owner: 'b2'.repeat(32) });
  save('fourth');
  store.remove(4);
  const lines = (await command(['--list'])).out.trim().split(NL);
  same(lines.map((l) => Number(l.trim().split(/\s/)[0])), [1, 2, 3], 'the removed one is left out');
  assert(!/doesn't count/.test(lines[0]) && /another address/.test(lines[1]) && /another owner/.test(lines[2]), `it says which don't count and why; got ${show(lines)}`);
  assert(!/first|second|third/.test(lines.join(NL)), 'it prints no id');
  same((await command(['--list'], off)).out.trim().split(NL).length, 3, 'with the setting off');
  save('fifth', { link: null, by: 1 });
  const says = (await command(['--list'])).out.trim().split(NL).filter((l) => /with passkey/.test(l));
  assert(says.length === 1 && /^5 .*with passkey 1\b/.test(says[0]), `it says which passkey added another; got ${show(says)}`);

  save('sixth', { link: null });
  const byNostr = (await command(['--list'])).out.trim().split(NL).filter((l) => /with the Nostr key/.test(l));
  assert(byNostr.length === 1 && /^6 /.test(byNostr[0]), `it says which one the Nostr key added; got ${show(byNostr)}`);

  same((await command(['--remove', '1'], off)).code, 0, 'a removal with the setting off');
  same(store.live(owner.pubkey, HERE).map((p) => p.n), [5, 6], 'it is removed');
  for (const n of ['1', '9']) { const r = await command(['--remove', n], off); assert(r.code === 1 && r.err !== '', `${n}: got ${show(r)}`); }
  for (const args of [['--remove'], ['--remove', 'x'], ['--what'], ['--list', '--remove', '2']]) same((await command(args, off)).code, 2, `the arguments ${show(args)}`);
}));

test('a damaged file, or an audit line that can\'t be written, is told in plain words', () => inPlace(async ({ data, command, save }) => {
  save('first');
  const dir = path.join(data, 'passkeys');
  fs.mkdirSync(path.join(dir, 'audit.log'));
  const link = await command();
  assert(link.code === 1 && link.out === '' && !fs.existsSync(path.join(dir, 'link.json')), `no link without its line; got ${show(link)}`);
  same((await command(['--remove', '1'])).code, 0, 'a removal goes ahead');
  fs.writeFileSync(path.join(dir, 'passkeys.json'), '{');
  const r = await command(['--list']);
  assert(r.code === 1 && /can't be read/.test(r.err) && !/ at .*\.js/.test(r.err), `got ${show(r)}`);
}));

async function run() {
  console.log(`${NL}=== passkey command ===`);
  const wrong = new Map();
  await Promise.all(tests.map(async (t) => { try { await t[1](); } catch (err) { wrong.set(t, err.message); } }));
  for (const t of tests) console.log(wrong.has(t) ? `  FAIL  ${t[0]}${NL}        ${wrong.get(t)}` : `  PASS  ${t[0]}`);
  const failures = [...wrong].map(([[name], message]) => ({ name, message }));
  const pass = tests.length - failures.length;
  console.log(`${NL}passkey command: ${pass} passed, ${failures.length} failed`);
  return { pass, fail: failures.length, failures, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
