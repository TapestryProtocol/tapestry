'use strict';
/**
 * The sign-in handshake answers every key alike until a signature is checked (story security-auth-exposure #30, ADR
 * security-auth-exposure/0011 Decision 1), and a sign-in signs one of the instance's sign-in texts (story
 * security-auth-exposure #40, ADR security-auth-exposure/0018).
 *
 * Stack-free. Three instances of the real app (test/helpers/builtApp.js), each in a child process: one with an owner and
 * an admin, one with no owner set, and one that keeps its session cookie to HTTPS. Every key is made for the test, and
 * every sign-in is a real one.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { startBuiltApp, makePerson, signChallenge } = require('./helpers/builtApp');
const { SIGN_IN_TEXTS } = require('../src/middleware/auth');

const ROOT = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);
const CHECKS = ['/api/auth/verify', '/api/auth/verify-user'];
const OWNER_ONLY_REFUSAL = { success: false, message: 'Only the owner can sign in here.' };
const OWNERS_ROUTES = { check: '/api/auth/verify', login: '/api/auth/login' };

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);

const OWNER = makePerson();
const ADMIN = makePerson();
const STRANGER = makePerson();
let owned = null;
let unowned = null;
let overHttps = null;

const post = (app, p, body, cookie) => app.ask({ method: 'POST', path: p, body, cookie });
const statusOf = async (app, cookie) => (await app.ask({ path: '/api/auth/status', cookie })).json;
const signedOut = (s) => s.authenticated === false && s.pubkey === null;

/** An answer without what differs between any two requests: the date, the cookie's value and dates, and the challenge. */
function shape(r) {
  const headers = { ...r.headers };
  delete headers.date;
  delete headers.etag;
  if (headers['set-cookie']) headers['set-cookie'] = headers['set-cookie'].map((c) => c.replace(/=[^;]*/, '=…').replace(/Expires=[^;]*/, 'Expires=…'));
  return show({ status: r.status, headers, body: { ...r.json, challenge: /^[0-9a-f]{64}$/.test(r.json.challenge) ? '64 hex' : r.json.challenge } });
}

test('both check routes give the same answer for the owner, an admin, a stranger and a brain with no owner', async () => {
  const shapes = {};
  for (const p of CHECKS) {
    for (const [who, person] of Object.entries({ owner: OWNER, admin: ADMIN, stranger: STRANGER })) shapes[`${p} ${who}`] = shape(await post(owned, p, { pubkey: person.pubkey }));
    shapes[`${p} no owner set`] = shape(await post(unowned, p, { pubkey: OWNER.pubkey }));
  }
  const first = Object.values(shapes)[0];
  const other = Object.entries(shapes).filter(([, s]) => s !== first);
  assert(other.length === 0, `one status, one set of headers, one set of fields; the first is ${first}; these differ: ${other.map(([k, s]) => `${k}: ${s}`).join(NL)}`);
  assert(JSON.parse(first).headers['set-cookie'], 'the answer carries a session cookie, which holds the challenge until the sign-in');
});

test('an answer holds only authorized and challenge', async () => {
  const seen = new Set();
  for (const p of CHECKS) {
    for (const person of [OWNER, ADMIN, STRANGER]) {
      const r = await post(owned, p, { pubkey: person.pubkey });
      assert(r.status === 200 && show(Object.keys(r.json)) === show(['authorized', 'challenge']), `${p}: 200 with authorized and challenge; got ${r.status} ${r.text}`);
      assert(r.json.authorized === true && /^[0-9a-f]{64}$/.test(r.json.challenge), `${p}: authorized is true and the challenge is 64 hex characters; got ${r.text}`);
      seen.add(r.json.challenge);
    }
  }
  assert(seen.size === CHECKS.length * 3, 'each answer has a challenge of its own');
});

test('a check on its own signs nobody in', async () => {
  for (const p of CHECKS) {
    const r = await post(owned, p, { pubkey: OWNER.pubkey });
    const s = await statusOf(owned, r.cookie);
    assert(r.cookie && signedOut(s), `${p}: the session it starts is signed out; got ${show(s)}`);
  }
});

test('a missing key, and one of the wrong form, get the same answer from both check routes', async () => {
  for (const p of CHECKS) {
    const none = await post(owned, p, {});
    assert(none.status === 400 && show(none.json) === show({ error: 'Missing pubkey parameter' }), `${p}, no key: ${none.status} ${none.text}`);
    for (const pubkey of ['abc', 'z'.repeat(64), `${OWNER.pubkey}0`, `${OWNER.pubkey}${NL}`]) {
      const r = await post(owned, p, { pubkey });
      const want = { authorized: false, message: 'Invalid pubkey format. Must be 64-character hex string.' };
      assert(r.status === 200 && show(r.json) === show(want), `${p}, ${show(pubkey)}: ${r.status} ${r.text}`);
      assert(!r.cookie, `${p}, ${show(pubkey)}: no challenge is kept, so no session starts`);
    }
  }
});

test('the owner\'s sign-in route accepts the owner\'s signature and refuses another key\'s after checking it', async () => {
  const mine = await owned.signIn(OWNER, OWNERS_ROUTES);
  assert(mine.login.status === 200 && mine.login.json.success === true, `the owner signs in; got ${mine.login.status} ${mine.login.text}`);
  const s = await statusOf(owned, mine.cookie);
  assert(s.authenticated === true && s.pubkey === OWNER.pubkey, `and is signed in as themselves; got ${show(s)}`);

  for (const [who, app, person] of [['an admin', owned, ADMIN], ['a stranger', owned, STRANGER], ['a brain with no owner', unowned, OWNER]]) {
    const r = (await app.signIn(person, OWNERS_ROUTES)).login;
    assert(r.status === 403 && show(r.json) === show(OWNER_ONLY_REFUSAL), `${who}: 403 with the fixed sentence; got ${r.status} ${r.text}`);
  }

  // The signature is judged first, so a signature that does not hold gets one answer whoever the key belongs to.
  const answers = new Set();
  for (const person of [OWNER, STRANGER]) {
    const first = await post(owned, OWNERS_ROUTES.check, { pubkey: person.pubkey });
    const event = signChallenge(person, 'not the challenge');
    const r = await post(owned, OWNERS_ROUTES.login, { event }, first.cookie);
    answers.add(`${r.status} ${r.text}`);
  }
  assert(answers.size === 1 && [...answers][0] === `200 ${show({ success: false, message: 'Challenge verification failed' })}`, `a failed signature gets the signature's answer, for the owner's key and another; got ${[...answers].join(' / ')}`);
});

test('the general sign-in gives a failed signature one answer, whoever the key belongs to', async () => {
  const want = { success: false, message: 'Invalid signed event' };
  for (const [what, app, people] of [['with an owner', owned, { owner: OWNER, admin: ADMIN, stranger: STRANGER }], ['with no owner', unowned, { owner: OWNER, stranger: STRANGER }]]) {
    for (const [who, person] of Object.entries(people)) {
      const first = await post(app, '/api/auth/verify-user', { pubkey: person.pubkey });
      const r = await post(app, '/api/auth/login-user', { event: signChallenge(person, 'not the challenge') }, first.cookie);
      assert(r.status === 400 && show(r.json) === show(want), `${what}, ${who}: 400 ${show(want)}; got ${r.status} ${r.text}`);
    }
  }
});

test('a signed event whose tags are not lists gets the failed signature\'s answer', async () => {
  const want = { '/api/auth/login': [200, 'Challenge verification failed'], '/api/auth/login-user': [400, 'Invalid signed event'] };
  for (const [login, [status, message]] of Object.entries(want)) {
    for (const tags of [[null], [7, 'challenge'], [[]], {}, null]) {
      const first = await post(owned, '/api/auth/verify-user', { pubkey: OWNER.pubkey });
      const r = await post(owned, login, { event: { ...signChallenge(OWNER, first.json.challenge), tags } }, first.cookie);
      assert(r.status === status && show(r.json) === show({ success: false, message }), `${login}, tags ${show(tags)}: ${status} ${message}; got ${r.status} ${r.text}`);
    }
  }
});

test('a refused sign-in leaves no signed-in session and spends the challenge', async () => {
  for (const [app, person] of [[owned, STRANGER], [owned, ADMIN], [unowned, OWNER]]) {
    const r = await app.signIn(person, OWNERS_ROUTES);
    assert(r.login.json.success === false, `refused; got ${r.login.text}`);
    for (const cookie of new Set([r.check.cookie, r.cookie])) {
      const s = await statusOf(app, cookie);
      assert(signedOut(s), `no signed-in session; got ${show(s)}`);
      // This route reads the session's key on its own.
      const c = (await app.ask({ path: '/api/auth/user-classification', cookie })).json;
      assert(c.classification === 'unauthenticated' && c.pubkey === null, `the refused key is not on the session; got ${show(c)}`);
      // The same signed event again, at both sign-ins: its challenge is spent.
      for (const p of ['/api/auth/login', '/api/auth/login-user']) {
        const again = await post(app, p, { event: r.event }, cookie);
        assert(again.status === 400 && again.json.message === 'No active authentication session', `${p}: the challenge is spent; got ${again.status} ${again.text}`);
      }
    }
  }
});

test('any key signs in at the general sign-in, which answers its role once the signature is checked', async () => {
  for (const [who, person, isOwner] of [['the owner', OWNER, true], ['an admin', ADMIN, true], ['a stranger', STRANGER, false]]) {
    const r = await owned.signIn(person);
    const want = { success: true, message: 'Authentication successful', isOwner, isCustomer: false, pubkey: person.pubkey };
    assert(r.login.status === 200 && show(r.login.json) === show(want), `${who}: ${show(want)}; got ${r.login.status} ${r.login.text}`);
    const s = await statusOf(owned, r.cookie);
    assert(s.authenticated === true && s.pubkey === person.pubkey, `${who} is signed in; got ${show(s)}`);
  }
});

// Each sign-in route, with the check before it and its answer to a signed event that does not hold.
const SIGN_INS = [
  { ...OWNERS_ROUTES, refusal: [200, { success: false, message: 'Challenge verification failed' }] },
  { check: '/api/auth/verify-user', login: '/api/auth/login-user', refusal: [400, { success: false, message: 'Invalid signed event' }] },
];

/** Ask for a challenge and answer it with this text. → { first, r, cookie }: both answers, and the last cookie. */
async function signInWith({ check, login }, signed) {
  const first = await post(owned, check, { pubkey: OWNER.pubkey });
  const r = await post(owned, login, { event: signChallenge(OWNER, first.json.challenge, signed) }, first.cookie);
  return { first, r, cookie: r.cookie || first.cookie };
}

test('each of the sign-in texts signs in, at both sign-ins', async () => {
  assert(SIGN_IN_TEXTS.length > 0, 'control: there are sign-in texts');
  for (const route of SIGN_INS) {
    for (const content of SIGN_IN_TEXTS) {
      const { r, cookie } = await signInWith(route, { content });
      assert(r.status === 200 && r.json.success === true, `${route.login}, ${show(content)}: signs in; got ${r.status} ${r.text}`);
      const s = await statusOf(owned, cookie);
      assert(s.authenticated === true && s.pubkey === OWNER.pubkey, `${route.login}, ${show(content)}: and is signed in; got ${show(s)}`);
    }
  }
});

test('any other text is refused at both sign-ins, leaves the session signed out and spends the challenge', async () => {
  const others = [
    ['no text', { content: '' }],
    ['no text, with one more tag', { content: '', tags: [['note', 'one more tag']] }],
    ['another text', { content: 'Good morning' }],
    ...SIGN_IN_TEXTS.flatMap((text) => [text.toLowerCase(), text.toUpperCase(), `${text} `, ` ${text}`, `${text}${NL}`, `${text} for today`, text.split(' ')[0]].map((content) => [show(content), { content }])),
  ];
  for (const route of SIGN_INS) {
    const [status, body] = route.refusal;
    for (const [what, signed] of others) {
      const { first, r, cookie } = await signInWith(route, signed);
      assert(r.status === status && show(r.json) === show(body), `${route.login}, ${what}: ${status} ${show(body)}; got ${r.status} ${r.text}`);
      const s = await statusOf(owned, cookie);
      assert(signedOut(s), `${route.login}, ${what}: the session is signed out; got ${show(s)}`);
      const again = await post(owned, route.login, { event: signChallenge(OWNER, first.json.challenge) }, cookie);
      assert(again.status === 400 && again.json.message === 'No active authentication session', `${route.login}, ${what}: the challenge is spent, also for a sign-in text; got ${again.status} ${again.text}`);
      assert(signedOut(await statusOf(owned, cookie)), `${route.login}, ${what}: and the session is still signed out`);
    }
  }
});

const MARK = 'text of an error, from /a/made-up/path';

/** Make each handler fail; → [what, answer, the body it owes]. */
async function failures() {
  const out = [];
  for (const p of CHECKS) {
    for (const pubkey of [{ a: MARK }, [OWNER.pubkey], 7, true]) out.push([`${p} with ${show(pubkey)}`, await post(owned, p, { pubkey }), { error: 'The sign-in check failed.' }]);
  }
  for (const [check, login, message] of [['/api/auth/verify', '/api/auth/login', 'The sign-in failed.'], ['/api/auth/verify-user', '/api/auth/login-user', 'Internal server error during login']]) {
    const first = await post(owned, check, { pubkey: OWNER.pubkey });
    const event = signChallenge(OWNER, first.json.challenge);
    await owned.failNextSave(MARK);
    out.push([login, await post(owned, login, { event }, first.cookie), { success: false, message }]);
  }
  return out;
}

test('a failed sign-in answers one fixed sentence', async () => {
  for (const [what, r, want] of await failures()) {
    assert(r.status === 500 && show(r.json) === show(want), `${what}: 500 ${show(want)}; got ${r.status} ${r.text}`);
  }
});

// The lines of the shared settings reader (src/utils/config.js), which are not the handshake's.
const READER = /^(?:Reading config for [A-Z_]+ from \S+|Found [A-Z_]+ \((?:un)?quoted\)|Found [A-Z_]+ \(quoted, empty\): using the default|Trying source command for [A-Z_]+|Source command for [A-Z_]+: (?:not )?found|Using default value for [A-Z_]+)$/;

/** Resolve once the app's log matches. The log comes through a pipe, in the order it was written. */
async function logged(app, pattern) {
  for (let i = 0; i < 200; i++) {
    if (pattern.test(app.log())) return;
    await new Promise((resolve) => { setTimeout(resolve, 25); });
  }
  throw new Error(`control: the app's log holds ${pattern}; got ${app.log().slice(-400)}`);
}

test('the first step asks the settings reader for nothing', async () => {
  const readerLines = () => owned.log().split(NL).filter((l) => READER.test(l));
  owned.clearLog();
  for (const p of CHECKS) for (const person of [OWNER, ADMIN, STRANGER]) await post(owned, p, { pubkey: person.pubkey });
  // A failed check is logged, and asks for no setting. Once its line is here, so is all that was written before it.
  await post(owned, CHECKS[0], { pubkey: 7 });
  await logged(owned, /^\[failure\] sign-in check/m);
  assert(readerLines().length === 0, `the settings reader was not called; got ${readerLines().join(NL)}`);
  await owned.signIn(OWNER, OWNERS_ROUTES);
  await logged(owned, /^Reading config for BRAINSTORM_OWNER_PUBKEY /m);
});

test('the handshake logs no key and no path', async () => {
  for (const app of [owned, unowned]) {
    app.clearLog();
    for (const person of [OWNER, ADMIN, STRANGER]) {
      await app.signIn(person, OWNERS_ROUTES);
      await app.signIn(person);
      const first = await post(app, CHECKS[0], { pubkey: person.pubkey });
      await post(app, '/api/auth/login', { event: signChallenge(person, 'not the challenge') }, first.cookie);
    }
  }
  await failures();
  // Four handlers failed, each logged through the shared helper. The log comes through a pipe, so the last line can
  // arrive after the answer to the request that wrote it: wait for it before anything is read.
  const failed = () => owned.log().split(NL).filter((l) => l.startsWith('[failure] sign-in'));
  for (let i = 0; i < 200 && failed().length < 10; i++) await new Promise((resolve) => { setTimeout(resolve, 25); });
  assert(failed().length === 10, `control: the log is read, and holds one line for each failure; got ${failed().length}`);
  for (const app of [owned, unowned]) {
    const lines = app.log().split(NL).filter(Boolean);
    const keys = [OWNER, ADMIN, STRANGER].flatMap((p) => [p.pubkey, p.pubkey.slice(0, 8)]);
    const withKey = lines.filter((l) => keys.some((k) => l.includes(k)));
    assert(withKey.length === 0, `no line holds a key, whole or in part; got ${withKey.slice(0, 5).join(NL)}`);
    // A path, or a line of the conf file. A frame of a logged failure names a file of this checkout, as ADR 0008 has it.
    const own = lines.filter((l) => !READER.test(l));
    const withPath = own.filter((l) => /(?:^|[\s'"`(:])\/[\w.-]+/.test(l) || /\.conf\b|SESSION_SECRET|OWNER_PUBKEY/.test(l));
    assert(withPath.length === 0, `no line of the handshake's holds a path or configuration text; got ${withPath.slice(0, 5).join(NL)}`);
    assert(!app.log().includes(MARK), 'nor an error\'s text');
  }
});

/**
 * Run a sign-in page's own script against the real app, with a stand-in page and Nostr extension, and press its button.
 * → { before: what the status line said until the extension was asked to sign, after: what it said from then on,
 *     asked: whether it was asked, inside: what the status line holds beside its text, read: the fields the page read
 *     from the check's answer }
 */
async function pressSignIn(page, app, person, pubkey = person.pubkey) {
  const html = fs.readFileSync(path.join(ROOT, 'public/pages', page), 'utf8');
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join(NL);
  const seen = { before: [], after: [], asked: false, inside: [], read: new Set() };
  const status = {
    style: {},
    appendChild: (el) => { seen.inside.push(el); },
    set textContent(text) { seen.inside = []; seen[seen.asked ? 'after' : 'before'].push(text); },
  };
  let press = null;
  const button = { addEventListener: (_, fn) => { press = fn; } };
  const window = {
    location: {},
    addEventListener: () => {},
    nostr: {
      getPublicKey: async () => pubkey,
      // As JSON: the page's objects belong to its own context, and nostr-tools takes only this one's.
      signEvent: async (event) => { seen.asked = true; return require('nostr-tools').finalizeEvent(JSON.parse(JSON.stringify(event)), person.sk); },
    },
  };
  const document = {
    addEventListener: (name, fn) => { if (name === 'DOMContentLoaded') fn(); },
    getElementById: (id) => ({ signInBtn: button, signInStatus: status }[id]),
    createElement: () => ({}),
  };
  let cookie = null;
  const fetch = async (p, { method, body }) => {
    const r = await app.ask({ method, path: p, body: JSON.parse(body), cookie });
    cookie = r.cookie || cookie;
    const answer = CHECKS.includes(p) ? new Proxy(r.json, { get: (o, k) => { seen.read.add(k); return o[k]; } }) : r.json;
    return { json: async () => answer };
  };
  vm.runInNewContext(script, { window, document, fetch, console: { log() {}, error() {} }, setTimeout: () => {} });
  await press();
  return seen;
}

test('a sign-in page says nothing of whose key it is before the signature, and reads no details from the check', async () => {
  const PAGES = [['sign-in-owner.html', 'Authentication failed: Only the owner can sign in here.'], ['sign-in.html', 'Guest authentication successful! Redirecting to sign up page...']];
  for (const [page, strangersEnd] of PAGES) {
    const said = [];
    for (const [who, person] of [['the owner', OWNER], ['a stranger', STRANGER]]) {
      const r = await pressSignIn(page, owned, person);
      const end = r.after[r.after.length - 1] || '';
      assert(r.asked && (person === OWNER ? /successful! Redirecting/.test(end) : end === strangersEnd), `control: ${page} runs to its end for ${who}; got ${show(r.after)}`);
      const claim = r.before.find((text) => /match|owner|success|authenticated|authorized/i.test(text));
      assert(!claim, `${page}, ${who}: nothing is claimed before the signature; got ${show(claim)}`);
      said.push(show(r.before).split(person.pubkey.slice(0, 8)).join('<key>'));
      assert(!r.read.has('details') && !r.read.has('isOwner'), `${page}, ${who}: reads ${show([...r.read].map(String))} from the check`);
    }
    assert(said[0] === said[1], `${page}: the owner and a stranger read the same words; got ${said.join(' / ')}`);

    const refused = await pressSignIn(page, owned, STRANGER, 'abc');
    assert(!refused.asked && refused.before.some((text) => text.endsWith(': Invalid pubkey format. Must be 64-character hex string.')), `${page}: a refused check is told, and nothing is signed; got ${show(refused.before)}`);
    assert(!refused.read.has('details'), `${page}: a refusal's details are not read`);
    if (page === 'sign-in-owner.html') assert(refused.inside.length === 0, 'the owner\'s page adds nothing to the refusal\'s sentence');
  }
});

test('a sign-in page shows the server\'s sentence when a step is refused for want of HTTPS', async () => {
  const SENTENCE = 'This instance keeps its session only over HTTPS.';
  // Neither step over HTTPS, then the first one alone.
  const arriving = (secure) => ({ ask: (o) => overHttps.ask({ ...o, headers: secure(o.path) ? { 'X-Forwarded-Proto': 'https' } : {} }) });
  for (const [page, first] of [['sign-in-owner.html', 'Unauthorized: '], ['sign-in.html', 'Authentication failed: ']]) {
    const refused = await pressSignIn(page, arriving(() => false), OWNER);
    assert(!refused.asked && refused.before[refused.before.length - 1] === `${first}${SENTENCE}`, `${page}, the first step; got ${show(refused.before)}`);
    const later = await pressSignIn(page, arriving((p) => CHECKS.includes(p)), OWNER);
    assert(later.asked && later.after[later.after.length - 1] === `Authentication failed: ${SENTENCE}`, `${page}, the signed step; got ${show(later.after)}`);
  }
});

test('a sign-in page shows the usual words for any other refusal', async () => {
  const other = { success: false, message: 'The usual words.', code: 'another', error: 'Not for the page.' };
  for (const [page, first] of [['sign-in-owner.html', 'Unauthorized: '], ['sign-in.html', 'Authentication failed: ']]) {
    for (const refusal of [other, { ...other, code: undefined }]) {
      const refusing = (step) => ({ ask: async (o) => (step(o.path) ? { json: refusal, cookie: null } : owned.ask(o)) });
      const refused = await pressSignIn(page, refusing((p) => CHECKS.includes(p)), OWNER);
      assert(!refused.asked && refused.before[refused.before.length - 1] === `${first}The usual words.`, `${page}, the first step; got ${show(refused.before)}`);
      const later = await pressSignIn(page, refusing((p) => !CHECKS.includes(p)), OWNER);
      assert(later.asked && later.after[later.after.length - 1] === 'Authentication failed: The usual words.', `${page}, the signed step; got ${show(later.after)}`);
    }
  }
});

test('the API description says what the handshake answers', async () => {
  const doc = require('js-yaml').load(fs.readFileSync(path.join(ROOT, 'src/api/openapi.yaml'), 'utf8'));
  const deref = (s) => (s && s.$ref ? s.$ref.slice(2).split('/').reduce((o, k) => o && o[k], doc) : s);
  const fields = (p, status) => {
    const answer = doc.paths[p].post.responses[status];
    const schema = answer && answer.content && deref(answer.content['application/json'].schema);
    return schema ? Object.keys(schema.properties).sort() : null;
  };
  for (const p of CHECKS) {
    const good = await post(owned, p, { pubkey: STRANGER.pubkey });
    const wrong = await post(owned, p, { pubkey: 'abc' });
    const told = [...new Set([...Object.keys(good.json), ...Object.keys(wrong.json)])].sort();
    assert(show(fields(p, '200')) === show(told), `${p}: the described fields of a 200 are ${show(told)}; got ${show(fields(p, '200'))}`);
    assert(show(fields(p, '400')) === show(['error']) && show(fields(p, '500')) === show(['error']), `${p}: a 400 and a 500 are described, each with error`);
    assert(show(Object.keys(deref(doc.paths[p].post.requestBody.content['application/json'].schema).properties)) === show(['pubkey']), `${p}: the request holds pubkey`);
  }
  for (const p of ['/api/auth/login', '/api/auth/login-user']) {
    assert(show(Object.keys(deref(doc.paths[p].post.requestBody.content['application/json'].schema).properties)) === show(['event']), `${p}: the request holds event`);
  }
  // Both 400s of the owner's sign-in, judged by a JSON Schema validator: `oneOf` holds when exactly one body matches.
  const Ajv = require('ajv');
  const ajv = new Ajv({ strict: false, validateSchema: false });
  ajv.addSchema(doc, 'api');
  const refusal = ajv.compile({ $ref: 'api#/paths/~1api~1auth~1login/post/responses/400/content/application~1json/schema' });
  const noEvent = await post(owned, '/api/auth/login', {});
  const noChallenge = await post(owned, '/api/auth/login', { event: signChallenge(OWNER, 'none was given') });
  for (const [what, r] of [['no event', noEvent], ['no challenge', noChallenge]]) {
    assert(r.status === 400 && refusal(r.json), `the owner's sign-in, ${what}: the 400 is as described; got ${r.status} ${r.text}, ${ajv.errorsText(refusal.errors)}`);
  }
  assert(!refusal({}) && !refusal({ ...noEvent.json, ...noChallenge.json }), 'control: a body of neither kind, or of both, is not as described');
  assert(show(fields('/api/auth/login', '403')) === show(['message', 'success']), 'the owner\'s sign-in describes its 403');
  const told = Object.keys((await owned.signIn(STRANGER)).login.json).sort();
  assert(show(fields('/api/auth/login-user', '200')) === show(told), `the general sign-in's described fields are ${show(told)}; got ${show(fields('/api/auth/login-user', '200'))}`);
});

async function run() {
  console.log(`${NL}=== sign-in handshake ===`);
  let pass = 0, fail = 0;
  const failed = [];
  try {
    // What any visitor is answered on a public brain; test/read-access-gate.test.js holds a private one's answers.
    owned = await startBuiltApp({ readAccess: 'public', conf: [`export BRAINSTORM_OWNER_PUBKEY="${OWNER.pubkey}"`, `export BRAINSTORM_ADMIN_PUBKEYS="${ADMIN.pubkey}"`] });
    overHttps = await startBuiltApp({ readAccess: 'public', conf: [`export BRAINSTORM_OWNER_PUBKEY="${OWNER.pubkey}"`], env: { TAPESTRY_SECURE_COOKIE: 'on' } });
    unowned = await startBuiltApp({ readAccess: 'public', conf: ['export BRAINSTORM_OWNER_PUBKEY=""', 'export BRAINSTORM_ADMIN_PUBKEYS=""'] });
    for (const [name, fn] of tests) {
      try { await fn(); console.log(`  PASS  ${name}`); pass++; } catch (err) {
        console.log(`  FAIL  ${name}${NL}        ${err.message}`);
        failed.push({ name, message: err.message });
        fail++;
      }
    }
  } finally {
    for (const app of [owned, unowned, overHttps]) if (app) await app.stop();
  }
  console.log(`${NL}sign-in handshake: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures: failed, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
