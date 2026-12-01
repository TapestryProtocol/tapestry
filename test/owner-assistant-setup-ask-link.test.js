'use strict';
/**
 * owner-assistant #8 (Loom G5.9.h): an owner who hasn't asked for a Tapestry Assistant of their own reaches Account
 * Setup's offer from /setup. Step 1's done row becomes a link to /setup/create-account for the owner before the ask, or
 * with a key slot that can't be read: the two states in which ADR owner-assistant/0005 decision 6 gives it the SBA
 * sentence. The step stays done, and every other row on /setup stays as it is.
 *
 * Story: engineering-team/stories/owner-assistant/8-let-setup-reach-the-owners-own-assistant-offer.md
 * Plan:  engineering-team/stories/owner-assistant/8-let-setup-reach-the-owners-own-assistant-offer.test-plan.md
 *
 * Stack-free, from the outside. /setup, the Create your account page and the Setup Alert are rendered in Node through
 * test/helpers/jsxRender.js, with the real setup answer's summary (ui/src/utils/setupStatus.js). The hover and focus
 * tests read ui/src/styles.css through the appearance suite's CSS reader and work out, by specificity and order, which
 * border, background and outline a row gets: the classes they judge are the ones the rendered row carries.
 *
 *   W1, W2  the way in: step 1's done row links to /setup/create-account, with the chevron, and the page it leads to
 *           offers the ask, or says why the slot can't be read (AC-1, AC-2)
 *   D1..D3  the step stays done: its ✓, badge, screen-reader prefix and SBA sentence; the progress line and the Setup
 *           Alert count it as before; no new words (AC-3)
 *   U1..U3  everyone else's /setup is unchanged: every other done row is plain text; not-done and unmarked rows link
 *           as today; the Create your account page's own done row stays plain (AC-4)
 *   H1, H2  the linked row answers hover and keyboard focus as a not-done row does, in both themes; plain done rows
 *           still answer no hover (AC-5)
 *
 * A row reads done by what it shows (the done ✓, the done badge, "Done: "), not by the row's own class is-done. In the
 * stylesheet that class only switches a done card's hover off (`.bs-setup-step.is-done:hover`), and the appearance
 * suites hold every unscoped rule to their baseline, so the fix may leave it off the linked row rather than change the
 * rule. The owner chose that fix on 2026-12-01; H1 and H2 judge whichever classes the row carries.
 *
 * EXPECTED NOW (pre-implementation): W1, W2 and H1 FAIL, because step 1's done row is plain text for every viewer. The
 * rest are guards that pin what must not change, and PASS now: D1, D2, D3, U1, U2, U3 and H2.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, text, all, lines } = require('./helpers/jsxRender');
const { parseCss } = require('./appearance-setting.test.js').helpers;
const { isScope } = require('./appearance-setting-light.test.js').helpers;

const ROOT = path.resolve(__dirname, '..');
const UI = (p) => path.join(ROOT, 'ui/src', p);
const SETUP_INDEX = UI('pages/setup/Index.jsx');
const CREATE_ACCOUNT = UI('pages/setup/CreateAccount.jsx');
const SETUP_ALERT = UI('components/SetupAlert.jsx');
const SETUP_STATUS = UI('utils/setupStatus.js');
const STEPS = UI('pages/setup/steps.js');
const APP = UI('App.jsx');
const STYLES = UI('styles.css');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const rel = (p) => path.relative(ROOT, p);
const NL = '\n';

// Fixture keys, never live ones (CLAUDE.md: the SBA pubkey is per deployment).
const SBA = '2b'.repeat(32);
const OWN = '3c'.repeat(32);
const OWNER = '1a'.repeat(32);
const OTHER_TA = '5e'.repeat(32);
const STRANGER = '6f'.repeat(32);

const CREATE_PATH = '/setup/create-account';
const STEP_PATHS = ['/setup/create-account', '/setup/follow', '/setup/activate'];

// The approved words this story leans on, word for word (owner-assistant #5 § Words, setup-status-and-alert #1 § Copy).
const W = {
  label1: 'Create your account',
  sbaDoneText: "This instance's Second Brain Assistant acts for you, until you get a Tapestry Assistant of your own.",
  doneText: 'This instance holds your Tapestry Assistant.',
  doneBadge: 'Done',
  doneSr: 'Done: ',
  notDoneSr: 'Not done: ',
  askButton: 'Get a Tapestry Assistant of my own',
  unreadable: "Your key slot holds a key this instance can't read, so a Tapestry Assistant of your own can't be made here, and nothing was changed. Until it is repaired, your pages act on the Second Brain Assistant. Restoring a backup of this instance that holds your Tapestry Assistant's key repairs it.",
};

// ── sessions, shaped as AuthContext builds them ────────────────────────────────────────────────────────────────────

const owner = (assistantPubkey, ownAssistantPubkey, extra = {}) => ({
  pubkey: OWNER, classification: 'owner', assistantPubkey, ownAssistantPubkey: ownAssistantPubkey || assistantPubkey || null,
  customerStatus: null, signUpOpen: false, profile: { name: 'Owner' }, ownKeyUnreadable: false, ...extra,
});
const BEFORE = owner(SBA, SBA);
const UNREADABLE = owner(SBA, SBA, { ownKeyUnreadable: true });
const AFTER = owner(SBA, OWN);
const MISSING = owner(null, null);
const ADMIN = { pubkey: '4d'.repeat(32), classification: 'admin', assistantPubkey: OTHER_TA, ownAssistantPubkey: OTHER_TA, customerStatus: null, signUpOpen: false, profile: null, ownKeyUnreadable: false };
const CUSTOMER = { ...ADMIN, pubkey: STRANGER, classification: 'customer' };

// ── the setup answer, summarised by the real summarizeSetup ────────────────────────────────────────────────────────

let summarizeCache = null;
function summarizeSetup(answer) {
  if (!summarizeCache) {
    const mod = jsxEnv().load(SETUP_STATUS);
    assert(typeof mod.summarizeSetup === 'function', `${rel(SETUP_STATUS)} must export summarizeSetup`);
    summarizeCache = mod.summarizeSetup;
  }
  return summarizeCache(answer);
}
/** The summary of a signed-in answer whose steps are done as `done` says, and pending otherwise. */
function summarize(done) {
  const step = (d, extra = {}) => ({ done: d, pending: !d, finished: true, ...extra });
  return summarizeSetup({
    success: true,
    signedIn: true,
    steps: {
      account: step(done.account),
      follow: step(done.follow, { followCount: done.follow ? 2 : 0, source: 'local' }),
      activate: step(done.activate, { otherProvider: false, source: 'local' }),
    },
  });
}
/** The summary before the server has answered (still checking, or a failure). */
const notAnswered = () => summarizeSetup(null);
const STEP1_ONLY = { account: true, follow: false, activate: false };
const ALL_DONE = { account: true, follow: true, activate: true };
const NONE_DONE = { account: false, follow: false, activate: false };

// ── rendering ──────────────────────────────────────────────────────────────────────────────────────────────────────

function stubs({ user, loading = false, setupStatus, pathname = '/' }) {
  return (h) => ({
    'react-router-dom': {
      __esModule: true,
      Link: ({ to, children, ...rest }) => h('a', { ...rest, href: to }, children),
      NavLink: ({ to, children, ...rest }) => h('a', { ...rest, href: to }, children),
      useNavigate: () => () => {},
      useLocation: () => ({ pathname, search: '' }),
    },
    'context/AuthContext': { __esModule: true, useAuth: () => ({ user, loading, login: async () => {}, logout: async () => {}, refreshUser: async () => {} }) },
    'context/ConfigContext': { __esModule: true, useConfig: () => ({ ownerPubkey: OWNER, ownerProfile: null }) },
    'context/SetupStatusContext': { __esModule: true, useSetupStatus: () => setupStatus },
    'components/TopBar': { __esModule: true, default: () => null },
    'hooks/useProfiles': { __esModule: true, default: () => ({}) },
    'hooks/useAssistantSetupState': { __esModule: true, default: () => ({ status: 'set-up' }) },
  });
}
function loadOrSay(env, file) {
  try { return env.load(file); } catch (err) { throw new Error(`${rel(file)} did not load in the render harness: ${err.message.split(NL)[0]}`); }
}
async function mount(file, pick, opts) {
  const env = jsxEnv({ stubs: stubs(opts) });
  const mod = loadOrSay(env, file);
  const Comp = pick(mod);
  assert(typeof Comp === 'function', `${rel(file)} did not export the component the test expects`);
  const tree = await env.mount(env.h(Comp, {}));
  if (env.errors.length) throw new Error(`${rel(file)} threw while rendering: ${env.errors.map((e) => e.message).join('; ')}`);
  return tree;
}
/** /setup for `user`, with `done` the server's answer (or null for no answer yet). */
const setupPage = (user, done, extra = {}) => mount(SETUP_INDEX, (m) => m.default, {
  user, setupStatus: done ? summarize(done) : notAnswered(), ...extra,
});
const createAccountPage = (user) => mount(CREATE_ACCOUNT, (m) => m.SetupCreateAccount, { user, setupStatus: summarize(STEP1_ONLY) });

const classesOf = (x) => String((x && x.props && x.props.className) || '').split(/\s+/).filter(Boolean);
const hasClass = (x, c) => classesOf(x).includes(c);
const firstWith = (node, c) => all(node, (x) => hasClass(x, c))[0] || null;

/**
 * The three rows of /setup's list, in order. For each: the link around it (an `a` that holds the whole row, or the
 * row itself), the element the stylesheet styles as the row (class bs-setup-step), and what it shows.
 */
function rowsOf(tree) {
  const list = firstWith(tree, 'bs-setup-steps');
  assert(list, '/setup drew no .bs-setup-steps list');
  const items = (list.children || []).filter((c) => c && typeof c === 'object' && c.type === 'li');
  return items.map((li) => {
    const row = all(li, (x) => hasClass(x, 'bs-setup-step'))[0] || null;
    const link = all(li, (x) => x.type === 'a')[0] || null;
    const piece = (c) => { const x = row && firstWith(row, c); return x ? text(x).trim() : null; };
    const sr = row ? all(row, (x) => hasClass(x, 'bs-sr-only')).map((x) => text(x)) : [];
    const marker = row && firstWith(row, 'bs-setup-step-marker');
    const badge = row && firstWith(row, 'bs-setup-step-badge');
    const m = marker ? { text: text(marker).trim(), done: hasClass(marker, 'is-done') } : null;
    const b = badge ? { text: text(badge).trim(), done: hasClass(badge, 'is-done') } : null;
    return {
      li, row, link,
      href: link ? link.props.href : null,
      linkHoldsRow: !!(link && row && (link === row || all(link, (x) => x === row).length > 0)),
      chevron: !!(li && all(li, (x) => hasClass(x, 'bs-setup-step-chevron')).length),
      // A row reads done by what it shows: the done ✓, the done "Done" badge and "Done: " for screen readers. Not by
      // the row's own class is-done, which in the stylesheet only switches the card's hover off (see the header).
      done: !!(m && m.text === '✓' && m.done && b && b.text === W.doneBadge && b.done && sr.includes(W.doneSr)),
      label: piece('bs-setup-step-label'),
      sentence: piece('bs-setup-step-text'),
      marker: m,
      badge: b,
      sr,
    };
  });
}
const describeRow = (r) => show({ tag: r.row && r.row.type, href: r.href, chevron: r.chevron, done: r.done, label: r.label });

/** Follow an href as the app would: the route App.jsx gives it must be the element `element`. */
function routesTo(href, element) {
  const src = fs.readFileSync(APP, 'utf8');
  const re = new RegExp(`path:\\s*'${href.replace(/[/.*+?^${}()|[\]\\-]/g, '\\$&')}',\\s*element:\\s*<${element}\\s*\\/>`);
  return re.test(src);
}

// ── W: the way in ──────────────────────────────────────────────────────────────────────────────────────────────────

test('W1: for the owner before the ask, step 1\'s done row on /setup is one link to /setup/create-account, with the chevron, and the page it opens offers "Get a Tapestry Assistant of my own" (AC-1)', async () => {
  const wrong = [];
  for (const [label, done] of [['step 1 done', STEP1_ONLY], ['all three done', ALL_DONE]]) {
    const [r1] = rowsOf(await setupPage(BEFORE, done));
    if (!r1.done) { wrong.push(`${label}: step 1 should still be done; got ${describeRow(r1)}`); continue; }
    if (!r1.link) { wrong.push(`${label}: step 1's done row is plain text, not a link (got ${describeRow(r1)})`); continue; }
    if (r1.href !== CREATE_PATH) wrong.push(`${label}: step 1's link goes to ${show(r1.href)}, not ${CREATE_PATH}`);
    if (!r1.linkHoldsRow) wrong.push(`${label}: the link must hold the whole row (its ✓, label, badge and sentence), so the whole card is the click target`);
    if (!r1.chevron) wrong.push(`${label}: step 1's linked row carries no chevron (›), as the not-done rows do`);
    if (r1.href === CREATE_PATH) {
      if (!routesTo(r1.href, 'SetupCreateAccount')) wrong.push(`App.jsx must route ${r1.href} to <SetupCreateAccount />`);
      const page = await createAccountPage(BEFORE);
      const ask = all(page, (x) => x.type === 'button').find((b) => text(b).trim() === W.askButton);
      if (!ask) wrong.push(`the page ${r1.href} opens shows no "${W.askButton}" button for the owner before the ask`);
    }
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

test('W2: for an owner whose key slot can\'t be read, step 1\'s done row is the same link, and the page it opens says why the slot can\'t be read, with no ask button (AC-2)', async () => {
  const wrong = [];
  const [r1] = rowsOf(await setupPage(UNREADABLE, STEP1_ONLY));
  if (!r1.done) wrong.push(`step 1 should still be done; got ${describeRow(r1)}`);
  else if (!r1.link) wrong.push(`step 1's done row is plain text, not a link (got ${describeRow(r1)})`);
  else {
    if (r1.href !== CREATE_PATH) wrong.push(`step 1's link goes to ${show(r1.href)}, not ${CREATE_PATH}`);
    if (!r1.linkHoldsRow) wrong.push('the link must hold the whole row');
    if (!r1.chevron) wrong.push('the linked row carries no chevron (›)');
    const page = await createAccountPage(UNREADABLE);
    if (!lines(page).includes(W.unreadable)) wrong.push('the page it opens does not say the slot can\'t be read');
    if (all(page, (x) => x.type === 'button').some((b) => text(b).trim() === W.askButton)) wrong.push('the page it opens shows the ask button, though the slot can\'t be read');
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

// ── D: the step stays done ─────────────────────────────────────────────────────────────────────────────────────────

test('D1: for the owner before the ask and with an unreadable slot, step 1 still reads done — the ✓ marker, the "Done" badge, "Done: " for screen readers, its label, and the SBA sentence word for word (AC-3)', async () => {
  const wrong = [];
  for (const [label, user] of [['before the ask', BEFORE], ['unreadable', UNREADABLE]]) {
    for (const [mix, done] of [['step 1 done', STEP1_ONLY], ['all done', ALL_DONE]]) {
      const [r1] = rowsOf(await setupPage(user, done));
      const at = `${label}, ${mix}`;
      if (!r1.row) { wrong.push(`${at}: no step 1 row`); continue; }
      if (!r1.marker || r1.marker.text !== '✓' || !r1.marker.done) wrong.push(`${at}: the marker should be a done ✓; got ${show(r1.marker)}`);
      if (!r1.badge || r1.badge.text !== W.doneBadge || !r1.badge.done) wrong.push(`${at}: the badge should be the done "${W.doneBadge}"; got ${show(r1.badge)}`);
      if (!r1.sr.includes(W.doneSr) || r1.sr.includes(W.notDoneSr)) wrong.push(`${at}: the screen-reader prefix should be ${show(W.doneSr)}; got ${show(r1.sr)}`);
      if (r1.label !== W.label1) wrong.push(`${at}: the label should be ${show(W.label1)}; got ${show(r1.label)}`);
      if (r1.sentence !== W.sbaDoneText) wrong.push(`${at}: the sentence should be the SBA sentence; got ${show(r1.sentence)}`);
    }
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

test('D2: the progress line and the Setup Alert count step 1 as done for the owner before the ask — "1 of 3 complete" and "· 2 steps left"; at 3 of 3, "You\'re all set!" and no Alert (AC-3)', async () => {
  const wrong = [];
  for (const [label, user] of [['before the ask', BEFORE], ['unreadable', UNREADABLE]]) {
    for (const [done, progress, alertCount, allSet] of [[STEP1_ONLY, '1 of 3 complete', '· 2 steps left', false], [ALL_DONE, '3 of 3 complete', null, true]]) {
      const page = await setupPage(user, done);
      const progressLabel = firstWith(page, 'bs-setup-progress-label');
      const bar = all(page, (x) => x.props && x.props.role === 'progressbar')[0];
      const at = `${label}, ${progress}`;
      if (!progressLabel || text(progressLabel).trim() !== progress) wrong.push(`${at}: the progress line reads ${show(progressLabel && text(progressLabel).trim())}`);
      if (!bar || bar.props['aria-valuenow'] !== summarize(done).doneCount) wrong.push(`${at}: the progress bar's aria-valuenow is ${show(bar && bar.props['aria-valuenow'])}`);
      if (lines(page).includes("You're all set!") !== allSet) wrong.push(`${at}: "You're all set!" should ${allSet ? '' : 'not '}show`);
      const alert = await mount(SETUP_ALERT, (m) => m.default, { user, setupStatus: summarize(done), pathname: '/' });
      const count = firstWith(alert, 'bs-setup-alert-count');
      const got = count ? text(count).trim() : null;
      if (got !== alertCount) wrong.push(`${at}: the Setup Alert's count is ${show(got)}, expected ${show(alertCount)}`);
    }
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

test('D3: no new words — every line /setup draws for the owner before the ask, or with an unreadable slot, is one /setup already draws (steps.js, or the page\'s own chrome as a customer sees it) (AC-3)', async () => {
  const steps = jsxEnv().load(STEPS);
  const approved = new Set(['✓', '›', '1', '2', '3']);
  const collect = (v) => {
    if (typeof v === 'string') approved.add(v.trim());
    else if (v && typeof v === 'object') Object.values(v).forEach(collect);
  };
  collect([steps.CREATE_ACCOUNT_STEP, steps.FOLLOW_STEP, steps.ACTIVATE_STEP, steps.SETUP_COPY]);
  for (const n of [0, 1, 2, 3]) approved.add(steps.followDoneText(n));
  const wrong = [];
  for (const done of [STEP1_ONLY, ALL_DONE]) {
    for (const l of lines(await setupPage(CUSTOMER, done))) approved.add(l);
  }
  for (const [label, user] of [['before the ask', BEFORE], ['unreadable', UNREADABLE]]) {
    for (const done of [STEP1_ONLY, ALL_DONE]) {
      for (const l of lines(await setupPage(user, done))) if (!approved.has(l)) wrong.push(`${label}: ${show(l)} is not a line /setup already draws`);
    }
  }
  assert(wrong.length === 0, [...new Set(wrong)].join(`${NL}  `));
});

// ── U: everyone else's /setup is unchanged ─────────────────────────────────────────────────────────────────────────

test('U1: for the owner before the ask (and unreadable), steps 2 and 3, when done, stay plain text — no link, no chevron (AC-4)', async () => {
  const wrong = [];
  for (const [label, user] of [['before the ask', BEFORE], ['unreadable', UNREADABLE]]) {
    const rows = rowsOf(await setupPage(user, ALL_DONE));
    rows.slice(1).forEach((r, i) => {
      const at = `${label}, step ${i + 2}`;
      if (!r.done || !r.badge || r.badge.text !== W.doneBadge) wrong.push(`${at}: should read done; got ${describeRow(r)}`);
      if (r.link || r.href || r.chevron) wrong.push(`${at}: a done step other than step 1 must stay plain text; got ${describeRow(r)}`);
    });
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

test('U2: after the ask, and for an admin and a customer, every done step on /setup stays plain text, and step 1 keeps the usual sentence (AC-4)', async () => {
  const wrong = [];
  for (const [label, user] of [['the owner after the ask', AFTER], ['an admin', ADMIN], ['a customer', CUSTOMER]]) {
    for (const [mix, done] of [['step 1 done', STEP1_ONLY], ['all done', ALL_DONE]]) {
      const rows = rowsOf(await setupPage(user, done));
      rows.forEach((r, i) => {
        if (!r.done) return;
        if (r.link || r.href || r.chevron) wrong.push(`${label}, ${mix}, step ${i + 1}: a done step must stay plain text; got ${describeRow(r)}`);
      });
      if (!rows[0].done) wrong.push(`${label}, ${mix}: step 1 should read done; got ${describeRow(rows[0])}`);
      if (rows[0].sentence !== W.doneText) wrong.push(`${label}, ${mix}: step 1 should say ${show(W.doneText)}; got ${show(rows[0].sentence)}`);
    }
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

test('U3: not-done steps, and the unmarked steps shown while sign-in resolves or to a signed-out visitor, link to their pages as today; the Create your account page\'s own done row stays plain (AC-4; out of scope)', async () => {
  const wrong = [];
  const expectLinks = (label, rows, which, marked) => {
    for (const i of which) {
      const r = rows[i];
      const at = `${label}, step ${i + 1}`;
      if (!r.link || r.href !== STEP_PATHS[i] || !r.linkHoldsRow) wrong.push(`${at}: should be a link to ${STEP_PATHS[i]}; got ${describeRow(r)}`);
      if (!r.chevron) wrong.push(`${at}: should carry the chevron`);
      if (r.done) wrong.push(`${at}: should not read done`);
      if (!r.marker || r.marker.text !== String(i + 1)) wrong.push(`${at}: the marker should be its number; got ${show(r.marker)}`);
      if (marked !== r.sr.includes(W.notDoneSr)) wrong.push(`${at}: "${W.notDoneSr}" should ${marked ? '' : 'not '}be read out; got ${show(r.sr)}`);
    }
  };
  expectLinks('the owner before the ask, steps 2–3 not done', rowsOf(await setupPage(BEFORE, STEP1_ONLY)), [1, 2], true);
  expectLinks('a customer, nothing done', rowsOf(await setupPage(CUSTOMER, NONE_DONE)), [0, 1, 2], true);
  expectLinks('the owner whose SBA key is missing', rowsOf(await setupPage(MISSING, NONE_DONE)), [0, 1, 2], true);
  expectLinks('signed out', rowsOf(await setupPage(null, null)), [0, 1, 2], false);
  expectLinks('sign-in still resolving', rowsOf(await setupPage(null, null, { loading: true })), [0, 1, 2], false);
  expectLinks('the owner before the ask, before the setup answer arrives', rowsOf(await mount(SETUP_INDEX, (m) => m.default, { user: BEFORE, setupStatus: notAnswered() })), [0, 1, 2], true);

  // The page the link leads to: its own done row is the destination, and stays plain text.
  for (const [label, user] of [['before the ask', BEFORE], ['unreadable', UNREADABLE]]) {
    const page = await createAccountPage(user);
    const row = firstWith(page, 'bs-setup-step');
    if (!row || !hasClass(row, 'is-done')) wrong.push(`Create your account, ${label}: no done row`);
    else if (row.type === 'a' || all(page, (x) => x.type === 'a' && all(x, (y) => y === row).length > 0).length) wrong.push(`Create your account, ${label}: its own done row must stay plain text`);
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

// ── H: the linked row looks like a link ────────────────────────────────────────────────────────────────────────────

/**
 * A small cascade over ui/src/styles.css, for one element: its tag, its classes, and the states it is in. It reads the
 * rules whose selector is one compound selector (tag, classes, the states, :not/:is/:where of the same), unscoped or
 * under the light theme's page scope (appearance-setting #2), outside any @media or @supports. A rule whose last
 * compound names the row's class `bs-setup-step` behind a combinator, or inside an at-rule, can't be judged here: the
 * test fails and names it, rather than judge without it.
 */
let cssCache = null;
function cssRules() {
  if (!cssCache) cssCache = parseCss(fs.readFileSync(STYLES, 'utf8')).map((r, order) => ({ ...r, order }));
  return cssCache;
}
function splitTop(sel, isSep) {
  const out = []; let depth = 0; let cur = '';
  for (const c of sel) {
    if (c === '(' || c === '[') depth++;
    if (c === ')' || c === ']') depth--;
    if (depth === 0 && isSep(c)) { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  out.push(cur);
  return out;
}
/** Parse one compound selector into its parts, or null when it has a part this reader doesn't know. */
function parseCompound(s) {
  const parts = { tag: null, classes: [], pseudos: [], nots: [], ises: [], wheres: [] };
  let i = 0;
  const m = s.match(/^([a-z][a-z0-9]*|\*)/i);
  if (m) { parts.tag = m[1] === '*' ? null : m[1].toLowerCase(); i = m[0].length; }
  while (i < s.length) {
    const rest = s.slice(i);
    let k;
    if ((k = rest.match(/^\.([\w-]+)/))) { parts.classes.push(k[1]); i += k[0].length; continue; }
    if ((k = rest.match(/^:(not|is|where)\(/))) {
      let depth = 0; let j = k[0].length - 1;
      for (; j < rest.length; j++) { if (rest[j] === '(') depth++; else if (rest[j] === ')') { depth--; if (depth === 0) break; } }
      const args = splitTop(rest.slice(k[0].length, j), (c) => c === ',').map((a) => a.trim()).map(parseCompound);
      if (args.some((a) => a === null)) return null;
      parts[`${k[1]}${k[1] === 'is' ? 'es' : 's'}`].push(args);
      i += j + 1;
      continue;
    }
    if ((k = rest.match(/^::?[\w-]+/))) {
      if (k[0].startsWith('::')) return null; // a pseudo-element styles something else, not the row
      parts.pseudos.push(k[0].slice(1)); i += k[0].length; continue;
    }
    return null;
  }
  return parts;
}
const spec = (p) => {
  const max = (lists) => lists.map((args) => args.map(spec).reduce((a, b) => (cmp(a, b) >= 0 ? a : b), [0, 0, 0]));
  const sum = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  let s = [0, p.classes.length + p.pseudos.length, p.tag ? 1 : 0];
  for (const x of [...max(p.nots), ...max(p.ises)]) s = sum(s, x);
  return s;
};
function cmp(a, b) { for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; }
function matches(p, el) {
  if (p.tag && p.tag !== el.tag) return false;
  if (!p.classes.every((c) => el.classes.includes(c))) return false;
  if (!p.pseudos.every((x) => el.states.includes(x))) return false;
  if (!p.nots.every((args) => !args.some((a) => matches(a, el)))) return false;
  if (!p.ises.every((args) => args.some((a) => matches(a, el)))) return false;
  if (!p.wheres.every((args) => args.some((a) => matches(a, el)))) return false;
  return true;
}
const SCOPE_SPEC = [0, 3, 1]; // :root[data-appearance="light"] body:has(:is(.bsp-page, …))
/** The rules that style `el` itself, in theme `theme` ('dark' | 'light'), each with its specificity. */
function rulesFor(el, theme, unjudged) {
  const out = [];
  for (const r of cssRules()) {
    const parts = splitTop(r.selector.trim(), (c) => c === ' ' || c === '>' || c === '+' || c === '~').map((x) => x.trim()).filter(Boolean);
    const last = parts[parts.length - 1] || '';
    const namesRow = /\.bs-setup-step(?![\w-])/.test(last);
    if (r.context) { if (namesRow) unjudged.add(`${r.context} { ${r.selector} }`); continue; }
    let scoped = false;
    if (parts.length > 1) {
      const head = r.selector.trim().slice(0, r.selector.trim().length - last.length).trim();
      if (isScope(head)) scoped = true;
      else { if (namesRow) unjudged.add(r.selector); continue; }
    }
    if (scoped && theme !== 'light') continue;
    const p = parseCompound(last);
    if (!p) { if (namesRow) unjudged.add(r.selector); continue; }
    if (!matches(p, el)) continue;
    let s = spec(p);
    if (scoped) s = [s[0] + SCOPE_SPEC[0], s[1] + SCOPE_SPEC[1], s[2] + SCOPE_SPEC[2]];
    out.push({ ...r, spec: s });
  }
  return out;
}
const LENGTH = /^(-?[\d.]+(px|rem|em|%)?|0|thin|medium|thick)$/;
const BORDER_STYLE = /^(none|hidden|dotted|dashed|solid|double|groove|ridge|inset|outset)$/;
/** The colour inside a `border` or `outline` shorthand. */
const colourOf = (v) => splitTop(v, (c) => c === ' ').filter(Boolean).filter((t) => !LENGTH.test(t) && !BORDER_STYLE.test(t)).join(' ') || null;
const PROPS = {
  'border-color': (prop, v) => (prop === 'border-color' ? v : prop === 'border' ? colourOf(v) : undefined),
  background: (prop, v) => (prop === 'background' || prop === 'background-color' ? v : undefined),
  outline: (prop, v) => (prop === 'outline' ? v : undefined),
  'outline-offset': (prop, v) => (prop === 'outline-offset' ? v : undefined),
};
/** What `el` gets for each of PROPS in `theme`: the winning declaration's value, by specificity then order. */
function computed(el, theme) {
  const unjudged = new Set();
  const rules = rulesFor(el, theme, unjudged);
  const got = {};
  for (const [name, pick] of Object.entries(PROPS)) {
    let best = null;
    for (const r of rules) {
      for (const [prop, v] of r.decls) {
        const value = pick(prop, v.replace(/\s*!important$/, ''));
        if (value === undefined) continue;
        const important = /!important$/.test(v);
        const rank = { important, spec: r.spec, order: r.order };
        if (!best || (rank.important !== best.important ? rank.important : (cmp(rank.spec, best.spec) || rank.order - best.order) > 0)) best = { ...rank, value };
      }
    }
    got[name] = best ? best.value : null;
  }
  return { got, unjudged: [...unjudged] };
}
const elOf = (row, states = []) => ({ tag: row.type, classes: classesOf(row), states });

test('H1: in both themes, step 1\'s linked done row answers hover with the border and background a not-done row gets, and shows the same focus ring (AC-5)', async () => {
  const wrong = [];
  const [linked] = rowsOf(await setupPage(BEFORE, STEP1_ONLY));
  const notDone = rowsOf(await setupPage(BEFORE, STEP1_ONLY))[1];
  assert(notDone.row && notDone.link && !notDone.done, `the guard row (step 2, not done) should be a link; got ${describeRow(notDone)}`);
  if (!linked.link) {
    wrong.push(`step 1's done row for the owner before the ask is plain text (got ${describeRow(linked)}), so it has no hover or focus of a link to judge`);
  } else {
    const unjudged = new Set();
    for (const theme of ['dark', 'light']) {
      const c = (row, states) => { const r = computed(elOf(row, states), theme); r.unjudged.forEach((u) => unjudged.add(u)); return r.got; };
      const rest = c(linked.row, []);
      const hover = c(linked.row, ['hover']);
      const guideRest = c(notDone.row, []);
      const guideHover = c(notDone.row, ['hover']);
      if (guideHover['border-color'] === guideRest['border-color'] && guideHover.background === guideRest.background) {
        wrong.push(`${theme}: a not-done row answers no hover, so this test can't judge the linked row against it`);
      }
      for (const prop of ['border-color', 'background']) {
        if (hover[prop] !== guideHover[prop]) wrong.push(`${theme}: hovered, the linked row's ${prop} is ${show(hover[prop])}; a not-done row's is ${show(guideHover[prop])}`);
      }
      if (hover['border-color'] === rest['border-color'] && hover.background === rest.background) wrong.push(`${theme}: the linked row answers no hover`);
      const focus = c(linked.row, ['focus-visible', 'focus']);
      const guideFocus = c(notDone.row, ['focus-visible', 'focus']);
      for (const prop of ['outline', 'outline-offset']) {
        if (focus[prop] !== guideFocus[prop]) wrong.push(`${theme}: focused by keyboard, the linked row's ${prop} is ${show(focus[prop])}; a not-done row's is ${show(guideFocus[prop])}`);
      }
      if (!guideFocus.outline || /^none\b/.test(guideFocus.outline)) wrong.push(`${theme}: a not-done row shows no focus ring, so this test can't judge the linked row against it`);
    }
    if (unjudged.size) wrong.push(`rules this test can't judge name the row: ${show([...unjudged])} — keep the row's rules to one compound selector, unscoped or under the light page scope`);
  }
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

test('H2: in both themes, a plain done row still answers no hover — its border and background stay as they are (AC-5)', async () => {
  const wrong = [];
  const unjudged = new Set();
  const plain = [
    ['the owner before the ask, step 2', rowsOf(await setupPage(BEFORE, ALL_DONE))[1]],
    ['the owner before the ask, step 3', rowsOf(await setupPage(BEFORE, ALL_DONE))[2]],
    ['a customer, step 1', rowsOf(await setupPage(CUSTOMER, ALL_DONE))[0]],
    ['the owner after the ask, step 1', rowsOf(await setupPage(AFTER, ALL_DONE))[0]],
  ];
  for (const [label, r] of plain) {
    if (!r.row || !r.done || r.link) { wrong.push(`${label}: expected a plain done row; got ${describeRow(r)}`); continue; }
    for (const theme of ['dark', 'light']) {
      const rest = computed(elOf(r.row, []), theme);
      const hover = computed(elOf(r.row, ['hover']), theme);
      [...rest.unjudged, ...hover.unjudged].forEach((u) => unjudged.add(u));
      for (const prop of ['border-color', 'background']) {
        if (hover.got[prop] !== rest.got[prop]) wrong.push(`${label}, ${theme}: hovered, its ${prop} becomes ${show(hover.got[prop])} (was ${show(rest.got[prop])})`);
      }
    }
  }
  if (unjudged.size) wrong.push(`rules this test can't judge name the row: ${show([...unjudged])}`);
  assert(wrong.length === 0, wrong.join(`${NL}  `));
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nowner-assistant #8 — /setup reaches the offer of the owner\'s own Tapestry Assistant\n');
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
