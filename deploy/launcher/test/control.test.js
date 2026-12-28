'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createControlHandler } = require('../lib/control');
const { tempDir } = require('./helpers');

const CLI = path.join(__dirname, '../cli.js');

function fakeBrains(overrides = {}) {
  const calls = [];
  return {
    calls,
    roll: async (tag, say) => { calls.push(['roll', tag]); say('updating one'); return { ok: true, rolled: ['one'] }; },
    reap: async () => { calls.push(['reap']); return ['old']; },
    reconcile: async () => { calls.push(['reconcile']); },
    list: () => [{ slug: 'one', status: 'running', ownerLabel: 'Ana', url: 'https://one.test', reapAfter: null }],
    ...overrides,
  };
}

async function withControl(brains, fn) {
  const socket = path.join(tempDir(), 'control.sock');
  const server = http.createServer(createControlHandler({ brains, log: () => {} }));
  await new Promise((r) => server.listen(socket, r));
  try {
    await fn(socket);
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
}

function cli(socket, ...args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [CLI, ...args], { env: { ...process.env, LAUNCHER_CONTROL_SOCKET: socket } });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('close', (code) => resolve({ code, out }));
  });
}

test('roll reaches the service, prints its progress, and exits 0', async () => {
  const brains = fakeBrains();
  await withControl(brains, async (socket) => {
    const r = await cli(socket, 'roll', 'sha-abc');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /updating one/);
    assert.deepEqual(brains.calls, [['roll', 'sha-abc']]);
  });
});

test('roll with no tag uses dogfood', async () => {
  const brains = fakeBrains();
  await withControl(brains, async (socket) => {
    await cli(socket, 'roll');
    assert.deepEqual(brains.calls, [['roll', 'dogfood']]);
  });
});

test('a roll that stopped on a brain exits non-zero, naming it', async () => {
  const brains = fakeBrains({ roll: async () => ({ ok: false, failed: 'two', rolled: ['one'] }) });
  await withControl(brains, async (socket) => {
    const r = await cli(socket, 'roll');
    assert.notEqual(r.code, 0);
    assert.match(r.out, /two/);
  });
});

test('a roll that blows up exits non-zero', async () => {
  const brains = fakeBrains({ roll: async () => { throw new Error('boom'); } });
  await withControl(brains, async (socket) => {
    assert.notEqual((await cli(socket, 'roll')).code, 0);
  });
});

test('reap and reconcile reach the service', async () => {
  const brains = fakeBrains();
  await withControl(brains, async (socket) => {
    const reap = await cli(socket, 'reap');
    assert.equal(reap.code, 0, reap.out);
    assert.match(reap.out, /old/);
    assert.equal((await cli(socket, 'reconcile')).code, 0);
    assert.deepEqual(brains.calls, [['reap'], ['reconcile']]);
  });
});

test('list prints the brains', async () => {
  await withControl(fakeBrains(), async (socket) => {
    const r = await cli(socket, 'list');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /one\s+running\s+Ana/);
  });
});

test('list prints the build each brain runs, short, and when it moved onto it', async () => {
  const list = () => [
    { slug: 'one', status: 'running', ownerLabel: 'Ana', url: 'https://one.test', build: '0b87cc21e9a1f2b3c4d5', updatedAt: '2026-12-05T09:03:00.000Z', readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: null },
    { slug: 'two', status: 'running', ownerLabel: 'Bo', url: 'https://two.test', build: null, updatedAt: null, readAccess: null, leftPublicByUpgrade: null, closedByUpgrade: null },
  ];
  await withControl(fakeBrains({ list }), async (socket) => {
    const r = await cli(socket, 'list');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /^one\s+running\s+Ana\s+https:\/\/one\.test\s+0b87cc21e\s+2026-12-05T09:03:00\.000Z\s+private$/m);
    assert.match(r.out, /^two\s+running\s+Bo\s+https:\/\/two\.test\s+-\s+-\s+-$/m);
  });
});

test('the list\'s last column says it, with the date', async () => {
  const list = () => [
    { slug: 'a', status: 'running', ownerLabel: 'Ana', url: 'https://a.test', build: null, updatedAt: null, readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: null, closedByUpgradeDone: false },
    { slug: 'b', status: 'running', ownerLabel: 'Ana', url: 'https://b.test', build: null, updatedAt: null, readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27', closedByUpgradeDone: true },
    { slug: 'b2', status: 'running', ownerLabel: 'Ana', url: 'https://b2.test', build: null, updatedAt: null, readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27', closedByUpgradeDone: false },
    { slug: 'b3', status: 'failed', ownerLabel: 'Ana', url: 'https://b3.test', build: null, updatedAt: null, readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27', closedByUpgradeDone: false },
    { slug: 'b4', status: 'failed', ownerLabel: 'Ana', url: 'https://b4.test', build: null, updatedAt: null, readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27', closedByUpgradeDone: true },
    { slug: 'c', status: 'running', ownerLabel: 'Ana', url: 'https://c.test', build: null, updatedAt: null, readAccess: 'public', leftPublicByUpgrade: null, closedByUpgrade: null, closedByUpgradeDone: false },
    { slug: 'd', status: 'running', ownerLabel: 'Ana', url: 'https://d.test', build: null, updatedAt: null, readAccess: 'public', leftPublicByUpgrade: '2026-12-27', closedByUpgrade: null, closedByUpgradeDone: false },
    { slug: 'e', status: 'running', ownerLabel: 'Ana', url: 'https://e.test', build: null, updatedAt: null, readAccess: null, leftPublicByUpgrade: null, closedByUpgrade: null, closedByUpgradeDone: false },
  ];
  await withControl(fakeBrains({ list }), async (socket) => {
    const r = await cli(socket, 'list');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /^a\s+.*  private$/m);
    assert.match(r.out, /^b\s+.*  private, closed by the update of 2026-12-27$/m);
    assert.match(r.out, /^b2\s+.*  private, marked 2026-12-27, not closed yet$/m);
    assert.match(r.out, /^b3\s+.*  private, marked 2026-12-27, not confirmed closed$/m);
    assert.match(r.out, /^b4\s+.*  private, closed by the update of 2026-12-27$/m);
    assert.match(r.out, /^c\s+.*  public$/m);
    assert.match(r.out, /^d\s+.*  public, left by the update of 2026-12-27$/m);
    assert.match(r.out, /^e\s+.*  -$/m);
  });
});

test('#10: list names the firmware of a v2 brain, and leaves a v1 brain\'s line as it was', async () => {
  const brain = { status: 'running', ownerLabel: 'Ana', url: 'https://x.test', build: null, updatedAt: null, readAccess: 'private' };
  const list = () => [{ ...brain, slug: 'one', firmware: 'v1' }, { ...brain, slug: 'two', firmware: 'v2' }];
  await withControl(fakeBrains({ list }), async (socket) => {
    const r = await cli(socket, 'list');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /^one  .*  private$/m);
    assert.match(r.out, /^two  .*  private  firmware v2$/m);
  });
});

test('the update names the brains closed and the brains left open, also when it stops early or its pull fails', async () => {
  const { createBrains } = require('../lib/brains');
  const { createRegistry } = require('../lib/registry');
  const { createQueue } = require('../lib/queue');

  function makeScenario({ failOn, records } = {}) {
    const regFile = path.join(tempDir(), 'registry.json');
    const registry = createRegistry({ file: regFile });
    const list = records || [
      { slug: 'one', status: 'running', startedReadAccess: null, choices: { readAccess: 'public', leftPublicByUpgrade: '2026-12-27', closedByUpgrade: null, publishLocalOnly: 'true', firmware: 'v1' } },
      { slug: 'two', status: 'running', startedReadAccess: null, choices: { readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27', publishLocalOnly: 'true', firmware: 'v1' } },
      { slug: 'three', status: 'running', startedReadAccess: null, choices: { readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27', publishLocalOnly: 'true', firmware: 'v1' } },
    ];
    for (const item of list) {
      registry.add({
        slug: item.slug, ownerPubkey: 'a'.repeat(64), status: item.status, imageTag: 'dogfood',
        createdAt: 't', destroyedAt: item.status === 'stopped' || item.status === 'destroyed' ? 't' : null,
        reapAfter: item.status === 'stopped' ? '2099-01-01T00:00:00.000Z' : null,
        lastError: null, everRunning: item.status !== 'creating',
        startedReadAccess: item.startedReadAccess ?? null,
        choices: item.choices,
      });
    }
    const backend = {
      restore: async ({ slug }) => { if (failOn === slug) throw new Error('boom'); },
      pullImages: async () => { if (failOn === 'pull') throw new Error('pull boom'); },
      containerId: async () => 'cid',
      imageBuild: async () => '0123456789abcdef',
      ensureUp: async () => {},
      readLog: () => '',
      readPassword: () => '',
      readPublishLocalOnly: () => null,
      readReadAccess: async () => ({ ok: false, reason: 'no answer' }),
    };
    const brains = createBrains({
      registry, backend, queue: createQueue(),
      getConfig: () => ({ baseDomain: 'tapestry.test', imageTag: 'dogfood', graceDays: 7, maxBrainsPerOwner: 10, maxBrainsTotal: 10, minFreeDiskGb: 1, allowlist: [] }),
      freeDiskGb: async () => 100,
      log: () => {},
    });
    return { brains, registry };
  }

  const markLinesOf = (out) => out.trim().split('\n').filter((l) => /^(left public by upgrade:|closed by upgrade:|marked private,)/.test(l));

  // Case 1: pull fails — running marked brains are still open until their next update, failed ones not confirmed closed.
  const priv = { readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27', publishLocalOnly: 'true', firmware: 'v1' };
  const pub = { readAccess: 'public', leftPublicByUpgrade: '2026-12-27', closedByUpgrade: null, publishLocalOnly: 'true', firmware: 'v1' };
  const pullFail = makeScenario({
    failOn: 'pull',
    records: [
      { slug: 'open1', status: 'running', startedReadAccess: null, choices: pub },
      { slug: 'one', status: 'running', startedReadAccess: null, choices: priv },
      { slug: 'f', status: 'failed', startedReadAccess: null, choices: priv },
    ],
  });
  await withControl(pullFail.brains, async (socket) => {
    const r = await cli(socket, 'roll', 'dogfood');
    assert.notEqual(r.code, 0, r.out);
    assert.deepEqual(markLinesOf(r.out), [
      'left public by upgrade: open1',
      'marked private, still open until its next update: one',
      'marked private, not confirmed closed until it is started again with Retry: f',
    ], r.out);
  });

  // Case 2: stop in the middle with one brain of each kind (a closed-then-failed brain stays closed, destroyed omitted).
  const mixed = makeScenario({
    failOn: 'fails-now',
    records: [
      { slug: 'kept', status: 'running', choices: pub },
      { slug: 'done-a', status: 'running', choices: priv },
      { slug: 'done-b', status: 'running', choices: priv },
      { slug: 'fails-now', status: 'running', choices: priv },
      { slug: 'not-reached', status: 'running', choices: priv },
      { slug: 'already-failed', status: 'failed', choices: priv },
      { slug: 'closed-then-failed', status: 'failed', startedReadAccess: 'private', choices: priv },
      { slug: 'stopped-one', status: 'stopped', choices: priv },
      { slug: 'creating-one', status: 'creating', choices: priv },
      { slug: 'gone', status: 'destroyed', choices: priv },
    ],
  });
  await withControl(mixed.brains, async (socket) => {
    const r = await cli(socket, 'roll', 'dogfood');
    assert.notEqual(r.code, 0, r.out);
    assert.deepEqual(markLinesOf(r.out), [
      'left public by upgrade: kept',
      'closed by upgrade: done-a, done-b, closed-then-failed',
      'marked private, still open until its next update: not-reached',
      'marked private, not confirmed closed until it is started again with Retry: fails-now, already-failed',
      'marked private, not running: stopped-one, creating-one',
    ], r.out);
    assert.doesNotMatch(r.out, /\bgone\b/);
  });

  // Case 3: pre-existing failed brain stays failed and not confirmed closed after a clean update.
  const withFailed = makeScenario({
    records: [
      { slug: 'ok-one', status: 'running', choices: priv },
      { slug: 'was-failed', status: 'failed', choices: priv },
    ],
  });
  await withControl(withFailed.brains, async (socket) => {
    const r = await cli(socket, 'roll', 'dogfood');
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(markLinesOf(r.out), [
      'closed by upgrade: ok-one',
      'marked private, not confirmed closed until it is started again with Retry: was-failed',
    ], r.out);
    const listOut = await cli(socket, 'list');
    assert.match(listOut.out, /^was-failed\s+failed\s+.*  private, marked 2026-12-27, not confirmed closed$/m);
    assert.match(listOut.out, /^ok-one\s+running\s+.*  private, closed by the update of 2026-12-27$/m);
  });

  // No marked brains -> prints nothing about marks.
  const regFile = path.join(tempDir(), 'registry.json');
  const registry = createRegistry({ file: regFile });
  registry.add({
    slug: 'fresh', ownerPubkey: 'a'.repeat(64), status: 'running', imageTag: 'dogfood',
    createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true,
    choices: { readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: null, publishLocalOnly: 'true', firmware: 'v1' },
  });
  const plain = createBrains({
    registry,
    backend: {
      restore: async () => {},
      pullImages: async () => {},
      containerId: async () => 'c',
      imageBuild: async () => null,
      readReadAccess: async () => ({ ok: true, mode: 'private', source: 'owner' }),
    },
    queue: createQueue(),
    getConfig: () => ({ baseDomain: 'tapestry.test', imageTag: 'dogfood', allowlist: [] }),
    freeDiskGb: async () => 100,
    log: () => {},
  });
  await withControl(plain, async (socket) => {
    const r = await cli(socket, 'roll', 'dogfood');
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(markLinesOf(r.out), []);
  });
});

test('no answer stops nothing, and the output names each difference and each silence', async () => {
  const { createBrains } = require('../lib/brains');
  const { createRegistry } = require('../lib/registry');
  const { createQueue } = require('../lib/queue');

  function make(failOn) {
    const registry = createRegistry({ file: path.join(tempDir(), 'registry.json') });
    for (const [slug, mode] of [['diff', 'private'], ['silent', 'public'], ['stop', 'private']]) {
      registry.add({
        slug, ownerPubkey: 'a'.repeat(64), status: 'running', imageTag: 'dogfood',
        createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true,
        choices: { readAccess: mode, leftPublicByUpgrade: null, closedByUpgrade: null, publishLocalOnly: 'true', firmware: 'v1' },
      });
    }
    const backend = {
      restore: async ({ slug }) => { if (failOn === slug) throw new Error('boom'); },
      pullImages: async () => {},
      containerId: async () => 'cid',
      imageBuild: async () => '0123456789abcdef',
      readReadAccess: async (slug) => {
        if (slug === 'diff') return { ok: true, mode: 'public', source: 'default' };
        if (slug === 'silent') return { ok: false, reason: 'no answer' };
        return { ok: true, mode: 'private', source: 'owner' };
      },
    };
    return {
      registry,
      brains: createBrains({
        registry, backend, queue: createQueue(),
        getConfig: () => ({ baseDomain: 'tapestry.test', imageTag: 'dogfood', allowlist: [] }),
        freeDiskGb: async () => 100,
        log: () => {},
      }),
    };
  }

  const whole = make(null);
  await withControl(whole.brains, async (socket) => {
    const r = await cli(socket, 'roll', 'dogfood');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /diff.*public.*default.*private/i);
    assert.match(r.out, /read access unanswered: silent/);
    assert.equal(whole.registry.find('diff').choices.readAccess, 'private');
    assert.equal(whole.registry.find('silent').choices.readAccess, 'public');
  });

  const stopped = make('stop');
  await withControl(stopped.brains, async (socket) => {
    const r = await cli(socket, 'roll', 'dogfood');
    assert.notEqual(r.code, 0);
    assert.match(r.out, /read access unanswered: silent/);
  });
});

test('an update that records an owner\'s choice names the brain and the choice in its output', async () => {
  const { createBrains } = require('../lib/brains');
  const { createRegistry } = require('../lib/registry');
  const { createQueue } = require('../lib/queue');
  const registry = createRegistry({ file: path.join(tempDir(), 'registry.json') });
  const answers = { opened: 'public', closed: 'private', same: 'private' };
  for (const [slug, mode] of [['opened', 'private'], ['closed', 'public'], ['same', 'private']]) {
    registry.add({
      slug, ownerPubkey: 'a'.repeat(64), status: 'running', imageTag: 'dogfood',
      createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true,
      choices: { readAccess: mode, leftPublicByUpgrade: null, closedByUpgrade: null, publishLocalOnly: 'true', firmware: 'v1' },
    });
  }
  const brains = createBrains({
    registry,
    backend: {
      restore: async () => {},
      pullImages: async () => {},
      containerId: async () => 'cid',
      imageBuild: async () => '0123456789abcdef',
      readReadAccess: async (slug) => ({ ok: true, mode: answers[slug], source: 'owner' }),
    },
    queue: createQueue(),
    getConfig: () => ({ baseDomain: 'tapestry.test', imageTag: 'dogfood', allowlist: [] }),
    freeDiskGb: async () => 100,
    log: () => {},
  });
  await withControl(brains, async (socket) => {
    const r = await cli(socket, 'roll', 'dogfood');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /opened: recorded the owner's choice, public \(the record said private\)/);
    assert.match(r.out, /closed: recorded the owner's choice, private \(the record said public\)/);
    assert.doesNotMatch(r.out, /same: recorded/);
  });
});

function startRealServer({ launcherJson = '{}', registryRecords = [], readonlyRegistry = false } = {}) {
  const fs = require('node:fs');
  const launcherDir = tempDir('launcher-srv-');
  const brainsDir = tempDir('brains-srv-');
  const binDir = tempDir('bin-srv-');
  const socket = path.join(tempDir('sock-srv-'), 'control.sock');
  fs.mkdirSync(path.join(launcherDir, 'config'), { recursive: true });
  fs.writeFileSync(path.join(launcherDir, 'config/allowlist.json'), JSON.stringify([{ pubkey: 'a'.repeat(64), label: 'Ana' }]));
  fs.writeFileSync(path.join(launcherDir, 'config/launcher.json'), launcherJson);
  const regFile = path.join(launcherDir, 'registry.json');
  if (registryRecords.length) {
    fs.writeFileSync(regFile, JSON.stringify({ brains: registryRecords }, null, 2));
  }
  fs.writeFileSync(path.join(binDir, 'docker'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  if (readonlyRegistry) fs.chmodSync(launcherDir, 0o555);
  const serverPath = path.join(__dirname, '../server.js');
  const child = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env,
      LAUNCHER_DIR: launcherDir,
      BRAINS_DIR: brainsDir,
      LAUNCHER_CONTROL_SOCKET: socket,
      PORT: '0',
      PATH: `${binDir}:${process.env.PATH}`,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (d) => { output += d; });
  child.stderr.on('data', (d) => { output += d; });
  const wait = async () => {
    const deadline = Date.now() + 4000;
    while (Date.now() < deadline) {
      if (child.exitCode !== null) return { exited: true, code: child.exitCode, output };
      if (output.includes('control socket at')) return { exited: false, output };
      await new Promise((r) => setTimeout(r, 25));
    }
    return { exited: false, timeout: true, output };
  };
  const cleanup = () => {
    if (readonlyRegistry) {
      try { fs.chmodSync(launcherDir, 0o755); } catch {}
    }
    if (child.exitCode === null) child.kill('SIGTERM');
    return new Promise((resolve) => {
      if (child.exitCode !== null) resolve();
      else child.once('close', resolve);
    });
  };
  return { child, socket, regFile, wait, cleanup };
}

test('in the real server, the marks are on disk before the control socket answers', async () => {
  const fs = require('node:fs');
  const old = {
    slug: 'one', ownerPubkey: 'a'.repeat(64), status: 'stopped', imageTag: 'dogfood',
    createdAt: 't', destroyedAt: 't', reapAfter: '2099-01-01T00:00:00.000Z', lastError: null, everRunning: true,
  };
  const srv = startRealServer({ launcherJson: JSON.stringify({ keepPublicAtUpgrade: [] }), registryRecords: [old] });
  try {
    const st = await srv.wait();
    assert.equal(st.exited, false, st.output);
    const r = await cli(srv.socket, 'list');
    assert.equal(r.code, 0, r.out);
    const saved = JSON.parse(fs.readFileSync(srv.regFile, 'utf8')).brains[0];
    assert.equal(saved.choices.readAccess, 'private');
    assert.match(saved.choices.closedByUpgrade, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(saved.choices.leftPublicByUpgrade, null);
    assert.equal(saved.choices.publishLocalOnly, 'true');
    assert.equal(saved.choices.firmware, 'v1');
  } finally {
    await srv.cleanup();
  }
});

test('with a registry it can\'t write, the launcher exits and answers nothing', async () => {
  const old = {
    slug: 'one', ownerPubkey: 'a'.repeat(64), status: 'stopped', imageTag: 'dogfood',
    createdAt: 't', destroyedAt: 't', reapAfter: '2099-01-01T00:00:00.000Z', lastError: null, everRunning: true,
  };
  const srv = startRealServer({ launcherJson: JSON.stringify({ keepPublicAtUpgrade: [] }), registryRecords: [old], readonlyRegistry: true });
  try {
    const st = await srv.wait();
    assert.equal(st.exited, true, `expected launcher to exit: ${st.output}`);
    assert.notEqual(st.code, 0);
    assert.doesNotMatch(st.output, /^\s+at /m, `expected no stack trace: ${st.output}`);
    const r = await cli(srv.socket, 'list');
    assert.notEqual(r.code, 0);
  } finally {
    await srv.cleanup();
  }
});

test('a launcher.json that can\'t be read stops the launcher, and nothing is marked', async () => {
  const fs = require('node:fs');
  const old = {
    slug: 'one', ownerPubkey: 'a'.repeat(64), status: 'stopped', imageTag: 'dogfood',
    createdAt: 't', destroyedAt: 't', reapAfter: '2099-01-01T00:00:00.000Z', lastError: null, everRunning: true,
  };
  for (const [label, json] of [
    ['invalid JSON', '{ not json'],
    ['BOM prefix', '\uFEFF{}'],
    ['null file', 'null'],
    ['array file', '["one"]'],
    ['string file', '"one"'],
    ['missing key', '{}'],
    ['misspelled key', '{"keepPublic":["one"]}'],
    ['wrong-case key', '{"KeepPublicAtUpgrade":["one"]}'],
    ['wrong list type', JSON.stringify({ keepPublicAtUpgrade: 'one' })],
    ['unknown brain name', JSON.stringify({ keepPublicAtUpgrade: ['missing'] })],
  ]) {
    const srv = startRealServer({ launcherJson: json, registryRecords: [old] });
    try {
      const st = await srv.wait();
      assert.equal(st.exited, true, `${label}: expected launcher to exit: ${st.output}`);
      assert.notEqual(st.code, 0, label);
      assert.doesNotMatch(st.output, /^\s+at /m, `${label}: expected no stack trace: ${st.output}`);
      const r = await cli(srv.socket, 'list');
      assert.notEqual(r.code, 0, label);
      const saved = JSON.parse(fs.readFileSync(srv.regFile, 'utf8')).brains[0];
      assert.equal(saved.choices, undefined, `${label}: nothing must be marked`);
    } finally {
      await srv.cleanup();
    }
  }
});

test('an unknown command prints usage and exits non-zero', async () => {
  await withControl(fakeBrains(), async (socket) => {
    const r = await cli(socket, 'nope');
    assert.notEqual(r.code, 0);
    assert.match(r.out, /roll.*reap.*reconcile.*list/);
  });
});

test('a connection dropped partway exits non-zero, so a crash mid-roll never reads as success', async () => {
  const socket = path.join(tempDir(), 'dropping.sock');
  const server = http.createServer((req, res) => {
    res.writeHead(200);
    res.write('updating one\n');
    setTimeout(() => res.destroy(), 20);
  });
  await new Promise((r) => server.listen(socket, r));
  try {
    const r = await cli(socket, 'roll');
    assert.notEqual(r.code, 0, r.out);
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
});

test('a launcher that is not running is a clear error', async () => {
  const r = await cli(path.join(tempDir(), 'nothing.sock'), 'list');
  assert.notEqual(r.code, 0);
  assert.match(r.out, /launcher/i);
});
