'use strict';
/**
 * owner-assistant #7 (Loom G5.9.f): after a publish on the SBA's Settings tab, before the owner asks for a Tapestry
 * Assistant of their own, the app-wide attention answer (the Assistant Alert, the My Assistant hub) is asked again too;
 * and the profile editor's publish asks its page's answer again, as the panels' publishes do.
 *
 * Story: engineering-team/stories/owner-assistant/7-close-the-sba-pages-review-notes.md
 * Plan:  engineering-team/stories/owner-assistant/7-close-the-sba-pages-review-notes.test-plan.md
 *
 * Stack-free. The real AssistantAttentionProvider, AssistantTargetContext and AssistantProfileEditor are rendered in Node
 * through test/helpers/jsxRender.js, over a stand-in useAuth and a stand-in fetch that counts each request by path.
 * A probe component stands in for what reads the answer: the Assistant Alert at the app's level, a panel inside the SBA
 * tab. It calls useAssistantAttention(), as they do, and keeps what it got, so a test can call refresh() as a panel does
 * after it writes (DutyMenu.jsx, OutboxRelays.jsx, ProfileChecklist.jsx, AssistantTreasureMap.jsx: attention.refresh()).
 *
 *   A1  before the ask, a refresh inside the SBA tab asks the tab's answer again and the app-wide one again (AC-4)
 *   A2  after the ask, a refresh inside the SBA tab asks only the tab's answer again (AC-5)
 *   A3  with no second provider, a refresh asks the app-wide answer again once, for the owner and for a customer (AC-6)
 *   E1  the editor on Edit Assistant Profile: a publish asks the app-wide answer again (AC-7)
 *   E2  the editor on the SBA tab before the ask: a publish asks the tab's answer and the app-wide one again (AC-7, AC-4)
 *   E3  the editor on the SBA tab after the ask: a publish asks only the tab's answer again (AC-7, AC-5)
 *   E4  a publish the server refuses asks nothing again (AC-7)
 *
 * EXPECTED NOW (pre-implementation): A1, E1, E2 and E3 FAIL. A2, A3 and E4 are guards that pin what must not change and
 * PASS now (E3 fails now on its tab half: the editor asks nothing again today).
 */

const path = require('path');
const { jsxEnv, text, buttons, press } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const UI = (p) => path.join(ROOT, 'ui/src', p);
const PROVIDER = UI('context/AssistantAttentionContext.jsx');
const TARGET_CTX = UI('context/AssistantTargetContext.jsx');
const EDITOR = UI('components/AssistantProfileEditor.jsx');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const rel = (p) => path.relative(ROOT, p);

const OWNER = '1a'.repeat(32);
const SBA = '5b'.repeat(32);
const OWN = '0c'.repeat(32);
const CUSTOMER = '6f'.repeat(32);
const CUSTOMER_TA = '7e'.repeat(32);

const APP = '/api/assistant/attention';
const TAB = '/api/sba/attention';

// Sessions, shaped as AuthContext builds them (ADR owner-assistant/0003: before the ask the owner's own is the SBA).
const owner = (ownAssistantPubkey) => ({ pubkey: OWNER, classification: 'owner', assistantPubkey: SBA, ownAssistantPubkey, profile: null });
const BEFORE = owner(SBA);
const AFTER = owner(OWN);
const A_CUSTOMER = { pubkey: CUSTOMER, classification: 'customer', assistantPubkey: CUSTOMER_TA, ownAssistantPubkey: CUSTOMER_TA, profile: null };

const SBA_TARGET = {
  which: 'sba',
  api: { status: '/api/sba/status', publishProfile: '/api/sba/publish-profile', outboxRelays: '/api/sba/outbox-relays/publish', dutyMenu: '/api/sba/duty-menu/publish', selfMap: '/api/sba/self-map' },
  assistantPubkey: SBA,
  hasAssistant: true,
  paths: { dutyMenu: '#sba-duty-menu', editProfile: '#sba-profile-editor' },
};

/** An attention answer for `assistantPubkey`: signed in, with an assistant, nothing to do. */
const answer = (assistantPubkey) => ({ success: true, signedIn: true, hasAssistant: true, assistantPubkey, actions: {} });
const statusAnswer = (assistantPubkey, ownAssistantAsked) => ({
  success: true, isOwner: true, hasRelayKey: true, ownAssistantAsked, assistantPubkey, hasProfile: false, defaults: { name: 'An Assistant' },
});
const published = { success: true, outcome: 'published', message: 'Published.', relays: { results: [] } };

/**
 * A stand-in fetch: `routes` maps a path (the URL before any ?) to a body or a function (url, init) => body. Every call
 * is recorded as { path, method }.
 */
async function withFetch(routes, fn) {
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'fetch');
  const saved = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const p = String(url).split('?')[0];
    calls.push({ path: p, method: String(init.method || 'GET').toUpperCase() });
    let body = Object.prototype.hasOwnProperty.call(routes, p) ? routes[p] : { success: false };
    if (typeof body === 'function') body = await body(url, init);
    return { ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) };
  };
  try { return await fn(calls); } finally { if (had) globalThis.fetch = saved; else delete globalThis.fetch; }
}
const count = (calls, p) => calls.filter((c) => c.path === p).length;

/** An environment over a stand-in useAuth for `user`; nostrPublish's listener is kept so nothing announces. */
function envFor(user) {
  return jsxEnv({
    stubs: (h) => ({
      'react-router-dom': { __esModule: true, Link: ({ to, children, className }) => h('a', { href: to, className }, children) },
      'context/AuthContext': { __esModule: true, useAuth: () => ({ user, loading: false, login: async () => {}, logout: async () => {}, refreshUser: async () => {} }) },
      'utils/nostrPublish': { __esModule: true, onEventPublished: () => () => {}, publishToLocalStrfry: async () => ({}) },
    }),
  });
}
function loadOrSay(env, file) {
  try { return env.load(file); } catch (err) { throw new Error(`${rel(file)} did not load in the render harness: ${String(err.message).split('\n')[0]}`); }
}

/**
 * The tree the SBA tab sits in: the app's provider, an Alert probe beside the page, and — unless `tab` is false — the
 * SBA tab's own provider at /api/sba/attention with the SBA's pubkey, a panel probe and `inside` in it.
 */
function tree(env, mod, seen, { tab = true, inside = null } = {}) {
  const { h } = env;
  const { AssistantAttentionProvider, useAssistantAttention } = mod;
  const Alert = () => { seen.app = useAssistantAttention(); return null; };
  const Panel = () => { seen.tab = useAssistantAttention(); return null; };
  const page = tab
    ? h(AssistantAttentionProvider, { endpoint: TAB, assistantPubkey: SBA }, h(Panel, {}), inside)
    : inside;
  return h(AssistantAttentionProvider, {}, h(Alert, {}), page);
}

function providerModule(env) {
  const mod = loadOrSay(env, PROVIDER);
  assert(typeof mod.AssistantAttentionProvider === 'function' && typeof mod.useAssistantAttention === 'function',
    `${rel(PROVIDER)} must export AssistantAttentionProvider and useAssistantAttention`);
  return mod;
}

/** Mount the providers for `user`, wait until both answers are in, call `act(seen)`, settle; the counts before and after. */
async function refreshRun(user, { tab = true, act }) {
  const env = envFor(user);
  const mod = providerModule(env);
  const seen = {};
  return withFetch({ [APP]: answer(user.ownAssistantPubkey), [TAB]: answer(SBA) }, async (calls) => {
    await env.mount(tree(env, mod, seen, { tab }));
    const before = { app: count(calls, APP), tab: count(calls, TAB) };
    assert(before.app === 1 && before.tab === (tab ? 1 : 0),
      `fixture: on mount the app-wide answer is asked once${tab ? ' and the tab\'s once' : ''}; got ${show(before)}`);
    assert(seen.app && seen.app.phase === 'answered' && (!tab || (seen.tab && seen.tab.phase === 'answered')),
      `fixture: the answers are in before the refresh; app ${show(seen.app && seen.app.phase)}, tab ${show(seen.tab && seen.tab.phase)}`);
    await act(seen);
    await env.settle();
    if (env.errors.length) throw new Error(`the providers threw: ${env.errors.map((e) => e.message).join('; ')}`);
    return { before, after: { app: count(calls, APP), tab: count(calls, TAB) }, seen };
  });
}

// ── A: the providers ───────────────────────────────────────────────────────────────────────────────────────────────

test('A1: before the ask (the owner\'s own assistant is the SBA), a refresh inside the SBA tab — what each panel calls after it writes — asks the tab\'s answer again and the app-wide answer again, once each, so the Assistant Alert and the hub catch up without a reload (AC-4)', async () => {
  const { before, after } = await refreshRun(BEFORE, { act: (seen) => seen.tab.refresh() });
  assert(after.tab === before.tab + 1, `the tab's answer (${TAB}) is asked again once; asked ${after.tab - before.tab} more time(s)`);
  assert(after.app === before.app + 1, `the app-wide answer (${APP}) is asked again once, since it is about the same key; asked ${after.app - before.app} more time(s)`);
});

test('A2: after the ask (the owner\'s own Tapestry Assistant is another key), a refresh inside the SBA tab asks only the tab\'s answer again — the app-wide answer is about the other key (AC-5)', async () => {
  const { before, after } = await refreshRun(AFTER, { act: (seen) => seen.tab.refresh() });
  assert(after.tab === before.tab + 1, `the tab's answer is asked again once; asked ${after.tab - before.tab} more time(s)`);
  assert(after.app === before.app, `the app-wide answer is not asked again; asked ${after.app - before.app} more time(s)`);
});

test('A3: guard — on every other page (one provider, no tab), a refresh asks the app-wide answer again exactly once, as today, for the owner before and after the ask and for a customer (AC-6)', async () => {
  const wrong = [];
  for (const [label, user] of [['the owner before the ask', BEFORE], ['the owner after the ask', AFTER], ['a customer', A_CUSTOMER]]) {
    const { before, after } = await refreshRun(user, { tab: false, act: (seen) => seen.app.refresh() });
    if (after.app !== before.app + 1) wrong.push(`${label}: the app-wide answer was asked ${after.app - before.app} more time(s), want 1`);
    if (after.tab !== 0) wrong.push(`${label}: ${TAB} was asked ${after.tab} time(s) with no tab mounted`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

// ── E: the profile editor's publish ────────────────────────────────────────────────────────────────────────────────

/**
 * The editor for `user`, on Edit Assistant Profile (`which` 'own': the default target, the app's provider only) or on
 * the SBA tab ('sba': the SBA's target inside the tab's provider). Mount it, wait for its status, press Publish with
 * the publish route answering `publishAnswer`; the attention counts before and after.
 */
async function editorPublish({ which, user, publishAnswer = published }) {
  const env = envFor(user);
  const mod = providerModule(env);
  const Editor = loadOrSay(env, EDITOR).default;
  const { AssistantTargetProvider } = loadOrSay(env, TARGET_CTX);
  const seen = {};
  const editor = env.h(Editor, { customerPubkey: user.pubkey });
  const inside = which === 'sba' ? env.h(AssistantTargetProvider, { value: SBA_TARGET }, editor) : editor;
  const own = user.ownAssistantPubkey;
  const routes = {
    [APP]: answer(own),
    [TAB]: answer(SBA),
    '/api/assistant/status': statusAnswer(own, own !== SBA),
    '/api/sba/status': statusAnswer(SBA, own !== SBA),
    '/api/assistant/publish-profile': publishAnswer,
    '/api/sba/publish-profile': publishAnswer,
  };
  return withFetch(routes, async (calls) => {
    await env.mount(tree(env, mod, seen, { tab: which === 'sba', inside }));
    const publishButton = buttons(env.tree).find((b) => /^(Re-)?[Pp]ublish profile$/.test(text(b).trim()));
    assert(publishButton, `fixture: the editor shows its Publish button; buttons ${show(buttons(env.tree).map((b) => text(b).trim()))}`);
    const before = { app: count(calls, APP), tab: count(calls, TAB) };
    await press(env, publishButton);
    await env.settle();
    if (env.errors.length) throw new Error(`the editor threw: ${env.errors.map((e) => e.message).join('; ')}`);
    const where = which === 'sba' ? '/api/sba/publish-profile' : '/api/assistant/publish-profile';
    assert(calls.some((c) => c.path === where && c.method === 'POST'), `fixture: the press posted to ${where}; calls ${show(calls.map((c) => `${c.method} ${c.path}`))}`);
    return { before, after: { app: count(calls, APP), tab: count(calls, TAB) } };
  });
}

test('E1: on Edit Assistant Profile, a profile publish asks the app-wide answer again, so the Alert and the hub catch up without a reload — for the owner and for a customer (AC-7)', async () => {
  const wrong = [];
  for (const [label, user] of [['the owner before the ask', BEFORE], ['the owner after the ask', AFTER], ['a customer', A_CUSTOMER]]) {
    const { before, after } = await editorPublish({ which: 'own', user });
    if (after.app !== before.app + 1) wrong.push(`${label}: the app-wide answer was asked ${after.app - before.app} more time(s) after the publish, want 1`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

test('E2: on the SBA tab before the ask, a profile publish asks the tab\'s answer again (the checklist above the editor) and the app-wide answer again (the Alert), once each (AC-7, AC-4)', async () => {
  const { before, after } = await editorPublish({ which: 'sba', user: BEFORE });
  assert(after.tab === before.tab + 1, `the tab's answer was asked ${after.tab - before.tab} more time(s) after the publish, want 1`);
  assert(after.app === before.app + 1, `the app-wide answer was asked ${after.app - before.app} more time(s) after the publish, want 1`);
});

test('E3: on the SBA tab after the ask, a profile publish asks only the tab\'s answer again — not the app-wide one, which is about the owner\'s own (AC-7, AC-5)', async () => {
  const { before, after } = await editorPublish({ which: 'sba', user: AFTER });
  assert(after.tab === before.tab + 1, `the tab's answer was asked ${after.tab - before.tab} more time(s) after the publish, want 1`);
  assert(after.app === before.app, `the app-wide answer was asked ${after.app - before.app} more time(s), want 0`);
});

test('E4: guard — a publish the server refuses asks no answer again, on either page (AC-7: only a publish that went through changes what the checks read)', async () => {
  const wrong = [];
  for (const which of ['own', 'sba']) {
    const { before, after } = await editorPublish({ which, user: BEFORE, publishAnswer: { success: false, error: 'Refused.' } });
    if (after.app !== before.app || after.tab !== before.tab) wrong.push(`${which}: asked again after a refused publish: app +${after.app - before.app}, tab +${after.tab - before.tab}`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nowner-assistant #7 — the Alert catches up after an SBA-tab publish, and after a profile publish\n');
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
  run().then((r) => process.exit(r.fail === 0 ? 0 : 1));
}
