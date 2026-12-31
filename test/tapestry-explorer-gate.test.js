'use strict';
/**
 * tapestry-explorer-read #1: the Explorer's own role check, the gate (ADR tapestry-explorer-read/0001 Decision 3, and
 * Implementation notes, "Shared logic, testable by node").
 *
 * Story: engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0001-the-explorer-frame-and-a-concept-list-read.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.test-plan.md
 *
 * Stack-free, pure module tests over src/lib/explorerGate.js. No request, no render, no global, no env key, no timer.
 * Each test loads the module fresh, inside the test, and fails with a message naming the ADR when it is missing. The
 * gate's fields are the plan's ("Names this plan fixes"): state, pubkey, classification, stood, checkNumber,
 * checkRunning, checkWaiting and signIn. `classify(status, body, parseFailed)`'s answer is opaque here: the tests pass
 * it to `onCheckDone` and read the gate that comes back. Every transition goes through `step`, which checks that the
 * gate and every argument it was given are unchanged (G17), that the gate it returns has the plan's fields, and that
 * checkNumber rises by 0 or 1 and a rise leaves a check running ("a check starts exactly when it rises"). From the
 * plan's field meanings it also checks: a waiting check implies a running one; signIn 'waiting' implies a waiting
 * check; signIn 'running' implies a running check; state 'checking' implies a running check.
 *
 *   G1..G3    the start; the state each answer gives; X212's "Try again"                         [role check]
 *   G4        one check at a time, and an answer with a stale number                              [ADR seams]
 *   G5..G7    "Sign out" on an owner's page, on a refusal, and one whose check fails              [signed out]
 *   G8..G10   the page's own "Sign in": from X26 and X29, ending behind a running check, login() throwing
 *   G11..G14  a read's 401 and 403: during the sign-out check, with no check running, on an admin's page
 *   G15, G16  opensTable and menuUser                                                             [ADR seams]
 *   G17       the gate is pure
 *   G18, G19  a read's other statuses change nothing; a waiting check that starts after a failure shows X21
 *
 * The ADR's "Testing seams" gate list (ADR lines 244-259), item by item:
 *   an ordinary visit makes one check ................................................ G1 (and G2's single check)
 *   a failed first check, then "Try again": X21, then the answer; unauthenticated gives X26 ...................... G3
 *   "Sign out" on an owner's page: X29 after one check, and no account menu after it ............................. G5
 *   "Sign out" on a refusal: X26 ................................................................................. G6
 *   "Sign out" whose check fails: the page stays as it was, and a later one still answers (Amendment 3) ......... G7
 *   a sign-in from X26 with a new pubkey, and from X29 with the same pubkey: one check each, opensTable once ...... G8
 *   a sign-in whose end comes while a check runs: it ends when the waiting check answers ........................ G9
 *   login() throws: no check, the page unchanged, "Sign in" enabled again ...................................... G10
 *   a trigger, a 403 or onSignInEnd(ok) while a check runs: one waiting check; a 401 or onSignInStart: none .... G4
 *   an answer with a stale check number: no change ............................................................... G4
 *   a 403 while the sign-out check runs: refused, then one waiting check ....................................... G12
 *   a 401 while the sign-out check runs: X29, and the check's answer keeps X29 ................................. G11
 *   an admin's page, then a read's 403: refused, pubkey held, no classification, flag cleared, one check ....... G14
 *   a failed names read, then the table's "Try again": no role check (the gate's share; the read itself is P17) . G18
 *   opensTable false for the same role, true from X29 or a refusal into owner ................................. G15
 *
 * EXPECTED NOW (pre-implementation): every test FAILS, each on its own, because src/lib/explorerGate.js does not exist
 * ("src/lib/explorerGate.js does not exist yet ..."). No test here is a guard that passes now.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const GATE_FILE = path.join(ROOT, 'src/lib/explorerGate.js');
const ADR = 'ADR tapestry-explorer-read/0001';

// ── harness ────────────────────────────────────────────────────────────────────────────────────────────────────────

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }

// Fixture keys, built, never typed out. No live key appears here.
const OWNER = '1a'.repeat(32);
const ADMIN = '4d'.repeat(32);
const STRANGER = '6f'.repeat(32);
const HELPER = '2b'.repeat(32);
const ADMIN_TWO = '5e'.repeat(32);
const KEY_NAMES = [[OWNER, 'OWNER'], [ADMIN, 'ADMIN'], [STRANGER, 'STRANGER'], [HELPER, 'HELPER'], [ADMIN_TWO, 'ADMIN_TWO']];
const named = (s) => KEY_NAMES.reduce((t, [k, n]) => t.split(k).join(`<${n}>`), String(s));
const show = (v) => named(JSON.stringify(v === undefined ? null : v));

const STATES = ['checking', 'failed', 'signed-out', 'refused', 'owner', 'admin', 'signed-out-during-visit'];
const SIGN_IN = ['none', 'pending', 'waiting', 'running'];
const FIELDS = ['state', 'pubkey', 'classification', 'stood', 'checkNumber', 'checkRunning', 'checkWaiting', 'signIn'];
const FUNCS = ['initialGate', 'classify', 'onCheckDone', 'onTrigger', 'onSignInStart', 'onSignInEnd', 'onReadStatus', 'opensTable', 'menuUser'];
const fields = (g) => Object.fromEntries(FIELDS.map((f) => [f, g == null ? undefined : g[f]]));

/** A canonical text of a plain value, keys sorted, so two values compare by content. */
function canon(v) {
  if (v === undefined) return 'undefined';
  if (typeof v === 'function') return 'function';
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;
  return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`;
}
const same = (a, b) => canon(a) === canon(b);

/** Loads src/lib/explorerGate.js fresh, inside the test, and checks the functions this test needs. */
function gateLib(id, names) {
  if (!fs.existsSync(GATE_FILE)) {
    throw new Error(`src/lib/explorerGate.js does not exist yet; ${id} needs it to export ${names.join(', ')} (${ADR}, Decision 3 and Implementation notes, "Shared logic, testable by node")`);
  }
  let G;
  try {
    delete require.cache[require.resolve(GATE_FILE)];
    G = require(GATE_FILE);
  } catch (err) {
    throw new Error(`src/lib/explorerGate.js does not load under node: ${String(err && err.message).split('\n')[0]} (${ADR}, Implementation notes: plain CommonJS, no requires)`);
  }
  const missing = names.filter((n) => !G || typeof G[n] !== 'function');
  assert(!missing.length, `src/lib/explorerGate.js must export ${missing.join(', ')} as functions; ${id} calls them (${ADR}, Implementation notes)`);
  return G;
}

/** Calls G[fn] and checks it changed none of its arguments (G17). */
function call(G, fn, ...args) {
  const before = args.map(canon);
  const out = G[fn](...args);
  args.forEach((a, i) => {
    const what = i === 0 && fn !== 'classify' ? 'the gate it was given' : `its argument ${i + 1}`;
    assert(canon(a) === before[i], `${fn} changed ${what}: before ${named(before[i])}, after ${named(canon(a))} (G17; ${ADR} Implementation notes: each transition is a pure function that returns the new gate)`);
  });
  return out;
}

/** The plan's field contract, checked on every gate a transition returns. */
function wellFormed(g, where) {
  assert(g && typeof g === 'object' && !Array.isArray(g), `${where} returned ${show(g)}, not a gate (plan, "Names this plan fixes": the gate is a plain object)`);
  const bad = [];
  if (!STATES.includes(g.state)) bad.push(`state ${show(g.state)} (one of ${STATES.join(', ')})`);
  if (!(g.pubkey === null || typeof g.pubkey === 'string')) bad.push(`pubkey ${show(g.pubkey)} (a hex string or null)`);
  if (!(g.classification === null || typeof g.classification === 'string')) bad.push(`classification ${show(g.classification)} (a string or null)`);
  if (typeof g.stood !== 'boolean') bad.push(`stood ${show(g.stood)} (true or false)`);
  if (!Number.isInteger(g.checkNumber) || g.checkNumber < 1) bad.push(`checkNumber ${show(g.checkNumber)} (a whole number, 1 at the start)`);
  if (typeof g.checkRunning !== 'boolean') bad.push(`checkRunning ${show(g.checkRunning)} (true or false)`);
  if (typeof g.checkWaiting !== 'boolean') bad.push(`checkWaiting ${show(g.checkWaiting)} (true or false)`);
  if (!SIGN_IN.includes(g.signIn)) bad.push(`signIn ${show(g.signIn)} (one of ${SIGN_IN.join(', ')})`);
  assert(!bad.length, `${where} returned a gate with ${bad.join('; ')} (plan, "Names this plan fixes", the gate's fields)`);
  assert(!g.checkWaiting || g.checkRunning, `${where} returned a gate where one more check waits but none runs; the waiting check runs when the running one answers (${ADR} Decision 3, "One check at a time"): ${show(fields(g))}`);
  assert(g.signIn !== 'waiting' || g.checkWaiting, `${where} returned signIn 'waiting' with no waiting check (plan: 'waiting' means the sign-in's check waits): ${show(fields(g))}`);
  assert(g.signIn !== 'running' || g.checkRunning, `${where} returned signIn 'running' with no check running (plan: 'running' means the sign-in's check runs): ${show(fields(g))}`);
  assert(g.state !== 'checking' || g.checkRunning, `${where} returned state 'checking' with no check running; 'checking' is the state in which the page shows X21 while a check runs (plan; ${ADR} Decision 3): ${show(fields(g))}`);
}

/** One transition: pure (G17), well formed, and checkNumber rises by 0 or 1, a rise leaving a check running. */
function step(G, fn, g, ...args) {
  const out = call(G, fn, g, ...args);
  wellFormed(out, `${fn}(${[fields(g).state, ...args.map((a) => (a && typeof a === 'object' ? '…' : String(a)))].join(', ')})`);
  const rise = out.checkNumber - g.checkNumber;
  assert(rise === 0 || rise === 1, `${fn} moved checkNumber from ${g.checkNumber} to ${out.checkNumber}; it rises by 1 each time a check starts and never falls (plan, "Names this plan fixes")`);
  assert(rise === 0 || out.checkRunning, `${fn} raised checkNumber to ${out.checkNumber} but no check runs; a check starts exactly when the number rises (plan; ${ADR} Implementation notes)`);
  return out;
}

/** Checks the named fields of a gate. */
function expect(g, want, where, cite) {
  const keys = Object.keys(want);
  const wrong = keys.filter((k) => !same(g[k], want[k]));
  if (!wrong.length) return;
  const got = Object.fromEntries(keys.map((k) => [k, g[k]]));
  throw new Error(`${where}: expected ${show(want)}, got ${show(got)} (${cite})`);
}

// ── the role check's answers, shaped as src/api/auth/getUserClassification.js sends them ────────────────────────────

const ANSWERS = {
  owner: { status: 200, body: { success: true, classification: 'owner', pubkey: OWNER, assistantPubkey: HELPER, ownAssistantPubkey: HELPER, ownKeyUnreadable: false } },
  admin: { status: 200, body: { success: true, classification: 'admin', pubkey: ADMIN, assistantPubkey: HELPER, ownAssistantPubkey: HELPER } },
  adminTwo: { status: 200, body: { success: true, classification: 'admin', pubkey: ADMIN_TWO, assistantPubkey: HELPER, ownAssistantPubkey: HELPER } },
  guest: { status: 200, body: { success: true, classification: 'guest', pubkey: STRANGER, assistantPubkey: null, ownAssistantPubkey: null, customerStatus: null, signUpOpen: false } },
  customer: { status: 200, body: { success: true, classification: 'customer', pubkey: STRANGER, customerId: 'c1', assistantPubkey: HELPER, ownAssistantPubkey: HELPER } },
  otherRole: { status: 200, body: { success: true, classification: 'reader', pubkey: STRANGER } },
  out: { status: 200, body: { success: true, classification: 'unauthenticated', pubkey: null, assistantPubkey: null, ownAssistantPubkey: null } },
  // A private instance answers a visitor's check like any other read (src/lib/readAccess.js).
  gated: { status: 401, body: { success: false, code: 'sign-in-required', error: 'Sign in as the owner or an admin to open this.' } },
  // Each of these is `failed` (X212), Decision 3, "The check".
  network: { status: null, body: null },
  s500: { status: 500, body: { success: false, error: 'Failed to determine user classification' } },
  s503Owner: { status: 503, body: { success: true, classification: 'owner', pubkey: OWNER } },
  notJson: { status: 200, body: null, parseFailed: true },
  successFalse: { status: 200, body: { success: false, classification: 'owner', pubkey: OWNER } },
  successMissing: { status: 200, body: { classification: 'owner', pubkey: OWNER } },
  successText: { status: 200, body: { success: 'true', classification: 'owner', pubkey: OWNER } },
  noClassification: { status: 200, body: { success: true, pubkey: OWNER } },
  nullBody: { status: 200, body: null },
  ownerNoKey: { status: 200, body: { success: true, classification: 'owner', pubkey: null } },
  adminNoKey: { status: 200, body: { success: true, classification: 'admin' } },
  guestNoKey: { status: 200, body: { success: true, classification: 'guest', pubkey: null } },
};
const FAILURES = ['network', 's500', 's503Owner', 'notJson', 'successFalse', 'successMissing', 'successText', 'noClassification', 'nullBody', 'ownerNoKey', 'adminNoKey', 'guestNoKey'];
const FAILURE_WORDS = {
  network: 'a network failure (null status)', s500: 'a 500', s503Owner: 'a 503 whose body names the owner',
  notJson: 'an answer that is not JSON', successFalse: 'success false', successMissing: 'no success field',
  successText: "success the text 'true'",
  noClassification: 'no classification', nullBody: 'a null body', ownerNoKey: 'owner with a null pubkey',
  adminNoKey: 'admin with no pubkey', guestNoKey: 'guest with a null pubkey',
};

/** classify's answer for a fixture, opaque. A fresh copy of the body each time, and classify must leave it unchanged. */
function classified(G, key) {
  const a = ANSWERS[key];
  const body = a.body === null ? null : JSON.parse(JSON.stringify(a.body));
  return call(G, 'classify', a.status, body, !!a.parseFailed);
}

/** Answers the running check with a fixture. */
function answer(G, g, key) {
  assert(g.checkRunning === true, `no check runs to answer with ${key}: ${show(fields(g))}`);
  return step(G, 'onCheckDone', g, g.checkNumber, classified(G, key));
}

const start = (G) => {
  const g = G.initialGate();
  wellFormed(g, 'initialGate()');
  return g;
};
function ownerPage(G) {
  const g = answer(G, start(G), 'owner');
  expect(g, { state: 'owner', pubkey: OWNER, checkRunning: false }, "the first check's owner answer", `${ADR} Decision 3, "The check": owner with a pubkey enters`);
  return g;
}
function adminPage(G) {
  const g = answer(G, start(G), 'admin');
  expect(g, { state: 'admin', pubkey: ADMIN, checkRunning: false }, "the first check's admin answer", `${ADR} Decision 3, "The check": admin with a pubkey enters`);
  return g;
}
/** "Sign out" pressed on a page with no check running: logout() settled, one check starts. */
function signOutCheck(G, from) {
  const page = from || ownerPage(G);
  const g = step(G, 'onTrigger', page, 'sign-out');
  expect(g, { checkNumber: page.checkNumber + 1, checkRunning: true, checkWaiting: false }, `"Sign out" on the ${page.state} page`, `${ADR} Decision 3, "Sign out" from the account menu: only then checks`);
  return g;
}
/** X29 reached through a read's 401 while the owner's sign-out check still runs (P26's path). */
function x29WithCheckRunning(G) {
  const g = step(G, 'onReadStatus', signOutCheck(G), 401);
  expect(g, { state: 'signed-out-during-visit', checkNumber: 2, checkRunning: true, checkWaiting: false }, 'a 401 while the sign-out check runs', `${ADR} Decision 3, "After the page opened": a 401 moves the page to X29`);
  return g;
}
const rises = (seq) => seq[seq.length - 1].checkNumber - seq[0].checkNumber;
function opensCount(G, seq) {
  let n = 0;
  for (let i = 1; i < seq.length; i++) {
    const o = call(G, 'opensTable', seq[i - 1], seq[i]);
    assert(o === true || o === false, `opensTable returned ${show(o)}, not true or false (${ADR} Implementation notes)`);
    if (o) n++;
  }
  return n;
}

// ── G1..G3: the start, each answer, X212's "Try again" ─────────────────────────────────────────────────────────────

test('G1: initialGate() starts in checking with check 1 running and holds nobody, and an ordinary visit makes that one check alone', () => {
  const G = gateLib('G1', ['initialGate', 'classify', 'onCheckDone']);
  const g = start(G);
  expect(g, { state: 'checking', pubkey: null, classification: null, stood: false, checkNumber: 1, checkRunning: true, checkWaiting: false, signIn: 'none' },
    'initialGate()', `${ADR} Decision 3, "The start": the gate starts in checking with the first check already running, so no event at mount adds a second`);
  const visited = answer(G, g, 'owner');
  expect(visited, { state: 'owner', checkNumber: 1, checkRunning: false, checkWaiting: false },
    "check 1's owner answer", `${ADR} Testing seams: an ordinary visit makes one check`);
});

test('G2: each role-check answer gives the state Decision 3 names, and a failure or a signed-out answer holds no pubkey and no classification', () => {
  const G = gateLib('G2', ['initialGate', 'classify', 'onCheckDone', 'onTrigger']);
  const wrong = [];
  const cases = [
    ['owner', { state: 'owner', pubkey: OWNER, classification: 'owner', stood: true }],
    ['admin', { state: 'admin', pubkey: ADMIN, classification: 'admin', stood: true }],
    ['guest', { state: 'refused', pubkey: STRANGER, classification: 'guest', stood: false }],
    ['customer', { state: 'refused', pubkey: STRANGER, classification: 'customer', stood: false }],
    ['otherRole', { state: 'refused', pubkey: STRANGER, classification: 'reader', stood: false }],
    ['out', { state: 'signed-out', pubkey: null, classification: null, stood: false }],
    ['gated', { state: 'signed-out', pubkey: null, classification: null, stood: false }],
    ...FAILURES.map((k) => [k, { state: 'failed', pubkey: null, classification: null }]),
  ];
  for (const [key, want] of cases) {
    const got = answer(G, start(G), key);
    const all = { ...want, checkNumber: 1, checkRunning: false, checkWaiting: false };
    const off = Object.keys(all).filter((k) => !same(got[k], all[k]));
    if (off.length) wrong.push(`${FAILURE_WORDS[key] || key}: expected ${show(all)}, got ${show(Object.fromEntries(Object.keys(all).map((k) => [k, got[k]])))}`);
  }
  // A failure drops what a read's 403 left of the reader, too.
  for (const key of FAILURES) {
    const got = answer(G, step(G, 'onReadStatus', ownerPage(G), 403), key);
    if (got.state !== 'failed' || got.pubkey !== null || got.classification !== null) {
      wrong.push(`${FAILURE_WORDS[key]} on the check after a 403: expected { state: failed, pubkey: null, classification: null }, got ${show({ state: got.state, pubkey: got.pubkey, classification: got.classification })}`);
    }
  }
  // A refusing answer clears stood even where the reader stood in the page (from the start stood is false anyway).
  for (const [key, classification] of [['guest', 'guest'], ['customer', 'customer'], ['otherRole', 'reader']]) {
    const want = { state: 'refused', pubkey: STRANGER, classification, stood: false };
    const got = answer(G, signOutCheck(G), key);
    if (Object.keys(want).some((k) => !same(got[k], want[k]))) {
      wrong.push(`${key} on the owner's sign-out check: expected ${show(want)}, got ${show(Object.fromEntries(Object.keys(want).map((k) => [k, got[k]])))}`);
    }
  }
  assert(!wrong.length, `${wrong.join('; ')} (${ADR} Decision 3, "The check": owner and admin with a pubkey enter, any other classification with a pubkey is refused, unauthenticated is signed out, and a network failure, a status other than 200, an answer that is not JSON, success other than true, a missing classification or a classification other than unauthenticated with no pubkey is failed; a failure and unauthenticated hold none; stood is cleared whenever the state moves to refused, by a check's answer or by a read's 403)`);
});

test('G3: X212\'s "Try again" starts one check and shows X21, and that check\'s unauthenticated answer gives X26', () => {
  const G = gateLib('G3', ['initialGate', 'classify', 'onCheckDone', 'onTrigger']);
  for (const failure of ['s500', 'network']) {
    const failed = answer(G, start(G), failure);
    expect(failed, { state: 'failed', checkNumber: 1, checkRunning: false }, `the first check's ${FAILURE_WORDS[failure]}`, `${ADR} Decision 3, "The check"`);
    const again = step(G, 'onTrigger', failed, 'try-again');
    expect(again, { state: 'checking', pubkey: null, classification: null, checkNumber: 2, checkRunning: true, checkWaiting: false },
      `onTrigger(failed, 'try-again') after ${FAILURE_WORDS[failure]}`, `${ADR} Decision 3: "Try again" checks again, and a check that starts while the state is failed shows X21`);
    expect(answer(G, again, 'out'), { state: 'signed-out', pubkey: null, classification: null, checkNumber: 2, checkRunning: false, checkWaiting: false },
      'the second check answering unauthenticated', `${ADR} Testing seams: a failed first check, then "Try again": one that answers unauthenticated gives X26`);
    expect(answer(G, again, 'owner'), { state: 'owner', pubkey: OWNER, classification: 'owner', checkNumber: 2, checkRunning: false },
      'the second check answering owner', `${ADR} Decision 3, "The check"`);
  }
});

// ── G4: one check at a time ────────────────────────────────────────────────────────────────────────────────────────

test('G4: during a check, a trigger, a 403 and onSignInEnd(ok) each set one waiting check, never two, and a 401 and onSignInStart set none; none moves the number; the waiting check runs whatever the first answers; a stale answer changes nothing', () => {
  const G = gateLib('G4', ['initialGate', 'classify', 'onCheckDone', 'onTrigger', 'onReadStatus', 'onSignInStart', 'onSignInEnd']);
  const cite = `${ADR} Decision 3, "One check at a time": a check asked for while one runs becomes the one waiting check, never more, and runs when the first one answers`;
  // Three asks while check 2 runs: "Sign out" again, a read's 403, "Sign out" once more.
  const running = signOutCheck(G);
  const t1 = step(G, 'onTrigger', running, 'sign-out');
  expect(t1, { checkNumber: 2, checkRunning: true, checkWaiting: true }, '"Sign out" again while check 2 runs', cite);
  const r403 = step(G, 'onReadStatus', t1, 403);
  expect(r403, { checkNumber: 2, checkRunning: true, checkWaiting: true }, 'a 403 while check 2 runs and one check waits', cite);
  const t2 = step(G, 'onTrigger', r403, 'sign-out');
  expect(t2, { checkNumber: 2, checkRunning: true, checkWaiting: true }, '"Sign out" a third time while check 2 runs', cite);
  const third = answer(G, t2, 'out');
  expect(third, { checkNumber: 3, checkRunning: true, checkWaiting: false }, "check 2's answer", `${cite}; the waiting check's start raises the number`);
  const settled = answer(G, third, 'out');
  expect(settled, { checkNumber: 3, checkRunning: false, checkWaiting: false }, "check 3's answer, after three asks during check 2", `${cite}: one waiting check, never two`);

  // The waiting check runs whatever the running one answers: entering, refused, signed out or failed.
  for (const key of ['owner', 'guest', 'out', 'network']) {
    const waited = step(G, 'onReadStatus', signOutCheck(G), 403);
    expect(answer(G, waited, key), { checkNumber: 3, checkRunning: true, checkWaiting: false },
      `check 2 answering ${FAILURE_WORDS[key] || key} while the 403's check waits`, `${cite}; the waiting check's start raises the number`);
  }

  // A 403 alone during a check makes the waiting check; a 401 starts none, now or later.
  expect(step(G, 'onReadStatus', signOutCheck(G), 403), { checkNumber: 2, checkRunning: true, checkWaiting: true }, 'a 403 while check 2 runs', `${ADR} Decision 3, "After the page opened": a 403 starts one check, or makes it the waiting check if one runs`);
  const x29 = x29WithCheckRunning(G);
  expect(answer(G, x29, 'out'), { checkNumber: 2, checkRunning: false, checkWaiting: false }, "check 2's answer after a 401 during it", `${ADR} Decision 3: a 401 is not one of the five moments a check starts`);

  // A sign-in step during a check leaves the number; the sign-in's end makes the waiting check.
  const signing = step(G, 'onSignInStart', x29);
  expect(signing, { checkNumber: 2, checkRunning: true, checkWaiting: false }, 'onSignInStart while check 2 runs', `${ADR} Implementation notes: onSignInStart marks login() pending`);
  expect(step(G, 'onSignInEnd', signing, true), { checkNumber: 2, checkRunning: true, checkWaiting: true }, 'onSignInEnd(ok) while check 2 runs', `${ADR} Implementation notes: onSignInEnd with ok true starts the sign-in's check or makes it the waiting one`);

  // Stale answers: a number that is not the running check's, or any number when no check runs.
  const ownerAnswer = classified(G, 'owner');
  for (const [g, n, what] of [[third, 2, 'check 2 answering again while check 3 runs'], [third, 4, 'a check 4 that never started'],
    [settled, 3, 'check 3 answering again after it answered'], [settled, 1, 'check 1 answering late, with no check running']]) {
    const out = step(G, 'onCheckDone', g, n, ownerAnswer);
    assert(same(out, g), `${what}: expected the gate unchanged, got ${show(fields(out))} from ${show(fields(g))} (${ADR} Implementation notes: an answer whose number is not the running check's changes nothing)`);
  }
});

// ── G5..G7: "Sign out" ─────────────────────────────────────────────────────────────────────────────────────────────

test('G5: "Sign out" on an owner\'s page starts one check and leaves the page as it is until it answers; its unauthenticated answer gives X29, and menuUser is then null', () => {
  const G = gateLib('G5', ['initialGate', 'classify', 'onCheckDone', 'onTrigger', 'menuUser']);
  const page = ownerPage(G);
  const running = step(G, 'onTrigger', page, 'sign-out');
  expect(running, { state: 'owner', pubkey: OWNER, classification: 'owner', checkNumber: 2, checkRunning: true, checkWaiting: false },
    '"Sign out" on the owner\'s page, its check running', `${ADR} Decision 3: "Sign out" checks once logout() settles, and a check that starts outside checking or failed leaves the page as it is until it answers`);
  const after = answer(G, running, 'out');
  expect(after, { state: 'signed-out-during-visit', pubkey: null, classification: null, checkNumber: 2, checkRunning: false, checkWaiting: false },
    "the sign-out check's unauthenticated answer", `${ADR} Decision 3: that check answers unauthenticated, so an owner moves to X29, and the gate then holds no pubkey`);
  const user = call(G, 'menuUser', after, { pubkey: OWNER, classification: 'owner', profile: { name: 'Ann' } });
  assert(user === null, `menuUser on X29 with AuthContext still holding the owner: expected null, got ${show(user)} (${ADR} Decision 3: the account menu leaves the bar, even if AuthContext later sets the old user back)`);
});

test('G6: "Sign out" on a refusal gives X26', () => {
  const G = gateLib('G6', ['initialGate', 'classify', 'onCheckDone', 'onTrigger', 'menuUser']);
  const refused = answer(G, start(G), 'guest');
  expect(refused, { state: 'refused', pubkey: STRANGER }, "a guest's answer", `${ADR} Decision 3, "The check"`);
  const running = step(G, 'onTrigger', refused, 'sign-out');
  expect(running, { state: 'refused', pubkey: STRANGER, checkNumber: 2, checkRunning: true }, '"Sign out" on the refusal, its check running', `${ADR} Decision 3: any check outside checking or failed leaves the page as it is until it answers`);
  const after = answer(G, running, 'out');
  expect(after, { state: 'signed-out', pubkey: null, classification: null, checkNumber: 2, checkRunning: false },
    "the sign-out check's unauthenticated answer", `${ADR} Decision 3: a refused reader moves to X26, so the refusal's advice to sign in as the owner or an admin stands`);
  assert(call(G, 'menuUser', after, { pubkey: STRANGER, classification: 'guest', profile: null }) === null, `menuUser on X26: expected null (${ADR} Decision 4: no account control while the gate holds no pubkey)`);
  // A refusal reached by a check's answer after the reader stood in the page as the owner gives X26 too.
  const refusedLater = answer(G, signOutCheck(G), 'guest');
  expect(refusedLater, { state: 'refused', pubkey: STRANGER, classification: 'guest' }, "the owner's sign-out check answering guest", `${ADR} Decision 3, "The check"`);
  expect(answer(G, signOutCheck(G, refusedLater), 'out'), { state: 'signed-out', pubkey: null, classification: null },
    '"Sign out" on a refusal that followed the owner\'s page', `${ADR} Decision 3: stood is cleared whenever the state moves to refused, by a check's answer, so a refused reader who signs out gets X26`);
});

test('G7: "Sign out" whose check fails leaves the page as it was, on an owner\'s page, an admin\'s and a refusal, and a later "Sign out" still answers', () => {
  const G = gateLib('G7', ['initialGate', 'classify', 'onCheckDone', 'onTrigger']);
  const cite = `${ADR} Amendment 3: a sign-out's check runs only after a sign-out that isn't known to have worked, and one that fails says nothing about the reader`;
  const pages = [['the owner\'s page', ownerPage(G), 'signed-out-during-visit'], ['an admin\'s page', adminPage(G), 'signed-out-during-visit'],
    ['a refusal', answer(G, start(G), 'guest'), 'signed-out']];
  for (const [where, page, out] of pages) {
    for (const key of FAILURES) {
      const after = answer(G, signOutCheck(G, page), key);
      expect(after, { state: page.state, pubkey: page.pubkey, classification: page.classification, stood: page.stood, checkNumber: 2, checkRunning: false },
        `the sign-out check on ${where}: ${FAILURE_WORDS[key]}`, cite);
      expect(answer(G, signOutCheck(G, after), 'out'), { state: out, pubkey: null, classification: null }, `the next sign-out's check on ${where}, answering unauthenticated`, `${ADR} Decision 3`);
    }
    expect(answer(G, signOutCheck(G, page), 'gated'), { state: out, pubkey: null, classification: null }, `the sign-out check on ${where}, answering 401 as a private instance does`, cite);
  }
});

// ── G8..G10: the page's own "Sign in" ──────────────────────────────────────────────────────────────────────────────

test('G8: a sign-in from X26 with a new pubkey, and from X29 with the same pubkey, makes one check each, and opensTable is true once', () => {
  const G = gateLib('G8', ['initialGate', 'classify', 'onCheckDone', 'onTrigger', 'onSignInStart', 'onSignInEnd', 'opensTable']);
  const cite = `${ADR} Decision 3, "Sign in" from the page: disabled from the press until the sign-in's check answers; when login() resolves the gate starts the sign-in's one check`;
  // A refused reader signs out, then signs in as the owner.
  const x26 = answer(G, signOutCheck(G, answer(G, start(G), 'guest')), 'out');
  expect(x26, { state: 'signed-out', pubkey: null, checkRunning: false }, 'a refused reader signed out', `${ADR} Decision 3`);
  const x29 = answer(G, signOutCheck(G), 'out');
  expect(x29, { state: 'signed-out-during-visit', pubkey: null, checkRunning: false }, 'the owner signed out', `${ADR} Decision 3`);
  for (const [from, label] of [[x26, 'X26'], [x29, 'X29']]) {
    const pending = step(G, 'onSignInStart', from);
    expect(pending, { state: from.state, signIn: 'pending', checkNumber: from.checkNumber, checkRunning: false }, `onSignInStart on ${label}`, `${cite}; login() pending starts no check`);
    const checking = step(G, 'onSignInEnd', pending, true);
    expect(checking, { state: from.state, signIn: 'running', checkNumber: from.checkNumber + 1, checkRunning: true, checkWaiting: false },
      `onSignInEnd(ok) on ${label}`, `${cite}; a check that starts outside checking or failed leaves the page as it is until it answers`);
    const opened = answer(G, checking, 'owner');
    expect(opened, { state: 'owner', pubkey: OWNER, classification: 'owner', signIn: 'none', checkRunning: false, checkWaiting: false },
      `the sign-in's check on ${label} answering owner`, `${cite}; the sign-in ends when that check answers`);
    const seq = [from, pending, checking, opened];
    assert(rises(seq) === 1, `a sign-in from ${label} started ${rises(seq)} checks, expected 1 (${ADR} Testing seams: one check each)`);
    const n = opensCount(G, seq);
    assert(n === 1, `opensTable was true ${n} times across the sign-in from ${label}, expected once (${ADR} Testing seams: opensTable true once)`);
  }
});

test('G9: onSignInEnd while a check runs makes the waiting check with signIn waiting, and the sign-in ends when that check answers', () => {
  const G = gateLib('G9', ['initialGate', 'classify', 'onCheckDone', 'onTrigger', 'onReadStatus', 'onSignInStart', 'onSignInEnd']);
  const cite = `${ADR} Decision 3, "Sign in" from the page: when login() resolves the gate starts the sign-in's one check, or makes it the waiting check if a check runs; the sign-in ends when that check answers`;
  const x29 = x29WithCheckRunning(G);
  const pending = step(G, 'onSignInStart', x29);
  expect(pending, { signIn: 'pending', checkNumber: 2, checkWaiting: false }, 'onSignInStart on X29 while check 2 runs', cite);
  const waiting = step(G, 'onSignInEnd', pending, true);
  expect(waiting, { state: 'signed-out-during-visit', signIn: 'waiting', checkNumber: 2, checkRunning: true, checkWaiting: true }, 'onSignInEnd(ok) while check 2 runs', cite);
  const its = answer(G, waiting, 'out');
  expect(its, { state: 'signed-out-during-visit', signIn: 'running', checkNumber: 3, checkRunning: true, checkWaiting: false },
    "check 2's answer: the sign-in's check starts, and the sign-in has not ended", cite);
  expect(answer(G, its, 'owner'), { state: 'owner', pubkey: OWNER, signIn: 'none', checkNumber: 3, checkRunning: false },
    "the sign-in's check answering owner", cite);
  // The sign-in also ends when its check fails: X212, and "Sign in" is no longer held.
  expect(answer(G, its, 's500'), { state: 'failed', signIn: 'none', checkNumber: 3, checkRunning: false, checkWaiting: false },
    "the sign-in's check answering 500", `${cite}; if it fails, the page shows X212`);
  // The sign-in's waiting check runs whatever the first check answers, an owner answer included.
  const ownerFirst = answer(G, waiting, 'owner');
  expect(ownerFirst, { state: 'owner', signIn: 'running', checkNumber: 3, checkRunning: true, checkWaiting: false },
    "check 2 answering owner while the sign-in's check waits", `${cite}; the waiting check runs when the first one answers`);
  expect(answer(G, ownerFirst, 'owner'), { state: 'owner', signIn: 'none', checkNumber: 3, checkRunning: false }, "the sign-in's check answering owner", cite);

  // A check that answers while login() is still pending is not the sign-in's: the sign-in stays pending.
  const p2 = step(G, 'onSignInStart', x29WithCheckRunning(G));
  const answeredFirst = answer(G, p2, 'out');
  expect(answeredFirst, { signIn: 'pending', checkNumber: 2, checkRunning: false, checkWaiting: false },
    "check 2 answering while login() is pending", `${ADR} Decision 3: "Sign in" stays disabled until the sign-in's check answers, and no check starts while login() is pending`);
  const late = step(G, 'onSignInEnd', answeredFirst, true);
  expect(late, { signIn: 'running', checkNumber: 3, checkRunning: true }, 'login() resolving after check 2 answered', cite);
  expect(answer(G, late, 'owner'), { state: 'owner', signIn: 'none' }, "the sign-in's check answering owner", cite);
});

test('G10: onSignInEnd(g, false) starts no check, sets signIn to none and leaves the page as it was', () => {
  const G = gateLib('G10', ['initialGate', 'classify', 'onCheckDone', 'onTrigger', 'onReadStatus', 'onSignInStart', 'onSignInEnd']);
  const cite = `${ADR} Decision 3: if login() throws, the gate starts no check and the page stays as it was; "Sign in" is enabled again`;
  const x26 = answer(G, start(G), 'out');
  const thrown = step(G, 'onSignInEnd', step(G, 'onSignInStart', x26), false);
  expect(thrown, fields(x26), 'login() throwing on X26', cite);
  // The same while another check runs: it neither starts nor waits.
  const x29 = x29WithCheckRunning(G);
  const thrown2 = step(G, 'onSignInEnd', step(G, 'onSignInStart', x29), false);
  expect(thrown2, fields(x29), 'login() throwing on X29 while check 2 runs', cite);
  expect(answer(G, thrown2, 'out'), { checkNumber: 2, checkRunning: false, checkWaiting: false, signIn: 'none' }, "check 2's answer after login() threw", cite);
});

// ── G11..G14: a read's 401 and 403 ─────────────────────────────────────────────────────────────────────────────────

test('G11: a 401 during the sign-out check gives X29 with no pubkey and no classification, and the check\'s answer keeps X29', () => {
  const G = gateLib('G11', ['initialGate', 'classify', 'onCheckDone', 'onTrigger', 'onReadStatus', 'menuUser']);
  const x29 = step(G, 'onReadStatus', signOutCheck(G), 401);
  expect(x29, { state: 'signed-out-during-visit', pubkey: null, classification: null, checkNumber: 2, checkRunning: true, checkWaiting: false },
    'a 401 while the sign-out check runs', `${ADR} Decision 3, "After the page opened": a 401 moves the page to X29 and drops the held pubkey and classification`);
  assert(call(G, 'menuUser', x29, { pubkey: OWNER, classification: 'owner', profile: null }) === null, `menuUser on X29: expected null (${ADR} Decision 4)`);
  expect(answer(G, x29, 'out'), { state: 'signed-out-during-visit', pubkey: null, classification: null, checkNumber: 2, checkRunning: false },
    "the sign-out check's unauthenticated answer after the 401", `${ADR} Testing seams: a 401 while the sign-out check runs gives X29, and the check's answer keeps X29`);
});

test('G12: a 403 during the sign-out check gives refused and one waiting check', () => {
  const G = gateLib('G12', ['initialGate', 'classify', 'onCheckDone', 'onTrigger', 'onReadStatus']);
  const refused = step(G, 'onReadStatus', signOutCheck(G), 403);
  expect(refused, { state: 'refused', pubkey: OWNER, classification: null, stood: false, checkNumber: 2, checkRunning: true, checkWaiting: true },
    'a 403 while the sign-out check runs', `${ADR} Decision 3, "After the page opened": a 403 moves to refused, drops the classification, clears stood, keeps the pubkey, and makes its check the waiting one if one runs`);
  const next = answer(G, refused, 'out');
  expect(next, { state: 'signed-out', pubkey: null, checkNumber: 3, checkRunning: true, checkWaiting: false },
    "the sign-out check's unauthenticated answer", `${ADR} Decision 3: unauthenticated is X26 once stood is cleared, and the waiting check then runs`);
  expect(answer(G, next, 'out'), { state: 'signed-out', checkNumber: 3, checkRunning: false, checkWaiting: false },
    "the waiting check's answer", `${ADR} Testing seams: a 403 while the sign-out check runs gives refused, then one waiting check`);
});

test('G13: on a page where no check runs, a 401 starts no check and a 403 starts exactly one', () => {
  const G = gateLib('G13', ['initialGate', 'classify', 'onCheckDone', 'onReadStatus']);
  for (const page of [ownerPage(G), adminPage(G)]) {
    expect(step(G, 'onReadStatus', page, 401), { state: 'signed-out-during-visit', pubkey: null, classification: null, checkNumber: 1, checkRunning: false, checkWaiting: false },
      `a 401 on the ${page.state}'s page`, `${ADR} Decision 3, "After the page opened": a 401 moves the page to X29; it is not one of the five moments a check starts`);
    expect(step(G, 'onReadStatus', page, 403), { state: 'refused', pubkey: page.pubkey, classification: null, stood: false, checkNumber: 2, checkRunning: true, checkWaiting: false },
      `a 403 on the ${page.state}'s page`, `${ADR} Decision 3, "After the page opened": a 403 starts one check`);
  }
});

test('G14: an admin\'s page, then a read\'s 403: refused with the pubkey held, one check; its answer naming another pubkey is held, and unauthenticated gives X26', () => {
  const G = gateLib('G14', ['initialGate', 'classify', 'onCheckDone', 'onReadStatus']);
  const refused = step(G, 'onReadStatus', adminPage(G), 403);
  expect(refused, { state: 'refused', pubkey: ADMIN, classification: null, stood: false, checkNumber: 2, checkRunning: true, checkWaiting: false },
    "a 403 on an admin's page", `${ADR} Testing seams: refused, the pubkey held, no classification, the flag cleared, and one check`);
  expect(answer(G, refused, 'guest'), { state: 'refused', pubkey: STRANGER, classification: 'guest', checkNumber: 2, checkRunning: false },
    "that check's answer naming another reader", `${ADR} Decision 3: the 403's check names whoever is signed in now, and the gate holds the answer's pubkey and classification`);
  expect(answer(G, refused, 'out'), { state: 'signed-out', pubkey: null, classification: null, checkRunning: false },
    "that check's unauthenticated answer", `${ADR} Testing seams: if that check answers unauthenticated, X26`);
});

// ── G15, G16: opensTable and menuUser ──────────────────────────────────────────────────────────────────────────────

test('G15: opensTable is false for an answer with the same role, whatever pubkey it names, true from X29 or a refusal into owner and into admin, true from admin into owner and from owner into admin, and false into refused', () => {
  const G = gateLib('G15', ['initialGate', 'classify', 'onCheckDone', 'onTrigger', 'onReadStatus', 'onSignInStart', 'onSignInEnd', 'opensTable']);
  const cite = `${ADR} Implementation notes: opensTable(before, after) is true exactly when the state moves into owner or admin from another state`;
  const wrong = [];
  const check = (before, after, want, what) => {
    const got = call(G, 'opensTable', before, after);
    if (got !== want) wrong.push(`${what} (${before.state} to ${after.state}): expected ${want}, got ${show(got)}`);
  };
  const first = start(G);
  const page = answer(G, first, 'owner');
  check(first, page, true, "the first check's owner answer");
  const ownerRunning = signOutCheck(G, page);
  const ownerAgain = answer(G, ownerRunning, 'owner');
  check(ownerRunning, ownerAgain, false, "an owner answer on the owner's page");
  check(page, ownerAgain, false, "an owner answer on the owner's page, from before its check");
  const adminFirst = start(G);
  const admin = answer(G, adminFirst, 'admin');
  check(adminFirst, admin, true, "the first check's admin answer");
  const adminRunning = signOutCheck(G, admin);
  check(adminRunning, answer(G, adminRunning, 'admin'), false, "an admin answer on an admin's page");
  const adminRefused = step(G, 'onReadStatus', admin, 403);
  check(adminRefused, answer(G, adminRefused, 'admin'), true, "the 403's check on an admin's page answering admin");
  // The cross moves. A check that runs on the owner's page and answers admin, or on an admin's page and answers owner,
  // moves the state into the other role from another state, so the names read runs again for the new role.
  const ownerToAdmin = answer(G, ownerRunning, 'admin');
  expect(ownerToAdmin, { state: 'admin', pubkey: ADMIN }, "the sign-out check on the owner's page answering admin", `${ADR} Decision 3, "The check": admin with a pubkey enters`);
  check(ownerRunning, ownerToAdmin, true, "the sign-out check on the owner's page answering admin");
  const adminToOwner = answer(G, adminRunning, 'owner');
  expect(adminToOwner, { state: 'owner', pubkey: OWNER }, "the sign-out check on an admin's page answering owner", `${ADR} Decision 3, "The check": owner with a pubkey enters`);
  check(adminRunning, adminToOwner, true, "the sign-out check on an admin's page answering owner");
  // The rule follows the state, not the pubkey: another admin answering on an admin's page is the same role, so the
  // table does not open again (Decision 3, "The table's reads": an answer with the same role changes nothing).
  const adminToAdmin = answer(G, adminRunning, 'adminTwo');
  expect(adminToAdmin, { state: 'admin' }, "the sign-out check on an admin's page answering another admin", `${ADR} Decision 3, "The check": admin with a pubkey enters`);
  check(adminRunning, adminToAdmin, false, "the sign-out check on an admin's page answering another admin's pubkey");
  const x29 = answer(G, signOutCheck(G), 'out');
  const x29Checking = step(G, 'onSignInEnd', step(G, 'onSignInStart', x29), true);
  check(x29Checking, answer(G, x29Checking, 'owner'), true, 'the sign-in from X29 answering owner');
  const refused = step(G, 'onReadStatus', ownerPage(G), 403);
  check(page, refused, false, "a 403 on the owner's page");
  check(refused, answer(G, refused, 'owner'), true, "the 403's check answering owner");
  const guestFirst = start(G);
  check(guestFirst, answer(G, guestFirst, 'guest'), false, "the first check's guest answer");
  check(page, x29, false, 'the owner signed out');
  const failFirst = start(G);
  check(failFirst, answer(G, failFirst, 's500'), false, "the first check's failure");
  assert(!wrong.length, `${wrong.join('; ')} (${cite})`);
});

test('G16: menuUser is null with no pubkey; AuthContext\'s user when its pubkey matches, else { pubkey, profile: null }; the gate\'s classification either way, null after a 403', () => {
  const G = gateLib('G16', ['initialGate', 'classify', 'onCheckDone', 'onReadStatus', 'menuUser']);
  const cite = `${ADR} Decision 4, "When the account menu stands in the bar": menuUser(gate, authUser)`;
  const authOwnerAsGuest = { pubkey: OWNER, classification: 'guest', profile: { name: 'Ann' }, assistantPubkey: HELPER, ownAssistantPubkey: HELPER };
  const authOther = { pubkey: STRANGER, classification: 'guest', profile: { name: 'Other' } };

  const none = start(G);
  for (const auth of [authOwnerAsGuest, null, undefined]) {
    const u = call(G, 'menuUser', none, auth);
    assert(u === null, `menuUser while the gate holds no pubkey (AuthContext ${show(auth && auth.pubkey)}): expected null, got ${show(u)} (${cite})`);
  }

  const page = ownerPage(G);
  const matched = call(G, 'menuUser', page, authOwnerAsGuest);
  assert(matched && typeof matched === 'object', `menuUser on the owner's page with AuthContext's owner: expected a user, got ${show(matched)} (${cite})`);
  const keptOff = Object.keys(authOwnerAsGuest).filter((k) => k !== 'classification' && !same(matched[k], authOwnerAsGuest[k]));
  assert(!keptOff.length, `menuUser with AuthContext's user under the held pubkey must be that user; ${keptOff.join(', ')} differ: got ${show(matched)} (${cite})`);
  assert(matched.classification === 'owner', `menuUser's classification must be the gate's, 'owner', even when AuthContext's read gave 'guest'; got ${show(matched.classification)} (${cite})`);

  for (const [auth, what] of [[authOther, "AuthContext's user under another pubkey"], [null, 'AuthContext null']]) {
    const u = call(G, 'menuUser', page, auth);
    assert(u && u.pubkey === OWNER && u.profile === null && u.classification === 'owner',
      `menuUser on the owner's page with ${what}: expected { pubkey: <OWNER>, profile: null, classification: 'owner' }, got ${show(u)} (${cite})`);
  }

  const refused = step(G, 'onReadStatus', page, 403);
  const afterMatched = call(G, 'menuUser', refused, { pubkey: OWNER, classification: 'owner', profile: { name: 'Ann' } });
  assert(afterMatched && afterMatched.pubkey === OWNER && afterMatched.classification === null && same(afterMatched.profile, { name: 'Ann' }),
    `menuUser after a 403, with AuthContext's user under the held pubkey classified owner: expected that user with classification null, got ${show(afterMatched)} (${cite}: a reader refused after a 403 sees no role and no entry)`);
  const afterNull = call(G, 'menuUser', refused, null);
  assert(afterNull && afterNull.pubkey === OWNER && afterNull.profile === null && afterNull.classification === null,
    `menuUser after a 403 with AuthContext null: expected { pubkey: <OWNER>, profile: null, classification: null }, got ${show(afterNull)} (${cite})`);
});

// ── G17: the gate is pure ──────────────────────────────────────────────────────────────────────────────────────────

test('G17: no transition changes the gate it is given, and the same gate and input give the same gate back', () => {
  const G = gateLib('G17', FUNCS);
  // `step` and `call` already check that each function leaves every argument as it was. This walk reaches every
  // function at least once, and calls each transition twice on the same input to check it gives the same answer.
  const twice = (fn, g, ...args) => {
    const a = step(G, fn, g, ...args);
    const b = step(G, fn, g, ...args);
    assert(same(a, b), `${fn} gave two different gates for the same gate and input: ${show(fields(a))} and ${show(fields(b))} (${ADR} Implementation notes: each transition is a pure function)`);
    return a;
  };
  const g0 = start(G);
  const g1 = twice('onCheckDone', g0, 1, classified(G, 's500'));
  const g2 = twice('onTrigger', g1, 'try-again');
  const g3 = twice('onCheckDone', g2, 2, classified(G, 'owner'));
  const g4 = twice('onTrigger', g3, 'sign-out');
  const g5 = twice('onReadStatus', g4, 403);
  const g6 = twice('onReadStatus', g3, 401);
  const g7 = twice('onSignInStart', g6);
  const g8 = twice('onSignInEnd', g7, true);
  twice('onSignInEnd', g7, false);
  twice('onReadStatus', g3, 500);
  twice('onCheckDone', g8, g8.checkNumber, classified(G, 'owner'));
  twice('onCheckDone', g5, g5.checkNumber, classified(G, 'out'));
  call(G, 'opensTable', g2, g3);
  call(G, 'menuUser', g3, { pubkey: OWNER, classification: 'guest', profile: { name: 'Ann' } });
  call(G, 'classify', 200, { success: true, classification: 'owner', pubkey: OWNER }, false);
  const fresh = [G.initialGate(), G.initialGate()];
  assert(same(fresh[0], fresh[1]), `initialGate() must give the same start on each call, got ${show(fields(fresh[0]))} and ${show(fields(fresh[1]))} (${ADR} Implementation notes: the gate is a plain value)`);});

// ── G18, G19 ───────────────────────────────────────────────────────────────────────────────────────────────────────

test('G18: onReadStatus with a status other than 401 or 403 returns the gate unchanged and ignores any code in a body, so a failed names read starts no role check', () => {
  const G = gateLib('G18', ['initialGate', 'classify', 'onCheckDone', 'onTrigger', 'onReadStatus']);
  const cite = `${ADR} Decision 3, "After the page opened": the gate reads the HTTP status alone and ignores any code in the body; the table's "Try again" never reaches the gate`;
  const bodies = [undefined, { success: false, error: 'x', code: 'not-allowed' }, { success: false, error: 'x', code: 'sign-in-required' }];
  const wrong = [];
  for (const g of [ownerPage(G), adminPage(G), signOutCheck(G)]) {
    for (const status of [200, 204, 400, 404, 409, 429, 500, 502, 503, null]) {
      for (const body of bodies) {
        const out = step(G, 'onReadStatus', g, status, body);
        if (!same(out, g)) wrong.push(`${status} with ${show(body && body.code)} on ${g.state}${g.checkRunning ? ' (check running)' : ''} gave ${show(fields(out))}`);
      }
    }
  }
  assert(!wrong.length, `expected the gate unchanged: ${wrong.join('; ')} (${cite})`);
  const page = ownerPage(G);
  expect(step(G, 'onReadStatus', page, 401, { success: false, error: 'x', code: 'not-allowed' }), { state: 'signed-out-during-visit', checkNumber: 1, checkRunning: false },
    "a 401 whose body's code is not-allowed", cite);
  expect(step(G, 'onReadStatus', page, 403, { success: false, error: 'x', code: 'sign-in-required' }), { state: 'refused', checkNumber: 2, checkRunning: true },
    "a 403 whose body's code is sign-in-required", cite);
});

test('G19: a waiting check that starts after a failed answer moves the state to checking, since it starts while the state is failed', () => {
  const G = gateLib('G19', ['initialGate', 'classify', 'onCheckDone', 'onTrigger', 'onReadStatus', 'onSignInStart', 'onSignInEnd']);
  const cite = `${ADR} Decision 3, "What a check shows": a check that starts while the state is checking or failed shows X21`;
  const refusedWaiting = step(G, 'onReadStatus', signOutCheck(G), 403);
  const next = answer(G, refusedWaiting, 'network');
  expect(next, { state: 'checking', pubkey: null, classification: null, checkNumber: 3, checkRunning: true, checkWaiting: false },
    "the sign-out check's failure, with the 403's check waiting", cite);
  expect(answer(G, next, 'guest'), { state: 'refused', pubkey: STRANGER, classification: 'guest', checkRunning: false }, "the waiting check's guest answer", `${ADR} Decision 3, "The check"`);
  // The sign-in's waiting check, after the sign-out check fails.
  const signInWaiting = step(G, 'onSignInEnd', step(G, 'onSignInStart', x29WithCheckRunning(G)), true);
  const its = answer(G, signInWaiting, 's500');
  expect(its, { state: 'checking', signIn: 'running', checkNumber: 3, checkRunning: true, checkWaiting: false },
    "the sign-out check's 500, with the sign-in's check waiting", cite);
  expect(answer(G, its, 'owner'), { state: 'owner', pubkey: OWNER, signIn: 'none', checkRunning: false }, "the sign-in's check answering owner", `${ADR} Decision 3, "Sign in" from the page`);
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\ntapestry-explorer-read #1: the gate, src/lib/explorerGate.js\n');
  const warn = console.warn;
  const error = console.error;
  for (const t of tests) {
    console.warn = () => {};
    console.error = () => {};
    try {
      await t.fn();
      pass++;
      console.log(`  ✓ ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err && err.message ? err.message : String(err) });
      console.log(`  ✗ ${t.name}\n      ${err && err.message ? err.message : String(err)}`);
    } finally {
      console.warn = warn;
      console.error = error;
    }
  }
  console.log(`\n  ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
