'use strict';
/**
 * graph delete-node's dry run — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/1-delete-node-dry-run.md (AC1–AC6)
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0001-delete-node-dry-run.md (Decisions 1–6)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/1-delete-node-dry-run.test-plan.md
 *
 * Stack-free: the real catalog over the graphs test/helpers/deleteNodeGraph.js seeds for test/helpers/graphFake.js, as
 * test/operations/graph/delete-node.test.js runs it. DRY dry-runs every kind of node in one run over a graph that must
 * end as it began; PAIR dry-runs rich and then deletes it, so the two answers compare; the cap, the keyless instance and
 * the command each have runs of their own.
 *
 *   DR0  the fake graph runs ADR 0001's D2, the nodes below with their authors (it holds the fake to the statement, so
 *        it passes before the code exists)
 *   DR1  a dry run of rich answers would-delete: rich as it is, its concept, each relationship and how many tags would
 *        go, its letter and cached copy, reasons empty, the note, and no change entry (AC1)
 *   DR2  the delete after it removes the relationships and the tags the dry run answered (AC2)
 *   DR3  a dry run takes no lock and writes nothing: its transaction runs reads alone (AC1, ADR Decision 2)
 *   DR4  holder and holder7 answer blocked, with one holds-elements reason: how many, the first nodes as the read
 *        conventions answer them, the way on (AC3, ADR Decision 3)
 *   DR5  every other refusal is the same with dryRun as without (AC4)
 *   DR6  a node an entry records as deleted is already-gone with dryRun too; a name no node has is unknown-node (AC4)
 *   DR7  too-many-relationships and not-installed refuse a dry run as they refuse a delete (AC4)
 *   DR8  the dry run graph is as it began, and no entry was recorded (AC1, AC3, AC4)
 *   DR9  without dryRun, and with dryRun false, it deletes as before, its answer's reasons empty (AC5)
 *   DR10 the declaration: dryRun, its outcomes, reasons, its description; and dryRun must be a boolean (AC6)
 *   DR11 the catalog's §2 row and the CLI skill's Remove section say what the dry run does (AC6)
 *   DR12 the command takes --dryRun true, and its answer is the route's (AC6)
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const D = require('../../helpers/deleteNodeGraph');
const { addSeedList } = require('../../helpers/firmwareListSeed');
const { readerOver } = require('../../helpers/graphFake');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph delete-node, dry run');

const ROUTE = '/api/tapestry/graph/delete-node';
const NOBODY = '00000000-0000-4000-8000-0000000000dd';
const CLASS_THREAD = ['IS_THE_CONCEPT_FOR', 'IS_A_SUPERSET_OF', 'HAS_ELEMENT'];
/** ADR 0001 Decision 3: D2 returns the read conventions' node columns (R.nodeColumns('m')). */
const D2 = 'MATCH (x:TapestryNode {tapestryKey: $key})-[r]->(m) WHERE NOT x:GraphChange AND type(r) IN $types AND elementId(m) <> elementId(x) RETURN DISTINCT m.tapestryKey AS tapestryKey, coalesce(m.tapestryValue, m.name) AS name, m.uuid AS address, m.pubkey AS author ORDER BY tapestryKey LIMIT 10001';

const post = (id, caller, body, extra = {}) => ({ id, method: 'POST', url: ROUTE, caller, body, ...extra });

function runOn(file, requests, { cli = [], spy = false, env = null } = {}) {
  const dir = path.dirname(file);
  const r = S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir, env: env ? env(dir) : S.childEnv(dir, { firmwareFolder: 'empty' }) });
  return { r, a: S.answered(r) };
}
/** A fresh seed, with its installed-firmware list as delete-node.test.js gives it; { file, k }. */
async function fresh(seeder = D.seedDeleteNode) {
  const seed = await seeder();
  addSeedList(seed.state, { nodes: [`39998:${TA}:dog`, ...(seed.uuids && seed.uuids.firmwareRover ? [seed.uuids.firmwareRover] : [])] });
  const file = seed.file(tmp('delete-node-dry-'));
  return { file, k: seed.keys };
}

const nodeByKey = (g, key) => g.nodes.find((n) => n.props.tapestryKey === key) || null;
const entriesIn = (g) => g.nodes.filter((n) => n.labels.includes('GraphChange'));
const err = (body) => String(body && body.error);
/** A relationship as an answer gives it, as one comparable line. */
const relLine = (r) => show([r.type, r.direction, r.from, r.to, r.tag ? [r.tag.key, r.tag.type] : null]);
/** The transactions the fake logged, from `from` on: [{ end, steps }]. */
function transactions(log, from = 0) {
  const out = [];
  let cur = null;
  for (const l of log.slice(from)) {
    if (l.call === 'begin') cur = { steps: [] };
    else if ((l.call === 'commit' || l.call === 'rollback') && cur) { out.push({ ...cur, end: l.call }); cur = null; } else if (cur) cur.steps.push(l);
  }
  return out;
}

// ── DRY: a dry run of every kind of node, over a graph that must end as it began ──
let DRY = null;
function dry() {
  if (DRY) return DRY;
  DRY = (async () => {
    const { file, k } = await fresh();
    const before = S.readState(file);
    const { a } = runOn(file, [
      post('rich', 'owner', { node: k.rich, dryRun: true }),
      post('admin', 'admin', { node: k.gizmo, dryRun: true }),
      post('holder', 'owner', { node: k.holder, dryRun: true }),
      post('holder7', 'owner', { node: k.holder7, dryRun: true }),
      post('holder-real', 'owner', { node: k.holder }),
      post('other', 'owner', { node: k.snowy, dryRun: true }),
      post('other-real', 'owner', { node: k.snowy }),
      post('p-ta', 'owner', { node: k.taUser, dryRun: true }),
      post('p-ta-real', 'owner', { node: k.taUser }),
      post('ph-e', 'owner', { node: k.ePlaceholder, dryRun: true }),
      post('ph-e-real', 'owner', { node: k.ePlaceholder }),
      post('me-header', 'owner', { node: k.beagle, dryRun: true }),
      post('me-header-real', 'owner', { node: k.beagle }),
      post('fw-rover', 'owner', { node: k.firmwareRover, dryRun: true }),
      post('fw-rover-real', 'owner', { node: k.firmwareRover }),
      post('ne-loner', 'owner', { node: k.loner, dryRun: true }),
      post('ne-loner-real', 'owner', { node: k.loner }),
      post('gone', 'owner', { node: k.goneKey, dryRun: true }),
      post('nobody', 'owner', { node: NOBODY, dryRun: true }),
      post('in-type', 'owner', { node: k.lucky, dryRun: 'yes' }),
    ]);
    return { a, k, file, before, after: S.readState(file), from: before.log.length };
  })();
  return DRY;
}
async function dryOk(id) {
  const x = (await dry()).a.req(id);
  assert(x.status === 200, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}

// ── PAIR: rich dry-run, then deleted, then deleted with dryRun false ──
let PAIR = null;
function pair() {
  if (PAIR) return PAIR;
  PAIR = (async () => {
    const { file, k } = await fresh();
    const from = S.readState(file).log.length;
    const { a } = runOn(file, [
      post('dry', 'owner', { node: k.rich, dryRun: true }),
      post('real', 'owner', { node: k.rich }),
      post('false', 'owner', { node: k.lucky, dryRun: false }),
      post('again-dry', 'owner', { node: k.rich, dryRun: true }),
    ]);
    return { a, k, file, from, after: S.readState(file) };
  })();
  return PAIR;
}

test('DR0: the fake graph runs ADR 0001\'s D2: the nodes below holder7, each with its author, by tapestryKey', async () => {
  const seed = await D.seedDeleteNode();
  const read = readerOver(seed.state);
  const rows = await read(D2, { key: seed.keys.holder7, types: CLASS_THREAD });
  assert(rows.length === 7 && show(rows.map((x) => x.tapestryKey)) === show([...seed.keys.below].sort()), `D2 reads the seven nodes below holder7, by tapestryKey; got ${show(rows.map((x) => x.tapestryKey))}`);
  assert(rows.every((x) => x.author === TA), `each row has its author, the assistant for these; got ${show(rows[0])}`);
});

test('DR1: a dry run of rich answers would-delete, with what the delete would take, and records nothing', async () => {
  const d = await dryOk('rich');
  const { k } = await dry();
  assert(d.outcome === 'would-delete', `outcome would-delete (ADR Decision 4); got ${show(d.outcome)}`);
  assert(d.node && d.node.tapestryKey === k.rich && d.node.own === true && d.node.hasLetter === true, `the node as it is; got ${show(d.node)}`);
  assert(Array.isArray(d.concepts) && d.concepts.length === 1 && d.concepts[0].concept === k.beagle, `its concept, beagle; got ${show(d.concepts)}`);
  assert(Array.isArray(d.relationships) && d.relationships.length > 0 && d.relationships.some((r) => r.type === 'CITES'), `each relationship it would remove, CITES among them; got ${show(d.relationships).slice(0, 400)}`);
  assert(d.tags === 6, `six tags would go; got ${show(d.tags)}`);
  assert(d.letterRemains === true && typeof d.cacheRemains === 'boolean', `whether its letter and cached copy would remain; got ${show({ l: d.letterRemains, c: d.cacheRemains })}`);
  assert(Array.isArray(d.reasons) && d.reasons.length === 0, `reasons empty; got ${show(d.reasons)}`);
  assert(d.deletion === null && d.change === null, `no deletion, and no change entry; got ${show({ deletion: d.deletion, change: d.change })}`);
  assert(/^Nothing changed: a dry run\./.test(String(d.note)) && /would stay/.test(String(d.note)), `the note says nothing changed, and what would stay; got ${show(d.note)}`);
  assert(d.cacheRemains === true && /export retract/.test(String(d.note)) && /cache rebuild/.test(String(d.note)),
    `the note names export retract, which takes the letter back, and cache rebuild, which drops the cached copy, as the delete's note does; got ${show({ c: d.cacheRemains, note: d.note })}`);
  const a = await dryOk('admin');
  assert(a.outcome === 'would-delete' && a.node.tapestryKey === k.gizmo, `an admin's dry run answers too; got ${show(a).slice(0, 300)}`);
});

test('DR2: the delete after a dry run removes the relationships and tags the dry run answered', async () => {
  const { a } = await pair();
  const dryD = a.req('dry');
  const real = a.req('real');
  assert(dryD.status === 200 && dryD.body.data.outcome === 'would-delete', `the dry run answers would-delete; got ${dryD.status} ${show(dryD.body).slice(0, 300)}`);
  assert(real.status === 200 && real.body.data.outcome === 'deleted', `the delete after it deletes, never already-gone (AC2); got ${real.status} ${show(real.body).slice(0, 300)}`);
  const want = dryD.body.data.relationships.map(relLine).sort();
  const got = real.body.data.relationships.map(relLine).sort();
  assert(show(got) === show(want), `the same relationships, each once; dry ${want.length}, real ${got.length}`);
  assert(real.body.data.tags === dryD.body.data.tags, `the same number of tags; dry ${dryD.body.data.tags}, real ${real.body.data.tags}`);
  assert(real.body.data.letterRemains === dryD.body.data.letterRemains && real.body.data.cacheRemains === dryD.body.data.cacheRemains,
    `the same letterRemains and cacheRemains; dry ${show([dryD.body.data.letterRemains, dryD.body.data.cacheRemains])}, real ${show([real.body.data.letterRemains, real.body.data.cacheRemains])}`);
  const again = a.req('again-dry');
  assert(again.status === 200 && again.body.data.outcome === 'already-gone' && again.body.data.change === null, `a dry run after the delete answers already-gone; got ${again.status} ${show(again.body).slice(0, 300)}`);
});

test('DR3: a dry run takes no lock and writes nothing: its transaction holds reads alone', async () => {
  const { file, from } = await pair();
  const txns = transactions(S.readState(file).log, from);
  assert(txns.length >= 2, `a transaction for each call; got ${txns.length}`);
  const [dryT, realT] = txns;
  assert(dryT.steps.length > 0 && dryT.steps.some((x) => x.call === 'tx.read'), `the path under test ran: the dry run read the graph; got ${show(dryT.steps.slice(0, 3))}`);
  const writes = dryT.steps.filter((x) => x.call === 'tx.run');
  assert(writes.length === 0, `the dry run runs no write statement, no lock among them (ADR Decision 2); got ${show(writes)}`);
  assert(realT.steps.some((x) => x.call === 'tx.run' && x.kind === 'copies'), 'and the delete after it still takes its locks');
  // the blocked path too: DRY's first three calls are rich's, gizmo's and holder's dry runs
  const d = await dry();
  const dryTxns = transactions(d.after.log, d.from).slice(0, 3);
  assert(d.a.req('holder').body.data.outcome === 'blocked' && dryTxns.length === 3, `the blocked path under test ran; got ${show(d.a.req('holder').body).slice(0, 200)}`);
  for (const [i, t] of dryTxns.entries()) {
    assert(t.steps.some((x) => x.call === 'tx.read') && !t.steps.some((x) => x.call === 'tx.run'), `dry run ${i + 1} of rich, gizmo and holder runs no write statement; got ${show(t.steps.filter((x) => x.call === 'tx.run'))}`);
  }
});

test('DR4: holder and holder7 answer blocked, with one holds-elements reason naming how many, the first nodes and the way on', async () => {
  const { k } = await dry();
  const one = await dryOk('holder');
  assert(one.outcome === 'blocked' && one.node.tapestryKey === k.holder && one.concepts.length === 1, `holder: blocked, with the node and its concept; got ${show(one).slice(0, 400)}`);
  assert(show(one.relationships) === show([]) && one.tags === 0 && one.deletion === null && one.change === null, `nothing listed to go, and no entry; got ${show({ r: one.relationships, t: one.tags, c: one.change })}`);
  assert(Array.isArray(one.reasons) && one.reasons.length === 1, `one reason; got ${show(one.reasons)}`);
  const [r] = one.reasons;
  assert(r.code === 'holds-elements' && r.kind === 'elements-through' && r.count === 1 && r.clearedByWithLinks === false, `code holds-elements, kind elements-through, count 1, not cleared by withLinks; got ${show(r)}`);
  assert(Array.isArray(r.nodes) && r.nodes.length === 1 && r.nodes[0].tapestryKey === k.heldBelow && 'author' in r.nodes[0] && r.nodes[0].own === true, `its node, as the read conventions answer one; got ${show(r.nodes)}`);
  assert(err({ error: r.message }).includes(k.heldBelow) && /The way on: /.test(r.message) && /remove-from-concept/.test(r.message) && /remove-relationship/.test(r.message), `the message names it and the way on; got ${show(r.message)}`);
  assert(/^Nothing changed: a dry run\./.test(String(one.note)) && /reasons/.test(String(one.note)), `the note says nothing changed until reasons are out of the way; got ${show(one.note)}`);
  const seven = await dryOk('holder7');
  const [r7] = seven.reasons;
  const sorted = [...k.below].sort();
  assert(seven.outcome === 'blocked' && r7.count === 7 && show(r7.nodes.map((x) => x.tapestryKey)) === show(sorted), `holder7: seven, all named by tapestryKey; got ${show(r7).slice(0, 400)}`);
  assert(sorted.slice(0, 5).every((key) => r7.message.includes(key)) && !sorted.slice(5).some((key) => r7.message.includes(key)), `its message names the first five, as the refusal does; got ${show(r7.message)}`);
  const real = (await dry()).a.req('holder-real');
  assert(real.status === 409 && real.body.code === 'holds-elements', `without dryRun it is refused holds-elements, as before; got ${real.status} ${show(real.body).slice(0, 300)}`);
});

test('DR5: every other refusal is the same with dryRun as without', async () => {
  const { a } = await dry();
  for (const [id, code] of [['other', 'not-own-node'], ['p-ta', 'person-node'], ['ph-e', 'placeholder-node'], ['me-header', 'made-elsewhere'], ['fw-rover', 'firmware-node'], ['ne-loner', 'not-an-element']]) {
    const x = a.req(id);
    const y = a.req(`${id}-real`);
    assert(x.status === 409 && x.body.code === code, `${id} with dryRun is refused ${code}; got ${x.status} ${show(x.body).slice(0, 300)}`);
    assert(y.status === x.status && y.body.code === x.body.code && y.body.error === x.body.error, `and the refusal is the one without dryRun, word for word; dry ${show(x.body).slice(0, 200)}, real ${show(y.body).slice(0, 200)}`);
  }
});

test('DR6: with dryRun, a node an entry records as deleted is already-gone, and a key no node has is unknown-node', async () => {
  const { k } = await dry();
  const g = await dryOk('gone');
  assert(g.outcome === 'already-gone' && g.deletion && g.deletion.id === k.goneEntry && show(g.reasons) === show([]) && g.change === null, `already-gone, naming its entry, reasons empty; got ${show(g).slice(0, 400)}`);
  const x = (await dry()).a.req('nobody');
  assert(x.status === 404 && x.body.code === 'unknown-node', `unknown-node; got ${x.status} ${show(x.body).slice(0, 300)}`);
});

test('DR7: too-many-relationships and not-installed refuse a dry run as they refuse a delete', async () => {
  const crowd = await fresh(D.seedCrowded);
  const c = runOn(crowd.file, [post('crowded', 'owner', { node: crowd.k.crowded, dryRun: true }), post('full', 'owner', { node: crowd.k.full, dryRun: true })]).a;
  assert(c.req('crowded').status === 409 && c.req('crowded').body.code === 'too-many-relationships', `crowded, 10,001, is refused with dryRun; got ${c.req('crowded').status} ${show(c.req('crowded').body).slice(0, 300)}`);
  const full = c.req('full');
  assert(full.status === 200 && full.body.data.outcome === 'would-delete' && full.body.data.relationships.length === 10000, `full, at 10,000, would go with its 10,000; got ${full.status} ${show(full.body).slice(0, 200)}`);
  assert(nodeByKey(S.readState(crowd.file), crowd.k.full), 'and full is still there');
  const keyless = await fresh();
  const n = runOn(keyless.file, [post('ni', 'owner', { node: keyless.k.lucky, dryRun: true })], { env: (dir) => { const env = S.childEnv(dir); delete env.TA_PUBKEY; return env; } }).a.req('ni');
  assert(n.status === 409 && n.body.code === 'not-installed', `with no assistant key, not-installed; got ${n.status} ${show(n.body).slice(0, 300)}`);
});

test('DR8: after the whole dry-run run the graph is as it began, and no entry was recorded', async () => {
  const { before, after, a } = await dry();
  assert(a.req('rich').status === 200, 'the path under test ran');
  assert(entriesIn(after).length === entriesIn(before).length, `no change entry; ${entriesIn(before).length} before, ${entriesIn(after).length} after`);
  assert(show(after.nodes) === show(before.nodes) && show(after.rels) === show(before.rels), 'and every node and relationship is as it was');
});

test('DR9: without dryRun, and with dryRun false, it deletes as before, and its answer\'s reasons are empty', async () => {
  const { a, k, after } = await pair();
  for (const id of ['real', 'false']) {
    const x = a.req(id);
    assert(x.status === 200 && x.body.data.outcome === 'deleted' && show(x.body.data.reasons) === show([]) && x.body.data.change && x.body.data.change.id, `${id}: deleted, reasons empty, its entry recorded; got ${x.status} ${show(x.body).slice(0, 300)}`);
  }
  assert(!nodeByKey(after, k.rich) && !nodeByKey(after, k.lucky), 'rich and lucky are gone');
});

test('DR10: the declaration takes dryRun, names its outcomes and reasons, and dryRun must be a boolean', async () => {
  const decl = require(path.join(ROOT, 'src/operations/catalog/graph/delete-node.js'));
  const input = decl.inputs && decl.inputs.dryRun;
  assert(input && input.schema && input.schema.type === 'boolean' && input.required !== true, `dryRun: an optional boolean (ADR Decision 1); got ${show(input)}`);
  assert(!('withLinks' in decl.inputs) && show(decl.repeatKey) === show(['node']), `no withLinks, and repeatKey stays [node]; got ${show(Object.keys(decl.inputs))} ${show(decl.repeatKey)}`);
  const schema = decl.result.schema;
  assert(show(schema.properties.outcome.enum) === show(['deleted', 'already-gone', 'would-delete', 'blocked']), `outcome's four (ADR Decision 5); got ${show(schema.properties.outcome.enum)}`);
  assert(schema.required.includes('reasons') && schema.properties.reasons.type === 'array', `reasons, required, an array; got ${show(schema.properties.reasons)}`);
  const reason = schema.properties.reasons.items;
  assert(show([...reason.required].sort()) === show(['clearedByWithLinks', 'code', 'count', 'kind', 'message', 'nodes']) && show([...reason.properties.code.enum].sort()) === show(['has-atoms', 'holds-elements']) && show([...reason.properties.kind.enum].sort()) === show(['atoms', 'elements-through']),
    `a reason has delete-set's fields, code holds-elements and kind elements-through (ADR Decision 3), or has-atoms and atoms (ADR node-reduction-verdict/0002 Decision 5); got ${show(reason)}`);
  assert(/dryRun: true/.test(decl.description) && /would-delete/.test(decl.description) && /blocked/.test(decl.description), `the description says to run the dry run first; got ${show(decl.description).slice(0, 300)}`);
  const x = (await dry()).a.req('in-type');
  assert(x.status === 400 && x.body.code === 'invalid-input' && /dryRun/.test(err(x.body)), `dryRun "yes" is refused invalid-input, naming dryRun; got ${x.status} ${show(x.body).slice(0, 300)}`);
});

test('DR11: the catalog\'s §2 row and the CLI skill\'s Remove section say what delete-node\'s dry run does', () => {
  const lines = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n');
  const row = lines.find((l) => l.startsWith('| `delete-node` |')) || '';
  for (const word of ['`dryRun`', '`would-delete`', '`blocked`', '`reasons`']) assert(row.includes(word), `delete-node's §2 row names ${word}; got ${show(row).slice(0, 400)}`);
  const skill = fs.readFileSync(path.join(ROOT, 'clients/cli/skill/SKILL.md'), 'utf8');
  const remove = (skill.split('\n## Remove')[1] || '').split('\n## ')[0];
  const bullet = remove.split('\n').find((l) => l.startsWith('- An element: `graph delete-node`')) || '';
  assert(/dryRun/.test(bullet) && !/no `dryRun`/.test(bullet), `the Remove section's delete-node line says what its dry run answers; got ${show(bullet)}`);
  assert(/^Each delete takes `dryRun`/m.test(remove), `and the section still says each delete takes dryRun; got ${show(remove.slice(0, 200))}`);
});

test('DR12: the command takes --dryRun true, and its answer is the route\'s', async () => {
  const { file, k } = await fresh();
  const before = S.readState(file);
  const { a } = runOn(file, [post('route', 'owner', { node: k.rich, dryRun: true })], { cli: [{ id: 'cli', argv: ['graph', 'delete-node', '--node', k.rich, '--dryRun', 'true'] }] });
  const c = a.cmd('cli');
  assert(c.code === 0, `the command exits 0; got ${c.code} ${c.stdout} ${c.stderr}`);
  const out = JSON.parse(c.stdout);
  const data = out.data || out;
  assert(data.outcome === 'would-delete' && data.change === null && data.relationships.length === a.req('route').body.data.relationships.length, `the command answers would-delete, as the route; got ${show(data).slice(0, 300)}`);
  const after = S.readState(file);
  assert(show(after.nodes) === show(before.nodes) && show(after.rels) === show(before.rels), 'and nothing changed');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
