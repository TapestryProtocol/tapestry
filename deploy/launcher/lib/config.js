'use strict';
const fs = require('node:fs');
const path = require('node:path');

const DEFAULTS = Object.freeze({
  baseDomain: 'tapestry.ninja',
  image: 'ghcr.io/tapestryprotocol/tapestry',
  searchImage: 'ghcr.io/tapestryprotocol/tapestry-nostr-search',
  imageTag: 'dogfood',
  maxBrainsPerOwner: 3,
  maxBrainsTotal: 3,
  minFreeDiskGb: 10,
  graceDays: 7,
  // Measured, not guessed: see "Memory" in deploy/RUNBOOK.md. A 768 MB heap under the 2 GB limit got Neo4j killed.
  neo4jHeapMb: 512,
  neo4jCacheMb: 256,
  neo4jTxMaxMb: 256,
  // A first launch's firmware install took 487 seconds on the 8 GB droplet. A roll waits as long, since a new firmware
  // version reinstalls.
  readyTimeoutSeconds: 900,
  readyPollSeconds: 5,
});

function load(configDir) {
  const allowlist = JSON.parse(fs.readFileSync(path.join(configDir, 'allowlist.json'), 'utf8'));
  if (!Array.isArray(allowlist)) throw new Error('allowlist.json must be an array of { pubkey, label }');
  for (const entry of allowlist) {
    if (!/^[0-9a-f]{64}$/.test(entry.pubkey)) throw new Error(`allowlist.json: a pubkey must be 64 hex characters, not "${entry.pubkey}"`);
  }
  const overrides = JSON.parse(fs.readFileSync(path.join(configDir, 'launcher.json'), 'utf8'));
  if (overrides === null || typeof overrides !== 'object' || Array.isArray(overrides)) {
    throw new Error(`launcher.json must be a JSON object, not ${describeType(overrides)}`);
  }
  const merged = { ...DEFAULTS, ...overrides, allowlist };
  return { ...merged, baseUrl: merged.baseUrl ?? `https://${merged.baseDomain}` };
}

function describeType(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function keepPublicAtUpgradeList(cfg, log = console.log) {
  if (!cfg || !Object.prototype.hasOwnProperty.call(cfg, 'keepPublicAtUpgrade') || cfg.keepPublicAtUpgrade === undefined) {
    throw new Error('keepPublicAtUpgrade is not set in launcher.json; set it to the list of brain names to keep open, or [] to keep none');
  }
  const raw = cfg.keepPublicAtUpgrade;
  if (!Array.isArray(raw)) {
    throw new Error(`keepPublicAtUpgrade must be an array of strings, not ${describeType(raw)}`);
  }
  for (let i = 0; i < raw.length; i++) {
    if (typeof raw[i] !== 'string') {
      throw new Error(`keepPublicAtUpgrade[${i}] must be a string, not ${describeType(raw[i])}`);
    }
  }
  if (raw.length === 0) {
    log('[launcher] keepPublicAtUpgrade is empty; no existing brain will be kept open');
    return [];
  }
  return raw.slice();
}

/** Editing these files is a root job. The launcher reads them at start and on SIGHUP. */
function createConfig({ configDir, log = console.log }) {
  let current = load(configDir);
  return {
    current: () => current,
    isAllowed: (pubkey) => current.allowlist.some((a) => a.pubkey === pubkey),
    reload() {
      try {
        current = load(configDir);
        log('[launcher] config reloaded');
      } catch (err) {
        log(`[launcher] config not reloaded, keeping the last good one: ${err.message}`);
      }
    },
  };
}

module.exports = { createConfig, keepPublicAtUpgradeList };
