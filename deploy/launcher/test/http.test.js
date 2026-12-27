'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const { createHandler } = require('../lib/http');
const { Refusal } = require('../lib/refusal');
const { newKey, signedHeader } = require('./helpers');

const owner = newKey();
const stranger = newKey();
const BASE = 'https://launcher.test';
const PUBLIC_DIR = path.join(__dirname, '../public');

/** A stand-in for the brains service, so these tests are about the HTTP layer alone. */
function fakeBrains() {
  const calls = [];
  const note = (name, value) => async (...args) => { calls.push([name, ...args]); return value; };
  return {
    calls,
    list: () => [{ slug: 'avi', status: 'running' }],
    create: note('create', { slug: 'avi', status: 'creating' }),
    destroy: note('destroy', { slug: 'avi', status: 'running', phase: 'destroying' }),
    restore: note('restore', { slug: 'avi', status: 'stopped', phase: 'restoring' }),
    startFresh: note('startFresh', { slug: 'avi', status: 'creating' }),
    detail(who, slug) {
      if (slug === 'missing') throw new Refusal(404, 'not-found', 'There is no brain named missing.');
      if (who !== owner.pubkey) throw new Refusal(403, 'not-owner', 'Only the owner of this brain can do that.');
      return { slug, status: 'running', neo4jPassword: 'pw', logTail: 'log' };
    },
    publicStatus: (slug) => (slug === 'avi' ? { slug, status: 'running', phase: null, queued: false } : null),
    askAllowed: (domain) => domain === 'avi.launcher.test',
  };
}

async function withServer(fn) {
  const brains = fakeBrains();
  const handler = createHandler({
    brains,
    config: { current: () => ({ baseUrl: BASE }), isAllowed: (p) => p !== stranger.pubkey },
    publicDir: PUBLIC_DIR,
    log: () => {},
  });
  const server = http.createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const local = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, p, { key, body, headers = {}, sign = true, createdAt } = {}) => {
    const h = { ...headers };
    if (key && sign) h.authorization = signedHeader(key, { url: `${BASE}${p}`, method, body, createdAt });
    const res = await fetch(`${local}${p}`, { method, headers: h, body });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { status: res.status, text, json, headers: res.headers };
  };
  try {
    await fn({ call, brains, local });
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
}

test('the page is open to anyone, and nothing outside public/ can be read', async () => withServer(async ({ call }) => {
  const page = await call('GET', '/');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  assert.match(page.text, /<script src="\/page\.js"/);
  const script = await call('GET', '/page.js');
  assert.equal(script.status, 200);
  assert.match(script.headers.get('content-type'), /javascript/);
  assert.equal((await call('GET', '/..%2flib%2fhttp.js')).status, 404);
  assert.equal((await call('GET', '/../lib/http.js')).status, 404);
}));

test('the page has the new sentence and not the old one', async () => withServer(async ({ call }) => {
  const html = (await call('GET', '/')).text;
  assert.ok(html.includes('<p class="warning">A new brain can be read only by you and the admins you add. The people who run this server can still read it. You can open it to everyone from inside the brain.</p>'), 'new warning missing');
  assert.ok(!html.includes('Put nothing private in it yet'), 'old warning still present');
  assert.ok(!html.includes('can be read by anyone with its URL'), 'old warning still present');
}));

test('no signature, or a bad one, gets 401', async () => withServer(async ({ call, brains }) => {
  assert.equal((await call('GET', '/api/brains')).status, 401);
  assert.equal((await call('GET', '/api/brains', { headers: { authorization: 'Nostr bad' } })).status, 401);
  assert.equal((await call('POST', '/api/brains', { body: '{"slug":"avi"}', headers: { authorization: 'Nostr bad' } })).status, 401);
  assert.equal(brains.calls.length, 0);
}));

test('a stale signature gets 401', async () => withServer(async ({ call }) => {
  const r = await call('GET', '/api/brains', { key: owner, createdAt: Math.floor(Date.now() / 1000) - 120 });
  assert.equal(r.status, 401);
}));

test('a good signature from a key off the allowlist gets 403', async () => withServer(async ({ call, brains }) => {
  assert.equal((await call('GET', '/api/brains', { key: stranger })).status, 403);
  assert.equal((await call('POST', '/api/brains', { key: stranger, body: '{"slug":"avi"}' })).status, 403);
  assert.equal(brains.calls.length, 0);
}));

test('a signature for one url does not work on another', async () => withServer(async ({ call }) => {
  const header = signedHeader(owner, { url: `${BASE}/api/brains/other`, method: 'GET' });
  assert.equal((await call('GET', '/api/brains', { headers: { authorization: header } })).status, 401);
}));

test('the list is for the allowlisted', async () => withServer(async ({ call }) => {
  const r = await call('GET', '/api/brains', { key: owner });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, { brains: [{ slug: 'avi', status: 'running' }], you: owner.pubkey });
}));

test('create answers 202, and the owner is the signer, never anything in the body', async () => withServer(async ({ call, brains }) => {
  const r = await call('POST', '/api/brains', { key: owner, body: JSON.stringify({ slug: 'avi', ownerPubkey: stranger.pubkey }) });
  assert.equal(r.status, 202);
  assert.deepEqual(r.json, { slug: 'avi', status: 'creating' });
  assert.deepEqual(brains.calls, [['create', owner.pubkey, 'avi', { publishOutside: false }]]);
}));

test('a body that is not JSON gets 400', async () => withServer(async ({ call }) => {
  assert.equal((await call('POST', '/api/brains', { key: owner, body: 'nope' })).status, 400);
}));

test('a body over the limit gets 413', async () => withServer(async ({ call, brains }) => {
  const r = await call('POST', '/api/brains', { key: owner, body: JSON.stringify({ slug: 'a'.repeat(100000) }) });
  assert.equal(r.status, 413);
  assert.equal(brains.calls.length, 0);
}));

test('a refusal keeps its status, code and message', async () => withServer(async ({ call, brains }) => {
  brains.create = async () => { throw new Refusal(409, 'total-cap', 'This box is full.'); };
  const r = await call('POST', '/api/brains', { key: owner, body: '{"slug":"avi"}' });
  assert.equal(r.status, 409);
  assert.deepEqual(r.json, { error: 'total-cap', message: 'This box is full.' });
}));

test('an unexpected error gets a plain 500 with no detail', async () => withServer(async ({ call, brains }) => {
  brains.create = async () => { throw new Error('docker secret detail'); };
  const r = await call('POST', '/api/brains', { key: owner, body: '{"slug":"avi"}' });
  assert.equal(r.status, 500);
  assert.ok(!r.text.includes('secret detail'));
}));

test('detail is signed, and the service decides who sees it', async () => withServer(async ({ call }) => {
  assert.equal((await call('GET', '/api/brains/avi')).status, 401);
  const r = await call('GET', '/api/brains/avi', { key: owner });
  assert.equal(r.status, 200);
  assert.equal(r.json.neo4jPassword, 'pw');
  assert.equal((await call('GET', '/api/brains/avi', { key: { ...stranger, pubkey: stranger.pubkey } })).status, 403);
  assert.equal((await call('GET', '/api/brains/missing', { key: owner })).status, 404);
}));

test('destroy, restore and fresh are signed and reach the service with the signer', async () => withServer(async ({ call, brains }) => {
  assert.equal((await call('DELETE', '/api/brains/avi')).status, 401);
  assert.equal((await call('POST', '/api/brains/avi/restore')).status, 401);
  assert.equal((await call('POST', '/api/brains/avi/fresh')).status, 401);
  assert.equal((await call('DELETE', '/api/brains/avi', { key: owner })).status, 202);
  assert.equal((await call('POST', '/api/brains/avi/restore', { key: owner })).status, 202);
  assert.equal((await call('POST', '/api/brains/avi/fresh', { key: owner })).status, 202);
  assert.deepEqual(brains.calls.map((c) => c.slice(0, 3)), [
    ['destroy', owner.pubkey, 'avi'], ['restore', owner.pubkey, 'avi'], ['startFresh', owner.pubkey, 'avi'],
  ]);
}));

test('the status read needs no signature and holds status words only', async () => withServer(async ({ call }) => {
  const r = await call('GET', '/api/brains/avi/status');
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, { slug: 'avi', status: 'running', phase: null, queued: false });
  assert.equal((await call('GET', '/api/brains/nope/status')).status, 404);
}));

test('ask answers Caddy: 200 for a running brain, 404 otherwise', async () => withServer(async ({ call }) => {
  assert.equal((await call('GET', '/ask?domain=avi.launcher.test')).status, 200);
  assert.equal((await call('GET', '/ask?domain=nope.launcher.test')).status, 404);
  assert.equal((await call('GET', '/ask')).status, 404);
}));

test('ask refuses anything that came through a proxy, even for a running brain', async () => withServer(async ({ call }) => {
  const r = await call('GET', '/ask?domain=avi.launcher.test', { headers: { 'x-forwarded-for': '203.0.113.9' } });
  assert.equal(r.status, 404);
}));

test('a request target that is not a valid URL gets 400 and does not bring the server down', async () => withServer(async ({ call, local }) => {
  const http2 = require('node:http');
  const { port } = new URL(local);
  const status = await new Promise((resolve, reject) => {
    const req = http2.request({ host: '127.0.0.1', port, path: '//', method: 'GET' }, (res) => { res.resume(); resolve(res.statusCode); });
    req.on('error', reject);
    req.end();
  });
  assert.equal(status, 400);
  assert.equal((await call('GET', '/')).status, 200, 'the server must still answer');
}));

test('anything else is 404', async () => withServer(async ({ call }) => {
  assert.equal((await call('GET', '/api/nope')).status, 404);
  assert.equal((await call('PUT', '/api/brains', { key: owner, body: '{}' })).status, 404);
  assert.equal((await call('POST', '/api/brains/UPPER/restore', { key: owner })).status, 404);
}));

// brains-launcher #2 (Loom G6.6): a launch can ask to publish outside (ADR brains-launcher/0002).

test('#2 AC2: create passes publishOutside true on to the service', async () => withServer(async ({ call, brains }) => {
  const r = await call('POST', '/api/brains', { key: owner, body: JSON.stringify({ slug: 'avi', publishOutside: true }) });
  assert.equal(r.status, 202);
  assert.deepEqual(brains.calls, [['create', owner.pubkey, 'avi', { publishOutside: true }]]);
}));

test('#2 AC1: only the JSON value true asks to publish outside; anything else is local-only', async () => withServer(async ({ call, brains }) => {
  for (const value of ['true', 1, 'yes', null, {}, false]) {
    await call('POST', '/api/brains', { key: owner, body: JSON.stringify({ slug: 'avi', publishOutside: value }) });
  }
  assert.equal(brains.calls.length, 6, 'each request must reach the service');
  for (const c of brains.calls) assert.deepEqual(c.at(-1), { publishOutside: false }, JSON.stringify(c));
}));

test('#2 AC1/AC2: the launch form has an unticked "Publish to outside relays" box that says what it does', async () => withServer(async ({ call }) => {
  const page = (await call('GET', '/')).text;
  const form = page.slice(page.indexOf('<form id="launch"'), page.indexOf('</form>', page.indexOf('<form id="launch"')));
  const box = form.match(/<input[^>]*id="publish-outside"[^>]*>/);
  assert.ok(box, 'the launch form needs an input with id="publish-outside"');
  assert.match(box[0], /type="checkbox"/);
  assert.doesNotMatch(box[0], /\bchecked\b/, 'the box starts unticked, so local-only stays the default');
  assert.match(form, /Publish to outside relays/);
  assert.match(form, /stay on your brain's own relay/);
}));

test('#2 AC2: the page sends the box with the launch, and Retry still sends the name alone', async () => withServer(async ({ call }) => {
  const js = (await call('GET', '/page.js')).text;
  assert.match(js, /signedFetch\('POST', '\/api\/brains', \{ slug, publishOutside\b/, 'the launch must post { slug, publishOutside }');
  assert.match(js, /const publishOutside = \$\('publish-outside'\)\.checked;/,
    'publishOutside must be read from the #publish-outside box when the form is sent');
  assert.match(js, /signedFetch\('POST', '\/api\/brains', \{ slug: b\.slug \}\)/, 'Retry posts the name alone');
}));

test('the form has no box for it, and a request that names a read access is ignored', async () => withServer(async ({ call, brains }) => {
  const page = (await call('GET', '/')).text;
  const form = page.slice(page.indexOf('<form id="launch"'), page.indexOf('</form>', page.indexOf('<form id="launch"')));
  const fields = [...form.matchAll(/<(?:input|select|textarea)\b[^>]*>/gi)].map((m) => m[0]);
  assert.equal(fields.length, 2, `unexpected form fields: ${JSON.stringify(fields)}`);
  assert.doesNotMatch(form, /read[- ]?access|readAccess/i);
  assert.doesNotMatch(fields.join(' '), /private|public/i);
  const r = await call('POST', '/api/brains', {
    key: owner,
    body: JSON.stringify({ slug: 'one', readAccess: 'public' }),
  });
  assert.equal(r.status, 202);
  assert.deepEqual(brains.calls, [['create', owner.pubkey, 'one', { publishOutside: false }]]);
}));

function renderBrainRowFromPage(js, brain, viewerPubkey) {
  const vm = require('node:vm');
  function makeEl(tag) {
    return {
      tagName: tag.toUpperCase(),
      children: [],
      textContent: '',
      className: '',
      hidden: false,
      append(...nodes) { this.children.push(...nodes); },
      replaceChildren(...nodes) { this.children = nodes; },
      addEventListener() {},
      querySelector() { return makeEl('button'); },
    };
  }
  const elements = new Map();
  const getEl = (id) => {
    if (!elements.has(id)) elements.set(id, makeEl('div'));
    return elements.get(id);
  };
  const sandbox = {
    URL,
    Date,
    Map,
    Uint8Array,
    TextEncoder,
    Promise,
    console,
    location: { origin: 'https://launcher.test', host: 'launcher.test' },
    document: { createElement: makeEl, getElementById: getEl },
    window: {
      nostr: { getPublicKey: async () => viewerPubkey, signEvent: async (e) => e },
      confirm: () => false,
      prompt: () => null,
    },
    crypto: { subtle: { digest: async () => new Uint8Array(32).buffer } },
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    fetch: async () => ({ ok: true, status: 200, json: async () => ({ brains: [brain] }) }),
    setTimeout: () => 0,
    clearTimeout: () => {},
  };
  const instrumented = js.replace('function brainRow(b)', 'globalThis.__brainRow = brainRow; function brainRow(b)');
  vm.runInNewContext(instrumented, sandbox);
  const row = sandbox.__brainRow(brain);
  const collectText = (n) => (typeof n === 'string' ? n : [n.textContent || '', ...(n.children || []).map(collectText)].join(' '));
  return collectText(row);
}

test('each marked brain has its sentence on its row', async () => withServer(async ({ call }) => {
  const js = (await call('GET', '/page.js')).text;
  const pubDated = renderBrainRowFromPage(js, {
    slug: 'one', ownerPubkey: owner.pubkey, ownerLabel: 'Ana', status: 'running', url: 'https://one.launcher.test',
    readAccess: 'public', leftPublicByUpgrade: '2026-12-27', closedByUpgrade: null, closedByUpgradeDone: false,
  }, stranger.pubkey);
  assert.match(pubDated, /Open to anyone with the address\./);
  assert.match(pubDated, /The update of 2026-12-27 left it that way\./);
  assert.match(pubDated, /If its owner has since closed it in the brain's own settings, that setting wins\./);

  const pubUndated = renderBrainRowFromPage(js, {
    slug: 'two', ownerPubkey: owner.pubkey, ownerLabel: 'Ana', status: 'running', url: 'https://two.launcher.test',
    readAccess: 'public', leftPublicByUpgrade: null, closedByUpgrade: null, closedByUpgradeDone: false,
  }, owner.pubkey);
  assert.match(pubUndated, /Open to anyone with the address\./);
  assert.doesNotMatch(pubUndated, /left it that way/);
  assert.match(pubUndated, /If its owner has since closed it in the brain's own settings, that setting wins\./);

  const freshPrivate = renderBrainRowFromPage(js, {
    slug: 'three', ownerPubkey: owner.pubkey, ownerLabel: 'Ana', status: 'running', url: 'https://three.launcher.test',
    readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: null, closedByUpgradeDone: false,
  }, owner.pubkey);
  assert.doesNotMatch(freshPrivate, /Open to anyone|private/i);
}));

test('before its own update a closed brain\'s row says that it will be set to private at its next update', async () => withServer(async ({ call }) => {
  const js = (await call('GET', '/page.js')).text;
  const rowText = renderBrainRowFromPage(js, {
    slug: 'one', ownerPubkey: owner.pubkey, ownerLabel: 'Ana', status: 'running', url: 'https://one.launcher.test',
    readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27', closedByUpgradeDone: false,
  }, stranger.pubkey);
  assert.match(rowText, /This brain will be set to private at its next update\./);
  assert.doesNotMatch(rowText, /The update of 2026-12-27 set it to private/);
}));

test('a failed marked brain\'s row says it becomes private when started again with Retry', async () => withServer(async ({ call }) => {
  const js = (await call('GET', '/page.js')).text;
  const rowText = renderBrainRowFromPage(js, {
    slug: 'one', ownerPubkey: owner.pubkey, ownerLabel: 'Ana', status: 'failed', url: 'https://one.launcher.test',
    readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27', closedByUpgradeDone: false,
  }, stranger.pubkey);
  assert.match(rowText, /This brain will be set to private when it is started again with Retry\./);
  assert.doesNotMatch(rowText, /at its next update/);
  assert.doesNotMatch(rowText, /The update of 2026-12-27 set it to private/);
}));

test('a stopped marked brain\'s row says it becomes private when it is restored', async () => withServer(async ({ call }) => {
  const js = (await call('GET', '/page.js')).text;
  const rowText = renderBrainRowFromPage(js, {
    slug: 'one', ownerPubkey: owner.pubkey, ownerLabel: 'Ana', status: 'stopped', url: 'https://one.launcher.test',
    readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27', closedByUpgradeDone: false,
  }, stranger.pubkey);
  assert.match(rowText, /This brain will be set to private when it is restored\./);
  assert.doesNotMatch(rowText, /Retry|at its next update|The update of 2026-12-27 set it to private/);
}));

test('after its own update a closed brain\'s row says that the update set it to private', async () => withServer(async ({ call }) => {
  const js = (await call('GET', '/page.js')).text;
  const rowText = renderBrainRowFromPage(js, {
    slug: 'one', ownerPubkey: owner.pubkey, ownerLabel: 'Ana', status: 'running', url: 'https://one.launcher.test',
    readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27', closedByUpgradeDone: true,
  }, stranger.pubkey);
  assert.match(rowText, /The update of 2026-12-27 set it to private\. Its owner can change that in the brain's own settings\./);
  assert.doesNotMatch(rowText, /will be set to private/);
}));
