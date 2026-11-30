'use strict';
/**
 * owner-assistant #2 (Loom G5.9.b): which readers follow the owner to their own Tapestry Assistant, and which keep the
 * SBA (ADR owner-assistant/0003 Decision 4).
 *
 * Story: engineering-team/stories/owner-assistant/2-mint-the-owners-own-tapestry-assistant-and-route-the-owner-to-it.md
 * ADR:   engineering-team/decisions/owner-assistant/0003-a-lookup-for-the-owners-own-assistant.md
 * Plan:  engineering-team/stories/owner-assistant/2-mint-the-owners-own-tapestry-assistant-and-route-the-owner-to-it.test-plan.md
 *
 * Stack-free. The route modules are loaded fresh over a stand-in assistantKeys in require.cache: the own lookups find
 * no key, and the old lookups throw. So a route wired to the own lookup stops at its usual "no assistant" refusal, a
 * route still on the old lookup fails naming it, and each probe also checks the lookup was reached.
 *
 *   R1..R7  the personal routes ask the own lookup for the session's pubkey: publish-profile, status, the relay
 *           list, the Duty Menu, identification taggings, the self-Map press, and the avatar (AC-4)
 *   X1      the attention hub gives its identity checks the own key and its Trusted Content check the SBA (AC-4, AC-6)
 *   X2      Account Setup: the "account" step reads the own lookup, "activate" still compares the Map with the SBA (AC-6)
 *   X3      the self-Map calls a Map the instance's own only when its key is the SBA, not because the viewer is the owner
 *   V1..V4  the UI: the personal readers read user.ownAssistantPubkey; the authoring, scores and mixed readers don't;
 *           AuthContext carries it, defaulting to assistantPubkey; the profile editor offers the owner the ask (AC-2, AC-4, AC-5)
 *   V5      sentinel: the server's authoring and scores readers still use getAssistantKeys / getAssistantPubkeyFor (AC-5, AC-6)
 *
 * Round 1 (the review's test gaps): X1 also records the identification-taggings check's lookups; V6 checks each read
 * of user.assistantPubkey in the personal readers, not just each file. Both pass now and fail under the review's mutants.
 *
 * EXPECTED NOW (pre-implementation): R1–R7, X1–X3 and V1, V3, V4 FAIL; V2 and V5 PASS (what must not change).
 *
 * Re-aimed by owner-assistant #5 (ADR owner-assistant/0005 decision 6): V6 lets the Create your account page's
 * OwnerBeforeAsk read user.assistantPubkey bare — it names the SBA acting for the owner before the ask. It passes before
 * and after.
 *
 * Re-aimed by owner-assistant #4 (ADR owner-assistant/0004 decision 3): the assistant target joins the personal readers,
 * and the four My Assistant pages may read whether there is an assistant through it. V1 fails until the target exists.
 *
 * Re-aimed by owner-assistant #3 (Loom G5.9.c, ADR owner-assistant/0006): the scores readers move to the owner's own key.
 *   X1  the Trusted Content check still gets the SBA as assistantPubkey, for lists and concepts, and now their own key as
 *       scoresPubkey, for scores.
 *   X2  a Map naming the SBA for rank and followers no longer reads as activated for an owner who has asked: it is
 *       pending and `moving` (story 3 AC-3).
 *   V2  the Scores page, the Treasure Map editor and its tags panel leave the not-own list: they read both keys now
 *       (story 3 AC-7; owner-assistant-score-surfaces U1, E2, E3 pin what they read). The Trusted Lists card, the DList
 *       pages and the author filter stay.
 *   V5  the Scores route, the Map builder, the NIP-85 info and My Assistants leave the old-lookups list. The roster,
 *       adoption, Trusted Content and listInstanceAssistants stay on it.
 * X1, X2 and V5 fail until story 3 is built; V2 passes now and after.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const AK = path.join(ROOT, 'src/utils/assistantKeys.js');
const A = (p) => path.join(ROOT, 'src/api', p);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const rel = (p) => path.relative(ROOT, p);

const OWNER = '1a'.repeat(32);
const SBA = '2b'.repeat(32);
const OWN = '3c'.repeat(32);

function response() {
  const r = { statusCode: 200, body: null };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
}
async function quiet(fn) {
  const log = console.log; const err = console.error; const warn = console.warn;
  console.log = () => {}; console.error = () => {}; console.warn = () => {};
  try { return await fn(); } finally { console.log = log; console.error = err; console.warn = warn; }
}

/**
 * Load `files` fresh over a stand-in assistantKeys whose own lookups find nothing and whose old lookups throw, and run
 * `fn` with the loaded modules and the calls the lookups saw. The module cache is put back afterwards.
 */
async function probe(files, fn) {
  const real = require(AK);
  const calls = [];
  const stub = {
    ...real,
    getOwnAssistantKeys: async (who) => { calls.push(['own', who]); return null; },
    getOwnAssistantPubkeyFor: async (who) => { calls.push(['own', who]); return null; },
    getAssistantKeys: async (who) => { calls.push(['old', who]); throw new Error('the route asked getAssistantKeys'); },
    getAssistantPubkeyFor: async (who) => { calls.push(['old', who]); throw new Error('the route asked getAssistantPubkeyFor'); },
  };
  const saved = new Map([[AK, require.cache[AK]], ...files.map((f) => [f, require.cache[f]])]);
  require.cache[AK] = { id: AK, filename: AK, loaded: true, exports: stub, children: [], paths: [] };
  for (const f of files) delete require.cache[f];
  try {
    const mods = files.map((f) => require(f));
    const out = await quiet(() => fn(...mods));
    return { calls, out };
  } finally {
    for (const [f, m] of saved) { if (m) require.cache[f] = m; else delete require.cache[f]; }
  }
}
function assertOwn(label, { calls }) {
  assert(!calls.some((c) => c[0] === 'old'),
    `${label}: the default lookup must be the own lookup (getOwnAssistantKeys / getOwnAssistantPubkeyFor), not the old one (ADR owner-assistant/0003 Decision 4); asked ${show(calls)}`);
  assert(calls.some((c) => c[0] === 'own' && String(c[1]).toLowerCase() === OWNER),
    `${label}: the route must reach the own lookup with the session's pubkey; asked ${show(calls)}`);
}
const signedIn = { authenticated: true, pubkey: OWNER };

// ── R: the personal routes ─────────────────────────────────────────────────────────────────────────────────────────

test('R1: publish-profile asks the own lookup for the session\'s pubkey (AC-4)', async () => {
  const r = await probe([A('assistant/index.js')], async (api) => {
    const res = response();
    await api.createPublishProfileHandler({})({ session: signedIn, body: { customerPubkey: OWNER, content: { name: 'Mine' } }, headers: {} }, res);
    return res;
  });
  assertOwn('publish-profile', r);
});

test('R2: the assistant status route asks the own lookup for the person it reports on (AC-4)', async () => {
  const r = await probe([A('assistant/index.js')], async (api) => {
    const res = response();
    const handler = api.createAssistantStatusHandler({ resolveAssistantProfileState: async () => ({ finished: true, published: null }), getPersonName: async () => 'Owner', describeInstance: () => ({}) });
    await handler({ session: signedIn, query: { customerPubkey: OWNER, defaults: '0' }, headers: {} }, res);
    return res;
  });
  assertOwn('status', r);
});

test('R3: the relay list publish asks the own lookup (AC-4)', async () => {
  const r = await probe([A('assistant/relayListPublish.js')], (m) => m.publishAssistantRelayListFor({ viewer: OWNER, relays: ['wss://relay.example.com'] }));
  assertOwn('relay list', r);
  assert(r.out && r.out.refusal && r.out.refusal.status === 403, `with no key found, the refusal is today's 403; got ${show(r.out)}`);
});

test('R4: the Duty Menu publish asks the own lookup (AC-4)', async () => {
  const r = await probe([A('assistant/dutyMenuPublish.js')], (m) => m.publishDutyMenuFor({ viewer: OWNER }));
  assertOwn('Duty Menu', r);
  assert(r.out && r.out.refusal && r.out.refusal.status === 403, `with no key found, the refusal is today's 403; got ${show(r.out)}`);
});

test('R5: the identification taggings publish asks the own lookup (AC-4)', async () => {
  const r = await probe([A('assistant/identificationTaggings.js')], (m) => m.publishAssistantTaggingsFor({ viewer: OWNER, keys: [] }, {}));
  assertOwn('identification taggings', r);
  assert(r.out && r.out.refusal && r.out.refusal.status === 403, `with no key found, the refusal is today's 403; got ${show(r.out)}`);
});

test('R6: the self-Map press asks the own lookup (AC-4)', async () => {
  const r = await probe([A('assistant/selfMapPublish.js')], (m) => m.setSelfMapFor({ viewer: OWNER, on: true }));
  assertOwn('self-Map press', r);
  assert(r.out && r.out.refusal && r.out.refusal.status === 403, `with no key found, the refusal is today's 403; got ${show(r.out)}`);
});

test('R7: the avatar\'s own-assistant gate asks the own lookup (AC-4)', async () => {
  const r = await probe([A('assistant/avatar.js')], async (m) => {
    const res = response();
    let nexted = false;
    await m.createRequireOwnAssistant({})({ session: signedIn, headers: {} }, res, () => { nexted = true; });
    return { res, nexted };
  });
  assertOwn('avatar', r);
  assert(r.out.res.statusCode === 403 && !r.out.nexted, `with no key found, the gate refuses 403 as today; got ${r.out.res.statusCode}`);
});

// ── X: the mixed readers ───────────────────────────────────────────────────────────────────────────────────────────

test('X1: the attention hub gives its identity checks the own key, and its Trusted Content check the SBA for lists and concepts and the own key for scores (AC-4; story 3 AC-7)', async () => {
  const { handleAssistantAttention } = require(A('assistant/attention.js'));
  const seen = {};
  const record = (name) => async (input) => { seen[name] = input && input.assistantPubkey; if (name === 'trustedContent') seen.scores = input && input.scoresPubkey; return { finished: true, done: true }; };
  const scans = [];
  const res = response();
  await quiet(() => handleAssistantAttention({ session: signedIn }, res, {
    getOwnAssistantPubkeyFor: async () => OWN,
    getAssistantPubkeyFor: async () => SBA,
    // Every other check is stood in for, so these are the identification-taggings check's own lookups. Their
    // authors and d-tags carry the assistant's pubkey (taggingDTag keeps its first 8 characters).
    scanLocal: async (filter) => { scans.push(filter); return []; },
    readRelay: async () => ({ events: [] }),
    readConfiguredRelays: () => [],
    getConfigFromFile: (k, f) => (k === 'BRAINSTORM_OWNER_PUBKEY' ? OWNER : f),
    getConfiguredPublishRelays: () => [],
    checkOutboxRelays: record('outbox'),
    checkProfile: record('profile'),
    checkTrustedContent: record('trustedContent'),
    checkDutyMenu: record('dutyMenu'),
    checkSelfMap: record('selfMap'),
  }));
  for (const k of ['outbox', 'profile', 'dutyMenu', 'selfMap']) {
    assert(seen[k] === OWN, `the ${k} check is about the owner's own assistant once they have asked; it got ${show(seen[k])} (answer ${res.statusCode} ${show(res.body).slice(0, 200)})`);
  }
  assert(seen.trustedContent === SBA, `the Trusted Content check compares the Map's lists and concepts with the SBA; it got ${show(seen.trustedContent)}`);
  assert(seen.scores === OWN, `and the Map's scores with the owner's own key, as scoresPubkey (ADR owner-assistant/0006 decision 6); it got ${show(seen.scores)}`);
  const asked = show(scans);
  assert(scans.length > 0 && asked.includes(OWN.slice(0, 8)) && !asked.includes(SBA.slice(0, 8)),
    `the identification-taggings check looks for the taggings between the owner and their own assistant, never the SBA; its lookups were ${asked.slice(0, 300)}`);
});

test('X2: Account Setup\'s "account" step reads the own lookup, and a Map whose score rows name the SBA reads as moving, not activated, once the owner has asked (AC-6; story 3 AC-3)', async () => {
  const { handleSetupStatus } = require(A('setup/status.js'));
  const own = [];
  const map = { id: 'ee'.repeat(32), kind: 10040, pubkey: OWNER, created_at: 1790000000, tags: [['30382:rank', SBA, 'wss://r.example'], ['30382:followers', SBA, 'wss://r.example']], content: '' };
  const res = response();
  await quiet(() => handleSetupStatus({ session: signedIn }, res, {
    getOwnAssistantPubkeyFor: async (who) => { own.push(who); return OWN; },
    getAssistantPubkeyFor: async () => SBA,
    scanLocal: async (f) => ((f.kinds || []).includes(10040) ? [map] : []),
    readRelay: async () => ({ events: [] }),
    readConfiguredRelays: () => [],
    mapDefaultRelays: () => [],
    getConfigFromFile: (k, f) => f,
  }));
  const steps = res.body && res.body.steps;
  assert(own.includes(OWNER), `the "account" step is about the owner's own assistant: the own lookup must be asked; asked ${show(own)} (answer ${show(res.body).slice(0, 200)})`);
  assert(steps && steps.account && steps.account.done === true, `the account step is done; got ${show(steps && steps.account)}`);
  assert(steps.activate && steps.activate.done === false && steps.activate.moving === true && steps.activate.otherProvider === false,
    `once the owner has asked, a Map naming the SBA for 30382:rank and :followers is pending and moving (ADR owner-assistant/0006 decision 4); got ${show(steps.activate)}`);
});

test('X3: the self-Map calls a Map the instance\'s own only when its key is the SBA — not because the viewer is the owner', async () => {
  const hadTa = Object.prototype.hasOwnProperty.call(process.env, 'TA_PUBKEY');
  const savedTa = process.env.TA_PUBKEY;
  const files = [AK, A('assistant/selfMap.js')];
  const saved = files.map((f) => require.cache[f]);
  try {
    process.env.TA_PUBKEY = SBA;
    for (const f of files) delete require.cache[f];
    const { gatherSelfMap } = require(A('assistant/selfMap.js'));
    const deps = {
      getConfigFromFile: (k, f) => (k === 'BRAINSTORM_OWNER_PUBKEY' ? OWNER : f),
      scanLocal: async () => { throw new Error('unreadable'); },
      readRelay: async () => { throw new Error('unreadable'); },
      mapDefaultRelays: () => [],
      readConfiguredRelays: () => [],
      readScheduleEntries: () => [],
      schedulerEnabled: () => false,
      timerExists: () => false,
    };
    const ownAnswer = (await quiet(() => gatherSelfMap({ viewer: OWNER, assistantPubkey: OWN }, deps))).answer;
    const sbaAnswer = (await quiet(() => gatherSelfMap({ viewer: OWNER, assistantPubkey: SBA }, deps))).answer;
    assert(ownAnswer && ownAnswer.instanceMap === false, `the owner's own assistant's self-Map is not the instance's Map; got instanceMap ${show(ownAnswer && ownAnswer.instanceMap)}`);
    assert(sbaAnswer && sbaAnswer.instanceMap === true, `the SBA's self-Map is the instance's Map; got instanceMap ${show(sbaAnswer && sbaAnswer.instanceMap)}`);
  } finally {
    files.forEach((f, i) => { if (saved[i]) require.cache[f] = saved[i]; else delete require.cache[f]; });
    if (hadTa) process.env.TA_PUBKEY = savedTa; else delete process.env.TA_PUBKEY;
  }
});

// ── V: the UI and the sentinels ────────────────────────────────────────────────────────────────────────────────────

/** Source with comments blanked, so a structural check can't be satisfied (or tripped) by prose. */
function code(s) {
  let out = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    const d = s[i + 1];
    if (c === '/' && d === '*') { const e = s.indexOf('*/', i + 2); const stop = e === -1 ? s.length : e + 2; for (let k = i; k < stop; k++) out += s[k] === '\n' ? '\n' : ' '; i = stop; }
    else if (c === '/' && d === '/' && s[i - 1] !== ':') { while (i < s.length && s[i] !== '\n') { out += ' '; i++; } }
    else { out += c; i++; }
  }
  return out;
}
const UI = (p) => path.join(ROOT, 'ui/src', p);
const src = (p) => code(fs.readFileSync(p, 'utf8'));

const PERSONAL_UI = [
  'context/SetupStatusContext.jsx', 'context/AssistantAttentionContext.jsx', 'config/avatarMenuLinks.js',
  'components/Header.jsx', 'components/BrainstormUserMenu.jsx', 'pages/BrainstormSearch.jsx',
  'pages/assistant/actions.js', 'pages/assistant/OutboxRelays.jsx', 'pages/assistant/DutyMenu.jsx',
  'pages/assistant/ProfileChecklist.jsx', 'pages/assistant/AssistantTreasureMap.jsx', 'pages/assistant/IdentificationTags.jsx',
  'hooks/useAssistantSetupState.js', 'pages/setup/createAccountState.js', 'pages/setup/CreateAccount.jsx', 'pages/users/UserDetail.jsx',
  // owner-assistant #4 (ADR owner-assistant/0004 decision 3): the assistant target's default is the person's own.
  'context/AssistantTargetContext.jsx',
];
/**
 * Re-aimed by owner-assistant #4 (ADR owner-assistant/0004 decision 3): the four pages' panels read whether there is an
 * assistant from the assistant target, whose default reads user.ownAssistantPubkey, so each may read either.
 */
const TARGET_READERS = ['pages/assistant/OutboxRelays.jsx', 'pages/assistant/DutyMenu.jsx', 'pages/assistant/ProfileChecklist.jsx', 'pages/assistant/AssistantTreasureMap.jsx'];
const exists = (f) => fs.existsSync(UI(f));
// Re-aimed by owner-assistant #3: Scores.jsx, treasure-map/Index.jsx and TreasureMapTagsPanel.jsx read both keys now.
const NOT_PERSONAL_UI = [
  'utils/viewerAuthorScope.js', 'pages/grapevine/DListCurationPanel.jsx', 'pages/grapevine/CuratedDListDetail.jsx',
  'pages/grapevine/MyCuratedDLists.jsx', 'pages/grapevine/TlOptInCard.jsx', 'utils/treasureMap.js',
];

test('V1: the UI\'s personal readers read user.ownAssistantPubkey — the four My Assistant pages directly or through the assistant target, whose default reads it (AC-4; re-aimed by owner-assistant #4)', () => {
  const absent = PERSONAL_UI.filter((f) => !exists(f));
  assert(absent.length === 0, `these personal readers don't exist yet: ${show(absent)} (ADR owner-assistant/0004 decision 3 adds the assistant target)`);
  const missing = PERSONAL_UI.filter((f) => {
    const s = src(UI(f));
    return !/\bownAssistantPubkey\b/.test(s) && !(TARGET_READERS.includes(f) && /\buseAssistantTarget\s*\(/.test(s));
  });
  assert(missing.length === 0, `ADR 0003 Decision 4: these personal readers must read ownAssistantPubkey (or, for the four pages, the assistant target): ${show(missing)}`);
});

test('V6: in the personal readers, every read of user.assistantPubkey is the fallback after user.ownAssistantPubkey (review non-blocking 3)', () => {
  // V1 is file-granular: one switched reader in a file passes it for every other. This checks each read.
  // avatarMenuLinks.js is left out: mayCreateAssistant compares the two keys on purpose, and M1 runs it.
  const bare = [];
  // Re-aimed by owner-assistant #5 (ADR owner-assistant/0005 decision 6): the Create your account page's OwnerBeforeAsk
  // names the SBA acting for the owner before the ask, and "the pubkey is user.assistantPubkey, the SBA for the owner".
  // That one part may read it bare: inside function OwnerBeforeAsk, or handed to <OwnerBeforeAsk … /> as a prop.
  const sbaReads = (f, s) => {
    if (f !== 'pages/setup/CreateAccount.jsx') return [];
    const spans = [];
    const fn = s.search(/\bfunction\s+OwnerBeforeAsk\s*\(/);
    if (fn >= 0) { const next = s.slice(fn + 1).search(/\n(?:export\s+)?(?:function|const)\s+[A-Z]/); spans.push([fn, next >= 0 ? fn + 1 + next : s.length]); }
    const tag = /<OwnerBeforeAsk\b[^>]*>/g;
    let t;
    while ((t = tag.exec(s))) spans.push([t.index, t.index + t[0].length]);
    return spans;
  };
  // A reader that doesn't exist yet has no read to check; V1 names it.
  for (const f of PERSONAL_UI.filter((x) => x !== 'config/avatarMenuLinks.js' && exists(x))) {
    const s = src(UI(f));
    const allowed = sbaReads(f, s);
    const re = /\buser\s*(\?\.|\.)\s*assistantPubkey\b/g;
    let m;
    while ((m = re.exec(s))) {
      const before = s.slice(Math.max(0, m.index - 60), m.index);
      if (allowed.some(([a, b]) => m.index >= a && m.index < b)) continue;
      if (!/\buser\s*(\?\.|\.)\s*ownAssistantPubkey\s*\|\|\s*$/.test(before)) {
        bare.push(`${f}:${s.slice(0, m.index).split('\n').length}`);
      }
    }
  }
  assert(bare.length === 0, `ADR 0003 Decision 4: these personal reads take the work key, not the owner's own: ${show(bare)}`);
});

test('V2: the UI\'s authoring, scores and mixed readers don\'t read ownAssistantPubkey: they keep assistantPubkey, and so the SBA (AC-5, AC-6)', () => {
  const wrong = NOT_PERSONAL_UI.filter((f) => /\bownAssistantPubkey\b/.test(src(UI(f))));
  assert(wrong.length === 0, `ADR 0003 Decision 4: these readers mean the owner's work or scores and must not read ownAssistantPubkey: ${show(wrong)}`);
  const lost = NOT_PERSONAL_UI.filter((f) => !/\bassistantPubkey\b/.test(src(UI(f))));
  assert(lost.length === 0, `these readers still read assistantPubkey (a reader that moved elsewhere should be re-classified, not dropped): ${show(lost)}`);
});

test('V3: AuthContext carries ownAssistantPubkey from the classification answer, and falls back to assistantPubkey', () => {
  const s = src(UI('context/AuthContext.jsx'));
  const sets = s.match(/ownAssistantPubkey\s*:\s*[^,\n}]+/g) || [];
  assert(sets.length >= 2, `both places that build the user (sign-in and session restore) set ownAssistantPubkey; found ${show(sets)}`);
  assert(sets.every((t) => /assistantPubkey/.test(t.replace(/^ownAssistantPubkey/, ''))),
    `each falls back to assistantPubkey when the answer has none; found ${show(sets)}`);
});

test('V4: the profile editor offers the owner the ask while they haven\'t asked (ownAssistantAsked), through provision-key (AC-2)', () => {
  const s = src(UI('components/AssistantProfileEditor.jsx'));
  assert(/\bownAssistantAsked\b/.test(s), 'the editor reads the status route\'s ownAssistantAsked');
  assert(/\/api\/assistant\/provision-key/.test(s), 'the ask goes through provision-key, as admins\' and customers\' do');
});

test('V5: sentinel — the server\'s authoring readers keep the old lookups, and the scores readers have moved (AC-5; story 3 AC-7)', () => {
  const keep = ['assistant/roster.js', 'adoption/index.js', 'assistant/trustedContent.js'];
  const own = keep.filter((f) => /getOwnAssistant(Keys|PubkeyFor)/.test(src(A(f))));
  assert(own.length === 0, `these mean the owner's work and keep the old lookups: ${show(own)}`);
  // owner-assistant #3 (ADR 0006): the scores readers read the owner's own key, directly or through owner-scores.
  const moved = ['assistant/scores.js', 'export/nip85/queries/info.js', 'assistant/myAssistants.js'];
  const still = moved.filter((f) => !/getOwnAssistant(Keys|PubkeyFor)/.test(src(A(f))));
  const builder = src(A('export/nip85/commands/create-unsigned-kind10040.js'));
  if (!/ownerScoresProviderFor/.test(builder) || /getAssistantKeys\s*\(/.test(builder)) still.push('export/nip85/commands/create-unsigned-kind10040.js');
  assert(still.length === 0, `these mean the owner's scores and move to their own key (ADR owner-assistant/0006 decision 6): ${show(still)}`);
  const ak = src(AK);
  const fn = ak.slice(ak.indexOf('async function listInstanceAssistants'), ak.indexOf('async function countInstanceCustomers'));
  assert(fn && !/getOwnAssistant/.test(fn), 'listInstanceAssistants keeps the SBA for the owner (AC-5)');
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nowner-assistant #2 — who follows the owner to their own Tapestry Assistant, and who keeps the SBA\n');
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  ✓ ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  ✗ ${t.name}\n      ${err.message}`);
    }
  }
  console.log(`\n  ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
