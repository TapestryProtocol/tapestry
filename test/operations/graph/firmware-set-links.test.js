'use strict';
/**
 * The nodes for firmware's set links are firmware's own — its own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/95-firmware-set-links-are-firmwares.md (AC1–AC12)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0095-firmware-set-links-are-firmwares.md (Decisions
 *          1–6, Implementation notes)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/95-firmware-set-links-are-firmwares.test-plan.md
 *
 * Stack-free: the real catalog over test/helpers/graphFake.js, called in children that hold the run's assistant key and
 * firmware folder (graphOpsSuite's childEnv), as list-misfits-whole-graph.test.js calls it. Each child counts the reads
 * the operations make through the graph seam.
 *
 * LINKS is test/helpers/wholeMisfitsGraph.js's seed with addSetLinks: the nodes lifecycle seed-firmware leaves for
 * firmware's set links, with their install record, and their look-alikes (its comment says what each is). INSTALLED is
 * the graph a first lifecycle seed-firmware run leaves over a copy of firmware/active, as seed-firmware.test.js's SF3
 * builds it. NOKEY and EMPTY are LINKS with no assistant key, and with the firmware folder pointed at an empty folder.
 *
 * Story graph-operations-first-slice #110 (ADR 0110 Decision 3): what firmware made is read from the installed-firmware
 * list, not the files nor a node's install record. LINKS holds that list (wholeMisfitsGraph names the 22 in it, and no
 * look-alike), isFirmwareSetLink answers false for every input, letterFiles is empty, and a firmware folder that is
 * empty, missing, broken or throws changes nothing. Each child loads the reader before its calls, as the operations
 * route does.
 *
 *   FL1  firmwareNodeAddresses answers the addresses the installed-firmware list names; letterFiles is empty
 *   FL2  isFirmwareSetLink is false even for the install's record; isFirmwareOwn holds for a listed node and a header
 *   FL3  isFirmwareSetLink is false for anything short of that, and never throws
 *   FL4  every set link's node a seed-firmware run leaves is firmware's because its list names it
 *   FL5  graph list-misfits with no concept lists the 22 under firmware, counted there
 *   FL6  the same, a page of five at a time, to the same totals
 *   FL7  the look-alikes stay in the top-level list (guard)
 *   FL8  graph describe-node of each look-alike answers firmware false (guard)
 *   FL9  graph describe-node of one of the 22 answers firmware true and origin firmware, the rest as alike's
 *   FL10 the stand-in addresses stay out of the address list (guard)
 *   FL11 no new read: the walk's reads, WG1's two columns, DN0 as it was, an old cursor taken
 *   FL12 with no assistant key the 22 are the top-level list's; with no firmware folder to read, they stay firmware's
 *   FL13 isFirmwareNode answers as the address list does, for every address (guard)
 *   FL14 the words the declarations give agents
 *   FL15 the story's merge changed nothing under the paths it keeps
 *   FL16 a record longer than graph describe-node answers marks nothing (review 95, finding 7)
 *   FL17 over INSTALLED, graph list-misfits gives the fresh install's figures, worked out from the target (review 95,
 *        finding 3)
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const WM = require('../../helpers/wholeMisfitsGraph');
const G = require('../../helpers/graphFake');
const F = require('../../helpers/seedFirmwareFixtures');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the nodes for firmware\'s set links are firmware\'s own');

const LM = path.join(ROOT, 'src/operations/catalog/graph/list-misfits.js');
const DN = path.join(ROOT, 'src/operations/catalog/graph/describe-node.js');
const TASK_ID = [/\b[A-Z]\d+\.\d+/, /\bP-\d+/];
const SET_FILE = /^concepts\/[^/]+\/sets\/[^/]+\.json$/;
/**
 * DN0 as story 66 wrote it: this story reads its two record columns and doesn't change it (AC6). A later story that
 * changes DN0 changes this copy with it; the guard is that this one didn't.
 */
const DN0_TODAY = 'MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange\n  RETURN n, n:ConceptHeader OR n:ListHeader AS isHeader, n:Superset AS isSuperset, n:Set AS isSet,\n         n.id AS id, n.kind AS kind, n.created_at AS createdAt, n.sentTo AS sentTo, n.sentIds AS sentIds,\n         n.cameFrom AS cameFrom, n.installed AS installed';
/**
 * The look-alikes the owner's point of view keeps: theirs is another author's, so only everyone's keeps it. oldSet,
 * recordOnly and bigRecord are review 95's findings 1 and 7.
 */
const OWN_ALIKES = ['alike', 'halfInstalled', 'halfCameFrom', 'otherFile', 'elementFile', 'badRecord', 'badRecord2', 'oldSet', 'recordOnly', 'bigRecord'];
const ALIKES = [...OWN_ALIKES, 'theirs'];

const byKey = (elements, key) => elements.find((e) => e.tapestryKey === key) || null;
const notJudged = (d) => d.notJudged;

/** `body` run in a child over the graph in `file`, with the graph seam the fake and every read counted. → out */
function childRun(file, body, { env = {} } = {}) {
  const dir = path.dirname(file);
  const outFile = path.join(dir, `out-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
  const script = path.join(dir, `child-${Date.now()}-${Math.random().toString(16).slice(2)}.js`);
  fs.writeFileSync(script, `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
const FILE = ${JSON.stringify(file)};
const TA = ${JSON.stringify(TA)};
const out = {};
const settle = async (f) => { try { return { value: await f() }; } catch (e) { return { threw: true, code: e && e.code, message: String(e && e.message), stack: e && e.code ? undefined : String(e && e.stack) }; } };
(async () => {
  try {
    const G = require(ROOT + '/test/helpers/graphFake.js');
    const fake = G.fakeGraph(FILE);
    const reads = [];
    Object.assign(require(ROOT + '/src/operations/graph.js'), fake, { read: (cypher, params) => { reads.push(String(cypher)); return fake.read(cypher, params); } });
    // The operations route loads the installed-firmware reader before a call (story 110); a direct call loads it here,
    // through the fake itself, so its reads aren't counted.
    await require(ROOT + '/src/lib/installedFirmware').ensure((c, p) => fake.read(c, p)).catch(() => {});
    const R = require(ROOT + '/src/operations/reads.js');
    await (async () => {
    ${body}
    })();
  } catch (e) { out.error = String(e && e.stack || e); }
  require('fs').writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(out));
  process.exit(0);
})();
`);
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: { ...S.childEnv(dir), ...env }, timeout: 300000, maxBuffer: 256 * 1024 * 1024 });
  let out = null;
  try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported below */ }
  assert(out, `the child wrote no answer: ${(child.stderr || '').slice(-600)}`);
  assert(!out.error, `the child failed: ${String(out.error).slice(0, 800)}`);
  return out;
}

// ── SEED and LINKS ──
let SEED = null;
function seedRun() {
  if (SEED) return SEED;
  SEED = (async () => {
    const seed = await WM.seedWholeMisfits();
    const file = seed.file(tmp('fsl-seed-'));
    return { file, k: seed.keys };
  })();
  return SEED;
}
async function copyOf(prefix, from) {
  const f = path.join(tmp(prefix), 'graph.json');
  fs.copyFileSync(from, f);
  return f;
}

let LINKS = null;
function linksRun() {
  if (LINKS) return LINKS;
  LINKS = (async () => {
    const { file: seedFile, k } = await seedRun();
    const fl = WM.firmwareSetLinks();
    assert(!fl.problems.length, `setup: firmware's target builds in the run's environment; got ${show(fl.problems)}`);
    const file = await copyOf('fsl-links-', seedFile);
    const s = S.readState(file);
    const L = WM.addSetLinks(s, k, fl);
    G.writeState(file, s);
    return { file, seedFile, k, fl, L };
  })();
  return LINKS;
}

/** The two whole-graph calls of `limit` 200, from each point of view. */
const WHOLE = `
    const LM = require(${JSON.stringify(LM)});
    out.owner = await settle(() => LM.run({ limit: 200 }));
    out.everyone = await settle(() => LM.run({ limit: 200, pov: 'everyone' }));`;

let BASE = null;
function baseRun() {
  if (BASE) return BASE;
  BASE = (async () => {
    const { file } = await seedRun();
    return childRun(await copyOf('fsl-base-', file), WHOLE);
  })();
  return BASE;
}

let MAIN = null;
function mainRun() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const { file, L } = await linksRun();
    const keys = { first: L.links[0].key, ...Object.fromEntries(ALIKES.map((a) => [a, L[a]])) };
    const out = childRun(await copyOf('fsl-main-', file), `
    const LM = require(${JSON.stringify(LM)});
    const DN = require(${JSON.stringify(DN)});
    const W = require(ROOT + '/src/operations/catalog/graph/_walk.js');
    reads.length = 0;
    out.owner = await settle(() => LM.run({ limit: 200 }));
    out.ownerReads = reads.slice();
    out.everyone = await settle(() => LM.run({ limit: 200, pov: 'everyone' }));
    // FL6: a page of five at a time, each cursor followed to the end.
    out.pages = [];
    let cursor;
    for (let i = 0; i < 400; i++) {
      const r = await settle(() => LM.run({ limit: 5, ...(cursor ? { cursor } : {}) }));
      if (r.threw) { out.pages.push(r); break; }
      out.pages.push(r.value);
      cursor = r.value.cursor;
      if (!cursor) break;
    }
    // FL11: a position in today's shape, from before the first key, followed to the end.
    const zero = { judged: 0, misfits: 0, noJson: 0, unreadable: 0 };
    const old = R.encodeCursor('graph list-misfits', R.scopeOf(['every-concept', 'owner']), { after: '0', ...zero, firmware: { ...zero } });
    out.oldCursor = [];
    cursor = old;
    for (let i = 0; i < 20 && cursor; i++) {
      const r = await settle(() => LM.run({ limit: 200, cursor }));
      out.oldCursor.push(r);
      cursor = r.threw ? null : r.value.cursor;
    }
    // FL8, FL9: graph describe-node of the first of the 22 and of each look-alike.
    out.describe = {};
    reads.length = 0;
    for (const [id, key] of Object.entries(${JSON.stringify(keys)})) out.describe[id] = await settle(() => DN.run({ node: key }));
    out.describeReads = reads.slice();
    out.wg1 = W.reachedPageOf(W.types(), 3);
    `);
    // FL11: the same call over LINKS with every install record taken off, which the walk then has nothing to mark by.
    const bare = await copyOf('fsl-bare-', file);
    const st = S.readState(bare);
    for (const n of st.nodes) { delete n.props.cameFrom; delete n.props.installed; }
    G.writeState(bare, st);
    const plain = childRun(bare, `
    const LM = require(${JSON.stringify(LM)});
    out.owner = await settle(() => LM.run({ limit: 200 }));
    out.reads = reads.length;
    `);
    return { out, keys, bareReads: plain.reads, bare: plain.owner };
  })();
  return MAIN;
}

/** _concepts.js's answers in the run's environment: FL1–FL3, FL10, FL13. */
let K = null;
function kRun() {
  if (K) return K;
  K = (async () => {
    const { file, L } = await linksRun();
    const out = childRun(await copyOf('fsl-k-', file), `
    const K = require(ROOT + '/src/operations/catalog/graph/_concepts.js');
    const FW = require(ROOT + '/src/api/normalize/firmware.js');
    const target = require(ROOT + '/src/firmware/target.js').buildTarget({ dir: FW.firmwareDir(), ta: TA });
    const got = K.firmwareNodeAddresses();
    out.problems = got.problems;
    out.letterFiles = got.letterFiles instanceof Set ? [...got.letterFiles].sort() : got.letterFiles === undefined ? 'absent' : 'not a Set';
    out.addressesSize = got.addresses.size;
    out.targetSize = target.nodes.length;
    const letters = target.nodes.filter((n) => n && n.letter);
    out.targetLetterFiles = letters.map((n) => n.file).sort();
    out.standIns = letters.map((n) => n.address);
    out.standInsListed = out.standIns.filter((a) => got.addresses.has(a));
    out.standInsFirmwareNode = out.standIns.filter((a) => K.isFirmwareNode(a));
    out.has = { setLink: typeof K.isFirmwareSetLink, own: typeof K.isFirmwareOwn };

    const file = letters[0].file;
    const element = target.nodes.find((n) => n && n.role === 'element' && typeof n.file === 'string').file;
    const cameFrom = { kind: 'file', address: file, id: 'f'.repeat(64) };
    const installed = { version: '1.0.0', source: 'e'.repeat(64), digest: 'd'.repeat(64), parts: { name: 'a'.repeat(64) }, at: '2026-12-10T00:00:00.000Z' };
    const text = { author: TA, cameFrom: JSON.stringify(cameFrom), installed: JSON.stringify(installed), relationshipLetter: true };
    const objects = { author: TA, cameFrom, installed, relationshipLetter: true };
    const call = (f, x) => { try { return { value: f(x) }; } catch (e) { return { threw: String(e && e.message) }; } };
    const setLink = (x) => call((y) => K.isFirmwareSetLink(y), x);
    const own = (x) => call((y) => K.isFirmwareOwn(y), x);
    const random = '39999:' + TA + ':' + require('crypto').randomBytes(16).toString('hex');
    const listed = [...got.addresses].find((a) => !K.isFirmware(a));
    out.fl2 = {
      text: setLink(text),
      objects: setLink(objects),
      ownRandom: own({ address: random, ...text }),
      ownHeader: own({ address: '39998:' + TA + ':set' }),
      ownListed: own({ address: listed }),
      ownLink: own({ address: ${JSON.stringify(L.links[0].address)}, author: TA }),
    };
    out.linksListed = ${JSON.stringify(L.links.map((l) => l.address))}.filter((a) => got.addresses.has(a)).length;
    const with_ = (over) => ({ ...text, ...over });
    const cases = {
      noInstalled: with_({ installed: undefined }),
      noCameFrom: with_({ cameFrom: undefined }),
      installedList: with_({ installed: '[1]' }),
      installedNotJson: with_({ installed: 'not json' }),
      digestNotText: with_({ installed: JSON.stringify({ ...installed, digest: 1 }) }),
      partsNotObject: with_({ installed: JSON.stringify({ ...installed, parts: 'p' }) }),
      partsList: with_({ installed: JSON.stringify({ ...installed, parts: [1] }) }),
      otherKind: with_({ cameFrom: JSON.stringify({ ...cameFrom, kind: 'url' }) }),
      otherPath: with_({ cameFrom: JSON.stringify({ ...cameFrom, address: 'concepts/no-such-concept/sets/no-such-set.json' }) }),
      elementPath: with_({ cameFrom: JSON.stringify({ ...cameFrom, address: element }) }),
      cameFromNotJson: with_({ cameFrom: 'not json' }),
      otherAuthor: with_({ author: 'ef'.repeat(32) }),
      noAuthor: with_({ author: undefined }),
      notLetter: with_({ relationshipLetter: false }),
      noLetter: with_({ relationshipLetter: undefined }),
      letterText: with_({ relationshipLetter: 'true' }),
      bigText: with_({ installed: JSON.stringify({ ...installed, parts: { pad: 'p'.repeat(K.MAX_RECORD) } }) }),
      bigObject: with_({ installed: { ...installed, parts: { pad: 'p'.repeat(K.MAX_RECORD) } } }),
    };
    for (const place of ['author', 'cameFrom', 'installed']) for (const [name, v] of [['Null', null], ['Undefined', undefined], ['Number', 5]]) cases[place + name] = with_({ [place]: v });
    out.fl3 = Object.fromEntries(Object.entries(cases).map(([id, x]) => [id, setLink(x)]));
    out.fl3.wholeNull = setLink(null);
    out.fl3.wholeUndefined = setLink(undefined);
    out.fl3.wholeNumber = setLink(5);
    out.fl3.ownNull = own(null);
    out.fl3.ownUndefined = own(undefined);
    out.fl3.ownNumber = own(5);
    out.fl3.ownNotLetter = own({ address: random, ...text, relationshipLetter: false });
    out.maxRecord = K.MAX_RECORD;
    out.fl10 = out.standIns.map((a) => own({ address: a, author: TA }));

    // FL13: every address of the graph and of the target answers isFirmwareNode as the address list does.
    const st = G.readState(FILE);
    const all = [...new Set([...st.nodes.map((n) => n.props.uuid).filter((u) => typeof u === 'string'), ...target.nodes.map((n) => n.address)])];
    out.fl13 = { checked: all.length, differ: all.filter((a) => K.isFirmwareNode(a) !== got.addresses.has(a)), arity: K.isFirmwareNode.length };
    `);
    out.listedSize = new Set(WM.listed(S.readState(file))).size;
    return out;
  })();
  return K;
}

/** NOKEY: LINKS with no assistant key, from everyone's point of view. */
let NOKEY = null;
function nokeyRun() {
  if (NOKEY) return NOKEY;
  NOKEY = (async () => {
    const { file, L } = await linksRun();
    return childRun(await copyOf('fsl-nokey-', file), `
    out.ta = require(ROOT + '/src/utils/assistantKeys.js').getOwnerAssistantPubkey();
    const LM = require(${JSON.stringify(LM)});
    const DN = require(${JSON.stringify(DN)});
    out.answer = await settle(() => LM.run({ limit: 200, pov: 'everyone' }));
    out.describe = await settle(() => DN.run({ node: ${JSON.stringify(L.links[0].key)} }));
    `, { env: { TA_PUBKEY: '' } });
  })();
  return NOKEY;
}

/**
 * LINKS with firmware's nodes not to be told apart for want of the firmware (AC7): `prelude` points the firmware
 * folder somewhere else, or makes the target throw. Each answers the call, letterFiles' size, graph describe-node of
 * the first of the 22, and of set's header, a firmware concept's (review 95, finding 5).
 */
const FOLDERS = {};
function folderRun(name, prelude, env = {}) {
  if (FOLDERS[name]) return FOLDERS[name];
  FOLDERS[name] = (async () => {
    const { file, L, k } = await linksRun();
    return childRun(await copyOf(`fsl-${name}-`, file), `
    ${prelude}
    const K = require(ROOT + '/src/operations/catalog/graph/_concepts.js');
    const got = K.firmwareNodeAddresses();
    out.letterFiles = got.letterFiles instanceof Set ? got.letterFiles.size : 'absent';
    out.problems = got.problems;
    const LM = require(${JSON.stringify(LM)});
    const DN = require(${JSON.stringify(DN)});
    out.answer = await settle(() => LM.run({ limit: 200 }));
    out.describe = await settle(() => DN.run({ node: ${JSON.stringify(L.links[0].key)} }));
    out.header = await settle(() => DN.run({ node: ${JSON.stringify(k.fwHeader)} }));
    `, { env });
  })();
  return FOLDERS[name];
}
/** The firmware module told to read `dir`, its aliases read first from the real folder, as LW10 points it. */
const pointAt = (dir) => `
    const firmware = require(ROOT + '/src/api/normalize/firmware.js');
    firmware.relAlias('CLASS_THREAD_INITIATION');
    firmware.firmwareDir = () => ${dir};`;
const emptyRun = () => folderRun('empty', `
    const empty = require('path').join(require('os').tmpdir(), 'fsl-empty-firmware-' + process.pid);
    require('fs').mkdirSync(empty, { recursive: true });
    process.on('exit', () => require('fs').rmSync(empty, { recursive: true, force: true }));
    ${pointAt('empty')}`);
const missingRun = () => folderRun('missing', pointAt("require('path').join(require('os').tmpdir(), 'fsl-no-such-firmware-' + process.pid)"));
const throwsRun = () => folderRun('throws', `
    require(ROOT + '/src/firmware/target.js').buildTarget = () => { throw new Error('the target could not be built'); };`);
let BROKEN_DIR = null;
const brokenRun = () => {
  if (!BROKEN_DIR) BROKEN_DIR = F.copyFirmware({ 'concepts/dog/elements/rover.json': '{ not json' }, { label: 'fsl-broken-fw-' });
  return folderRun('broken', pointAt(JSON.stringify(BROKEN_DIR)));
};
const FOLDER_RUNS = { empty: emptyRun, missing: missingRun, broken: brokenRun, throws: throwsRun };

/** INSTALLED: a first lifecycle seed-firmware run over a copy of firmware/active, and the mark read from its nodes. */
let INSTALLED = null;
function installedRun() {
  if (INSTALLED) return INSTALLED;
  INSTALLED = (async () => {
    F.needDecl();
    const fa = F.copyFirmware({}, { label: 'fsl-fa-' });
    const a = F.runSeed({ firmwareDir: fa, label: 'fsl-installed-', requests: [F.seed('a1', 'owner'), { id: 'list', method: 'GET', url: '/api/tapestry/graph/list-misfits?limit=200', caller: 'owner' }] });
    const r = a.req('a1');
    assert(r.status === 200 && r.body && r.body.success === true, `setup: seed-firmware installs; got ${r.status} ${show(r.body).slice(0, 400)}`);
    const s = a.state();
    const links = F.live(s).filter((n) => F.tagsOf(s, n).some((t) => t[0] === 'relationshipType'));
    const sets = F.census(fa).sets;
    const LETTER = ['nodeFrom', 'nodeTo', 'relationshipType'];
    const rows = links.map((n) => ({ key: n.props.tapestryKey, address: n.props.uuid, author: n.props.pubkey, cameFrom: n.props.cameFrom, installed: n.props.installed, relationshipLetter: !n.labels.includes('Set') && LETTER.every((t) => F.tagsOf(s, n).some((x) => x[0] === t)) }));
    const dir = tmp('fsl-installed-mark-');
    const stateFile = path.join(dir, 'graph.json');
    G.writeState(stateFile, s);
    const child = spawnSync(process.execPath, ['-e', `
    (async () => {
      const fake = require(${JSON.stringify(path.join(ROOT, 'test/helpers/graphFake.js'))}).fakeGraph(${JSON.stringify(stateFile)});
      await require(${JSON.stringify(path.join(ROOT, 'src/lib/installedFirmware.js'))}).ensure((c, p) => fake.read(c, p));
      const K = require(${JSON.stringify(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'))});
      const rows = ${JSON.stringify(rows)};
      const got = K.firmwareNodeAddresses();
      const marked = rows.map((r) => { try { return K.isFirmwareSetLink({ author: r.author, cameFrom: r.cameFrom, installed: r.installed, relationshipLetter: r.relationshipLetter }); } catch (e) { return 'threw: ' + e.message; } });
      const FW = require(${JSON.stringify(path.join(ROOT, 'src/api/normalize/firmware.js'))});
      const target = require(${JSON.stringify(path.join(ROOT, 'src/firmware/target.js'))}).buildTarget({ dir: FW.firmwareDir(), ta: ${JSON.stringify(TA)} });
      const noJson = target.nodes.filter((n) => n.json === null || n.json === undefined).length;
      process.stdout.write('RESULT:' + JSON.stringify({ marked, listed: rows.filter((r) => got.addresses.has(r.address)).length, firmwareNode: rows.filter((r) => K.isFirmwareNode(r.address)).length, problems: got.problems, has: typeof K.isFirmwareSetLink, noJson, letters: target.nodes.filter((n) => n.letter).length }));
    })().catch((e) => { process.stderr.write(String(e && e.stack || e)); });
    `], { cwd: ROOT, encoding: 'utf8', env: F.envFor(dir, { firmwareDir: fa }), maxBuffer: 64 * 1024 * 1024 });
    const line = (child.stdout || '').split('RESULT:')[1];
    assert(line, `the mark's child answered nothing: ${(child.stderr || '').slice(-600)}`);
    const list = a.req('list');
    return { rows, sets, list: list.status === 200 && list.body ? list.body.data : list, ...JSON.parse(line) };
  })();
  return INSTALLED;
}

/** `x`, a settled whole-graph answer, asserted to have answered. */
function whole(x, id) {
  assert(x && !x.threw && x.value && Array.isArray(x.value.elements) && x.value.firmware, `${id} answers with elements and firmware; got ${show(x).slice(0, 600)}`);
  return x.value;
}
function described(x, id) {
  assert(x && !x.threw && x.value && x.value.node && x.value.provenance, `${id} is described; got ${show(x).slice(0, 600)}`);
  return x.value;
}

// ── AC1, AC8 ──
test('FL1 [AC1, AC8; Decision 3; story 110]: firmwareNodeAddresses answers the addresses the installed-firmware list names, the 22 set links\' nodes among them and no stand-in; letterFiles is empty', async () => {
  const out = await kRun();
  assert(!out.problems.length, `setup: firmware's nodes can be told apart in the run's environment; got ${show(out.problems)}`);
  assert(Array.isArray(out.letterFiles) && out.letterFiles.length === 0, `letterFiles is an empty Set: the list, not the files, says what firmware made; got ${show(out.letterFiles)}`);
  assert(out.targetLetterFiles.length > 0 && out.targetLetterFiles.every((f) => SET_FILE.test(f)), `(the target's set links each come from a set file; got ${show(out.targetLetterFiles.filter((f) => !SET_FILE.test(f)))})`);
  assert(out.standInsListed.length === 0, `addresses holds none of the stand-ins; got ${show(out.standInsListed)}`);
  assert(out.addressesSize === out.listedSize, `addresses is the ${out.listedSize} the list names; got ${out.addressesSize}`);
  assert(out.linksListed === out.standIns.length, `the ${out.standIns.length} set links' nodes are among them; got ${out.linksListed}`);
});

test('FL2 [AC1; Decision 3; story 110]: isFirmwareSetLink is false even for a relationship letter by the assistant with the install\'s whole record, as text and as objects; isFirmwareOwn holds for a firmware concept\'s header, a listed address and a set link\'s node the list names, and not for that record at an address the list doesn\'t name', async () => {
  const out = await kRun();
  assert(out.has.setLink === 'function' && out.has.own === 'function', `_concepts.js exports isFirmwareSetLink and isFirmwareOwn; got ${show(out.has)}`);
  const want = { text: false, objects: false, ownRandom: false, ownHeader: true, ownListed: true, ownLink: true };
  for (const [id, r] of Object.entries(out.fl2)) assert(!r.threw && r.value === want[id], `${id}: ${want[id]}; got ${show(r)}`);
});

test('FL3 [AC1; Decision 3; review 95, findings 1, 6 and 7]: isFirmwareSetLink is false for anything short of a relationship letter, the record, the file and the author, or for a record longer than MAX_RECORD, and neither it nor isFirmwareOwn throws', async () => {
  const out = await kRun();
  assert(out.has.setLink === 'function', `_concepts.js exports isFirmwareSetLink; got ${show(out.has)}`);
  assert(out.maxRecord === 10000, `MAX_RECORD is graph describe-node's, 10,000; got ${show(out.maxRecord)}`);
  const wrong = Object.entries(out.fl3).filter(([, r]) => r.value !== false);
  assert(wrong.length === 0, `each case answers false without a throw; got ${show(wrong)}`);
});

// ── AC1 ──
test('FL4 [AC1; story 110]: every node a first lifecycle seed-firmware run leaves with a relationshipType tag, one for each set, is a relationship letter, and is firmware\'s because the installed-firmware list names its address; isFirmwareSetLink marks none', async () => {
  const r = await installedRun();
  assert(r.sets > 0 && r.rows.length === r.sets && r.letters === r.sets, `setup: one such node for each of the firmware's ${r.sets} sets, as the target has; got ${r.rows.length} and ${r.letters}`);
  assert(r.rows.every((x) => x.relationshipLetter === true), 'each is a relationship letter: not a Set, with the three tags');
  assert(!r.problems.length, `setup: firmware's nodes can be told apart; got ${show(r.problems)}`);
  assert(r.has === 'function', `_concepts.js exports isFirmwareSetLink; got ${show(r.has)}`);
  assert(r.marked.every((m) => m === false), `isFirmwareSetLink marks none; got ${show(r.marked)}`);
  assert(r.listed === r.rows.length && r.firmwareNode === r.rows.length, `the list names each, and isFirmwareNode holds for each; got ${r.listed} listed and ${r.firmwareNode} firmware's of ${r.rows.length}`);
});

// ── AC2 ──
test('FL5 [AC2; Decisions 1, 5]: graph list-misfits with no concept, limit 200, the owner\'s point of view: each of the 22 under firmware as no-json at its own address, none in the top-level list; firmware\'s noJson grows by 22, the top-level\'s by the look-alikes alone; the answer validates', async () => {
  const { L } = await linksRun();
  const { out } = await mainRun();
  const base = whole((await baseRun()).owner, 'the seed\'s call');
  const d = whole(out.owner, 'the call over LINKS');
  for (const l of L.links) {
    const e = byKey(d.firmware.elements, l.key);
    assert(e && e.outcome === 'no-json' && e.address === l.address, `${l.file}: under firmware, no-json, at ${l.address}; got ${show(e || byKey(d.elements, l.key))}`);
    assert(!byKey(d.elements, l.key), `${l.file}: not in the top-level list`);
  }
  assert(d.firmware.notJudged.noJson === base.firmware.notJudged.noJson + L.links.length, `firmware.notJudged.noJson is the seed's ${base.firmware.notJudged.noJson} and ${L.links.length}; got ${d.firmware.notJudged.noJson}`);
  assert(d.notJudged.noJson === base.notJudged.noJson + OWN_ALIKES.length, `the top-level notJudged.noJson is the seed's ${base.notJudged.noJson} and the ${OWN_ALIKES.length} look-alikes; got ${show(notJudged(d))}`);
  assert(d.firmware.problem === null, `firmware.problem is null; got ${show(d.firmware.problem)}`);
  delete require.cache[require.resolve(LM)];
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(require(LM).result.schema);
  assert(valid(d), `the answer validates; got ${show(valid.errors).slice(0, 500)}`);
});

test('FL6 [AC2; Decision 5]: with limit 5, cursors followed to the end, each of the 22 is named once, always under firmware; no page holds more than five in either list; the last page\'s counts are FL5\'s', async () => {
  const { L } = await linksRun();
  const { out } = await mainRun();
  const pages = out.pages;
  assert(pages.length > 1 && pages.every((p) => !p.threw), `every call answers; got ${pages.length} ${show(pages.find((p) => p.threw) || '').slice(0, 400)}`);
  assert(pages.every((p) => p.elements.length <= 5 && p.firmware.elements.length <= 5), 'no page holds more than five in either list');
  for (const l of L.links) {
    const under = pages.flatMap((p) => p.firmware.elements).filter((e) => e.tapestryKey === l.key).length;
    const top = pages.flatMap((p) => p.elements).filter((e) => e.tapestryKey === l.key).length;
    assert(under === 1 && top === 0, `${l.file}: named once, under firmware; got ${under} under firmware and ${top} at the top`);
  }
  const last = pages[pages.length - 1];
  const d = whole(out.owner, 'FL5\'s call');
  const counts = (x) => show({ judged: x.judged, misfits: x.misfits, notJudged: x.notJudged });
  assert(last.cursor === null && counts(last) === counts(d) && counts(last.firmware) === counts(d.firmware), `the last page's counts are FL5's; got ${counts(last)} ${counts(last.firmware)}`);
});

// ── AC4 ──
test('FL7 [AC4] (guard): each look-alike, from everyone\'s point of view, is in the top-level list as no-json and none is under firmware; from the owner\'s, the same for all but theirs, which it doesn\'t keep', async () => {
  const { L } = await linksRun();
  const { out } = await mainRun();
  const everyone = whole(out.everyone, 'everyone\'s call');
  const owner = whole(out.owner, 'the owner\'s call');
  for (const id of ALIKES) {
    const e = byKey(everyone.elements, L[id]);
    assert(e && e.outcome === 'no-json', `${id}: in the top-level list, no-json, from everyone's point of view; got ${show(e || byKey(everyone.firmware.elements, L[id]))}`);
    assert(!byKey(everyone.firmware.elements, L[id]) && !byKey(owner.firmware.elements, L[id]), `${id}: never under firmware`);
  }
  for (const id of OWN_ALIKES) assert(byKey(owner.elements, L[id]), `${id}: in the owner's top-level list`);
});

test('FL8 [AC4] (guard): graph describe-node of each look-alike answers node.firmware false and an origin that isn\'t firmware', async () => {
  const { out } = await mainRun();
  for (const id of ALIKES) {
    const d = described(out.describe[id], id);
    assert(d.node.firmware === false && d.provenance.origin !== 'firmware', `${id}: firmware false, origin not firmware; got ${show([d.node.firmware, d.provenance.origin])}`);
  }
});

// ── AC3 ──
test('FL9 [AC3; Decision 4; story 110]: graph describe-node of one of the 22 answers node.firmware true and origin firmware, with the record it was given, its owner\'s sections kept beside; the rest is alike\'s, but the node\'s key, address and tag nodes\' keys', async () => {
  const { L } = await linksRun();
  const { out, keys } = await mainRun();
  const d = described(out.describe.first, 'the first of the 22');
  const alike = described(out.describe.alike, 'alike');
  assert(d.node.firmware === true && d.provenance.origin === 'firmware', `firmware true, origin firmware; got ${show([d.node.firmware, d.provenance.origin])}`);
  const st = S.readState((await linksRun()).file);
  const n = st.nodes.find((x) => x.props.tapestryKey === L.links[0].key);
  assert(show(d.provenance.cameFrom) === show(JSON.parse(n.props.cameFrom)) && show(d.provenance.installed) === show(JSON.parse(n.props.installed)), `provenance holds the record it was given; got ${show([d.provenance.cameFrom, d.provenance.installed])}`);
  const a = st.nodes.find((x) => x.props.tapestryKey === keys.alike);
  // The node's own key, address and d-tag, and its tag nodes' keys, are its own; the rest must be alike's.
  const rest = (x, node) => {
    const dTag = node.props.uuid.split(':').slice(2).join(':');
    const tagKeys = st.rels.filter((r) => r.from === node.eid && r.type === 'HAS_TAG').map((r) => st.nodes.find((t) => t.eid === r.to).props.tapestryKey);
    let t = show(x).split(node.props.tapestryKey).join('<key>').split(node.props.uuid).join('<address>').split(dTag).join('<d>');
    tagKeys.forEach((k, i) => { t = t.split(k).join(`<tag ${i}>`); });
    const o = JSON.parse(t);
    delete o.node.firmware; delete o.provenance.origin; delete o.provenance.cameFrom; delete o.provenance.installed;
    // Story 110: the node is firmware's by its address now, so where the owner's sections are kept follows that too.
    if (o.fields) { delete o.fields.keptIn; delete o.fields.letter; }
    return show(o);
  };
  assert(d.fields && d.fields.keptIn === 'beside' && alike.fields.keptIn === 'json-tag', `the owner's sections are kept beside firmware's letter, and in alike's own json tag; got ${show([d.fields && d.fields.keptIn, alike.fields && alike.fields.keptIn])}`);
  const [x, y] = [rest(d, n), rest(alike, a)];
  let i = 0;
  while (i < x.length && x[i] === y[i]) i++;
  assert(x === y, `the rest is alike's; they part at ${show(x.slice(Math.max(0, i - 200), i + 200))} for ${show(y.slice(Math.max(0, i - 200), i + 200))}`);
});

// ── AC5 ──
test('FL10 [AC5] (guard): isFirmwareNode is false for each of the target\'s stand-in addresses, and isFirmwareOwn for a node at one with no record', async () => {
  const out = await kRun();
  assert(out.standIns.length > 0 && out.standInsFirmwareNode.length === 0, `no stand-in is firmware's by its address; got ${show(out.standInsFirmwareNode)}`);
  assert(out.has.own === 'function', `_concepts.js exports isFirmwareOwn; got ${show(out.has)}`);
  assert(out.fl10.every((r) => r.value === false), `isFirmwareOwn is false at each; got ${show(out.fl10.filter((r) => r.value !== false))}`);
});

// ── AC6 ──
test('FL11 [AC6; Decision 5]: the records cost the walk no read: the call over LINKS reads as often as over LINKS with every record taken off; WG1 returns cameFrom, installed and relationshipLetter and seeks from $after; DN0 is as it was; a position in today\'s shape is taken and the pass ends', async () => {
  const { out, bareReads, bare } = await mainRun();
  assert(bare && !bare.threw && bareReads > 0 && out.ownerReads.length === bareReads, `the call over LINKS reads as often as with no records, ${bareReads}; got ${out.ownerReads.length}`);
  const wg1 = out.ownerReads.filter((c) => /ORDER BY tapestryKey/.test(c) && /EXISTS/.test(c));
  assert(wg1.length > 0 && wg1.every((c) => c.includes('e.cameFrom AS cameFrom') && c.includes('e.installed AS installed') && c.includes('AS relationshipLetter') && c.includes('e.installed IS NULL OR e:Set')), `WG1 returns e.cameFrom AS cameFrom, e.installed AS installed and relationshipLetter, the tags looked at only for a node with a record that isn't a Set; got ${show(wg1[0])}`);
  assert(wg1.every((c) => c.includes('e.tapestryKey > $after') && !c.includes('$after IS NULL')), 'WG1 still seeks from $after, with no $after IS NULL');
  assert(out.wg1.includes('e.cameFrom AS cameFrom'), 'reachedPageOf gives the two columns');
  const src = fs.readFileSync(DN, 'utf8').match(/const DN0 = `([^`]*)`;/);
  assert(src && src[1] === DN0_TODAY, `DN0's text is as it was; got ${show(src && src[1])}`);
  assert(out.describeReads.some((c) => c === DN0_TODAY), 'graph describe-node reads DN0');
  const old = out.oldCursor;
  assert(old.length > 0 && old.every((r) => !r.threw), `a position in today's shape is taken; got ${show(old.find((r) => r.threw) || old).slice(0, 400)}`);
  assert(old[old.length - 1].value.cursor === null, 'and the pass ends');
});

// ── AC7 ──
test('FL12 [AC7; review 95, findings 4 and 5; story 110] (guard): with no assistant key, firmware.problem says so, the 22 are in the top-level list and nothing is under firmware; with the firmware folder empty, missing, holding a file that isn\'t JSON, or a target that throws, nothing changes, since no file is read: firmware.problem is null, letterFiles is empty, the 22 are under firmware, and graph describe-node of one and of a firmware concept\'s header answer firmware true', async () => {
  const { L } = await linksRun();
  const nokey = await nokeyRun();
  assert(nokey.ta === null, `setup: no assistant key; got ${show(nokey.ta)}`);
  const n = whole(nokey.answer, 'NOKEY');
  assert(n.firmware.problem === 'this instance has no assistant key' && n.firmware.elements.length === 0, `firmware.problem says so and nothing is under firmware; got ${show([n.firmware.problem, n.firmware.elements.length])}`);
  assert(L.links.every((l) => byKey(n.elements, l.key)), 'the 22 are in the top-level list');
  assert(described(nokey.describe, 'NOKEY\'s link').node.firmware === false, 'describe-node: firmware false');
  for (const what of Object.keys(FOLDER_RUNS)) {
    const out = await FOLDER_RUNS[what]();
    const e = whole(out.answer, what);
    assert(e.firmware.problem === null, `${what}: firmware.problem is null, since no file is read; got ${show(e.firmware.problem)}`);
    assert(out.letterFiles === 0, `${what}: letterFiles is empty; got ${show(out.letterFiles)}`);
    assert(L.links.every((l) => byKey(e.firmware.elements, l.key) && !byKey(e.elements, l.key)), `${what}: the 22 are under firmware`);
    assert(described(out.describe, `${what}'s link`).node.firmware === true, `${what}: describe-node of a link's node, firmware true`);
    const h = described(out.header, `${what}'s firmware header`);
    assert(h.node.firmware === true && h.provenance.origin === 'firmware', `${what}: describe-node of set's header, a firmware concept's, firmware true; got ${show([h.node.firmware, h.provenance.origin])}`);
  }
});

// ── AC8 ──
test('FL13 [AC8] (guard): for every address of the graph and of the target, isFirmwareNode answers what the address list answers, and it takes one argument', async () => {
  const out = await kRun();
  assert(out.fl13.checked > out.targetSize && out.fl13.differ.length === 0, `every address answers as the list does; got ${out.fl13.checked} checked, ${show(out.fl13.differ.slice(0, 3))}`);
  assert(out.fl13.arity === 1, `isFirmwareNode takes one argument; got ${out.fl13.arity}`);
});

// ── AC9 ──
test('FL14 [AC9; Decision 6; story 110]: graph list-misfits\' words say the nodes for firmware\'s set links are firmware\'s when the installed-firmware list names them, and no longer that they are in elements; graph describe-node\'s firmware and origin name the list; neither, nor the catalog\'s rows, holds a task id', () => {
  delete require.cache[require.resolve(LM)];
  delete require.cache[require.resolve(DN)];
  const lm = require(LM);
  const dn = require(DN);
  const paragraph = [].concat(lm.description).join('\n\n').split('\n\n').find((p) => p.startsWith('With no `concept`')) || '';
  const fw = lm.result.schema.properties.firmware.description;
  for (const [what, words] of [['the paragraph', paragraph], ['firmware', fw]]) {
    assert(!/among them yet/.test(words) && !/are in elements/.test(words) && !/come in `elements`/.test(words), `${what} no longer says the links' nodes are in elements; got ${show(words)}`);
    assert(/links between its sets/.test(words) && /installed-firmware list names/.test(words) && !/install record/.test(words), `${what} says the nodes for the links between its sets are firmware's when the installed-firmware list names them; got ${show(words)}`);
  }
  const P = dn.result.schema.properties;
  assert(/the installed-firmware list names/.test(P.node.properties.firmware.description) && /a node firmware installed for a link between its sets/.test(P.node.properties.firmware.description) && !/install record/.test(P.node.properties.firmware.description), `node.firmware names the list; got ${show(P.node.properties.firmware.description)}`);
  assert(/firmware \(one of firmware's own nodes, which the installed-firmware list names by its address\)/.test(P.provenance.properties.origin.description), `provenance.origin's firmware clause names the list; got ${show(P.provenance.properties.origin.description)}`);
  const rows = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').filter((l) => l.startsWith('| `list-misfits` |') || l.startsWith('| `describe-node` |'));
  const published = [show(lm), show(dn), ...rows].join(' ');
  for (const re of TASK_ID) assert(!re.test(published), `nothing published holds a task id (${re})`);
});

// ── AC11 ──
// The story's own change, its merge into staging, never the branch a later story is on: a later story may change these
// paths with its own approval (story graph-operations-first-slice #97 changes the rulebook and firmware's copies).
const MERGED_AS = '13e1a99ae';
test('FL15 [AC11]: story 95\'s merge changed nothing under src/operations/rules/, src/operations/brain-rules/, src/firmware/ or firmware/, nor docs/GRAPH_RULES.md or lifecycle/_seed.js', () => {
  const known = spawnSync('git', ['cat-file', '-e', `${MERGED_AS}^1`], { cwd: ROOT, encoding: 'utf8' });
  if (known.status !== 0) return 'skip'; // a shallow clone without the merge
  const diff = spawnSync('git', ['diff', '--name-only', `${MERGED_AS}^1`, MERGED_AS], { cwd: ROOT, encoding: 'utf8' });
  if (diff.status !== 0) return 'skip';
  const kept = /^(src\/operations\/rules\/|src\/operations\/brain-rules\/|src\/firmware\/|firmware\/|docs\/GRAPH_RULES\.md$|src\/operations\/catalog\/lifecycle\/_seed\.js$)/;
  // Story graph-operations-first-slice #110 changes one line of this rule's message, by the owner's ruling; its own
  // suite (firmware-from-list.test.js, WT1) guards that only that line changes.
  const ruled = 'src/operations/rules/word-types-hold-concept-keys.js';
  const touched = diff.stdout.split('\n').filter((f) => kept.test(f) && f !== ruled);
  assert(touched.length === 0, `nothing changes there; got ${show(touched)}`);
  return undefined;
});

// ── Review 95 ──
test('FL16 [AC1, AC3; review 95, finding 7]: a set link\'s node whose installed record is longer than graph describe-node answers isn\'t marked: describe-node answers firmware false, provenance.installed null and record-too-large, and the walk lists it at the top level', async () => {
  const { L } = await linksRun();
  const { out } = await mainRun();
  const d = described(out.describe.bigRecord, 'bigRecord');
  assert(d.node.firmware === false && d.provenance.origin !== 'firmware' && d.provenance.installed === null && d.problems.some((p) => p.code === 'record-too-large'), `firmware false, installed null, record-too-large; got ${show([d.node.firmware, d.provenance.origin, d.provenance.installed === null, d.problems.map((p) => p.code)])}`);
  const w = whole(out.owner, 'the owner\'s call');
  assert(byKey(w.elements, L.bigRecord) && !byKey(w.firmware.elements, L.bigRecord), 'the walk lists it at the top level');
});

test('FL17 [AC2, AC12; review 95, finding 3]: over INSTALLED, graph list-misfits with no concept lists no node with no JSON at the top level; firmware.notJudged.noJson is the target\'s nodes with no JSON, the sets and their links; firmware\'s list names its misfits and those; each link\'s node is under firmware', async () => {
  const r = await installedRun();
  const d = r.list;
  assert(d && Array.isArray(d.elements) && d.firmware, `the call answers; got ${show(d).slice(0, 400)}`);
  assert(r.noJson === 2 * r.sets, `setup: the target's nodes with no JSON are its ${r.sets} sets and their links; got ${r.noJson}`);
  assert(d.notJudged.noJson === 0 && d.elements.every((e) => e.outcome !== 'no-json'), `no node with no JSON at the top level; got ${show(d.notJudged)}`);
  assert(d.firmware.notJudged.noJson === r.noJson && d.firmware.problem === null, `firmware.notJudged.noJson is ${r.noJson}; got ${show(d.firmware.notJudged)}`);
  assert(d.firmware.elements.length === d.firmware.misfits + d.firmware.notJudged.noJson + d.firmware.notJudged.unreadable && d.cursor === null, `firmware's list names its ${d.firmware.misfits} misfits and its ${r.noJson} with no JSON, in one call; got ${d.firmware.elements.length}`);
  assert(r.rows.every((x) => byKey(d.firmware.elements, x.key) && !byKey(d.elements, x.key)), 'each link\'s node is under firmware');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
