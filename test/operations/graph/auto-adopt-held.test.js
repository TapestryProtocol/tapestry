'use strict';
/**
 * The automatic adopt runs as a held caller: its own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/126-auto-adopt-held-and-backups-owner-only.md (AC1–AC6)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0126-auto-adopt-held-and-backups-owner-only.md
 *          (Decisions 1 and 2, the owner's ruling on Q1)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/126-auto-adopt-held-and-backups-owner-only.test-plan.md
 *
 * Stack-free: the real catalog through test/helpers/operationsHarness.js over graph adopt's own seed,
 * test/helpers/adoptGraph.js (its header says what each node is for), every statement on the Cypher engine, the items
 * on the instance's own relay through test/helpers/relayFake.js and the ranks through test/helpers/rankFake.js. That
 * seed holds what graph adopt needs (the Watchlist for DLists, external source, source type and its element "nostr",
 * SOURCED_FROM); story 124's WORLD holds none of it, so the plan's toy and shelf are beagle and pet here. The owner makes
 * `protected` and marks beagle, as graph adopt's AD69 does: beagle is protected, pet is free. The Watchlist entry
 * "beagles" watches WATCHED into beagle, and "lagomorphs" watches HEADERS.alsoWatched into pet.
 *
 * The program is the automatic adopt's: a preload gives the command a word of the suite's own, `the-program <inputs>`,
 * which calls src/pipeline/auto-adopt/index.js's real defaultDeps().adopt(inputs), as the engine does at each arrival
 * and each sweep, and prints its { status, body }. The engine's own loop, which goes on after an item graph adopt
 * failed, is test/auto-adopt-engine.test.js's. The switch lives in a folder of the run's own (AUTO_ADOPT_STATE_DIR).
 *
 *   AH1  the program's adopt passes { role: 'local', pubkey: null, held: true }, a caller isGuarded holds
 *   AH2  an admin turned the switch on: the program's item into beagle fails protected-concept; the graph and the
 *        change log are as they were
 *   AH3  a sweep goes on: over WATCHED each item fails protected-concept and the call answers 200; over
 *        HEADERS.alsoWatched the pet item is adopted
 *   AH4  the owner turned the switch on: the program's item into beagle still fails protected-concept
 *   AH5  the pet item's change entry records role local, with no pubkey
 *   AH6  with neither control concept, the program adopts into beagle as before, its entry local
 *   AH7  the command inside the instance, `tapestry graph adopt`, adopts the beagle item into the protected concept
 *   AH11 an admin's list leaves out upload-backup and download-backup and keeps backup and list-backups; the owner's
 *        has both, owner-only
 *   AH12 the words: graph adopt's, lifecycle auto-adopt's and auto-adopt-results' descriptions say the automatic adopt
 *        adds nothing to a concept the owner protects, whoever turned it on, and the owner adopts it with graph adopt;
 *        the held item's detail says so too, and asks for no ruling; the backups' descriptions say the owner's only
 *   AH13 isGuarded: the owner and a plain local caller are not held; a local caller with held true and an admin are
 *   Review round 1:
 *   AH14 (finding 1) the item's recording is held too: with the author's person node in beagle, the program's and an admin's
 *        adopt of the author's pet item, whose recording would add an AUTHORS from that node, fail protected-concept, and
 *        nothing is written; the owner and the command inside the instance adopt it
 *   AH15 (findings 3 and 8) a held item's detail, word for word: the program's and an admin's, neither asking for a
 *        ruling; the skill's owner-only section and its list of the instance's operations each name both backups
 *   Review round 2:
 *   AH14 also gives the held recording's detail word for word (finding 2)
 *   AH16 (finding 3) a recording that would change a control node, the author's person node an element of the owner's
 *        `ruling`: the program's and an admin's item fail with the control words, word for word, nothing written
 *   AH17 (finding 4) the guard's parts, them and control, stay out of every answer and change entry: a held item has
 *        only an item's keys, a protected-concept refusal's body only success, error, code and concepts, and no
 *        change entry holds either
 * AH8 to AH10 are the backup suites' (test/operations/lifecycle/upload-backup.test.js and download-backup.test.js).
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const AG = require('../../helpers/adoptGraph');

const { ROOT, assert, show } = S;
const { ITEMS, WATCHED, HEADERS, refOf } = AG;
const { test, run } = S.makeSuite('operations: the automatic adopt runs as a held caller');

const CODE = 'protected-concept';
const HELD = Object.freeze({ role: 'local', pubkey: null, held: true });
const graphPost = (id, op, body, caller = 'owner') => ({ id, method: 'POST', url: `/api/tapestry/graph/${op}`, caller, body });
const lifecycle = (id, op, body, caller) => ({ id, method: 'POST', url: `/api/tapestry/lifecycle/${op}`, caller, body });
const program = (id, inputs) => ({ id, argv: ['the-program', JSON.stringify(inputs)] });
const one = (e) => ({ item: refOf(e) });

/** An item of the lagomorph DList, the author's (rank 7): the Watchlist entry "lagomorphs" takes it into pet, which is free. */
const ANGORA = AG.itemEvent(AG.KEYS.avi, { name: 'Angora', description: 'A woolly breed', z: [HEADERS.alsoWatched], at: AG.T0 + 40 });
const RELAY = [ITEMS.lionhead, ITEMS.hollandLop, ANGORA];

/** The preload that gives the command `the-program <inputs>`: the program's own defaultDeps().adopt, its answer printed. */
function programPreload(dir) {
  const file = path.join(dir, 'the-program.js');
  fs.writeFileSync(file, `'use strict';
const path = require('path');
const ROOT = ${JSON.stringify(ROOT)};
const cli = require(path.join(ROOT, 'src/operations/cli.js'));
const real = cli.main;
cli.main = async (argv, io, opts) => {
  if (argv[0] !== 'the-program') return real(argv, io, opts);
  const E = require(path.join(ROOT, 'src/pipeline/auto-adopt/index.js'));
  const answer = await E.defaultDeps().adopt(JSON.parse(argv[1]));
  io.stdout.write(JSON.stringify(answer));
  return 0;
};
`);
  return file;
}

/** One run over `file` with the program's preload and the switch in the run's own folder. */
function go(file, { requests = [], cli = [], items = RELAY } = {}) {
  const dir = path.dirname(file);
  const switchDir = path.join(dir, 'auto-adopt');
  fs.mkdirSync(switchDir, { recursive: true, mode: 0o700 });
  return AG.runAdopt({ file, items, requests, cli, preload: [programPreload(dir)], env: { AUTO_ADOPT_STATE_DIR: switchDir } });
}

/** The program's answer `id`: { status, body }, its body graph adopt's. */
function programAnswer(a, id) {
  const c = a.cmd(id);
  let x = null;
  try { x = JSON.parse(c.stdout); } catch { /* reported below */ }
  assert(c.code === 0 && x && typeof x.status === 'number' && x.body, `the program's call ${id} answers { status, body }; got code ${show(c.code)} ${String(c.stdout).slice(0, 400)} ${String(c.stderr).slice(-600)}`);
  return x;
}
function programData(a, id) {
  const x = programAnswer(a, id);
  assert(x.status === 200 && x.body.success === true && x.body.data && Array.isArray(x.body.data.items), `graph adopt answers the program 200 with its items; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}
function heldItem(it, what) {
  assert(it.outcome === 'failed' && it.reason === CODE && it.change === null && it.element === null, `${what}: failed, reason ${CODE}, nothing made; got ${show(it).slice(0, 700)}`);
  return it;
}
/** A held item's detail, as graph adopt words it for the program (held) and for an admin. */
const HELD_WHO = Object.freeze({
  program: 'The automatic adopt adds nothing to a concept the owner protects, whoever turned it on: the owner adopts this item with graph adopt. Nothing changed.',
  admin: 'graph adopt takes no ruling: the owner adopts this item with graph adopt, or the command inside the instance does. Nothing changed.',
});
const protectedWhat = (name, key) => `graph adopt would change "${name}" (${key}), which the owner protects.`;
const controlWhat = (name, key) => `graph adopt would change "${name}" (${key}), the owner's own list of protected concepts and rulings, which only the owner changes.`;
const ITEM_KEYS = ['author', 'change', 'detail', 'element', 'externalSource', 'item', 'nameTaken', 'outcome', 'path', 'rank', 'reason', 'reused', 'tolerated'];

/**
 * The seed with the author's person node made (the command inside the instance adopts Mini Rex by the item path) and
 * the owner's concept `control` made: → { file, k, person, concept }, the concept's header key.
 */
async function withPerson(prefix, control) {
  const { file, k } = await AG.fresh(prefix);
  const made = go(file, { requests: [graphPost('control', 'create-concept', { name: control })], cli: [{ id: 'rex', argv: ['graph', 'adopt', '--item', refOf(ITEMS.miniRex)] }], items: [...RELAY, ITEMS.miniRex] });
  assert(made.req('control').status === 200, `the owner makes ${control}; got ${made.req('control').status} ${show(made.req('control').body).slice(0, 300)}`);
  const rex = JSON.parse(made.cmd('rex').stdout || '{}');
  assert(rex.data && rex.data.items[0].outcome === 'adopted' && rex.data.items[0].path === 'item', `Mini Rex comes in by the item path; got ${String(made.cmd('rex').stdout).slice(0, 400)}`);
  const person = made.state().nodes.find((n) => n.labels.includes('NostrUser') && n.props.pubkey === AG.KEYS.avi.pubkey);
  assert(person && person.props.tapestryKey, 'the author\'s person node is in the graph, with a key');
  return { file, k, person: person.props.tapestryKey, concept: made.req('control').body.data.concept.conceptHeader };
}

const changesOf = (e) => (e && Array.isArray(e.changes) ? e.changes : []);
const adoptEntries = (s) => AG.entriesIn(s).filter((e) => e.operation === 'graph adopt');
const itemAdopted = (s, ref) => adoptEntries(s).filter((e) => changesOf(e).some((c) => c.change === 'item-adopted' && c.item === ref));
const switchOf = (file) => JSON.parse(fs.readFileSync(path.join(path.dirname(file), 'auto-adopt', 'switch.json'), 'utf8'));

// ── the runs ──
const memo = {};
const once = (name, fn) => { if (!memo[name]) memo[name] = fn(); return memo[name]; };

/** Beagle protected by the owner, the switch turned on by an admin; then the program's item, then a sweep. */
function heldRuns() {
  return once('held', async () => {
    const { file, k } = await AG.fresh('auto-adopt-held');
    const made = go(file, { requests: [graphPost('protected', 'create-concept', { name: 'protected' })] });
    assert(made.req('protected').status === 200, `the owner makes protected; got ${made.req('protected').status} ${show(made.req('protected').body).slice(0, 400)}`);
    const marks = made.req('protected').body.data.concept.conceptHeader;
    const list = (id, caller) => ({ id, method: 'GET', url: '/api/tapestry/operations', caller });
    const setup = go(file, { requests: [
      graphPost('mark', 'add-to-concept', { node: k.beagle, concept: marks, fields: { description: 'the owner keeps it' } }),
      lifecycle('admin-on', 'auto-adopt', { on: true }, 'admin'),
      list('admin-list', 'admin'),
      list('owner-list', 'owner'),
    ] });
    assert(setup.req('mark').status === 200, `the owner marks beagle; got ${setup.req('mark').status} ${show(setup.req('mark').body).slice(0, 400)}`);
    assert(setup.req('admin-on').status === 200, `the admin turns the switch on; got ${setup.req('admin-on').status} ${show(setup.req('admin-on').body).slice(0, 400)}`);
    const adminSwitch = switchOf(file);
    const beforeItem = AG.wholeGraph(setup.state());
    // Each run's state() reads the file when called, so what a test reads of a run is kept as the run leaves it.
    const item = go(file, { requests: [
      AG.adopt('admin-item', one(ITEMS.lionhead), 'admin'),
      graphPost('admin-element', 'create-element', { concept: k.beagle, name: 'Rex', fields: { description: 'a beagle' } }, 'admin'),
    ], cli: [program('item', one(ITEMS.lionhead))] });
    const itemState = item.state();
    const afterItem = AG.wholeGraph(itemState);
    const sweep = go(file, { cli: [program('watched', { list: WATCHED }), program('lagomorphs', { list: HEADERS.alsoWatched })] });
    const sweepState = sweep.state();
    const owner = go(file, { requests: [lifecycle('off', 'auto-adopt', { on: false }, 'admin'), lifecycle('owner-on', 'auto-adopt', { on: true }, 'owner')] });
    const ownerSwitch = switchOf(file);
    const beforeOwner = AG.wholeGraph(owner.state());
    const ownerItem = go(file, { cli: [program('item', one(ITEMS.lionhead))] });
    const afterOwner = AG.wholeGraph(ownerItem.state());
    const command = go(file, { cli: [{ id: 'command', argv: ['graph', 'adopt', '--item', refOf(ITEMS.lionhead)] }] });
    return { file, k, setup, adminSwitch, beforeItem, item, itemState, afterItem, sweep, sweepState, owner, ownerSwitch, beforeOwner, ownerItem, afterOwner, command };
  });
}

/** No protected concept: the program adopts as before. */
function plainRun() {
  return once('plain', async () => {
    const { file } = await AG.fresh('auto-adopt-plain');
    return { file, a: go(file, { cli: [program('item', one(ITEMS.lionhead))] }) };
  });
}

// ── AC1 ──
test('AH1 [AC1, Q1]: the program\'s adopt calls graph adopt with { role: \'local\', pubkey: null, held: true }, a caller isGuarded holds', async () => {
  const OPS = require(path.join(ROOT, 'src/operations/index.js'));
  const PC = require(path.join(ROOT, 'src/operations/protected.js'));
  const ENGINE = path.join(ROOT, 'src/pipeline/auto-adopt/index.js');
  const saved = { callOperation: OPS.callOperation, runAfterAnswer: OPS.runAfterAnswer };
  const seen = [];
  OPS.callOperation = async (op, raw, context) => { seen.push({ op: op && `${op.group} ${op.name}`, context }); return { status: 200, body: { success: true, data: {} }, after: [] }; };
  OPS.runAfterAnswer = async () => {};
  try {
    delete require.cache[ENGINE];
    const E = require(ENGINE);
    await E.defaultDeps().adopt({ list: WATCHED });
    const c = seen[0];
    assert(c && c.op === 'graph adopt', `it calls graph adopt; got ${show(seen)}`);
    assert(show(c.context.caller) === show(HELD), `its caller is ${show(HELD)}; got ${show(c.context.caller)}`);
    assert(PC.isGuarded(c.context.caller) === true, 'isGuarded holds the program\'s caller');
  } finally {
    OPS.callOperation = saved.callOperation;
    OPS.runAfterAnswer = saved.runAfterAnswer;
    delete require.cache[ENGINE];
  }
});

test('AH2 [AC1]: switched on by an admin, the program\'s item into beagle fails protected-concept, and the graph and the change log are as they were', async () => {
  const r = await heldRuns();
  assert(r.adminSwitch.on === true && r.adminSwitch.by.role === 'admin', `an admin turned the switch on; got ${show(r.adminSwitch)}`);
  const d = programData(r.item, 'item');
  assert(d.items.length === 1, `one item; got ${show(d.items).slice(0, 400)}`);
  const it = heldItem(d.items[0], 'the program\'s Lionhead');
  assert(d.counts.failed === 1 && d.counts.adopted === 0, `counted failed; got ${show(d.counts)}`);
  assert(r.afterItem === r.beforeItem, 'the graph, change entries included, is as it was');
  assert(itemAdopted(r.itemState, refOf(ITEMS.lionhead)).length === 0, 'no entry records Lionhead adopted');
  assert(/automatic adopt/i.test(it.detail) && !/ruling/i.test(it.detail), `its detail says the automatic adopt adds nothing to a protected concept and asks for no ruling; got ${show(it.detail)}`);
});

test('AH3 [AC1]: a sweep goes on: over WATCHED each item fails protected-concept and the call answers 200; over the lagomorph DList the pet item is adopted', async () => {
  const r = await heldRuns();
  const w = programData(r.sweep, 'watched');
  const refs = [ITEMS.lionhead, ITEMS.hollandLop].map(refOf);
  for (const ref of refs) {
    const it = w.items.find((x) => x.item === ref);
    assert(it, `the sweep over WATCHED answers ${ref}; got ${show(w.items.map((x) => x.item))}`);
    heldItem(it, ref);
  }
  assert(w.counts.failed === 2 && w.counts.adopted === 0, `two failed, none adopted; got ${show(w.counts)}`);
  const l = programData(r.sweep, 'lagomorphs');
  const it = l.items.find((x) => x.item === refOf(ANGORA));
  assert(it && it.outcome === 'adopted' && it.reason === null && typeof it.element === 'string', `the pet item is adopted; got ${show(it).slice(0, 700)}`);
  const s = r.sweepState;
  for (const ref of refs) assert(itemAdopted(s, ref).length === 0, `no entry records ${ref} adopted`);
  assert(itemAdopted(s, refOf(ANGORA)).length === 1, 'one entry records the pet item adopted');
});

// ── AC2 ──
test('AH4 [AC2]: switched on by the owner, the program\'s item into beagle still fails protected-concept, and nothing changes', async () => {
  const r = await heldRuns();
  assert(r.owner.req('owner-on').status === 200 && r.ownerSwitch.on === true && r.ownerSwitch.by.role === 'owner', `the owner turned the switch on; got ${show(r.ownerSwitch)}`);
  const d = programData(r.ownerItem, 'item');
  heldItem(d.items[0], 'the program\'s Lionhead, the owner\'s switch');
  assert(r.afterOwner === r.beforeOwner, 'the graph, change entries included, is as it was');
});

// ── AC3 ──
test('AH5 [AC3]: the pet item\'s change entry records role local, with no pubkey', async () => {
  const r = await heldRuns();
  const entries = itemAdopted(r.sweepState, refOf(ANGORA));
  assert(entries.length === 1, `one entry; got ${entries.length}`);
  const e = entries[0];
  assert(e.byRole === 'local' && (e.byPubkey === null || e.byPubkey === undefined), `the entry records role local and no pubkey; got ${show({ byRole: e.byRole, byPubkey: e.byPubkey })}`);
  assert(!Object.keys(e).some((x) => /held/i.test(x)), `the entry records no held flag; got ${show(Object.keys(e))}`);
});

test('AH6 [AC3]: with neither control concept, the program adopts into beagle as before, its entry local', async () => {
  const { a } = await plainRun();
  const d = programData(a, 'item');
  const it = d.items[0];
  assert(it && it.outcome === 'adopted' && it.reason === null, `adopted; got ${show(it).slice(0, 700)}`);
  const entries = itemAdopted(a.state(), refOf(ITEMS.lionhead));
  assert(entries.length === 1 && entries[0].byRole === 'local' && (entries[0].byPubkey === null || entries[0].byPubkey === undefined), `one entry, local; got ${show(entries.map((e) => ({ byRole: e.byRole, byPubkey: e.byPubkey })))}`);
});

// ── AC4 ──
test('AH7 [AC4]: `tapestry graph adopt` inside the instance adopts the beagle item into the protected concept', async () => {
  const r = await heldRuns();
  const c = r.command.cmd('command');
  let j = null;
  try { j = JSON.parse(c.stdout); } catch { /* reported below */ }
  const it = j && j.data && j.data.items && j.data.items[0];
  assert(c.code === 0 && it && it.outcome === 'adopted', `the command adopts Lionhead; got code ${show(c.code)} ${String(c.stdout).slice(0, 600)} ${String(c.stderr).slice(-400)}`);
  const entries = itemAdopted(r.command.state(), refOf(ITEMS.lionhead));
  assert(entries.length === 1 && entries[0].byRole === 'local', `one entry, local; got ${show(entries.map((e) => e.byRole))}`);
});

// ── AC5 ──
test('AH11 [AC5]: an admin\'s list leaves out upload-backup and download-backup and keeps backup and list-backups; the owner\'s has both, owner-only', async () => {
  const r = await heldRuns();
  const ops = (id) => {
    const x = r.setup.req(id);
    assert(x.status === 200 && x.body.data && Array.isArray(x.body.data.operations), `${id} answers the list; got ${x.status} ${show(x.body).slice(0, 300)}`);
    return x.body.data.operations.filter((o) => o.group === 'lifecycle');
  };
  const admin = ops('admin-list').map((o) => o.name);
  for (const n of ['upload-backup', 'download-backup']) {
    assert(!admin.includes(n), `the admin's list leaves out lifecycle ${n}; got ${show(admin)}`);
    const o = ops('owner-list').find((x) => x.name === n);
    assert(o && o.access === 'owner-only', `the owner's list has lifecycle ${n}, owner-only; got ${show(o && o.access)}`);
  }
  for (const n of ['backup', 'list-backups', 'auto-adopt']) assert(admin.includes(n), `the admin's list keeps lifecycle ${n}; got ${show(admin)}`);
});

// ── AC6 ──
test('AH12 [AC6]: the descriptions say the automatic adopt adds nothing to a concept the owner protects, whoever turned it on, and the backups\' say the owner\'s only', () => {
  const { loadOperations } = require(path.join(ROOT, 'src/operations/index.js'));
  const { operations } = loadOperations();
  const words = (group, name) => {
    const o = operations.find((x) => x.group === group && x.name === name);
    assert(o, `${group} ${name} is loaded`);
    return `${o.summary}\n${[].concat(o.declaration.description).join('\n\n')}`;
  };
  const sentence = (text, re) => text.split(/(?<=\.)\s+/).find((x) => re.test(x)) || '';
  for (const [group, name] of [['graph', 'adopt'], ['lifecycle', 'auto-adopt'], ['lifecycle', 'auto-adopt-results']]) {
    const t = words(group, name);
    const s = sentence(t, /automatic adopt[^.]*protect/i);
    assert(s, `${group} ${name}'s description says, in one sentence, what the automatic adopt does with a concept the owner protects; got ${show(t).slice(0, 900)}`);
    assert(/adds nothing|adopts nothing/i.test(s), `${group} ${name}: it adds nothing to it; got ${show(s)}`);
    assert(/graph adopt/.test(t.slice(t.indexOf(s))) && /owner adopts/i.test(t), `${group} ${name}: the owner adopts such an item with graph adopt; got ${show(t.slice(t.indexOf(s), t.indexOf(s) + 400))}`);
    if (name !== 'auto-adopt-results') assert(/whoever turned it on/i.test(t), `${group} ${name}: whoever turned it on; got ${show(s)}`);
  }
  for (const name of ['upload-backup', 'download-backup']) {
    const t = words('lifecycle', name);
    assert(/the owner's only|only the owner/i.test(t), `lifecycle ${name}'s description says it is the owner's only; got ${show(t).slice(0, 600)}`);
  }
  // The external CLI's skill and README: what an agent does when an operation is the owner's only.
  for (const rel of ['clients/cli/skill/SKILL.md', 'clients/cli/README.md']) {
    const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const at = text.indexOf('Only the owner can do this.');
    assert(at >= 0, `${rel} gives the words an owner-only operation is refused with, "Only the owner can do this."`);
    const near = text.slice(Math.max(0, at - 600), at + 600);
    assert(/\b403\b/.test(near) && /\bStop\b/.test(near) && /ask the owner|tell the owner/i.test(near), `${rel} says what an agent does then: stop, and ask the owner; got ${show(near)}`);
    for (const n of ['upload-backup', 'download-backup']) assert(new RegExp(`${n}[^.]*owner's alone|owner's alone[^.]*${n}`).test(text), `${rel} names lifecycle ${n} among the operations that are the owner's alone`);
  }
});

// ── review round 1 ──
test('AH14 [finding 1]: the item\'s recording is held too: with the author\'s person node in beagle, the program\'s and an admin\'s adopt of the author\'s pet item fail protected-concept, nothing written; the owner and the command inside the instance adopt it', async () => {
  const { file, k, person, concept: marks } = await withPerson('auto-adopt-recording', 'protected');
  const setup = go(file, { requests: [
    graphPost('mark', 'add-to-concept', { node: k.beagle, concept: marks, fields: { description: 'the owner keeps it' } }),
    graphPost('person', 'add-to-concept', { node: person, concept: k.beagle, tolerate: true }),
  ] });
  for (const id of ['mark', 'person']) assert(setup.req(id).status === 200, `the owner's ${id}; got ${setup.req(id).status} ${show(setup.req(id).body).slice(0, 400)}`);
  const before = AG.wholeGraph(setup.state());
  // A copy for the command inside the instance, taken before anything adopts Angora.
  const copyDir = S.tmp('auto-adopt-recording-copy-');
  const copy = path.join(copyDir, 'graph.json');
  fs.copyFileSync(file, copy);
  const held = go(file, { requests: [AG.adopt('admin', one(ANGORA), 'admin')], cli: [program('program', one(ANGORA))] });
  const after = AG.wholeGraph(held.state());
  const adminData = held.req('admin');
  assert(adminData.status === 200 && adminData.body.data, `the admin's call answers 200; got ${adminData.status} ${show(adminData.body).slice(0, 400)}`);
  const a = heldItem(adminData.body.data.items[0], 'the admin\'s Angora');
  const p = heldItem(programData(held, 'program').items[0], 'the program\'s Angora');
  // Round 2, finding 2: the recording's refusal carries the guard's parts too, so the words are graph adopt's.
  assert(a.detail === `${protectedWhat('beagle', k.beagle)} ${HELD_WHO.admin}`, `the admin's detail; got ${show(a.detail)}`);
  assert(p.detail === `${protectedWhat('beagle', k.beagle)} ${HELD_WHO.program}`, `the program's detail; got ${show(p.detail)}`);
  assert(after === before, 'nothing was written, change entries included');
  const owner = go(file, { requests: [AG.adopt('owner', one(ANGORA), 'owner')] });
  const o = owner.req('owner').body.data.items[0];
  assert(o.outcome === 'adopted', `the owner adopts Angora; got ${show(o).slice(0, 500)}`);
  const local = go(copy, { cli: [{ id: 'command', argv: ['graph', 'adopt', '--item', refOf(ANGORA)] }] });
  const c = JSON.parse(local.cmd('command').stdout || '{}');
  assert(c.data && c.data.items[0].outcome === 'adopted', `the command inside the instance adopts Angora; got ${String(local.cmd('command').stdout).slice(0, 400)}`);
});

test('AH15 [findings 3 and 8]: a held item\'s detail, word for word, the program\'s and an admin\'s, neither asking for a ruling; the skill names both backups in its owner-only section and in its list', async () => {
  const r = await heldRuns();
  const what = `graph adopt would change "beagle" (${r.k.beagle}), which the owner protects.`;
  const program = programData(r.item, 'item').items[0];
  assert(program.detail === `${what} The automatic adopt adds nothing to a concept the owner protects, whoever turned it on: the owner adopts this item with graph adopt. Nothing changed.`, `the program's detail; got ${show(program.detail)}`);
  const ax = r.item.req('admin-item');
  assert(ax.status === 200, `the admin's call answers 200; got ${ax.status}`);
  const admin = heldItem(ax.body.data.items[0], 'the admin\'s Lionhead');
  assert(admin.detail === `${what} graph adopt takes no ruling: the owner adopts this item with graph adopt, or the command inside the instance does. Nothing changed.`, `the admin's detail; got ${show(admin.detail)}`);
  for (const d of [program.detail, admin.detail]) assert(!/ruling set to|send the same|Stop,/.test(d), `no ask for a ruling; got ${show(d)}`);
  const skill = fs.readFileSync(path.join(ROOT, 'clients/cli/skill/SKILL.md'), 'utf8');
  const sectionOf = (heading) => {
    const at = skill.indexOf(heading);
    assert(at >= 0, `the skill has ${heading}`);
    const end = skill.indexOf('\n## ', at + heading.length);
    return skill.slice(at, end < 0 ? undefined : end);
  };
  const ownerOnly = sectionOf("## An operation that is the owner's only");
  const instance = sectionOf('## Share and look after the instance');
  for (const n of ['upload-backup', 'download-backup']) {
    assert(ownerOnly.includes(`\`lifecycle ${n}\``), `the owner-only section names lifecycle ${n}`);
    assert(new RegExp(`lifecycle ${n}\`[^.]*owner's alone`).test(instance), `the list of the instance's operations names lifecycle ${n} among the owner's alone`);
  }
});

// ── review round 2 ──
test('AH16 [round 2, finding 3]: a recording that would change a control node fails the program\'s and an admin\'s item with the control words, word for word, nothing written', async () => {
  const { file, person, concept: ruling } = await withPerson('auto-adopt-control', 'ruling');
  const setup = go(file, { requests: [graphPost('person', 'add-to-concept', { node: person, concept: ruling, tolerate: true })] });
  assert(setup.req('person').status === 200, `the owner puts the person node in ruling; got ${setup.req('person').status} ${show(setup.req('person').body).slice(0, 400)}`);
  const before = AG.wholeGraph(setup.state());
  const held = go(file, { requests: [AG.adopt('admin', one(ANGORA), 'admin')], cli: [program('program', one(ANGORA))] });
  const after = AG.wholeGraph(held.state());
  const a = heldItem(held.req('admin').body.data.items[0], 'the admin\'s Angora');
  const p = heldItem(programData(held, 'program').items[0], 'the program\'s Angora');
  assert(a.detail === `${controlWhat('ruling', ruling)} ${HELD_WHO.admin}`, `the admin's detail; got ${show(a.detail)}`);
  assert(p.detail === `${controlWhat('ruling', ruling)} ${HELD_WHO.program}`, `the program's detail; got ${show(p.detail)}`);
  assert(after === before, 'nothing was written, change entries included');
  const PC = require(path.join(ROOT, 'src/operations/protected.js'));
  const err = PC.heldRefusal({ concepts: ['c'], reason: 'words', them: '"c" (c)', control: true });
  assert(err.code === CODE && err.held && err.held.control === true && err.held.them === '"c" (c)', `heldRefusal carries control and them; got ${show(err.held)}`);
});

test('AH17 [round 2, finding 4]: them and control stay out of every answer and change entry', async () => {
  const r = await heldRuns();
  for (const [what, it] of [['the program\'s', programData(r.item, 'item').items[0]], ['the admin\'s', r.item.req('admin-item').body.data.items[0]]]) {
    assert(show(Object.keys(it).sort()) === show(ITEM_KEYS), `${what} held item has only an item's keys; got ${show(Object.keys(it).sort())}`);
  }
  const x = r.item.req('admin-element');
  assert(x.status === 403 && x.body.code === CODE, `the admin's element of beagle is refused ${CODE}; got ${x.status} ${show(x.body).slice(0, 300)}`);
  assert(show(Object.keys(x.body).sort()) === show(['code', 'concepts', 'error', 'success']), `its body has only success, error, code and concepts; got ${show(Object.keys(x.body).sort())}`);
  for (const e of AG.entriesIn(r.sweepState)) {
    assert(!('them' in e) && !('control' in e), `no change entry holds them or control; got ${show(Object.keys(e))}`);
    assert(!/"them"|"control"/.test(JSON.stringify(e.changes)), `no change entry's changes hold them or control; got ${show(e.changes).slice(0, 300)}`);
  }
});

// ── Q1 ──
test('AH13 [Q1]: isGuarded holds an admin and a local caller with held true, and not the owner or a plain local caller', () => {
  const PC = require(path.join(ROOT, 'src/operations/protected.js'));
  const cases = [
    [{ role: 'owner', pubkey: AG.OWNER }, false],
    [{ role: 'local', pubkey: null }, false],
    [{ role: 'local', pubkey: null, held: false }, false],
    [HELD, true],
    [{ role: 'admin', pubkey: S.ADMIN }, true],
    [null, true],
  ];
  for (const [caller, want] of cases) assert(PC.isGuarded(caller) === want, `isGuarded(${show(caller)}) is ${want}; got ${PC.isGuarded(caller)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
