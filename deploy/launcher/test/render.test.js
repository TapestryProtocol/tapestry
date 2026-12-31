'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { renderBrain, parseEnv } = require('../lib/render');
const passkeys = require('../../../src/lib/passkeys/setting');

const TEMPLATE = fs.readFileSync(path.join(__dirname, '../../templates/brain.compose.yml'), 'utf8');
const config = {
  baseDomain: 'tapestry.test', image: 'ghcr.io/example/tapestry', searchImage: 'ghcr.io/example/search',
  neo4jHeapMb: 768, neo4jCacheMb: 512, neo4jTxMaxMb: 384,
};
const owner = 'a'.repeat(64);
const DEFAULT_CHOICES = {
  readAccess: 'private',
  leftPublicByUpgrade: null,
  closedByUpgrade: null,
  publishLocalOnly: 'true',
  firmware: 'v1',
};
const render = (o = {}) => renderBrain({
  slug: 'one',
  ownerPubkey: owner,
  imageTag: 'dogfood',
  config,
  template: TEMPLATE,
  choices: DEFAULT_CHOICES,
  ...o,
});

/** Splits the template's `services:` block into { name: text }, by indentation. */
function services(yml) {
  const lines = yml.split('\n');
  const start = lines.indexOf('services:');
  const out = {};
  let name = null;
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line)) break;
    const m = line.match(/^ {2}([\w-]+):\s*$/);
    if (m) { name = m[1]; out[name] = ''; } else if (name) out[name] += `${line}\n`;
  }
  return out;
}

test('the template has the services the repo compose file has, by the same names', () => {
  assert.deepEqual(Object.keys(services(render().compose)).sort(), ['nostr-search-api', 'nostr-search-meili', 'redis', 'tapestry']);
});

test('no service publishes a port', () => {
  assert.doesNotMatch(render().compose, /^\s*ports\s*:/m);
});

test('every service has a memory limit', () => {
  for (const [name, text] of Object.entries(services(render().compose))) assert.match(text, /^ {4}mem_limit:/m, name);
});

test('only tapestry has a fixed container name', () => {
  for (const [name, text] of Object.entries(services(render().compose))) {
    if (name === 'tapestry') assert.match(text, /^ {4}container_name: brain-\$\{SLUG\}-tapestry$/m);
    else assert.doesNotMatch(text, /container_name/, name);
  }
});

test('the search services sit behind the social profile, and nothing else does', () => {
  for (const [name, text] of Object.entries(services(render().compose))) {
    if (name.startsWith('nostr-search')) assert.match(text, /^ {4}profiles: \[social\]$/m, name);
    else assert.doesNotMatch(text, /profiles:/, name);
  }
});

test('every volume is a named volume, so nothing on the host is shared', () => {
  for (const m of render().compose.matchAll(/^\s+- ([^:\s]+):\/[\w/.-]+$/gm)) {
    assert.ok(!m[1].startsWith('/') && !m[1].startsWith('.'), m[1]);
  }
});

test('redis has a named volume', () => {
  assert.match(services(render().compose).redis, /redis:\/data/);
});

test('every variable the template uses is in .env', () => {
  const { compose, envText } = render();
  const env = parseEnv(envText);
  const used = [...compose.matchAll(/\$\{(\w+)[^}]*\}/g)].map((m) => m[1]);
  assert.ok(used.length > 5);
  for (const name of used) assert.ok(name in env, `${name} is missing from .env`);
});

test('.env carries what the entrypoint reads: the three memory variables, firmware on boot, the browser link', () => {
  const env = parseEnv(render().envText);
  assert.equal(env.BRAINSTORM_NEO4J_HEAP_MB, '768');
  assert.equal(env.BRAINSTORM_NEO4J_CACHE_MB, '512');
  assert.equal(env.BRAINSTORM_NEO4J_TX_MAX_MB, '384');
  assert.equal(env.TAPESTRY_FIRMWARE_ON_BOOT, 'true');
  assert.equal(env.BRAINSTORM_PUBLISH_LOCAL_ONLY, 'true', 'a brain mirrors nothing to public relays by default');
  assert.equal(env.DOMAIN_NAME, 'one.tapestry.test');
  assert.equal(env.NEO4J_BROWSER_URL, 'https://one.tapestry.test/browser/');
  assert.equal(env.BRAINSTORM_READ_ACCESS, 'private');
  assert.equal(env.BRAINSTORM_READ_ACCESS_LEFT_PUBLIC, '');
  assert.equal(env.OWNER_PUBKEY, owner);
  assert.equal(env.ADMIN_PUBKEYS, owner, 'admins start as the owner only');
});

test('the template passes the entrypoint its variables', () => {
  const { tapestry } = services(render().compose);
  for (const v of [
    'OWNER_PUBKEY', 'ADMIN_PUBKEYS', 'NEO4J_PASSWORD', 'DOMAIN_NAME', 'NEO4J_BROWSER_URL',
    'BRAINSTORM_NEO4J_HEAP_MB', 'BRAINSTORM_NEO4J_CACHE_MB', 'BRAINSTORM_NEO4J_TX_MAX_MB',
    'TAPESTRY_FIRMWARE', 'TAPESTRY_FIRMWARE_ON_BOOT', 'BRAINSTORM_PUBLISH_LOCAL_ONLY',
    'TAPESTRY_SETUP_WARP', 'TAPESTRY_SETUP_WEFTS', 'TAPESTRY_SETUP_PACKS', 'TAPESTRY_SETUP_TEXTS',
    'BRAINSTORM_READ_ACCESS', 'BRAINSTORM_READ_ACCESS_LEFT_PUBLIC',
  ]) {
    assert.match(tapestry, new RegExp(`- ${v}=\\$\\{${v}\\}`), v);
  }
});

test('the template gives the brain\'s own jobs the app\'s port', () => {
  const { tapestry } = services(render().compose);
  assert.match(tapestry, /- TAPESTRY_API_BASE=http:\/\/127\.0\.0\.1:7778\b/);
});

test('passkeys are on for every brain, at its own address, on either firmware', () => {
  const before = { TAPESTRY_PASSKEYS: process.env.TAPESTRY_PASSKEYS, DOMAIN_NAME: process.env.DOMAIN_NAME };
  try {
    for (const firmware of ['v1', 'v2']) {
      const { compose, envText } = render({ config: { ...config, ...SETUP }, choices: { ...DEFAULT_CHOICES, firmware } });
      const [, value] = services(compose).tapestry.match(/^ {6}- TAPESTRY_PASSKEYS=(.*)$/m) || [];
      process.env.TAPESTRY_PASSKEYS = value ?? '';
      process.env.DOMAIN_NAME = parseEnv(envText).DOMAIN_NAME;
      assert.deepEqual(passkeys.problems(), [], 'the brain starts with this value');
      assert.deepEqual(passkeys.address(), { origin: 'https://one.tapestry.test', siteId: 'one.tapestry.test' }, firmware);
    }
  } finally {
    for (const [k, v] of Object.entries(before)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
});

test('the password is 32 hex characters and differs between renders', () => {
  const a = parseEnv(render().envText).NEO4J_PASSWORD;
  const b = parseEnv(render().envText).NEO4J_PASSWORD;
  assert.match(a, /^[0-9a-f]{32}$/);
  assert.notEqual(a, b);
});

test('a given password is kept, so an update does not change it', () => {
  assert.equal(parseEnv(render({ neo4jPassword: 'keep-me' }).envText).NEO4J_PASSWORD, 'keep-me');
});

// brains-launcher #2 (Loom G6.6): the brain's .env holds its publish setting (ADR brains-launcher/0002).

test('#2: the publish setting is written as the raw string it is given', () => {
  assert.equal(parseEnv(render({ choices: { ...DEFAULT_CHOICES, publishLocalOnly: 'false' } }).envText).BRAINSTORM_PUBLISH_LOCAL_ONLY, 'false');
  assert.equal(parseEnv(render({ choices: { ...DEFAULT_CHOICES, publishLocalOnly: 'TRUE' } }).envText).BRAINSTORM_PUBLISH_LOCAL_ONLY, 'TRUE',
    'an odd value is carried over as it is, so the brain reads after what it read before');
});

test('every variable the launcher writes for a brain is named in the template', () => {
  const { compose, envText } = render({
    choices: { ...DEFAULT_CHOICES, readAccess: 'public', leftPublicByUpgrade: '2026-12-27' },
  });
  const env = parseEnv(envText);
  // SLUG, IMAGE_TAG, TAPESTRY_IMAGE and SEARCH_IMAGE are used by compose headers/image lines rather than container env.
  for (const name of Object.keys(env)) {
    assert.ok(compose.includes(`\${${name}}`), `${name} written by renderBrain is not referenced in the template`);
  }
  assert.equal(env.BRAINSTORM_READ_ACCESS, 'public');
  assert.equal(env.BRAINSTORM_READ_ACCESS_LEFT_PUBLIC, '2026-12-27');
});

test('a missing or unknown read access throws before a file is written or a container touched', () => {
  assert.throws(() => render({ choices: undefined }), /choices/i);
  assert.throws(() => render({ choices: null }), /choices/i);
  for (const bad of [undefined, null, '', 'PRIVATE', 'Public', 'open', true, 1]) {
    assert.throws(() => render({ choices: { ...DEFAULT_CHOICES, readAccess: bad } }), /readAccess/i, String(bad));
  }
});

test('a publish setting that isn\'t text on one line throws before a file is written', () => {
  for (const bad of [undefined, null, true, 1, 'true\nBRAINSTORM_READ_ACCESS=public', 'false\r']) {
    assert.throws(() => render({ choices: { ...DEFAULT_CHOICES, publishLocalOnly: bad } }), /publishLocalOnly/i, JSON.stringify(bad));
  }
});

test('an invalid upgrade date throws before a file is written', () => {
  for (const bad of ['', '2026/12/27', 'yesterday', 123, '2026-12-27\nEXTRA=1']) {
    assert.throws(() => render({ choices: { ...DEFAULT_CHOICES, leftPublicByUpgrade: bad } }), /leftPublicByUpgrade/i, JSON.stringify(bad));
    assert.throws(() => render({ choices: { ...DEFAULT_CHOICES, closedByUpgrade: bad } }), /closedByUpgrade/i, JSON.stringify(bad));
  }
});

test('a record holding both upgrade dates is refused', () => {
  assert.throws(
    () => render({ choices: { ...DEFAULT_CHOICES, leftPublicByUpgrade: '2026-12-27', closedByUpgrade: '2026-12-27' } }),
    /both|leftPublicByUpgrade|closedByUpgrade/i,
  );
});

test('an upgrade date that contradicts readAccess is refused', () => {
  assert.throws(
    () => render({ choices: { ...DEFAULT_CHOICES, readAccess: 'private', leftPublicByUpgrade: '2026-12-27', closedByUpgrade: null } }),
    /leftPublicByUpgrade|private/i,
  );
  assert.throws(
    () => render({ choices: { ...DEFAULT_CHOICES, readAccess: 'public', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27' } }),
    /closedByUpgrade|public/i,
  );
});

// brains-launcher #10: a new brain on firmware v2.

const SETUP = {
  setupWarp: 'https://files.example/firmware-slim.warp',
  setupWefts: 'meaning=https://files.example/meaning.weft,json=https://files.example/json.weft',
  setupPacks: 'dogs=https://files.example/dogs.weft',
  setupTexts: 'guide=https://files.example/guide.md',
};
const FIRMWARE_LINES = /^TAPESTRY_(FIRMWARE|SETUP_).*\n/gm;

test('#10: a v2 record writes the firmware, no install at start, and the config\'s four addresses', () => {
  const { envText } = render({ config: { ...config, ...SETUP }, choices: { ...DEFAULT_CHOICES, firmware: 'v2' } });
  assert.deepEqual(envText.match(FIRMWARE_LINES).map((l) => l.trim()), [
    'TAPESTRY_FIRMWARE=v2',
    'TAPESTRY_FIRMWARE_ON_BOOT=false',
    `TAPESTRY_SETUP_WARP=${SETUP.setupWarp}`,
    `TAPESTRY_SETUP_WEFTS=${SETUP.setupWefts}`,
    `TAPESTRY_SETUP_PACKS=${SETUP.setupPacks}`,
    `TAPESTRY_SETUP_TEXTS=${SETUP.setupTexts}`,
  ]);
});

test('#10: a v1 record, or one with no firmware, writes v1, the install at start, and four empty addresses', () => {
  const { firmware, ...unmarked } = DEFAULT_CHOICES;
  for (const choices of [DEFAULT_CHOICES, unmarked]) {
    const { envText } = render({ config: { ...config, newBrainFirmware: 'v2', ...SETUP }, choices });
    assert.deepEqual(envText.match(FIRMWARE_LINES).map((l) => l.trim()), [
      'TAPESTRY_FIRMWARE=v1',
      'TAPESTRY_FIRMWARE_ON_BOOT=true',
      'TAPESTRY_SETUP_WARP=',
      'TAPESTRY_SETUP_WEFTS=',
      'TAPESTRY_SETUP_PACKS=',
      'TAPESTRY_SETUP_TEXTS=',
    ]);
  }
});

test('#10: any firmware but v1 and v2 throws before a file is written', () => {
  for (const bad of [null, '', 'V2', 'v3', 2, true, 'v2\nEXTRA=1']) {
    assert.throws(() => render({ choices: { ...DEFAULT_CHOICES, firmware: bad } }), /firmware must be/, JSON.stringify(bad));
  }
});
