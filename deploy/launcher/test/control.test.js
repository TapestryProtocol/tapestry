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
    { slug: 'a', status: 'running', ownerLabel: 'Ana', url: 'https://a.test', build: null, updatedAt: null, readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: null },
    { slug: 'b', status: 'running', ownerLabel: 'Ana', url: 'https://b.test', build: null, updatedAt: null, readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27' },
    { slug: 'c', status: 'running', ownerLabel: 'Ana', url: 'https://c.test', build: null, updatedAt: null, readAccess: 'public', leftPublicByUpgrade: null, closedByUpgrade: null },
    { slug: 'd', status: 'running', ownerLabel: 'Ana', url: 'https://d.test', build: null, updatedAt: null, readAccess: 'public', leftPublicByUpgrade: '2026-12-27', closedByUpgrade: null },
    { slug: 'e', status: 'running', ownerLabel: 'Ana', url: 'https://e.test', build: null, updatedAt: null, readAccess: null, leftPublicByUpgrade: null, closedByUpgrade: null },
  ];
  await withControl(fakeBrains({ list }), async (socket) => {
    const r = await cli(socket, 'list');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /^a\s+.*  private$/m);
    assert.match(r.out, /^b\s+.*  private, closed by the update of 2026-12-27$/m);
    assert.match(r.out, /^c\s+.*  public$/m);
    assert.match(r.out, /^d\s+.*  public, left by the update of 2026-12-27$/m);
    assert.match(r.out, /^e\s+.*  -$/m);
  });
});

test('the update names the brains closed and the brains left open, also when it stops early or its pull fails', async () => {
  const { createBrains } = require('../lib/brains');
  const { createRegistry } = require('../lib/registry');
  const { createQueue } = require('../lib/queue');
  const fs = require('node:fs');

  function makeScenario({ failOn } = {}) {
    const regFile = path.join(tempDir(), 'registry.json');
    const registry = createRegistry({ file: regFile });
    const mk = (slug, choices) => registry.add({
      slug, ownerPubkey: 'a'.repeat(64), status: 'running', imageTag: 'dogfood',
      createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true, choices,
    });
    mk('one', { readAccess: 'public', leftPublicByUpgrade: '2026-12-27', closedByUpgrade: null, publishLocalOnly: 'true', firmware: 'v1' });
    mk('two', { readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27', publishLocalOnly: 'true', firmware: 'v1' });
    mk('three', { readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27', publishLocalOnly: 'true', firmware: 'v1' });
    const backend = {
      restore: async ({ slug }) => { if (failOn === slug) throw new Error('boom'); },
      pullImages: async () => { if (failOn === 'pull') throw new Error('pull boom'); },
      containerId: async () => 'cid',
      imageBuild: async () => '0123456789abcdef',
      ensureUp: async () => {},
      readLog: () => '',
      readPassword: () => '',
      readPublishLocalOnly: () => null,
    };
    const brains = createBrains({
      registry, backend, queue: createQueue(),
      getConfig: () => ({ baseDomain: 'tapestry.test', imageTag: 'dogfood', graceDays: 7, maxBrainsPerOwner: 5, maxBrainsTotal: 5, minFreeDiskGb: 1, allowlist: [] }),
      freeDiskGb: async () => 100,
      log: () => {},
    });
    return { brains, registry, regFile, fs };
  }

  for (const [label, failOn, expectOk] of [['whole', null, true], ['early stop', 'two', false], ['pull fails', 'pull', false]]) {
    const { brains } = makeScenario({ failOn });
    await withControl(brains, async (socket) => {
      const r = await cli(socket, 'roll', 'dogfood');
      assert.equal(r.code === 0, expectOk, `${label}: ${r.out}`);
      assert.match(r.out, /left public by upgrade: one/, label);
      assert.match(r.out, /closed by upgrade: two, three/, label);
    });
  }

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
    backend: { restore: async () => {}, pullImages: async () => {}, containerId: async () => 'c', imageBuild: async () => null },
    queue: createQueue(),
    getConfig: () => ({ baseDomain: 'tapestry.test', imageTag: 'dogfood', allowlist: [] }),
    freeDiskGb: async () => 100,
    log: () => {},
  });
  await withControl(plain, async (socket) => {
    const r = await cli(socket, 'roll', 'dogfood');
    assert.equal(r.code, 0, r.out);
    assert.doesNotMatch(r.out, /by upgrade/);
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
  const srv = startRealServer({ registryRecords: [old] });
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
  const srv = startRealServer({ registryRecords: [old], readonlyRegistry: true });
  try {
    const st = await srv.wait();
    assert.equal(st.exited, true, `expected launcher to exit: ${st.output}`);
    assert.notEqual(st.code, 0);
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
  const srv = startRealServer({ launcherJson: '{ not json', registryRecords: [old] });
  try {
    const st = await srv.wait();
    assert.equal(st.exited, true, `expected launcher to exit: ${st.output}`);
    assert.notEqual(st.code, 0);
    const r = await cli(srv.socket, 'list');
    assert.notEqual(r.code, 0);
    const saved = JSON.parse(fs.readFileSync(srv.regFile, 'utf8')).brains[0];
    assert.equal(saved.choices, undefined, 'nothing must be marked when launcher.json cannot be read');
  } finally {
    await srv.cleanup();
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
