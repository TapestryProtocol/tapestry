'use strict';
/**
 * graph describe-node — its own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/66-describe-a-node.md (AC1–AC7)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0066-describe-a-node-in-one-read.md (Decisions 1–9)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/66-describe-a-node.test-plan.md
 *
 * Stack-free: the real catalog over the graph test/helpers/describeNodeGraph.js seeds for test/helpers/graphFake.js
 * (describe-concept's seed, with oddOne's provenance, hub's many relationships, a node with no concept, a placeholder,
 * a property in two trees, an offloaded element and one whose LMDB entry is missing, and word's firmware record), with
 * the harness's spy on everything that signs or reads a key; and, for the caps and the shared helpers, the declaration
 * called in a child process over the same graph with its caps shrunk.
 *
 * MAIN: every answer and refusal over the seed, graph list-relationships' and graph history's pages beside them, the
 * command, and the graph compared whole after them. CAPS: the child.
 *
 *   DN1  every answer holds the fields the ADR names and validates against the declared result
 *   DN2  node: the five facts, kind, labels, hasLetter, person, placeholder, firmware and counts
 *   DN3  fields: the JSON the writes read; for a node kept beside, the letter and this instance's sections apart; an
 *        offloaded node's JSON read through the store
 *   DN4  tags: the tags other than json, each with its values
 *   DN5  concepts: those whose class thread reaches the node, by name, as graph search names them
 *   DN6  partOf: the concept a node heads, the concepts reaching a superset or set, a property's tree, a core node's
 *        concept
 *   DN7  relationships: every one counted by type each way, and graph list-relationships' first page each way
 *   DN8  provenance: origin, letter, firmware record, where export sent it, and graph history's newest entries trimmed
 *   DN9  each report: unreadable-json, no-concept, not-counted, person-node, placeholder-node, tag-node, tangled-tree,
 *        no-letter; none for a sound node
 *   DN10 every list is capped and says so; JSON too large is reported with its sections' sizes
 *   DN11 a key, a name and an address name the same node; a ref that names nothing or more than one is refused
 *   DN12 a key no node has and a change entry's are unknown-node; a tag's key is described; a pov, a missing or unknown
 *        input; a visitor 401, a stranger 403, an admin reads what the owner reads
 *   DN13 it changes nothing, records nothing and signs nothing
 *   DN14 the command answers what the route answers
 *   DN15 it is listed for an admin, with its inputs and refusals, and has its /docs entry
 *   DN16 one relationships read and one concepts read: _relationships.js's statements, which list-relationships and this
 *        read share; _walk.js's conceptsOf, which search and this read share
 *   DN17 the catalog's row says what the read takes and answers, and where a node's provenance is recorded
 *   DN18 an LMDB reference too long for the store is unreadable-json, not a failure; on a header, its elements are
 *        described (review finding 1)
 *   DN19 view=lean returns distinct keys (tapestryKey, name, kind, counts, memberOf, json, relationshipCounts,
 *        problemCodes) matching full view and CLI, while keeping the full view's fields and relationships schemas strict
 *   DN20 view defaults to full, rejects invalid view, and surfaces cap flags (memberOfMore, relationshipCountsMore,
 *        jsonProblem, sections, sectionsMore) in view=lean
 *   DN21 view=lean honours pov (counts and not-counted) and matches full problem codes across every warning kind
 *   DN22 view=lean says whether the node is the instance's own (own, as the full view's node.own), and the description
 *        says that lean leaves out each concept's fits and which reads judge them
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const NG = require('../../helpers/describeNodeGraph');
const { PEERS } = require('../../helpers/enumerationGraph');

const { ROOT, OWNER, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph describe-node');

const ROUTE = '/api/tapestry/graph/describe-node';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/describe-node.js');
const ANSWER_KEYS = ['concepts', 'conceptsMore', 'fields', 'node', 'partOf', 'partOfMore', 'pov', 'problems', 'provenance', 'relationships', 'tags', 'tagsMore'];
const LEAN_ANSWER_KEYS = ['counts', 'json', 'kind', 'memberOf', 'name', 'own', 'problemCodes', 'relationshipCounts', 'tapestryKey'];
const REPORTS = ['json-too-large', 'no-concept', 'no-letter', 'not-counted', 'person-node', 'placeholder-node', 'record-too-large', 'tag-node', 'tangled-tree', 'unreadable-json'];

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error('src/operations/catalog/graph/describe-node.js does not exist yet (ADR graph-operations-first-slice/0066 Decision 1)');
}

const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const text = u.toString();
  return text ? `${route}?${text}` : route;
};
const get = (id, params, caller = 'owner') => ({ id, method: 'GET', url: q(ROUTE, params), caller });
const other = (id, route, params) => ({ id, method: 'GET', url: q(`/api/tapestry/graph/${route}`, params), caller: 'owner' });

function runOn(file, requests, { cli = [], spy = false } = {}) {
  const r = S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: path.dirname(file) });
  return S.answered(r);
}
function answer(x, id) {
  needDecl();
  assert(x && x.status === 200 && x.body && x.body.data && x.body.data.node, `${id} must answer 200 with { node, … } (ADR graph-operations-first-slice/0066 Decision 1); got ${x && x.status} ${show(x && x.body).slice(0, 600)}`);
  return x.body.data;
}
function refused(x, id, status, code, input) {
  needDecl();
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  assert(typeof x.body.error === 'string' && x.body.error.length > 0, `${id}: the refusal says in words what was wrong; got ${show(x.body)}`);
  return x.body;
}
const codesOf = (d) => (d.problems || []).map((p) => p.code).sort();
const problemOf = (d, code) => (d.problems || []).find((p) => p.code === code) || null;
const sorted = (list) => [...list].sort();
const entriesIn = (g) => g.nodes.filter((n) => n.labels.includes('GraphChange'));
const graphOf = (g) => show({
  nodes: g.nodes.map((n) => ({ eid: n.eid, labels: [...n.labels].sort(), props: n.props })),
  rels: g.rels.map((r) => ({ type: r.type, from: r.from, to: r.to, props: r.props })),
});

// ── SEED: one graph every run copies, with its store ──
let SEED = null;
function seed() {
  if (!SEED) SEED = NG.prepareNodes('describe-node');
  return SEED;
}
async function copyOf(prefix) {
  const { file } = await seed();
  const dir = tmp(prefix);
  fs.cpSync(path.dirname(file), dir, { recursive: true });
  return path.join(dir, path.basename(file));
}
/**
 * No run opened a store but the one it was given: first the seed's folder, which copyOf copies into every run's, then
 * the folder of `file`'s run, named `who` (ADR test-suite-hermeticity/0004 Decision 2, Amendment 1.1).
 */
async function assertNoStrayStores(file, who) {
  const seedDir = path.dirname((await seed()).file);
  const fromSeed = S.strayStores(seedDir);
  assert(fromSeed.length === 0, `the seed's runs opened a store other than the one they were given (${path.join(seedDir, 'lmdb')}): ${fromSeed.join(', ')}. Every run's folder starts as a copy of the seed's, so it holds that store too`);
  const runDir = path.dirname(file);
  const stray = S.strayStores(runDir);
  assert(stray.length === 0, `${who} opened a store other than the one it was given (${path.join(runDir, 'lmdb')}): ${stray.join(', ')}`);
}

// ── MAIN: every answer and refusal, the pages beside them, the command ──
let MAIN = null;
function mainRun() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const ctx = await seed();
    const file = await copyOf('describe-node-main-');
    const before = S.readState(file);
    const { c, el, set, sup, nodes, schema, f } = ctx;
    const odd = before.nodes.find((n) => n.props.tapestryKey === el.oddOne);
    const named = [
      ['odd', el.oddOne], ['hub', nodes.hub], ['beside', el.hiBeside], ['broken', el.brokenJson], ['lo', el.loBot], ['plain', nodes.plain],
      ['placeholder', nodes.placeholder], ['person', nodes.person], ['tag', nodes.oddTag], ['tangled', nodes.tangled], ['primary', nodes.botPrimary],
      ['schema', schema.bot], ['bot', c.bot], ['superset', sup.bot], ['crew', set.crew], ['offloaded', nodes.offloaded], ['lost', nodes.lost],
      ['word', c.word], ['project', f.bot.project], ['r2', el.r2], ['other-bot', c.otherBot],
      ['long-ref', nodes.longRef], ['two-json', nodes.twoJson], ['not-object', nodes.notObject], ['bad-beside', nodes.badBeside],
      ['word-only', nodes.wordOnly], ['loop', nodes.loop], ['shared-tag', nodes.sharedTag], ['two-wired', nodes.twoWired],
      ['theirs', nodes.theirs], ['big-letter', nodes.bigLetter],
    ];
    const a = runOn(file, [
      ...named.map(([id, key]) => get(id, { node: key })),
      get('odd-name', { node: 'Odd One' }),
      get('odd-address', { node: odd.props.uuid }),
      get('odd-everyone', { node: el.oddOne, pov: 'everyone' }),
      get('lo-everyone', { node: el.loBot, pov: 'everyone' }),
      get('hub-everyone', { node: nodes.hub, pov: 'everyone' }),
      other('lr-hub-out', 'list-relationships', { node: nodes.hub, direction: 'out', limit: 25 }),
      other('lr-hub-in', 'list-relationships', { node: nodes.hub, direction: 'in', limit: 25 }),
      other('lr-hub-out-everyone', 'list-relationships', { node: nodes.hub, direction: 'out', limit: 25, pov: 'everyone' }),
      other('history-odd', 'history', { node: el.oddOne, limit: 5 }),
      get('admin', { node: el.oddOne }, 'admin'),
      get('visitor', { node: el.oddOne }, 'visitor'),
      get('stranger', { node: el.oddOne }, 'stranger'),
      get('r-bad-ref', { node: 'odd​one' }),
      get('r-blank', { node: '   ' }),
      get('r-unknown-name', { node: 'no such node anywhere' }),
      get('r-ambiguous', { node: 'bot', pov: 'everyone' }),
      get('r-unknown-key', { node: crypto.randomUUID() }),
      get('r-entry', { node: ctx.entries[0] }),
      get('r-pov', { node: el.oddOne, pov: '44'.repeat(32) }),
      get('r-pov-bad', { node: el.oddOne, pov: 'someone' }),
      get('r-missing', {}),
      get('r-input', { node: el.oddOne, limit: 5 }),
      get('lean-odd', { node: el.oddOne, view: 'lean' }),
      get('lean-odd-name', { node: 'Odd One', view: 'lean' }),
      get('lean-hub', { node: nodes.hub, view: 'lean' }),
      get('lean-beside', { node: el.hiBeside, view: 'lean' }),
      get('lean-offloaded', { node: nodes.offloaded, view: 'lean' }),
      get('lean-broken', { node: el.brokenJson, view: 'lean' }),
      get('lean-lo', { node: el.loBot, view: 'lean' }),
      get('lean-lo-everyone', { node: el.loBot, pov: 'everyone', view: 'lean' }),
      get('lean-plain', { node: nodes.plain, view: 'lean' }),
      get('lean-placeholder', { node: nodes.placeholder, view: 'lean' }),
      get('lean-person', { node: nodes.person, view: 'lean' }),
      get('lean-tag', { node: nodes.oddTag, view: 'lean' }),
      get('lean-tangled', { node: nodes.tangled, view: 'lean' }),
      get('lean-word-only', { node: nodes.wordOnly, view: 'lean' }),
      get('lean-loop', { node: nodes.loop, view: 'lean' }),
      get('lean-bot', { node: c.bot, view: 'lean' }),
      get('lean-superset', { node: sup.bot, view: 'lean' }),
      get('lean-crew', { node: set.crew, view: 'lean' }),
      get('lean-theirs', { node: nodes.theirs, view: 'lean' }),
      get('lean-big-letter-everyone', { node: nodes.bigLetter, pov: 'everyone', view: 'lean' }),
      get('big-letter-everyone', { node: nodes.bigLetter, pov: 'everyone' }),
      get('full-odd', { node: el.oddOne, view: 'full' }),
      get('r-view-bad', { node: el.oddOne, view: 'compact' }),
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    ], {
      spy: true,
      cli: [
        { id: 'cli', argv: ['graph', 'describe-node', '--node', el.oddOne] },
        { id: 'cli-lean', argv: ['graph', 'describe-node', '--node', el.oddOne, '--view', 'lean'] },
      ],
    });
    return { a, ctx, file, before, after: S.readState(file), named, odd };
  })();
  return MAIN;
}
async function main(id) { return answer((await mainRun()).a.req(id), id); }

// ── CAPS: the declaration and the shared helpers called in a child, over the seed, with the caps shrunk ──
let CAPS = null;
function capsRun() {
  if (CAPS) return CAPS;
  CAPS = (async () => {
    const ctx = await seed();
    const file = await copyOf('describe-node-caps-');
    const dir = path.dirname(file);
    const outFile = path.join(dir, 'out.json');
    const script = path.join(dir, 'child.js');
    fs.writeFileSync(script, `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
const out = {};
const settle = async (f) => { try { return { value: await f() }; } catch (e) { return { threw: true, code: e && e.code, message: String(e && e.message), extra: e && e.extra, stack: e && e.code ? undefined : String(e && e.stack) }; } };
(async () => {
  try {
    const G = require(ROOT + '/test/helpers/graphFake.js');
    // A node at an address of firmware's own nodes whose d-tag isn't a firmware concept's (isFirmwareNode, not
    // isFirmware). What firmware made is read from the installed-firmware list (story graph-operations-first-slice
    // #110): the node is added, the seed's list names it, and the reader loads the list before firmwareNodeAddresses.
    const K = require(ROOT + '/src/operations/catalog/graph/_concepts.js');
    const R = require(ROOT + '/src/lib/installedFirmware.js');
    const fwKey = require('crypto').randomUUID();
    {
      // The list a harness run adds, when the seed has none (the harness takes its own back out after a run).
      const ta0 = G.readState(${JSON.stringify(file)}).nodes.find((n) => n.props.tapestryKey === ${JSON.stringify(ctx.c.word)}).props.pubkey;
      require(ROOT + '/test/helpers/installedFirmwareGraph.js').addDefaultList(G, ${JSON.stringify(file)}, { ta: ta0 });
      const st = G.readState(${JSON.stringify(file)});
      const ta = ta0;
      const address = '39999:' + ta + ':a-firmware-node-no-concept-names';
      const list = st.nodes.find((n) => n.props.uuid === '39999:' + ta + ':installed-firmware' && !n.labels.includes('NostrEventTag'));
      const tag = list && st.rels.filter((r) => r.type === 'HAS_TAG' && r.from === list.eid).map((r) => st.nodes.find((n) => n.eid === r.to)).find((n) => n && n.props.type === 'json');
      if (!tag) throw new Error("describe-node's seed must hold the installed-firmware list");
      const json = JSON.parse(tag.props.value);
      json.graph.nodes.push({ slug: address, uuid: address, name: address });
      tag.props.value = JSON.stringify(json);
      const EG = require(ROOT + '/test/helpers/enumerationGraph.js');
      EG.builder(st).add(['ListItem', 'TapestryNode'], { uuid: address, kind: 39999, pubkey: ta, name: 'firmware node', tapestryKey: fwKey });
      G.writeState(${JSON.stringify(file)}, st);
    }
    Object.assign(require(ROOT + '/src/operations/graph.js'), G.fakeGraph(${JSON.stringify(file)}));
    const read = G.readerOver(G.readState(${JSON.stringify(file)}));
    await R.ensure(read, { now: Date.now() });
    const fwAddress = [...K.firmwareNodeAddresses().addresses].sort().find((a) => a.endsWith(':a-firmware-node-no-concept-names') && !K.isFirmware(a));
    out.fwAddress = fwAddress || null;
    const W = require(ROOT + '/src/operations/catalog/graph/_walk.js');
    const REL = require(ROOT + '/src/operations/catalog/graph/_relationships.js');
    const D = require(${JSON.stringify(DECL)});
    const k = ${JSON.stringify({ odd: ctx.el.oddOne, hub: ctx.nodes.hub, r2: ctx.el.r2, superset: ctx.sup.bot, tag: ctx.nodes.oddTag, bot: ctx.c.bot, twoWired: ctx.nodes.twoWired, wiredOnly: ctx.nodes.wiredOnly, sharedTag: ctx.nodes.sharedTag, bigLetter: ctx.nodes.bigLetter, loop: ctx.nodes.loop })};
    out.fw = fwAddress ? await settle(() => D.run({ node: fwKey })) : null;
    out.full = {};
    for (const [id, key] of Object.entries(k)) out.full[id] = await settle(() => D.run({ node: key }));
    const concepts = await W.conceptsOf(read, [k.odd, k.r2]);
    out.conceptsOf = { odd: concepts.get(k.odd), r2: concepts.get(k.r2) };
    out.shared = { conceptsOf: typeof W.conceptsOf, countStatement: typeof REL.countStatement, pageStatement: typeof REL.pageStatement, patternOf: typeof REL.patternOf };
    Object.assign(D, { MAX_LABELS: 1, MAX_TAGS: 1, MAX_CONCEPTS: 1, MAX_PART_OF: 1, MAX_TYPES: 1, MAX_RELATIONSHIPS: 2, MAX_CHANGES: 2, MAX_DID: 1, MAX_SENT_TO: 1, MAX_SENT_IDS: 1, MAX_TAG_OF: 0 });
    out.cut = {};
    for (const [id, key] of Object.entries(k)) out.cut[id] = await settle(() => D.run({ node: key }));
    out.leanCutHub = await settle(() => D.run({ node: k.hub, view: 'lean' }));
    out.leanCutOdd = await settle(() => D.run({ node: k.odd, view: 'lean' }));
    // partOf cut by the wiring read (one), and by the total of its parts (two); a tag of two nodes with one named.
    Object.assign(D, { MAX_PART_OF: 2, MAX_TAG_OF: 1 });
    out.partOfTwo = await settle(() => D.run({ node: k.twoWired }));
    out.sharedOne = await settle(() => D.run({ node: k.sharedTag }));
    Object.assign(D, { MAX_PART_OF: 50, MAX_TAG_OF: 10 });
    // A letter over the cap whose view, with the short section kept beside, is under it.
    const big = await settle(() => D.run({ node: k.bigLetter }));
    out.bigSizes = big.threw ? null : { view: JSON.stringify(big.value.fields.json).length, letter: JSON.stringify(big.value.fields.letter).length };
    if (out.bigSizes) {
      Object.assign(D, { MAX_JSON: out.bigSizes.view });
      out.bigCut = await settle(() => D.run({ node: k.bigLetter }));
    }
    Object.assign(D, { MAX_JSON: 100, MAX_SECTIONS: 1 });
    out.large = await settle(() => D.run({ node: k.odd }));
    out.leanLarge = await settle(() => D.run({ node: k.odd, view: 'lean' }));
    Object.assign(D, { MAX_SECTIONS: 100 });
    out.loopLarge = await settle(() => D.run({ node: k.loop }));
  } catch (e) { out.error = String(e && e.stack || e); }
  require('fs').writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(out));
  process.exit(0);
})();
`);
    const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 180000, maxBuffer: 64 * 1024 * 1024 });
    let out = null;
    try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported below */ }
    assert(out, `the child wrote no answer: ${(child.stderr || '').slice(-600)}`);
    assert(!out.error, `the child failed: ${String(out.error).slice(0, 800)}`);
    return { out, ctx };
  })();
  return CAPS;
}
function settled(r, which) {
  assert(r && !r.threw, `the declaration's run answers (${which}); got ${show(r).slice(0, 600)}`);
  return r.value;
}

// ── AC1: the answer ──
test('DN1 [AC1, Decision 1]: every answer holds the fields the ADR names and validates against the declared result', async () => {
  const { a, named } = await mainRun();
  needDecl();
  delete require.cache[require.resolve(DECL)];
  const schema = require(DECL).result.schema;
  const fullReq = Array.isArray(schema.oneOf) ? (schema.oneOf[0] && schema.oneOf[0].required) : schema.required;
  assert(show(sorted(fullReq || [])) === show(ANSWER_KEYS), `the declared result requires ${ANSWER_KEYS.join(', ')}; got ${show(fullReq)}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  for (const id of [...named.map(([x]) => x), 'odd-name', 'odd-address', 'odd-everyone', 'lo-everyone', 'hub-everyone', 'admin']) {
    const d = answer(a.req(id), id);
    assert(show(sorted(Object.keys(d))) === show(ANSWER_KEYS), `${id}: the answer has exactly ${ANSWER_KEYS.join(', ')}; got ${show(Object.keys(d))}`);
    assert(valid(d), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
    for (const p of d.problems) assert(REPORTS.includes(p.code) && typeof p.message === 'string' && p.message.length > 0, `${id}: each problem is { code, message } with a code the ADR names; got ${show(p)}`);
    assert(new Set(d.problems.map((p) => p.code)).size === d.problems.length, `${id}: each code is reported once; got ${show(codesOf(d))}`);
  }
  const { out } = await capsRun();
  for (const which of ['cut', 'full']) for (const [id, r] of Object.entries(out[which])) assert(valid(settled(r, `${which} ${id}`)), `the ${which} answer for ${id} validates too; got ${show(valid.errors).slice(0, 600)}`);
  assert(valid(settled(out.large, 'large')), `the answer with JSON too large validates; got ${show(valid.errors).slice(0, 600)}`);
});

test('DN2 [AC1, Decision 1]: node gives the five facts, kind, labels, hasLetter, person, placeholder, firmware and counts', async () => {
  const { ctx, odd } = await mainRun();
  const d = await main('odd');
  assert(d.node.tapestryKey === ctx.el.oddOne && d.node.name === 'Odd One' && d.node.address === odd.props.uuid && d.node.author === ctx.TA && d.node.own === true, `oddOne's five facts; got ${show(d.node)}`);
  assert(d.node.kind === 'node' && show(d.node.labels) === show(sorted(odd.labels)) && d.node.labelsMore === false, `an element: kind node, its labels sorted; got ${show(d.node)}`);
  assert(d.node.hasLetter === true && d.node.person === false && d.node.placeholder === false && d.node.firmware === false && d.node.counts === true, `oddOne holds a letter and is counted; got ${show(d.node)}`);
  assert((await main('bot')).node.kind === 'concept' && (await main('superset')).node.kind === 'superset' && (await main('crew')).node.kind === 'set', 'a header is a concept, the superset a superset, crew a set');
  assert((await main('word')).node.firmware === true, "word's header is firmware's");
  const person = await main('person');
  assert(person.node.person === true && person.node.own === false && person.node.hasLetter === false, `hi is a person; got ${show(person.node)}`);
  const ph = await main('placeholder');
  assert(ph.node.placeholder === true && ph.node.hasLetter === false && ph.node.counts === false, `the placeholder is one, OTHER's and not counted; got ${show(ph.node)}`);
  const lo = await main('lo');
  const loAll = await main('lo-everyone');
  assert(lo.node.counts === false && loAll.node.counts === true && lo.node.tapestryKey === ctx.el.loBot, `lo's element: not counted from the owner's point of view, counted from everyone's, described from both; got ${show([lo.node, loAll.node])}`);
  assert(loAll.pov.name === 'everyone' && lo.pov.name === 'owner', 'the pov read from is answered');
});

test('DN3 [AC1, Decision 2]: fields are the JSON the writes read; a node kept beside gives its letter and this instance\'s sections apart; an offloaded node is read through the store', async () => {
  const { before, ctx } = await mainRun();
  const jsonOf = (key) => {
    const n = before.nodes.find((x) => x.props.tapestryKey === key);
    const tagEids = new Set(before.rels.filter((r) => r.from === n.eid && r.type === 'HAS_TAG').map((r) => r.to));
    const t = before.nodes.find((x) => tagEids.has(x.eid) && x.props.type === 'json');
    return JSON.parse(t.props.value);
  };
  const odd = (await main('odd')).fields;
  assert(odd.keptIn === 'json-tag' && show(odd.json) === show(jsonOf(ctx.el.oddOne)) && odd.letter === null && show(odd.ownSections) === show({}), `oddOne: its json tag's JSON, no letter apart, no sections beside; got ${show(odd)}`);
  assert(odd.problem === null && odd.offloaded === false && odd.cached === false && odd.sections === null && odd.sectionsMore === false, `nothing wrong, not offloaded, not cached; got ${show(odd)}`);
  const beside = (await main('beside')).fields;
  const letter = jsonOf(ctx.el.hiBeside);
  const own = JSON.parse(before.nodes.find((x) => x.props.tapestryKey === ctx.el.hiBeside).props.tapestryOwnSections);
  assert(beside.keptIn === 'beside' && show(beside.letter) === show(letter) && show(beside.ownSections) === show(own), `hi's letter and this instance's bot section, apart; got ${show(beside)}`);
  assert(beside.json.bot.besideField === 'kept beside' && beside.json.bot.description === undefined && show(beside.json.word) === show(letter.word), `json is the letter with the section kept beside laid over it whole; got ${show(beside.json)}`);
  const off = (await main('offloaded')).fields;
  assert(off.offloaded === true && show(off.json) === show(ctx.offEntry) && off.problem === null, `the offloaded element's JSON comes from its store entry; got ${show(off)}`);
  const plain = (await main('plain')).fields;
  assert(show(plain.json) === show({}) && plain.problem === null, `a node with no json tag: {}; got ${show(plain)}`);
  assert((await main('hub')).fields.cached === true && odd.cached === false, 'cached: Hub, whose JSON the derive step cached, and not Odd One');
});

test('DN4 [AC1, Decision 2]: tags are the tags other than json, each with its values', async () => {
  const { before, ctx } = await mainRun();
  const odd = await main('odd');
  assert(show(odd.tags.map((t) => t.type)) === show(['d', 'name', 'z']) && odd.tagsMore === false, `oddOne's d, name and z tags, by type, json left out; got ${show(odd.tags)}`);
  assert(show(odd.tags[1].values) === show(['Odd One']) && odd.tags[0].tapestryKey === ctx.nodes.oddTag, `each with its values and its tag node's key; got ${show(odd.tags)}`);
  const otherBot = await main('other-bot');
  const names = otherBot.tags.find((t) => t.type === 'names');
  assert(names && show(names.values) === show(['bot', 'bots']), `a tag's values after the first are given: names bot bots; got ${show(otherBot.tags)}`);
  assert(before.nodes.some((n) => n.props.tapestryKey === names.tapestryKey && n.labels.includes('NostrEventTag')), 'the key is its tag node\'s');
});

test('DN5 [AC1, Decision 4]: concepts are those whose class thread reaches the node, by name, as graph search names them', async () => {
  const { ctx } = await mainRun();
  const { out } = await capsRun();
  const odd = await main('odd');
  // Word's too: create-concept puts each concept's superset under word's (story graph-operations-first-slice #104).
  assert(show(odd.concepts.map((c) => c.tapestryKey)) === show([ctx.c.agent, ctx.c.bot, ctx.c.word]) && show(odd.concepts.map((c) => c.name)) === show(['agent', 'bot', 'word']) && odd.conceptsMore === false, `oddOne: agent, bot and word, by name; got ${show(odd.concepts)}`);
  // Each entry also says whether the node fits the concept (story 77, ADR 0077), which describe-node-fits.test.js holds.
  const refs = (list) => list.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name }));
  assert(show(refs(odd.concepts)) === show(out.conceptsOf.odd), `the concepts are _walk.js's conceptsOf; got ${show([odd.concepts, out.conceptsOf.odd])}`);
  const r2 = await main('r2');
  assert(show(refs(r2.concepts)) === show(out.conceptsOf.r2) && r2.concepts.length === 4 && r2.concepts.some((c) => c.tapestryKey === ctx.c.word), `R2, under android's superset under bot's under agent's, and so under word's: four concepts; got ${show(r2.concepts)}`);
  assert(show((await main('plain')).concepts) === show([]), 'a node no class thread reaches has none');
});

test('DN6 [AC1, Decision 6]: partOf names the concept a header heads, the concepts reaching a superset or a set, a property\'s tree and a core node\'s concept', async () => {
  const { ctx } = await mainRun();
  const parts = async (id) => (await main(id)).partOf.map((p) => [p.concept, p.as]);
  assert(show(await parts('bot')) === show([[ctx.c.bot, 'conceptHeader']]), `bot heads bot; got ${show(await parts('bot'))}`);
  // Word's class thread reaches them too: create-concept puts each concept's superset under word's (story #104).
  assert(show(await parts('superset')) === show(sorted([ctx.c.bot, ctx.c.agent, ctx.c.word]).map((k) => [k, 'superset'])), `bot's superset: bot's, agent's and word's class threads reach it; got ${show(await parts('superset'))}`);
  assert(show(await parts('crew')) === show(sorted([ctx.c.bot, ctx.c.agent, ctx.c.word]).map((k) => [k, 'set'])), `crew: bot, agent and word; got ${show(await parts('crew'))}`);
  assert(show(await parts('project')) === show([[ctx.c.bot, 'property']]), `project is in bot's tree; got ${show(await parts('project'))}`);
  assert(show(await parts('primary')) === show([[ctx.c.bot, 'primaryProperty']]), `bot's primary property; got ${show(await parts('primary'))}`);
  assert(show(await parts('schema')) === show([[ctx.c.bot, 'jsonSchema']]), `bot's JSON schema node; got ${show(await parts('schema'))}`);
  const wired = sorted([ctx.c.bot, ctx.c.person]).map((k) => [k, 'coreNodesGraph']);
  assert(show(await parts('two-wired')) === show([[ctx.c.bot, 'property'], ...wired]), `two wired: in bot's tree, and wired to bot's header and person's; got ${show(await parts('two-wired'))}`);
  const K = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
  for (const as of ['conceptHeader', 'superset', 'jsonSchema', 'primaryProperty', 'coreNodesGraph']) assert(K.ROLES.includes(as), `${as} is one of describe-concept's role names (_concepts.js's ROLES)`);
  assert(show(await parts('tangled')) === show(sorted([ctx.c.bot, ctx.c.person]).map((k) => [k, 'property'])), `tangled is in both trees; got ${show(await parts('tangled'))}`);
  assert((await main('bot')).partOf[0].name === 'bot' && show(await parts('odd')) === show([]), 'each concept named; an element is part of none');
});

test('DN7 [AC1, Decision 5]: relationships are every one counted by type each way, and graph list-relationships\' first page each way', async () => {
  const { a, ctx } = await mainRun();
  const hub = (await main('hub')).relationships;
  const expected = [['HAS_TAG', 'out', 4], ['LINKS', 'out', 28], ['MENTIONS', 'out', 1], ['CITES', 'in', 26], ['HAS_ELEMENT', 'in', 1], ['MENTIONS', 'in', 1]];
  assert(show(hub.byType.map((x) => [x.type, x.direction, x.count])) === show(expected) && hub.byTypeMore === false, `hub's counts by type, out then in, tags and lo's link included; got ${show(hub.byType)}`);
  const page = (id) => a.req(id).body.data.relationships;
  assert(show(hub.out) === show(page('lr-hub-out').slice(0, 25)) && hub.out.length === 25 && hub.more.out === true, `out is list-relationships --direction out --limit 25's page; got ${hub.out.length} ${show(hub.more)}`);
  assert(show(hub.in) === show(page('lr-hub-in').slice(0, 25)) && hub.in.length === 25 && hub.more.in === true, `in is list-relationships --direction in --limit 25's page; got ${hub.in.length}`);
  assert(!hub.out.some((r) => r.node.tapestryKey === ctx.el.loBot) && hub.out.some((r) => r.type === 'LINKS'), "lo's element, which the owner's point of view leaves out, isn't listed");
  const all = (await main('hub-everyone')).relationships;
  assert(show(all.out) === show(page('lr-hub-out-everyone').slice(0, 25)) && show(all.byType) === show(hub.byType), "from everyone's point of view: list-relationships' page from it, and the same counts");
  const odd = (await main('odd')).relationships;
  assert(show(odd.out) === show([]) && odd.byType.some((x) => x.type === 'HAS_TAG' && x.direction === 'out'), 'tags are counted and never listed');
  const loop = (await main('loop')).relationships;
  assert(show(loop.out.map((r) => [r.type, r.from, r.to])) === show([['MENTIONS', ctx.nodes.loop, ctx.nodes.loop]]) && show(loop.in.map((r) => [r.type, r.from, r.to])) === show([['MENTIONS', ctx.nodes.loop, ctx.nodes.loop]]), `a relationship from the node to itself is listed out and in; got ${show(loop)}`);
});

test('DN8 [AC1, Decision 7]: provenance gives the origin, the letter, the firmware record, where export sent it and graph history\'s newest entries, trimmed to this node', async () => {
  const { a, ctx, odd: oddNode } = await mainRun();
  const p = (await main('odd')).provenance;
  assert(p.author === ctx.TA && p.own === true && p.origin === 'imported', `oddOne: the assistant's, own, a NostrEvent the import shape made; got ${show(p)}`);
  assert(show(p.letter) === show({ id: oddNode.props.id, kind: 39999, created_at: oddNode.props.created_at, address: oddNode.props.uuid }), `its letter; got ${show(p.letter)}`);
  assert(show(p.sent) === show({ to: ctx.sent.to, toMore: false, ids: ctx.sent.ids, idsMore: false }), `where export sent it; got ${show(p.sent)}`);
  assert(p.cameFrom === null && p.installed === null, 'no firmware record');
  const history = a.req('history-odd').body.data;
  assert(show(p.changes.entries.map((e) => e.id)) === show(history.entries.map((e) => e.id)) && show(p.changes.entries.map((e) => e.id)) === show(ctx.entries.slice(0, 5)), `the newest five entries graph history gives; got ${show(p.changes.entries.map((e) => e.id))}`);
  assert(p.changes.more === true && history.cursor !== null, 'it says there are more, as graph history gives a cursor');
  const [first, second] = p.changes.entries;
  assert(first.operation === 'export nostr' && first.by.role === 'admin' && show(first.did) === show([{ change: 'letter-sent', count: 1 }]) && first.didMore === false, `the newest, an admin's export: one letter-sent for this node, grokOne's left out; got ${show(first)}`);
  assert(show(second.did) === show([{ change: 'field-changed', count: 2 }, { change: 'tag-added', count: 1 }]) && second.changes === undefined, `the next: its changes to this node by kind, counted, the changes themselves left out; got ${show(second)}`);
  const plain = (await main('plain')).provenance;
  assert(plain.origin === 'made-here' && plain.letter === null && plain.sent === null && show(plain.changes) === show({ entries: [], more: false }), `plain: made here, no letter, never sent, no entries; got ${show(plain)}`);
  const word = (await main('word')).provenance;
  assert(word.origin === 'firmware' && show(word.cameFrom) === show(ctx.record.cameFrom) && show(word.installed) === show(ctx.record.installed), `word's header: firmware's, with its install record; got ${show(word)}`);
  assert((await main('person')).provenance.origin === 'person' && (await main('placeholder')).provenance.origin === 'placeholder' && (await main('tag')).provenance.origin === 'tag', 'a person, a placeholder and a tag say so');
});

// ── AC3: reports ──
test('DN9 [AC3, Decision 8]: each report: unreadable-json, no-concept, not-counted, person-node, placeholder-node, tag-node, tangled-tree, no-letter; none for a sound node', async () => {
  const { ctx } = await mainRun();
  assert(show(codesOf(await main('odd'))) === show([]) && show(codesOf(await main('beside'))) === show([]), 'a sound element, and another author\'s kept beside: no problems');
  const broken = await main('broken');
  assert(show(codesOf(broken)) === show(['unreadable-json']) && broken.fields.json === null && broken.fields.letter === null && broken.fields.ownSections === null, `brokenJson: unreadable-json, its JSON null; got ${show(broken.problems)} ${show(broken.fields)}`);
  assert(/doesn't parse|isn't JSON that parses/.test(broken.fields.problem) && broken.fields.problem.includes('Broken Json') && !/Nothing changed/.test(broken.fields.problem), `fields.problem says which, naming the node, with no write's words; got ${show(broken.fields.problem)}`);
  const lost = await main('lost');
  assert(show(codesOf(lost)) === show(['unreadable-json']) && lost.fields.offloaded === true && /LMDB reference .* entry is missing/.test(lost.fields.problem), `lost: an LMDB entry missing; got ${show(lost.fields)}`);
  const plain = await main('plain');
  assert(show(codesOf(plain)) === show(['no-concept', 'no-letter']) && /node-has-a-concept/.test(problemOf(plain, 'no-concept').message), `plain: no concept, the rule named, and no letter; got ${show(plain.problems)}`);
  assert(/export nostr/.test(problemOf(plain, 'no-letter').message) && plain.provenance.letter === null, 'no-letter names export nostr');
  const lo = await main('lo');
  assert(show(codesOf(lo)) === show(['not-counted']) && problemOf(lo, 'not-counted').message.includes(PEERS.lo), `lo's element: not-counted, naming its author; got ${show(lo.problems)}`);
  assert(show(codesOf(await main('lo-everyone'))) === show([]), "from everyone's point of view it is counted");
  const person = await main('person');
  assert(codesOf(person).includes('person-node'), `hi: person-node; got ${show(person.problems)}`);
  const ph = await main('placeholder');
  assert(show(codesOf(ph)) === show(['no-concept', 'not-counted', 'placeholder-node']), `the placeholder; got ${show(ph.problems)}`);
  const tag = await main('tag');
  assert(show(codesOf(tag)) === show(['tag-node']) && problemOf(tag, 'tag-node').message.includes(ctx.el.oddOne), `oddOne's d tag: tag-node, naming oddOne, and no no-concept; got ${show(tag.problems)}`);
  const tangled = await main('tangled');
  const t = problemOf(tangled, 'tangled-tree');
  assert(t && t.message.includes(ctx.c.bot) && t.message.includes(ctx.c.person) && !/Nothing changed/.test(t.message), `tangled: tangled-tree naming bot and person; got ${show(tangled.problems)}`);
  assert(codesOf(await main('crew')).includes('no-concept') && codesOf(tangled).includes('no-concept'), 'crew and the tangled property, which no concept reaches, are no-concept, as the rule node-has-a-concept names them, though each is part of a concept\'s structure');
  assert(!codesOf(await main('superset')).includes('no-concept') && !codesOf(await main('project')).includes('no-concept'), "bot's superset and a property of bot's, each an element of a concept, aren't");
  // unreadable-json's other three causes.
  for (const [id, why] of [['two-json', /2 json tags that differ/], ['not-object', /isn't an object/], ['bad-beside', /tapestryOwnSections\) aren't JSON of an object/]]) {
    const d = await main(id);
    assert(codesOf(d).includes('unreadable-json') && d.fields.json === null && why.test(d.fields.problem), `${id}: unreadable-json, saying why; got ${show(d.problems)} ${show(d.fields.problem)}`);
  }
  const wordOnly = await main('word-only');
  assert(show(wordOnly.concepts.map((c) => c.tapestryKey)) === show([ctx.c.word]) && codesOf(wordOnly).includes('no-concept'), `an element of word alone is no-concept: word is set aside, as the rule sets it aside; got ${show(wordOnly.concepts)} ${show(wordOnly.problems)}`);
  const theirs = await main('theirs');
  assert(theirs.node.own === false && theirs.node.hasLetter === false && !codesOf(theirs).includes('no-letter') && !codesOf(theirs).includes('placeholder-node'), `another author's node with no event: no no-letter, which is the instance's own; got ${show(theirs.problems)}`);
  const ph2 = await main('placeholder');
  assert(ph2.provenance.letter === null && ph2.node.hasLetter === false, `a placeholder holding an id: no letter; got ${show(ph2.provenance.letter)}`);
  assert(/stay as the import made them/.test(problemOf(ph2, 'placeholder-node').message) && /graph add-to-concept/.test(problemOf(ph2, 'placeholder-node').message) && !/no operation changes it/.test(problemOf(person, 'person-node').message), 'the person and placeholder reports say what stays as the import made it, and that sections can be kept beside');
  const loop = await main('loop');
  const rec = problemOf(loop, 'record-too-large');
  assert(rec && /cameFrom and installed/.test(rec.message) && loop.provenance.cameFrom === null && loop.provenance.installed === null, `a firmware record too large, and one not an object: record-too-large, both null; got ${show(loop.problems)}`);
});

// ── the review's finding 1: an LMDB reference the store can't take ──
test('DN18 [AC3, review finding 1]: an LMDB reference too long for the store is unreadable-json, not a failure; on a header, its elements are described', async () => {
  const { ctx } = await mainRun();
  const d = await main('long-ref');
  assert(show(codesOf(d)) === show(['unreadable-json']) && d.fields.json === null && d.fields.offloaded === true, `Long Ref: described, unreadable-json; got ${show(d.problems)} ${show(d.fields).slice(0, 300)}`);
  assert(/longer than any the store holds/.test(d.fields.problem) && d.fields.problem.length < 400, `fields.problem says the key is too long, and doesn't quote it whole; got ${show(d.fields.problem).slice(0, 300)}`);
  // Three concepts: agent, bot and word, whose superset create-concept puts bot's under (story #104).
  assert(d.concepts.length === 3 && d.concepts.some((c) => c.tapestryKey === ctx.c.bot) && d.concepts.some((c) => c.tapestryKey === ctx.c.word) && d.provenance.letter !== null, `the rest of its answer is there; got ${show(d.concepts)}`);
  // bot's header with such a reference: the header and Odd One under it are each described.
  const file = await copyOf('describe-node-longref-');
  const st = S.readState(file);
  const header = st.nodes.find((n) => n.props.tapestryKey === ctx.c.bot);
  const tagEids = new Set(st.rels.filter((r) => r.from === header.eid && r.type === 'HAS_TAG').map((r) => r.to));
  st.nodes.find((n) => tagEids.has(n.eid) && n.props.type === 'json').props.value = `lmdb:${'y'.repeat(5000)}`;
  require('../../helpers/graphFake').writeState(file, st);
  const a = runOn(file, [get('header', { node: ctx.c.bot }), get('element', { node: ctx.el.oddOne })]);
  const h = answer(a.req('header'), 'the header');
  assert(codesOf(h).includes('unreadable-json') && h.partOf.some((p) => p.concept === ctx.c.bot && p.as === 'conceptHeader'), `bot's header: described, unreadable-json; got ${show(h.problems)}`);
  const e = answer(a.req('element'), 'Odd One');
  assert(e.concepts.some((c) => c.tapestryKey === ctx.c.bot) && show(codesOf(e)) === show([]), `Odd One, under a header whose JSON can't be read: described with its concepts, nothing wrong with it; got ${show(e.concepts)} ${show(e.problems)}`);
  await assertNoStrayStores(file, 'the long-ref run');
});

// ── AC4: caps ──
test('DN10 [AC4, Decision 8]: every list is capped and says so; JSON too large is reported with its sections\' sizes', async () => {
  const { out, ctx } = await capsRun();
  const full = (id) => settled(out.full[id], `full ${id}`);
  const cut = (id) => settled(out.cut[id], `cut ${id}`);
  assert(cut('odd').node.labels.length === 1 && cut('odd').node.labelsMore === true, 'labels: one, labelsMore');
  assert(cut('odd').tags.length === 1 && cut('odd').tagsMore === true && full('odd').tagsMore === false, 'tags: one, tagsMore');
  assert(show(cut('r2').concepts) === show(full('r2').concepts.slice(0, 1)) && cut('r2').conceptsMore === true, 'concepts: the first by name, conceptsMore');
  assert(cut('superset').partOf.length === 1 && cut('superset').partOfMore === true && full('superset').partOfMore === false, 'partOf: one, partOfMore');
  const rel = cut('hub').relationships;
  assert(show(rel.byType) === show(full('hub').relationships.byType.filter((x) => x.type === 'HAS_TAG' || (x.type === 'CITES' && x.direction === 'in'))) && rel.byTypeMore === true, `byType: the first type each way, byTypeMore; got ${show(rel.byType)}`);
  assert(show(rel.out) === show(full('hub').relationships.out.slice(0, 2)) && rel.more.out === true && rel.in.length === 2 && rel.more.in === true, 'out and in: two each, more each way');
  const p = cut('odd').provenance;
  assert(show(p.changes.entries.map((e) => e.id)) === show(ctx.entries.slice(0, 2)) && p.changes.more === true, 'changes: the newest two, more');
  assert(show(p.changes.entries[1].did) === show([{ change: 'field-changed', count: 2 }]) && p.changes.entries[1].didMore === true, 'did: one kind, didMore');
  assert(show(p.sent) === show({ to: ['own'], toMore: true, ids: [ctx.sent.ids[1]], idsMore: true }), `sent: own and the latest id, each list saying more; got ${show(p.sent)}`);
  const tag = cut('tag').problems.find((x) => x.code === 'tag-node');
  assert(tag && /more nodes than are named here \(graph list-relationships of it, direction in, lists them\)/.test(tag.message) && !tag.message.includes(ctx.el.oddOne), `the tag's report names none of its nodes and says there are more; got ${show(tag)}`);
  const large = settled(out.large, 'large');
  const jl = large.problems.find((x) => x.code === 'json-too-large');
  assert(jl && large.fields.json === null && large.fields.letter === null && large.fields.ownSections === null, `JSON over the cap: json-too-large, json null; got ${show(large.fields)}`);
  assert(large.fields.sections.length === 1 && large.fields.sections[0].section === 'bot' && large.fields.sections[0].size === JSON.stringify(full('odd').fields.json.bot).length && large.fields.sectionsMore === true, `sections: the first by name with its size, sectionsMore; got ${show(large.fields.sections)}`);
  const two = settled(out.partOfTwo, 'partOfTwo');
  assert(two.partOf.length === 2 && two.partOfMore === true, `three parts with a cap of two: two listed, partOfMore; got ${show(two.partOf)}`);
  assert(cut('twoWired').partOf.length === 1 && cut('twoWired').partOfMore === true && full('twoWired').partOfMore === false, 'two wirings with a cap of one: one listed, partOfMore');
  assert(show(cut('wiredOnly').partOf.map((x) => x.as)) === show(['conceptGraph']) && cut('wiredOnly').partOfMore === true && full('wiredOnly').partOf.length === 2 && full('wiredOnly').partOfMore === false, `two wirings and nothing else with a cap of one: the wiring read says there are more; got ${show(cut('wiredOnly').partOf)}`);
  const shared = settled(out.sharedOne, 'sharedOne').problems.find((x) => x.code === 'tag-node');
  assert(shared && shared.message.includes(ctx.nodes.sharedBy[0]) && !shared.message.includes(ctx.nodes.sharedBy[1]) && /, and more \(graph list-relationships/.test(shared.message), `a tag of two nodes with one named: the first by key, and more; got ${show(shared)}`);
  assert(out.bigSizes && out.bigSizes.letter > out.bigSizes.view, `Big Letter's letter is larger than its view; got ${show(out.bigSizes)}`);
  const bigCut = settled(out.bigCut, 'bigCut');
  assert(bigCut.problems.some((x) => x.code === 'json-too-large') && bigCut.fields.json === null, `the letter alone over the cap is json-too-large, though the view isn't; got ${show(bigCut.problems)}`);
  const loopLarge = settled(out.loopLarge, 'loopLarge');
  const longKey = (loopLarge.fields.sections || []).find((x) => x.cut);
  assert(longKey && longKey.section === 'k'.repeat(2000) && (loopLarge.fields.sections || []).filter((x) => !x.cut).every((x) => x.cut === false), `a section's key past 2,000 characters is cut, saying so; got ${show(loopLarge.fields.sections).slice(0, 200)}`);
  const note = full('loop').tags.find((t) => t.type === 'note');
  assert(note && note.cut === true && note.values[0].length === 2000 && full('loop').tags.filter((t) => t !== note).every((t) => t.cut === false), `a tag value past 2,000 characters is cut, saying so; got ${show(full('loop').tags).slice(0, 200)}`);
  assert(out.fwAddress && settled(out.fw, 'fw').node.firmware === true, `a node at an address of firmware's own nodes whose d-tag no firmware concept has is firmware, by isFirmwareNode; got ${show(out.fwAddress)} ${show(out.fw).slice(0, 200)}`);
  for (const id of ['odd', 'hub', 'r2', 'superset', 'tag', 'bot']) {
    const d = full(id);
    const flags = [d.node.labelsMore, d.tagsMore, d.conceptsMore, d.partOfMore, d.relationships.byTypeMore, d.fields.sectionsMore];
    assert(flags.every((x) => x === false), `as shipped, nothing of ${id}'s is cut but its relationships and changes; got ${show(flags)}`);
  }
});

// ── AC2, AC5: refs and refusals ──
test('DN11 [AC2, Decision 3]: a key, a name and an address name the same node; a ref that names nothing or more than one is refused', async () => {
  const { a, ctx } = await mainRun();
  const odd = await main('odd');
  assert(show(await main('odd-name')) === show(odd) && show(await main('odd-address')) === show(odd), 'by its name and by its address, oddOne is described as by its key');
  assert((await main('odd-everyone')).node.tapestryKey === ctx.el.oddOne, "from everyone's point of view too");
  refused(a.req('r-bad-ref'), 'r-bad-ref', 400, 'bad-ref', 'node');
  refused(a.req('r-blank'), 'r-blank', 400, 'bad-ref', 'node');
  refused(a.req('r-unknown-name'), 'r-unknown-name', 404, 'unknown-ref', 'node');
  const amb = refused(a.req('r-ambiguous'), 'r-ambiguous', 409, 'ambiguous-ref', 'node');
  const keys = (amb.candidates || []).map((x) => x.tapestryKey);
  assert(keys.includes(ctx.c.bot) && keys.includes(ctx.c.otherBot), `"bot" from everyone's point of view names both bots among its candidates; got ${show(amb.candidates)}`);
});

test('DN12 [AC5, Decision 3]: a key no node has and a change entry\'s are unknown-node, the latter naming graph history; a tag\'s key is described; a pov, a missing or unknown input; a visitor 401, a stranger 403, an admin reads what the owner reads', async () => {
  const { a, ctx } = await mainRun();
  const none = refused(a.req('r-unknown-key'), 'r-unknown-key', 404, 'unknown-node', 'node');
  assert(/No node of this graph has the tapestryKey/.test(none.error), `the refusal says no node has the key; got ${none.error}`);
  const entry = refused(a.req('r-entry'), 'r-entry', 404, 'unknown-node', 'node');
  assert(entry.error.includes(ctx.entries[0]) && /graph history/.test(entry.error), `a change entry's key: unknown-node, naming graph history; got ${entry.error}`);
  assert((await main('tag')).node.tapestryKey === ctx.nodes.oddTag, "a tag's key is described");
  refused(a.req('r-pov'), 'r-pov', 400, 'unknown-pov', 'pov');
  refused(a.req('r-pov-bad'), 'r-pov-bad', 400, 'invalid-input', 'pov');
  refused(a.req('r-missing'), 'r-missing', 400, 'missing-input');
  refused(a.req('r-input'), 'r-input', 400, 'unknown-input');
  const v = a.req('visitor');
  const s = a.req('stranger');
  assert(v.status === 401 && v.body.success === false, `a visitor: 401; got ${v.status} ${show(v.body)}`);
  assert(s.status === 403 && s.body.success === false, `a stranger: 403; got ${s.status} ${show(s.body)}`);
  assert(show(await main('admin')) === show(await main('odd')), 'an admin reads what the owner reads');
});

// ── AC6: a read ──
test('DN13 [AC6, Decision 9]: it changes nothing, records nothing and signs nothing', async () => {
  const { a, before, after, file } = await mainRun();
  await main('odd');
  assert(graphOf(after) === graphOf(before), 'the graph is as it was: every node\'s labels and properties, every link');
  assert(entriesIn(after).length === entriesIn(before).length, `no change entry is recorded; before ${entriesIn(before).length}, after ${entriesIn(after).length}`);
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
  await assertNoStrayStores(file, 'MAIN\'s run');
});

test('DN14 [AC6, Decision 9]: the command answers what the route answers', async () => {
  const { a } = await mainRun();
  needDecl();
  const c = a.cmd('cli');
  assert(c.code === 0, `tapestry graph describe-node exits 0; got ${c.code} ${String(c.stdout).slice(0, 300)} ${String(c.stderr).slice(-300)}`);
  const body = JSON.parse(c.stdout);
  assert(body.success === true && show(body.data) === show(await main('odd')), `its answer is the route's; got ${show(body).slice(0, 500)}`);
});

test('DN15 [AC6, Decision 9]: it is listed for an admin, with its inputs and refusals, and has its /docs entry', async () => {
  const { a } = await mainRun();
  needDecl();
  const listed = a.req('list');
  const e = ((listed.body.data && listed.body.data.operations) || []).find((o) => o.group === 'graph' && o.name === 'describe-node');
  assert(e, `graph describe-node is listed for an admin; problems: ${show(listed.body.data && listed.body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === 'tapestry graph describe-node', `a GET read for the owner and admins; got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(show(Object.keys(e.inputs).sort()) === show(['node', 'pov', 'view']), `its inputs: node, pov and view; got ${show(Object.keys(e.inputs))}`);
  assert(e.inputs.node.required === true && e.inputs.node.schema.maxLength === 1000, `node is a required ref, as resolve.js's refInput gives one; got ${show(e.inputs.node)}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['bad-ref:400', 'unknown-ref:404', 'ambiguous-ref:409', 'unknown-node:404', 'unknown-pov:400', 'missing-input:400', 'unknown-input:400', 'invalid-input:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c}; got ${show(codes)}`);
  }
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    const names = p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null;
    process.stdout.write('RESULT:' + JSON.stringify({ methods: p ? Object.keys(p) : null, names, text: p ? JSON.stringify(p) : null }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('describe-node-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const docs = line ? JSON.parse(line) : null;
  assert(docs && show(docs.methods) === show(['get']), `/docs has GET ${ROUTE}; got ${String(line).slice(0, 300)} ${(child.stderr || '').slice(-300)}`);
  assert(show(docs.names) === show(['node', 'pov', 'view']), `/docs gives its three query parameters; got ${show(docs.names)}`);
  for (const code of REPORTS) assert(docs.text.includes(code), `/docs names the report ${code}`);
});

// ── AC7: shared code and the catalog ──
test('DN16 [AC7, Decisions 4 and 5]: one relationships read and one concepts read, each shared, not copied', async () => {
  const { out } = await capsRun();
  assert(show(out.shared) === show({ conceptsOf: 'function', countStatement: 'function', pageStatement: 'function', patternOf: 'function' }), `_walk.js exports conceptsOf; _relationships.js exports patternOf, countStatement and pageStatement; got ${show(out.shared)}`);
  const src = (f) => fs.readFileSync(path.join(ROOT, 'src/operations/catalog/graph', f), 'utf8');
  const lr = src('list-relationships.js');
  assert(/require\('\.\/_relationships'\)/.test(lr) && /countStatement\(/.test(lr) && /pageStatement\(/.test(lr) && !/function patternOf/.test(lr) && !/const FILTER/.test(lr) && !/count\(CASE WHEN hidden/.test(lr), 'list-relationships counts and pages with _relationships.js\'s statements and writes neither itself');
  const dn = src('describe-node.js');
  assert(/require\('\.\/_relationships'\)/.test(dn) && /pageStatement\(/.test(dn) && !/elementId\(r\) > \$afterRid/.test(dn), 'describe-node pages with _relationships.js\'s statement and writes none itself');
  const search = src('search.js');
  assert(/require\('\.\/_walk'\)/.test(search) && /conceptsOf/.test(search) && !/async function conceptsOf/.test(search) && !/function types\(/.test(search), 'search takes conceptsOf and types from _walk.js');
  assert(/require\('\.\/_walk'\)/.test(dn) && /conceptsOf/.test(dn) && !/<-\[:\$\{T\.TERM\}\]-/.test(dn), 'describe-node takes conceptsOf from _walk.js');
});

test('DN17 [AC7]: the catalog\'s row says what the read takes and answers, and where a node\'s provenance is recorded', () => {
  const catalog = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8');
  const row = catalog.split('\n').find((l) => l.startsWith('| `describe-node` |')) || '';
  for (const w of ['`node`', '`pov?`', '`view?`', '`fields`', '`partOf`', '`provenance`', '`problems`', '`problemCodes`', '`relationshipCounts`', 'graph-operations-first-slice/0066']) {
    assert(row.includes(w), `the catalog's describe-node row gives ${w}; got ${show(row.slice(0, 600))}`);
  }
  assert(/\| Built: `GET \/api\/tapestry\/graph\/describe-node`/.test(row), `its Today column says it is built, and where; got ${show(row.slice(-600))}`);
  assert(!/Nothing records where a node came from or where it was sent/.test(row) && /sentTo/.test(row) && /letter-sent/.test(row) && /relay/.test(row), `the Today column says export records where a node was sent and which relay an import read from isn't recorded; got ${show(row.slice(-900))}`);
  const refs = catalog.split('\n').find((l) => /\*\*How an input takes a ref\.\*\*/.test(l)) || '';
  assert(/describe-node/.test(refs), `the paragraph on refs names this read; got ${show(refs)}`);
  const ledger = path.join(ROOT, 'ledger');
  assert(fs.readdirSync(ledger).some((f) => { const t = fs.readFileSync(path.join(ledger, f), 'utf8'); return /readHistory/.test(t) && /\$node IN c\.keys/.test(t) && /index/.test(t) && /graph-operations-first-slice #66/.test(t); }), 'a ledger row holds finding change entries by node through an index');
});

test('DN19: view=lean returns distinct keys matching full view and CLI, and keeps full fields/relationships schemas strict', async () => {
  const { a, ctx } = await mainRun();
  const leanOf = (id) => {
    const x = a.req(id);
    assert(x && x.status === 200 && x.body && x.body.success === true && x.body.data, `${id} must answer 200; got ${x && x.status} ${show(x && x.body)}`);
    return x.body.data;
  };
  const oddFull = await main('odd');
  const oddLean = leanOf('lean-odd');
  assert(show(sorted(Object.keys(oddLean))) === show(LEAN_ANSWER_KEYS), `lean answer keys are ${show(LEAN_ANSWER_KEYS)}; got ${show(sorted(Object.keys(oddLean)))}`);
  assert(oddLean.tapestryKey === ctx.el.oddOne && oddLean.name === 'Odd One' && oddLean.kind === 'node' && oddLean.counts === true, `key, name, kind, counts preserved; got ${show(oddLean)}`);
  assert(show(oddLean.json) === show(oddFull.fields.json), `lean json equals full fields.json; got ${show(oddLean.json)}`);
  assert(show(oddLean.relationshipCounts) === show(oddFull.relationships.byType), `lean relationshipCounts equal full relationships.byType; got ${show(oddLean.relationshipCounts)}`);
  assert(show(oddLean.memberOf) === show(oddFull.concepts.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name }))), `lean memberOf matches full concepts { tapestryKey, name }; got ${show(oddLean.memberOf)}`);
  assert(show(oddLean.problemCodes) === show([]), `sound node has empty problemCodes; got ${show(oddLean.problemCodes)}`);
  assert(!Object.prototype.hasOwnProperty.call(oddLean, 'fields') && !Object.prototype.hasOwnProperty.call(oddLean, 'relationships'), 'lean does not overload full keys fields or relationships');
  assert(show(leanOf('lean-odd-name')) === show(oddLean), 'lean view resolves refs by name identically');

  const hubFull = await main('hub');
  const hubLean = leanOf('lean-hub');
  assert(show(hubLean.relationshipCounts) === show(hubFull.relationships.byType), 'hub lean relationshipCounts match full byType');
  assert(!Object.prototype.hasOwnProperty.call(hubLean, 'provenance') && !Object.prototype.hasOwnProperty.call(hubLean, 'tags'), 'lean omits provenance and tags');

  const besideFull = await main('beside');
  const besideLean = leanOf('lean-beside');
  assert(show(besideLean.json) === show(besideFull.fields.json), 'beside node returns merged json');

  const offFull = await main('offloaded');
  const offLean = leanOf('lean-offloaded');
  assert(show(offLean.json) === show(offFull.fields.json), 'offloaded node resolves json through store');

  const brokenLean = leanOf('lean-broken');
  assert(brokenLean.json === null && typeof brokenLean.jsonProblem === 'string' && brokenLean.jsonProblem.length > 0 && show(brokenLean.problemCodes) === show(['unreadable-json']),
    `unreadable JSON sets json null, names jsonProblem, and reports unreadable-json; got ${show(brokenLean)}`);

  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const schema = require(DECL).result.schema;
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  for (const d of [oddFull, hubFull, besideFull, offFull, oddLean, hubLean, besideLean, offLean, brokenLean]) {
    assert(valid(d), `both full and lean answers validate against result.schema; errors=${show(valid.errors)}`);
  }
  // Full fields and relationships schemas must remain strict (reject arbitrary objects or wrong shapes).
  assert(!valid({ ...oddFull, fields: { arbitrary: 1 } }), 'result.schema must reject a full answer whose fields is an arbitrary object');
  assert(!valid({ ...oddFull, relationships: [] }), 'result.schema must reject a full answer whose relationships is an array');

  const cliLean = a.cmd('cli-lean');
  assert(cliLean.code === 0 && show(JSON.parse(cliLean.stdout).data) === show(oddLean), `CLI --view lean matches route; got ${cliLean.stdout}`);
});

test('DN20: view defaults to full, rejects invalid view, and surfaces cap flags in view=lean', async () => {
  const { a } = await mainRun();
  assert(show(await main('full-odd')) === show(await main('odd')), 'explicit view=full matches default');
  refused(a.req('r-view-bad'), 'r-view-bad', 400, 'invalid-input', 'view');

  const { out } = await capsRun();
  const cutHub = settled(out.leanCutHub, 'leanCutHub');
  assert(cutHub.relationshipCountsMore === true, `MAX_TYPES cap surfaces relationshipCountsMore: true in lean view; got ${show(cutHub)}`);
  const cutOdd = settled(out.leanCutOdd, 'leanCutOdd');
  assert(cutOdd.memberOfMore === true && cutOdd.memberOf.length === 1, `MAX_CONCEPTS cap surfaces memberOfMore: true in lean view; got ${show(cutOdd)}`);
  const large = settled(out.leanLarge, 'leanLarge');
  assert(large.json === null && typeof large.jsonProblem === 'string' && Array.isArray(large.sections) && large.sections.length === 1 && large.sectionsMore === true && large.problemCodes.includes('json-too-large'),
    `MAX_JSON cap surfaces jsonProblem, sections, sectionsMore, and json-too-large in lean view; got ${show(large)}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(require(DECL).result.schema);
  assert(valid(cutHub) && valid(cutOdd) && valid(large), `capped lean answers validate against result.schema; errors=${show(valid.errors)}`);
});

test('DN21: view=lean honours pov and matches full problemCodes and kind across every warning node', async () => {
  const { a } = await mainRun();
  const leanOf = (id) => {
    const x = a.req(id);
    assert(x && x.status === 200 && x.body && x.body.success === true && x.body.data, `${id} must answer 200; got ${x && x.status} ${show(x && x.body)}`);
    return x.body.data;
  };
  const loOwner = leanOf('lean-lo');
  const loEveryone = leanOf('lean-lo-everyone');
  assert(loOwner.counts === false && loOwner.problemCodes.includes('not-counted'), `lean honours default owner pov (not-counted); got ${show(loOwner)}`);
  assert(loEveryone.counts === true && !loEveryone.problemCodes.includes('not-counted'), `lean honours pov=everyone (counted); got ${show(loEveryone)}`);

  assert(leanOf('lean-bot').kind === 'concept' && leanOf('lean-superset').kind === 'superset' && leanOf('lean-crew').kind === 'set',
    'lean preserves kind for concept, superset, and set');

  const pairs = [
    ['odd', 'lean-odd'], ['broken', 'lean-broken'], ['plain', 'lean-plain'],
    ['lo', 'lean-lo'], ['lo-everyone', 'lean-lo-everyone'], ['person', 'lean-person'],
    ['placeholder', 'lean-placeholder'], ['tag', 'lean-tag'], ['tangled', 'lean-tangled'],
    ['word-only', 'lean-word-only'], ['loop', 'lean-loop'],
  ];
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(require(DECL).result.schema);
  for (const [fullId, leanId] of pairs) {
    const full = await main(fullId);
    const lean = leanOf(leanId);
    assert(valid(lean), `${leanId} validates against result.schema; errors=${show(valid.errors)}`);
    assert(lean.kind === full.node.kind && lean.counts === full.node.counts, `${leanId}: kind and counts match full`);
    assert(show(lean.problemCodes) === show(full.problems.map((p) => p.code)),
      `${leanId}: problemCodes match full problems; expected ${show(full.problems.map((p) => p.code))}, got ${show(lean.problemCodes)}`);
    assert(show(lean.memberOf) === show(full.concepts.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name }))),
      `${leanId}: memberOf matches full concepts`);
  }
});

test('DN22: view=lean says whether the node is the instance\'s own, and the description says lean leaves out fits', async () => {
  const { a } = await mainRun();
  const answer = (id) => {
    const x = a.req(id);
    assert(x && x.status === 200 && x.body && x.body.success === true && x.body.data, `${id} must answer 200; got ${x && x.status} ${show(x && x.body)}`);
    return x.body.data;
  };
  const pairs = [
    ['odd', 'lean-odd'], ['lo', 'lean-lo'], ['person', 'lean-person'], ['placeholder', 'lean-placeholder'],
    ['theirs', 'lean-theirs'], ['big-letter-everyone', 'lean-big-letter-everyone'],
  ];
  const seen = new Set();
  for (const [fullId, leanId] of pairs) {
    const full = answer(fullId);
    const lean = answer(leanId);
    assert(typeof lean.own === 'boolean' && lean.own === full.node.own,
      `${leanId}: own is a boolean equal to the full view's node.own (${show(full.node.own)}); got ${show(lean.own)}`);
    seen.add(lean.own);
  }
  assert(seen.has(true) && seen.has(false), `the pairs hold both an own node and another author's; got ${show([...seen])}`);
  const big = answer('lean-big-letter-everyone');
  assert(big.own === false && big.counts === true, `another author's node read with pov=everyone counts but is not own; got ${show(big)}`);

  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const D = require(DECL);
  const valid = new Ajv({ allErrors: true, strict: false }).compile(D.result.schema);
  assert(valid(big) && valid(answer('lean-odd')), `lean answers with own validate against result.schema; errors=${show(valid.errors)}`);
  assert(!valid({ ...answer('lean-odd'), own: 'yes' }), 'result.schema must reject a lean answer whose own is not a boolean');
  const leanLine = D.description.split('\n\n').find((l) => l.includes('view=lean')) || '';
  assert(/`own`/.test(leanLine) && /`fits`/.test(leanLine) && /graph check-node/.test(leanLine) && /graph list-misfits/.test(leanLine),
    `the description's view=lean paragraph names own, says lean leaves out fits, and names graph check-node and graph list-misfits; got ${show(leanLine)}`);
});

test('DN23: the installed-firmware record answers firmware: true and provenance.origin firmware', async () => {
  const file = await copyOf('describe-node-record-');
  const G = require(path.join(ROOT, 'test/helpers/graphFake.js'));
  const IF = require(path.join(ROOT, 'test/helpers/installedFirmwareGraph.js'));
  const st0 = G.readState(file);
  const ta = st0.nodes.find((n) => n.props && n.props.uuid && n.props.uuid.endsWith(':word')).props.pubkey;
  IF.addDefaultList(G, file, { ta });
  const st = G.readState(file);
  const record = st.nodes.find((n) => n.props && n.props.uuid === `39999:${ta}:installed-firmware` && !n.labels.includes('NostrEventTag'));
  assert(record && record.props.tapestryKey, 'setup: graph holds the installed-firmware record');
  // Shape the record as lifecycle seed-firmware writes it (eventless ListItem) so it is not treated as a placeholder.
  record.labels = record.labels.filter((l) => l !== 'NostrEvent');
  G.writeState(file, st);
  const a = runOn(file, [get('record', { node: record.props.tapestryKey })]);
  const d = answer(a.req('record'), 'record');
  assert(d.node.firmware === true, `the installed-firmware record has node.firmware === true; got ${show(d.node.firmware)}`);
  assert(d.provenance.origin === 'firmware', `the installed-firmware record has provenance.origin === 'firmware'; got ${show(d.provenance.origin)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
