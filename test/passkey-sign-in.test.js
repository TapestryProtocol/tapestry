'use strict';
/**
 * The owner signs in with a passkey (story security-auth-exposure #35, ADR security-auth-exposure/0016), asked of the
 * real app over HTTP with a stand-in device (test/helpers/passkeyDevice.js). Every key is made for the run.
 *
 * Links are made here with the module the host's command uses, in the app's own data folder.
 */

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
const session = require('express-session');

const { startBuiltApp, makePerson, signChallenge, ECHO_API } = require('./helpers/builtApp');
const { createDevice, newKey } = require('./helpers/passkeyDevice');
const { createStore } = require('../src/lib/passkeys/store');
const { createLinks } = require('../src/lib/passkeys/link');

const ROOT = path.resolve(__dirname, '..');
const PRELOAD = path.join(__dirname, 'helpers/passkeyApp.js');
const NAME = 'brain.example.com';
const HERE = `https://${NAME}`;
const AT = '/api/auth/passkey';
const MINUTE = 60 * 1000;
const NL = String.fromCharCode(10);

const ROUTES = [
  ['POST', `${AT}/sign-in/options`], ['POST', `${AT}/sign-in`], ['POST', `${AT}/setup/options`], ['POST', `${AT}/setup`],
  ['GET', `${AT}/list`], ['POST', `${AT}/approve/options`], ['POST', `${AT}/add/options`], ['POST', `${AT}/add`],
  ['POST', `${AT}/link`], ['POST', `${AT}/remove`],
];
const OPEN_ROUTES = ROUTES.slice(0, 4);

const tests = [];
/** `alone`: for a test that changes this process's environment, which every app started here inherits. */
function test(name, fn, { alone = false } = {}) { tests.push({ name, fn, alone }); }
const AT_ONCE = 4;
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);
function same(got, want, msg) { assert(show(got) === show(want), `${msg}: got ${show(got)}, want ${show(want)}`); }
const said = (r) => [r.status, r.text];

const owner = makePerson();
const admin = makePerson();

/** The app on a data folder, with what a test does to it. */
async function start({ passkeys = 'on', domain = NAME, readAccess = 'private', data, who = owner, env = {} } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'passkey-sign-in-'));
  const folder = data || path.join(root, 'data');
  const clock = path.join(root, 'clock');
  const origin = passkeys === 'on' ? `https://${domain}` : passkeys;
  const app = await startBuiltApp({
    readAccess, data: folder,
    conf: [`export BRAINSTORM_OWNER_PUBKEY="${who.pubkey}"`, `export BRAINSTORM_ADMIN_PUBKEYS="${admin.pubkey}"`],
    env: { TAPESTRY_PASSKEYS: passkeys, DOMAIN_NAME: domain, NODE_OPTIONS: `--require=${PRELOAD}`, PASSKEY_TEST_CLOCK: clock, ...env },
  });
  const dir = path.join(folder, 'passkeys');
  const store = createStore({ dir });
  const links = createLinks({ dir, store });
  const post = (p, body, cookie, headers) => app.ask({ method: 'POST', path: AT + p, body: body || {}, cookie, headers });
  const t = {
    app, dir, data: folder, store, origin, post,
    link: (more = {}) => links.make({ owner: who.pubkey, address: origin, by: 'host', ...more }).url.split('#setup=')[1],
    moveClock: (ms) => fs.writeFileSync(clock, String(ms)),
    whose: async (cookie) => (await app.ask({ path: ECHO_API, cookie })),
    list: (cookie) => app.ask({ path: `${AT}/list`, cookie }),
    /** Set up a passkey through a link; → the last answer, with the cookie to use after it. */
    setUp: async (device, { secret = t.link(), ...wrong } = {}) => {
      const first = await post('/setup/options', { secret });
      if (first.status !== 200) return first;
      const answer = device.create(first.json.options, { origin, ...wrong });
      return post('/setup', { secret, answer }, first.cookie);
    },
    signIn: async (device, wrong = {}) => {
      const first = await post('/sign-in/options');
      return post('/sign-in', { answer: device.get(first.json.options, { origin, ...wrong }) }, first.cookie);
    },
    /** Approve one thing as the owner with a passkey; → the answer to send with it. */
    approve: async (device, cookie, asked, wrong = {}) => {
      const first = await post('/approve/options', asked, cookie);
      if (first.status !== 200) return first;
      return { approval: device.get(first.json.options, { origin, ...wrong }), text: first.json.text, challenge: first.json.options.challenge };
    },
    addHere: async (device, cookie, wrong = {}) => {
      const { approval } = await t.approve(device, cookie, { to: 'add' });
      const options = await post('/add/options', { approval }, cookie);
      if (options.status !== 200) return options;
      return post('/add', { answer: device.create(options.json.options, { origin, ...wrong }) }, cookie);
    },
    audit: (name = 'audit.log') => fs.readFileSync(path.join(dir, name), 'utf8').trim().split(NL).map((l) => JSON.parse(l)),
    stop: async () => { await app.stop(); fs.rmSync(root, { recursive: true, force: true }); },
  };
  return t;
}
async function inApp(given, fn) { const t = await start(given); try { return await fn(t); } finally { await t.stop(); } }

const REFUSED = [400, show({ success: false, code: 'not-accepted', error: 'The passkey was not accepted.' })];
const code = (r) => r.json && r.json.code;

/** What a device with a maker's certificate sends beside a new passkey, all of it in order. The certificate is made for the run. */
async function makersCertificate() {
  if (!Reflect.getMetadata) require('reflect-metadata'); // which the certificate library needs, and brings
  const x509 = require('@peculiar/x509');
  const alg = { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' };
  const keys = await crypto.webcrypto.subtle.generateKey(alg, true, ['sign', 'verify']);
  const cert = await x509.X509CertificateGenerator.createSelfSigned({
    name: 'C=US, O=Test, OU=Authenticator Attestation, CN=Test', serialNumber: '01', keys, signingAlgorithm: alg,
    notBefore: new Date(Date.now() - 60 * MINUTE), notAfter: new Date(Date.now() + 60 * MINUTE),
    extensions: [new x509.BasicConstraintsExtension(false)],
  }, crypto.webcrypto);
  const key = crypto.KeyObject.from(keys.privateKey);
  return {
    format: 'packed',
    statement: (signed) => new Map([['alg', -7], ['sig', crypto.sign('sha256', signed, key)], ['x5c', [Buffer.from(cert.rawData)]]]),
  };
}

// ── Off ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('AC-1 off: each route answers as a made-up path, to a stranger, an admin and the owner', () => inApp({ passkeys: 'off', readAccess: 'public' }, async (t) => {
  const cookies = { 'a stranger': undefined, 'an admin': (await t.app.signIn(admin)).cookie, 'the owner': (await t.app.signIn(owner)).cookie };
  for (const [who, cookie] of Object.entries(cookies)) {
    for (const [method, p] of ROUTES) {
      const body = method === 'POST' ? { answer: {}, secret: 'x' } : undefined;
      const madeUp = `${AT}/no-such-route`;
      const [here, there] = [await t.app.ask({ method, path: p, cookie, body }), await t.app.ask({ method, path: madeUp, cookie, body })];
      same([here.status, here.text.split(p).join('PATH')], [there.status, there.text.split(madeUp).join('PATH')], `${who}, ${method} ${p}`);
      same(here.cookie, there.cookie, `${who}, ${method} ${p} sets no cookie`);
    }
  }
  assert(!fs.existsSync(t.dir), 'no folder is made');
  assert(!/passkey library loaded/.test(t.app.log()), 'the library is not loaded');
  same((await t.app.ask({ path: '/api/auth/status' })).text, show({ authenticated: false, pubkey: null }), 'the status answer is what it was');
}));

test('AC-1 off: the open paths are the ones they were, and on adds four, each one method and one path', () => {
  const { ALWAYS_OPEN, isAlwaysOpen } = require('../src/lib/readAccess');
  const before = { passkeys: process.env.TAPESTRY_PASSKEYS };
  try {
    const mine = ALWAYS_OPEN.filter((e) => e.when);
    same(mine.map((e) => [e.method, e.path]), OPEN_ROUTES, 'the entries with a condition');
    assert(mine.every((e) => !e.pattern), 'none is a pattern');
    for (const [value, open] of [[undefined, false], ['', false], ['off', false], ['http://localhost:4001', true]]) {
      if (value === undefined) delete process.env.TAPESTRY_PASSKEYS; else process.env.TAPESTRY_PASSKEYS = value;
      for (const [method, p] of ROUTES) same(isAlwaysOpen(method, p), open && OPEN_ROUTES.some((r) => r[1] === p), `${show(value)}: ${method} ${p}`);
      for (const [method, p] of [['GET', '/sign-in'], ['POST', '/api/auth/verify'], ['GET', '/api/auth/status']]) assert(isAlwaysOpen(method, p), `${show(value)}: ${p} stays open`);
    }
  } finally {
    if (before.passkeys === undefined) delete process.env.TAPESTRY_PASSKEYS; else process.env.TAPESTRY_PASSKEYS = before.passkeys;
  }
}, { alone: true });

test('AC-1 only a passkey path asks the setting: the rest of the open list and the route table don\'t depend on it', () => {
  const { ALWAYS_OPEN, isAlwaysOpen } = require('../src/lib/readAccess');
  const { ROUTE_ACCESS, resolveRouteAccess } = require('../src/middleware/routeAccess');
  let asked = 0;
  const { env } = process;
  process.env = new Proxy({ ...env }, { get: (o, k) => { if (k === 'TAPESTRY_PASSKEYS') asked += 1; return o[k]; } });
  try {
    for (const { method, path: p, when } of ALWAYS_OPEN) if (p && !when) isAlwaysOpen(method, p);
    for (const [key, { when }] of Object.entries(ROUTE_ACCESS)) if (!when) resolveRouteAccess(...key.split(' '));
    isAlwaysOpen('POST', '/api/made-up');
    same(asked, 0, 'no other path asks');
    isAlwaysOpen(...OPEN_ROUTES[0]);
    resolveRouteAccess(...OPEN_ROUTES[0]);
    assert(asked >= 2, 'control: a passkey path asks, in both');
  } finally { process.env = env; }
}, { alone: true });

test('AC-1 on: the status says so, and a name passkeys can\'t use leaves them off', async () => {
  await inApp({}, async (t) => same((await t.app.ask({ path: '/api/auth/status' })).json, { authenticated: false, pubkey: null, passkeys: true }, 'on'));
  await inApp({ domain: 'localhost' }, async (t) => {
    same((await t.app.ask({ path: '/api/auth/status' })).json, { authenticated: false, pubkey: null }, 'on, at localhost');
    same((await t.post('/sign-in/options')).status, 401, 'the route is not there');
  });
});

// ── The link, and signing in ──────────────────────────────────────────────────────────────────────────────────────────

test('AC-3, AC-4 a link adds a passkey and signs the owner in, and the passkey then signs in on a private brain', () => inApp({}, async (t) => {
  const device = createDevice();
  const secret = t.link();
  const made = await t.setUp(device, { secret });
  same([made.status, made.json], [200, { success: true, passkey: 1 }], 'the setup');
  same((await t.whose(made.cookie)).json.signedInAs, owner.pubkey, 'its session is the owner\'s');
  same(code(await t.setUp(createDevice(), { secret })), 'link-not-good', 'the link works once');

  const signedIn = await t.signIn(device);
  same([signedIn.status, signedIn.json], [200, { success: true }], 'the sign-in');
  same((await t.whose(signedIn.cookie)).json.signedInAs, owner.pubkey, 'its session is the owner\'s');
  same((await t.whose()).status, 401, 'control: a stranger gets nothing');

  const { json } = await t.list(signedIn.cookie);
  const [only] = json.passkeys;
  same([json.passkeys.length, only.n, only.thisSession, only.keptIn, only.synced], [1, 1, true, 'platform', false], 'the list');
  assert(!Number.isNaN(Date.parse(only.added)) && !Number.isNaN(Date.parse(only.lastUsed)), 'it has its dates');
  const [kept] = t.store.all();
  assert(!show(json).includes(kept.id) && !show(json).includes(kept.publicKey), 'the list holds no id and no key');
  assert(!show(kept).includes(Buffer.from(owner.pubkey, 'hex').toString('base64url')) && kept.handle.length === 43, 'the handle is random and not the Nostr key');

  same(t.audit().map((l) => [l.event, l.passkey, l.reason]), [['added', 1, 'by-link'], ['signed-in', 1, undefined]], 'the audit lines');
  same(t.audit('refused.log').map((l) => [l.event, l.reason]), [['refused', 'link-not-good']], 'and the refusal, in its own file');
  const files = fs.readdirSync(t.dir, { recursive: true }).map((f) => path.join(t.dir, f)).filter((f) => fs.statSync(f).isFile());
  for (const f of files) assert(!fs.readFileSync(f, 'utf8').includes(secret), `the secret is not in ${path.basename(f)}`);
  assert(!t.app.log().includes(secret), 'the secret is not in the log');
}));

test('AC-3 a cancelled setup leaves the link good; two at the same moment save one', () => inApp({}, async (t) => {
  const secret = t.link();
  same((await t.post('/setup/options', { secret })).status, 200, 'a try that is left there');
  const tries = await Promise.all([0, 1].map(() => t.post('/setup/options', { secret })));
  const answers = await Promise.all(tries.map((first) => t.post('/setup', { secret, answer: createDevice().create(first.json.options, { origin: HERE }) }, first.cookie)));
  same(answers.map((r) => r.status).sort(), [200, 400], 'one of the two is saved');
  same(t.store.all().length, 1, 'one passkey is kept');
}));

test('AC-3 a link that is replaced, run out or made up adds none, at either step', () => inApp({}, async (t) => {
  for (const secret of [undefined, 7, '', 'x'.repeat(43), { a: 1 }]) same(code(await t.post('/setup/options', { secret })), 'link-not-good', `the secret ${show(secret)}`);
  const first = t.link();
  const begun = await t.post('/setup/options', { secret: first });
  t.link();
  same(code(await t.post('/setup', { secret: first, answer: createDevice().create(begun.json.options, { origin: HERE }) }, begun.cookie)), 'link-not-good', 'replaced between the steps');
  const second = t.link();
  t.moveClock(16 * MINUTE);
  same(code(await t.post('/setup/options', { secret: second })), 'link-not-good', 'run out');
  same(t.store.all().length, 0, 'no passkey is kept');
}));

// Each of these is one thing wrong in an answer that is otherwise good.
const WRONG = {
  'another host': { origin: 'https://other.example.com' },
  'another port': { origin: `${HERE}:8443` },
  'another scheme': { origin: `http://${NAME}` },
  'a parent name\'s page': { origin: 'https://example.com' },
  'a parent name as the site': { siteId: 'example.com' },
  'another site': { siteId: 'other.example.com' },
  'a frame, with the outer site named': { crossOrigin: true, topOrigin: 'https://other.example.com' },
  'a frame, with no outer site named': { crossOrigin: true },
  'an outer site and no frame': { topOrigin: HERE },
  'nobody present': { present: false },
  'the person not checked': { checked: false },
  'another challenge': { challenge: Buffer.alloc(32, 7).toString('base64url') },
};

test('AC-2, AC-4, AC-5 a sign-in with any one thing wrong gets the one refusal and no session', () => inApp({}, async (t) => {
  const device = createDevice();
  assert((await t.setUp(device)).status === 200, 'control: the setup');
  const more = {
    ...WRONG,
    'the other kind of answer': { type: 'webauthn.create' },
    'a passkey nobody knows': { id: Buffer.alloc(16, 9).toString('base64url') },
    'another key\'s signature': { key: newKey().privateKey },
    'another handle': { handle: Buffer.alloc(32, 5).toString('base64url') },
    'no handle': { handle: null },
  };
  for (const [what, wrong] of Object.entries(more)) {
    const r = await t.signIn(device, wrong);
    same(said(r), REFUSED, what);
    if (r.cookie) same((await t.whose(r.cookie)).status, 401, `${what}: no session`);
  }
  for (const answer of [undefined, null, 'x', 7, [], {}, { id: 1 }, { id: device.passkeys[0].id }, { id: device.passkeys[0].id, response: { clientDataJSON: 'e30' } }]) {
    const first = await t.post('/sign-in/options');
    same(said(await t.post('/sign-in', { answer }, first.cookie)), REFUSED, `the answer ${show(answer)}`);
  }
  same((await t.signIn(device)).status, 200, 'control: the good answer passes after all of them');
  assert(t.audit('refused.log').length <= 10, 'the refusals are written a few a minute');
}));

test('AC-2, AC-5 a setup with any one thing wrong saves nothing and leaves the link good', () => inApp({}, async (t) => {
  const secret = t.link();
  const certificate = await makersCertificate();
  const more = {
    ...WRONG,
    'the other kind of answer': { type: 'webauthn.get' },
    'a certificate, which was not asked for': certificate,
    'another certificate form': { format: 'apple', statement: new Map([['x5c', [Buffer.alloc(40, 2)]]]) },
  };
  for (const [what, wrong] of Object.entries(more)) same(said(await t.setUp(createDevice(), { secret, ...wrong })), REFUSED, what);
  same(t.store.all().length, 0, 'nothing is saved');
  const asked = (await t.post('/setup/options', { secret })).json.options;
  const byItself = await require('@simplewebauthn/server').verifyRegistrationResponse({
    response: createDevice().create(asked, { origin: t.origin, ...certificate }),
    expectedChallenge: asked.challenge, expectedOrigin: t.origin, expectedRPID: asked.rp.id,
  });
  same(byItself.verified, true, 'control: nothing else is wrong with the certificate');
  same((await t.setUp(createDevice(), { secret })).status, 200, 'control: the link still works');
}));

test('AC-4 an answer works once, for five minutes, and for what it was asked for', () => inApp({}, async (t) => {
  const device = createDevice();
  const { cookie } = await t.setUp(device);
  const first = await t.post('/sign-in/options');
  const answer = device.get(first.json.options, { origin: HERE });
  same((await t.post('/sign-in', { answer }, first.cookie)).status, 200, 'control: the first use');
  same(said(await t.post('/sign-in', { answer }, first.cookie)), REFUSED, 'the second use');

  const again = await t.post('/sign-in/options');
  same(said(await t.post('/sign-in', { answer: device.get(again.json.options, { origin: HERE, checked: false }) }, again.cookie)), REFUSED, 'a bad answer');
  same(said(await t.post('/sign-in', { answer: device.get(again.json.options, { origin: HERE }) }, again.cookie)), REFUSED, 'a good one after it, to the same question');

  const both = await t.post('/sign-in/options');
  const twice = device.get(both.json.options, { origin: HERE });
  same((await Promise.all([0, 1].map(() => t.post('/sign-in', { answer: twice }, both.cookie)))).map((r) => r.status).sort(), [200, 400], 'two uses at the same moment');

  const { approval } = await t.approve(device, cookie, { to: 'add' });
  same(said(await t.post('/sign-in', { answer: approval }, cookie)), REFUSED, 'an approval to add, used to sign in');
  const other = await t.approve(device, cookie, { to: 'add' });
  same(said(await t.post('/link', { approval: other.approval }, cookie)), REFUSED, 'an approval to add here, used to make a link');

  const late = await t.post('/sign-in/options');
  const held = device.get(late.json.options, { origin: HERE });
  t.moveClock(5 * MINUTE + 1000);
  same(said(await t.post('/sign-in', { answer: held }, late.cookie)), REFUSED, 'after five minutes');
}));

/** Runs `fn` with the last handler of each passkey route, in this process, and a folder and settings of its own. */
async function withHandlers(fn) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'passkey-question-'));
  const conf = path.join(root, 'brainstorm.conf');
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY="${owner.pubkey}"${NL}`);
  const env = { TAPESTRY_PASSKEYS: 'http://localhost:4001', BRAINSTORM_BASE_DIR: root, BRAINSTORM_CONF_PATH: conf };
  const before = Object.fromEntries(Object.keys(env).map((n) => [n, process.env[n]]));
  // The module that keeps the files keeps the folder it first saw, so this has a copy of its own.
  const fresh = () => { for (const f of ['lib/passkeys/index.js', 'api/auth/passkeys.js']) delete require.cache[path.join(ROOT, 'src', f)]; };
  const { log, warn, error } = console;
  Object.assign(process.env, env);
  fresh();
  try {
    const handlers = {};
    const keep = (p, ...rest) => { handlers[p] = rest[rest.length - 1]; };
    require('../src/api/auth/passkeys').register({ get: keep, post: keep });
    Object.assign(console, { log() {}, warn() {}, error() {} });
    await fn(async (p, held, body = {}) => {
      const answer = { status: 200 };
      const res = { set: () => res, status: (n) => { answer.status = n; return res; }, json: (j) => { answer.json = j; return res; } };
      await handlers[AT + p]({ session: held, body, headers: {}, get: () => undefined }, res, () => {});
      return answer;
    });
  } finally {
    Object.assign(console, { log, warn, error });
    for (const [n, v] of Object.entries(before)) { if (v === undefined) delete process.env[n]; else process.env[n] = v; }
    fresh();
    fs.rmSync(root, { recursive: true, force: true });
  }
}

test('AC-4 the question leaves the session before the answer is looked at, so a restart brings none back', () => withHandlers(async (ask) => {
  for (const [purpose, p] of [['sign-in', '/sign-in'], ['setup', '/setup'], ['add', '/add/options'], ['first', '/add/options'], ['new', '/add'], ['link', '/link'], ['remove', '/remove']]) {
    const held = { passkeyQuestion: { purpose, challenge: p, until: Date.now() + MINUTE } };
    await ask(p, held);
    same(held, {}, `${purpose}, ${p}`);
  }
}), { alone: true });

test('AC-4 a counter that does not rise is refused, also when two answers arrive together', () => inApp({}, async (t) => {
  const device = createDevice({ counts: true });
  await t.setUp(device);
  same((await t.signIn(device)).status, 200, 'the first');
  same(said(await t.signIn(device, { counter: 1 })), REFUSED, 'the same count again');
  same(said(await t.signIn(device, { counter: 0 })), REFUSED, 'a count of zero after one');
  const firsts = await Promise.all([0, 1].map(() => t.post('/sign-in/options')));
  const answers = firsts.map((f) => device.get(f.json.options, { origin: HERE, counter: 50 }));
  same((await Promise.all(answers.map((answer, i) => t.post('/sign-in', { answer }, firsts[i].cookie)))).map((r) => r.status).sort(), [200, 400], 'one count, two answers');
  assert(t.audit('refused.log').some((l) => l.reason === 'counter'), 'the audit file says why');
}));

test('AC-2 two instances on localhost with different ports refuse each other\'s passkeys', () => inApp({ passkeys: 'http://localhost:4001' }, (one) => inApp({ passkeys: 'http://localhost:4002', data: one.data }, async (two) => {
  const device = createDevice();
  same((await one.setUp(device)).status, 200, 'a passkey made at the first');
  same((await one.signIn(device)).status, 200, 'control: it works there');
  same(said(await two.signIn(device)), REFUSED, 'at the second, by its own page');
  same(said(await two.signIn(device, { origin: one.origin })), REFUSED, 'at the second, by the first one\'s page');
})));

test('a request from another origin starts no session, and gets the same options', () => inApp({}, async (t) => {
  const shape = (r) => [r.status, Object.keys(r.json.options).sort(), r.json.options.rpId, r.json.options.userVerification];
  const foreign = await t.post('/sign-in/options', {}, undefined, { 'Sec-Fetch-Site': 'cross-site', Origin: 'https://other.example.com' });
  const own = await t.post('/sign-in/options');
  same(foreign.cookie, null, 'no cookie is set');
  assert(own.cookie, 'control: the own page gets one');
  same(shape(foreign), shape(own), 'the options');
  same(own.json.options.userVerification, 'required', 'the person check is asked for');
}));

test('a body that is not JSON, or larger than an answer can be, gets the one refusal', () => inApp({ readAccess: 'public' }, async (t) => {
  same(said(await t.post('/sign-in', '{"answer":')), REFUSED, 'not JSON');
  same(said(await t.post('/sign-in', show({ answer: 'x'.repeat(200 * 1024) }))), REFUSED, 'too large');
  same(said(await t.post('/sign-in', `answer=${'x'.repeat(200 * 1024)}`, undefined, { 'Content-Type': 'application/x-www-form-urlencoded' })), REFUSED, 'too large, as a form');
}));

// ── Adding and removing ───────────────────────────────────────────────────────────────────────────────────────────────

test('AC-6 adding takes a passkey approval: here, or through a link for another device', () => inApp({}, async (t) => {
  const device = createDevice();
  const { cookie } = await t.setUp(device);
  same((await t.addHere(device, cookie)).json, { success: true, passkey: 2 }, 'one more here');
  const [first, second] = device.passkeys;
  same((await t.signIn(device, { with: first })).status, 200, 'the first works');
  same((await t.signIn(device, { with: second })).status, 200, 'the second works');
  same(new Set(t.store.all().map((p) => p.handle)).size, 1, 'both have the owner\'s one handle');

  const { approval } = await t.approve(device, cookie, { to: 'link' }, { with: first });
  const made = await t.post('/link', { approval }, cookie);
  const secret = made.json.url.split('#setup=')[1];
  same([made.status, made.json.url.split('#')[0]], [200, `${HERE}/sign-in`], 'a link');
  same((await t.setUp(createDevice(), { secret })).json, { success: true, passkey: 3 }, 'another device sets up through it');
  assert(!t.app.log().includes(secret), 'the secret is not in the log');
  same((await t.list(cookie)).json.passkeys.map((p) => [p.n, p.by, p.how]), [[1, null, 'by-link'], [2, 1, 'by-passkey'], [3, 1, 'by-link']], 'the list says how each came, and which passkey approved it');
  same(t.audit().filter((l) => l.event !== 'signed-in').map((l) => [l.event, l.passkey, l.by, l.reason]), [
    ['added', 1, undefined, 'by-link'], ['added', 2, 1, 'by-passkey'], ['link-made', undefined, 1, 'by-passkey'], ['added', 3, 1, 'by-link'],
  ], 'and so do the audit lines');
}));

test('AC-5 an approval without the person check adds nothing, makes no link and removes nothing', () => inApp({}, async (t) => {
  const device = createDevice();
  const { cookie } = await t.setUp(device);
  const unchecked = async (asked) => (await t.approve(device, cookie, asked, { checked: false })).approval;
  same(said(await t.post('/add/options', { approval: await unchecked({ to: 'add' }) }, cookie)), REFUSED, 'adding, at the approval');
  same(said(await t.addHere(device, cookie, { checked: false })), REFUSED, 'adding, at the new passkey');
  device.passkeys.length = 1;
  same(said(await t.post('/link', { approval: await unchecked({ to: 'link' }) }, cookie)), REFUSED, 'making a link');
  same(said(await t.post('/remove', { passkey: 1, approval: await unchecked({ to: 'remove', passkey: 1 }) }, cookie)), REFUSED, 'removing');
  same([t.store.all().map((p) => p.removed), fs.readdirSync(t.dir).includes('link.json')], [[false], true], 'one passkey is kept');
  same(t.audit().map((l) => l.event), ['added'], 'and nothing was done');
}));

test('with the session kept to HTTPS, each passkey route refuses a request that came without it', () => inApp({ env: { TAPESTRY_SECURE_COOKIE: 'on' } }, async (t) => {
  const https = { 'X-Forwarded-Proto': 'https' };
  const first = await t.post('/setup/options', { secret: t.link() }, undefined, https);
  assert(first.status === 200 && first.cookie, `control: over HTTPS it is answered; got ${show(said(first))}`);
  for (const [method, p] of OPEN_ROUTES) {
    const r = await t.app.ask({ method, path: p, body: {} });
    same([r.status, code(r), r.cookie], [400, 'https-required', null], p);
  }
}));

test('AC-6 a session alone, a Nostr signature or an admin adds nothing', () => inApp({ readAccess: 'public' }, async (t) => {
  const byNostr = await t.app.signIn(owner);
  same(code(await t.post('/approve/options', { to: 'add' }, byNostr.cookie)), 'no-passkey', 'with no passkey there is nothing to approve with');
  const device = createDevice();
  const { cookie } = await t.setUp(device);
  same(said(await t.post('/add/options', {}, cookie)), REFUSED, 'no approval');
  same(said(await t.post('/link', {}, cookie)), REFUSED, 'no approval for a link');
  const asked = await t.approve(device, cookie, { to: 'add' });
  same(said(await t.post('/add/options', { event: signChallenge(owner, asked.challenge) }, cookie)), REFUSED, 'a Nostr signature');
  same(said(await t.post('/add', { answer: createDevice().create({ rp: { id: NAME }, user: { id: 'aGFuZGxl' }, challenge: 'eA' }, { origin: HERE }) }, cookie)), REFUSED, 'a new passkey with nothing approved');
  const adminCookie = (await t.app.signIn(admin)).cookie;
  for (const [method, p] of ROUTES.slice(4)) {
    same((await t.app.ask({ method, path: p, cookie: adminCookie, body: method === 'POST' ? {} : undefined })).status, 403, `an admin, ${p}`);
    same((await t.app.ask({ method, path: p, body: method === 'POST' ? {} : undefined })).status, 401, `a stranger, ${p}`);
    same((await t.app.ask({ method, path: p, body: method === 'POST' ? {} : undefined, direct: true })).status, 401, `a local caller with no session, ${p}`);
  }
  same(t.store.all().length, 1, 'one passkey is kept');
}));

test('AC-6 a passkey removed between approving and saving adds nothing; the eleventh is refused', () => inApp({}, async (t) => {
  const device = createDevice();
  const { cookie } = await t.setUp(device);
  const first = device.passkeys[0];
  await t.addHere(device, cookie);
  const { approval } = await t.approve(device, cookie, { to: 'add' });
  const options = await t.post('/add/options', { approval }, cookie);
  t.store.remove(2);
  same(said(await t.post('/add', { answer: createDevice().create(options.json.options, { origin: HERE }) }, cookie)), REFUSED, 'the one that approved was removed');

  while (t.store.live(owner.pubkey, HERE).length < 10) { device.passkeys.splice(0, Infinity, first); same((await t.addHere(device, cookie)).status, 200, 'up to ten'); }
  device.passkeys.splice(0, Infinity, first);
  same(code(await t.addHere(device, cookie)), 'too-many', 'the eleventh here');
  const more = await t.approve(device, cookie, { to: 'link' });
  same(code(await t.post('/link', { approval: more.approval }, cookie)), 'too-many', 'a link for the eleventh');
  same(code(await t.setUp(createDevice())), 'too-many', 'the eleventh through the host\'s link');
}));

/** What a Nostr signer sends back for a text that the server asked it to sign. */
const signed = (person, { text, challenge }, more = {}, spoil = () => {}) => {
  const { finalizeEvent } = require('nostr-tools');
  const event = JSON.parse(show(finalizeEvent({ kind: 22242, created_at: Math.floor(Date.now() / 1000), tags: [['challenge', challenge]], content: text, ...more }, person.sk)));
  spoil(event);
  return event;
};

test('AC-7 a passkey approval, or the owner\'s Nostr signature, removes the one passkey it names', () => inApp({}, async (t) => {
  const device = createDevice();
  const { cookie } = await t.setUp(device);
  await t.addHere(device, cookie);
  await t.addHere(device, cookie);
  const [first] = device.passkeys;

  const forTwo = await t.approve(device, cookie, { to: 'remove', passkey: 2 }, { with: first });
  same(said(await t.post('/remove', { passkey: 3, approval: forTwo.approval }, cookie)), REFUSED, 'an approval made for another passkey');
  const good = await t.approve(device, cookie, { to: 'remove', passkey: 2 }, { with: first });
  same((await t.post('/remove', { passkey: 2, approval: good.approval }, cookie)).json, { success: true, passkey: 2, left: 2 }, 'by a passkey');

  const asked = () => t.approve(device, cookie, { to: 'remove', passkey: 3 }, { with: first });
  const other = `Remove passkey 3 from https://other.example.com`;
  const cases = {
    'a plain sign-in signature': (a) => signChallenge(owner, a.challenge),
    'the text for another passkey': (a) => signed(owner, { ...a, text: a.text.replace('3', '1') }),
    'the text for another address': (a) => signed(owner, { ...a, text: other }),
    'another challenge': (a) => signed(owner, { ...a, challenge: 'x' }),
    'another person': (a) => signed(admin, a),
    'tags that are not lists': (a) => signed(owner, a, { tags: [['challenge', a.challenge]] }, (e) => { e.tags = [null, 7]; }),
    'an old signature': (a) => signed(owner, a, { created_at: Math.floor(Date.now() / 1000) - 3600 }),
  };
  for (const [what, make] of Object.entries(cases)) same(said(await t.post('/remove', { passkey: 3, event: make(await asked()) }, cookie)), REFUSED, what);
  const a = await asked();
  assert(a.text.includes('3') && a.text.includes(HERE), `the text names the passkey and the address; got ${a.text}`);
  const event = signed(owner, a);
  same((await t.post('/remove', { passkey: 3, event }, cookie)).json, { success: true, passkey: 3, left: 1 }, 'by the Nostr key');
  same(said(await t.post('/remove', { passkey: 1, event }, cookie)), REFUSED, 'the signature a second time');
  same(code(await t.post('/approve/options', { to: 'remove', passkey: 3 }, cookie)), 'no-passkey', 'one that is gone');
  for (const to of [undefined, 'sign-in', 'toString', 7]) same(said(await t.post('/approve/options', { to }, cookie)), REFUSED, `an approval for ${show(to)}`);
  same(t.audit().filter((l) => l.event === 'removed').map((l) => [l.passkey, l.reason]), [[2, 'by-passkey'], [3, 'by-nostr-key']], 'the audit lines');
  same(t.audit().filter((l) => l.event === 'removed').map((l) => l.by), [1, undefined], 'with the passkey that approved');
}));

// ── The first one, with the Nostr key (story #39, ADR 0017) ───────────────────────────────────────────────────────────

/** The server's question for a first passkey: { text, challenge }, or its refusal. */
const askFirst = async (t, cookie, headers) => {
  const r = await t.post('/approve/options', { to: 'first' }, cookie, headers);
  return r.status === 200 ? { text: r.json.text, challenge: r.json.options.challenge } : r;
};
/** The first passkey, from the question to the saved passkey; → the last answer. */
const addFirst = async (t, device, cookie, wrong = {}) => {
  const options = await t.post('/add/options', { event: signed(owner, await askFirst(t, cookie)) }, cookie);
  return options.status === 200 ? t.post('/add', { answer: device.create(options.json.options, { origin: HERE, ...wrong }) }, cookie) : options;
};

test('#39 AC-1, AC-4 an owner with no passkey adds the first with a fresh Nostr signature, and it signs in', () => inApp({}, async (t) => {
  const device = createDevice();
  const { cookie } = await t.app.signIn(owner);
  const asked = await askFirst(t, cookie);
  same(asked.text, `Add a passkey to ${HERE}`, 'the text names the act and the whole address');
  const made = await addFirst(t, device, cookie);
  same([made.status, made.json], [200, { success: true, passkey: 1 }], 'it is saved');
  same((await t.signIn(device)).status, 200, 'and signs in');
  same((await t.list(cookie)).json.passkeys.map((p) => [p.n, p.by, p.how]), [[1, null, 'by-nostr-key']], 'the list says how it came');
  same(t.audit().map((l) => [l.event, l.passkey, l.by, l.reason]), [['added', 1, undefined, 'by-nostr-key'], ['signed-in', 1, undefined, undefined]], 'and so does the audit line');

  same((await t.addHere(device, cookie)).json, { success: true, passkey: 2 }, 'the next one is approved with it');
  t.store.remove(1);
  same([(await askFirst(t, cookie)).status, code(await askFirst(t, cookie))], [409, 'not-first'], 'one that is lost counts until it is removed');
  t.store.remove(2);
  same((await addFirst(t, createDevice(), cookie)).json, { success: true, passkey: 3 }, 'after removing every one, a first one again');
}));

test('#39 AC-2 a session alone adds none, and neither does a signature with any one thing wrong', () => inApp({}, async (t) => {
  const { cookie } = await t.app.signIn(owner);
  const device = createDevice();
  const wrong = {
    'nothing': () => ({}),
    'an event of null': () => ({ event: null }),
    'a plain sign-in signature': (a) => ({ event: signChallenge(owner, a.challenge) }),
    'the text for another address': (a) => ({ event: signed(owner, { ...a, text: 'Add a passkey to https://other.example.com' }) }),
    'the text with more after it': (a) => ({ event: signed(owner, { ...a, text: `${a.text}/` }) }),
    'the text for a removal': (a) => ({ event: signed(owner, { ...a, text: `Remove passkey 1 from ${HERE}` }) }),
    'another challenge': (a) => ({ event: signed(owner, { ...a, challenge: 'x' }) }),
    'another person': (a) => ({ event: signed(admin, a) }),
    'another person under the owner\'s name': (a) => ({ event: signed(admin, a, {}, (e) => { e.pubkey = owner.pubkey; }) }),
    'the text changed after signing': (a) => ({ event: signed(owner, { ...a, text: 'x' }, {}, (e) => { e.content = a.text; }) }),
    'another kind of event': (a) => ({ event: signed(owner, a, { kind: 1 }) }),
    'an old signature': (a) => ({ event: signed(owner, a, { created_at: Math.floor(Date.now() / 1000) - 3600 }) }),
    'a device\'s approval in its place': (a) => ({ approval: createDeviceWithOne().get({ challenge: a.challenge, rpId: NAME, allowCredentials: [] }, { origin: HERE }) }),
  };
  const createDeviceWithOne = () => {
    const d = createDevice();
    d.create({ rp: { id: NAME }, user: { id: Buffer.alloc(32, 3).toString('base64url') }, challenge: 'eA' }, { origin: HERE });
    return d;
  };
  for (const [what, make] of Object.entries(wrong)) {
    same(said(await t.post('/add/options', make(await askFirst(t, cookie)), cookie)), REFUSED, what);
    same(said(await t.post('/add', { answer: device.create({ rp: { id: NAME }, user: { id: 'aGFuZGxl' }, challenge: 'eA' }, { origin: HERE }) }, cookie)), REFUSED, `${what}: and no new passkey is waited for`);
  }
  same(said(await addFirst(t, createDevice(), cookie, { checked: false })), REFUSED, 'a good signature, and a device that didn\'t check the person');
  same(t.store.all().length, 0, 'nothing is saved');
  same((await addFirst(t, createDevice(), cookie)).status, 200, 'control: with nothing wrong it is saved');
}));

test('#39 AC-2 a signature works once, for five minutes, in the session that asked and from the brain\'s own pages', () => inApp({}, async (t) => {
  const { cookie } = await t.app.signIn(owner);
  const other = (await t.app.signIn(owner)).cookie;
  const event = signed(owner, await askFirst(t, cookie));
  same(said(await t.post('/add/options', { event }, other)), REFUSED, 'in another session of the owner\'s');
  same((await t.post('/add/options', { event }, cookie)).status, 200, 'control: the first use');
  same(said(await t.post('/add/options', { event }, cookie)), REFUSED, 'the second use');

  const twice = signed(owner, await askFirst(t, cookie));
  same((await Promise.all([0, 1].map(() => t.post('/add/options', { event: twice }, cookie)))).map((r) => r.status).sort(), [200, 400], 'two uses at the same moment');

  const foreign = await askFirst(t, cookie, { 'Sec-Fetch-Site': 'cross-site', Origin: 'https://other.example.com' });
  same([foreign.status, foreign.text.includes('Add a passkey')], [401, false], 'asked from another origin it gets no question, cookie or not');

  const late = signed(owner, await askFirst(t, cookie), { created_at: Math.floor(Date.now() / 1000) + 5 * 60 });
  t.moveClock(5 * MINUTE + 1000);
  same(said(await t.post('/add/options', { event: late }, cookie)), REFUSED, 'after five minutes, however fresh the signature');
  same(t.store.all().length, 0, 'nothing is saved');
}));

test('#39 AC-2 no signature stands in for another: signing in, adding a first one, removing', () => inApp({ readAccess: 'public' }, async (t) => {
  // One session that waits for a sign-in and for a first passkey at once.
  const { cookie } = await t.app.signIn(owner);
  for (const [check, login] of [['/api/auth/verify-user', '/api/auth/login-user'], ['/api/auth/verify', '/api/auth/login']]) {
    const waits = await t.app.ask({ method: 'POST', path: check, body: { pubkey: owner.pubkey }, cookie });
    assert(waits.json.challenge, `control: ${check} asks; got ${waits.text}`);
    const first = await askFirst(t, cookie);
    same(said(await t.post('/add/options', { event: signChallenge(owner, waits.json.challenge) }, cookie)), REFUSED, `the signature for ${login}, to add`);
    const wrong = await t.app.ask({ method: 'POST', path: login, body: { event: signed(owner, first) }, cookie });
    assert(wrong.json.success === false, `the signature to add, for ${login}; got ${wrong.status} ${wrong.text}`);
  }
  assert((await addFirst(t, createDevice(), cookie)).status === 200, 'control: a first one');

  const forRemoval = async () => { const r = await t.post('/approve/options', { to: 'remove', passkey: 1 }, cookie); return { text: r.json.text, challenge: r.json.options.challenge }; };
  same(said(await t.post('/remove', { passkey: 1, event: signed(owner, { ...await forRemoval(), text: `Add a passkey to ${HERE}` }) }, cookie)), REFUSED, 'the text to add, to remove');
  same(said(await t.post('/add/options', { event: signed(owner, await forRemoval()) }, cookie)), REFUSED, 'the signature to remove, to add');
  t.store.remove(1);
  const first = await askFirst(t, cookie);
  same(said(await t.post('/remove', { passkey: 1, event: signed(owner, first) }, cookie)), REFUSED, 'the signature to add, to remove');
  const again = await askFirst(t, cookie);
  same(said(await t.post('/link', { event: signed(owner, again) }, cookie)), REFUSED, 'and a link takes no signature');
}));

test('#39 AC-2 a signature is used once, also by two requests that both read the session before either used it', () => withHandlers(async (ask) => {
  const held = {};
  const asked = (await ask('/approve/options', held, { to: 'first' })).json;
  const event = signed(owner, { text: asked.text, challenge: asked.options.challenge });
  const answers = await Promise.all([0, 1].map(() => ask('/add/options', structuredClone(held), { event })));
  same(answers.map((a) => a.status), [200, 400], 'the second is refused');
}), { alone: true });

test('#39 AC-2 a signature for one address saves nothing at another, also when the address changes after it', () => withHandlers(async (ask) => {
  for (const [moved, statuses] of [[true, [200, 400]], [false, [200, 200]]]) {
    process.env.TAPESTRY_PASSKEYS = 'http://localhost:4001';
    const held = {};
    const asked = (await ask('/approve/options', held, { to: 'first' })).json;
    const event = signed(owner, { text: asked.text, challenge: asked.options.challenge });
    const options = await ask('/add/options', held, { event });
    const origin = `http://localhost:${moved ? 4002 : 4001}`;
    process.env.TAPESTRY_PASSKEYS = origin;
    const saved = await ask('/add', held, { answer: createDevice().create(options.json.options, { origin }) });
    same([options.status, saved.status], statuses, moved ? 'moved after the signature' : 'control: the same address');
  }
}), { alone: true });

test('#39 AC-3 it is there only while the owner has none, also when two are added at the same moment', () => inApp({}, async (t) => {
  const cookies = [(await t.app.signIn(owner)).cookie, (await t.app.signIn(owner)).cookie];
  const ready = [];
  for (const cookie of cookies) {
    const options = await t.post('/add/options', { event: signed(owner, await askFirst(t, cookie)) }, cookie);
    ready.push({ cookie, answer: createDevice().create(options.json.options, { origin: HERE }) });
  }
  const signedBefore = await t.app.signIn(owner);
  const event = signed(owner, await askFirst(t, signedBefore.cookie));
  const both = await Promise.all(ready.map(({ cookie, answer }) => t.post('/add', { answer }, cookie)));
  same(both.map((r) => [r.status, code(r)]).sort(), [[200, undefined], [409, 'not-first']], 'one of two is saved');
  same(t.store.all().length, 1, 'one passkey is kept');
  same(code(await t.post('/add/options', { event }, signedBefore.cookie)), 'not-first', 'a signature made before, used after');
  same(code(await askFirst(t, cookies[0])), 'not-first', 'and nothing more is asked');
  same(t.audit().map((l) => [l.event, l.reason]), [['added', 'by-nostr-key']], 'one audit line');
}));

test('#39 AC-4 a first one whose audit line can\'t be written is not saved', () => inApp({}, async (t) => {
  const { cookie } = await t.app.signIn(owner);
  fs.mkdirSync(path.join(t.dir, 'audit.log'), { recursive: true });
  same([(await addFirst(t, createDevice(), cookie)).status, t.store.all().length], [500, 0], 'refused, and nothing is kept');
}));

test('#39 AC-3 an admin, a stranger and a local caller can\'t ask for a first one', () => inApp({}, async (t) => {
  same((await askFirst(t, (await t.app.signIn(admin)).cookie)).status, 403, 'an admin');
  same((await askFirst(t)).status, 401, 'a stranger');
  same((await t.app.ask({ method: 'POST', path: `${AT}/approve/options`, body: { to: 'first' }, direct: true })).status, 401, 'a local caller with no session');
}));

test('AC-7 a session whose passkey was removed gets a stranger\'s answer on every route', () => inApp({}, async (t) => {
  const device = createDevice();
  await t.setUp(device);
  const { ROUTE_ACCESS } = require('../src/middleware/routeAccess');
  const doors = Object.keys(ROUTE_ACCESS).filter((k) => !k.startsWith('USE ')).map((k) => k.split(' ')).map(([method, p]) => [method, p.replace(/:[A-Za-z]+(\([^)]*\))?\??/g, 'x').replace(/\*/g, 'x')]);
  doors.push(['GET', ECHO_API], ['GET', '/'], ['GET', '/api/read-access/check']);
  assert(doors.length > 300, `control: the routes are read; got ${doors.length}`);
  const differ = [];
  const { cookie } = await t.signIn(device);
  same((await t.app.ask({ path: '/api/read-access/check', cookie })).status < 300, true, 'control: the web server\'s check lets the session through before');
  t.store.remove(1);
  same((await t.app.ask({ path: '/api/read-access/check', cookie })).status, 401, 'and not after');
  for (const [method, p] of doors) {
    if (p.startsWith(AT) || p === '/api/ready') continue; // their own tests, and an answer that has the time in it
    const body = method === 'GET' ? undefined : {};
    const [was, stranger] = [await t.app.ask({ method, path: p, cookie, body }), await t.app.ask({ method, path: p, body })];
    if (show([was.status, was.text.replace(/[0-9a-f]{64}/g, 'H')]) !== show([stranger.status, stranger.text.replace(/[0-9a-f]{64}/g, 'H')])) differ.push(`${method} ${p}`);
  }
  same(differ, [], 'the routes that answer it otherwise');
}));

test('AC-7 a removed passkey\'s session stays ended once the files are gone and a new passkey is made', async () => {
  const gone = { 'the folder': (dir) => fs.rmSync(dir, { recursive: true }), 'passkeys.json': (dir) => fs.rmSync(path.join(dir, 'passkeys.json')) };
  await Promise.all(Object.entries(gone).map(([what, deletes]) => inApp({}, async (t) => {
    const { cookie } = await t.setUp(createDevice()); // It asks nothing until the end.
    t.store.remove(1);
    deletes(t.dir);
    const device = createDevice();
    const again = await t.setUp(device);
    same((await t.whose(again.cookie)).json.signedInAs, owner.pubkey, `${what}: the new passkey's session stands`);
    same((await t.signIn(device)).status, 200, `${what}: and it signs in`);
    same((await t.whose(cookie)).status, 401, `${what}: the old session does not`);
  })));
});

test('AC-7 a start with passkeys off, for another owner or at another address ends the sessions of passkeys that don\'t count then', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'passkey-start-'));
  const data = path.join(root, 'data');
  const device = createDevice();
  try {
    await inApp({ data }, async (t) => same((await t.setUp(device)).status, 200, 'control: the setup'));
    const store = createStore({ dir: path.join(data, 'passkeys') });
    const mark = () => store.all()[0].mark;
    const first = mark();
    await inApp({ data }, async (t) => same((await t.signIn(device)).status, 200, 'control: a new start'));
    same(mark(), first, 'a start as before leaves its sessions');
    for (const other of [{ passkeys: 'off' }, { who: makePerson() }, { domain: 'moved.example.com' }]) {
      const before = mark();
      await inApp({ data, ...other }, async () => {});
      assert(mark() !== before, `${show(Object.keys(other))}: its sessions have ended`);
    }
    await inApp({ data }, async (t) => same((await t.signIn(device)).status, 200, 'and the passkey signs in again'));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

// ── What ends a session ───────────────────────────────────────────────────────────────────────────────────────────────

test('AC-7, AC-8, AC-10 a passkey\'s session ends when the passkey, the owner, the address, the file or the setting is gone; a Nostr one doesn\'t', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'passkey-session-'));
  const names = ['TAPESTRY_PASSKEYS', 'BRAINSTORM_BASE_DIR', 'BRAINSTORM_CONF_PATH', 'BRAINSTORM_OWNER_PUBKEY'];
  const before = Object.fromEntries(names.map((n) => [n, process.env[n]]));
  const conf = path.join(root, 'brainstorm.conf');
  const ownerIs = (key) => fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY="${key}"${NL}`);
  let server;
  const { log } = console;
  try {
    console.log = () => {}; // Each read of the conf file writes two lines.
    delete process.env.BRAINSTORM_OWNER_PUBKEY;
    Object.assign(process.env, { TAPESTRY_PASSKEYS: 'http://localhost:4001', BRAINSTORM_BASE_DIR: root, BRAINSTORM_CONF_PATH: conf });
    ownerIs(owner.pubkey);
    const { loadSession } = require('../src/middleware/loadSession');
    const dir = path.join(root, 'passkeys');
    const store = createStore({ dir });
    const save = (id) => store.add({ id, publicKey: 'a', counter: 0, address: 'http://localhost:4001', owner: owner.pubkey, handle: 'h', synced: false, keptIn: null, transports: [], link: `link:${id}`, by: null });
    const sessions = new session.MemoryStore();
    const app = express();
    app.use(loadSession({ store: sessions, secret: 'x', resave: false, saveUninitialized: false }));
    app.get('/in/:n', (req, res) => { Object.assign(req.session, { authenticated: true, pubkey: owner.pubkey }, req.params.n === '0' ? {} : { passkey: store.all().find((p) => String(p.n) === req.params.n) }); res.end(); });
    app.get('/', (req, res) => res.json(req.session.authenticated === true));
    server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    const ask = (p, cookie) => fetch(`http://127.0.0.1:${server.address().port}${p}`, { headers: cookie ? { cookie } : {} });
    const enter = async (n) => (await ask(`/in/${n}`)).headers.get('set-cookie').split(';')[0];
    const stands = async (cookie) => (await ask('/', cookie)).json();

    const ends = {
      'the passkey is removed': [(n) => store.remove(n), () => {}],
      'the owner changes': [() => ownerIs(admin.pubkey), () => ownerIs(owner.pubkey)],
      'the address changes': [() => { process.env.TAPESTRY_PASSKEYS = 'http://localhost:4002'; }, () => { process.env.TAPESTRY_PASSKEYS = 'http://localhost:4001'; }],
      'the setting is off': [() => { process.env.TAPESTRY_PASSKEYS = 'off'; }, () => { process.env.TAPESTRY_PASSKEYS = 'http://localhost:4001'; }],
      'the file is damaged': [() => fs.writeFileSync(path.join(dir, 'passkeys.json'), '{'), () => {}],
    };
    const { sessionStands, atStart } = require('../src/lib/passkeys');
    const one = save('one');
    same([sessionStands(one, owner.pubkey), sessionStands(one, admin.pubkey)], [true, false], 'a passkey holds up the session of its own key and of no other');
    process.env.TAPESTRY_PASSKEYS = 'off';
    same(sessionStands(one, owner.pubkey), false, 'and of nobody while passkeys are off');
    process.env.TAPESTRY_PASSKEYS = 'http://localhost:4001';
    for (const [what, [happens, putBack]] of Object.entries(ends)) {
      const { n } = save(what);
      const [byPasskey, byNostr, asleep] = [await enter(n), await enter(0), await enter(n)];
      assert(await stands(byPasskey), `control: the session stands before ${what}`);
      happens(n);
      atStart();
      assert(!(await stands(byPasskey)), `${what}: the session has ended`);
      assert(await stands(byNostr), `${what}: a Nostr session goes on`);
      putBack();
      assert(!(await stands(byPasskey)), `${what}: it stays ended`);
      assert(!(await stands(asleep)), `${what}: and so does one that asked nothing until now`);
    }
  } finally {
    console.log = log;
    if (server) server.close();
    for (const [n, v] of Object.entries(before)) { if (v === undefined) delete process.env[n]; else process.env[n] = v; }
    fs.rmSync(root, { recursive: true, force: true });
  }
}, { alone: true });

test('AC-8, AC-10 a new process finds the passkey; with another owner or address it doesn\'t count', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'passkey-data-'));
  const data = path.join(root, 'data');
  const device = createDevice();
  try {
    await inApp({ data }, async (t) => same((await t.setUp(device)).status, 200, 'control: the setup'));
    await inApp({ data }, async (t) => same((await t.signIn(device)).status, 200, 'a new process'));
    await inApp({ data, who: makePerson() }, async (t) => same(said(await t.signIn(device)), REFUSED, 'another owner'));
    await inApp({ data, domain: 'moved.example.com' }, async (t) => {
      same(said(await t.signIn(device)), REFUSED, 'another address');
      same(said(await t.signIn(device, { origin: HERE })), REFUSED, 'another address, by the old one\'s page');
    });
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('AC-9 a stranger can\'t tell whether a passkey exists; the holder of a removed one is told', () => inApp({}, async (t) => {
  const device = createDevice();
  const stranger = createDevice();
  stranger.create({ rp: { id: NAME }, user: { id: Buffer.alloc(32, 3).toString('base64url') }, challenge: 'eA' }, { origin: HERE });
  const look = async () => {
    const options = await t.post('/sign-in/options');
    return [options.status, options.text.replace(options.json.options.challenge, 'C'), said(await t.signIn(stranger))];
  };
  const none = await look();
  await t.setUp(device);
  const one = await look();
  same(one, none, 'with one passkey as with none');
  const wrong = await t.signIn(device, { key: newKey().privateKey });
  same(said(wrong), REFUSED, 'its id with another signature');
  t.store.remove(1);
  same(await look(), none, 'with a removed one as with none');
  same(said(await t.signIn(device, { key: newKey().privateKey })), REFUSED, 'the removed one\'s id with another signature');
  same(code(await t.signIn(device)), 'removed-passkey', 'the removed one itself');
}));

test('AC-10 a damaged file stops passkeys, is left as it is, and the Nostr sign-in goes on', () => inApp({}, async (t) => {
  const device = createDevice();
  const { cookie } = await t.setUp(device);
  const file = path.join(t.dir, 'passkeys.json');
  fs.writeFileSync(file, '{ "version": 1, "pass');
  same((await t.whose(cookie)).status, 401, 'the session it opened has ended');
  const r = await t.signIn(device);
  same([r.status, code(r)], [503, 'unavailable'], 'signing in');
  same((await t.setUp(createDevice())).status, 503, 'a setup');
  same(fs.readFileSync(file, 'utf8'), '{ "version": 1, "pass', 'the file');
  const byNostr = await t.app.signIn(owner);
  same((await t.whose(byNostr.cookie)).json.signedInAs, owner.pubkey, 'the Nostr sign-in');
  same((await t.list(byNostr.cookie)).status, 503, 'the list');
}));

test('AC-11 a setup or a link whose line can\'t be written is refused; a sign-in and a removal go ahead', () => inApp({}, async (t) => {
  const device = createDevice();
  const { cookie } = await t.setUp(device);
  await t.addHere(device, cookie);
  const log = path.join(t.dir, 'audit.log');
  fs.rmSync(log);
  fs.mkdirSync(log);
  same((await t.setUp(createDevice())).status, 500, 'a setup');
  same(t.store.all().length, 2, 'nothing was saved');
  const { approval } = await t.approve(device, cookie, { to: 'link' });
  same((await t.post('/link', { approval }, cookie)).status, 500, 'a link');
  same((await t.signIn(device)).status, 200, 'a sign-in');
  const remove = await t.approve(device, cookie, { to: 'remove', passkey: 2 });
  same((await t.post('/remove', { passkey: 2, approval: remove.approval }, cookie)).status, 200, 'a removal');
  assert(/audit line could not be written/.test(await t.app.logged(/audit line could not be written/)), 'the log has a warning');
}));

test('AC-13 the setting, the command and every route are written down', () => {
  const guide = fs.readFileSync(path.join(ROOT, 'docs/CONFIGURATION.md'), 'utf8');
  for (const word of ['TAPESTRY_PASSKEYS', 'bin/passkey-link.js', '--list', '--remove', 'passkeys/']) assert(guide.includes(word), `docs/CONFIGURATION.md has ${word}`);
  const api = require('js-yaml').load(fs.readFileSync(path.join(ROOT, 'src/api/openapi.yaml'), 'utf8'));
  for (const [method, p] of ROUTES) assert(api.paths[p] && api.paths[p][method.toLowerCase()], `the API document has ${method} ${p}`);
});

async function run() {
  console.log(`${NL}=== passkey sign-in ===`);
  const only = process.env.PASSKEY_TEST_ONLY;
  const chosen = tests.filter(({ name }) => !only || name.includes(only));
  const wrong = new Map();
  const one = async (t) => { try { await t.fn(); } catch (err) { wrong.set(t, err.message); } };
  for (const t of chosen.filter((x) => x.alone)) await one(t);
  const rest = chosen.filter((x) => !x.alone);
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (rest.length) await one(rest.shift()); }));
  for (const t of chosen) console.log(wrong.has(t) ? `  FAIL  ${t.name}${NL}        ${wrong.get(t)}` : `  PASS  ${t.name}`);
  const failures = [...wrong].map(([{ name }, message]) => ({ name, message }));
  const pass = chosen.length - failures.length;
  console.log(`${NL}passkey sign-in: ${pass} passed, ${failures.length} failed`);
  return { pass, fail: failures.length, failures, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
