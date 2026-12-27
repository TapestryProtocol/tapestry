'use strict';
/**
 * Who may read a brain: where the setting is found, who passes, what the first start records, and the owner's route
 * (story security-auth-exposure #31, ADR security-auth-exposure/0012 Decisions 1 to 3 and 7).
 *
 * Stack-free. The module is asked in child processes (test/helpers/readAccessChild.js), each case in a temp folder of its
 * own; a second start is a second process on the same folder. The routes are asked over HTTP in the real app
 * (test/helpers/builtApp.js), with real sign-ins.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { startBuiltApp, makePerson } = require('./helpers/builtApp');

const ROOT = path.resolve(__dirname, '..');
const CHILD = path.join(ROOT, 'test/helpers/readAccessChild.js');
const NL = String.fromCharCode(10);
const SETTING = 'BRAINSTORM_READ_ACCESS';
const LEFT = 'BRAINSTORM_READ_ACCESS_LEFT_PUBLIC';

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);

const OWNER = makePerson();
const ADMIN = makePerson();
const STRANGER = makePerson();
const KEYS = [`export BRAINSTORM_OWNER_PUBKEY="${OWNER.pubkey}"`, `export BRAINSTORM_ADMIN_PUBKEYS="${ADMIN.pubkey}"`];

/** A temp folder that stands for one install, for as long as `fn` runs. */
async function install(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'read-access-'));
  const data = path.join(dir, 'data');
  fs.mkdirSync(data);
  const at = {
    dir,
    data,
    conf: path.join(dir, 'brainstorm.conf'),
    settings: path.join(data, 'settings.json'),
    record: path.join(data, 'read-access.json'),
  };
  at.put = (file, text = 'x') => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
  at.recorded = () => (fs.existsSync(at.record) ? JSON.parse(fs.readFileSync(at.record, 'utf8')) : null);
  /** One process on this install: the steps' answers, or the only one's. */
  at.ask = (steps, env = {}) => {
    const all = { ...process.env, HOME: dir, BRAINSTORM_CONF_PATH: at.conf, BRAINSTORM_BASE_DIR: data, BRAINSTORM_LOG_DIR: dir };
    for (const k of [SETTING, LEFT, 'TAPESTRY_SETTINGS_PATH', 'TAPESTRY_LMDB_PATH', 'TAPESTRY_LMDB_LEGACY_PATH', 'FIRMWARE_ON_BOOT_MARKER',
      'TAPESTRY_LOCAL_TRUST', 'DOMAIN_NAME']) delete all[k];
    const list = Array.isArray(steps) ? steps : [steps];
    const r = spawnSync(process.execPath, [CHILD, JSON.stringify(list)], { cwd: ROOT, env: { ...all, ...env }, encoding: 'utf8', timeout: 60000 });
    assert(r.status === 0, `the child failed (exit ${r.status}): ${(r.stderr || '').slice(0, 600)}`);
    const answers = JSON.parse(r.stdout);
    return Array.isArray(steps) ? answers : answers[0];
  };
  at.read = (env) => at.ask({ do: 'read' }, env);
  at.start = (env) => at.ask([{ do: 'start' }, { do: 'read' }], env);
  try { return await fn(at); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

const is = (got, mode, source, what) => assert(got.mode === mode && got.source === source, `${what}: ${mode}, ${source}; got ${show(got)}`);
const confLine = (value) => `export ${SETTING}="${value}"${NL}`;
const saved = (mode) => show({ readAccess: { mode } });
const record = (mode, leftPublicByUpgrade = false) => show({ mode, leftPublicByUpgrade, decidedAt: '2027-01-02T03:04:05.000Z' });

test('each source in turn decides, and the first that answers wins', () => install((at) => {
  // From the last source to the first. Each is laid over the ones before it, which say the opposite.
  const env = {};
  is(at.read(env), 'private', 'default', 'nothing set');
  for (const mode of ['public', 'private']) {
    const other = mode === 'public' ? 'private' : 'public';
    at.put(at.record, record(mode));
    is(at.read(env), mode, 'first-start', 'the first-start record');
    at.put(at.conf, confLine(other));
    is(at.read(env), other, 'conf', 'the conf over the record');
    env[SETTING] = mode;
    is(at.read(env), mode, 'environment', 'the environment over the conf');
    at.put(at.settings, saved(other));
    is(at.read(env), other, 'owner', 'the owner over the environment');
    at.put(at.settings, '{ not json');
    is(at.read(env), 'private', 'unreadable', 'a settings file that cannot be parsed, over everything');
    for (const f of [at.settings, at.conf, at.record]) fs.rmSync(f);
    delete env[SETTING];
  }
}));

test('nothing set is private', () => install((at) => {
  assert(show(at.read()) === show({ mode: 'private', source: 'default', leftPublicByUpgrade: false, leftPublicSince: null }), `got ${show(at.read())}`);
  at.put(at.settings, show({ aRelays: {}, readAccess: {} }));
  at.put(at.conf, `# ${SETTING}=public${NL}export ${LEFT}="public"${NL}export MY_${SETTING}=public${NL}`);
  is(at.read(), 'private', 'default', 'settings without the key, and a conf that names it only in a comment or inside another name');
}));

test('only the exact word public opens; an empty value is not set; an unreadable file is private', () => install((at) => {
  const near = ['Public', 'PUBLIC', ' public', 'public ', 'public,', 'true', 'open', 'private', '1'];
  for (const value of near) is(at.read({ [SETTING]: value }), 'private', 'environment', `environment ${show(value)}`);
  is(at.read({ [SETTING]: 'public' }), 'public', 'environment', 'environment public');

  for (const value of near) { at.put(at.conf, confLine(value)); is(at.read(), 'private', 'conf', `conf ${show(value)}`); }
  for (const line of [`export ${SETTING}="public"`, `${SETTING}='public'`, `  ${SETTING}=public`, `${SETTING}=public # a note`]) {
    at.put(at.conf, `# a comment${NL}${NL}${line}${NL}`);
    is(at.read(), 'public', 'conf', `conf line ${show(line)}`);
  }

  // Empty: the next source decides.
  at.put(at.conf, confLine('public'));
  is(at.read({ [SETTING]: '' }), 'public', 'conf', 'an empty environment value');
  at.put(at.record, record('public'));
  for (const line of [`export ${SETTING}=""`, `${SETTING}=''`, `${SETTING}=`]) {
    at.put(at.conf, `${line}${NL}`);
    is(at.read(), 'public', 'first-start', `an empty conf line ${show(line)}`);
  }

  // A saved mode, or a record, that is not the word.
  for (const mode of ['Public', '', null, true, ['public'], { public: true }]) {
    at.put(at.settings, show({ readAccess: { mode } }));
    is(at.read({ [SETTING]: 'public' }), 'private', 'owner', `saved ${show(mode)}`);
  }
  for (const readAccess of ['public', null, ['public']]) {
    at.put(at.settings, show({ readAccess }));
    is(at.read({ [SETTING]: 'public' }), 'private', 'owner', `readAccess ${show(readAccess)}`);
  }
  fs.rmSync(at.settings);
  fs.rmSync(at.conf);
  for (const text of ['', '{', 'null', '"public"', '["public"]', '{}', show({ mode: 'Public', leftPublicByUpgrade: true })]) {
    at.put(at.record, text);
    is(at.read(), 'private', 'first-start', `record ${show(text)}`);
  }

  // Files that are there and can't be read, though every later source says public.
  at.put(at.record, record('public', true));
  const open = { [SETTING]: 'public' };
  for (const text of ['', '{', 'null', '[]', '"public"', '7']) {
    at.put(at.settings, text);
    is(at.read(open), 'private', 'unreadable', `settings ${show(text)}`);
  }
  fs.rmSync(at.settings);
  fs.mkdirSync(at.settings);
  is(at.read(open), 'private', 'unreadable', 'a folder where the settings file belongs');
  fs.rmdirSync(at.settings);
  fs.symlinkSync(path.join(at.dir, 'nowhere'), at.settings);
  is(at.read(open), 'private', 'unreadable', 'a settings link that leads nowhere');
  fs.rmSync(at.settings);
  at.put(at.settings, '{}');
  is(at.ask([{ do: 'deny', file: at.settings }, { do: 'read' }], open)[1], 'private', 'unreadable', 'settings that can\'t be looked at');
  fs.mkdirSync(at.conf);
  is(at.read(), 'private', 'conf', 'a folder where the conf belongs');
}));

/** What bash itself makes of a conf file. */
const inBash = (file) => {
  const r = spawnSync('bash', ['-c', `. "$1" >/dev/null 2>&1; printf '%s' "$${SETTING}"`, 'bash', file], { encoding: 'utf8', env: { PATH: process.env.PATH } });
  assert(r.status === 0, `bash reads the conf; got exit ${r.status}`);
  return r.stdout;
};

test('when the conf names the setting on two lines, the last one wins', () => install((at) => {
  for (const [lines, mode, source] of [
    [['public', 'private'], 'private', 'conf'],
    [['private', 'public'], 'public', 'conf'],
    [['public', 'Public'], 'private', 'conf'],
    [['public', ''], 'private', 'default'],
  ]) {
    at.put(at.conf, lines.map(confLine).join(`# a comment${NL}`));
    is(at.read(), mode, source, `the lines ${show(lines)}`);
    assert(inBash(at.conf) === lines[1], 'control: bash takes the last one');
  }
}));

test('a conf value opens only when it is exactly public once its quotes are off', () => install((at) => {
  for (const [value, opens] of [
    ["'public'", true], ['"public"', true], ['pub"lic"', true], ["'public' # a note", true], ['public; # a note', true],
    ["'public'x", false], ['"public"x', false], ["x'public'", false], ["'public'#x", false], ['"public "', false], ["'\"public\"'", false], ['public\r', false],
  ]) {
    at.put(at.conf, `export ${SETTING}=${value}${NL}`);
    is(at.read(), opens ? 'public' : 'private', 'conf', `the value ${show(value)}`);
    assert((inBash(at.conf) === 'public') === opens, `control: bash agrees on ${show(value)}; got ${show(inBash(at.conf))}`);
  }
  for (const value of ['public other', '"public', 'public && true', '$HOME']) { // no plain word
    at.put(at.conf, `export ${SETTING}=${value}${NL}`);
    is(at.read(), 'private', 'conf', `the value ${show(value)}`);
  }
}));

const DAMAGED = ['', '{', 'null', '[]', '{}', show({ mode: 'Public' }), show({ leftPublicByUpgrade: true, decidedAt: '2027-01-02T03:04:05.000Z' })];

test("a record that can't be read closes the brain whatever the environment says", () => install((at) => {
  const env = { [SETTING]: 'public', [LEFT]: '2027-05-06T07:08:09Z' };
  at.put(at.conf, confLine('public'));
  is(at.read(env), 'public', 'environment', 'control: with no record');
  for (const text of DAMAGED) {
    at.put(at.record, text);
    const [lines, now] = at.start(env);
    for (const [what, got] of [['the environment', now], ['the conf', at.read()], ['the conf, and the variable that marks', at.read({ [LEFT]: env[LEFT] })]]) {
      assert(show(got) === show({ mode: 'private', source: 'first-start', leftPublicByUpgrade: false, leftPublicSince: null }), `the record ${show(text)}, public in ${what}: private, without the mark; got ${show(got)}`);
    }
    assert(show(lines) === show(["Read access: private (first-start). The first-start record can't be read, so the brain is private until its owner saves a choice."]), `one line, which says why and how to open it; got ${show(lines)}`);
    assert(fs.readFileSync(at.record, 'utf8') === text, 'the record is left as it is');
  }
  fs.rmSync(at.record);
  fs.mkdirSync(at.record);
  is(at.read(env), 'private', 'first-start', 'a folder where the record belongs');
}));

test("and the owner's saved public still opens it", () => install((at) => {
  at.put(at.settings, saved('public'));
  for (const text of DAMAGED) {
    at.put(at.record, text);
    is(at.read(), 'public', 'owner', `the record ${show(text)}`);
  }
}));

test('a change holds from the next request', () => install((at) => {
  const read = { do: 'read' };
  const steps = [
    [read, 'private', 'default'],
    [{ do: 'write', file: at.record, text: record('public') }], [read, 'public', 'first-start'],
    [{ do: 'write', file: at.conf, text: confLine('private') }], [read, 'private', 'conf'],
    [{ do: 'write', file: at.conf, text: confLine('public') }], [read, 'public', 'conf'],
    [{ do: 'env', name: SETTING, value: 'private' }], [read, 'private', 'environment'],
    [{ do: 'write', file: at.settings, text: saved('public') }], [read, 'public', 'owner'],
    [{ do: 'write', file: at.settings, text: saved('private') }], [read, 'private', 'owner'],
    [{ do: 'write', file: at.settings, text: null }], [read, 'private', 'environment'],
    [{ do: 'env', name: SETTING, value: null }], [read, 'public', 'conf'],
    [{ do: 'write', file: at.conf, text: null }], [read, 'public', 'first-start'],
    [{ do: 'write', file: at.record, text: null }], [read, 'private', 'default'],
  ];
  const answers = at.ask(steps.map(([step]) => step));
  steps.forEach(([step, mode, source], i) => { if (step === read) is(answers[i], mode, source, `step ${i}, in one process`); });
}));

// ── The first start ───────────────────────────────────────────────────────────────────────────────────────────────────

/** Each kind of evidence, alone: how to make it, and the variables that say where it is. */
const EVIDENCE = [
  ['the settings file', (at) => at.put(at.settings, '{}')],
  ['the settings file where TAPESTRY_SETTINGS_PATH says', (at) => at.put(path.join(at.dir, 's.json'), '{}'), (at) => ({ TAPESTRY_SETTINGS_PATH: path.join(at.dir, 's.json') })],
  ['the firmware marker', (at) => at.put(path.join(at.data, 'firmware-on-boot.installed'))],
  ['the firmware marker where FIRMWARE_ON_BOOT_MARKER says', (at) => at.put(path.join(at.dir, 'marker')), (at) => ({ FIRMWARE_ON_BOOT_MARKER: path.join(at.dir, 'marker') })],
  ['the store', (at) => at.put(path.join(at.data, 'tapestry-lmdb', 'data.mdb'))],
  ['the store where it was before', (at) => at.put(path.join(at.dir, '.tapestry', 'lmdb', 'data.mdb'))],
  ['the customers', (at) => at.put(path.join(at.data, 'customers', 'customers.json'), '{}')],
  ['the scheduled tasks', (at) => at.put(path.join(at.data, 'scheduled-tasks.json'), '{}')],
  ['one person\'s preferences', (at) => at.put(path.join(at.data, 'user-prefs', `${OWNER.pubkey}.json`), '{}')],
  ['a generated picture', (at) => at.put(path.join(at.data, 'generated', 'a.png'))],
];

const UTC = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const recordedAs = (at, mode, marked, what) => {
  const r = at.recorded();
  assert(r && show(Object.keys(r)) === show(['mode', 'leftPublicByUpgrade', 'decidedAt']) && r.mode === mode && r.leftPublicByUpgrade === marked && UTC.test(r.decidedAt),
    `${what}: recorded ${mode}, mark ${marked}, with the date; got ${show(r)}`);
  assert(fs.readdirSync(at.data).filter((f) => f.startsWith('read-access')).length === 1, `${what}: nothing else is left beside the record`);
  return r;
};

test('first start: data and nothing set is public and marked; no data is private; a value set is recorded private', async () => {
  for (const [what, make, env = () => ({})] of EVIDENCE) {
    await install((at) => {
      make(at);
      const [lines, now] = at.start(env(at));
      const r = recordedAs(at, 'public', true, what);
      assert(show(now) === show({ mode: 'public', source: 'first-start', leftPublicByUpgrade: true, leftPublicSince: r.decidedAt }), `${what}: got ${show(now)}`);
      assert(show(lines) === show(['Read access: public (first-start).']), `${what}: one line; got ${show(lines)}`);
    });
  }
  await install((at) => {
    const [lines, now] = at.start();
    recordedAs(at, 'private', false, 'no data');
    is(now, 'private', 'first-start', 'no data');
    assert(show(lines) === show([`Read access: private (first-start). ${SETTING}=public opens it.`]), `one line, which says how to open it; got ${show(lines)}`);
  });
  for (const mode of ['public', 'private']) {
    for (const [source, set, env] of [
      ['environment', () => {}, { [SETTING]: mode }],
      ['conf', (at) => at.put(at.conf, confLine(mode)), {}],
      ['owner', (at) => at.put(at.settings, saved(mode)), {}],
    ]) {
      for (const data of [true, false]) {
        await install((at) => {
          if (data) at.put(path.join(at.data, 'scheduled-tasks.json'), '{}');
          set(at);
          const [lines, now] = at.start(env);
          recordedAs(at, 'private', false, `${source} ${mode}, data ${data}`);
          is(now, mode, source, 'the value still decides');
          assert(show(lines) === show([`Read access: ${mode} (${source}).`]), `one line; got ${show(lines)}`);
        });
      }
    }
  }
});

test('a new install is recorded private, with the files its own start-up makes already there', () => install((at) => {
  for (const f of ['session.secret', 'secure-keys/.master-key', 'secure-keys/tapestry-assistant.json', 'tagging-edges/realtime/daemon.lock', 'auto-adopt/daemon.lock']) at.put(path.join(at.data, f));
  for (const d of ['monitoring', 'generated', 'user-prefs', 'customers', 'tapestry-lmdb', 'user-prefs/a-folder']) fs.mkdirSync(path.join(at.data, d), { recursive: true });
  const [, now] = at.start();
  recordedAs(at, 'private', false, 'a new container');
  is(now, 'private', 'first-start', 'a new container');
}));

test('a later start changes nothing, also after data has been added', async () => {
  for (const before of [record('public', true), record('private'), '{ not json', '']) {
    await install((at) => {
      at.put(at.record, before);
      for (const [, make] of EVIDENCE.filter(([, , env]) => !env)) make(at);
      // A value that closes the brain also closes a record that says public: the next test.
      for (const env of [{}, { [SETTING]: 'public' }, ...(before.includes('"public"') ? [] : [{ [SETTING]: 'private' }])]) {
        at.start(env);
        assert(fs.readFileSync(at.record, 'utf8') === before, `the record ${show(before)} is left alone; got ${show(fs.readFileSync(at.record, 'utf8'))}`);
      }
      is(at.read(), before.includes('"public"') ? 'public' : 'private', 'first-start', `the record ${show(before)}`);
    });
  }
  await install((at) => {
    at.start();
    at.put(at.settings, '{}');
    is(at.start()[1], 'private', 'first-start', 'a new install that has been used, at its second start');
  });
});

test('an install closed by its environment stays closed when that value is dropped later', async () => {
  for (const [what, close, env] of [
    ['the environment', () => {}, { [SETTING]: 'private' }],
    ['the conf', (at) => at.put(at.conf, confLine('private')), {}],
  ]) {
    await install((at) => {
      at.put(at.record, record('public', true));
      is(at.start()[1], 'public', 'first-start', `control, ${what}: public before`);
      close(at);
      const [lines, now] = at.start(env);
      assert(now.mode === 'private' && lines.length === 1, `${what}: closed, one line; got ${show([lines, now])}`);
      assert(recordedAs(at, 'private', false, what).decidedAt === '2027-01-02T03:04:05.000Z', 'the record keeps its date');
      fs.rmSync(at.conf, { force: true });
      is(at.start()[1], 'private', 'first-start', `${what} no longer says it`);
      at.start({ [SETTING]: 'public' });
      is(at.read(), 'private', 'first-start', 'and a value that opens the brain leaves the record closed');
    });
  }
  // A file that can't be read closes the brain only for as long as it can't be read.
  for (const file of ['settings', 'conf']) {
    await install((at) => {
      at.put(at.record, record('public', true));
      fs.mkdirSync(at[file]);
      is(at.start()[1], 'private', file === 'conf' ? 'conf' : 'unreadable', `${file} that can't be read`);
      fs.rmdirSync(at[file]);
      is(at.start()[1], 'public', 'first-start', `${file} mended`);
    });
  }
});

test("a start closes the record for any configured value that isn't exactly public", async () => {
  for (const value of ['private', 'Private', 'Public', ' public', 'true']) {
    for (const [what, set, env] of [['environment', () => {}, { [SETTING]: value }], ['conf', (at) => at.put(at.conf, confLine(value)), {}]]) {
      await install((at) => {
        at.put(at.record, record('public', true));
        set(at);
        at.start(env);
        recordedAs(at, 'private', false, `${what} ${show(value)}`);
      });
    }
  }
});

test('a private brain that loses its setting stays private', async () => {
  await install((at) => {
    at.put(path.join(at.data, 'scheduled-tasks.json'), '{}');
    is(at.start({ [SETTING]: 'private' })[1], 'private', 'environment', 'with its setting');
    is(at.start()[1], 'private', 'first-start', 'without it');
  });
  await install((at) => {
    at.put(at.settings, saved('private'));
    at.start();
    fs.rmSync(at.settings);
    is(at.start()[1], 'private', 'first-start', 'a saved choice, and then no settings file');
  });
});

test("a first start that can't tell writes nothing and logs one line; the brain is private, and a later start that can tell records it", async () => {
  const cannot = (lines, mode, source, what) => assert(lines.length === 1 && lines[0].startsWith(`Read access: ${mode} (${source}). Nothing was recorded`) && /the next start decides/.test(lines[0]), `${what}: one line that says so; got ${show(lines)}`);
  const PATHS = ['settings.json', 'firmware-on-boot.installed', 'tapestry-lmdb/data.mdb', '../.tapestry/lmdb/data.mdb', 'customers/customers.json', 'scheduled-tasks.json', 'user-prefs', 'generated'];
  for (const p of PATHS) {
    await install((at) => {
      // Another path on the list shows data, and it changes nothing: one path can't be looked at.
      at.put(path.join(at.data, p === 'scheduled-tasks.json' ? 'customers/customers.json' : 'scheduled-tasks.json'), '{}');
      const denied = path.join(at.data, p);
      const [, lines, now] = at.ask([{ do: 'deny', file: denied }, { do: 'start' }, { do: 'read' }]);
      const source = p === 'settings.json' ? 'unreadable' : 'default';
      cannot(lines, 'private', source, p);
      assert(/EACCES/.test(lines[0]) && !lines[0].includes(at.dir), `the line gives the reason; got ${lines[0]}`);
      assert(at.recorded() === null, `${p}: nothing is written; got ${show(at.recorded())}`);
      is(now, 'private', source, p);
      at.start();
      recordedAs(at, 'public', true, `${p}, at a start that can look`);
    });
  }
  // Errors a file system gives by itself, with a value set and with none.
  for (const [what, make] of [
    ['a file where the preferences folder belongs', (at) => at.put(path.join(at.data, 'user-prefs'))],
    ['a file where the customers folder belongs', (at) => at.put(path.join(at.data, 'customers'))],
    ['a settings file that cannot be parsed', (at) => at.put(at.settings, '{')],
  ]) {
    await install((at) => {
      make(at);
      const own = what.includes('settings') ? 'unreadable' : null;
      const [lines, now] = at.start();
      cannot(lines, 'private', own || 'default', what);
      is(now, 'private', own || 'default', what);
      const [set, open] = at.start({ [SETTING]: 'public' });
      cannot(set, own ? 'private' : 'public', own || 'environment', `${what}, with a value set`);
      is(open, own ? 'private' : 'public', own || 'environment', `${what}, with a value set`);
      assert(at.recorded() === null, `${what}: nothing is written; got ${show(at.recorded())}`);
    });
  }
});

test('a record that cannot be written is logged, and the start goes on', () => install((at) => {
  const [lines, now] = at.start({ BRAINSTORM_BASE_DIR: path.join(at.dir, 'absent') });
  is(now, 'private', 'first-start', 'control: a data folder that is not there yet is made');
  assert(lines.length === 1, `got ${show(lines)}`);
  fs.chmodSync(at.data, 0o500);
  try {
    if (typeof process.getuid === 'function' && process.getuid() === 0) return; // root writes anywhere
    const [said, after] = at.start();
    is(after, 'private', 'first-start', 'a folder that takes no file');
    assert(said.length === 1 && /could not be written \(EACCES\)/.test(said[0]), `one line that says so; got ${show(said)}`);
  } finally {
    fs.chmodSync(at.data, 0o700);
  }
}));

const START = { do: 'start' }, READ = { do: 'read' }, TRIES = { do: 'tries' };
const refuse = (on) => ({ do: 'refuse', on });
const wait = (seconds) => ({ do: 'wait', seconds });

test('a decision that could not be written still decides, and is written once the folder allows it', async () => {
  for (const [what, data, mode] of [['an install that holds data', true, 'public'], ['a new one', false, 'private']]) {
    await install((at) => {
      if (data) at.put(path.join(at.data, 'scheduled-tasks.json'), '{}');
      const [, lines, first, tried, , again, , later, retried, , , soon, notYet, , written] = at.ask([refuse(true), START, READ, TRIES,
        wait(50), READ, wait(11), READ, TRIES, refuse(false), wait(50), READ, TRIES, wait(11), READ]);
      const held = first.leftPublicSince;
      for (const got of [first, again, later, soon, written]) {
        assert(show(got) === show({ mode, source: 'first-start', leftPublicByUpgrade: data, leftPublicSince: held }), `${what}: ${mode} at every read, the mark ${data}, one date; got ${show(got)}`);
      }
      assert(lines.length === 1 && lines[0].startsWith(`Read access: ${mode} (first-start). The first-start record could not be written (EACCES); it is tried again while the app runs.`), `${what}: one line that says so; got ${show(lines)}`);
      assert(show([tried, retried, notYet]) === show([1, 2, 2]), `${what}: tried at the start, then once a minute at most; got ${show([tried, retried, notYet])}`);
      const r = recordedAs(at, mode, data, `${what}, once the folder allows it`);
      if (data) assert(r.decidedAt === held, `with the date of the decision; got ${show(r)}`);
      is(at.start()[1], mode, 'first-start', `${what}, after a restart`);
    });
  }
});

test('a record that could not be closed is closed for this process, and written later', () => install((at) => {
  at.put(at.record, record('public', true));
  const steps = [refuse(true), START, { do: 'env', name: SETTING, value: null }, READ, refuse(false), wait(61), READ];
  const answers = at.ask(steps, { [SETTING]: 'private' });
  for (const i of [3, 6]) is(answers[i], 'private', 'first-start', `step ${i}, with the value gone`);
  recordedAs(at, 'private', false, 'the record');
}));

test("a save of private takes the place of a decision that waits", () => install((at) => {
  at.put(at.record, record('public', true));
  const steps = [refuse(true), START, refuse(false), { do: 'save', mode: 'private' }, wait(61), READ];
  const answers = at.ask(steps, { [SETTING]: 'private' });
  assert(answers[3] === true, 'control: saved');
  is(answers[5], 'private', 'owner', 'after the minute in which the decision would be written');
  assert(at.recorded().closedByOwner === true, `the record still says that the owner closed it; got ${show(at.recorded())}`);
  fs.rmSync(at.settings);
  is(at.read({ [SETTING]: 'public' }), 'private', 'owner', 'and it holds without the settings file');
}));

test('a decision that waits gives way to a record that has come to be', () => install((at) => {
  at.put(path.join(at.data, 'scheduled-tasks.json'), '{}');
  const answers = at.ask([refuse(true), START, READ, refuse(false), { do: 'write', file: at.record, text: record('private') }, wait(61), READ]);
  is(answers[2], 'public', 'first-start', 'control: the decision');
  is(answers[6], 'private', 'first-start', 'the record that is there now');
  assert(fs.readFileSync(at.record, 'utf8') === record('private'), 'and it is left as it is');
}));

test('the first start is recorded once the settings are checked, and before the app is loaded', () => {
  const src = fs.readFileSync(path.join(ROOT, 'bin/control-panel.js'), 'utf8');
  const order = ['async function start() {', '= problems();', 'process.exit(1);', "require('../src/lib/readAccess').recordFirstStart();", "require('../src/app')", 'new Redis(', 'await buildApp('];
  const places = order.map((s, i) => src.indexOf(s, i === 0 ? 0 : src.indexOf(order[0])));
  assert(places.every((p, i) => p >= 0 && (i === 0 || p > places[i - 1])), `start() holds these in order: ${show(order)}; found at ${show(places)}`);
  assert((src.match(/recordFirstStart/g) || []).length === 1, 'it is called once');
});

test('the mark shows only while the brain is public and the owner has not chosen', () => install((at) => {
  const DAY = '2027-05-06T07:08:09Z';
  const marks = (env, want, what) => {
    const { leftPublicByUpgrade, leftPublicSince } = at.read(env);
    assert(show([leftPublicByUpgrade, leftPublicSince]) === show(want), `${what}: ${show(want)}; got ${show([leftPublicByUpgrade, leftPublicSince])}`);
  };
  const OFF = [false, null];
  marks({ [SETTING]: 'public', [LEFT]: DAY }, [true, DAY], 'opened by the environment, with the variable');
  marks({ [SETTING]: 'public', [LEFT]: 'yes' }, [true, null], 'a variable that is no date still marks');
  marks({ [SETTING]: 'public', [LEFT]: '1' }, [true, null], 'and so does a number');
  marks({ [SETTING]: 'public', [LEFT]: '' }, OFF, 'an empty variable is not set');
  marks({ [SETTING]: 'public' }, OFF, 'opened by the environment alone');
  marks({ [SETTING]: 'private', [LEFT]: DAY }, OFF, 'closed by the environment');
  marks({ [LEFT]: DAY }, OFF, 'private by default');
  at.put(at.record, record('public', true));
  marks({}, [true, '2027-01-02T03:04:05.000Z'], 'the first-start record');
  marks({ [LEFT]: DAY }, [true, DAY], 'the record, and the variable\'s date');
  marks({ [SETTING]: 'public', [LEFT]: 'yes' }, [true, '2027-01-02T03:04:05.000Z'], 'the variable without a date takes the record\'s');
  marks({ [SETTING]: 'public' }, OFF, 'the record\'s mark is not the environment\'s');
  marks({ [SETTING]: 'private' }, OFF, 'the environment closes a brain whose record holds the mark');
  for (const mode of ['public', 'private']) {
    at.put(at.settings, saved(mode));
    marks({ [LEFT]: DAY }, OFF, `the owner chose ${mode}`);
  }
  fs.rmSync(at.settings);
  at.put(at.conf, confLine('private'));
  marks({}, OFF, 'the conf closes it');
  fs.rmSync(at.conf);
  at.put(at.record, record('public', 'yes'));
  marks({}, OFF, 'a record whose mark is not true');
}));

test('a mode that is private never carries the mark, whichever source it comes from', () => install((at) => {
  const env = { [LEFT]: '2027-05-06T07:08:09Z' };
  const closed = (source, more) => {
    const got = at.read({ ...env, ...more });
    assert(show(got) === show({ mode: 'private', source, leftPublicByUpgrade: false, leftPublicSince: null }), `${source}: private, without the mark; got ${show(got)}`);
  };
  closed('default');
  at.put(at.record, record('private', true));
  closed('first-start');
  at.put(at.record, record('public', true));
  assert(at.read(env).leftPublicByUpgrade === true, 'control: the record and the variable mark a public brain');
  closed('environment', { [SETTING]: 'private' });
  at.put(at.conf, confLine('private'));
  closed('conf');
  at.put(at.settings, saved('private'));
  closed('owner');
  at.put(at.settings, '{ broken');
  closed('unreadable');
}));

test('the owner, an admin and the direct-local caller pass; a stranger who signed in does not', () => install((at) => {
  at.put(at.conf, KEYS.join(NL) + NL);
  const FORWARDED = { 'x-forwarded-for': '203.0.113.9' };
  const as = (person, more = {}) => ({ method: 'GET', url: '/', ip: '127.0.0.1', headers: FORWARDED, session: { authenticated: true, pubkey: person.pubkey }, ...more });
  const callers = [
    ['the owner', as(OWNER), true],
    ['an admin', as(ADMIN), true],
    ['a local caller', { method: 'GET', url: '/', ip: '127.0.0.1', headers: {}, session: {} }, true],
    ['a local caller with no session at all', { method: 'GET', url: '/', ip: '::1', headers: {} }, true],
    ['a stranger who signed in', as(STRANGER), false],
    ['a stranger', { method: 'GET', url: '/', ip: '127.0.0.1', headers: FORWARDED, session: {} }, false],
    ['a stranger with no session', { method: 'GET', url: '/', ip: '203.0.113.9', headers: {} }, false],
    ['a sign-in that was not finished', as(OWNER, { session: { pubkey: OWNER.pubkey } }), false],
    ['a local caller whose request comes from another origin', { method: 'GET', url: '/', ip: '127.0.0.1', headers: { 'sec-fetch-site': 'cross-site' } }, false],
    ['a request that can\'t be read', null, false],
  ];
  const ask = (env) => at.ask({ do: 'may', callers: callers.map(([, req]) => req) }, env);
  ask({ [SETTING]: 'private' }).forEach((got, i) => assert(got === callers[i][2], `private: ${callers[i][0]}: ${callers[i][2]}; got ${got}`));
  assert(ask({ [SETTING]: 'public' }).every((got) => got === true), 'public: everyone');
  const off = ask({ [SETTING]: 'private', TAPESTRY_LOCAL_TRUST: 'off' });
  assert(show(off.slice(0, 4)) === show([true, true, false, false]), `with local trust off a local caller is judged by its sign-in; got ${show(off.slice(0, 4))}`);
  // No owner is set: nobody is the owner.
  at.put(at.conf, '');
  const none = at.ask({ do: 'may', callers: [as(OWNER), as({ pubkey: '' })] }, { [SETTING]: 'private' });
  assert(show(none) === show([false, false]), `with no owner set nobody signs in as one; got ${show(none)}`);
}));

test('reading the mode starts no process', () => install((at) => {
  const steps = [{ do: 'start' }, { do: 'read' }, { do: 'write', file: at.conf, text: `export SOMETHING="else"${NL}` }, { do: 'read' }, { do: 'write', file: at.conf, text: confLine('') }, { do: 'read' }, { do: 'processes' }];
  assert(at.ask(steps).pop() === 0, 'with no conf, a conf without the key, and an empty key');
}));

// ── The owner's route, in the real app ────────────────────────────────────────────────────────────────────────────────

const URL_PATH = '/api/read-access';
const KEYS_OF_ANSWER = ['success', 'mode', 'source', 'leftPublicByUpgrade', 'leftPublicSince'];

/** The real app on this install, with whoever signs in, for as long as `fn` runs. */
async function running(at, env, fn) {
  const app = await startBuiltApp({ conf: KEYS, env, data: at.data });
  try {
    const as = async (person) => (await app.signIn(person)).cookie;
    const get = (cookie, more) => app.ask({ path: URL_PATH, cookie, ...more });
    const put = (cookie, body, more) => app.ask({ method: 'PUT', path: URL_PATH, cookie, body, ...more });
    return await fn({ app, as, get, put });
  } finally {
    await app.stop();
  }
}
const said = (r) => `${r.status} ${r.text.slice(0, 200)}`;
const answers = (r, mode, source, what) => assert(r.status === 200 && show(Object.keys(r.json)) === show(KEYS_OF_ANSWER) && r.json.success === true && r.json.mode === mode && r.json.source === source,
  `${what}: ${mode}, ${source}, in the agreed shape; got ${said(r)}`);

test('the owner saves each value, and it wins over the environment after a restart', () => install(async (at) => {
  for (const [mode, other] of [['public', 'private'], ['private', 'public']]) {
    const env = { [SETTING]: other };
    await running(at, env, async ({ as, get, put }) => {
      const owner = await as(OWNER);
      answers(await put(owner, { mode }), mode, 'owner', `saved ${mode}`);
      answers(await get(owner), mode, 'owner', 'read back');
    });
    await running(at, env, async ({ as, get }) => answers(await get(await as(OWNER)), mode, 'owner', `${mode}, after a restart, with ${other} in the environment`));
    assert(show(JSON.parse(fs.readFileSync(at.settings, 'utf8')).readAccess) === show({ mode }), 'the settings file holds the choice and nothing more');
  }
}));

test("an admin, a stranger and the general settings routes can't change it", () => install((at) => running(at, { [SETTING]: 'public' }, async ({ app, as, get, put }) => {
  const [owner, admin, stranger] = [await as(OWNER), await as(ADMIN), await as(STRANGER)];
  for (const [who, cookie, status, reads] of [['an admin', admin, 403, 200], ['a signed-in stranger', stranger, 403, 403], ['a visitor', undefined, 401, 401]]) {
    const [read, save] = [await get(cookie), await put(cookie, { mode: 'private' })];
    // An admin sees the setting, since Settings shows it to them (ADR security-auth-exposure/0015).
    assert(read.status === reads, `${who} reads: ${reads}; got ${said(read)}`);
    assert(save.status === status, `${who} saves: ${status}; got ${said(save)}`);
  }
  for (const cookie of [owner, admin]) {
    const patch = await app.ask({ method: 'PUT', path: '/api/settings', cookie, body: { readAccess: { mode: 'private' } } });
    const reset = await app.ask({ method: 'DELETE', path: '/api/settings/readAccess.mode', cookie });
    for (const r of [patch, reset]) assert(r.status === 403 && /PUT \/api\/read-access/.test(r.text), `the general routes refuse the key and name its own; got ${said(r)}`);
  }
  for (const body of [{}, { mode: 'Public' }, { mode: null }, { mode: ['public'] }, { mode: 'private', more: 1 }, { readAccess: 'private' }, []]) {
    const r = await put(owner, body);
    assert(r.status === 400 && r.json.code === 'bad-request' && r.json.success === false, `the body ${show(body)}: 400; got ${said(r)}`);
  }
  answers(await get(owner), 'public', 'environment', 'nothing changed');
  assert(!fs.existsSync(at.settings), 'and nothing was saved');

  at.put(at.settings, '{ broken');
  const r = await put(owner, { mode: 'public' });
  assert(r.status === 500 && r.json.code === 'settings-unreadable' && r.json.success === false, `a settings file that can't be read: 500; got ${said(r)}`);
  assert(fs.readFileSync(at.settings, 'utf8') === '{ broken', 'and it is left as it was');
})));

test('a direct-local caller reads the mode and its source', () => install(async (at) => {
  at.put(at.record, record('public', true));
  await running(at, {}, async ({ get }) => {
    const r = await get(undefined, { direct: true });
    answers(r, 'public', 'first-start', 'a local caller with no session');
    assert(r.json.leftPublicByUpgrade === true && r.json.leftPublicSince === '2027-01-02T03:04:05.000Z', `with the mark and its date; got ${said(r)}`);
  });
  await running(at, { [SETTING]: 'private' }, async ({ get }) => answers(await get(undefined, { direct: true }), 'private', 'environment', 'on a private brain'));
}));

test('saving either value ends the mark', () => install(async (at) => {
  for (const mode of ['public', 'private']) {
    fs.rmSync(at.settings, { force: true });
    at.put(at.record, record('public', true));
    await running(at, {}, async ({ as, get, put }) => {
      const owner = await as(OWNER);
      assert((await get(owner)).json.leftPublicByUpgrade === true, 'control: the mark stands');
      const r = await put(owner, { mode });
      answers(r, mode, 'owner', `saved ${mode}`);
      assert(r.json.leftPublicByUpgrade === false && r.json.leftPublicSince === null, `the mark is gone; got ${said(r)}`);
    });
  }
}));

test('a brain its owner closed stays closed when the settings file is lost or replaced', async () => {
  for (const before of [record('public', true), null]) {
    await install(async (at) => {
      at.put(path.join(at.data, 'scheduled-tasks.json'), '{}');
      if (before) at.put(at.record, before);
      const env = before ? {} : { [SETTING]: 'public' };
      await running(at, env, async ({ as, get, put }) => {
        const owner = await as(OWNER);
        assert((await get(owner)).json.mode === 'public', 'control: the brain is open');
        answers(await put(owner, { mode: 'private' }), 'private', 'owner', 'saved private');
        const kept = at.recorded();
        assert(kept.mode === 'private' && kept.leftPublicByUpgrade === false && kept.closedByOwner === true, `the record says so too; got ${show(kept)}`);
        assert(before ? kept.decidedAt === '2027-01-02T03:04:05.000Z' : UTC.test(kept.decidedAt), `with its date; got ${show(kept)}`);
        for (const [what, text] of [['lost', null], ['replaced by an empty one', '{}'], ['replaced by one that holds other settings', show({ aRelays: {} })]]) {
          fs.rmSync(at.settings, { force: true });
          if (text) at.put(at.settings, text);
          answers(await get(owner), 'private', 'owner', `the settings file is ${what}`);
        }
      });
      fs.rmSync(at.settings);
      is(at.start()[1], 'private', 'owner', 'after a restart');
      assert(at.recorded().closedByOwner === true, 'and the record is left as it was');
    });
  }
  // Only `false` takes it back.
  await install((at) => {
    for (const [closedByOwner, mode] of [[true, 'private'], ['yes', 'private'], [null, 'private'], [false, 'public']]) {
      at.put(at.record, show({ ...JSON.parse(record('public')), closedByOwner }));
      is(at.read(), mode, mode === 'private' ? 'owner' : 'first-start', `closedByOwner ${show(closedByOwner)}`);
    }
  });
});

test('it stays closed when the environment says public', () => install(async (at) => {
  const env = { [SETTING]: 'public', [LEFT]: '2027-05-06T07:08:09Z' };
  await running(at, env, async ({ as, put }) => answers(await put(await as(OWNER), { mode: 'private' }), 'private', 'owner', 'saved private'));
  fs.rmSync(at.settings);
  at.put(at.conf, confLine('public'));
  const [, now] = at.start(env);
  is(now, 'private', 'owner', 'with public in the environment and in the conf');
  assert(now.leftPublicByUpgrade === false, 'and without the mark');
}));

test('the owner opens it again and it is open', () => install(async (at) => {
  await running(at, {}, async ({ app, as, put }) => {
    const owner = await as(OWNER);
    const visitor = async () => (await app.ask({ path: `${URL_PATH}/check` })).status;
    answers(await put(owner, { mode: 'private' }), 'private', 'owner', 'saved private');
    assert(await visitor() === 401, 'control: closed to a visitor');
    answers(await put(owner, { mode: 'public' }), 'public', 'owner', 'saved public');
    assert(await visitor() === 204, 'and open to a visitor');
  });
  is(at.start()[1], 'public', 'owner', 'after a restart');
  recordedAs(at, 'private', false, 'the record no longer says that the owner closed it');
  fs.rmSync(at.settings);
  is(at.read({ [SETTING]: 'public' }), 'public', 'environment', 'and the environment decides again when the choice is gone');
}));

test('a settings file that says public does not open a brain its owner closed', () => install(async (at) => {
  const env = { [SETTING]: 'public' };
  await running(at, env, async ({ app, as, get, put }) => {
    const owner = await as(OWNER);
    const visitor = async () => (await app.ask({ path: `${URL_PATH}/check` })).status;
    at.put(at.settings, saved('public'));
    answers(await get(owner), 'public', 'owner', 'control: the file opens a brain its owner has not closed');
    answers(await put(owner, { mode: 'private' }), 'private', 'owner', 'saved private');
    at.put(at.settings, saved('public'));
    answers(await get(owner), 'private', 'owner', 'the settings file replaced by one that says public');
    assert(await visitor() === 401, 'and closed to a visitor');
    // The same for a file that could not be read when the owner closed the brain, and is mended later.
    answers(await put(owner, { mode: 'public' }), 'public', 'owner', 'saved public');
    at.put(at.settings, '{ broken');
    answers(await put(owner, { mode: 'private' }), 'private', 'unreadable', 'saved private over a file that can\'t be read');
    assert(fs.readFileSync(at.settings, 'utf8') === '{ broken', 'which is left as it was');
    at.put(at.settings, saved('public'));
    answers(await get(owner), 'private', 'owner', 'the file mended, and it says public');
  });
  is(at.start(env)[1], 'private', 'owner', 'after a restart');
}));

test("a save of public that can't change the record saves nothing", () => install((at) => running(at, {}, async ({ as, get, put }) => {
  const owner = await as(OWNER);
  answers(await put(owner, { mode: 'private' }), 'private', 'owner', 'saved private');
  const before = [at.settings, at.record].map((f) => fs.readFileSync(f, 'utf8'));
  const unchanged = () => assert(show([at.settings, at.record].map((f) => fs.readFileSync(f, 'utf8'))) === show(before), 'both files are as they were');
  if (typeof process.getuid === 'function' && process.getuid() === 0) return; // root writes anywhere
  // The folder takes no new file, which the record needs; the settings file can still be written.
  fs.chmodSync(at.data, 0o500);
  try {
    fs.writeFileSync(at.settings, before[0]); // control
    const r = await put(owner, { mode: 'public' });
    assert(r.status === 500 && r.json.success === false && r.json.code === 'not-saved' && r.json.mode === 'private' && r.json.source === 'owner', `500, with the mode in force; got ${said(r)}`);
  } finally {
    fs.chmodSync(at.data, 0o700);
  }
  unchanged();
  answers(await get(owner), 'private', 'owner', 'nothing changed');
  answers(await put(owner, { mode: 'public' }), 'public', 'owner', 'control: once the record can be written');
})));

test("a save of public that can't write the settings leaves the brain closed", () => install(async (at) => {
  if (typeof process.getuid === 'function' && process.getuid() === 0) return; // root writes anywhere
  const env = { [SETTING]: 'public' };
  await running(at, env, async ({ as, get, put }) => {
    const owner = await as(OWNER);
    answers(await put(owner, { mode: 'private' }), 'private', 'owner', 'saved private');
    const before = at.recorded();
    at.put(at.settings, '{}');
    fs.chmodSync(at.settings, 0o400);
    const r = await put(owner, { mode: 'public' });
    assert(r.status === 500 && r.json.success === false && r.json.code === 'not-saved' && r.json.mode === 'private' && r.json.source === 'owner', `500, with the mode in force; got ${said(r)}`);
    assert(show(at.recorded()) === show(before), `the record is as it was; got ${show(at.recorded())}`);
    answers(await get(owner), 'private', 'owner', 'nothing changed');
    fs.chmodSync(at.settings, 0o600);
    answers(await put(owner, { mode: 'public' }), 'public', 'owner', 'control: once the settings can be written');
  });
}));

test("a save of private that can't write the record saves nothing", () => install((at) => running(at, { [SETTING]: 'public' }, async ({ as, get, put }) => {
  const owner = await as(OWNER);
  fs.mkdirSync(at.record); // a folder where the record belongs takes no file
  const r = await put(owner, { mode: 'private' });
  assert(r.status === 500 && r.json.success === false && r.json.code === 'not-saved' && r.json.mode === 'private' && r.json.source === 'first-start', `500, with the mode in force; got ${said(r)}`);
  assert(!fs.existsSync(at.settings), 'the settings file is not written');
  answers(await get(owner), 'private', 'first-start', 'nothing changed');
  fs.rmdirSync(at.record);
  answers(await get(owner), 'public', 'environment', 'control: without the folder the environment decides');
  answers(await put(owner, { mode: 'private' }), 'private', 'owner', 'control: once the record can be written');
})));

test('a private that was not saved is a failure, also on a brain that is already private', async () => {
  if (typeof process.getuid === 'function' && process.getuid() === 0) return; // root writes anywhere
  for (const [env, mode, source] of [[{}, 'private', 'default'], [{ [SETTING]: 'public' }, 'public', 'environment']]) {
    await install((at) => running(at, env, async ({ as, put }) => {
      const owner = await as(OWNER);
      fs.chmodSync(at.data, 0o500); // the record can't be made
      try {
        const r = await put(owner, { mode: 'private' });
        assert(r.status === 500 && r.json.success === false && r.json.code === 'not-saved' && r.json.mode === mode && r.json.source === source, `500, with ${mode} in force; got ${said(r)}`);
      } finally {
        fs.chmodSync(at.data, 0o700);
      }
      assert(!fs.existsSync(at.record) && !fs.existsSync(at.settings), 'nothing was saved');
    }));
  }
});

test("a failed save is logged once, and the owner's answer holds no file path", () => install((at) => running(at, {}, async ({ app, as, put }) => {
  const owner = await as(OWNER);
  fs.mkdirSync(at.record); // a folder where the record belongs takes no file
  app.clearLog();
  const r = await put(owner, { mode: 'private' });
  assert(show(Object.keys(r.json).sort()) === show([...KEYS_OF_ANSWER, 'code', 'error'].sort()) && r.json.error === "The read access can't be changed.", `the fixed sentence, and nothing more; got ${said(r)}`);
  assert(!r.text.includes(at.dir) && !r.text.includes('read-access.json'), `no path; got ${said(r)}`);
  for (let i = 0; i < 100 && !app.log().includes('read access change'); i++) await new Promise((done) => setTimeout(done, 20));
  await new Promise((done) => setTimeout(done, 50));
  assert((app.log().match(/read access change/g) || []).length === 1, `one line in the log; got ${show(app.log())}`);
})));

test('the status says whether the choice was saved, and the mode says what is in force', () => install((at) => running(at, {}, async ({ as, put }) => {
  const owner = await as(OWNER);
  // A folder at the settings path can be neither read nor written.
  fs.mkdirSync(at.settings);
  answers(await put(owner, { mode: 'private' }), 'private', 'unreadable', 'private, with settings that can\'t be read');
  const r = await put(owner, { mode: 'public' });
  assert(r.status === 500 && r.json.success === false && r.json.code === 'settings-unreadable' && r.json.mode === 'private', `public, with settings that can't be read: 500; got ${said(r)}`);
  fs.rmdirSync(at.settings);
  assert(at.recorded().closedByOwner === true, 'a save of public that failed leaves the brain closed');
  if (typeof process.getuid === 'function' && process.getuid() === 0) return; // root writes anywhere
  for (const [text, asked, status, mode] of [[saved('public'), 'private', 200, 'private'], ['{}', 'private', 200, 'private'], ['{}', 'public', 500, 'private']]) {
    fs.rmSync(at.settings, { force: true });
    at.put(at.settings, text);
    fs.chmodSync(at.settings, 0o400);
    const got = await put(owner, { mode: asked });
    assert(got.status === status && got.json.mode === mode && got.json.success === (status === 200), `${asked} over ${text}, which can't be written: ${status}, ${mode}; got ${said(got)}`);
    assert(fs.readFileSync(at.settings, 'utf8') === text, 'the settings file is as it was');
  }
})));

async function run() {
  console.log(`${NL}=== read access: the policy ===`);
  let pass = 0, fail = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass++; } catch (err) {
      console.log(`  FAIL  ${name}${NL}        ${err.message}`);
      failures.push({ name, message: err.message });
      fail++;
    }
  }
  console.log(`${NL}read access, the policy: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
