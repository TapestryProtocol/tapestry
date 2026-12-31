'use strict';
/**
 * The parts of passkey sign-in that need no request and no library (story security-auth-exposure #35, ADR
 * security-auth-exposure/0016): the setting and the one address, the file passkeys are kept in, the one-time link and the
 * audit file. Every key and id is made up, and each test has a folder of its own.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const setting = require('../src/lib/passkeys/setting');
const { createStore } = require('../src/lib/passkeys/store');
const { createLinks } = require('../src/lib/passkeys/link');
const { createAudit } = require('../src/lib/passkeys/audit');

const NL = String.fromCharCode(10);
const OWNER = 'a1'.repeat(32);
const OTHER = 'b2'.repeat(32);
const HERE = 'https://one.example.com';
const THERE = 'https://two.example.com';
const MINUTE = 60 * 1000;

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);
function same(got, want, msg) { assert(show(got) === show(want), `${msg}: got ${show(got)}, want ${show(want)}`); }
function throwsCode(fn, code) {
  try { fn(); } catch (err) { assert(err.code === code, `it throws ${code}; got ${err.code || err.stack}`); return; }
  throw new Error(`it throws ${code}; it threw nothing`);
}

/** Run fn with these two settings, and put the environment back. */
function withEnv(passkeys, domain, fn) {
  const names = { TAPESTRY_PASSKEYS: passkeys, DOMAIN_NAME: domain };
  const before = Object.fromEntries(Object.keys(names).map((n) => [n, process.env[n]]));
  const put = (values) => { for (const [n, v] of Object.entries(values)) { if (v === undefined) delete process.env[n]; else process.env[n] = v; } };
  put(names);
  try { return fn(); } finally { put(before); }
}

/** A folder that doesn't exist yet, a clock the test moves, and the three parts on both. */
function place(more = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'passkey-files-'));
  const dir = path.join(root, 'passkeys');
  const clock = { at: Date.parse('2030-01-01T00:00:00Z') };
  const now = () => clock.at;
  const store = createStore({ dir, now });
  return {
    root, dir, clock, now, store, links: createLinks({ dir, store, now }), audit: createAudit({ dir, now, ...more }),
    file: (name) => path.join(dir, name), end: () => fs.rmSync(root, { recursive: true, force: true }),
  };
}
function inPlace(fn, more) { const p = place(more); try { return fn(p); } finally { p.end(); } }
const passkey = (id, more = {}) => ({
  id, publicKey: 'cHVibGlj', counter: 0, address: HERE, owner: OWNER, handle: 'aGFuZGxl', synced: true, keptIn: null, transports: [], link: 'link:0011223344556677', by: null, ...more,
});
const mode = (p) => (fs.statSync(p).mode & 0o777).toString(8);

// ── the setting ──────────────────────────────────────────────────────────────
test('unset, empty and off leave passkeys off, with no address and no problem', () => {
  for (const value of [undefined, '', 'off']) {
    withEnv(value, 'one.example.com', () => {
      same([setting.address(), setting.problems(), setting.bootLines()], [null, [], []], `the setting is ${show(value)}`);
    });
  }
});
test('a value nobody knows is a problem that names the setting and not the value', () => {
  for (const value of ['ON', 'true', '1', 'https://one.example.com', 'http://localhost', 'http://localhost:0', 'http://localhost:70000', 'http://localhost:080', 'http://localhost:80/x', 'http://127.0.0.1:8080', ' on']) {
    withEnv(value, 'one.example.com', () => {
      const lines = setting.problems();
      assert(lines.length === 1 && lines[0].includes('TAPESTRY_PASSKEYS'), `${show(value)} is one problem; got ${show(lines)}`);
      assert(!lines[0].includes(`"${value}"`), 'the line leaves the value out');
      same(setting.address(), null, `${show(value)} gives no address`);
    });
  }
});
test('the server\'s start asks this setting too, with the others', () => {
  const start = require('../src/lib/instance-access');
  const lines = () => [start.problems(), start.bootLines()];
  const [problems, boot] = withEnv('off', 'one.example.com', lines);
  withEnv('true', 'one.example.com', () => same(start.problems(), [...problems, ...setting.problems()], 'a problem stops the start'));
  withEnv('on', 'one.example.com', () => same(lines(), [problems, [...boot, ...setting.bootLines()]], 'one more line says where passkeys work'));
  withEnv('on', '203.0.113.5', () => same(lines(), [problems, [...boot, ...setting.bootLines()]], 'or why they don\'t'));
});
test('on gives the one address, https and the full host name', () => {
  for (const name of ['one.example.com', 'ONE.Example.com', ' one.example.com ']) {
    withEnv('on', name, () => same(setting.address(), { origin: HERE, siteId: 'one.example.com' }, `the name is ${show(name)}`));
  }
});
test('on with a name passkeys can\'t use gives no address, and a start-up line says why', () => {
  const cases = {
    'no name': [undefined, '', '  '], 'localhost': ['localhost', 'LOCALHOST', 'one.localhost'],
    'an IP address': ['127.0.0.1', '10.0.0.4', '[::1]', '::1'], 'a port': ['one.example.com:8443', 'one.example.com:443', 'localhost:8080'],
    'not a full host name': ['box', 'one.example.com.', 'https://one.example.com', 'one.example.com/x', 'a@one.example.com', '0x7f.1'],
  };
  for (const [why, names] of Object.entries(cases)) {
    for (const name of names) {
      withEnv('on', name, () => {
        same([setting.address(), setting.problems()], [null, []], `the name is ${show(name)}`);
        const lines = setting.bootLines();
        assert(lines.length === 1 && lines[0].includes('off') && lines[0].includes(why) && lines[0].includes('DOMAIN_NAME'), `${show(name)}: the line says "${why}"; got ${show(lines)}`);
        assert(setting.whyNot().includes(why), 'the command can say the same');
      });
    }
  }
});
test('a localhost address is taken as it is, and a start-up line says so', () => {
  withEnv('http://localhost:8080', 'one.example.com', () => {
    same(setting.address(), { origin: 'http://localhost:8080', siteId: 'localhost' }, 'the address');
    assert(setting.bootLines().length === 1 && setting.bootLines()[0].includes('localhost'), 'one line that says localhost');
  });
});

// ── the store ────────────────────────────────────────────────────────────────
test('reading makes no folder, and an empty store has no passkey', () => inPlace(({ store, dir }) => {
  same([store.live(OWNER, HERE), store.byId('x'), store.handleFor(OWNER)], [[], null, null], 'nothing is there');
  assert(!fs.existsSync(dir), 'no folder is made');
}));
test('a saved passkey is found by a new store on the same folder, in a file only its user can read', () => inPlace(({ store, dir, file, now }) => {
  const { n, mark } = store.add(passkey('one'));
  same([n, /^[0-9a-f]{32}$/.test(mark)], [1, true], 'the first is number 1, with a random mark');
  const again = createStore({ dir, now });
  same([again.live(OWNER, HERE).map((p) => p.n), again.byId('one').publicKey, again.handleFor(OWNER)], [[1], 'cHVibGlj', 'aGFuZGxl'], 'what the new store finds');
  same([mode(dir), mode(file('passkeys.json'))], ['700', '600'], 'the modes');
  same(fs.readdirSync(dir), ['passkeys.json'], 'no other file is left');
}));
test('a passkey counts for its owner at its address and for nobody else', () => inPlace(({ store }) => {
  const one = store.add(passkey('one'));
  same([store.live(OTHER, HERE), store.live(OWNER, THERE)], [[], []], 'another owner, another address');
  same([store.stands(one, OWNER, HERE), store.stands(one, OTHER, HERE), store.stands(one, OWNER, THERE)], [true, false, false], 'whether it stands');
  const { n, mark } = one;
  for (const other of [{ n: 2, mark }, { n, mark: 'f'.repeat(32) }, { n }, { mark }, {}, null, undefined, 1, 'x']) same(store.stands(other, OWNER, HERE), false, `${show(other)} is not that passkey`);
}));
test('a passkey made after the files are gone is not taken for an earlier one', () => {
  const gone = {
    'the folder': ({ dir }) => fs.rmSync(dir, { recursive: true }),
    'passkeys.json': ({ file }) => fs.rmSync(file('passkeys.json')),
  };
  for (const [what, deletes] of Object.entries(gone)) inPlace((p) => {
    const first = p.store.add(passkey('one'));
    p.store.add(passkey('two', { link: 'link:2' }));
    p.store.remove(1); p.store.remove(2);
    deletes(p);
    const again = p.store.add(passkey('three', { link: 'link:3' }));
    same([p.store.stands(again, OWNER, HERE), p.store.stands(first, OWNER, HERE)], [true, false], `${what}: the new one counts, and the first doesn't`);
  });
});
test('a new mark ends what the chosen passkeys opened, and they go on counting', () => inPlace(({ store, file, dir }) => {
  store.endSessions(() => true);
  assert(!fs.existsSync(dir), 'with no passkey no file is made');
  const [one, two] = [store.add(passkey('one')), store.add(passkey('two', { link: 'link:2' }))];
  store.endSessions((p) => p.n === 1);
  same([store.stands(one, OWNER, HERE), store.stands(two, OWNER, HERE), store.live(OWNER, HERE).map((p) => p.n)], [false, true, [1, 2]], 'the first alone');
  const before = fs.readFileSync(file('passkeys.json'), 'utf8');
  store.endSessions(() => false);
  same(fs.readFileSync(file('passkeys.json'), 'utf8') === before, true, 'with none chosen the file is left alone');
}));
test('ten can be kept for one owner at one address, and the eleventh is refused', () => inPlace(({ store }) => {
  for (let i = 1; i <= 10; i += 1) store.add(passkey(`p${i}`, { link: `link:${i}` }));
  throwsCode(() => store.add(passkey('p11', { link: 'link:11' })), 'too-many');
  store.remove(4);
  same(store.add(passkey('p11', { link: 'link:11' })).n, 11, 'after a removal there is room, and no number is used again');
}));
test('one id, and one link, is saved once', () => inPlace(({ store }) => {
  store.add(passkey('one', { link: 'link:aa' }));
  throwsCode(() => store.add(passkey('one', { link: 'link:bb' })), 'already-saved');
  throwsCode(() => store.add(passkey('two', { link: 'link:aa' })), 'link-used');
  store.remove(1);
  throwsCode(() => store.add(passkey('two', { link: 'link:aa' })), 'link-used');
  store.add(passkey('three', { link: null, by: 1 }));
  store.add(passkey('four', { link: null, by: 1 }));
}));
test('a removed passkey stops counting at once, for a store of another process too', () => inPlace(({ store, dir, now, file }) => {
  const one = store.add(passkey('one')); store.add(passkey('two', { link: 'link:2' }));
  const before = fs.readFileSync(file('passkeys.json'), 'utf8');
  const other = createStore({ dir, now });
  same([other.remove(1), other.remove(1), other.remove(9)], [true, false, false], 'only the first removal does something');
  same([store.live(OWNER, HERE).map((p) => p.n), store.stands(one, OWNER, HERE), store.byId('one').removed], [[2], false, true], 'the first store follows');
  same(fs.readFileSync(file('passkeys.json'), 'utf8') === before, true, 'a removal leaves the passkeys file alone');
  throwsCode(() => store.used('one', 0), 'not-live');
}));
test('the counter must rise where a device keeps one, and is judged again as it is saved', () => inPlace(({ store, clock }) => {
  store.add(passkey('one')); clock.at += MINUTE;
  store.used('one', 0); store.used('one', 0);
  same(store.byId('one').lastUsed, '2030-01-01T00:01:00.000Z', 'the use is dated');
  store.used('one', 5);
  for (const n of [5, 4, 0]) throwsCode(() => store.used('one', n), 'counter');
  store.used('one', 6);
  same(store.byId('one').counter, 6, 'the last good one is kept');
}));
test('a damaged file stops every use and is left as it is', () => {
  for (const text of ['', '{', '[]', 'null', '{"version":2,"next":1,"passkeys":[]}', '{"version":1,"next":1}', '{"version":1,"next":2,"passkeys":[{"n":1}]}']) {
    inPlace(({ store, file, dir }) => {
      fs.mkdirSync(dir); fs.writeFileSync(file('passkeys.json'), text);
      for (const fn of [() => store.live(OWNER, HERE), () => store.byId('one'), () => store.add(passkey('one')), () => store.used('one', 1), () => store.remove(1), () => store.endSessions(() => true)]) throwsCode(fn, 'damaged');
      same([store.stands({ n: 1, mark: 'x' }, OWNER, HERE), fs.readFileSync(file('passkeys.json'), 'utf8')], [false, text], `the file holds ${show(text)}`);
    });
  }
});
test('when the removals can\'t be read, no passkey counts', () => inPlace(({ store, file }) => {
  const one = store.add(passkey('one'));
  fs.writeFileSync(file('removed'), 'not a folder');
  throwsCode(() => store.live(OWNER, HERE), 'damaged');
  same(store.stands(one, OWNER, HERE), false, 'it does not stand');
}));
test('a write that fails leaves the file that was there', () => inPlace(({ store, file }) => {
  store.add(passkey('one'));
  const before = fs.readFileSync(file('passkeys.json'), 'utf8');
  const { renameSync } = fs;
  fs.renameSync = () => { throw Object.assign(new Error('no room'), { code: 'ENOSPC' }); };
  try { throwsCode(() => store.add(passkey('two', { link: 'link:2' })), 'ENOSPC'); } finally { fs.renameSync = renameSync; }
  same([fs.readFileSync(file('passkeys.json'), 'utf8') === before, fs.readdirSync(path.dirname(file('x')))], [true, ['passkeys.json']], 'the old file, and nothing beside it');
}));

test('a passkey, a use and a removal are on the disk before they are told', () => inPlace(({ store, dir }) => {
  const { openSync, fsyncSync } = fs;
  const at = new Map(); let flushed = [];
  fs.openSync = (p, ...rest) => { const fd = openSync(p, ...rest); at.set(fd, path.relative(dir, String(p)).replace(/^(passkeys\.json)\..*/, '$1')); return fd; };
  fs.fsyncSync = (fd) => { flushed.push(at.get(fd)); return fsyncSync(fd); };
  const of = (fn) => { flushed = []; fn(); return flushed; };
  try {
    same(of(() => store.add(passkey('one'))), ['passkeys.json', ''], 'a passkey: the file, then the folder it was renamed in');
    same(of(() => store.used('one', 0)), ['passkeys.json', ''], 'a use');
    same(of(() => store.remove(1)), ['removed/1', 'removed', ''], 'a removal: its file, and both folders');
  } finally { Object.assign(fs, { openSync, fsyncSync }); }
}));

// ── the link ─────────────────────────────────────────────────────────────────
const secretOf = (url) => new URL(url).hash.slice(1).replace(/^setup=/, '');
test('a link opens the sign-in page, with its secret after the #', () => inPlace(({ links, clock }) => {
  const made = links.make({ owner: OWNER, address: HERE, by: 'host' });
  const url = new URL(made.url);
  same([url.origin, url.pathname, url.search], [HERE, '/sign-in', ''], 'the address');
  same([Buffer.from(secretOf(made.url), 'base64url').length, Date.parse(made.expires) - clock.at], [32, 15 * MINUTE], '32 bytes, 15 minutes');
}));
test('only the hash of a link is on disk', () => inPlace(({ links, dir, file }) => {
  const secret = secretOf(links.make({ owner: OWNER, address: HERE, by: 'host' }).url);
  const forms = [secret, Buffer.from(secret, 'base64url').toString('hex'), Buffer.from(secret, 'base64url').toString('base64')];
  for (const name of fs.readdirSync(dir)) for (const f of forms) assert(!fs.readFileSync(file(name), 'utf8').includes(f), `${name} holds the secret`);
  same(mode(file('link.json')), '600', 'the mode');
}));
test('a link is good until its time is up, and for its owner and address alone', () => inPlace(({ links, clock }) => {
  const s = secretOf(links.make({ owner: OWNER, address: HERE, by: 'host' }).url);
  const at = { owner: OWNER, address: HERE };
  const { name, by } = links.check(s, at);
  same([/^link:[0-9a-f]{16}$/.test(name), by], [true, null], 'it is good, and answers its short name; no passkey approved it');
  same([links.check(s, { ...at, owner: OTHER }), links.check(s, { ...at, address: THERE })], [null, null], 'another owner, another address');
  for (const wrong of ['', undefined, null, 5, {}, `${s}A`, s.slice(1), 'A'.repeat(43)]) same(links.check(wrong, at), null, `the secret ${show(wrong)}`);
  clock.at += 15 * MINUTE - 1; assert(links.check(s, at), 'good to the last moment');
  clock.at += 1; same(links.check(s, at), null, 'its time is up');
  clock.at -= 24 * 60 * MINUTE; same(links.check(s, at), null, 'a clock set back a day does not make it good for longer than an hour');
}));
test('a link lasts an hour at most', () => inPlace(({ links, clock }) => {
  const make = (minutes) => links.make({ owner: OWNER, address: HERE, by: 'host', minutes });
  same(Date.parse(make(60).expires) - clock.at, 60 * MINUTE, 'an hour');
  for (const m of [61, 0, -1, 1.5, NaN, '15']) throwsCode(() => make(m), 'minutes');
}));
test('a newer link cancels the one before it', () => inPlace(({ links }) => {
  const at = { owner: OWNER, address: HERE };
  const first = secretOf(links.make({ ...at, by: 'host' }).url);
  const second = secretOf(links.make({ ...at, by: 'host' }).url);
  same([links.check(first, at), links.check(second, at) !== null], [null, true], 'the first and the second');
}));
test('a link is spent when a passkey is saved with it, and not before', () => inPlace(({ links, store }) => {
  const at = { owner: OWNER, address: HERE };
  const s = secretOf(links.make({ ...at, by: 'host' }).url);
  const { name } = links.check(s, at);
  same(links.check(s, at).name, name, 'looking at it spends nothing');
  store.add(passkey('one', { link: name }));
  same(links.check(s, at), null, 'spent');
  store.remove(1);
  same(links.check(s, at), null, 'and still spent once that passkey is removed');
}));
test('removing the passkey that approved a link cancels the link', () => inPlace(({ links, store }) => {
  const at = { owner: OWNER, address: HERE };
  const one = store.add(passkey('one'));
  const s = secretOf(links.make({ ...at, by: one }).url);
  same(links.check(s, at).by, 1, 'good while the passkey stands, and says which it is');
  store.remove(1);
  same(links.check(s, at), null, 'cancelled');
}));
test('a damaged link file is no link', () => {
  for (const text of ['', '{', 'null', '[]', '{}']) inPlace(({ links, dir, file }) => {
    fs.mkdirSync(dir); fs.writeFileSync(file('link.json'), text);
    same(links.check('A'.repeat(43), { owner: OWNER, address: HERE }), null, `the file holds ${show(text)}`);
  });
});

// ── the audit file ───────────────────────────────────────────────────────────
const lines = (p, name = 'audit.log') => fs.readFileSync(p.file(name), 'utf8').trim().split(NL).map((l) => JSON.parse(l));
test('each event is one line with the time, the event, the passkey and the reason', () => inPlace((p) => {
  p.audit.write('link-made', { reason: 'by-host' }); p.audit.write('added', { passkey: 2, by: 1, reason: 'by-link' }); p.audit.write('signed-in', { passkey: 1 });
  const at = '2030-01-01T00:00:00.000Z';
  same(lines(p), [{ at, event: 'link-made', reason: 'by-host' }, { at, event: 'added', passkey: 2, by: 1, reason: 'by-link' }, { at, event: 'signed-in', passkey: 1 }], 'the lines');
  same(mode(p.file('audit.log')), '600', 'the mode');
}));
test('a line takes only the events, reasons and numbers it knows', () => inPlace((p) => {
  for (const args of [['opened'], ['added', { passkey: 'long-id' }], ['added', { passkey: 1, by: 'long-id' }], ['refused', { reason: 'the secret is x' }], ['added', { passkey: 1, id: 'x' }]]) throwsCode(() => p.audit.write(...args), 'audit-words');
  assert(!fs.existsSync(p.file('audit.log')), 'nothing was written');
}));
test('refusals are written five a minute, and the next line counts the rest', () => inPlace((p) => {
  for (let i = 0; i < 200; i += 1) p.audit.refused({ reason: 'not-accepted' });
  const refused = () => lines(p, 'refused.log');
  same(refused().length, 5, 'five lines');
  p.clock.at += MINUTE; p.audit.refused({ reason: 'not-accepted' });
  same([refused().length, refused()[5].left_out], [6, 195], 'the sixth says how many were left out');
  p.audit.write('removed', { passkey: 1 });
  same(lines(p).map((l) => l.event), ['removed'], 'an owner\'s event is never held back');
}));
test('however many are refused, the lines of what was done stay', () => inPlace((p) => {
  for (const [event, detail] of [['link-made', { reason: 'by-host' }], ['added', { passkey: 1, reason: 'by-link' }], ['signed-in', { passkey: 1 }]]) p.audit.write(event, detail);
  for (let i = 0; i < 200; i += 1) { p.clock.at += MINUTE; p.audit.refused({ reason: 'not-accepted' }); }
  same(lines(p).map((l) => l.event), ['link-made', 'added', 'signed-in'], 'they are all there');
  same(fs.readdirSync(p.dir).sort(), ['audit.log', 'refused.1.log', 'refused.log'], 'the refusals have two files of their own');
  for (const name of ['refused.1.log', 'refused.log']) assert(fs.statSync(p.file(name)).size <= 2000 && mode(p.file(name)) === '600', `${name} is within its size, for its user alone`);
}, { maxBytes: 2000 }));
test('the file and the one before it stay within their size', () => inPlace((p) => {
  for (let i = 0; i < 400; i += 1) p.audit.write('signed-in', { passkey: 1 });
  same(fs.readdirSync(p.dir).sort(), ['audit.1.log', 'audit.log'], 'two files');
  for (const name of ['audit.1.log', 'audit.log']) assert(fs.statSync(p.file(name)).size <= 2000, `${name} is within its size`);
  same(lines(p).every((l) => l.event === 'signed-in'), true, 'each line is whole');
}, { maxBytes: 2000 }));
test('write throws when the line can\'t be written; note and refused warn and go on', () => inPlace((p) => {
  fs.writeFileSync(p.dir, 'a file where the folder goes');
  let threw = false; try { p.audit.write('added', { passkey: 1 }); } catch { threw = true; }
  assert(threw, 'write throws');
  const said = []; const { warn } = console; console.warn = (l) => said.push(l);
  try { p.audit.note('removed', { passkey: 1 }); p.audit.refused({ reason: 'not-accepted' }); } finally { console.warn = warn; }
  same(said.length, 2, 'one warning each');
}));

async function run() {
  console.log(`${NL}=== passkey files ===`);
  let pass = 0; let fail = 0; const failures = [];
  for (const [name, fn] of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass++; } catch (err) {
      console.log(`  FAIL  ${name}${NL}        ${err.message}`); failures.push({ name, message: err.message }); fail++;
    }
  }
  console.log(`${NL}passkey files: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
