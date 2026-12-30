'use strict';
/**
 * The Set up page (ui/src/pages/explorer/SetupPage.jsx, ui/src/pages/explorer/useSetup.js, SETUP in
 * src/lib/explorerWords.js):
 *   a. A finished job with an error for firmware, and firmware.installed true: shows "Installed" with no count,
 *      the installed-with-error notice with the server's sentence, and no "Try again" control.
 *   b. Same for a pack.
 *   c. A finished job with an error, part not installed: today's failure panel with "Try again".
 *   d. The read after sending returns no data: the unread-after sentence and a "Check again" button; pressing it
 *      makes one GET to setup-status and no request to install-setup, and clears into what the data says.
 *   e. The read after sending returns data with no job for the step: today's refused panel with "Try again".
 *   g. The install got no readable answer (a proxy's page, or the request threw) and the read after it shows no job for the
 *      step: the unanswered sentence and "Check again", never "Nothing was installed."; pressing it makes one GET to
 *      setup-status and no request to install-setup, and brings the Install button back. After an earlier failure, that failure is not shown for the new press.
 *   h. The same, but the read shows the part in the graph: "Installed" and no notice.
 *   i. Both pieces in: the page says they are installed and sends the reader to Home, and never "ready to use", also
 *      while a pack installs.
 *   j. No pack offered: no Knowledge packs card, and no word about packs, before the two pieces are in and after.
 *   k. A pack this page has no words for shows a line that says so.
 *   l. No step and no pack shows how many nodes it holds, whatever the server says.
 *   f. The replaced values of SETUP call the brain a brain; preserved keys stay as before; no value holds
 *      "your Tapestry", and only SETUP.starting[0] holds "your graph".
 */

const fs = require('fs');
const path = require('path');
const { parseCss } = require('./appearance-setting.test.js').helpers;
const { jsxEnv, all, text, press } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const SETUP_PAGE = path.join(ROOT, 'ui/src/pages/explorer/SetupPage.jsx');
const SETUP_LOOM = path.join(ROOT, 'ui/src/pages/explorer/SetupLoom.jsx');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const EXPLORER_CSS = path.join(ROOT, 'ui/src/pages/explorer/explorer.css');
const KILIM_CSS = path.join(ROOT, 'ui/src/skins/kilim.css');
const LINEN_CSS = path.join(ROOT, 'ui/src/skins/linen.css');
const KILIM_BRAIN_CSS = path.join(ROOT, 'ui/src/skins/kilim-brain.css');
const LINEN_BRAIN_CSS = path.join(ROOT, 'ui/src/skins/linen-brain.css');

const STATUS_URL = '/api/tapestry/lifecycle/setup-status';
const INSTALL_URL = '/api/tapestry/lifecycle/install-setup';

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);
/** A count of nodes, in any size: "44 nodes", "1 node", "1,234,567 nodes". */
const COUNT = /\d[\d,]* node/;
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();

function freshWords() {
  delete require.cache[require.resolve(WORDS_JS)];
  return require(WORDS_JS);
}

function baseData(over = {}) {
  return {
    on: true,
    mayInstall: true,
    graph: 'blank',
    firmware: { configured: true, installed: false, nodes: 0 },
    foundation: { configured: true, installed: false, nodes: 0, parts: [] },
    packs: [{ name: 'dogs', installed: false, nodes: 0 }],
    job: null,
    ...over,
  };
}

function jsonRes(status, body) {
  return {
    ok: status >= 200 && status <= 299,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

function htmlRes(status) {
  return {
    ok: false,
    status,
    json: async () => { throw new SyntaxError('Unexpected token <'); },
    text: async () => '<html><body>Bad Gateway</body></html>',
  };
}

function buttonNamed(tree, label) {
  return all(tree, (n) => n.type === 'button' && (n.props['aria-label'] === label || flat(text(n)) === label))[0] || null;
}

function hasButton(tree, label) {
  return buttonNamed(tree, label) !== null;
}

async function mountSetup(fetchImpl) {
  const prevFetch = global.fetch;
  global.fetch = fetchImpl;
  const navigated = [];
  const statuses = [];
  const env = jsxEnv({
    stubs: (h) => ({
      'react-router-dom': {
        useNavigate: () => (to) => navigated.push(to),
        useOutletContext: () => ({ onReadStatus: (s) => statuses.push(s) }),
      },
      'context/ConfigContext': {
        useConfig: () => ({ firmware: 'v2' }),
      },
      'pages/explorer/ds/Button': {
        Button: ({ children, variant, size, ...rest }) => h('button', { type: rest.type || 'button', ...rest }, children),
      },
      'pages/explorer/ds/Card': {
        Card: ({ children, padding, ...rest }) => h('div', rest, children),
      },
    }),
  });
  const SetupPage = env.load(SETUP_PAGE).default;
  await env.mount(env.h(SetupPage, {}));
  const cleanup = () => {
    global.fetch = prevFetch;
  };
  return { env, navigated, statuses, cleanup };
}

test('J1-a: finished job with error and firmware.installed true shows Installed with no count, error notice, and no Try again', async () => {
  const why = 'Cache write timed out.';
  const data = baseData({
    graph: 'ready',
    firmware: { configured: true, installed: true, nodes: 44 },
    job: { step: 'firmware', pack: null, phase: 'cache', percent: 50, running: false, error: why, code: 'failed', startedAt: '2026-12-29T00:00:00.000Z', finishedAt: '2026-12-29T00:01:00.000Z' },
  });
  const s = await mountSetup(async (url) => {
    assert(url === STATUS_URL, `unexpected fetch ${url}`);
    return jsonRes(200, { success: true, data });
  });
  try {
    const out = flat(text(s.env.tree));
    const wantNotice = `Firmware is installed, but the step ended with an error. ${why} Some of it may not be ready to show yet.`;
    assert(out.includes('Installed'), `expected "Installed" in ${show(out)}`);
    assert(!COUNT.test(out), `expected no count in ${show(out)}`);
    assert(out.includes(wantNotice), `expected notice ${show(wantNotice)} in ${show(out)}`);
    assert(!hasButton(s.env.tree, 'Try again'), `expected no "Try again" button; text: ${show(out)}`);
  } finally { s.cleanup(); }
});

test('J1-b: finished job with error and pack installed shows Installed with no count, error notice, and no Try again', async () => {
  const why = 'Could not prepare nodes.';
  const data = baseData({
    graph: 'ready',
    firmware: { configured: true, installed: true, nodes: 44 },
    foundation: { configured: true, installed: true, nodes: 120, parts: [{ name: 'meaning', installed: true }] },
    packs: [{ name: 'dogs', installed: true, nodes: 11 }],
    job: { step: 'pack', pack: 'dogs', phase: 'cache', percent: 80, running: false, error: why, code: 'failed', startedAt: '2026-12-29T00:00:00.000Z', finishedAt: '2026-12-29T00:01:00.000Z' },
  });
  const s = await mountSetup(async (url) => {
    assert(url === STATUS_URL, `unexpected fetch ${url}`);
    return jsonRes(200, { success: true, data });
  });
  try {
    const out = flat(text(s.env.tree));
    const wantNotice = `Dogs is installed, but the step ended with an error. ${why} Some of it may not be ready to show yet.`;
    assert(out.includes('Installed'), `expected "Installed" in ${show(out)}`);
    assert(!COUNT.test(out), `expected no count in ${show(out)}`);
    assert(out.includes(wantNotice), `expected notice ${show(wantNotice)} in ${show(out)}`);
    assert(!hasButton(s.env.tree, 'Try again'), `expected no "Try again" button; text: ${show(out)}`);
  } finally { s.cleanup(); }
});

test('J1-c: finished job with error and part not installed keeps today\'s failure panel with Try again', async () => {
  const why = 'Download failed.';
  const data = baseData({
    graph: 'blank',
    firmware: { configured: true, installed: false, nodes: 0 },
    job: { step: 'firmware', pack: null, phase: 'download', percent: 0, running: false, error: why, code: 'download-failed', startedAt: '2026-12-29T00:00:00.000Z', finishedAt: '2026-12-29T00:00:10.000Z' },
  });
  const s = await mountSetup(async () => jsonRes(200, { success: true, data }));
  try {
    const out = flat(text(s.env.tree));
    assert(out.includes(`Firmware could not be installed. ${why}`), `expected failure sentence in ${show(out)}`);
    assert(hasButton(s.env.tree, 'Try again'), `expected "Try again" button; text: ${show(out)}`);
  } finally { s.cleanup(); }
});

test('J1-d: read after sending returns no data: shows unread-after notice and Check again; Check again reads status once with no install request', async () => {
  const calls = [];
  let statusCall = 0;
  const initial = baseData();
  const afterCheck = baseData({
    graph: 'ready',
    firmware: { configured: true, installed: true, nodes: 44 },
    job: null,
  });
  const s = await mountSetup(async (url, init) => {
    calls.push({ url, method: (init && init.method) || 'GET' });
    if (url === STATUS_URL) {
      statusCall += 1;
      if (statusCall === 1) return jsonRes(200, { success: true, data: initial });
      if (statusCall === 2) return htmlRes(502);
      return jsonRes(200, { success: true, data: afterCheck });
    }
    if (url === INSTALL_URL) return htmlRes(504);
    throw new Error(`unexpected fetch ${url}`);
  });
  try {
    const installBtn = buttonNamed(s.env.tree, 'Install Firmware');
    assert(installBtn, `expected "Install Firmware" button; text: ${show(flat(text(s.env.tree)))}`);
    await press(s.env, installBtn);

    const out = flat(text(s.env.tree));
    const want = 'This page could not read the setup after it sent the install, so it does not know whether Firmware was installed.';
    assert(out.includes(want), `expected ${show(want)} in ${show(out)}`);
    assert(!out.includes('Nothing was installed.'), `must not claim "Nothing was installed." when read failed; text: ${show(out)}`);
    assert(!hasButton(s.env.tree, 'Try again'), `expected no "Try again" button when read failed; text: ${show(out)}`);

    const checkBtn = buttonNamed(s.env.tree, 'Check again');
    assert(checkBtn, `expected "Check again" button; text: ${show(out)}`);

    const before = calls.length;
    await press(s.env, checkBtn);
    const afterCalls = calls.slice(before);
    assert(
      afterCalls.length === 1 && afterCalls[0].url === STATUS_URL && afterCalls[0].method === 'GET',
      `expected exactly one GET to setup-status on Check again; got ${show(afterCalls)}`,
    );
    const out2 = flat(text(s.env.tree));
    assert(out2.includes('Installed') && !COUNT.test(out2), `expected installed state after Check again; got ${show(out2)}`);
    assert(!out2.includes(want), `expected unread notice cleared after data returned; got ${show(out2)}`);
  } finally { s.cleanup(); }
});

test('J1-e: read after sending returns data with no job for the step: keeps today\'s refused panel with Try again', async () => {
  let statusCall = 0;
  const data = baseData({ job: null });
  const s = await mountSetup(async (url) => {
    if (url === STATUS_URL) {
      statusCall += 1;
      return jsonRes(200, { success: true, data });
    }
    if (url === INSTALL_URL) return jsonRes(409, { success: false, code: 'not-configured', error: 'no file' });
    throw new Error(`unexpected fetch ${url}`);
  });
  try {
    const installBtn = buttonNamed(s.env.tree, 'Install Firmware');
    assert(installBtn, 'expected "Install Firmware" button');
    await press(s.env, installBtn);

    const out = flat(text(s.env.tree));
    const want = 'Firmware could not be installed. The server did not start it. Nothing was installed.';
    assert(out.includes(want), `expected ${show(want)} in ${show(out)}`);
    assert(hasButton(s.env.tree, 'Try again'), `expected "Try again" button; text: ${show(out)}`);
  } finally { s.cleanup(); }
});

const UNANSWERED = 'This page sent the install of Firmware and no clear answer came back, so it does not know whether the install started or finished. Check again before you try again.';

/** The status reads `before` once, then `after`; the install answers as `installs` does. */
function lostInstall(calls, before, after, installs) {
  let statusCall = 0;
  return async (url, init) => {
    calls.push({ url, method: (init && init.method) || 'GET' });
    if (url === STATUS_URL) {
      statusCall += 1;
      return jsonRes(200, { success: true, data: statusCall === 1 ? before : after });
    }
    if (url === INSTALL_URL) return installs();
    throw new Error(`unexpected fetch ${url}`);
  };
}

for (const [what, installs] of [
  ['a 504 page', () => htmlRes(504)],
  ['a request that threw', () => { throw new TypeError('Failed to fetch'); }],
]) {
  test(`J1-g: ${what} and no job for the step: the page says it does not know, and Check again reads once and sends no install`, async () => {
    const calls = [];
    const s = await mountSetup(lostInstall(calls, baseData(), baseData(), installs));
    try {
      await press(s.env, buttonNamed(s.env.tree, 'Install Firmware'));
      const out = flat(text(s.env.tree));
      assert(out.includes(UNANSWERED), `expected ${show(UNANSWERED)} in ${show(out)}`);
      assert(!out.includes('Nothing was installed.') && !out.includes('did not start it'), `must not claim nothing was installed; text: ${show(out)}`);
      assert(!hasButton(s.env.tree, 'Try again') && !hasButton(s.env.tree, 'Install Firmware'), `no button that sends the install again; text: ${show(out)}`);
      const check = buttonNamed(s.env.tree, 'Check again');
      assert(check, `expected "Check again"; text: ${show(out)}`);
      const before = calls.length;
      await press(s.env, check);
      const sent = calls.slice(before);
      assert(sent.length === 1 && sent[0].url === STATUS_URL && sent[0].method === 'GET', `one GET to setup-status; got ${show(sent)}`);
      const out2 = flat(text(s.env.tree));
      assert(!out2.includes(UNANSWERED) && hasButton(s.env.tree, 'Install Firmware'), `the notice goes and Install comes back; got ${show(out2)}`);
    } finally { s.cleanup(); }
  });
}

test('J1-g: a second press whose answer is lost does not show the first press\'s error as its own', async () => {
  const why = 'Download failed.';
  const failed = baseData({ job: { step: 'firmware', pack: null, phase: 'download', percent: 0, running: false, error: why, code: 'download-failed', startedAt: '2026-12-29T00:00:00.000Z', finishedAt: '2026-12-29T00:00:10.000Z' } });
  const s = await mountSetup(lostInstall([], failed, failed, () => htmlRes(504)));
  try {
    await press(s.env, buttonNamed(s.env.tree, 'Try again'));
    const out = flat(text(s.env.tree));
    assert(out.includes(UNANSWERED) && !out.includes(why), `the answer to this press is not known; got ${show(out)}`);
  } finally { s.cleanup(); }
});

test('J1-h: a 504 page and the part is in the graph: Installed, with no notice', async () => {
  const after = baseData({ graph: 'ready', firmware: { configured: true, installed: true, nodes: 44 } });
  const s = await mountSetup(lostInstall([], baseData(), after, () => htmlRes(504)));
  try {
    await press(s.env, buttonNamed(s.env.tree, 'Install Firmware'));
    const out = flat(text(s.env.tree));
    assert(out.includes('Installed') && !COUNT.test(out) && !out.includes('no clear answer'), `got ${show(out)}`);
  } finally { s.cleanup(); }
});

const BOTH_IN = { graph: 'ready', firmware: { configured: true, installed: true, nodes: 44 }, foundation: { configured: true, installed: true, nodes: 60, parts: [{ name: 'x', installed: true }] } };
const pack = (name, installed = false) => ({ name, installed, nodes: installed ? 9 : 0 });

for (const [what, over, stillInstalling] of [
  ['a pack offered', { packs: [pack('dogs')] }, false],
  ['a pack installing', { packs: [pack('dogs')], job: { step: 'pack', pack: 'dogs', phase: 'write', percent: 40, running: true, error: null, startedAt: '2026-12-29T00:00:00.000Z' } }, true],
  ['no pack offered', { packs: [] }, false],
]) {
  test(`J1-i: both pieces in, ${what}: says what is installed and sends the reader to Home, not "ready to use"`, async () => {
    const s = await mountSetup(async () => jsonRes(200, { success: true, data: baseData({ ...BOTH_IN, ...over }) }));
    try {
      const out = flat(text(s.env.tree));
      assert(out.includes('Both pieces are installed. Go to Home to start.'), `got ${show(out)}`);
      assert(!/ready to use/i.test(out), `must not say ready to use; got ${show(out)}`);
      assert(out.includes('Writing it to your brain…') === stillInstalling, `the pack's own state; got ${show(out)}`);
    } finally { s.cleanup(); }
  });
}

for (const [what, over] of [['before the two pieces are in', {}], ['with both pieces in', BOTH_IN]]) {
  test(`J1-j: no pack offered, ${what}: the page says nothing about packs`, async () => {
    const s = await mountSetup(async () => jsonRes(200, { success: true, data: baseData({ ...over, packs: [] }) }));
    try {
      const out = flat(text(s.env.tree));
      assert(out.includes('Firmware') && !/packs?\b/i.test(out), `got ${show(out)}`);
    } finally { s.cleanup(); }
  });
}

test('J1-k: a pack this page has no words for shows a line that says so, and a known pack its own', async () => {
  const s = await mountSetup(async () => jsonRes(200, { success: true, data: baseData({ ...BOTH_IN, packs: [pack('dogs'), pack('sea-birds')] }) }));
  try {
    const out = flat(text(s.env.tree));
    const NONE = 'This page has no description of this pack.';
    assert(out.includes(`Sea birds${NONE}`), `got ${show(out)}`);
    assert(out.split(NONE).length === 2 && out.includes('Dogs, their breeds and two examples.'), `only the unknown one; got ${show(out)}`);
  } finally { s.cleanup(); }
});

test('J1-l: no finished step and no finished pack shows how many nodes it holds', async () => {
  const over = { ...BOTH_IN, firmware: { configured: true, installed: true, nodes: 1 }, foundation: { ...BOTH_IN.foundation, nodes: 1234567 }, packs: [pack('dogs', true)] };
  const s = await mountSetup(async () => jsonRes(200, { success: true, data: baseData(over) }));
  try {
    const out = flat(text(s.env.tree));
    const done = findByClass(s.env.tree, 'explorer-setup-done').map((n) => flat(text(n)));
    assert(show(done) === show(['Installed', 'Installed', 'Installed']), `three finished rows that say only "Installed"; got ${show(done)}`);
    assert(!/node/i.test(out) && !out.includes('1,234,567'), `no count and no "node"; got ${show(out)}`);
  } finally { s.cleanup(); }
});

test('J1-f: SETUP holds the replaced values letter for letter, preserves the other keys, and uses brain rather than your Tapestry or your graph', () => {
  const { SETUP } = freshWords();
  const want = {
    title: 'Set up your brain',
    intro: 'Install the two pieces below, in order, and your brain is ready to use.',
    introReady: 'Both pieces are installed. Go to Home to start.',
    'steps.firmware[1]': 'What every brain runs on: how it holds ideas, how they link, and the rules that keep it sound.',
    'steps.foundation[1]': 'The shared ideas everything else builds on: meaning, words, people, time, and how your brain connects to nostr.',
    'steps.packs[1]': 'Each one adds a ready-made subject to your brain. Add one now or later.',
    reading: 'Looking at your brain…',
    'phases.check': 'Checking it against your brain…',
    'phases.write': 'Writing it to your brain…',
    'phases.cache': 'Getting it ready…',
  };
  const got = {
    title: SETUP.title,
    intro: SETUP.intro,
    introReady: SETUP.introReady,
    'steps.firmware[1]': SETUP.steps.firmware[1],
    'steps.foundation[1]': SETUP.steps.foundation[1],
    'steps.packs[1]': SETUP.steps.packs[1],
    reading: SETUP.reading,
    'phases.check': SETUP.phases.check,
    'phases.write': SETUP.phases.write,
    'phases.cache': SETUP.phases.cache,
  };
  const wrong = [];
  for (const [k, v] of Object.entries(want)) {
    if (got[k] !== v) wrong.push(`${k}: want ${show(v)}, got ${show(got[k])}`);
  }
  const kept = [
    ['steps.firmware[0]', SETUP.steps.firmware[0], 'Firmware'],
    ['steps.foundation[0]', SETUP.steps.foundation[0], 'Foundation'],
    ['steps.packs[0]', SETUP.steps.packs[0], 'Knowledge packs'],
    ['after.foundation', SETUP.after.foundation, 'Install the firmware first.'],
    ['after.packs', SETUP.after.packs, 'Install the foundation first.'],
    ['failed', SETUP.failed, '{name} could not be installed. {why}'],
    ['noAnswer', SETUP.noAnswer, 'The server did not start it. Nothing was installed.'],
    ['starting[0]', SETUP.starting[0], 'Starting your graph database…'],
    ['starting[1]', SETUP.starting[1], 'This takes about a minute the first time. The page goes on by itself.'],
    ['other[0]', SETUP.other[0], 'This graph already holds something'],
    ['off[0]', SETUP.off[0], 'This setup is not for this instance'],
    ['unconfigured', SETUP.unconfigured, 'This instance has not been told where to get this from.'],
    ['installed', SETUP.installed, 'Installed'],
    ['open', SETUP.open, 'Go to Home'],
    ['ownerOnly', SETUP.ownerOnly, 'Only the owner of this instance can install.'],
  ];
  for (const [k, g, w] of kept) {
    if (g !== w) wrong.push(`preserved ${k}: want ${show(w)}, got ${show(g)}`);
  }
  if ('nodes' in SETUP) wrong.push('nodes: the page counts no nodes, so the words for a count go');
  function walk(val, at) {
    if (typeof val === 'string') {
      if (/your tapestry/i.test(val)) wrong.push(`${at} holds "your Tapestry": ${show(val)}`);
      if (/your graph/i.test(val) && at !== 'starting.0') wrong.push(`${at} holds "your graph": ${show(val)}`);
    } else if (Array.isArray(val)) {
      val.forEach((item, i) => walk(item, `${at}.${i}`));
    } else if (val && typeof val === 'object') {
      for (const [k, v] of Object.entries(val)) walk(v, at ? `${at}.${k}` : k);
    }
  }
  walk(SETUP, '');
  assert(wrong.length === 0, wrong.join('; '));
});

// ── Story 13: two columns, steps as bars, progress fill, failure under step, phone opt-out ────────────────────────

const hasClass = (n, cls) => n && n.props && String(n.props.className || '').split(/\s+/).includes(cls);
const isNode = (n) => n && typeof n === 'object' && 'type' in n;
const findByClass = (tree, cls) => all(tree, (n) => isNode(n) && hasClass(n, cls));
const isDescendant = (root, target) => all(root, (n) => n === target).length > 0;
const marksOf = (svg) => [...svg.matchAll(/<path class="([^"]*)"(?: stroke-width="([^"]*)")? d="([^"]*)"\/>/g)].map((m) => ({ cls: m[1], width: Number(m[2] || 0), d: m[3] }));
const rectsOf = (svg) => [...svg.matchAll(/<rect class="([^"]*)"[^>]*\/>/g)].map((m) => ({ cls: m[1], raw: m[0] }));
const pointsOf = (d) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
const spansOf = (d) => {
  const y = [...pointsOf(d).map((p) => p[1]), ...[...d.matchAll(/V(-?[\d.]+)/g)].map((m) => Number(m[1]))];
  return [Math.min(...y), Math.max(...y)];
};

function directChildren(node) {
  return (node && Array.isArray(node.children) ? node.children : []).filter(isNode);
}

test('S1: SetupPage sets data-explorer-phone on its .explorer-setup root and renders one <h1> in every state', async () => {
  const cases = [
    ['reading', () => new Promise(() => {})],
    ['read-failed', async () => jsonRes(500, { success: false, error: 'Database offline' })],
    ['starting', async () => jsonRes(200, { success: true, data: baseData({ graph: 'starting' }) })],
    ['other', async () => jsonRes(200, { success: true, data: baseData({ graph: 'other' }) })],
    ['off', async () => jsonRes(200, { success: true, data: baseData({ on: false }) })],
    ['open', async () => jsonRes(200, { success: true, data: baseData() })],
  ];
  for (const [label, impl] of cases) {
    const s = await mountSetup(impl);
    try {
      const roots = findByClass(s.env.tree, 'explorer-setup');
      assert(roots.length === 1, `${label}: expected 1 .explorer-setup root, got ${roots.length}`);
      assert(Object.prototype.hasOwnProperty.call(roots[0].props, 'data-explorer-phone'), `${label}: missing data-explorer-phone on .explorer-setup`);
      const h1s = all(s.env.tree, (n) => isNode(n) && n.type === 'h1');
      assert(h1s.length === 1, `${label}: expected 1 <h1>, got ${h1s.length}`);
    } finally { s.cleanup(); }
  }
});

test('S2: two-column layout (.explorer-setup-side and .explorer-setup-main) with no Card wrapper and packs omitted when empty', async () => {
  const cases = [
    ['open with pack', baseData()],
    ['ready with pack', baseData({ ...BOTH_IN, packs: [pack('dogs')] })],
    ['ready no packs', baseData({ ...BOTH_IN, packs: [] })],
    ['non-owner open', baseData({ mayInstall: false })],
  ];
  for (const [label, data] of cases) {
    const s = await mountSetup(async () => jsonRes(200, { success: true, data }));
    try {
      const sides = findByClass(s.env.tree, 'explorer-setup-side');
      const mains = findByClass(s.env.tree, 'explorer-setup-main');
      assert(sides.length === 1 && mains.length === 1, `${label}: expected one .explorer-setup-side and one .explorer-setup-main`);
      assert(all(sides[0], (n) => isNode(n) && n.type === 'h1').length === 1, `${label}: h1 must sit in .explorer-setup-side`);
      const sideText = flat(text(sides[0]));
      assert(sideText.includes(data.firmware.installed && data.foundation.installed ? 'Both pieces are installed.' : 'Install the two pieces below'), `${label}: intro must sit in .explorer-setup-side`);
      if (!data.mayInstall) {
        assert(sideText.includes('Only the owner of this instance can install.'), `${label}: ownerOnly must sit in .explorer-setup-side`);
      }
      assert(findByClass(mains[0], 'explorer-setup-steps').length === 1, `${label}: steps list must sit in .explorer-setup-main`);
      assert(findByClass(mains[0], 'explorer-setup-card').length === 0, `${label}: no Card wrapper (.explorer-setup-card) may remain`);
      const packSecs = findByClass(mains[0], 'explorer-setup-packs-section');
      assert(packSecs.length === (data.packs.length > 0 ? 1 : 0), `${label}: packs section count mismatch (${packSecs.length})`);
    } finally { s.cleanup(); }
  }
});

test('S3: running progress fills the step bar with no thin track, one accessible progressbar, and an aria-hidden mirror', async () => {
  const cases = [
    ['firmware 8%', baseData({ job: { step: 'firmware', pack: null, phase: 'download', percent: 8, running: true, error: null, startedAt: '2026-12-30T00:00:00.000Z' } }), 'Firmware', 8, 'Downloading…'],
    ['foundation 92%', baseData({ graph: 'ready', firmware: { configured: true, installed: true, nodes: 44 }, job: { step: 'foundation', pack: null, phase: 'cache', percent: 92, running: true, error: null, startedAt: '2026-12-30T00:00:00.000Z' } }), 'Foundation', 92, 'Getting it ready…'],
    ['pack 40%', baseData({ ...BOTH_IN, packs: [pack('dogs')], job: { step: 'pack', pack: 'dogs', phase: 'write', percent: 40, running: true, error: null, startedAt: '2026-12-30T00:00:00.000Z' } }), 'Dogs', 40, 'Writing it to your brain…'],
  ];
  for (const [label, data, name, pct, phase] of cases) {
    const s = await mountSetup(async () => jsonRes(200, { success: true, data }));
    try {
      assert(findByClass(s.env.tree, 'explorer-setup-track').length === 0, `${label}: thin track must be removed`);
      assert(findByClass(s.env.tree, 'explorer-setup-fill').length === 0, `${label}: thin track fill must be removed`);
      const pctNodes = findByClass(s.env.tree, 'explorer-setup-pct');
      assert(pctNodes.some((n) => flat(text(n)) === `${pct}%`), `${label}: expected percentage ${pct}%`);
      const phaseNodes = findByClass(s.env.tree, 'explorer-setup-phase');
      assert(phaseNodes.some((n) => flat(text(n)) === phase), `${label}: expected phase ${show(phase)}`);
      const flips = findByClass(s.env.tree, 'explorer-setup-flip');
      assert(flips.length === 1, `${label}: expected 1 .explorer-setup-flip mirror`);
      assert(flips[0].props['aria-hidden'] === 'true', `${label}: flip mirror must be aria-hidden="true"`);
      assert(all(flips[0], (n) => isNode(n) && (n.type === 'h2' || n.type === 'h3' || n.type === 'button' || n.props.role === 'progressbar')).length === 0, `${label}: flip mirror must contain no heading, button, or progressbar`);
      const bars = all(s.env.tree, (n) => isNode(n) && n.props.role === 'progressbar');
      assert(bars.length === 1, `${label}: expected exactly 1 role="progressbar", got ${bars.length}`);
      const p = bars[0].props;
      assert(p['aria-label'] === `Installing ${name}` && p['aria-valuemin'] === 0 && p['aria-valuemax'] === 100 && p['aria-valuenow'] === pct && p['aria-valuetext'] === `${pct}%, ${phase}`, `${label}: unexpected progressbar attrs ${show(p)}`);
    } finally { s.cleanup(); }
  }
});

test('S4: failure, installed-with-error, and lost-answer alerts sit as siblings directly under their step bar', async () => {
  const cases = [
    ['failed foundation', baseData({ graph: 'ready', firmware: { configured: true, installed: true, nodes: 44 }, job: { step: 'foundation', pack: null, phase: 'download', percent: 0, running: false, error: 'Host timed out.', code: 'download-failed', startedAt: '2026-12-30T00:00:00.000Z' } }), false],
    ['installed with error', baseData({ graph: 'ready', firmware: { configured: true, installed: true, nodes: 44 }, job: { step: 'firmware', pack: null, phase: 'cache', percent: 50, running: false, error: 'Cache timed out.', code: 'failed', startedAt: '2026-12-30T00:00:00.000Z' } }), true],
    ['failed pack', baseData({ ...BOTH_IN, packs: [pack('dogs')], job: { step: 'pack', pack: 'dogs', phase: 'download', percent: 0, running: false, error: 'Pack failed.', code: 'download-failed', startedAt: '2026-12-30T00:00:00.000Z' } }), false],
  ];
  for (const [label, data, installed] of cases) {
    const s = await mountSetup(async () => jsonRes(200, { success: true, data }));
    try {
      const alerts = all(s.env.tree, (n) => isNode(n) && n.props.role === 'alert');
      assert(alerts.length === 1, `${label}: expected 1 alert`);
      const items = findByClass(s.env.tree, 'explorer-setup-item');
      const ownerLi = items.find((li) => isDescendant(li, alerts[0]));
      assert(ownerLi, `${label}: alert must live inside an .explorer-setup-item`);
      const stepEl = findByClass(ownerLi, 'explorer-setup-step')[0];
      assert(stepEl, `${label}: item must contain .explorer-setup-step`);
      assert(!isDescendant(stepEl, alerts[0]), `${label}: alert must NOT sit inside .explorer-setup-step`);
      if (!installed) {
        assert(all(stepEl, (n) => isNode(n) && n.type === 'button').length === 0, `${label}: failed non-installed step should have no button inside its step bar`);
      }
    } finally { s.cleanup(); }
  }

  // Lost answer (504) and unread-after-install (502)
  for (const [label, status] of [['lost answer 504', 504], ['unread after 502', 502]]) {
    let sc = 0;
    const s = await mountSetup(async (url) => {
      if (url === STATUS_URL) { sc += 1; return status === 502 && sc === 2 ? htmlRes(502) : jsonRes(200, { success: true, data: baseData() }); }
      if (url === INSTALL_URL) return htmlRes(504);
      throw new Error(`unexpected ${url}`);
    });
    try {
      await press(s.env, buttonNamed(s.env.tree, 'Install Firmware'));
      const alerts = all(s.env.tree, (n) => isNode(n) && n.props.role === 'alert');
      assert(alerts.length === 1, `${label}: expected 1 alert`);
      const ownerLi = findByClass(s.env.tree, 'explorer-setup-item').find((li) => isDescendant(li, alerts[0]));
      const stepEl = ownerLi && findByClass(ownerLi, 'explorer-setup-step')[0];
      assert(stepEl && !isDescendant(stepEl, alerts[0]), `${label}: alert must sit under .explorer-setup-step, not inside it`);
    } finally { s.cleanup(); }
  }
});

test('S5: all states use their expected parts and add zero words beyond SETUP, WORDS.X33, and SHOW_DETAILS', async () => {
  // Part-done foundation
  let s = await mountSetup(async () => jsonRes(200, { success: true, data: baseData({ graph: 'ready', firmware: { configured: true, installed: true, nodes: 44 }, foundation: { configured: true, installed: false, nodes: 10, parts: [{ name: 'meaning', installed: true }] } }) }));
  try {
    assert(hasButton(s.env.tree, 'Finish installing Foundation'), 'part-done foundation must offer Finish installing');
  } finally { s.cleanup(); }

  // Unconfigured firmware
  s = await mountSetup(async () => jsonRes(200, { success: true, data: baseData({ firmware: { configured: false, installed: false, nodes: 0 } }) }));
  try {
    assert(flat(text(s.env.tree)).includes('This instance has not been told where to get this from.'), 'unconfigured note missing');
  } finally { s.cleanup(); }

  // Starting uses Waiting with static ghost bars
  s = await mountSetup(async () => jsonRes(200, { success: true, data: baseData({ graph: 'starting' }) }));
  try {
    const wait = findByClass(s.env.tree, 'explorer-setup-wait');
    const ghosts = findByClass(s.env.tree, 'explorer-setup-ghosts');
    assert(wait.length === 1 && ghosts.length === 1 && ghosts[0].props['aria-hidden'] === 'true', 'starting must use .explorer-setup-wait with aria-hidden .explorer-setup-ghosts');
    assert(flat(text(wait[0])).includes('Starting your graph database…'), 'starting title missing');
  } finally { s.cleanup(); }

  // Graph holds something & setup off use Notice
  for (const [label, over, want] of [
    ['other', { graph: 'other' }, 'This graph already holds something'],
    ['off', { on: false }, 'This setup is not for this instance'],
  ]) {
    s = await mountSetup(async () => jsonRes(200, { success: true, data: baseData(over) }));
    try {
      const notice = findByClass(s.env.tree, 'explorer-setup-notice');
      assert(notice.length === 1 && flat(text(notice[0])).includes(want), `${label}: expected .explorer-setup-notice with ${show(want)}`);
    } finally { s.cleanup(); }
  }

  // No unapproved extra words added
  s = await mountSetup(async () => jsonRes(200, { success: true, data: baseData({ ...BOTH_IN, packs: [pack('dogs')] }) }));
  try {
    const out = flat(text(s.env.tree));
    assert(!out.includes('Optional.') && !out.includes('Open the Explorer') && !out.includes('Set up your Tapestry'), `unexpected extra word in ${show(out)}`);
    assert(out.includes('Go to Home'), 'expected existing SETUP.open label');
  } finally { s.cleanup(); }
});

test('S6: setupDrawing draws Kilim bars and Linen sheet lines cleanly across states, with >= 6px thread clearance', () => {
  assert(fs.existsSync(SETUP_LOOM), `${SETUP_LOOM} does not exist yet`);
  const { setupDrawing } = jsxEnv().load(SETUP_LOOM);
  const rows = (n) => Array.from({ length: n }, (_, i) => ({ top: i * 107, bottom: i * 107 + 100, left: 0, width: 600 }));

  // null skin and empty rows
  assert(setupDrawing(null, { rows: rows(2), states: ['ready', 'later'] }) === '', 'null skin returns empty string');
  assert(setupDrawing('1', { rows: [], states: [] }) === '', 'empty rows returns empty string');

  // open: no thread, dashed edge on later row
  const kOpen = setupDrawing('1', { rows: rows(2), states: ['ready', 'later'], slant: 11, lane: 62 });
  assert(!/class="t1/.test(kOpen) && /class="slab white"/.test(kOpen) && /class="edge"/.test(kOpen), `kilim open: ${kOpen}`);
  const lOpen = setupDrawing('2', { rows: rows(2), states: ['ready', 'later'], lane: 46 });
  assert(!/class="t[01]/.test(lOpen) && /class="edge"/.test(lOpen), `linen open: ${lOpen}`);

  // installing: thread through both, running fill
  const kInst = setupDrawing('1', { rows: rows(2), states: ['done', 'running'], parts: [0, 0.58], slant: 11, lane: 62 });
  const km = marksOf(kInst);
  assert(km[0].cls === 't1' && km.filter((x) => x.cls === 'slab black').length === 2 && km.filter((x) => x.cls === 't1 on-black').length === 2, `kilim installing: ${kInst}`);
  const lInst = setupDrawing('2', { rows: rows(2), states: ['done', 'running'], parts: [0, 0.58], lane: 46 });
  const lr = rectsOf(lInst);
  assert(lr.some((x) => x.cls === 'slab black') && lr.some((x) => x.cls === 'slab part') && /class="t0"/.test(lInst) && /class="t1"/.test(lInst), `linen installing: ${lInst}`);

  // failed after done: thread stops after row 0
  const kFail = setupDrawing('1', { rows: rows(2), states: ['done', 'ready'], slant: 11, lane: 62 });
  const failThread = marksOf(kFail).find((x) => x.cls === 't1');
  assert(failThread && spansOf(failThread.d)[1] < rows(2)[1].top, `kilim thread should stop before row 1; got ${show(spansOf(failThread.d))}`);

  // non-sequential packs: ['ready', 'done', 'ready']
  const kPack = setupDrawing('1', { rows: rows(3), states: ['ready', 'done', 'ready'], slant: 11, lane: 62 });
  const kPackOver = marksOf(kPack).filter((x) => x.cls === 't1 on-black');
  assert(kPackOver.length === 1 && spansOf(kPackOver[0].d)[0] >= rows(3)[1].top - 20 && spansOf(kPackOver[0].d)[1] <= rows(3)[1].bottom + 20, `kilim pack over only row 1: ${show(kPackOver)}`);
  const kPackBehind = marksOf(kPack).find((x) => x.cls === 't1');
  assert(kPackBehind && spansOf(kPackBehind.d)[1] < rows(3)[2].top, `kilim pack thread stops before row 2`);
  const lPack = setupDrawing('2', { rows: rows(3), states: ['ready', 'done', 'ready'], lane: 46 });
  const lPackT1 = marksOf(lPack).find((x) => x.cls === 't1');
  assert(lPackT1 && spansOf(lPackT1.d)[0] > 40 && spansOf(lPackT1.d)[1] < rows(3)[2].top, `linen pack t1 covers row 1 only: ${show(spansOf(lPackT1.d))}`);

  // lane clearance >= 6px
  for (const [skin, lane, small] of [['1', 62, false], ['1', 50, true], ['2', 46, false], ['2', 34, true]]) {
    const svg = setupDrawing(skin, { rows: rows(3), states: ['done', 'done', 'running'], parts: [0, 0, 0.5], slant: 11, lane, small });
    const right = Math.max(...marksOf(svg).filter((x) => /^t[01]/.test(x.cls)).flatMap((x) => pointsOf(x.d).map((p) => p[0] + (x.width || 2.25) / 2)));
    assert(lane - right >= 6, `skin ${skin} lane ${lane}: thread reaches ${right.toFixed(2)}px`);
  }
});

test('S7: CSS rules hold two columns, breakpoints, calm phone sizes, zero motion, forced colors, detail contrast, and bar scoping', () => {
  const expRules = parseCss(fs.readFileSync(EXPLORER_CSS, 'utf8'));
  const kilimRules = parseCss(fs.readFileSync(KILIM_CSS, 'utf8'));
  const linenRules = parseCss(fs.readFileSync(LINEN_CSS, 'utf8'));
  const kbRules = parseCss(fs.readFileSync(KILIM_BRAIN_CSS, 'utf8'));
  const lbRules = parseCss(fs.readFileSync(LINEN_BRAIN_CSS, 'utf8'));

  const find = (rules, selSub, ctxRe, prop, valRe) => rules.some((r) => (ctxRe ? ctxRe.test(r.context || '') : !r.context) && r.selector.includes(selSub) && r.decls.some(([p, v]) => p === prop && (!valRe || valRe.test(v.trim()))));

  assert(find(expRules, '.explorer-setup', null, 'grid-template-columns', /minmax\(0,\s*1fr\)/), 'explorer.css sets two columns on .explorer-setup');
  assert(find(expRules, '.explorer-setup', /max-width:\s*1300px/, 'display', /^block$/), 'explorer.css stacks columns at 1300px');
  assert(find(expRules, '.explorer-setup-face', /max-width:\s*860px/, 'grid-template-columns', /minmax\(0,\s*1fr\)/), 'explorer.css stacks step face at 860px');

  for (const [name, rules] of [['kilim.css', kilimRules], ['linen.css', linenRules]]) {
    assert(find(rules, 'h1.explorer-failure-title', null, 'font-size', /^32px$/), `${name}: desktop read-failed h1 32px`);
    assert(find(rules, 'h1.explorer-failure-title', /max-width:\s*699px/, 'font-size', /^28px$/), `${name}: phone read-failed h1 28px`);
    assert(find(rules, '.explorer-setup-title', /max-width:\s*699px/, 'font-size', /^28px$/), `${name}: phone h1 28px`);
    assert(find(rules, '.explorer-setup-step .explorer-setup-name', /max-width:\s*699px/, 'font-size', /^20px$/), `${name}: phone section/step h2 20px`);
    assert(find(rules, '.explorer-setup button', /max-width:\s*699px/, 'min-height', /^44px/), `${name}: phone button min-height 44px`);
    assert(find(rules, '.explorer-setup-loom', /forced-colors:\s*active/, 'display', /^none$/), `${name}: forced-colors hides .explorer-setup-loom`);
    const moving = rules.filter((r) => r.selector.includes('explorer-setup') && r.decls.some(([p]) => /^(animation|transition)/.test(p)));
    assert(moving.length === 0, `${name}: setup rules must not animate or transition: ${show(moving.map((r) => r.selector))}`);
  }
  assert(find(kilimRules, '.explorer-setup-step-running > .explorer-setup-face', null, 'clip-path', /polygon\(/), 'kilim.css clips running base face to unfilled right complement');
  const expMoving = expRules.filter((r) => r.selector.includes('explorer-setup') && r.decls.some(([p]) => /^(animation|transition)/.test(p)));
  assert(expMoving.length === 0, `explorer.css: setup rules must not animate or transition`);

  assert(find(kilimRules, '.explorer-failure-detail', null, 'color', /--tp-on-fail/), 'kilim.css overrides .explorer-failure-detail color to --tp-on-fail');
  assert(find(kilimRules, '.explorer-failure-detail', null, 'background', /transparent|--tp-fail/), 'kilim.css overrides .explorer-failure-detail background');

  for (const [name, rules] of [['kilim-brain.css', kbRules], ['linen-brain.css', lbRules]]) {
    assert(find(rules, '.explorer:has([data-explorer-phone])', /max-width:\s*379px/, 'display', /^none$/), `${name}: narrow 379px host hide applies to phone-opted-out Explorer`);
    assert(find(rules, '.explorer:has([data-explorer-phone])', /max-width:\s*699px/, 'display', /^none$/), `${name}: narrow 699px note hide applies to phone-opted-out Explorer`);
  }
});

test('S8: pressing Install Firmware moves focus to the step while running and to its alert on a lost answer', async () => {
  const prevDoc = global.document;
  const doc = { body: { name: 'body', focus() { doc.activeElement = doc.body; }, contains: () => false }, activeElement: null };
  doc.activeElement = doc.body;
  global.document = doc;
  try {
    let sc = 0;
    let resolveInstall;
    const prevFetch = global.fetch;
    global.fetch = async (url) => {
      if (url === STATUS_URL) {
        sc += 1;
        return jsonRes(200, { success: true, data: sc === 1 ? baseData() : baseData() });
      }
      if (url === INSTALL_URL) return new Promise((r) => { resolveInstall = r; });
      throw new Error(`unexpected ${url}`);
    };
    const domMap = new Map();
    const attach = (tree) => {
      let stepIdx = 0;
      let alertIdx = 0;
      for (const n of all(tree, (x) => isNode(x) && x.props && x.props.ref)) {
        const cls = String(n.props.className || '');
        const key = cls.includes('explorer-setup-alert') ? `alert:${alertIdx++}` : cls.includes('explorer-setup-step') ? `step:${stepIdx++}` : cls;
        let dom = domMap.get(key);
        if (!dom) {
          dom = { key, cls, focus() { doc.activeElement = dom; }, contains: (t) => t === dom, querySelector: () => null };
          domMap.set(key, dom);
        } else {
          dom.cls = cls;
        }
        if (typeof n.props.ref === 'function') n.props.ref(dom);
        else n.props.ref.current = dom;
      }
    };
    const env = jsxEnv({
      stubs: (h) => ({
        'react-router-dom': { useNavigate: () => () => {}, useOutletContext: () => ({ onReadStatus: () => {} }) },
        'context/ConfigContext': { useConfig: () => ({ firmware: 'v2' }) },
        'pages/explorer/ds/Button': { Button: ({ children, variant, size, ...rest }) => h('button', { type: rest.type || 'button', ...rest }, children) },
        'pages/explorer/ds/Card': { Card: ({ children, padding, ...rest }) => h('div', rest, children) },
      }),
      onCommit: attach,
    });
    const SetupPage = env.load(SETUP_PAGE).default;
    await env.mount(env.h(SetupPage, {}));
    const btn = buttonNamed(env.tree, 'Install Firmware');
    assert(btn, 'Install Firmware button present');
    // Start install (keeps running until resolved)
    btn.props.onClick({ preventDefault() {} });
    await env.settle();
    assert(doc.activeElement && /explorer-setup-step/.test(doc.activeElement.cls), `while running, focus should sit on step; got ${show(doc.activeElement && doc.activeElement.cls)}`);
    resolveInstall(htmlRes(504));
    for (let i = 0; i < 6; i += 1) { await new Promise((r) => setTimeout(r, 2)); await env.settle(); }
    assert(doc.activeElement && /explorer-setup-alert/.test(doc.activeElement.cls), `after 504 lost answer, focus should move to alert; got ${show(doc.activeElement && doc.activeElement.cls)}`);
    global.fetch = prevFetch;
  } finally {
    if (prevDoc === undefined) delete global.document;
    else global.document = prevDoc;
  }
});

test('S9: a waiting step keeps its reason, and its button is off and takes the look of an off button in Linen and in Kilim', async () => {
  const data = baseData({ job: { step: 'firmware', pack: null, phase: 'write', percent: 33, running: true, error: null, startedAt: '2026-12-30T00:00:00.000Z' } });
  const s = await mountSetup(async () => jsonRes(200, { success: true, data }));
  try {
    const btn = buttonNamed(s.env.tree, 'Install Foundation');
    const row = findByClass(s.env.tree, 'explorer-setup-step-later').find((n) => isDescendant(n, btn));
    assert(btn && btn.props.disabled === true && row, 'the waiting step has a disabled button in a row whose turn has not come');
    assert(flat(text(row)).includes('Install the firmware first.'), 'the reason stands under the name');
  } finally { s.cleanup(); }

  const declsOf = (file, selector) => Object.assign({}, ...parseCss(fs.readFileSync(file, 'utf8')).filter((r) => !r.context && r.selector === selector).map((r) => Object.fromEntries(r.decls.map(([p, v]) => [p, v.replace(/\s*!important/, '').trim()]))));
  const linen = declsOf(LINEN_CSS, '[data-skin="2"] .explorer .explorer-setup button[style*="--font-sans"]:disabled');
  assert(show([linen.background, linen.color, linen.border, linen['font-weight'], linen.opacity]) === show(['none', 'var(--tp-text-soft)', '1px solid var(--tp-line)', '500', '1']), `linen.css: ${show(linen)}`);
  const kilim = declsOf(KILIM_CSS, '[data-skin="1"] .explorer .explorer-setup-step-later button[style*="--font-sans"]:disabled');
  assert(show([kilim.background, kilim.color, kilim['border-color'], kilim['font-weight']]) === show(['var(--tp-off-ground)', 'var(--tp-on-off-ground)', 'transparent', '700']), `kilim.css: ${show(kilim)}`);
  for (const [selector, fill, ink] of [['[data-skin="1"]', '#dba70f', '#2b2204'], ['[data-skin="1"][data-appearance="dark"]', '#1d2436', '#a9afbf']]) {
    const v = declsOf(KILIM_CSS, selector);
    assert(v['--tp-off-ground'] === fill && v['--tp-on-off-ground'] === ink, `${selector}: ${show([v['--tp-off-ground'], v['--tp-on-off-ground']])}`);
  }
});

async function run() {
  let pass = 0;
  let fail = 0;
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  PASS ${name}`);
      pass += 1;
    } catch (err) {
      console.error(`  FAIL ${name}: ${err.message}`);
      fail += 1;
    }
  }
  console.log(`tapestry-explorer-setup: ${pass} passed, ${fail} failed`);
  return { pass, fail, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail > 0 ? 1 : 0));
} else {
  module.exports = { run };
}
