'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createConfig, keepPublicAtUpgradeList } = require('../lib/config');
const { tempDir } = require('./helpers');

const A = 'a'.repeat(64);

function dir({ allowlist = [{ pubkey: A, label: 'Ana' }], launcher = {} } = {}) {
  const d = tempDir();
  fs.writeFileSync(path.join(d, 'allowlist.json'), JSON.stringify(allowlist));
  fs.writeFileSync(path.join(d, 'launcher.json'), JSON.stringify(launcher));
  return d;
}

test('reads the allowlist and fills in defaults', () => {
  const c = createConfig({ configDir: dir() }).current();
  assert.deepEqual(c.allowlist, [{ pubkey: A, label: 'Ana' }]);
  assert.equal(c.baseDomain, 'tapestry.ninja');
  assert.equal(c.imageTag, 'dogfood');
  assert.equal(c.image, 'ghcr.io/tapestryprotocol/tapestry');
  assert.equal(c.searchImage, 'ghcr.io/tapestryprotocol/tapestry-nostr-search');
  assert.equal(c.maxBrainsPerOwner, 3);
  assert.equal(c.maxBrainsTotal, 3);
  assert.equal(c.minFreeDiskGb, 10);
  assert.equal(c.graceDays, 7);
  assert.equal(c.neo4jHeapMb, 512);
  assert.equal(c.neo4jCacheMb, 256);
  assert.equal(c.neo4jTxMaxMb, 256);
  assert.equal(c.readyTimeoutSeconds, 900);
  assert.equal(c.readyPollSeconds, 5);
});

test('launcher.json overrides the defaults', () => {
  const c = createConfig({ configDir: dir({ launcher: { maxBrainsTotal: 7, baseDomain: 'x.test' } }) }).current();
  assert.equal(c.maxBrainsTotal, 7);
  assert.equal(c.baseDomain, 'x.test');
  assert.equal(c.baseUrl, 'https://x.test');
});

test('refuses to start on a bad allowlist', () => {
  assert.throws(() => createConfig({ configDir: dir({ allowlist: [{ pubkey: 'npub1nothex', label: 'x' }] }) }), /hex/);
  assert.throws(() => createConfig({ configDir: dir({ allowlist: { pubkey: A } }) }), /array/);
});

test('reload picks up an edited file', () => {
  const d = dir();
  const config = createConfig({ configDir: d });
  fs.writeFileSync(path.join(d, 'allowlist.json'), JSON.stringify([{ pubkey: 'b'.repeat(64), label: 'Bo' }]));
  config.reload();
  assert.equal(config.current().allowlist[0].label, 'Bo');
});

test('a reload onto a broken file keeps the last good config', () => {
  const d = dir();
  const config = createConfig({ configDir: d, log: () => {} });
  fs.writeFileSync(path.join(d, 'allowlist.json'), '{ broken');
  config.reload();
  assert.equal(config.current().allowlist[0].label, 'Ana');
});

test('isAllowed checks the list', () => {
  const config = createConfig({ configDir: dir() });
  assert.equal(config.isAllowed(A), true);
  assert.equal(config.isAllowed('b'.repeat(64)), false);
});

test('an empty list keeps no brain open and logs it; a missing or invalid list or non-object launcher.json throws', () => {
  const logs = [];
  const list = keepPublicAtUpgradeList(createConfig({ configDir: dir({ launcher: { keepPublicAtUpgrade: [] } }) }).current(), (m) => logs.push(m));
  assert.deepEqual(list, []);
  assert.ok(logs.some((l) => /empty/i.test(l)), `empty: expected /empty/i in ${JSON.stringify(logs)}`);

  const badCases = [
    ['missing', {}, /keepPublicAtUpgrade.*not set.*\[\]/i],
    ['string', { keepPublicAtUpgrade: 'one' }, /keepPublicAtUpgrade.*string/i],
    ['number', { keepPublicAtUpgrade: 42 }, /keepPublicAtUpgrade.*number/i],
    ['null', { keepPublicAtUpgrade: null }, /keepPublicAtUpgrade.*null/i],
    ['object', { keepPublicAtUpgrade: { one: true } }, /keepPublicAtUpgrade.*object/i],
    ['mixed array', { keepPublicAtUpgrade: ['one', 2] }, /keepPublicAtUpgrade.*number/i],
    ['nested array', { keepPublicAtUpgrade: [['one']] }, /keepPublicAtUpgrade.*array/i],
  ];
  for (const [label, launcher, pattern] of badCases) {
    assert.throws(
      () => keepPublicAtUpgradeList(createConfig({ configDir: dir({ launcher }) }).current(), () => {}),
      pattern,
      label,
    );
  }

  for (const [label, raw] of [
    ['null', 'null'],
    ['empty array', '[]'],
    ['array', '["one"]'],
    ['string', '"one"'],
    ['number', '42'],
    ['boolean', 'true'],
  ]) {
    const d = dir();
    fs.writeFileSync(path.join(d, 'launcher.json'), raw);
    assert.throws(() => createConfig({ configDir: d }), /launcher\.json.*object/i, label);
  }

  const goodDir = dir();
  const cfgReload = createConfig({ configDir: goodDir, log: () => {} });
  fs.writeFileSync(path.join(goodDir, 'launcher.json'), '[]');
  cfgReload.reload();
  assert.equal(cfgReload.current().baseDomain, 'tapestry.ninja');

  const okLogs = [];
  const cfg = createConfig({ configDir: dir({ launcher: { keepPublicAtUpgrade: ['one', 'two'] } }) });
  assert.equal(cfg.keepPublicAtUpgrade, undefined, 'unused config.keepPublicAtUpgrade method should be removed');
  const valid = keepPublicAtUpgradeList(cfg.current(), (m) => okLogs.push(m));
  assert.deepEqual(valid, ['one', 'two']);
  assert.deepEqual(okLogs, []);
});
