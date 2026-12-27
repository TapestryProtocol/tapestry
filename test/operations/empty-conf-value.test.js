'use strict';
/**
 * An empty quoted conf value reads as unset — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/68-paths-from-settings.md (AC9, AC10)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0068-paths-from-settings.md (Decision 8)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/68-paths-from-settings.test-plan.md
 *
 * Stack-free. Conf files are written in a temp folder and read through BRAINSTORM_CONF_PATH, with
 * TAPESTRY_SETTINGS_PATH beside them. The real getConfigFromFile, getAdminPubkeys and admin handlers run in child
 * processes (test/helpers/instancePathsChild.js, nothing under /etc or the data folder reachable), with a request and a
 * response of the test's own.
 *
 *   EC1 KEY="" and KEY='', bare or after `export `, answer the default given, without bash
 *   EC2 every other line reads as before; A="" above B="x" answers A's default and B's x
 *   EC3 getAdminPubkeys: [] for BRAINSTORM_ADMIN_PUBKEYS="", the keys for a set value, the settings' list when it has one
 *   EC4 BRAINSTORM_OWNER_PUBKEY="": no owner and no admin listed, no key is the owner's, sign-in says the key is not set
 *   EC5 BRAINSTORM_PUBLISH_LOCAL_ONLY="" in the conf counts as absent; "true" still counts
 *   EC6 no JavaScript reads BRAINSTORM_MANAGER_PUBKEYS
 *   EC7 the first admin added to a list read from BRAINSTORM_ADMIN_PUBKEYS="" is the list's only entry
 *   EC8 add and remove save only 64-hex keys, lower-case, once each, so a "" entry already saved goes at the next one
 *   EC9 lifecycle's readAdmins answers only hex keys, as before, and reads a saved list as EC8's routes save it
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: an empty quoted conf value reads as unset');

const NL = String.fromCharCode(10);
const CHILD = path.join(ROOT, 'test/helpers/instancePathsChild.js');
const OWNER = 'aa'.repeat(32);
const K1 = '11'.repeat(32);
const K2 = '22'.repeat(32);
const K3 = '33'.repeat(32);
const KU = 'cd'.repeat(32);
const HEX65 = `${'ab'.repeat(32)}c`;
const NPUB = require(path.join(ROOT, 'node_modules/nostr-tools')).nip19.npubEncode('ef'.repeat(32));

/**
 * Run `code` (the body of an async function given ctx) in a child whose conf holds `conf` lines and whose settings
 * file holds `settings` (none when null). Answers the step's result, or throws its error.
 */
function inChild(code, { conf = [], settings = null } = {}) {
  const dir = tmp('empty-conf-');
  const confFile = path.join(dir, 'brainstorm.conf');
  const settingsFile = path.join(dir, 'settings.json');
  fs.writeFileSync(confFile, conf.join(NL) + NL);
  if (settings !== null) fs.writeFileSync(settingsFile, JSON.stringify(settings));
  const env = { ...process.env, BRAINSTORM_CONF_PATH: confFile, TAPESTRY_SETTINGS_PATH: settingsFile, BRAINSTORM_BASE_DIR: path.join(dir, 'data'), HOME: path.join(dir, 'home') };
  for (const k of ['BRAINSTORM_OWNER_PUBKEY', 'BRAINSTORM_ADMIN_PUBKEYS', 'BRAINSTORM_PUBLISH_LOCAL_ONLY', 'TA_PUBKEY', 'TASK_QUEUE_ENABLED', 'NEO4J_PASSWORD']) delete env[k];
  fs.mkdirSync(env.HOME);
  const specFile = path.join(dir, 'spec.json');
  const outFile = path.join(dir, 'out.json');
  fs.writeFileSync(specFile, JSON.stringify({ steps: [{ name: 'ec', eval: code }] }));
  const r = spawnSync(process.execPath, [CHILD, specFile, outFile], { cwd: ROOT, env, encoding: 'utf8', timeout: 120000 });
  let data = null;
  try { data = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* below */ }
  assert(data, `the child wrote no record: ${String(r.stderr || '').split(NL).slice(-6).join(' | ')}`);
  assert(!data.errors.ec, `the child's step failed: ${String(data.errors.ec).split(NL).slice(0, 3).join(' | ')}`);
  return { result: data.results.ec, settingsFile, settings: () => (fs.existsSync(settingsFile) ? JSON.parse(fs.readFileSync(settingsFile, 'utf8')) : null) };
}

/** getConfigFromFile for each [key, default], with every execSync and execFileSync call counted: { answers, bash }. */
const READ_KEYS = (pairs) => `
  const cp = ctx.requireModule('child_process');
  const bash = [];
  for (const name of ['execSync', 'execFileSync']) {
    const real = cp[name];
    cp[name] = (...args) => { bash.push(name); return real.apply(cp, args); };
  }
  const { getConfigFromFile } = ctx.require('src/utils/config');
  const answers = {};
  for (const [key, def] of ${show(pairs)}) {
    const before = bash.length;
    answers[key] = { value: getConfigFromFile(key, def), bash: bash.length > before };
  }
  return answers;`;

const EMPTY_LINES = ['FIRST_EMPTY_DQ=""', "SECOND_EMPTY_SQ=''", 'export THIRD_EMPTY_DQ=""', "export FOURTH_EMPTY_SQ=''"];

test('EC1: KEY="" and KEY=\'\', bare or after `export `, answer the default given, and bash is not asked', () => {
  const keys = ['FIRST_EMPTY_DQ', 'SECOND_EMPTY_SQ', 'THIRD_EMPTY_DQ', 'FOURTH_EMPTY_SQ'];
  for (const def of [null, '', 'neo4j', 42]) {
    const { result } = inChild(READ_KEYS(keys.map((k) => [k, def])), { conf: EMPTY_LINES });
    for (const k of keys) {
      assert(result[k].value === def, `${k} written empty answers the default ${show(def)} (AC9, ADR Decision 8); got ${show(result[k].value)}`);
      assert(result[k].bash === false, `${k} written empty is answered without bash; bash was called`);
    }
  }
});

test('EC2: a quoted value, an unquoted one, an absent key and KEY= with nothing after it read as before; A="" above B="x" answers A\'s default and B\'s x', () => {
  const conf = ['QUOTED_DQ="double"', "QUOTED_SQ='single'", 'export EXPORTED_DQ="exported"', 'UNQUOTED_VALUE=bare', 'NOTHING_AFTER=', 'UPPER_EMPTY=""', 'LOWER_SET="x"'];
  const { result } = inChild(READ_KEYS([['QUOTED_DQ', 'd'], ['QUOTED_SQ', 'd'], ['EXPORTED_DQ', 'd'], ['UNQUOTED_VALUE', 'd'], ['ABSENT_KEY', 'd'], ['NOTHING_AFTER', 'd'], ['UPPER_EMPTY', 'd'], ['LOWER_SET', 'd']]), { conf });
  const want = { QUOTED_DQ: 'double', QUOTED_SQ: 'single', EXPORTED_DQ: 'exported', UNQUOTED_VALUE: 'bare', ABSENT_KEY: 'd', NOTHING_AFTER: 'd', UPPER_EMPTY: 'd', LOWER_SET: 'x' };
  for (const [k, v] of Object.entries(want)) assert(result[k].value === v, `${k} answers ${show(v)} as before; got ${show(result[k].value)}`);
  assert(result.NOTHING_AFTER.bash === true && result.ABSENT_KEY.bash === true, 'KEY= with nothing after it, and an absent key, still go on to bash, as before');
});

test('EC3: getAdminPubkeys() is [] for BRAINSTORM_ADMIN_PUBKEYS="", the keys for a set value, and the settings\' list when it has one', () => {
  const ADMINS = "return ctx.require('src/utils/config').getAdminPubkeys();";
  const empty = inChild(ADMINS, { conf: ['export BRAINSTORM_ADMIN_PUBKEYS=""'] }).result;
  assert(show(empty) === '[]', `an empty admin list answers [] (AC9); got ${show(empty)}`);
  const set = inChild(ADMINS, { conf: [`export BRAINSTORM_ADMIN_PUBKEYS="${K1},${K2}"`] }).result;
  assert(show(set) === show([K1, K2]), `a set value answers its keys; got ${show(set)}`);
  const fromSettings = inChild(ADMINS, { conf: ['export BRAINSTORM_ADMIN_PUBKEYS=""'], settings: { adminPubkeys: [K3] } }).result;
  assert(show(fromSettings) === show([K3]), `the settings' list wins when it has one; got ${show(fromSettings)}`);
});

test('EC4: with BRAINSTORM_OWNER_PUBKEY="", the roster lists no owner and no admin, no key is the owner\'s, and a sign-in starts as it does with an owner set', () => {
  const { result } = inChild(`
    const keys = ctx.require('src/utils/assistantKeys');
    const roster = await keys.listInstanceAssistants({ includeAdmins: true });
    const owners = ['', '""', ${show(OWNER)}].map((k) => keys.isInstanceOwner(k));
    const res = ctx.response();
    ctx.require('src/middleware/auth.js').handleAuthVerify({ body: { pubkey: ${show(K1)} }, session: {} }, res);
    return { roster: roster.map((r) => [r.role, r.accountPubkey]), owners, owner: ctx.require('src/utils/config').getConfigFromFile('BRAINSTORM_OWNER_PUBKEY') || null, signIn: res.body };
  `, { conf: ['export BRAINSTORM_OWNER_PUBKEY=""', 'export BRAINSTORM_ADMIN_PUBKEYS=""'] });
  const listed = result.roster.filter(([role]) => role === 'owner' || role === 'admin');
  assert(listed.length === 0, `no owner and no admin is listed, where each was listed with the key "" (AC9); got ${show(listed)}`);
  assert(result.owners.every((x) => x === false), `no key is the owner's; got ${show(result.owners)}`);
  assert(result.owner === null, `the owner key the sign-in reads is not set; got ${show(result.owner)}`);
  assert(result.signIn && show(Object.keys(result.signIn)) === show(['authorized', 'challenge']) && result.signIn.authorized === true, `starting a sign-in answers as it does with an owner set (ADR security-auth-exposure/0011 Decision 1); got ${show(result.signIn)}`);
});

test('EC5: getPublishPolicy() with BRAINSTORM_PUBLISH_LOCAL_ONLY="" in the conf: not local-only, source default; with "true", local-only, source configuration', () => {
  const POLICY = "return ctx.require('src/api/publish-policy').getPublishPolicy();";
  const empty = inChild(POLICY, { conf: ['export BRAINSTORM_PUBLISH_LOCAL_ONLY=""'] }).result;
  assert(empty.localOnly === false && empty.source === 'default', `an empty value in the conf counts as absent (AC9); got ${show(empty)}`);
  const on = inChild(POLICY, { conf: ['export BRAINSTORM_PUBLISH_LOCAL_ONLY="true"'] }).result;
  assert(on.localOnly === true && on.source === 'configuration', `"true" in the conf still counts; got ${show(on)}`);
});

test('EC6: no JavaScript under src/, bin/ or lib/ reads BRAINSTORM_MANAGER_PUBKEYS', () => {
  const r = spawnSync('git', ['grep', '-l', 'BRAINSTORM_MANAGER_PUBKEYS', '--', 'src/*.js', 'bin/*.js', 'lib/*.js'], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0 && r.status !== 1) return 'skip';
  const files = r.stdout.split(NL).filter(Boolean);
  for (const f of files) {
    const code = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert(!/getConfigFromFile\(\s*['"]BRAINSTORM_MANAGER_PUBKEYS|process\.env\.BRAINSTORM_MANAGER_PUBKEYS|\.BRAINSTORM_MANAGER_PUBKEYS\b/.test(code), `${f} reads BRAINSTORM_MANAGER_PUBKEYS; the story says nothing does (AC9)`);
  }
  return undefined;
});

const ADD = (key) => `
  const admin = ctx.require('src/api/admin');
  const res = ctx.response();
  await admin.handleAddAdmin({ body: { identifier: ${show(key)} }, session: { pubkey: ${show(OWNER)} } }, res);
  const list = ctx.response();
  await admin.handleListAdmins({ session: { pubkey: ${show(OWNER)} } }, list);
  return { status: res.statusCode, body: res.body, listed: (list.body && list.body.admins || []).map((a) => a.pubkey) };`;
const REMOVE = (key) => `
  const admin = ctx.require('src/api/admin');
  const res = ctx.response();
  await admin.handleRemoveAdmin({ body: { pubkey: ${show(key)} }, session: { pubkey: ${show(OWNER)} } }, res);
  return { status: res.statusCode, body: res.body };`;
const CONF = [`export BRAINSTORM_OWNER_PUBKEY="${OWNER}"`, 'export BRAINSTORM_ADMIN_PUBKEYS=""'];

test('EC7: with BRAINSTORM_ADMIN_PUBKEYS="" and no settings.json, the first admin added is the saved list\'s only entry, and the list shows it alone', () => {
  const c = inChild(ADD(K1), { conf: CONF });
  assert(c.result.body && c.result.body.success === true, `the add succeeds; got ${show(c.result)}`);
  const saved = c.settings();
  assert(saved && show(saved.adminPubkeys) === show([K1]), `settings.json holds adminPubkeys of the key added alone (AC10); got ${show(saved && saved.adminPubkeys)}`);
  assert(show(c.result.listed) === show([K1]), `/api/admin/list lists it alone; got ${show(c.result.listed)}`);
});

/**
 * A saved list with every shape the admin routes clean (ADR Decision 8, as lifecycle's realPubkeys reads a list): the
 * two quote characters, an empty entry, K1, KU in upper case and again in lower case, K3 with a space after it, an npub
 * and a 65-character hex string. Sign-in keys are lower-case hex (nostr-tools won't hash an event whose pubkey isn't),
 * so KU and K3 are kept in that form, once each; the npub, the 65-character string and the empty ones go.
 */
const START = { adminPubkeys: ['""', '', K1, KU.toUpperCase(), KU, `${K3} `, NPUB, HEX65] };

test('EC8: from a saved list of "", an empty entry, keys in odd forms, an npub and a 65-hex string, add and remove save each key once, lower-case, and nothing else', () => {
  const added = inChild(ADD(K2), { conf: CONF, settings: START });
  assert(added.result.body && added.result.body.success === true, `the add succeeds; got ${show(added.result)}`);
  assert(show(added.settings().adminPubkeys) === show([K1, KU, K3, K2]), `add saves only 64-hex keys, lower-case, once each (AC10); got ${show(added.settings().adminPubkeys)}`);
  const removed = inChild(REMOVE(K1), { conf: CONF, settings: START });
  assert(removed.result.body && removed.result.body.success === true, `the remove succeeds; got ${show(removed.result)}`);
  assert(show(removed.settings().adminPubkeys) === show([KU, K3]), `remove saves only 64-hex keys, so the "" entries, the npub and the 65-hex string go too; got ${show(removed.settings().adminPubkeys)}`);
  const upper = inChild(REMOVE(KU), { conf: CONF, settings: START });
  assert(upper.result.body && upper.result.body.success === true, `removing KU finds it though it was saved in upper case; got ${show(upper.result)}`);
  assert(show(upper.settings().adminPubkeys) === show([K1, K3]), `and saves the list without it in either form; got ${show(upper.settings().adminPubkeys)}`);
  const onlyBad = inChild(ADD(K2), { conf: CONF, settings: { adminPubkeys: [NPUB, HEX65, KU.toUpperCase()] } });
  assert(show(onlyBad.settings().adminPubkeys) === show([KU, K2]), `an add over a list of an npub, a 65-hex string and an upper-case key saves [KU, K2]; got ${show(onlyBad.settings().adminPubkeys)}`);
});

test('EC9: lifecycle\'s readAdmins answers only hex keys, as before', () => {
  const READ = "return ctx.require('src/operations/catalog/lifecycle/_identity').readAdmins();";
  const fromConf = inChild(READ, { conf: CONF }).result;
  assert(show(fromConf.pubkeys) === '[]' && fromConf.from === 'launch-settings', `an empty conf list reads as none; got ${show(fromConf)}`);
  const fromSettings = inChild(READ, { conf: CONF, settings: START }).result;
  assert(show(fromSettings.pubkeys) === show([K1, KU, K3]) && fromSettings.from === 'settings', `a saved list reads as the admin routes save it (EC8): its "" entries, the npub and the 65-hex string dropped, the rest lower-case once each; got ${show(fromSettings)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
