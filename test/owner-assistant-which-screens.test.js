'use strict';
/**
 * owner-assistant #5 (Loom G5.9.e): what each screen shows — the avatars, the profile editor, Brainstorm Settings' card,
 * the Create your account page, /setup's step 1, and the SBA tab's four sections (ADR owner-assistant/0005 decisions
 * 1 and 3–6).
 *
 * Story: engineering-team/stories/owner-assistant/5-say-which-assistant-each-screen-means.md
 * ADR:   engineering-team/decisions/owner-assistant/0005-tell-the-two-assistants-apart-by-a-public-field-a-session-flag-and-one-word-rule.md
 * Plan:  engineering-team/stories/owner-assistant/5-say-which-assistant-each-screen-means.test-plan.md
 *
 * Stack-free, from the outside. Each component is rendered in Node through test/helpers/jsxRender.js: the file as it
 * is, transpiled by the root "typescript" dependency, its contexts and hooks stood in for, its requests answered by a
 * stand-in fetch, and its buttons pressed. What a test reads is what the component draws: text, labels and pictures.
 * One test reads source, because the ADR asks for it: M5, the sentinel that every line each SBA-tab section draws
 * passes through `say` (decision 3, "A source sentinel has to guard that"), through the TypeScript checker.
 *
 *   A1..A5  Avatar: the SBA labelled "Second Brain Assistant" with its own picture first, the owner's own badged and
 *           named after the ask, everyone else unchanged — for any viewer (AC-1; decision 1)
 *   C1..C4  ConfigContext gives ownerOwnAssistantPubkey from its one owner fetch, and refreshOwnerAssistant; AuthContext
 *           carries ownKeyUnreadable, and refreshUser refreshes the owner's assistant (AC-1, AC-3; decisions 1, 2)
 *   E1..E6  the profile editor's heading and line for its four cases; admins' and customers' words unchanged; the
 *           unreadable line in place of the button (AC-2, AC-3; decision 4)
 *   S1..S3  Brainstorm Settings' card before the ask, with an unreadable slot, and for everyone else (AC-3, AC-4; decision 5)
 *   P1..P7  the Create your account page for the owner before the ask: the SBA named, the offer, the press, a lost race,
 *           an unreadable refusal, other failures; after the ask, everyone's page (AC-3, AC-5; decision 6)
 *   I1      /setup's step 1 sentence for the owner before and after the ask (AC-5)
 *   M1..M5  the SBA tab's four sections: every line in the SBA's words, the instance line and explainer from § Words, the
 *           server's lines too; My Assistant's unchanged; and the `say` sentinel (AC-6; decision 3)
 *
 * EXPECTED NOW (pre-implementation): each test FAILS on what it pins — the old label, the old words, a missing field, an
 * offer not made — except four guards that pin what must not change and PASS now: A5, E5, S3 and P7. E6 and P7 also
 * carry guard halves (a readable slot's press; a customer's page).
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, text, all, lines, buttons, press } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const UI = (p) => path.join(ROOT, 'ui/src', p);
const AVATAR = UI('components/Avatar.jsx');
const CONFIG_CTX = UI('context/ConfigContext.jsx');
const AUTH_CTX = UI('context/AuthContext.jsx');
const TARGET_CTX = UI('context/AssistantTargetContext.jsx');
const EDITOR = UI('components/AssistantProfileEditor.jsx');
const SETTINGS = UI('pages/BrainstormSettings.jsx');
const CREATE_ACCOUNT = UI('pages/setup/CreateAccount.jsx');
const SETUP_INDEX = UI('pages/setup/Index.jsx');
const PANELS = {
  outbox: { file: UI('pages/assistant/OutboxRelays.jsx'), panel: 'OutboxRelaysPanel' },
  duty: { file: UI('pages/assistant/DutyMenu.jsx'), panel: 'DutyMenuPanel' },
  map: { file: UI('pages/assistant/AssistantTreasureMap.jsx'), panel: 'TreasureMapPanel' },
  checklist: { file: UI('pages/assistant/ProfileChecklist.jsx'), panel: 'ProfileChecklistPanel' },
};

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const rel = (p) => path.relative(ROOT, p);
const NL = '\n';
const nip19 = () => require(require.resolve('nostr-tools', { paths: [path.join(ROOT, 'ui'), ROOT] })).nip19;

// Fixture keys and names, never live ones (CLAUDE.md: the TA pubkey is per deployment).
const SBA = '2b'.repeat(32);
const OWN = '3c'.repeat(32);
const OWNER = '1a'.repeat(32);
const OTHER_TA = '5e'.repeat(32);
const STRANGER = '6f'.repeat(32);
const OWNER_NAME = 'Thelonious Greenhouse';
const SBA_PIC = '/__fixture__/sba.png';
const OWNER_PIC = '/__fixture__/owner.png';
const OWN_PIC = '/__fixture__/own.png';
const MY_ASSISTANT_PATH = '/assistant/profile/edit';

// § Words, word for word (the story, approved with it).
const W = {
  avatarSba: 'Second Brain Assistant',
  avatarOwnersOwn: (owner) => `Tapestry Assistant of ${owner}`,
  ownerFallback: "this instance's owner",
  editor: {
    'owner-before': ['🤖 Second Brain Assistant Profile', "The kind 0 profile of this instance's Second Brain Assistant (SBA), the key that signs the instance's own events. It acts for you until you get a Tapestry Assistant of your own."],
    'owner-after': ['🤖 Your Tapestry Assistant Profile', 'The kind 0 profile of your Tapestry Assistant, the key this instance holds for you.'],
    'sba-tab': ['🤖 Second Brain Assistant Profile', "The kind 0 profile of this instance's Second Brain Assistant (SBA), the key that signs the instance's own events."],
    'sba-missing': ['🤖 Second Brain Assistant Profile', "This instance's Second Brain Assistant key is missing. It is created when the instance is first set up and can't be created from this page. It has to be restored on the server before its profile can be managed here."],
  },
  unreadable: "Your key slot holds a key this instance can't read, so a Tapestry Assistant of your own can't be made here, and nothing was changed. Until it is repaired, your pages act on the Second Brain Assistant. Restoring a backup of this instance that holds your Tapestry Assistant's key repairs it.",
  settingsBeforeAsk: "You don't have a Tapestry Assistant of your own yet, so this instance's Second Brain Assistant acts for you. Get one of your own on the Edit Assistant Profile page.",
  sbaActsLine: "This instance's Second Brain Assistant acts for you for now:",
  ownOfferLine: 'You can get a Tapestry Assistant of your own: your profile, relay list, Duty Menu and self-Map then belong to it.',
  askButton: 'Get a Tapestry Assistant of my own',
  asking: 'Asking…',
  askFailedPrefix: "Your Tapestry Assistant couldn't be made: ",
  sbaDoneText: "This instance's Second Brain Assistant acts for you, until you get a Tapestry Assistant of your own.",
  instanceLine: (n) => `The Second Brain Assistant's Treasure Map is this instance's own Treasure Map. Its ${n} other entries are this instance's choices, not the Second Brain Assistant's own duties, and this page never changes them.`,
  explainer: 'The duties your Treasure Map gives the Second Brain Assistant, and which of them are live now.',
};
// Today's words, which must not change for the people the story leaves alone.
const TODAY = {
  editorHeading: '🤖 Your Tapestry Assistant Profile',
  editorLine: 'The kind 0 profile published by your server-side Tapestry Assistant — the identity that signs your kind 30382 Trust Assertions.',
  editorCreateLine: "You don't have a server-side Tapestry Assistant key yet. Create one to start publishing a kind 0 profile and kind 30382 Trust Assertions from your Assistant.",
  editorCantCreate: "You don't have a Tapestry Assistant on this instance, and your account can't create one here.",
  settingsBody: 'See your assistant, and edit and publish its profile, on the Edit Assistant Profile page.',
  doneText: 'This instance holds your Tapestry Assistant.',
  assistantLabel: 'Your Tapestry Assistant:',
};

// ── sessions, shaped as AuthContext builds them ────────────────────────────────────────────────────────────────────

const owner = (assistantPubkey, ownAssistantPubkey, extra = {}) => ({
  pubkey: OWNER, classification: 'owner', assistantPubkey, ownAssistantPubkey: ownAssistantPubkey || assistantPubkey || null,
  customerStatus: null, signUpOpen: false, profile: { name: 'Owner' }, ownKeyUnreadable: false, ...extra,
});
const BEFORE = owner(SBA, SBA);
const UNREADABLE = owner(SBA, SBA, { ownKeyUnreadable: true });
const AFTER = owner(SBA, OWN);
const ADMIN = { pubkey: OTHER_TA.replace(/5e/g, '4d'), classification: 'admin', assistantPubkey: OTHER_TA, ownAssistantPubkey: OTHER_TA, customerStatus: null, signUpOpen: false, profile: null, ownKeyUnreadable: false };
const CUSTOMER = { ...ADMIN, pubkey: STRANGER, classification: 'customer' };

// ── a stand-in fetch ───────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Answer requests by route: `routes` maps a path (the URL before any ?) — or a path's end, after /api/<x>/ — to a JSON
 * body, a function (url, init) => body or { status, body }, or an Error to throw. Every call is recorded.
 */
async function withFetch(routes, fn) {
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'fetch');
  const saved = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    calls.push({ url: u, method: String(init.method || 'GET').toUpperCase(), body: init.body });
    const p = u.split('?')[0];
    const key = Object.keys(routes).find((k) => k === p) || Object.keys(routes).find((k) => k.startsWith('*') && p.endsWith(k.slice(1)));
    let answer = key ? routes[key] : { success: false };
    if (typeof answer === 'function') answer = await answer(u, init);
    if (answer instanceof Error) throw answer;
    const wrapped = answer && Object.prototype.hasOwnProperty.call(answer, '__status') ? answer : { __status: 200, body: answer };
    return { ok: wrapped.__status < 400, status: wrapped.__status, json: async () => wrapped.body, text: async () => JSON.stringify(wrapped.body) };
  };
  try { return await fn(calls); } finally { if (had) globalThis.fetch = saved; else delete globalThis.fetch; }
}
const status = (code, body) => ({ __status: code, body });

/** The stubs every screen here may need. Each test passes what differs. */
function stubs({ user = null, auth = {}, config = {}, roster = [], profiles = {}, setupStatus = null, navigate = () => {}, attention = null }) {
  return (h) => ({
    'react-router-dom': {
      __esModule: true,
      Link: ({ to, children, className }) => h('a', { href: to, className }, children),
      NavLink: ({ to, children, className }) => h('a', { href: to, className }, children),
      useNavigate: () => navigate,
      useLocation: () => ({ pathname: '/', search: '' }),
    },
    'context/AuthContext': { __esModule: true, useAuth: () => ({ user, loading: false, login: async () => {}, logout: async () => {}, refreshUser: async () => {}, ...auth }) },
    'context/ConfigContext': { __esModule: true, useConfig: () => config },
    'context/AssistantRosterContext': { __esModule: true, useAssistantRoster: () => ({ assistants: roster }) },
    'context/AssistantAttentionContext': { __esModule: true, useAssistantAttention: () => attention || { phase: 'idle', answered: false, actions: {}, refresh: () => {} } },
    'context/SetupStatusContext': { __esModule: true, useSetupStatus: () => setupStatus },
    'context/PovContext': { __esModule: true, usePov: () => ({ pov: 'house', setPov: () => {} }) },
    'components/TopBar': { __esModule: true, default: () => null },
    'components/BrainstormUserMenu': { __esModule: true, default: () => null, useHouseProfile: () => null },
    'components/AppearanceControl': { __esModule: true, default: () => null },
    'components/LoginErrorModal': { __esModule: true, default: () => null },
    'hooks/useProfiles': { __esModule: true, default: () => profiles },
    'hooks/useAssistantSetupState': { __esModule: true, default: () => ({ status: 'set-up' }) },
    'utils/nostrPublish': { __esModule: true, publishToLocalStrfry: async () => ({}) },
    'utils/searchIndex': { __esModule: true, searchIndexIsUp: async () => false },
    'utils/nip07': { __esModule: true, waitForNostr: async () => null },
    'utils/signerGuard': { __esModule: true, setSessionPubkey: () => {} },
  });
}
function loadOrSay(env, file) {
  try { return env.load(file); } catch (err) { throw new Error(`${rel(file)} did not load in the render harness: ${err.message.split(NL)[0]}`); }
}
const has = (tree, line) => lines(tree).includes(line);
/** Does a host element carry class `c`, as a whole token? */
const hasClass = (x, c) => String(x.props.className || '').split(/\s+/).includes(c);
const button = (tree, re) => buttons(tree).find((b) => re.test(text(b).trim()));

// ── A: the avatars ─────────────────────────────────────────────────────────────────────────────────────────────────

const CONFIG = (extra = {}) => ({
  taPubkey: SBA, ownerPubkey: OWNER, ownerProfile: { display_name: OWNER_NAME, name: 'thelonious', picture: OWNER_PIC }, ownerOwnAssistantPubkey: null, ...extra,
});
async function avatar({ pubkey, profile, config = CONFIG(), roster = [], user = null }) {
  const env = jsxEnv({ stubs: stubs({ user, config, roster }) });
  const Avatar = loadOrSay(env, AVATAR).default;
  const tree = await env.mount(env.h(Avatar, { pubkey, profile, size: 40 }));
  const read = () => {
    const wrap = all(env.tree, (x) => hasClass(x, 'avatar-wrap'))[0];
    assert(wrap, 'Avatar drew no .avatar-wrap');
    const img = all(wrap, (x) => x.type === 'img' && hasClass(x, 'avatar-img'))[0] || null;
    const initial = all(wrap, (x) => hasClass(x, 'avatar-initial'))[0];
    return {
      label: wrap.props['aria-label'], title: wrap.props.title, role: wrap.props.role,
      img, src: img ? img.props.src : null, letter: initial ? text(initial) : null,
      badged: all(wrap, (x) => hasClass(x, 'avatar-ta-badge')).length > 0,
    };
  };
  assert(tree, 'Avatar rendered nothing');
  return { env, read };
}
const describeAvatar = (a) => show({ label: a.label, title: a.title, src: a.src, letter: a.letter, badged: a.badged });

test('A1: for any viewer, signed in or not, the SBA\'s avatar is badged and labelled "Second Brain Assistant", showing its own picture, else the owner\'s, else the owner\'s letter (AC-1; decision 1)', async () => {
  const wrong = [];
  const worlds = [
    ['signed out, before the ask', { user: null, config: CONFIG() }],
    ['the owner signed in, after the ask', { user: AFTER, config: CONFIG({ ownerOwnAssistantPubkey: OWN }) }],
    ['a customer signed in, the SBA on the roster', { user: CUSTOMER, config: CONFIG(), roster: [{ accountPubkey: OWNER, assistantPubkey: SBA, role: 'owner', displayName: 'Owner' }] }],
  ];
  for (const [label, world] of worlds) {
    for (const [pic, want, letter] of [[SBA_PIC, SBA_PIC, null], [null, OWNER_PIC, null]]) {
      const { read } = await avatar({ pubkey: SBA, profile: pic ? { name: 'sba', picture: pic } : { name: 'sba' }, ...world });
      const a = read();
      if (a.label !== W.avatarSba || a.title !== W.avatarSba) wrong.push(`${label}, SBA picture ${pic ? 'set' : 'unset'}: title and aria-label "${W.avatarSba}"; got ${describeAvatar(a)}`);
      if (!a.badged) wrong.push(`${label}: the SBA is badged`);
      if (a.src !== want) wrong.push(`${label}, SBA picture ${pic ? 'set' : 'unset'}: shows ${want}; got ${describeAvatar(a)}`);
      if (letter && a.letter !== letter) wrong.push(`${label}: letter ${letter}`);
    }
    const { read } = await avatar({ pubkey: SBA, profile: null, ...world, config: { ...world.config, ownerProfile: { display_name: OWNER_NAME } } });
    const a = read();
    if (a.src !== null || a.letter !== 'T' || !a.badged || a.label !== W.avatarSba) wrong.push(`${label}, no picture anywhere: the owner's letter "T", badged, labelled; got ${describeAvatar(a)}`);
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

test('A2: a picture of the SBA\'s own that fails to load falls through to the owner\'s, and then to the letter (AC-1: "When the SBA has none, it shows the owner\'s picture")', async () => {
  const { env, read } = await avatar({ pubkey: SBA, profile: { picture: SBA_PIC } });
  let a = read();
  assert(a.src === SBA_PIC, `first the SBA's own picture; got ${describeAvatar(a)}`);
  a.img.props.onError();
  await env.settle();
  a = read();
  assert(a.src === OWNER_PIC, `the SBA's picture failed: the owner's; got ${describeAvatar(a)}`);
  a.img.props.onError();
  await env.settle();
  a = read();
  assert(a.src === null && a.letter === 'T' && a.badged, `both failed: the owner's letter, still badged; got ${describeAvatar(a)}`);
});

test('A3: after the ask, the owner\'s own Tapestry Assistant is badged and labelled "Tapestry Assistant of <owner>", with its own picture and letter, never the owner\'s (AC-1; decision 1)', async () => {
  const wrong = [];
  const config = CONFIG({ ownerOwnAssistantPubkey: OWN });
  let a = (await avatar({ pubkey: OWN, profile: { name: 'Robo', picture: OWN_PIC }, config })).read();
  if (!a.badged || a.label !== W.avatarOwnersOwn(OWNER_NAME) || a.title !== W.avatarOwnersOwn(OWNER_NAME) || a.src !== OWN_PIC) wrong.push(`with a picture: badged, "${W.avatarOwnersOwn(OWNER_NAME)}", its own picture; got ${describeAvatar(a)}`);
  a = (await avatar({ pubkey: OWN, profile: { name: 'Robo' }, config })).read();
  if (!a.badged || a.src !== null || a.letter !== 'R') wrong.push(`no picture of its own: its own letter "R", badged, never the owner's picture; got ${describeAvatar(a)}`);
  a = (await avatar({ pubkey: OWN, profile: null, config: { ...config, ownerProfile: { name: 'thelonious' } } })).read();
  if (a.label !== W.avatarOwnersOwn('thelonious')) wrong.push(`an owner with only a name: "${W.avatarOwnersOwn('thelonious')}"; got ${describeAvatar(a)}`);
  a = (await avatar({ pubkey: OWN, profile: null, config: { ...config, ownerProfile: null } })).read();
  if (a.label !== W.avatarOwnersOwn(W.ownerFallback) || !a.badged) wrong.push(`an owner with no profile: "${W.avatarOwnersOwn(W.ownerFallback)}"; got ${describeAvatar(a)}`);
  a = (await avatar({ pubkey: OWN, profile: { name: 'Robo' }, config, roster: [{ accountPubkey: OWNER, assistantPubkey: OWN, role: 'owner', displayName: 'Owner' }] })).read();
  if (a.label !== W.avatarOwnersOwn(OWNER_NAME)) wrong.push(`also on the roster: still the owner's own; got ${describeAvatar(a)}`);
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

test('A4: before the ask no key wears the owner\'s-own badge — not a key that will be theirs, not an avatar with no pubkey — and the SBA is never taken for the owner\'s own (AC-1)', async () => {
  const wrong = [];
  let a = (await avatar({ pubkey: OWN, profile: { name: 'Robo', picture: OWN_PIC } })).read();
  if (a.badged || a.label) wrong.push(`before the ask the owner's slot key is a stranger here: unbadged, unlabelled; got ${describeAvatar(a)}`);
  a = (await avatar({ pubkey: undefined, profile: null })).read();
  if (a.badged || a.label) wrong.push(`no pubkey: unbadged; got ${describeAvatar(a)}`);
  a = (await avatar({ pubkey: SBA, profile: null, config: CONFIG({ ownerOwnAssistantPubkey: SBA }) })).read();
  if (a.label !== W.avatarSba) wrong.push(`even if a stale answer named the SBA as the owner's own, the SBA is the SBA; got ${describeAvatar(a)}`);
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

test('A5: every other avatar is unchanged — another assistant this instance holds, a person, and the owner themselves (AC-1: "Every other assistant\'s avatar is unchanged")', async () => {
  const wrong = [];
  const config = CONFIG({ ownerOwnAssistantPubkey: OWN });
  const roster = [{ accountPubkey: STRANGER, assistantPubkey: OTHER_TA, role: 'customer', displayName: 'Cust' }];
  let a = (await avatar({ pubkey: OTHER_TA, profile: { name: 'Helper', picture: '/h.png' }, config, roster })).read();
  if (!a.badged || a.label !== 'Tapestry Assistant' || a.src !== '/h.png') wrong.push(`another assistant: badged, "Tapestry Assistant", its own picture; got ${describeAvatar(a)}`);
  a = (await avatar({ pubkey: STRANGER, profile: { display_name: 'Wilhelmina' }, config, roster })).read();
  if (a.badged || a.label !== undefined || a.title !== undefined || a.role !== undefined || a.letter !== 'W') wrong.push(`a person: no badge, no label, their own letter; got ${describeAvatar(a)}`);
  a = (await avatar({ pubkey: OWNER, profile: { display_name: OWNER_NAME, picture: OWNER_PIC }, config, roster })).read();
  if (a.badged || a.label !== undefined || a.src !== OWNER_PIC) wrong.push(`the owner themselves: unbadged, their own picture; got ${describeAvatar(a)}`);
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

// ── C: the two contexts ────────────────────────────────────────────────────────────────────────────────────────────

async function configProvider(ownAnswer) {
  const env = jsxEnv({ stubs: () => ({}) });
  const { ConfigProvider, useConfig } = loadOrSay(env, CONFIG_CTX);
  const seen = { value: null };
  function Probe() { seen.value = useConfig(); return null; }
  const state = { own: ownAnswer };
  return withFetch({
    '/api/assistant/pubkey': { success: true, pubkey: SBA },
    '/api/owner/pubkey': () => ({ success: true, pubkey: OWNER, ...(state.own === undefined ? {} : { ownAssistantPubkey: state.own }) }),
    '/api/profiles': { success: true, profiles: { [OWNER]: { display_name: OWNER_NAME } } },
    '/api/relays': { success: true, aRelays: { general: [] } },
    '/api/status': { neo4jBrowserUrl: 'http://x.example:7474' },
  }, async (calls) => {
    await env.mount(env.h(ConfigProvider, null, env.h(Probe)));
    return { env, seen, calls, state };
  });
}

test('C1: ConfigContext offers ownerOwnAssistantPubkey from the /api/owner/pubkey answer it already fetches, once — the own key after the ask, null before it or from an older server — and keeps every field it offered (AC-1; decision 1; admin-tools-dashboard-panel R1)', async () => {
  const wrong = [];
  for (const [label, answer, want] of [['after the ask', OWN, OWN], ['before the ask', null, null], ['an older server, no field', undefined, null]]) {
    const { seen, calls } = await configProvider(answer);
    const v = seen.value || {};
    if (v.ownerOwnAssistantPubkey !== want) wrong.push(`${label}: ownerOwnAssistantPubkey ${show(want)}; got ${show(v.ownerOwnAssistantPubkey)}`);
    const n = calls.filter((c) => c.url === '/api/owner/pubkey').length;
    if (n !== 1) wrong.push(`${label}: /api/owner/pubkey is asked once at start; asked ${n} times`);
    for (const [k, w] of [['taPubkey', SBA], ['ownerPubkey', OWNER], ['neo4jBrowserUrl', 'http://x.example:7474']]) if (v[k] !== w) wrong.push(`${label}: ${k} stays ${show(w)}; got ${show(v[k])}`);
    if (!v.ownerProfile || v.ownerProfile.display_name !== OWNER_NAME) wrong.push(`${label}: ownerProfile stays; got ${show(v.ownerProfile)}`);
    if (!v.aRelays) wrong.push(`${label}: aRelays stays`);
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

test('C2: refreshOwnerAssistant() asks /api/owner/pubkey again and takes the owner\'s own key from the new answer, so the badge shows right after the ask (decision 1)', async () => {
  const env = jsxEnv({ stubs: () => ({}) });
  const { ConfigProvider, useConfig } = loadOrSay(env, CONFIG_CTX);
  const seen = { value: null };
  function Probe() { seen.value = useConfig(); return null; }
  const state = { own: null };
  await withFetch({
    '/api/assistant/pubkey': { success: true, pubkey: SBA },
    '/api/owner/pubkey': () => ({ success: true, pubkey: OWNER, ownAssistantPubkey: state.own }),
    '/api/profiles': { success: true, profiles: {} },
    '/api/relays': { success: true, aRelays: {} },
    '/api/status': {},
  }, async (calls) => {
    await env.mount(env.h(ConfigProvider, null, env.h(Probe)));
    assert(seen.value && typeof seen.value.refreshOwnerAssistant === 'function', `ConfigContext must offer refreshOwnerAssistant(); it offers ${show(Object.keys(seen.value || {}))}`);
    state.own = OWN;
    await seen.value.refreshOwnerAssistant();
    await env.settle();
    const n = calls.filter((c) => c.url === '/api/owner/pubkey').length;
    assert(n === 2, `the refresh asks /api/owner/pubkey again; asked ${n} times in all`);
    assert(seen.value.ownerOwnAssistantPubkey === OWN, `after the refresh ownerOwnAssistantPubkey is the new key; got ${show(seen.value.ownerOwnAssistantPubkey)}`);
  });
});

async function authProvider(answer, { config = {} } = {}) {
  // The real AuthContext, over stand-ins for what it imports.
  const env = jsxEnv({ stubs: (h) => { const all = stubs({ config })(h); delete all['context/AuthContext']; return all; } });
  const { AuthProvider, useAuth } = loadOrSay(env, AUTH_CTX);
  const seen = { value: null };
  function Probe() { seen.value = useAuth(); return null; }
  const state = { answer };
  return withFetch({
    '/api/auth/status': { authenticated: true, pubkey: OWNER },
    '/api/auth/user-classification': () => state.answer,
    '/api/profiles': { success: true, profiles: {} },
  }, async () => {
    await env.mount(env.h(AuthProvider, null, env.h(Probe)));
    return { env, seen, state };
  });
}
const classAnswer = (extra) => ({ success: true, classification: 'owner', pubkey: OWNER, assistantPubkey: SBA, ownAssistantPubkey: SBA, ...extra });

test('C3: AuthContext carries ownKeyUnreadable in both places it builds the user — sign-in and refreshUser() — true only when the answer says exactly true (AC-3; decision 2)', async () => {
  const wrong = [];
  for (const [label, extra, want] of [['true', { ownKeyUnreadable: true }, true], ['false', { ownKeyUnreadable: false }, false], ['absent', {}, false], ['the string "true"', { ownKeyUnreadable: 'true' }, false]]) {
    const { seen } = await authProvider(classAnswer(extra));
    const u = seen.value && seen.value.user;
    if (!u || u.ownKeyUnreadable !== want) wrong.push(`sign-in, ${label}: user.ownKeyUnreadable ${want}; got ${show(u && u.ownKeyUnreadable)}`);
  }
  const { env, seen, state } = await authProvider(classAnswer({ ownKeyUnreadable: false }));
  await withFetch({ '/api/auth/user-classification': () => state.answer }, async () => {
    state.answer = classAnswer({ ownKeyUnreadable: true });
    await seen.value.refreshUser();
    await env.settle();
  });
  if (!seen.value.user || seen.value.user.ownKeyUnreadable !== true) wrong.push(`refreshUser(): user.ownKeyUnreadable follows the new answer; got ${show(seen.value.user && seen.value.user.ownKeyUnreadable)}`);
  if (seen.value.user && seen.value.user.ownAssistantPubkey !== SBA) wrong.push('refreshUser() keeps ownAssistantPubkey');
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

test('C4: refreshUser() also refreshes the owner\'s own assistant through useConfig().refreshOwnerAssistant(), and still works where ConfigContext offers none (decision 1; Implementation notes: "refreshUser() calls useConfig().refreshOwnerAssistant?.()")', async () => {
  let refreshed = 0;
  const { env, seen, state } = await authProvider(classAnswer({}), { config: { refreshOwnerAssistant: async () => { refreshed++; } } });
  const before = refreshed;
  await withFetch({ '/api/auth/user-classification': () => state.answer }, async () => {
    state.answer = classAnswer({ ownAssistantPubkey: OWN });
    await seen.value.refreshUser();
    await env.settle();
  });
  assert(refreshed === before + 1, `one refreshUser() asks refreshOwnerAssistant() once; it was asked ${refreshed - before} times`);
  assert(seen.value.user && seen.value.user.ownAssistantPubkey === OWN, `refreshUser() still updates the user; got ${show(seen.value.user)}`);
  const bare = await authProvider(classAnswer({}), { config: {} });
  let threw = null;
  await withFetch({ '/api/auth/user-classification': () => bare.state.answer }, async () => {
    try { await bare.seen.value.refreshUser(); await bare.env.settle(); } catch (err) { threw = err; }
  });
  assert(!threw && bare.env.errors.length === 0, `with no refreshOwnerAssistant on offer refreshUser() must not throw; got ${threw ? threw.message : bare.env.errors.map(String)}`);
});

// ── E: the profile editor ──────────────────────────────────────────────────────────────────────────────────────────

const SBA_TARGET = {
  which: 'sba',
  api: { status: '/api/sba/status', publishProfile: '/api/sba/publish-profile', outboxRelays: '/api/sba/outbox-relays/publish', dutyMenu: '/api/sba/duty-menu/publish', selfMap: '/api/sba/self-map' },
  assistantPubkey: SBA, hasAssistant: true, paths: { dutyMenu: '/settings/sba#duty-menu', editProfile: '/settings/sba#profile' },
};
const statusAnswer = (extra) => ({ success: true, isOwner: true, hasRelayKey: true, ownAssistantAsked: false, assistantPubkey: SBA, hasProfile: false, defaults: { name: 'An Assistant' }, ...extra });

/** The editor, on the Edit Assistant Profile page (the default target) or on the SBA tab (the SBA's target). */
async function editor({ which = 'own', user = BEFORE, status: answer, canCreateAssistant = false, provision = null }) {
  const env = jsxEnv({ stubs: stubs({ user }) });
  const Editor = loadOrSay(env, EDITOR).default;
  const { AssistantTargetProvider } = loadOrSay(env, TARGET_CTX);
  const el = env.h(Editor, { customerPubkey: user.pubkey, canCreateAssistant });
  const routes = { '*/status': answer, '/api/assistant/provision-key': provision || { success: false } };
  return withFetch(routes, async (calls) => {
    const tree = await env.mount(which === 'sba' ? env.h(AssistantTargetProvider, { value: SBA_TARGET }, el) : el);
    return { env, tree, calls, routes };
  });
}
function headingAndLine(tree) {
  const h3 = all(tree, (x) => x.type === 'h3')[0];
  const ls = lines(tree);
  const heading = h3 ? text(h3).trim() : null;
  const i = ls.indexOf(heading);
  return { heading, line: i >= 0 ? ls[i + 1] : null, all: ls };
}
const OLD_OWNER_WORDS = [/^🤖 Tapestry Assistant Profile$/, /published by this instance's Tapestry Assistant/, /This instance's Tapestry Assistant key is missing/];

test('E1: on the Edit Assistant Profile page the owner before the ask sees the SBA named — "🤖 Second Brain Assistant Profile" and § Words\' line — and the old "this instance\'s Tapestry Assistant" words are gone (AC-2; decision 4)', async () => {
  const { tree } = await editor({ status: statusAnswer({ ownAssistantAsked: false }), canCreateAssistant: true });
  const got = headingAndLine(tree);
  const [heading, line] = W.editor['owner-before'];
  assert(got.heading === heading && got.line === line, `expected ${show([heading, line])}; got ${show([got.heading, got.line])}`);
  const old = got.all.filter((l) => OLD_OWNER_WORDS.some((re) => re.test(l)));
  assert(old.length === 0, `the old words are still drawn: ${show(old)}`);
});

test('E2: the owner after the ask sees "🤖 Your Tapestry Assistant Profile" and § Words\' line for their own, and no ask (AC-2)', async () => {
  const { tree } = await editor({ user: AFTER, status: statusAnswer({ ownAssistantAsked: true, assistantPubkey: OWN }), canCreateAssistant: false });
  const got = headingAndLine(tree);
  const [heading, line] = W.editor['owner-after'];
  assert(got.heading === heading && got.line === line, `expected ${show([heading, line])}; got ${show([got.heading, got.line])}`);
  assert(!button(tree, new RegExp(W.askButton)), 'after the ask nothing offers another');
});

test('E3: on the SBA tab, whatever the owner\'s state, the editor says "🤖 Second Brain Assistant Profile" and the SBA tab\'s line, and never offers the ask (AC-2)', async () => {
  const wrong = [];
  for (const [label, user, asked] of [['before the ask', BEFORE, false], ['after the ask', AFTER, true], ['with an unreadable slot', UNREADABLE, false]]) {
    const { tree } = await editor({ which: 'sba', user, status: statusAnswer({ ownAssistantAsked: asked }) });
    const got = headingAndLine(tree);
    const [heading, line] = W.editor['sba-tab'];
    if (got.heading !== heading || got.line !== line) wrong.push(`${label}: expected ${show([heading, line])}; got ${show([got.heading, got.line])}`);
    if (got.all.some((l) => l.includes(W.askButton) || l === W.unreadable)) wrong.push(`${label}: the SBA tab offers no ask, and says nothing of one`);
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

test('E4: wherever the SBA\'s key is missing — on the SBA tab, and on the owner\'s page before the ask — the editor says "🤖 Second Brain Assistant Profile" and § Words\' key-missing line, and offers nothing (AC-2)', async () => {
  const wrong = [];
  for (const [label, which] of [['the SBA tab', 'sba'], ['the Edit Assistant Profile page', 'own']]) {
    const { tree } = await editor({ which, status: statusAnswer({ hasRelayKey: false, assistantPubkey: null }), canCreateAssistant: false });
    const got = headingAndLine(tree);
    const [heading, line] = W.editor['sba-missing'];
    if (got.heading !== heading || got.line !== line) wrong.push(`${label}: expected ${show([heading, line])}; got ${show([got.heading, got.line])}`);
    if (buttons(tree).length) wrong.push(`${label}: no button; got ${show(buttons(tree).map((b) => text(b)))}`);
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

test('E5: guard — an admin\'s and a customer\'s editor words are unchanged: with a key, with none to create, and with none they can\'t create (AC-2: "An admin\'s and a customer\'s words don\'t change")', async () => {
  const wrong = [];
  for (const user of [ADMIN, CUSTOMER]) {
    let { tree } = await editor({ user, status: statusAnswer({ isOwner: false, assistantPubkey: OTHER_TA, ownAssistantAsked: undefined }) });
    let got = headingAndLine(tree);
    if (got.heading !== TODAY.editorHeading || got.line !== TODAY.editorLine) wrong.push(`${user.classification} with a key: ${show([got.heading, got.line])}`);
    ({ tree } = await editor({ user, status: statusAnswer({ isOwner: false, hasRelayKey: false, assistantPubkey: null }), canCreateAssistant: true }));
    got = headingAndLine(tree);
    if (got.heading !== TODAY.editorHeading || got.line !== TODAY.editorCreateLine || !button(tree, /^Create my Tapestry Assistant key$/)) wrong.push(`${user.classification} with none, may create: ${show(got.all.slice(0, 4))}`);
    ({ tree } = await editor({ user, status: statusAnswer({ isOwner: false, hasRelayKey: false, assistantPubkey: null }), canCreateAssistant: false }));
    got = headingAndLine(tree);
    if (got.heading !== TODAY.editorHeading || got.line !== TODAY.editorCantCreate) wrong.push(`${user.classification} with none, can't create: ${show(got.all.slice(0, 4))}`);
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

test('E6: before the press, an owner whose key slot can\'t be read sees § Words\' unreadable line in place of the button; a readable slot gets the button as today, and a refusal after a press shows the server\'s error (AC-3; decision 4)', async () => {
  const wrong = [];
  let { tree } = await editor({ user: UNREADABLE, status: statusAnswer({ ownAssistantAsked: false }), canCreateAssistant: true });
  if (button(tree, new RegExp(W.askButton))) wrong.push('the unreadable slot still gets the button');
  if (!has(tree, W.unreadable)) wrong.push(`the unreadable line is not drawn; lines: ${show(lines(tree).slice(0, 6))}`);
  const got = headingAndLine(tree);
  if (got.heading !== W.editor['owner-before'][0]) wrong.push(`the heading is still the owner-before one; got ${show(got.heading)}`);
  // The guard half: a readable slot is offered the ask, and the server's refusal is what a press shows.
  const ed = await editor({ user: BEFORE, status: statusAnswer({ ownAssistantAsked: false }), canCreateAssistant: true, provision: status(409, { success: false, code: 'owner-key-unreadable', error: W.unreadable }) });
  const ask = button(ed.tree, new RegExp(`^${W.askButton}$`));
  if (!ask) wrong.push('a readable slot before the ask is offered the button');
  else {
    await withFetch(ed.routes, async (calls) => {
      tree = await press(ed.env, ask);
      if (!calls.some((c) => c.url === '/api/assistant/provision-key' && c.method === 'POST')) wrong.push('the press posts /api/assistant/provision-key');
    });
    if (!has(tree, W.unreadable)) wrong.push(`after a 409 owner-key-unreadable the server's line is shown; lines: ${show(lines(tree).slice(0, 8))}`);
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

// ── S: Brainstorm Settings ─────────────────────────────────────────────────────────────────────────────────────────

async function settingsCard(user) {
  const env = jsxEnv({ stubs: stubs({ user, config: { aRelays: null } }) });
  const Settings = loadOrSay(env, SETTINGS).default;
  return withFetch({}, async () => {
    const tree = await env.mount(env.h(Settings, {}));
    const cards = all(tree, (x) => hasClass(x, 'bss-card') && all(x, (y) => hasClass(y, 'bss-card-header') && text(y).trim() === 'Your Tapestry Assistant').length > 0);
    assert(cards.length === 1, `one card headed "Your Tapestry Assistant"; found ${cards.length}`);
    const link = all(cards[0], (y) => y.type === 'a')[0];
    return { lines: lines(cards[0]), link: link ? { href: link.props.href, text: text(link).trim() } : null };
  });
}

test('S1: before the ask the owner\'s "Your Tapestry Assistant" card says the SBA acts for them and points to the Edit Assistant Profile page — header and link unchanged (AC-4; decision 5)', async () => {
  const card = await settingsCard(BEFORE);
  assert(show(card.lines) === show(['Your Tapestry Assistant', W.settingsBeforeAsk, '🤖 Edit Assistant Profile']), `expected the header, § Words' body and the link; got ${show(card.lines)}`);
  assert(card.link && card.link.href === MY_ASSISTANT_PATH, `the link still goes to ${MY_ASSISTANT_PATH}; got ${show(card.link)}`);
});

test('S2: with an unreadable key slot the card\'s body is § Words\' unreadable line instead, header and link unchanged (AC-3; decision 5)', async () => {
  const card = await settingsCard(UNREADABLE);
  assert(show(card.lines) === show(['Your Tapestry Assistant', W.unreadable, '🤖 Edit Assistant Profile']), `expected the header, the unreadable line and the link; got ${show(card.lines)}`);
});

test('S3: guard — after the ask, and for an admin and a customer, the card is today\'s (AC-4: "for everyone else, the card is unchanged"; assistant-management-page W6)', async () => {
  const wrong = [];
  for (const user of [AFTER, ADMIN, CUSTOMER]) {
    const card = await settingsCard(user);
    if (show(card.lines) !== show(['Your Tapestry Assistant', TODAY.settingsBody, '🤖 Edit Assistant Profile'])) wrong.push(`${user.classification}${user === AFTER ? ' after the ask' : ''}: ${show(card.lines)}`);
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

// ── P: the Create your account page ────────────────────────────────────────────────────────────────────────────────

/** The page for `user`, with a refreshUser and navigate that record, and a provision-key answer. */
async function createAccount(user, { provision = { success: true, created: true, pubkey: OWN }, profiles = { [SBA]: { name: 'Instance Helper' } } } = {}) {
  const seen = { navigated: [], refreshed: 0 };
  const env = jsxEnv({ stubs: stubs({ user, profiles, navigate: (to) => seen.navigated.push(to), auth: { refreshUser: async () => { seen.refreshed++; } }, config: { taPubkey: SBA, ownerPubkey: OWNER, ownerProfile: null } }) });
  const { SetupCreateAccount } = loadOrSay(env, CREATE_ACCOUNT);
  const routes = { '/api/assistant/provision-key': provision };
  const tree = await withFetch(routes, () => env.mount(env.h(SetupCreateAccount, {})));
  return { env, tree, seen, routes };
}
const npub = (hex) => nip19().npubEncode(hex);
const startsWith = (tree, prefix) => all(tree, (x) => x.type !== '#root' && text(x).startsWith(prefix)).map((x) => text(x)).sort((a, b) => a.length - b.length)[0] || null;

test('P1: before the ask the owner\'s "Create your account" page names the SBA as acting for them — its name and npub — offers "Get a Tapestry Assistant of my own", and shows step 1 done with the SBA sentence (AC-5; decision 6)', async () => {
  const { tree } = await createAccount(BEFORE);
  const wrong = [];
  const acts = startsWith(tree, W.sbaActsLine);
  if (!acts) wrong.push(`no "${W.sbaActsLine}" line`);
  else if (!acts.includes('Instance Helper')) wrong.push(`the line is followed by the SBA's name; got ${show(acts)}`);
  if (!has(tree, npub(SBA))) wrong.push(`the SBA's npub (from user.assistantPubkey) is shown; lines: ${show(lines(tree))}`);
  if (!has(tree, W.ownOfferLine)) wrong.push('the offer line is missing');
  if (!button(tree, new RegExp(`^${W.askButton}$`))) wrong.push(`no "${W.askButton}" button`);
  if (!has(tree, W.sbaDoneText)) wrong.push('step 1\'s done row says the SBA sentence');
  for (const old of [TODAY.doneText]) if (has(tree, old)) wrong.push(`the old line ${show(old)} is still drawn`);
  if (lines(tree).some((l) => l.startsWith(TODAY.assistantLabel))) wrong.push(`"${TODAY.assistantLabel}" names the SBA as the owner's own`);
  const bare = await createAccount(BEFORE, { profiles: { [SBA]: null } });
  if (!startsWith(bare.tree, W.sbaActsLine)) wrong.push('with no SBA profile the line still shows');
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

test('P2: pressing it posts /api/assistant/provision-key once, reads "Asking…" while it works, then refreshes the user and lands on the Edit Assistant Profile page (AC-5; decision 6)', async () => {
  let release;
  const held = new Promise((r) => { release = r; });
  const page = await createAccount(BEFORE, { provision: async () => { await held; return { success: true, created: true, pubkey: OWN }; } });
  const ask = button(page.tree, new RegExp(`^${W.askButton}$`));
  assert(ask, `no "${W.askButton}" button to press`);
  await withFetch(page.routes, async (calls) => {
    const pressing = ask.props.onClick({ preventDefault() {} });
    await page.env.settle();
    const working = buttons(page.env.tree).find((b) => text(b).trim() === W.asking);
    assert(working && working.props.disabled, `while it works the button reads "${W.asking}", disabled; got ${show(buttons(page.env.tree).map((b) => [text(b), b.props.disabled]))}`);
    release();
    await pressing;
    await page.env.settle();
    const posts = calls.filter((c) => c.url === '/api/assistant/provision-key' && c.method === 'POST');
    assert(posts.length === 1, `one POST to provision-key; got ${show(calls)}`);
  });
  assert(page.seen.refreshed === 1 && show(page.seen.navigated) === show([MY_ASSISTANT_PATH]), `refreshUser once, then to ${MY_ASSISTANT_PATH}; got ${show(page.seen)}`);
});

test('P3: a 409 that isn\'t owner-key-unreadable means another tab already asked — success: refresh and land on the editor (decision 6, lostRace)', async () => {
  const page = await createAccount(BEFORE, { provision: status(409, { success: false, error: 'Assistant key already exists for this user', pubkey: OWN }) });
  const ask = button(page.tree, new RegExp(`^${W.askButton}$`));
  assert(ask, `no "${W.askButton}" button to press`);
  await withFetch(page.routes, () => press(page.env, ask));
  assert(page.seen.refreshed === 1 && show(page.seen.navigated) === show([MY_ASSISTANT_PATH]), `a lost race is success; got ${show(page.seen)}`);
});

test('P4: a 409 owner-key-unreadable is a failure — "Your Tapestry Assistant couldn\'t be made: " and the server\'s reason, no landing, and the button again (AC-3; decision 6: lostRace is res.status === 409 && data?.code !== \'owner-key-unreadable\')', async () => {
  const page = await createAccount(BEFORE, { provision: status(409, { success: false, code: 'owner-key-unreadable', error: W.unreadable }) });
  const ask = button(page.tree, new RegExp(`^${W.askButton}$`));
  assert(ask, `no "${W.askButton}" button to press`);
  const tree = await withFetch(page.routes, () => press(page.env, ask));
  assert(page.seen.navigated.length === 0, `the unreadable refusal never lands on the editor; navigated to ${show(page.seen.navigated)}`);
  assert(has(tree, `${W.askFailedPrefix}${W.unreadable}`), `the failure reads ${show(W.askFailedPrefix + W.unreadable)}; lines: ${show(lines(tree))}`);
  assert(button(tree, new RegExp(`^${W.askButton}$`)), 'the button is offered again');
});

test('P5: any other failure reads "Your Tapestry Assistant couldn\'t be made: " and its reason — a refusal\'s error, or a request that never reached the server (AC-5)', async () => {
  const wrong = [];
  for (const [label, provision, reason] of [['a 500 with an error', status(500, { success: false, error: 'the store is read-only' }), 'the store is read-only'], ['a request that throws', new Error('offline'), 'offline']]) {
    const page = await createAccount(BEFORE, { provision });
    const ask = button(page.tree, new RegExp(`^${W.askButton}$`));
    if (!ask) { wrong.push(`${label}: no button to press`); continue; }
    const tree = await withFetch(page.routes, () => press(page.env, ask));
    if (!has(tree, `${W.askFailedPrefix}${reason}`)) wrong.push(`${label}: expected ${show(W.askFailedPrefix + reason)}; lines ${show(lines(tree))}`);
    if (page.seen.navigated.length) wrong.push(`${label}: no landing`);
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

test('P6: with an unreadable key slot the page shows § Words\' unreadable line instead of the button, still names the SBA, and step 1 stays done (AC-3, AC-5)', async () => {
  const { tree } = await createAccount(UNREADABLE);
  const wrong = [];
  if (button(tree, new RegExp(W.askButton))) wrong.push('the unreadable slot still gets the button');
  if (!has(tree, W.unreadable)) wrong.push('the unreadable line is missing');
  if (!startsWith(tree, W.sbaActsLine)) wrong.push('the SBA is still named as acting for the owner');
  if (!has(tree, W.sbaDoneText)) wrong.push('step 1 is still done, with the SBA sentence');
  assert(wrong.length === 0, `${wrong.join('; ')}; lines: ${show(lines(tree))}`);
});

test('P7: after the ask the owner sees the page everyone with an assistant sees — step 1\'s usual sentence, "Your Tapestry Assistant:" with their own, its npub, and no offer; a customer\'s page is unchanged (AC-5)', async () => {
  const wrong = [];
  for (const [label, user, key] of [['the owner after the ask', AFTER, OWN], ['a customer (guard)', CUSTOMER, OTHER_TA]]) {
    const { tree } = await createAccount(user, { profiles: { [key]: { name: 'Mine' } } });
    if (!has(tree, TODAY.doneText)) wrong.push(`${label}: step 1 says ${show(TODAY.doneText)}`);
    if (!has(tree, `${TODAY.assistantLabel} Mine`)) wrong.push(`${label}: "${TODAY.assistantLabel} Mine"`);
    if (!has(tree, npub(key))) wrong.push(`${label}: the npub of their own`);
    if (button(tree, new RegExp(W.askButton)) || has(tree, W.ownOfferLine) || startsWith(tree, W.sbaActsLine)) wrong.push(`${label}: no offer and no SBA line`);
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

// ── I: /setup ──────────────────────────────────────────────────────────────────────────────────────────────────────

test('I1: /setup\'s step 1 done sentence is the SBA sentence for the owner before the ask (and with an unreadable slot), and the usual one after the ask and for everyone else (AC-5; decision 6)', async () => {
  const wrong = [];
  const setupStatus = { steps: { account: { done: true }, follow: { done: false }, activate: { done: false } }, doneCount: 1, answered: true };
  for (const [label, user, want] of [['before the ask', BEFORE, W.sbaDoneText], ['unreadable', UNREADABLE, W.sbaDoneText], ['after the ask', AFTER, TODAY.doneText], ['a customer', CUSTOMER, TODAY.doneText]]) {
    const env = jsxEnv({ stubs: stubs({ user, setupStatus }) });
    const SetupIndex = loadOrSay(env, SETUP_INDEX).default;
    const tree = await env.mount(env.h(SetupIndex, {}));
    const step = all(tree, (x) => hasClass(x, 'bs-setup-step-text'))[0];
    const got = step ? text(step) : null;
    if (got !== want) wrong.push(`${label}: expected ${show(want)}; got ${show(got)}`);
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

// ── M: the SBA tab's four sections ─────────────────────────────────────────────────────────────────────────────────

/** The rule, stated by the test (ADR decision 3), and its inverse for finding a button by its My Assistant words. */
const ruleOf = (s) => s.replace(/\b([Yy])our Assistant(?!s)/g, (m, y) => `${y === 'Y' ? 'The' : 'the'} Second Brain Assistant`);
const undo = (s) => s.replace(/\bThe Second Brain Assistant/g, 'Your Assistant').replace(/\bthe Second Brain Assistant/g, 'your Assistant');
const OWNER_LINE = (n) => `Your Assistant's Treasure Map is also this instance's own Treasure Map. Its ${n} other entries are this instance's choices, not your Assistant's own duties, and this page never changes them.`;

/**
 * Render `panel` for `which` ('own': no provider, the My Assistant pages' default; 'sba': the SBA's target, as its
 * Settings tab gives it), run `steps`, and give one snapshot of the lines after mounting and after each step.
 */
async function runPanel(key, which, attention, steps = [], routes = {}, extraStubs = {}) {
  const { file, panel } = PANELS[key];
  const env = jsxEnv({ stubs: (h) => ({ ...stubs({ user: BEFORE, attention })(h), ...extraStubs }) });
  const mod = loadOrSay(env, file);
  assert(typeof mod[panel] === 'function', `${rel(file)} must export ${panel}`);
  const { AssistantTargetProvider } = loadOrSay(env, TARGET_CTX);
  const el = env.h(mod[panel], {});
  const snaps = [];
  await withFetch(routes, async () => {
    await env.mount(which === 'sba' ? env.h(AssistantTargetProvider, { value: SBA_TARGET }, el) : el);
    snaps.push(lines(env.tree));
    for (const step of steps) {
      await step(env);
      await env.settle();
      snaps.push(lines(env.tree));
    }
  });
  if (env.errors.length) throw new Error(`${panel} (${which}) threw while rendering: ${env.errors.map((e) => e.message).join('; ')}`);
  return snaps;
}
/** Steps, found by My Assistant's words, so the same script runs on both tabs. */
const pressButton = (re) => async (env) => {
  const b = buttons(env.tree).find((x) => re.test(undo(text(x).trim())));
  if (!b) throw new Error(`no button matching ${re}; buttons: ${show(buttons(env.tree).map((x) => text(x)))}`);
  await press(env, b);
};
const typeInto = (id, value) => async (env) => {
  const input = all(env.tree, (x) => x.type === 'input' && x.props.id === id)[0];
  if (!input) throw new Error(`no input #${id}`);
  input.props.onChange({ target: { value } });
};
const submit = (cls) => async (env) => {
  const form = all(env.tree, (x) => x.type === 'form' && hasClass(x, cls))[0];
  if (!form) throw new Error(`no form .${cls}`);
  await form.props.onSubmit({ preventDefault() {} });
};
const answered = (actions) => ({ phase: 'answered', answered: true, actions, refresh: () => {} });
const CHECKING = { phase: 'checking', answered: false, actions: {}, refresh: () => {} };
const FAILED = { phase: 'failed', answered: false, actions: {}, refresh: () => {} };
const relayRow = (relay, s = 'accepted') => ({ relay, status: s, reason: s === 'accepted' ? '' : 'blocked' });

const SCENARIOS = {
  outbox: [
    { attention: answered({ 'outbox-relays': { finished: true, done: true, outbox: ['wss://a.example'], suggestions: ['wss://a.example', 'wss://b.example'], inboxOnlyCount: 1 } }),
      routes: { '*/outbox-relays/publish': { success: true, result: { ok: true, outcome: 'published', message: "Your Assistant's relay list was saved on this instance's relay and accepted by 1 of 2 relays. 1 did not accept it; see below.", relays: { results: [relayRow('wss://a.example'), relayRow('wss://c.example', 'refused')] }, outbox: [] } } },
      steps: [typeInto('bs-outbox-field', 'nope'), submit('bs-outbox-add'), typeInto('bs-outbox-field', 'wss://c.example'), submit('bs-outbox-add'), pressButton(/^Have your Assistant publish$/)] },
    { attention: answered({ 'outbox-relays': { finished: true, done: false, outbox: [], suggestions: [], inboxOnlyCount: 3 } }) },
    { attention: answered({ 'outbox-relays': { finished: false, reason: 'outside-unreachable', suggestions: ['wss://b.example'] } }),
      routes: { '*/outbox-relays/publish': { success: false, error: "Your Assistant's relay list could not be signed." } },
      steps: [pressButton(/^Add all$/), pressButton(/^Have your Assistant publish$/)] },
    { attention: answered({ 'outbox-relays': { finished: true, outbox: ['wss://a.example'], suggestions: [] } }),
      routes: { '*/outbox-relays/publish': new Error('offline') },
      steps: [pressButton(/^Remove$/), pressButton(/^Have your Assistant publish$/)] },
    { attention: CHECKING },
    { attention: FAILED },
  ],
  duty: [
    { attention: answered({ 'duty-menu': { finished: true, done: false, offer: [{ tag: 'duty', key: '30382:rank', relay: 'wss://r.example' }, { tag: 'not-offered', key: '30391:x' }], published: null, current: false } }),
      routes: { '*/duty-menu/publish': { success: true, result: { ok: true, outcome: 'published', message: "Your Assistant's Duty Menu was saved on this instance's relay and accepted by 1 of 1 relays.", relays: { results: [relayRow('wss://r.example')] }, duties: 0 } } },
      steps: [pressButton(/^Have your Assistant publish its Duty Menu$/)] },
    { attention: answered({ 'duty-menu': { finished: true, done: true, offer: [], published: { rows: [] }, current: true } }) },
    { attention: answered({ 'duty-menu': { finished: true, done: false, offer: [{ tag: 'duty', key: '39999:x', relay: 'wss://r.example' }], published: { rows: [{ tag: 'duty', key: '39999:x', relay: 'wss://old.example' }] }, current: false } }),
      routes: { '*/duty-menu/publish': { success: false, error: "Your Assistant's Duty Menu could not be signed." } },
      steps: [pressButton(/^Have your Assistant publish its Duty Menu$/)] },
    { attention: answered({ 'duty-menu': { finished: false, reason: 'no-relay-answered', offer: [] } }),
      routes: { '*/duty-menu/publish': new Error('offline') },
      steps: [pressButton(/^Have your Assistant publish its Duty Menu$/)] },
    { attention: CHECKING },
    { attention: FAILED },
  ],
  map: [
    { attention: answered({ 'treasure-map': {
      finished: true, done: false, current: false, selfMapOn: true, instanceMap: true,
      duties: [{ key: 'rank', lines: [
        { key: '30382:rank', category: 'scores', status: 'active', relay: 'wss://r.example' },
        { key: '30382:followers', category: 'scores', status: 'offered', reason: 'live-unclaimed', falseClaim: true },
        { key: '30391:x', category: 'lists', status: 'offered', reason: 'upkeep-stopped', lastLandedAt: 1790000000 },
        { key: '39999:x', category: 'concepts', status: 'not-offered' },
        { key: '30383:x', status: 'elsewhere' },
      ] }],
      shouldSay: [{ key: '30382:rank', relay: 'wss://r.example' }],
      published: { selfEntries: [{ key: '30382:rank', relay: 'wss://r.example' }], otherEntries: 3, event: { kind: 10040, tags: [['30382:rank', 'k', 'wss://r.example']], content: 'Kept by your Assistant' } },
    } }),
      routes: { '*/self-map': { success: true, result: { ok: true, published: true, on: false, outcome: 'published', message: "Your Assistant's Treasure Map was saved on this instance's relay and accepted by 1 of 1 relays.", relays: { results: [relayRow('wss://r.example')] } } } },
      steps: [pressButton(/Show your Assistant's raw Treasure Map$/), pressButton(/^Remove your Assistant's duties from its Treasure Map$/)] },
    { attention: answered({ 'treasure-map': { finished: true, done: false, current: false, selfMapOn: false, instanceMap: true, duties: [], shouldSay: [], published: { selfEntries: [{ key: '30382:rank', relay: 'wss://r.example' }], otherEntries: 1 } } }),
      routes: { '*/self-map': { success: true, result: { ok: true, published: false, message: "Your Assistant's Treasure Map is already set to list its live duties." } } },
      steps: [pressButton(/^List your Assistant's live duties in its Treasure Map$/)] },
    { attention: answered({ 'treasure-map': { finished: true, done: true, current: true, selfMapOn: true, instanceMap: false, duties: [], shouldSay: [], published: { selfEntries: [], otherEntries: 0 } } }),
      routes: { '*/self-map': { success: false, code: 'not-read', error: "Your Assistant's Treasure Map could not be read." } },
      steps: [pressButton(/^Remove your Assistant's duties from its Treasure Map$/)] },
    { attention: answered({ 'treasure-map': { finished: false, reason: 'no-relay-answered' } }),
      routes: { '*/self-map': new Error('offline') },
      steps: [pressButton(/^List your Assistant's live duties in its Treasure Map$/)] },
    { attention: CHECKING },
    { attention: FAILED },
  ],
  checklist: [
    { attention: answered({ profile: { finished: true, done: false, hasProfile: true, instance: { domain: 'x.example', website: 'https://x.example' }, items: [
      { key: 'avatar', finished: true, done: false, reason: 'not-personalized' },
      { key: 'banner', counts: false },
      { key: 'nip05', finished: true, done: false, reason: 'none' },
      { key: 'website', finished: true, done: false, reason: 'other', value: 'https://y.example' },
      { key: 'name-and-about', finished: true, done: false, reason: 'no-about' },
      { key: 'client-tag', finished: true, done: true },
      { key: 'visible', finished: true, done: false, reason: 'only-here' },
    ] } }),
      routes: {
        '*/status': { success: true, hasProfile: true, profileSource: 'local', profile: { name: 'A', about: '' }, defaults: { name: 'A', about: 'Helps.' } },
        '*/publish-profile': { success: true, outcome: 'published', message: "Your Assistant's profile was saved on this instance's relay and accepted by 1 of 1 relays.", relays: { results: [relayRow('wss://r.example')] } },
      },
      steps: [pressButton(/^Republish to register my NIP-05$/), pressButton(/^Make my personalized avatar$/), pressButton(/^Publish this avatar$/)] },
    { attention: answered({ profile: { finished: true, done: false, hasProfile: false, instance: { domain: 'x.example', website: 'https://x.example' }, items: [{ key: 'avatar', finished: true, done: false, reason: 'no-profile' }, { key: 'nip05', finished: true, done: false, reason: 'no-public-address' }, { key: 'visible', finished: false, reason: 'unreachable' }] } }),
      routes: { '*/status': { success: false } },
      steps: [pressButton(/^Publish the default profile$/)] },
    { attention: answered({ profile: { finished: true, done: true, hasProfile: true, instance: { domain: 'x.example', website: 'https://x.example' }, items: ['avatar', 'nip05', 'website', 'name-and-about', 'client-tag', 'visible'].map((k) => ({ key: k, finished: true, done: true, address: 'a@x.example', relaysHolding: 2, relaysTotal: 3 })) } }) },
    { attention: CHECKING },
    { attention: FAILED },
  ],
};
/** The checklist's avatar flow runs stamping and storing in the browser; here they answer as the browser would. */
const CHECKLIST_STUBS = {
  'utils/stampedAvatar': {
    __esModule: true,
    stampMyPicture: async () => ({ ok: true, composite: { dataUrl: 'data:image/png;base64,AA', blob: {} } }),
    storeStampedAvatar: async () => ({ ok: false, reason: 'no-public-address' }),
  },
};

/** Every scenario of one section, on both tabs: [{ own: snapshots, sba: snapshots }]. */
async function bothTabs(key) {
  const out = [];
  for (const sc of SCENARIOS[key]) {
    const extra = key === 'checklist' ? CHECKLIST_STUBS : {};
    const own = await runPanel(key, 'own', sc.attention, sc.steps || [], sc.routes || {}, extra);
    const sba = await runPanel(key, 'sba', sc.attention, sc.steps || [], sc.routes || {}, extra);
    out.push({ own, sba });
  }
  return out;
}
const SEEN = {};
async function tabs(key) { if (!SEEN[key]) SEEN[key] = await bothTabs(key); return SEEN[key]; }

/**
 * On the SBA tab, the line expected where My Assistant draws `line`: the rule; the instance line whole; and the raw
 * Treasure Map exactly as it came, which is the event, not a line (assistant-self-map ADR 0003).
 */
const isRawEvent = (line) => line.startsWith('{') && line.includes('"kind"');
function sbaLineFor(line) {
  if (isRawEvent(line)) return line;
  const m = line.match(/^Your Assistant's Treasure Map is also this instance's own Treasure Map\. Its (\d+) other entries/);
  if (m && line === OWNER_LINE(Number(m[1]))) return W.instanceLine(Number(m[1]));
  return ruleOf(line);
}

for (const [id, key, label, floor] of [['M1', 'outbox', 'Outbox Relays', 8], ['M2', 'duty', 'Duty Menu', 13], ['M3', 'map', 'self-Map (Treasure Map)', 25], ['M4', 'checklist', 'profile checklist', 18]]) {
  test(`${id}: on the SBA tab, every line the ${label} section draws — headings, explainers, status and result lines, buttons, labels, and the server's summaries and refusals after a press — says "the Second Brain Assistant" where My Assistant's twin says "your Assistant", and is otherwise the same; on My Assistant they are unchanged (AC-6; decision 3)`, async () => {
    const runs = await tabs(key);
    const wrong = [];
    const ownSaid = new Set();
    runs.forEach(({ own, sba }, i) => {
      own.forEach((snap, s) => {
        const at = `scenario ${i + 1}${s ? `, after step ${s}` : ''}`;
        const leaked = snap.filter((l) => /Second Brain Assistant/.test(l));
        if (leaked.length) wrong.push(`My Assistant (${at}) says the SBA's words: ${show(leaked)}`);
        snap.filter((l) => /\b[Yy]our Assistant(?!s)/.test(l)).forEach((l) => ownSaid.add(l));
        const want = snap.map(sbaLineFor);
        const got = sba[s] || [];
        const left = got.filter((l) => /\b[Yy]our Assistant(?!s)/.test(l) && !isRawEvent(l));
        if (left.length) wrong.push(`SBA tab (${at}) still says "your Assistant": ${show(left)}`);
        if (show(got) !== show(want)) {
          const diff = want.map((w, j) => (w === got[j] ? null : `expected ${show(w)}, got ${show(got[j])}`)).filter(Boolean);
          if (!left.length || diff.length > left.length) wrong.push(`SBA tab (${at}) differs from its twin by more than the rule: ${diff.slice(0, 4).join('; ')}${got.length !== want.length ? ` (${got.length} lines vs ${want.length})` : ''}`);
        }
      });
    });
    assert(ownSaid.size >= floor, `the scenarios should reach at least ${floor} distinct My Assistant lines that say "your Assistant"; they reached ${ownSaid.size} — a scenario no longer draws what it should`);
    assert(wrong.length === 0, `${wrong.length} problem(s):${NL}  ${wrong.slice(0, 14).join(`${NL}  `)}`);
    if (key === 'map') {
      const first = runs[0].sba[0];
      assert(first.includes(W.explainer), `the SBA tab's explainer is § Words' ${show(W.explainer)}`);
      assert(first.includes(W.instanceLine(3)), `the SBA tab's instance line is § Words' ${show(W.instanceLine(3))}`);
    }
  });
}

// ── M5: the source sentinel the ADR asks for ───────────────────────────────────────────────────────────────────────

let tsLib = null;
const ts = () => { if (!tsLib) tsLib = require('typescript'); return tsLib; };
function program(file) {
  const t = ts();
  const options = { allowJs: true, checkJs: false, jsx: t.JsxEmit.Preserve, noResolve: true, noLib: true, types: [], target: t.ScriptTarget.ES2020 };
  const prog = t.createProgram([file], options, t.createCompilerHost(options));
  return { sf: prog.getSourceFile(file), checker: prog.getTypeChecker() };
}
function walk(node, visit) { visit(node); ts().forEachChild(node, (c) => walk(c, visit)); }
function all2(node, pred) { const out = []; walk(node, (x) => { if (pred(x)) out.push(x); }); return out; }
const strip = (e) => { const t = ts(); while (e && (t.isParenthesizedExpression(e) || t.isAsExpression?.(e) || t.isNonNullExpression?.(e))) e = e.expression; return e; };
const COPY_MODULE = /(^|\/)(outboxRelaysCopy|profileChecklistCopy|dutyMenuCopy|assistantTreasureMapCopy)(\.js)?$/;
// The raw view shows the event exactly as it came (assistant-self-map ADR 0003), so it is not a line to rewrite.
const NOT_A_LINE = new Set(['rawTreasureMapText']);
const SERVER_FIELDS = new Set(['message', 'error', 'info']);
const TEXT_ATTRS = new Set(['aria-label', 'title', 'placeholder', 'alt']);

/**
 * The lines one section draws without passing them through `say`. A line is anything that comes from the four copy
 * modules, the action entry (ACTION.editLink.text), or the server (a .message, .error or .info): directly, or through
 * a local, a state, a local function, a parameter or a small part's prop that holds one. `say(…)` makes a line said.
 */
function unsaid(file, panelName) {
  const t = ts();
  const { sf, checker } = program(file);
  const sym = (id) => { try { return checker.getSymbolAtLocation(id) || null; } catch { return null; } };
  const sources = new Set();
  let action = null;
  for (const st of sf.statements) {
    if (t.isImportDeclaration(st) && COPY_MODULE.test(st.moduleSpecifier.text) && st.importClause) {
      const c = st.importClause;
      const names = [];
      if (c.name) names.push(c.name);
      if (c.namedBindings && t.isNamespaceImport(c.namedBindings)) names.push(c.namedBindings.name);
      if (c.namedBindings && t.isNamedImports(c.namedBindings)) for (const el of c.namedBindings.elements) names.push(el.name);
      for (const nm of names) if (!NOT_A_LINE.has(nm.text)) { const s = sym(nm); if (s) sources.add(s); }
    }
    if (t.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (t.isIdentifier(d.name) && d.name.text === 'ACTION') action = sym(d.name);
  }
  if (action) sources.add(action);
  // The section's scope: its panel and the small parts it renders, transitively.
  const fnOf = (name) => {
    for (const st of sf.statements) {
      const s = t.isExportDeclaration(st) ? null : st;
      if (s && t.isFunctionDeclaration(s) && s.name && s.name.text === name) return s;
      if (s && t.isVariableStatement(s)) for (const d of s.declarationList.declarations) if (t.isIdentifier(d.name) && d.name.text === name && d.initializer && (t.isArrowFunction(d.initializer) || t.isFunctionExpression(d.initializer))) return d.initializer;
    }
    return null;
  };
  const panel = fnOf(panelName);
  if (!panel) return { missing: `${rel(file)} has no ${panelName}` };
  const scope = [panel];
  const parts = new Map();
  for (let k = 0; k < scope.length; k++) {
    for (const tag of all2(scope[k], (x) => (t.isJsxOpeningElement(x) || t.isJsxSelfClosingElement(x)) && /^[A-Z]/.test(x.tagName.getText()))) {
      const name = tag.tagName.getText();
      const f = fnOf(name);
      if (f && !parts.has(name)) { parts.set(name, f); scope.push(f); }
    }
  }
  const dirtySyms = new Set();
  /** The file's own top-level constant object (TONE_ICON): its .error or .info is a mark, not the server's line. */
  const ownConstant = (e) => {
    e = strip(e);
    if (!t.isIdentifier(e)) return false;
    const s = sym(e);
    const d = s && s.declarations && s.declarations[0];
    return !!d && t.isVariableDeclaration(d) && d.parent && d.parent.parent && t.isVariableStatement(d.parent.parent) && d.parent.parent.parent === sf
      && !!d.initializer && t.isObjectLiteralExpression(strip(d.initializer));
  };
  const isSay = (call) => { const c = strip(call.expression); return (t.isIdentifier(c) && c.text === 'say') || (t.isPropertyAccessExpression(c) && c.name.text === 'say'); };
  function dirty(e) {
    e = strip(e);
    if (!e) return false;
    if (t.isCallExpression(e)) {
      if (isSay(e)) return false;
      const callee = strip(e.expression);
      if (t.isPropertyAccessExpression(callee) && ['map', 'flatMap'].includes(callee.name.text)) {
        const cb = e.arguments[0];
        return !!cb && (t.isArrowFunction(cb) || t.isFunctionExpression(cb)) && returnsDirty(cb);
      }
      if (t.isIdentifier(callee) && /^describe(Server|Tagging|Profile)Publish$/.test(callee.text)) return true;
      return dirty(callee);
    }
    if (t.isIdentifier(e)) { const s = sym(e); return !!s && (sources.has(s) || dirtySyms.has(s)); }
    if (t.isPropertyAccessExpression(e)) return (SERVER_FIELDS.has(e.name.text) && !ownConstant(e.expression)) || dirty(e.expression);
    if (t.isElementAccessExpression(e)) return dirty(e.expression);
    if (t.isConditionalExpression(e)) return dirty(e.whenTrue) || dirty(e.whenFalse);
    if (t.isBinaryExpression(e)) {
      const op = e.operatorToken.kind;
      if (op === t.SyntaxKind.AmpersandAmpersandToken) return dirty(e.right);
      if ([t.SyntaxKind.BarBarToken, t.SyntaxKind.QuestionQuestionToken, t.SyntaxKind.PlusToken].includes(op)) return dirty(e.left) || dirty(e.right);
      return false;
    }
    if (t.isTemplateExpression(e)) return e.templateSpans.some((sp) => dirty(sp.expression));
    if (t.isObjectLiteralExpression(e)) return e.properties.some((p) => (t.isPropertyAssignment(p) && dirty(p.initializer)) || (t.isShorthandPropertyAssignment(p) && (() => { const s = checker.getShorthandAssignmentValueSymbol(p); return !!s && (sources.has(s) || dirtySyms.has(s)); })()) || (t.isSpreadAssignment(p) && dirty(p.expression)));
    if (t.isArrayLiteralExpression(e)) return e.elements.some(dirty);
    if (t.isArrowFunction(e) || t.isFunctionExpression(e)) return returnsDirty(e);
    if (t.isAwaitExpression(e)) return dirty(e.expression);
    return false;
  }
  function returnsDirty(f) {
    if (!t.isBlock(f.body)) return dirty(f.body);
    return all2(f.body, (x) => t.isReturnStatement(x) && x.expression && enclosingFn(x) === f).some((r) => dirty(r.expression));
  }
  function enclosingFn(node) {
    for (let p = node.parent; p; p = p.parent) if (t.isFunctionDeclaration(p) || t.isArrowFunction(p) || t.isFunctionExpression(p) || t.isMethodDeclaration(p)) return p;
    return null;
  }
  const mark = (nameNode) => {
    if (!nameNode) return false;
    if (t.isIdentifier(nameNode)) { const s = sym(nameNode); if (s && !dirtySyms.has(s)) { dirtySyms.add(s); return true; } return false; }
    let changed = false;
    for (const el of nameNode.elements || []) if (el && el.name) changed = mark(el.name) || changed;
    return changed;
  };
  // Local functions: their symbol, their parameters, and every call to them.
  const localFns = [];
  walk(sf, (x) => {
    if (t.isFunctionDeclaration(x) && x.name) localFns.push({ name: x.name, f: x });
    if (t.isVariableDeclaration(x) && t.isIdentifier(x.name) && x.initializer && (t.isArrowFunction(x.initializer) || t.isFunctionExpression(x.initializer))) localFns.push({ name: x.name, f: x.initializer });
  });
  for (let round = 0; round < 12; round++) {
    let changed = false;
    walk(sf, (x) => {
      if (t.isVariableDeclaration(x) && x.initializer && !(t.isArrowFunction(x.initializer) || t.isFunctionExpression(x.initializer))) {
        const init = strip(x.initializer);
        if (t.isCallExpression(init) && /^(useState|React\.useState)$/.test(init.expression.getText()) && t.isArrayBindingPattern(x.name)) {
          const [value, setter] = x.name.elements;
          const setterSym = setter && setter.name && sym(setter.name);
          const fed = (init.arguments[0] && dirty(init.arguments[0])) || (setterSym && all2(sf, (c) => t.isCallExpression(c) && t.isIdentifier(c.expression) && sym(c.expression) === setterSym).some((c) => c.arguments[0] && dirty(c.arguments[0])));
          if (fed && value && value.name) changed = mark(value.name) || changed;
        } else if (dirty(x.initializer)) changed = mark(x.name) || changed;
      }
      if (t.isBinaryExpression(x) && x.operatorToken.kind === t.SyntaxKind.EqualsToken && t.isIdentifier(x.left) && dirty(x.right)) changed = mark(x.left) || changed;
    });
    for (const { name, f } of localFns) {
      if (returnsDirty(f)) changed = mark(name) || changed;
      const s = sym(name);
      const callsTo = all2(sf, (c) => t.isCallExpression(c) && t.isIdentifier(c.expression) && sym(c.expression) === s);
      f.parameters.forEach((p, i) => { if (callsTo.some((c) => c.arguments[i] && dirty(c.arguments[i]))) changed = mark(p.name) || changed; });
    }
    for (const [name, f] of parts) {
      const props = f.parameters[0] && f.parameters[0].name;
      if (!props || !t.isObjectBindingPattern(props)) continue;
      const tags = all2(sf, (x) => (t.isJsxOpeningElement(x) || t.isJsxSelfClosingElement(x)) && x.tagName.getText() === name);
      for (const el of props.elements) {
        const key = (el.propertyName || el.name).getText();
        const fed = tags.some((tag) => tag.attributes.properties.some((a) => t.isJsxAttribute(a) && a.name.getText() === key && a.initializer && t.isJsxExpression(a.initializer) && a.initializer.expression && dirty(a.initializer.expression)));
        if (fed) changed = mark(el.name) || changed;
      }
    }
    if (!changed) break;
  }
  const out = [];
  const where = (node) => `${rel(file)}:${sf.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
  for (const f of scope) {
    walk(f, (x) => {
      if (t.isJsxExpression(x) && x.expression && (t.isJsxElement(x.parent) || t.isJsxFragment(x.parent)) && dirty(x.expression)) out.push(`${where(x)} {${x.expression.getText().replace(/\s+/g, ' ').slice(0, 90)}}`);
      if (t.isJsxAttribute(x) && TEXT_ATTRS.has(x.name.getText()) && x.initializer && t.isJsxExpression(x.initializer) && x.initializer.expression && dirty(x.initializer.expression)) out.push(`${where(x)} ${x.name.getText()}={${x.initializer.expression.getText().slice(0, 90)}}`);
      if (t.isJsxText(x) && /\b[Yy]our Assistant(?!s)/.test(x.text)) out.push(`${where(x)} typed text ${show(x.text.trim())}`);
    });
  }
  // `say` itself: wordsFor of the target's which, in the panel.
  const says = all2(panel, (x) => t.isVariableDeclaration(x) && t.isIdentifier(x.name) && x.name.text === 'say' && x.initializer && /\bwordsFor\s*\(/.test(x.initializer.getText()) && /\bwhich\b/.test(x.initializer.getText()));
  const imports = sf.statements.some((st) => t.isImportDeclaration(st) && /(^|\/)utils\/whichAssistant(\.js)?$/.test(st.moduleSpecifier.text) && /\bwordsFor\b/.test(st.getText()));
  return { out, hasSay: says.length > 0 && imports, sf, panel, parts: [...parts.keys()] };
}

test('M5: sentinel — in each of the four sections, `say` is wordsFor(target.which), and every line the panel and its small parts draw passes through it: their copy, the checklist\'s editor link, the server\'s summaries and refusals; the self-Map\'s instance line is chosen whole for the SBA (decision 3: "A source sentinel has to guard that")', () => {
  const t = ts();
  const wrong = [];
  for (const { file, panel } of Object.values(PANELS)) {
    const r = unsaid(file, panel);
    if (r.missing) { wrong.push(r.missing); continue; }
    if (!r.hasSay) wrong.push(`${panel}: no \`const say = wordsFor(target.which)\` with wordsFor imported from '../../utils/whichAssistant'`);
    if (r.out.length) wrong.push(`${panel} draws ${r.out.length} line(s) without say: ${r.out.slice(0, 8).join('; ')}${r.out.length > 8 ? '; …' : ''}`);
    if (panel === 'TreasureMapPanel') {
      const calls = all2(r.panel, (x) => t.isCallExpression(x) && x.expression.getText() === 'sbaInstanceLine');
      const chosen = calls.some((c) => {
        for (let p = c.parent; p && p !== r.panel; p = p.parent) {
          if (t.isConditionalExpression(p) && /\bwhich\s*===\s*['"]sba['"]/.test(p.condition.getText())) return true;
          if (t.isIfStatement(p) && /\bwhich\s*===\s*['"]sba['"]/.test(p.expression.getText())) return true;
        }
        return false;
      });
      if (!chosen) wrong.push('TreasureMapPanel: the instance line is sbaInstanceLine(n) when target.which === \'sba\' (decision 3), not the rule applied to the owner\'s line');
    }
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nowner-assistant #5 — what each screen shows: which assistant it means\n');
  const log = console.log;
  const warn = console.warn;
  const error = console.error;
  for (const t of tests) {
    console.warn = () => {};
    console.error = () => {};
    try {
      await t.fn();
      console.log = log;
      pass++;
      console.log(`  ✓ ${t.name}`);
    } catch (err) {
      console.log = log;
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  ✗ ${t.name}\n      ${err.message}`);
    } finally {
      console.warn = warn;
      console.error = error;
    }
  }
  console.log(`\n  ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
