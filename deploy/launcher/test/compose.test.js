'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { createComposeBackend } = require('../backends/compose');
const { parseEnv } = require('../lib/render');
const { tempDir } = require('./helpers');

const owner = 'a'.repeat(64);
const config = {
  baseDomain: 'tapestry.test', image: 'img', searchImage: 'search', imageTag: 'dogfood',
  neo4jHeapMb: 768, neo4jCacheMb: 512, neo4jTxMaxMb: 384, readyTimeoutSeconds: 0.05, readyPollSeconds: 0,
};
const DEFAULT_CHOICES = {
  readAccess: 'private',
  leftPublicByUpgrade: null,
  closedByUpgrade: null,
  publishLocalOnly: 'true',
  firmware: 'v1',
};

function setup({ ready = () => true, failOn = () => false, answer = () => '' } = {}) {
  const brainsDir = tempDir();
  const commands = [];
  const argvs = [];
  const run = async (file, args, options) => {
    const line = [file, ...args].join(' ');
    commands.push(line);
    argvs.push([file, ...args]);
    if (!options || !options.timeout) throw new Error(`no timeout on: ${line}`);
    if (line.includes('/api/ready') && !ready(line)) throw new Error('not ready');
    const failure = failOn(line);
    if (failure) throw new Error(failure === true ? `failed: ${line}` : failure);
    return { stdout: answer(line), stderr: '' };
  };
  const backend = createComposeBackend({
    brainsDir, caddyContainer: 'edge-caddy', template: 'name: brain-${SLUG}\n', getConfig: () => config, run, sleep: async () => {},
  });
  return { backend, brainsDir, commands, argvs };
}
const has = (commands, text) => commands.some((c) => c.includes(text));

test('create writes the files, starts the stack, attaches Caddy, and waits for ready', async () => {
  const { backend, brainsDir, commands } = setup();
  await backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  const dir = path.join(brainsDir, 'avi');
  assert.equal(fs.readFileSync(path.join(dir, 'docker-compose.yml'), 'utf8'), 'name: brain-${SLUG}\n');
  const env = parseEnv(fs.readFileSync(path.join(dir, '.env'), 'utf8'));
  assert.equal(env.OWNER_PUBKEY, owner);
  assert.match(env.NEO4J_PASSWORD, /^[0-9a-f]{32}$/);
  assert.equal(fs.statSync(path.join(dir, '.env')).mode & 0o777, 0o600);
  const up = commands.findIndex((c) => c.includes(' up -d'));
  const attach = commands.findIndex((c) => c === 'docker network connect brain-avi_default edge-caddy');
  const wait = commands.findIndex((c) => c.includes('docker exec brain-avi-tapestry curl -sf --max-time 30 http://localhost/api/ready'));
  assert.ok(up >= 0 && up < attach && attach < wait, commands.join('\n'));
  assert.match(commands[up], /docker compose -p brain-avi /);
  assert.match(commands[up], /--pull missing/);
});

test('the password never reaches the log', async () => {
  const { backend, brainsDir } = setup();
  await backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  const pw = parseEnv(fs.readFileSync(path.join(brainsDir, 'avi/.env'), 'utf8')).NEO4J_PASSWORD;
  assert.ok(!fs.readFileSync(path.join(brainsDir, 'avi/create.log'), 'utf8').includes(pw));
});

test('every command is written to create.log with a timestamp', async () => {
  const { backend, brainsDir } = setup();
  await backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  assert.match(fs.readFileSync(path.join(brainsDir, 'avi/create.log'), 'utf8'), /^\d{4}-\d{2}-\d{2}T.*docker compose/m);
});

test('a brain that never gets ready fails with a clear error', async () => {
  const { backend } = setup({ ready: () => false });
  await assert.rejects(backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES }), /did not get ready/);
});

test('attaching Caddy when it is already attached is fine, and any other network error is not', async () => {
  const already = setup({ failOn: (l) => l.startsWith('docker network connect') && 'endpoint already exists in network' });
  await already.backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  const broken = setup({ failOn: (l) => l.startsWith('docker network connect') && 'no such network' });
  await assert.rejects(broken.backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES }), /no such network/);
});

test('destroy detaches Caddy first, then removes containers and keeps volumes', async () => {
  const { backend, brainsDir, commands, argvs } = setup();
  await backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  commands.length = 0;
  argvs.length = 0;
  await backend.destroy('avi');
  assert.equal(commands[0], 'docker network disconnect brain-avi_default edge-caddy');
  assert.ok(commands[1].endsWith(' down'), commands[1]);
  // Whole arguments, not the joined line: the brain's folder is a temp path, and a random name such as
  // launcher-test-vQ3x9a holds "-v" (ledger 2026-11-16-launcher-volume-check-matches-temp-path).
  assert.ok(!argvs.some((a) => a.includes('-v') || a.includes('--volumes')), 'destroy must not remove volumes');
  assert.ok(fs.existsSync(path.join(brainsDir, 'avi/.env')));
});

test('destroy still goes ahead if Caddy was not attached', async () => {
  const { backend, commands } = setup({ failOn: (l) => l.startsWith('docker network disconnect') });
  fs.mkdirSync(path.join(backend.brainsDir, 'avi'));
  await backend.destroy('avi');
  assert.ok(has(commands, ' down'));
});

test('purge removes the volumes and the directory', async () => {
  const { backend, brainsDir, commands } = setup();
  await backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  commands.length = 0;
  await backend.purge('avi');
  assert.ok(has(commands, ' down -v'));
  assert.equal(fs.existsSync(path.join(brainsDir, 'avi')), false);
});

test('purge on a brain with no directory is fine', async () => {
  const { backend, commands } = setup();
  await backend.purge('avi');
  assert.deepEqual(commands.filter((c) => c.includes('down')), []);
});

test('the backend refuses a slug that could leave the brains directory', async () => {
  const { backend } = setup();
  await assert.rejects(backend.purge('../etc'), /bad slug/);
  await assert.rejects(backend.create({ slug: '../etc', ownerPubkey: owner, imageTag: 'x', choices: DEFAULT_CHOICES }), /bad slug/);
});

test('restore keeps the password, picks up the current template and image tag, and waits for ready', async () => {
  const { backend, brainsDir, commands } = setup();
  await backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  const envFile = path.join(brainsDir, 'avi/.env');
  const before = parseEnv(fs.readFileSync(envFile, 'utf8')).NEO4J_PASSWORD;
  fs.writeFileSync(path.join(brainsDir, 'avi/docker-compose.yml'), 'old');
  commands.length = 0;
  await backend.restore({ slug: 'avi', imageTag: 'sha-abc', choices: DEFAULT_CHOICES });
  const env = parseEnv(fs.readFileSync(envFile, 'utf8'));
  assert.equal(env.NEO4J_PASSWORD, before);
  assert.equal(env.IMAGE_TAG, 'sha-abc');
  assert.equal(env.OWNER_PUBKEY, owner);
  assert.equal(fs.readFileSync(path.join(brainsDir, 'avi/docker-compose.yml'), 'utf8'), 'name: brain-${SLUG}\n');
  assert.ok(has(commands, ' up -d'));
  assert.ok(has(commands, 'docker network connect'));
  assert.ok(has(commands, '/api/ready'));
});

test('restore keeps a wrong password as it is, so a broken brain stays broken and shows up', async () => {
  const { backend, brainsDir } = setup();
  await backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  const envFile = path.join(brainsDir, 'avi/.env');
  fs.writeFileSync(envFile, fs.readFileSync(envFile, 'utf8').replace(/NEO4J_PASSWORD=.*/, 'NEO4J_PASSWORD=wrong'));
  await backend.restore({ slug: 'avi', imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  assert.equal(backend.readPassword('avi'), 'wrong');
});

test('a first launch says how long the firmware takes, and a restore does not', async () => {
  const { backend } = setup();
  const created = [];
  await backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES, onPhase: (p) => created.push(p) });
  assert.match(created.at(-1), /8 to 10 minutes/);
  assert.match(created.at(-1), /close this page/);
  const restored = [];
  await backend.restore({ slug: 'avi', imageTag: 'dogfood', choices: DEFAULT_CHOICES, onPhase: (p) => restored.push(p) });
  assert.doesNotMatch(restored.at(-1), /minutes/);
});

test('ensureUp starts the stack and attaches Caddy without waiting for ready', async () => {
  const { backend, commands } = setup();
  await backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  commands.length = 0;
  await backend.ensureUp({ slug: 'avi', imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  assert.ok(has(commands, ' up -d --no-recreate'), 'it must not move a brain to a new image with no ready check');
  assert.ok(has(commands, 'docker network connect'));
  assert.ok(!has(commands, '/api/ready'));
});

test('a brain whose container is missing is started from files written from its record', async () => {
  const { backend, brainsDir, commands } = setup();
  await backend.create({ slug: 'one', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  editEnv(brainsDir, (t) => t.replace(/^BRAINSTORM_READ_ACCESS=.*\n/m, ''), 'one');
  commands.length = 0;
  let sawReadAccessAtStart = null;
  const runCheck = async (file, args, options) => {
    const line = [file, ...args].join(' ');
    commands.push(line);
    if (!options || !options.timeout) throw new Error(`no timeout on: ${line}`);
    if (line.includes(' up -d --no-recreate')) {
      sawReadAccessAtStart = parseEnv(fs.readFileSync(path.join(brainsDir, 'one/.env'), 'utf8')).BRAINSTORM_READ_ACCESS;
    }
    return { stdout: '', stderr: '' };
  };
  const checkedBackend = createComposeBackend({
    brainsDir, caddyContainer: 'edge-caddy', template: 'name: brain-${SLUG}\n', getConfig: () => config, run: runCheck, sleep: async () => {},
  });
  await checkedBackend.ensureUp({ slug: 'one', imageTag: 'dogfood', choices: { ...DEFAULT_CHOICES, readAccess: 'private' } });
  assert.equal(sawReadAccessAtStart, 'private');
  assert.ok(has(commands, ' up -d --no-recreate'));

  // A hand-edited value replaced by ensureUp is logged by variable name without its value.
  editEnv(brainsDir, (t) => t.replace('BRAINSTORM_READ_ACCESS=private', 'BRAINSTORM_READ_ACCESS=hand-ensure-val'), 'one');
  await checkedBackend.ensureUp({ slug: 'one', imageTag: 'dogfood', choices: { ...DEFAULT_CHOICES, readAccess: 'private' } });
  assert.equal(parseEnv(fs.readFileSync(path.join(brainsDir, 'one/.env'), 'utf8')).BRAINSTORM_READ_ACCESS, 'private');
  const log = fs.readFileSync(path.join(brainsDir, 'one/create.log'), 'utf8');
  assert.match(log, /replaced BRAINSTORM_READ_ACCESS in \.env from the record/);
  assert.ok(!log.includes('hand-ensure-val'), 'the log must never hold the replaced value');
});

test('bad choices on restore leave the existing files untouched', async () => {
  const { backend, brainsDir, commands } = setup();
  await backend.create({ slug: 'one', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  const envFile = path.join(brainsDir, 'one/.env');
  const composeFile = path.join(brainsDir, 'one/docker-compose.yml');
  const envBefore = fs.readFileSync(envFile, 'utf8');
  const composeBefore = fs.readFileSync(composeFile, 'utf8');
  commands.length = 0;
  await assert.rejects(
    backend.restore({ slug: 'one', imageTag: 'sha-next', choices: { ...DEFAULT_CHOICES, readAccess: 'invalid' } }),
    /readAccess/i,
  );
  assert.equal(fs.readFileSync(envFile, 'utf8'), envBefore);
  assert.equal(fs.readFileSync(composeFile, 'utf8'), composeBefore);
  assert.deepEqual(commands, []);
});

test('pullImages pulls both images at the tag', async () => {
  const { backend, commands } = setup();
  await backend.pullImages('sha-abc');
  assert.deepEqual(commands, ['docker pull img:sha-abc', 'docker pull search:sha-abc']);
});

test('containerId reads the id of the brain\'s tapestry container', async () => {
  const { backend, argvs } = setup({ answer: (line) => (line.startsWith('docker inspect') ? 'f00d1234\n' : '') });
  assert.equal(await backend.containerId('avi'), 'f00d1234');
  assert.deepEqual(argvs, [['docker', 'inspect', '--format', '{{.Id}}', 'brain-avi-tapestry']]);
});

test('containerId is null when there is no container to read', async () => {
  const { backend } = setup({ failOn: (line) => line.startsWith('docker inspect') && 'Error: No such object: brain-avi-tapestry' });
  assert.equal(await backend.containerId('avi'), null);
});

test('imageBuild reads the commit an image was built from, from its revision label', async () => {
  const sha = '0b87cc21e9a1f2b3c4d5e6f708192a3b4c5d6e7f';
  const { backend, argvs } = setup({ answer: () => `${sha}\n` });
  assert.equal(await backend.imageBuild('dogfood'), sha);
  assert.deepEqual(argvs, [['docker', 'image', 'inspect', '--format', '{{index .Config.Labels "org.opencontainers.image.revision"}}', 'img:dogfood']]);
});

test('imageBuild is null for an image with no label, and for one it cannot read', async () => {
  assert.equal(await setup({ answer: () => '<no value>\n' }).backend.imageBuild('dogfood'), null);
  assert.equal(await setup({ answer: () => '\n' }).backend.imageBuild('dogfood'), null);
  assert.equal(await setup({ failOn: () => true }).backend.imageBuild('dogfood'), null);
});

test('readLog gives the tail, and nothing when there is no log', async () => {
  const { backend, brainsDir } = setup();
  assert.equal(backend.readLog('avi'), '');
  fs.mkdirSync(path.join(brainsDir, 'avi'));
  fs.writeFileSync(path.join(brainsDir, 'avi/create.log'), Array.from({ length: 100 }, (_, i) => `line ${i}`).join('\n'));
  const tail = backend.readLog('avi');
  assert.ok(tail.includes('line 99'));
  assert.ok(!tail.includes('line 0\n'));
});

// brains-launcher #2 and #3: the registry holds each brain's choices (ADR brains-launcher/0003).

const publishSetting = (brainsDir, slug = 'avi') =>
  parseEnv(fs.readFileSync(path.join(brainsDir, slug, '.env'), 'utf8')).BRAINSTORM_PUBLISH_LOCAL_ONLY;
const editEnv = (brainsDir, edit, slug = 'avi') => {
  const envFile = path.join(brainsDir, slug, '.env');
  fs.writeFileSync(envFile, edit(fs.readFileSync(envFile, 'utf8')));
};

test('#2 AC1: create with a local-only record writes BRAINSTORM_PUBLISH_LOCAL_ONLY=true', async () => {
  const { backend, brainsDir } = setup();
  await backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  assert.equal(publishSetting(brainsDir), 'true');
});

test('#2 AC2: create told to publish outside writes BRAINSTORM_PUBLISH_LOCAL_ONLY=false', async () => {
  const { backend, brainsDir } = setup();
  await backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: { ...DEFAULT_CHOICES, publishLocalOnly: 'false' } });
  assert.equal(publishSetting(brainsDir), 'false');
});

test('#2 AC3/AC4: restore (and so every roll) keeps a brain that publishes outside publishing outside', async () => {
  const { backend, brainsDir } = setup();
  const outside = { ...DEFAULT_CHOICES, publishLocalOnly: 'false' };
  await backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: outside });
  await backend.restore({ slug: 'avi', imageTag: 'sha-abc', choices: outside });
  assert.equal(publishSetting(brainsDir), 'false');
});

test('#3: restore replaces a hand edit to .env with the record\'s value and logs the variable name only', async () => {
  const { backend, brainsDir } = setup();
  await backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  editEnv(brainsDir, (t) => t
    .replace(/BRAINSTORM_PUBLISH_LOCAL_ONLY=.*/, 'BRAINSTORM_PUBLISH_LOCAL_ONLY=hand-edited-value')
    .replace(/BRAINSTORM_READ_ACCESS_LEFT_PUBLIC=.*/, 'BRAINSTORM_READ_ACCESS_LEFT_PUBLIC=hand-date-value'));
  const replaced = [];
  await backend.restore({ slug: 'avi', imageTag: 'sha-abc', choices: DEFAULT_CHOICES, onReplaced: (vars) => replaced.push(...vars) });
  assert.equal(publishSetting(brainsDir), 'true', 'the record must win over a hand edit');
  assert.equal(parseEnv(fs.readFileSync(path.join(brainsDir, 'avi/.env'), 'utf8')).BRAINSTORM_READ_ACCESS_LEFT_PUBLIC, '');
  assert.deepEqual(replaced.sort(), ['BRAINSTORM_PUBLISH_LOCAL_ONLY', 'BRAINSTORM_READ_ACCESS_LEFT_PUBLIC']);
  const log = fs.readFileSync(path.join(brainsDir, 'avi/create.log'), 'utf8');
  assert.match(log, /BRAINSTORM_PUBLISH_LOCAL_ONLY/);
  assert.match(log, /BRAINSTORM_READ_ACCESS_LEFT_PUBLIC/);
  assert.ok(!log.includes('hand-edited-value'), 'the log must never hold the value');
  assert.ok(!log.includes('hand-date-value'), 'the log must never hold the replaced date value');
});

test('create with invalid choices does not create the brain folder', async () => {
  const { backend, brainsDir, commands } = setup();
  await assert.rejects(
    backend.create({ slug: 'bad-one', ownerPubkey: owner, imageTag: 'dogfood', choices: { ...DEFAULT_CHOICES, readAccess: 'oops' } }),
    /readAccess/i,
  );
  assert.equal(fs.existsSync(path.join(brainsDir, 'bad-one')), false, 'brain folder must not be created before validating choices');
  assert.deepEqual(commands, []);
});

test('#2 AC3: restore keeps a local-only brain local-only', async () => {
  const { backend, brainsDir } = setup();
  await backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  await backend.restore({ slug: 'avi', imageTag: 'sha-abc', choices: DEFAULT_CHOICES });
  assert.equal(publishSetting(brainsDir), 'true');
});

test('#3: restore of a .env with no publish line writes the record\'s value without reporting a hand edit', async () => {
  const { backend, brainsDir } = setup();
  await backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  editEnv(brainsDir, (t) => t.replace(/^BRAINSTORM_PUBLISH_LOCAL_ONLY=.*\n/m, ''));
  const replaced = [];
  await backend.restore({ slug: 'avi', imageTag: 'sha-abc', choices: DEFAULT_CHOICES, onReplaced: (vars) => replaced.push(...vars) });
  assert.equal(publishSetting(brainsDir), 'true');
  assert.deepEqual(replaced, [], 'a missing line is not reported as a hand edit');
});

test('#3: restore replaces an odd value in .env with the record\'s value', async () => {
  const { backend, brainsDir } = setup();
  await backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  editEnv(brainsDir, (t) => t.replace(/BRAINSTORM_PUBLISH_LOCAL_ONLY=.*/, 'BRAINSTORM_PUBLISH_LOCAL_ONLY=yes'));
  await backend.restore({ slug: 'avi', imageTag: 'sha-abc', choices: DEFAULT_CHOICES });
  assert.equal(publishSetting(brainsDir), 'true', 'the record must win over the odd value in .env');
});

test('#2: readPublishLocalOnly gives the raw value, and null with no .env or no line', async () => {
  const { backend, brainsDir } = setup();
  assert.equal(typeof backend.readPublishLocalOnly, 'function', 'the backend needs a readPublishLocalOnly verb');
  assert.equal(backend.readPublishLocalOnly('avi'), null, 'no .env');
  await backend.create({ slug: 'avi', ownerPubkey: owner, imageTag: 'dogfood', choices: { ...DEFAULT_CHOICES, publishLocalOnly: 'false' } });
  assert.equal(backend.readPublishLocalOnly('avi'), 'false');
  editEnv(brainsDir, (t) => t.replace(/^BRAINSTORM_PUBLISH_LOCAL_ONLY=.*\n/m, ''));
  assert.equal(backend.readPublishLocalOnly('avi'), null, 'no line');
});

function parseStopGraceSeconds(template) {
  const services = template.slice(template.indexOf('\nservices:'));
  const tapestry = services.match(/^ {2}tapestry:\n([\s\S]*?)(?=^ {2}[\w-]+:|^volumes:)/m);
  assert.ok(tapestry, 'tapestry service not found');
  const m = tapestry[1].match(/^ {4}stop_grace_period:\s*(\d+)s\s*$/m);
  assert.ok(m, 'tapestry service needs stop_grace_period in seconds');
  const redis = services.match(/^ {2}redis:\n([\s\S]*?)(?=^ {2}[\w-]+:|^volumes:)/m);
  assert.ok(redis, 'redis service not found');
  assert.doesNotMatch(redis[1], /stop_grace_period/, 'redis should keep Docker\'s default stop wait');
  return Number(m[1]);
}

function sumSupervisorStopWaits(conf) {
  const sections = [...conf.matchAll(/^\[program:([^\]]+)\]\n([\s\S]*?)(?=^\[|(?![\s\S]))/gm)];
  assert.ok(sections.length > 0, 'no [program:...] sections found in docker/supervisord.conf');
  let total = 0;
  for (const [, , body] of sections) {
    const m = body.match(/^stopwaitsecs\s*=\s*(\d+)\s*$/m);
    total += m ? Number(m[1]) : 10;
  }
  return { count: sections.length, total };
}

test('the brain template gives the main container longer to stop than the waits inside it add up to', () => {
  const template = fs.readFileSync(path.join(__dirname, '../../templates/brain.compose.yml'), 'utf8');
  const conf = fs.readFileSync(path.join(__dirname, '../../../docker/supervisord.conf'), 'utf8');
  const grace = parseStopGraceSeconds(template);
  const { count, total } = sumSupervisorStopWaits(conf);
  assert.ok(count > 0, 'expected at least one program');
  assert.ok(grace >= total + 15, `stop_grace_period (${grace}s) must be at least 15s more than supervisor sum (${total}s)`);
});

test('no launcher command stops a brain with a shorter wait than the template\'s', async () => {
  const template = fs.readFileSync(path.join(__dirname, '../../templates/brain.compose.yml'), 'utf8');
  const grace = parseStopGraceSeconds(template);
  const { backend, argvs } = setup();
  await backend.create({ slug: 'one', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  await backend.restore({ slug: 'one', imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  await backend.ensureUp({ slug: 'one', imageTag: 'dogfood', choices: DEFAULT_CHOICES });
  await backend.destroy('one');
  await backend.purge('one');
  for (const argv of argvs) {
    for (let i = 0; i < argv.length; i++) {
      if (argv[i] === '-t' || argv[i] === '--timeout') {
        const val = Number(argv[i + 1]);
        assert.ok(val >= grace, `command passed shorter timeout ${val}s < ${grace}s: ${argv.join(' ')}`);
      }
      const eq = argv[i].match(/^--timeout=(\d+)$/);
      if (eq) {
        const val = Number(eq[1]);
        assert.ok(val >= grace, `command passed shorter timeout ${val}s < ${grace}s: ${argv.join(' ')}`);
      }
    }
  }
  const hostDir = path.join(__dirname, '../../host');
  for (const name of fs.readdirSync(hostDir).filter((f) => f.endsWith('.sh'))) {
    const src = fs.readFileSync(path.join(hostDir, name), 'utf8');
    for (const m of src.matchAll(/(?:--timeout[= ]|-t\s+)(\d+)/g)) {
      assert.ok(Number(m[1]) >= grace, `${name} passes shorter timeout ${m[1]}s < ${grace}s`);
    }
  }
});

test('a create and a restore finish when only the health check answers a stranger', async () => {
  let allowReady = true;
  const server = http.createServer((req, res) => {
    if (allowReady && req.method === 'GET' && req.url === '/api/ready') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ready: true }));
    } else {
      res.writeHead(401, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ success: false, code: 'sign-in-required' }));
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  try {
    const brainsDir = tempDir();
    const run = async (file, args, options) => {
      if (!options || !options.timeout) throw new Error('missing timeout');
      if (file === 'docker' && args[0] === 'exec' && args.includes('curl')) {
        const target = new URL(args.at(-1));
        const res = await fetch(`http://127.0.0.1:${port}${target.pathname}${target.search}`);
        if (!res.ok) throw new Error(`curl exit 22 (${res.status})`);
        return { stdout: await res.text(), stderr: '' };
      }
      return { stdout: '', stderr: '' };
    };
    const backend = createComposeBackend({
      brainsDir, caddyContainer: 'edge-caddy', template: 'name: brain-${SLUG}\n', getConfig: () => config, run, sleep: async () => {},
    });
    await backend.create({ slug: 'one', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES });
    await backend.restore({ slug: 'one', imageTag: 'dogfood', choices: DEFAULT_CHOICES });

    allowReady = false;
    await assert.rejects(
      backend.create({ slug: 'two', ownerPubkey: owner, imageTag: 'dogfood', choices: DEFAULT_CHOICES }),
      /did not get ready/,
    );
    await assert.rejects(
      backend.restore({ slug: 'one', imageTag: 'dogfood', choices: DEFAULT_CHOICES }),
      /did not get ready/,
    );
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
});

test('the question is one command inside the container, to the app\'s own port', async () => {
  const { backend, argvs } = setup({
    answer: () => JSON.stringify({ success: true, mode: 'private', source: 'owner', leftPublicByUpgrade: false, leftPublicSince: null }),
  });
  const ans = await backend.readReadAccess('one');
  assert.deepEqual(ans, { ok: true, mode: 'private', source: 'owner' });
  assert.deepEqual(argvs, [[
    'docker', 'exec', 'brain-one-tapestry', 'curl', '-sf', '--max-time', '10', 'http://127.0.0.1:7778/api/read-access',
  ]]);
});

test('each kind of answer reads as valid or as no answer, and none throws', async () => {
  const validSources = ['unreadable', 'owner', 'environment', 'conf', 'first-start', 'default'];
  for (const mode of ['private', 'public']) {
    for (const source of validSources) {
      const { backend } = setup({
        answer: () => JSON.stringify({ success: true, mode, source, leftPublicByUpgrade: false, leftPublicSince: null }),
      });
      assert.deepEqual(await backend.readReadAccess('one'), { ok: true, mode, source }, `${mode}/${source}`);
    }
  }
  const invalidPayloads = [
    ['empty', ''],
    ['html', '<html><body>nope</body></html>'],
    ['success false', JSON.stringify({ success: false, mode: 'private', source: 'owner' })],
    ['bad mode case', JSON.stringify({ success: true, mode: 'Public', source: 'owner' })],
    ['unknown mode', JSON.stringify({ success: true, mode: 'open', source: 'owner' })],
    ['empty mode', JSON.stringify({ success: true, mode: '', source: 'owner' })],
    ['numeric mode', JSON.stringify({ success: true, mode: 1, source: 'owner' })],
    ['missing mode', JSON.stringify({ success: true, source: 'owner' })],
    ['unknown source', JSON.stringify({ success: true, mode: 'private', source: 'other' })],
    ['missing source', JSON.stringify({ success: true, mode: 'private' })],
  ];
  for (const [label, body] of invalidPayloads) {
    const { backend } = setup({ answer: () => body });
    const ans = await backend.readReadAccess('one');
    assert.equal(ans.ok, false, label);
    assert.ok(ans.reason, label);
  }
  for (const [label, err] of [['stopped', 'No such container'], ['timeout', 'ETIMEDOUT'], ['401', 'exit 22'], ['404', 'exit 22']]) {
    const { backend } = setup({ failOn: () => err });
    const ans = await backend.readReadAccess('one');
    assert.equal(ans.ok, false, label);
    assert.ok(ans.reason, label);
  }
});

// brains-launcher #10: a new brain on firmware v2.

test('#10: a v2 launch says it takes a minute or two, and a v1 launch says what it said', async () => {
  const lastPhase = async (firmware) => {
    const phases = [];
    await setup().backend.create({
      slug: 'one', ownerPubkey: owner, imageTag: 'dogfood', choices: { ...DEFAULT_CHOICES, firmware }, onPhase: (p) => phases.push(p),
    });
    return phases.at(-1);
  };
  assert.equal(await lastPhase('v2'), 'starting the brain. This takes a minute or two, and carries on if you close this page');
  assert.equal(await lastPhase('v1'), 'installing firmware. A first launch takes 8 to 10 minutes, and carries on if you close this page');
});
