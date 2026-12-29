'use strict';
/**
 * The Set up page (ui/src/pages/explorer/SetupPage.jsx, ui/src/pages/explorer/useSetup.js, SETUP in
 * src/lib/explorerWords.js):
 *   a. A finished job with an error for firmware, and firmware.installed true: shows "Installed", the node count,
 *      the installed-with-error notice with the server's sentence, and no "Try again" control.
 *   b. Same for a pack.
 *   c. A finished job with an error, part not installed: today's failure panel with "Try again".
 *   d. The read after sending returns no data: the unread-after sentence and a "Check again" button; pressing it
 *      makes one GET to setup-status and no request to install-setup, and clears into what the data says.
 *   e. The read after sending returns data with no job for the step: today's refused panel with "Try again".
 *   f. The nine replaced values of SETUP call the brain a brain; preserved keys stay as before; no value holds
 *      "your Tapestry", and only SETUP.starting[0] holds "your graph".
 */

const path = require('path');
const { jsxEnv, all, text, press } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const SETUP_PAGE = path.join(ROOT, 'ui/src/pages/explorer/SetupPage.jsx');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');

const STATUS_URL = '/api/tapestry/lifecycle/setup-status';
const INSTALL_URL = '/api/tapestry/lifecycle/install-setup';

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);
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

test('J1-a: finished job with error and firmware.installed true shows Installed, count, error notice, and no Try again', async () => {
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
    assert(out.includes('44 nodes'), `expected "44 nodes" in ${show(out)}`);
    assert(out.includes(wantNotice), `expected notice ${show(wantNotice)} in ${show(out)}`);
    assert(!hasButton(s.env.tree, 'Try again'), `expected no "Try again" button; text: ${show(out)}`);
  } finally { s.cleanup(); }
});

test('J1-b: finished job with error and pack installed shows Installed, count, error notice, and no Try again', async () => {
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
    assert(out.includes('11 nodes'), `expected "11 nodes" in ${show(out)}`);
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
    assert(out2.includes('Installed') && out2.includes('44 nodes'), `expected installed state after Check again; got ${show(out2)}`);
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

test('J1-f: SETUP holds the nine replaced values letter for letter, preserves the other keys, and uses brain rather than your Tapestry or your graph', () => {
  const { SETUP } = freshWords();
  const want = {
    title: 'Set up your brain',
    intro: 'Install the two pieces below, in order, and your brain is ready to use.',
    introReady: 'Your brain is ready to use. You can add knowledge packs now or later.',
    'steps.firmware[1]': 'The core every brain runs on: what a concept is, how things link, and the rules that keep it sound.',
    'steps.foundation[1]': 'The shared ideas everything else builds on: meaning, words, people, time, and how your brain connects to nostr.',
    'steps.packs[1]': 'Each one adds a ready-made subject to your brain. Add one now or later.',
    reading: 'Looking at your brain…',
    'phases.check': 'Checking it against your brain…',
    'phases.write': 'Writing it to your brain…',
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
    ['noPacks', SETUP.noPacks, 'There are no packs to add yet.'],
    ['ownerOnly', SETUP.ownerOnly, 'Only the owner of this instance can install.'],
  ];
  for (const [k, g, w] of kept) {
    if (g !== w) wrong.push(`preserved ${k}: want ${show(w)}, got ${show(g)}`);
  }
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
