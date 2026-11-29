'use strict';
/**
 * owner-assistant #5 (Loom G5.9.e): the words that say which assistant each screen means, and the pure rules that
 * choose them (ADR owner-assistant/0005 decisions 2–6).
 *
 * Story: engineering-team/stories/owner-assistant/5-say-which-assistant-each-screen-means.md
 * ADR:   engineering-team/decisions/owner-assistant/0005-tell-the-two-assistants-apart-by-a-public-field-a-session-flag-and-one-word-rule.md
 * Plan:  engineering-team/stories/owner-assistant/5-say-which-assistant-each-screen-means.test-plan.md
 *
 * Stack-free. Every module here is plain ESM with no imports, or imports with their .js extension, so Node loads it as
 * it is: ui/src/utils/whichAssistant.js (new), ui/src/config/avatarMenuLinks.js, the setup page's state rule, copy and
 * steps, and the four My Assistant copy modules and actions.js.
 *
 *   W1        whichAssistant.js loads in Node, imports nothing, and exports the ADR's names
 *   W2        every § Words string, word for word: the avatars, the editor's four cases, the unreadable line and
 *             Brainstorm Settings' body (AC-1..AC-4)
 *   W3        avatarLabel over the four kinds, the owner's name or "this instance's owner" (AC-1)
 *   W4        profileEditorCase over the ADR's table (AC-2)
 *   W5, W6    ownerAssistantState over the owner's four states and everyone else; mayCreateAssistant agrees (AC-3..AC-5)
 *   W7, W8    sbaWords and wordsFor: the one word rule (AC-6)
 *   W9..W11   sbaWords over every string the four copy modules and their helpers give; the explainer and the
 *             self-Map's instance line as § Words has them (AC-6)
 *   W12..W14  Account Setup: the 'owner-before-ask' state, its copy and step 1's SBA sentence (AC-5)
 *
 * EXPECTED NOW (pre-implementation): every test FAILS — whichAssistant.js, ownerAssistantState, the new state and the
 * new copy don't exist — except W6's mayCreateAssistant rows, a guard inside a test that fails on its first half.
 */

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const UI = (p) => path.join(ROOT, 'ui/src', p);
const WHICH = UI('utils/whichAssistant.js');
const MENU = UI('config/avatarMenuLinks.js');
const STATE = UI('pages/setup/createAccountState.js');
const SETUP_COPY = UI('pages/setup/createAccountCopy.js');
const STEPS = UI('pages/setup/steps.js');
const COPY_MODULES = {
  outbox: UI('pages/assistant/outboxRelaysCopy.js'),
  checklist: UI('pages/assistant/profileChecklistCopy.js'),
  duty: UI('pages/assistant/dutyMenuCopy.js'),
  map: UI('pages/assistant/assistantTreasureMapCopy.js'),
};
const ACTIONS = UI('pages/assistant/actions.js');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const rel = (p) => path.relative(ROOT, p);
const NL = '\n';

// Fixture keys, never live ones (CLAUDE.md: the TA pubkey is per deployment).
const SBA = '2b'.repeat(32);
const OWN = '3c'.repeat(32);
const OWNER = '1a'.repeat(32);
const OTHER = '6f'.repeat(32);

// ── § Words, word for word (the story, approved with it) ───────────────────────────────────────────────────────────

const WORDS = {
  avatarSba: 'Second Brain Assistant',
  avatarOwnersOwn: (owner) => `Tapestry Assistant of ${owner}`,
  avatarOther: 'Tapestry Assistant',
  ownerFallback: "this instance's owner",
  editor: {
    'owner-before': {
      heading: '🤖 Second Brain Assistant Profile',
      line: "The kind 0 profile of this instance's Second Brain Assistant (SBA), the key that signs the instance's own events. It acts for you until you get a Tapestry Assistant of your own.",
    },
    'owner-after': {
      heading: '🤖 Your Tapestry Assistant Profile',
      line: 'The kind 0 profile of your Tapestry Assistant, the key this instance holds for you.',
    },
    'sba-tab': {
      heading: '🤖 Second Brain Assistant Profile',
      line: "The kind 0 profile of this instance's Second Brain Assistant (SBA), the key that signs the instance's own events.",
    },
    'sba-missing': {
      heading: '🤖 Second Brain Assistant Profile',
      line: "This instance's Second Brain Assistant key is missing. It is created when the instance is first set up and can't be created from this page. It has to be restored on the server before its profile can be managed here.",
    },
  },
  unreadable: "Your key slot holds a key this instance can't read, so a Tapestry Assistant of your own can't be made here, and nothing was changed. Until it is repaired, your pages act on the Second Brain Assistant. Restoring a backup of this instance that holds your Tapestry Assistant's key repairs it.",
  settingsBeforeAsk: "You don't have a Tapestry Assistant of your own yet, so this instance's Second Brain Assistant acts for you. Get one of your own on the Edit Assistant Profile page.",
  setup: {
    sbaActsLine: "This instance's Second Brain Assistant acts for you for now:",
    ownOfferLine: 'You can get a Tapestry Assistant of your own: your profile, relay list, Duty Menu and self-Map then belong to it.',
    askButton: 'Get a Tapestry Assistant of my own',
    asking: 'Asking…',
    askFailedPrefix: "Your Tapestry Assistant couldn't be made: ",
  },
  sbaDoneText: "This instance's Second Brain Assistant acts for you, until you get a Tapestry Assistant of your own.",
  instanceLine: (n) => `The Second Brain Assistant's Treasure Map is this instance's own Treasure Map. Its ${n} other entries are this instance's choices, not the Second Brain Assistant's own duties, and this page never changes them.`,
  explainer: 'The duties your Treasure Map gives the Second Brain Assistant, and which of them are live now.',
};

// ── loading ────────────────────────────────────────────────────────────────────────────────────────────────────────

async function esm(abs, why) {
  assert(fs.existsSync(abs), `${rel(abs)} does not exist yet (${why})`);
  try { return await import(pathToFileURL(abs).href); } catch (err) { throw new Error(`${rel(abs)} must load in Node as ESM (${why}): ${err.message.split(NL)[0]}`); }
}
async function which() {
  const mod = await esm(WHICH, 'ADR owner-assistant/0005 decision 3: ui/src/utils/whichAssistant.js, pure, no imports');
  return mod;
}
function fn(mod, name, file = WHICH) {
  assert(typeof mod[name] === 'function', `${rel(file)} must export ${name}(…) (ADR owner-assistant/0005); its exports are ${show(Object.keys(mod))}`);
  return mod[name];
}
async function menu() {
  const mod = await esm(MENU, 'the avatar menu rules');
  return { mayCreateAssistant: fn(mod, 'mayCreateAssistant', MENU), ownerAssistantState: fn(mod, 'ownerAssistantState', MENU) };
}

/** An owner's session as AuthContext builds it: ownAssistantPubkey is the own key, else assistantPubkey (ADR 0003). */
const owner = (assistantPubkey, ownAssistantPubkey, extra = {}) => ({
  pubkey: OWNER, classification: 'owner', assistantPubkey, ownAssistantPubkey: ownAssistantPubkey || assistantPubkey || null, ...extra,
});
const BEFORE = owner(SBA, SBA);
const UNREADABLE = owner(SBA, SBA, { ownKeyUnreadable: true });
const AFTER = owner(SBA, OWN);
const MISSING = owner(null, null);

// ── W1..W2: the module and its words ───────────────────────────────────────────────────────────────────────────────

test('W1: ui/src/utils/whichAssistant.js loads in Node, imports nothing, and exports WHICH_ASSISTANT_COPY, avatarLabel, profileEditorCase, sbaWords, wordsFor and sbaInstanceLine (ADR decision 3; Implementation notes)', async () => {
  const mod = await which();
  const missing = ['WHICH_ASSISTANT_COPY', 'avatarLabel', 'profileEditorCase', 'sbaWords', 'wordsFor', 'sbaInstanceLine'].filter((n) => !(n in mod));
  assert(missing.length === 0, `${rel(WHICH)} must export ${show(missing)}; it exports ${show(Object.keys(mod))}`);
  const src = fs.readFileSync(WHICH, 'utf8');
  assert(!/^\s*import\b/m.test(src) && !/\brequire\s*\(/.test(src), `${rel(WHICH)} must import nothing, so the Node suites and every page can load it (ADR decision 3: "new, pure, no imports")`);
  assert(!/['"`][0-9a-f]{64}['"`]/i.test(src), `${rel(WHICH)} must hold no 64-hex pubkey (CLAUDE.md "never hardcode")`);
});

test('W2: WHICH_ASSISTANT_COPY holds § Words word for word — the two avatar labels, the editor\'s four cases, the unreadable line and Brainstorm Settings\' body before the ask (AC-1, AC-2, AC-3, AC-4)', async () => {
  const { WHICH_ASSISTANT_COPY: C } = await which();
  assert(C && typeof C === 'object', `${rel(WHICH)} must export WHICH_ASSISTANT_COPY, an object (ADR Implementation notes)`);
  const wrong = [];
  const eq = (label, got, want) => { if (got !== want) wrong.push(`${label}: expected ${show(want)}, got ${show(got)}`); };
  const a = C.avatar || {};
  eq('avatar.sba', a.sba, WORDS.avatarSba);
  eq('avatar.other', a.other, WORDS.avatarOther);
  if (typeof a.ownersOwn !== 'function') wrong.push(`avatar.ownersOwn must be a function of the owner's name; got ${show(typeof a.ownersOwn)}`);
  else eq('avatar.ownersOwn(\'Thelonious Greenhouse\')', a.ownersOwn('Thelonious Greenhouse'), WORDS.avatarOwnersOwn('Thelonious Greenhouse'));
  const e = C.editor || {};
  for (const [kase, words] of Object.entries(WORDS.editor)) {
    eq(`editor['${kase}'].heading`, e[kase] && e[kase].heading, words.heading);
    eq(`editor['${kase}'].line`, e[kase] && e[kase].line, words.line);
  }
  eq('unreadable', C.unreadable, WORDS.unreadable);
  eq('settingsBeforeAsk', C.settingsBeforeAsk, WORDS.settingsBeforeAsk);
  assert(wrong.length === 0, `WHICH_ASSISTANT_COPY differs from § Words:${NL}  ${wrong.join(`${NL}  `)}`);
});

// ── W3..W4: the avatar's label and the editor's case ───────────────────────────────────────────────────────────────

test('W3: avatarLabel gives each kind its label — the SBA "Second Brain Assistant", the owner\'s own "Tapestry Assistant of <owner>" (or "this instance\'s owner"), any other assistant "Tapestry Assistant", and no label for anyone else (AC-1)', async () => {
  const avatarLabel = fn(await which(), 'avatarLabel');
  const cases = [
    [{ isSba: true, ownerName: 'Thelonious Greenhouse' }, WORDS.avatarSba, 'the SBA, the owner named'],
    [{ isSba: true, ownerName: '' }, WORDS.avatarSba, 'the SBA, the owner unnamed'],
    [{ isSba: true, isOwnersOwn: true, isAssistant: true, ownerName: 'Thelonious' }, WORDS.avatarSba, 'the SBA comes first, whatever else is said'],
    [{ isSba: true, isAssistant: true, ownerName: 'Thelonious' }, WORDS.avatarSba, 'the SBA, also on the roster'],
    [{ isOwnersOwn: true, ownerName: 'Thelonious Greenhouse' }, WORDS.avatarOwnersOwn('Thelonious Greenhouse'), 'the owner\'s own, the owner named'],
    [{ isOwnersOwn: true, isAssistant: true, ownerName: 'Thelonious' }, WORDS.avatarOwnersOwn('Thelonious'), 'the owner\'s own, also on the roster'],
    [{ isOwnersOwn: true, ownerName: '' }, WORDS.avatarOwnersOwn(WORDS.ownerFallback), 'the owner\'s own, the owner unnamed'],
    [{ isOwnersOwn: true }, WORDS.avatarOwnersOwn(WORDS.ownerFallback), 'the owner\'s own, no name given'],
    [{ isAssistant: true, ownerName: 'Thelonious' }, WORDS.avatarOther, 'another assistant this instance holds'],
  ];
  const wrong = [];
  for (const [input, want, label] of cases) {
    const got = avatarLabel(input);
    if (got !== want) wrong.push(`${label} ${show(input)}: expected ${show(want)}, got ${show(got)}`);
  }
  for (const input of [{}, { ownerName: 'Thelonious' }, { isSba: false, isOwnersOwn: false, isAssistant: false }]) {
    const got = avatarLabel(input);
    if (got !== undefined && got !== null) wrong.push(`not an assistant ${show(input)}: no label (undefined or null), as today; got ${show(got)}`);
  }
  assert(wrong.length === 0, `avatarLabel:${NL}  ${wrong.join(`${NL}  `)}`);
});

test('W4: profileEditorCase answers the ADR\'s table — the SBA tab whatever the owner\'s state, the SBA\'s key missing, the owner after and before the ask, and null for anyone but the owner (AC-2; ADR decision 4)', async () => {
  const profileEditorCase = fn(await which(), 'profileEditorCase');
  const cases = [
    [{ which: 'sba', isOwner: true, hasRelayKey: true, ownAssistantAsked: false }, 'sba-tab', 'the SBA tab, before the ask'],
    [{ which: 'sba', isOwner: true, hasRelayKey: true, ownAssistantAsked: true }, 'sba-tab', 'the SBA tab, after the ask'],
    [{ which: 'sba', isOwner: true, hasRelayKey: true }, 'sba-tab', 'the SBA tab, the ask unknown'],
    [{ which: 'sba', isOwner: true, hasRelayKey: false, ownAssistantAsked: false }, 'sba-missing', 'the SBA tab, its key missing'],
    [{ which: 'sba', isOwner: true, hasRelayKey: false, ownAssistantAsked: true }, 'sba-missing', 'the SBA tab, its key missing, after the ask'],
    [{ which: 'own', isOwner: true, hasRelayKey: false, ownAssistantAsked: false }, 'sba-missing', 'the owner\'s page with no key: before the ask the own lookup is the SBA'],
    [{ which: 'own', isOwner: true, hasRelayKey: true, ownAssistantAsked: true }, 'owner-after', 'the owner after the ask'],
    [{ which: 'own', isOwner: true, hasRelayKey: true, ownAssistantAsked: false }, 'owner-before', 'the owner before the ask'],
    [{ which: 'own', isOwner: true, hasRelayKey: true }, 'owner-before', 'the owner, the ask unknown (an older answer)'],
    [{ which: 'own', isOwner: false, hasRelayKey: true, ownAssistantAsked: false }, null, 'an admin or a customer with a key'],
    [{ which: 'own', isOwner: false, hasRelayKey: false }, null, 'an admin or a customer with no key'],
  ];
  const wrong = [];
  for (const [input, want, label] of cases) {
    const got = profileEditorCase(input);
    if (got !== want) wrong.push(`${label} ${show(input)}: expected ${show(want)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `profileEditorCase:${NL}  ${wrong.join(`${NL}  `)}`);
});

// ── W5..W6: the owner's state ──────────────────────────────────────────────────────────────────────────────────────

test('W5: ownerAssistantState says, for the owner, after-ask, missing, unreadable or before-ask, in that order, and null for anyone else (AC-3, AC-4, AC-5; ADR decision 2)', async () => {
  const { ownerAssistantState } = await menu();
  const cases = [
    [BEFORE, 'before-ask', 'the owner before the ask'],
    [owner(SBA, SBA, { ownKeyUnreadable: false }), 'before-ask', 'the owner before the ask, the slot readable'],
    [UNREADABLE, 'unreadable', 'the owner, the slot unreadable'],
    [AFTER, 'after-ask', 'the owner after the ask'],
    [owner(SBA, OWN, { ownKeyUnreadable: true }), 'after-ask', 'after the ask wins over a stale unreadable flag'],
    [MISSING, 'missing', 'the owner, the SBA\'s key missing'],
    [owner(null, null, { ownKeyUnreadable: true }), 'missing', 'the SBA\'s key missing wins over unreadable'],
    [null, null, 'nobody signed in'],
    [{ pubkey: OTHER, classification: 'admin', assistantPubkey: OTHER, ownAssistantPubkey: OTHER }, null, 'an admin'],
    [{ pubkey: OTHER, classification: 'admin', assistantPubkey: null, ownAssistantPubkey: null, ownKeyUnreadable: true }, null, 'an admin, whatever a field says'],
    [{ pubkey: OTHER, classification: 'customer', assistantPubkey: OTHER, ownAssistantPubkey: OTHER }, null, 'a customer'],
    [{ pubkey: OTHER, classification: 'guest', assistantPubkey: null, ownAssistantPubkey: null }, null, 'a guest'],
  ];
  const wrong = [];
  for (const [user, want, label] of cases) {
    const got = ownerAssistantState(user);
    if (got !== want) wrong.push(`${label}: expected ${show(want)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `ownerAssistantState (ui/src/config/avatarMenuLinks.js):${NL}  ${wrong.join(`${NL}  `)}`);
});

test('W6: mayCreateAssistant is unchanged, and for the owner it is true exactly for \'before-ask\' and \'unreadable\' (ADR decision 2)', async () => {
  const mod = await esm(MENU, 'the avatar menu rules');
  const mayCreateAssistant = fn(mod, 'mayCreateAssistant', MENU);
  // The guard half: today's answers, which this story must not change (story 2's M1).
  const today = [
    [BEFORE, true], [AFTER, false], [MISSING, false],
    [{ classification: 'admin', assistantPubkey: null, ownAssistantPubkey: null }, true],
    [{ classification: 'customer', assistantPubkey: OTHER, ownAssistantPubkey: OTHER }, true],
    [{ classification: 'guest' }, false], [null, false],
  ];
  const changed = today.filter(([u, want]) => mayCreateAssistant(u) !== want).map(([u, want]) => `${show(u)}: expected ${want}`);
  assert(changed.length === 0, `mayCreateAssistant changed: ${changed.join('; ')}`);
  const ownerAssistantState = fn(mod, 'ownerAssistantState', MENU);
  const disagree = [BEFORE, UNREADABLE, AFTER, MISSING, owner(SBA, OWN, { ownKeyUnreadable: true })]
    .filter((u) => mayCreateAssistant(u) !== ['before-ask', 'unreadable'].includes(ownerAssistantState(u)))
    .map((u) => `${show(u)}: mayCreateAssistant ${mayCreateAssistant(u)}, ownerAssistantState ${show(ownerAssistantState(u))}`);
  assert(disagree.length === 0, `the two rules disagree for the owner: ${disagree.join('; ')}`);
});

// ── W7..W8: the one word rule ──────────────────────────────────────────────────────────────────────────────────────

/** The test's own statement of the rule (ADR decision 3), to check sbaWords against. */
const ruleOf = (s) => s.replace(/\b([Yy])our Assistant(?!s)/g, (m, y) => `${y === 'Y' ? 'The' : 'the'} Second Brain Assistant`);
/** The swap undone: what sbaWords gave, back in My Assistant's words. */
const undo = (s) => s.replace(/\bThe Second Brain Assistant/g, 'Your Assistant').replace(/\bthe Second Brain Assistant/g, 'your Assistant');

test('W7: sbaWords says "the Second Brain Assistant" where a sentence says "your Assistant", keeping the first letter\'s case, every time, and leaves "your Assistants", "your Tapestry Assistant" and anything not a string as it is (AC-6; ADR decision 3)', async () => {
  const sbaWords = fn(await which(), 'sbaWords');
  const cases = [
    ["Your Assistant's outbox relays", "The Second Brain Assistant's outbox relays"],
    ['What your Assistant offers', 'What the Second Brain Assistant offers'],
    ["Your Assistant's Duty Menu is out of date: it differs from what your Assistant offers now.", "The Second Brain Assistant's Duty Menu is out of date: it differs from what the Second Brain Assistant offers now."],
    ['Have your Assistant publish', 'Have the Second Brain Assistant publish'],
    ['The duties you give your Assistants:', 'The duties you give your Assistants:'],
    ['Your Assistants and your Assistant.', 'Your Assistants and the Second Brain Assistant.'],
    ['Edit your Tapestry Assistant', 'Edit your Tapestry Assistant'],
    ['Nothing to list yet.', 'Nothing to list yet.'],
    ['', ''],
  ];
  const wrong = [];
  for (const [input, want] of cases) {
    const got = sbaWords(input);
    if (got !== want) wrong.push(`${show(input)}: expected ${show(want)}, got ${show(got)}`);
  }
  const obj = { a: 'your Assistant' };
  const f = () => 'your Assistant';
  for (const v of [null, undefined, 0, 7, true, obj, f]) {
    if (sbaWords(v) !== v) wrong.push(`${typeof v === 'function' ? 'a function' : show(v)} is not a string, so it is returned as it is; got ${show(sbaWords(v))}`);
  }
  assert(wrong.length === 0, `sbaWords:${NL}  ${wrong.join(`${NL}  `)}`);
});

test('W8: wordsFor(\'sba\') rewrites by the rule and wordsFor(\'own\') changes nothing (AC-6: the My Assistant pages\' words are unchanged)', async () => {
  const wordsFor = fn(await which(), 'wordsFor');
  const sba = wordsFor('sba');
  const own = wordsFor('own');
  assert(typeof sba === 'function' && typeof own === 'function', `wordsFor must give a function for 'sba' and for 'own'; got ${typeof sba} and ${typeof own}`);
  const samples = ["Your Assistant's outbox relays", 'Have your Assistant publish', 'The duties you give your Assistants:', 'Checking…'];
  const wrong = [];
  for (const s of samples) {
    if (sba(s) !== ruleOf(s)) wrong.push(`wordsFor('sba')(${show(s)}): expected ${show(ruleOf(s))}, got ${show(sba(s))}`);
    if (own(s) !== s) wrong.push(`wordsFor('own')(${show(s)}): expected it unchanged, got ${show(own(s))}`);
  }
  for (const v of [null, undefined, 3]) if (own(v) !== v || sba(v) !== v) wrong.push(`${show(v)} is passed through by both`);
  assert(wrong.length === 0, wrongJoin(wrong));
});
function wrongJoin(wrong) { return wrong.join(`${NL}  `); }

// ── W9..W11: every line the four sections give ─────────────────────────────────────────────────────────────────────

/** Every string a value holds: nested objects and arrays, and functions called with sample arguments. */
function stringsOf(value, out, depth = 0) {
  if (depth > 6 || value === null || value === undefined) return out;
  if (typeof value === 'string') out.push(value);
  else if (typeof value === 'function') { for (const arg of [3, 'wss://relay.example.com']) { try { stringsOf(value(arg), out, depth + 1); } catch { /* not a line maker */ } } }
  else if (Array.isArray(value)) value.forEach((v) => stringsOf(v, out, depth + 1));
  else if (typeof value === 'object') Object.values(value).forEach((v) => stringsOf(v, out, depth + 1));
  return out;
}

/** The lines the four copy modules and their helpers give, and the checklist's editor link (ADR decision 3). */
async function everyLine() {
  const out = [];
  const outbox = await esm(COPY_MODULES.outbox, 'the Outbox Relays copy');
  const checklist = await esm(COPY_MODULES.checklist, 'the checklist copy');
  const duty = await esm(COPY_MODULES.duty, 'the Duty Menu copy');
  const map = await esm(COPY_MODULES.map, 'the self-Map copy');
  const actions = await esm(ACTIONS, 'the hub\'s actions');
  for (const mod of [outbox, checklist, duty, map]) for (const [k, v] of Object.entries(mod)) if (/_COPY$/.test(k)) stringsOf(v, out);
  // The helpers' lines, for every state they draw.
  for (const phase of ['idle', 'checking', 'answered', 'failed']) {
    for (const action of [null, { finished: true }, ...Object.keys(outbox.OUTBOX_RELAYS_COPY.couldNotCheck).map((reason) => ({ finished: false, reason }))]) out.push(outbox.checkLine(phase, action));
  }
  out.push(outbox.inboxLine(1), outbox.inboxLine(4));
  const C = checklist.PROFILE_CHECKLIST_COPY;
  const instance = { domain: 'x.example', website: 'https://x.example' };
  for (const [key, words] of Object.entries(C.panels)) {
    const item = { key, counts: key !== 'banner' };
    const reasons = [...Object.keys(words.lines || {}), 'no-public-address', 'no-profile', 'profile-unreadable', 'unknown-reason'];
    for (const phase of ['idle', 'checking', 'failed']) out.push(checklist.panelLine(item, null, phase, null));
    out.push(checklist.panelLine(item, { key, finished: true, done: true, address: 'a@x.example', relaysHolding: 2, relaysTotal: 3 }, 'answered', { instance }));
    for (const reason of reasons) {
      const row = { key, finished: true, done: false, reason, address: 'a@x.example', value: 'https://y.example' };
      out.push(checklist.panelLine(item, row, 'answered', { instance }));
      out.push(checklist.panelLine(item, { ...row, finished: false }, 'answered', { instance }));
      const fix = checklist.fixFor(row, instance);
      if (fix) out.push(fix.label);
    }
  }
  for (const [action, phase] of [[null, 'failed'], [null, 'checking'], [{ done: true }, 'answered'], [{ reason: 'check-failed' }, 'answered'], [{ items: [{ done: false }] }, 'answered'], [{ items: [{ done: false }, { done: false }] }, 'answered']]) out.push(checklist.summaryText(action, phase));
  out.push(checklist.describeProfilePublish(null).message, checklist.describeProfilePublish({ success: false }).message);
  for (const answer of [{ finished: true, published: null }, { finished: true, published: {}, current: true }, { finished: true, published: {}, current: false }]) out.push(duty.statusLine(answer));
  for (const key of ['30382:rank', '30391:x', '39999:x', '*']) out.push(duty.categoryOf(key));
  for (const answer of [{ finished: true, current: true }, { finished: true, published: { selfEntries: [] } }, { finished: true, published: { selfEntries: [{}] } }]) out.push(map.statusLine(answer));
  for (const reason of [...Object.keys(map.SELF_MAP_COPY.reasons), 'upkeep-stopped']) out.push(map.reasonLine({ reason, lastLandedAt: 1790000000 }));
  out.push(map.couldNotCheckLine('no-relay-answered'), map.couldNotCheckLine(null));
  for (const answer of [{ selfMapOn: true }, { selfMapOn: false }, { selfMapOn: false, finished: true, published: { selfEntries: [{}] } }]) out.push(map.selfMapStateLine(answer));
  const profile = (actions.ASSISTANT_ACTIONS || []).find((a) => a.key === 'profile');
  if (profile && profile.editLink) out.push(profile.editLink.text);
  return out.filter((s) => typeof s === 'string' && s);
}

test('W9: sbaWords leaves no "your Assistant" in any line the four sections give — their copy, their helpers\' lines and the checklist\'s editor link — keeps every "your Assistants", and changes nothing else in the sentence (AC-6; ADR decision 3)', async () => {
  const sbaWords = fn(await which(), 'sbaWords');
  const lines = await everyLine();
  const theirs = lines.filter((s) => /\b[Yy]our Assistant(?!s)/.test(s));
  assert(theirs.length >= 60, `the walk should meet the ~ninety My Assistant sentences that say "your Assistant"; it met ${theirs.length} — it no longer reads the copy modules`);
  const wrong = [];
  for (const s of new Set(lines)) {
    const got = sbaWords(s);
    if (typeof got !== 'string') { wrong.push(`${show(s)} gave ${show(got)}`); continue; }
    if (/\b[Yy]our Assistant(?!s)/.test(got)) wrong.push(`still says "your Assistant": ${show(got)}`);
    const keep = (x) => (x.match(/\b[Yy]our Assistants\b/g) || []).length;
    if (keep(got) !== keep(s)) wrong.push(`"your Assistants" must stay: ${show(s)} became ${show(got)}`);
    if (!s.includes('Second Brain Assistant') && undo(got) !== s) wrong.push(`only the words change: ${show(s)} became ${show(got)}`);
  }
  assert(wrong.length === 0, `${wrong.length} line(s):${NL}  ${wrong.slice(0, 25).join(`${NL}  `)}`);
});

test('W10: on the SBA tab the self-Map\'s explainer comes out of the rule exactly as § Words has it (AC-6)', async () => {
  const sbaWords = fn(await which(), 'sbaWords');
  const { SELF_MAP_COPY } = await esm(COPY_MODULES.map, 'the self-Map copy');
  const got = sbaWords(SELF_MAP_COPY.dutiesExplainer);
  assert(got === WORDS.explainer, `sbaWords(SELF_MAP_COPY.dutiesExplainer): expected ${show(WORDS.explainer)}, got ${show(got)}`);
});

test('W11: sbaInstanceLine(n) is the self-Map\'s instance line from § Words, whole — not the rule applied to the owner\'s line, which keeps "also" (AC-6)', async () => {
  const sbaInstanceLine = fn(await which(), 'sbaInstanceLine');
  const wrong = [];
  for (const n of [2, 7, 0]) if (sbaInstanceLine(n) !== WORDS.instanceLine(n)) wrong.push(`sbaInstanceLine(${n}): expected ${show(WORDS.instanceLine(n))}, got ${show(sbaInstanceLine(n))}`);
  assert(wrong.length === 0, wrongJoin(wrong));
  assert(!/\balso\b/.test(sbaInstanceLine(3)), 'the approved line drops "also"');
});

// ── W12..W14: Account Setup ────────────────────────────────────────────────────────────────────────────────────────

test('W12: createAccountState gives the owner before the ask (and with an unreadable slot) \'owner-before-ask\', right after \'signed-out\'; after the ask \'done\'; every other row as today (AC-5; ADR decision 6)', async () => {
  const mod = await esm(STATE, 'the Create your account page\'s state rule');
  const rule = fn(mod, 'createAccountState', STATE);
  const A = 'a2'.repeat(32);
  const cases = [
    ['the owner before the ask', BEFORE, false, 'owner-before-ask'],
    ['the owner, the slot unreadable', UNREADABLE, false, 'owner-before-ask'],
    ['the owner after the ask', AFTER, false, 'done'],
    ['the owner after the ask, a stale unreadable flag', owner(SBA, OWN, { ownKeyUnreadable: true }), false, 'done'],
    ['the owner, the SBA\'s key missing', MISSING, false, 'owner-key-missing'],
    ['the owner, the SBA\'s key missing, flagged unreadable', owner(null, null, { ownKeyUnreadable: true }), false, 'owner-key-missing'],
    ['sign-in still resolving, the owner before the ask', BEFORE, true, 'checking'],
    ['signed out', null, false, 'signed-out'],
    ['an admin holding an Assistant', { pubkey: OTHER, classification: 'admin', assistantPubkey: A, ownAssistantPubkey: A }, false, 'done'],
    ['an admin with none', { pubkey: OTHER, classification: 'admin', assistantPubkey: null, ownAssistantPubkey: null }, false, 'may-create'],
    ['a customer holding one', { pubkey: OTHER, classification: 'customer', assistantPubkey: A, ownAssistantPubkey: A }, false, 'done'],
    ['a customer with none', { pubkey: OTHER, classification: 'customer', assistantPubkey: null, ownAssistantPubkey: null }, false, 'may-create'],
    ['a guest who kept one', { pubkey: OTHER, classification: 'guest', assistantPubkey: A, ownAssistantPubkey: A }, false, 'done'],
    ['a guest with none', { pubkey: OTHER, classification: 'guest', assistantPubkey: null, ownAssistantPubkey: null }, false, 'guest'],
  ];
  const wrong = [];
  for (const [label, u, loading, want] of cases) {
    const got = rule(u, loading);
    if (got !== want) wrong.push(`${label}: expected ${show(want)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `createAccountState:${NL}  ${wrong.join(`${NL}  `)}`);
});

test('W13: createAccountCopy.js holds the owner\'s page words from § Words — sbaActsLine, ownOfferLine, askButton, asking and askFailedPrefix — and does not restate the unreadable line (AC-5; ADR Implementation notes)', async () => {
  const mod = await esm(SETUP_COPY, 'the Create your account page\'s copy');
  const C = mod.CREATE_ACCOUNT_COPY || {};
  const wrong = Object.entries(WORDS.setup).filter(([k, v]) => C[k] !== v).map(([k, v]) => `CREATE_ACCOUNT_COPY.${k}: expected ${show(v)}, got ${show(C[k])}`);
  assert(wrong.length === 0, wrongJoin(wrong));
  assert(!fs.readFileSync(SETUP_COPY, 'utf8').includes(WORDS.unreadable.slice(0, 40)), 'the unreadable line lives in whichAssistant.js and the page imports it from there: approved copy has one home');
});

test('W14: steps.js gives step 1 its SBA sentence, CREATE_ACCOUNT_STEP.sbaDoneText, and keeps doneText as it is (AC-5; ADR decision 6)', async () => {
  const { CREATE_ACCOUNT_STEP: s } = await esm(STEPS, 'the setup steps');
  assert(s && s.sbaDoneText === WORDS.sbaDoneText, `CREATE_ACCOUNT_STEP.sbaDoneText: expected ${show(WORDS.sbaDoneText)}, got ${show(s && s.sbaDoneText)}`);
  assert(s.doneText === 'This instance holds your Tapestry Assistant.', `CREATE_ACCOUNT_STEP.doneText is unchanged; got ${show(s.doneText)}`);
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nowner-assistant #5 — the words that say which assistant, and the rules that choose them\n');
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
