'use strict';
/**
 * graph describe-concept — its own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/65-describe-a-concept.md (AC1–AC7)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0065-describe-a-concept-in-one-read.md (Decisions 1–8)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/65-describe-a-concept.test-plan.md
 *
 * Stack-free: the real catalog over the graph test/helpers/describeConceptGraph.js seeds for test/helpers/graphFake.js
 * (enumerationGraph's linked seed, whose header says what each concept is for, with bot's flag marked, four more of
 * bot's elements, android under bot's superset, agent above it, and OTHER's concept also named bot), with the harness's
 * spy on everything that signs or reads a key; and, for the caps and the shared helpers, the declaration called in a
 * child process over the same graph with its caps shrunk.
 *
 * MAIN: every answer and refusal over the seed, the command, and the graph compared whole after them. CAPS: the child.
 *
 *   DC1  every answer holds the fields the ADR names and validates against the declared result
 *   DC2  concept is _concepts.js's describeConcept; author, own and firmware say whose it is
 *   DC3  a tapestryKey, a name and an address name the same concept; a key is used as given, whatever the point of view
 *   DC4  schema is the JSON schema node and its document, as _schemas.js's schemaOf reads it
 *   DC5  properties: the tree in path order, each with its type, required, description, mark and source
 *   DC6  treeInLine: true for a tree set-schema built; false, reported, for one whose schema dropped a field
 *   DC7  superset, sets (each with its kind, its concept and its links) and what the superset is under
 *   DC8  elements: kept, leftOut and the first ten are list-elements', from either point of view
 *   DC9  fieldsUsed: each field the sampled elements hold against what the schema declares, and the other sections
 *   DC10 a broken concept is answered, each fault in problems: no-schema, not-wrapped, no-superset, no-primary-property,
 *        tangled-tree, tree-behind-schema, missing-core-node and unreadable-elements
 *   DC11 each capped list says so: properties-cut, schema-too-large, sets' and elements' more, a sample that isn't complete
 *   DC12 a ref that names nothing, or more than one concept, is refused with resolve.js's refusals
 *   DC13 a key that names no node, a change entry or a tag is unknown-concept; a set or superset is not-a-concept naming
 *        the concepts to ask for; another node is not-a-concept naming graph describe-node
 *   DC14 a pov, a missing or unknown input; a visitor 401, a stranger 403, an admin reads what the owner reads
 *   DC15 it changes nothing, records nothing and signs nothing
 *   DC16 the command answers what the route answers, with no sign-in
 *   DC17 it is listed for an admin, with its inputs and refusals, and has its /docs entry
 *   DC18 one ref helper and one walk: refOf in resolve.js, export nostr's words kept; the count and page statements in
 *        _walk.js, which list-elements and this read share
 *   DC19 the catalog's row and its paragraph on refs say what the read takes and answers
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const DG = require('../../helpers/describeConceptGraph');

const { ROOT, OWNER, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph describe-concept');

const ROUTE = '/api/tapestry/graph/describe-concept';
const LIST_ELEMENTS = '/api/tapestry/graph/list-elements';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/describe-concept.js');
const OTHER = 'ee'.repeat(32);
const ANSWER_KEYS = ['author', 'concept', 'elements', 'fieldsUsed', 'firmware', 'light', 'own', 'pov', 'problems', 'properties', 'schema', 'sets', 'superset', 'treeInLine', 'under'];
const NODE_KEYS = ['address', 'author', 'name', 'own', 'tapestryKey'];
// Story tapestry-explorer-change #16 adds holdsReference (ADR tapestry-explorer-change/0016 Decision 3).
const PROPERTY_KEYS = ['description', 'enumerates', 'holdsReference', 'marked', 'name', 'path', 'property', 'required', 'retired', 'type'];
const REPORTS = ['definitions-behind', 'missing-core-node', 'no-primary-property', 'no-schema', 'no-superset', 'not-wrapped', 'properties-cut', 'schema-too-large', 'tangled-tree', 'tree-behind-schema', 'unreadable-elements', 'unreadable-schema'];

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error('src/operations/catalog/graph/describe-concept.js does not exist yet (ADR graph-operations-first-slice/0065 Decision 1)');
}

const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const text = u.toString();
  return text ? `${route}?${text}` : route;
};
const get = (id, params, caller = 'owner') => ({ id, method: 'GET', url: q(ROUTE, params), caller });
const elementsOf = (id, params) => ({ id, method: 'GET', url: q(LIST_ELEMENTS, params), caller: 'owner' });

function runOn(file, requests, { cli = [], spy = false } = {}) {
  const r = S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: path.dirname(file) });
  return S.answered(r);
}
function answer(x, id) {
  needDecl();
  assert(x && x.status === 200 && x.body && x.body.data && x.body.data.concept, `${id} must answer 200 with { concept, … } (ADR graph-operations-first-slice/0065 Decision 3); got ${x && x.status} ${show(x && x.body).slice(0, 600)}`);
  return x.body.data;
}
function refused(x, id, status, code, input) {
  needDecl();
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  assert(typeof x.body.error === 'string' && x.body.error.length > 0, `${id}: the refusal says in words what was wrong; got ${show(x.body)}`);
  return x.body;
}
const codesOf = (d) => (d.problems || []).map((p) => p.code);
const problemOf = (d, code) => (d.problems || []).find((p) => p.code === code) || null;
const facts = (n) => Object.fromEntries(NODE_KEYS.map((k) => [k, n[k]]));
const sorted = (list) => [...list].sort();
const entriesIn = (g) => g.nodes.filter((n) => n.labels.includes('GraphChange'));
const graphOf = (g) => {
  const entries = new Set(entriesIn(g).map((n) => n.eid));
  return show({
    nodes: g.nodes.filter((n) => !entries.has(n.eid)).map((n) => ({ eid: n.eid, labels: [...n.labels].sort(), props: n.props })),
    rels: g.rels.filter((r) => !entries.has(r.from) && !entries.has(r.to)).map((r) => ({ type: r.type, from: r.from, to: r.to, props: r.props })),
  });
};

// ── SEED: one graph every run copies ──
let SEED = null;
function seed() {
  if (!SEED) SEED = DG.prepareDescribe('describe-concept');
  return SEED;
}
async function copyOf(prefix) {
  const { file } = await seed();
  const dir = tmp(prefix);
  for (const f of fs.readdirSync(path.dirname(file))) {
    const from = path.join(path.dirname(file), f);
    if (fs.statSync(from).isFile()) fs.copyFileSync(from, path.join(dir, f));
  }
  return path.join(dir, path.basename(file));
}

// ── MAIN: every answer and refusal, the command ──
let MAIN = null;
function mainRun() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const ctx = await seed();
    const file = await copyOf('describe-concept-main-');
    const before = S.readState(file);
    const entry = entriesIn(before)[0];
    const tag = before.nodes.find((n) => n.labels.includes('NostrEventTag'));
    assert(entry && tag, 'the seed holds a change entry (mark-field recorded one) and tag nodes');
    const { c, k, made, el, set, sup } = ctx;
    const a = runOn(file, [
      get('bot', { concept: c.bot }),
      get('bot-name', { concept: 'bot' }),
      get('bot-address', { concept: made.bot.address }),
      get('bot-owner-named', { concept: c.bot, pov: 'owner' }),
      get('bot-owner-pubkey', { concept: c.bot, pov: OWNER }),
      get('bot-everyone', { concept: c.bot, pov: 'everyone' }),
      get('bot-everyone-key', { concept: ctx.c.otherBot, pov: 'everyone' }),
      get('other-bot', { concept: c.otherBot }),
      get('word', { concept: c.word }),
      get('beagle', { concept: k.beagle }),
      get('mouse', { concept: k.mouse }),
      get('bird', { concept: k.bird }),
      get('cat', { concept: k.cat }),
      get('kiosk', { concept: made.kiosk.conceptHeader }),
      get('stall', { concept: made.stall.conceptHeader }),
      get('hut', { concept: c.hut }),
      get('bare', { concept: c.bare }),
      get('twin', { concept: c.twin }),
      get('android', { concept: c.android }),
      get('agent-name', { concept: 'agent' }),
      get('person', { concept: c.person }),
      get('lamp', { concept: made.lamp.conceptHeader }),
      get('tea-house', { concept: c.teaHouse }),
      get('cabin', { concept: made.cabin.conceptHeader }),
      elementsOf('le-bot', { concept: c.bot, limit: 10 }),
      elementsOf('le-bot-everyone', { concept: c.bot, limit: 10, pov: 'everyone' }),
      elementsOf('le-bot-all', { concept: c.bot, limit: 100 }),
      get('admin', { concept: c.bot }, 'admin'),
      get('visitor', { concept: c.bot }, 'visitor'),
      get('stranger', { concept: c.bot }, 'stranger'),
      get('r-bad-ref', { concept: 'do​g' }),
      get('r-blank', { concept: '   ' }),
      get('r-unknown-name', { concept: 'no such concept anywhere' }),
      get('r-ambiguous', { concept: 'bot', pov: 'everyone' }),
      get('r-unknown-key', { concept: crypto.randomUUID() }),
      get('r-entry', { concept: entry.props.tapestryKey }),
      get('r-tag', { concept: tag.props.tapestryKey }),
      get('r-set', { concept: set.crew }),
      get('r-superset', { concept: sup.android }),
      get('r-element', { concept: el.grokOne }),
      get('r-shelf', { concept: ctx.shelf }),
      get('r-pov', { concept: c.bot, pov: '44'.repeat(32) }),
      get('r-pov-bad', { concept: c.bot, pov: 'someone' }),
      get('r-missing', {}),
      get('r-input', { concept: c.bot, limit: 5 }),
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    ], {
      spy: true,
      cli: [{ id: 'cli', argv: ['graph', 'describe-concept', '--concept', c.bot] }],
    });
    return { a, ctx, file, before, after: S.readState(file), entry, tag };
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
    const file = await copyOf('describe-concept-caps-');
    const dir = path.dirname(file);
    const outFile = path.join(dir, 'out.json');
    // A second graph: beagle's and cat's headers made another author's, which the property writes don't change.
    const others = path.join(dir, 'others.json');
    const g = S.readState(file);
    for (const key of [ctx.k.beagle, ctx.k.cat]) g.nodes.find((n) => n.props.tapestryKey === key).props.pubkey = OTHER;
    fs.writeFileSync(others, JSON.stringify(g));
    const script = path.join(dir, 'child.js');
    fs.writeFileSync(script, `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
const out = {};
const settle = async (f) => { try { return { value: await f() }; } catch (e) { return { threw: true, code: e && e.code, message: String(e && e.message), extra: e && e.extra, stack: e && e.code ? undefined : String(e && e.stack) }; } };
(async () => {
  try {
    const G = require(ROOT + '/test/helpers/graphFake.js');
    Object.assign(require(ROOT + '/src/operations/graph.js'), G.fakeGraph(${JSON.stringify(file)}));
    const read = G.readerOver(G.readState(${JSON.stringify(file)}));
    const K = require(ROOT + '/src/operations/catalog/graph/_concepts.js');
    const X = require(ROOT + '/src/operations/catalog/graph/_schemas.js');
    const RS = require(ROOT + '/src/operations/resolve.js');
    const W = require(ROOT + '/src/operations/catalog/graph/_walk.js');
    const D = require(${JSON.stringify(DECL)});
    const bot = ${JSON.stringify(ctx.c.bot)};
    out.full = await settle(() => D.run({ concept: bot }));
    out.describeConcept = await settle(() => K.describeConcept(read, bot));
    const s = await X.schemaOf(read, bot);
    out.schemaOf = { node: s.node, schema: s.schema, problem: s.problem || null };
    Object.assign(D, { MAX_PROPERTIES: 3, MAX_SCHEMA: 100, MAX_SETS: 1, MAX_UNDER: 1, MAX_FIRST: 2, SAMPLE: 3 });
    out.capped = await settle(() => D.run({ concept: bot }));
    // The lists finding 2 capped: fields (room for one field the schema doesn't declare), sections, the concepts named
    // for one node, and the tangled properties named.
    Object.assign(D, { MAX_PROPERTIES: 1000, MAX_SCHEMA: 1000000, MAX_SETS: 50, MAX_UNDER: 50, MAX_FIRST: 10, SAMPLE: 200 });
    const declared = out.full.value ? out.full.value.fieldsUsed.fields.filter((f) => f.declared).length : 0;
    Object.assign(D, { MAX_FIELDS: declared + 1, MAX_SECTIONS: 1, MAX_CONCEPTS: 1, MAX_TANGLED: 0 });
    out.declared = declared;
    out.cut = await settle(() => D.run({ concept: bot }));
    out.cutAndroid = await settle(() => D.run({ concept: ${JSON.stringify(ctx.c.android)} }));
    out.cutHut = await settle(() => D.run({ concept: ${JSON.stringify(ctx.c.hut)} }));
    out.cutCrew = await settle(() => D.run({ concept: ${JSON.stringify(ctx.set.crew)} }));
    Object.assign(D, { MAX_CONCEPTS: 50 });
    out.android = await settle(() => D.run({ concept: ${JSON.stringify(ctx.c.android)} }));
    Object.assign(require(ROOT + '/src/operations/graph.js'), G.fakeGraph(${JSON.stringify(path.join(dir, 'others.json'))}));
    out.otherBeagle = await settle(() => D.run({ concept: ${JSON.stringify(ctx.k.beagle)} }));
    out.otherCat = await settle(() => D.run({ concept: ${JSON.stringify(ctx.k.cat)} }));
    out.refOf = {
      exported: typeof RS.refOf,
      nothing: await settle(() => RS.refOf(read, { input: 'node', ref: '00000000-0000-4000-8000-000000000000', tail: ' Nothing was signed or sent.' })),
      bot: await settle(() => RS.refOf(read, { input: 'node', ref: bot })),
      name: await settle(() => RS.refOf(read, { input: 'concept', ref: 'android', kind: 'concept' })),
    };
    out.walk = { countOf: typeof W.countOf, pageOf: typeof W.pageOf, countElements: typeof W.countElements, walkOf: typeof W.walkOf };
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
function capped(out, which) {
  const r = out[which];
  assert(r && !r.threw, `the declaration's run answers (${which}); got ${show(r).slice(0, 600)}`);
  return r.value;
}

// ── AC1: the answer ──
test('DC1 [AC1, Decision 3]: every answer holds the fields the ADR names and validates against the declared result', async () => {
  const { a } = await mainRun();
  needDecl();
  delete require.cache[require.resolve(DECL)];
  const schema = require(DECL).result.schema;
  assert(show(sorted(schema.required || [])) === show(ANSWER_KEYS), `the declared result requires ${ANSWER_KEYS.join(', ')}; got ${show(schema.required)}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const ids = ['bot', 'bot-name', 'bot-address', 'bot-everyone', 'other-bot', 'word', 'beagle', 'mouse', 'bird', 'cat', 'kiosk', 'stall', 'hut', 'bare', 'twin', 'android', 'admin', 'person', 'lamp', 'tea-house', 'cabin'];
  for (const id of ids) {
    const d = answer(a.req(id), id);
    assert(show(sorted(Object.keys(d))) === show(ANSWER_KEYS), `${id}: the answer has exactly ${ANSWER_KEYS.join(', ')}; got ${show(Object.keys(d))}`);
    assert(valid(d), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
    for (const p of d.problems) assert(REPORTS.includes(p.code) && typeof p.message === 'string' && p.message.length > 0, `${id}: each problem is { code, message } with a code the ADR names; got ${show(p)}`);
  }
  const { out } = await capsRun();
  for (const which of ['capped', 'cut', 'cutAndroid', 'cutHut']) assert(valid(capped(out, which)), `the ${which} answer validates too; got ${show(valid.errors).slice(0, 600)}`);
});

test('DC2 [AC1, Decision 1]: concept is _concepts.js\'s describeConcept; author, own and firmware say whose it is', async () => {
  const { ctx } = await mainRun();
  const { out } = await capsRun();
  const bot = await main('bot');
  assert(show(bot.concept) === show(capped(out, 'describeConcept')), `concept is what describeConcept answers for bot; got ${show(bot.concept).slice(0, 400)}`);
  assert(bot.concept.conceptHeader === ctx.c.bot && bot.concept.names.singular === 'bot' && bot.concept.nodes.superset === ctx.sup.bot, `concept names bot, its header and its superset; got ${show(bot.concept).slice(0, 400)}`);
  assert(bot.author === ctx.TA && bot.own === true && bot.firmware === false, `bot is the assistant's, the instance's own, not firmware's; got ${show({ author: bot.author, own: bot.own, firmware: bot.firmware })}`);
  const other = await main('other-bot');
  assert(other.author === OTHER && other.own === false && other.firmware === false, `OTHER's bot is OTHER's, not the instance's own; got ${show({ author: other.author, own: other.own })}`);
  const word = await main('word');
  assert(word.firmware === true, `word is a firmware concept; got ${show(word.firmware)}`);
});

test('DC3 [AC2, Decision 2]: a tapestryKey, a name and an address name the same concept; a key is used as given, whatever the point of view', async () => {
  const { ctx } = await mainRun();
  const bot = await main('bot');
  const agent = await main('agent-name');
  assert(agent.concept.conceptHeader === ctx.c.agent, `"agent" names agent's element and the concept agent: a name is narrowed to concepts, so it names the concept; got ${show(agent.concept.conceptHeader)}`);
  for (const id of ['bot-name', 'bot-address', 'bot-owner-named', 'bot-owner-pubkey']) {
    assert(show(await main(id)) === show(bot), `${id} answers what the tapestryKey answers`);
  }
  const other = await main('other-bot');
  assert(other.concept.conceptHeader === ctx.c.otherBot, 'OTHER\'s bot, by its key from the owner\'s point of view, is described: a key names its node whatever the point of view');
  const fromEveryone = await main('bot-everyone-key');
  assert(fromEveryone.concept.conceptHeader === ctx.c.otherBot && fromEveryone.pov.name === 'everyone', `from everyone's point of view too, naming the point of view read from; got ${show(fromEveryone.pov)}`);
});

test('DC4 [AC1, Decision 1]: schema is the JSON schema node and its document, as _schemas.js\'s schemaOf reads it', async () => {
  const { ctx } = await mainRun();
  const { out } = await capsRun();
  const bot = await main('bot');
  assert(bot.schema.node === ctx.schema.bot && bot.schema.problem === null, `schema.node is bot's JSON schema node, with no problem; got ${show({ node: bot.schema.node, problem: bot.schema.problem })}`);
  assert(show(bot.schema.document) === show(out.schemaOf.schema), 'schema.document is the schema schemaOf reads, the one the schema check judges by');
  assert(bot.schema.document.properties.bot.properties.flag, 'it holds bot\'s fields under bot');
});

test('DC5 [AC1, Decision 1]: properties: the tree in path order, each with its type, required, description, mark and source', async () => {
  const { ctx } = await mainRun();
  const bot = await main('bot');
  const props = bot.properties;
  assert(Array.isArray(props) && props.length > 10, `bot's properties are listed; got ${show(props).slice(0, 300)}`);
  for (const p of props) assert(show(Object.keys(p).sort()) === show(PROPERTY_KEYS), `each property has ${PROPERTY_KEYS.join(', ')}; got ${show(Object.keys(p))}`);
  const byPath = Object.fromEntries(props.map((p) => [p.path.join('.'), p]));
  for (const [p, key] of Object.entries(ctx.f.bot)) assert(byPath[p] && byPath[p].property === key, `${p} is listed with its property node's key; got ${show(byPath[p])}`);
  const at = (p) => props.findIndex((x) => x.path.join('.') === p);
  assert(at('team') < at('team.lead'), 'a parent comes before what hangs under it');
  assert(byPath.name.required === true && byPath.name.type === 'string' && byPath.name.description === 'The name of the bot', `name is required text with its description; got ${show(byPath.name)}`);
  assert(byPath.project.required === false && byPath.project.description === 'The project the bot works on', `project isn't required; got ${show(byPath.project)}`);
  assert(byPath.projects.type === 'array' && byPath.team.type === 'object' && byPath.nickname.type === 'string', `a list is array, an object object, a nullable string string; got ${show([byPath.projects.type, byPath.team.type, byPath.nickname.type])}`);
  assert(byPath.flag.marked === `${ctx.made.bot.key}_flag` && props.filter((p) => p.marked).length === 1, `flag is marked as bot_flag, and nothing else is; got ${show(props.filter((p) => p.marked).map((p) => [p.name, p.marked]))}`);
  assert(show(byPath.project.enumerates) === show({ superset: ctx.sup.project, concept: ctx.c.project, format: null }), `project's values come from project's superset; got ${show(byPath.project.enumerates)}`);
  assert(show(byPath['team.lead'].enumerates) === show({ superset: ctx.sup.person, concept: ctx.c.person, format: null }), `team.lead's from person's; got ${show(byPath['team.lead'].enumerates)}`);
  assert(byPath.flag.enumerates === null, `flag isn't enumerated: null; got ${show(byPath.flag.enumerates)}`);
  const cat = await main('cat');
  assert(Array.isArray(cat.properties), 'cat\'s properties are listed');
  // An old-shape tree: each property node's JSON holds its description and type, with no piece of a schema.
  const beagle = Object.fromEntries((await main('beagle')).properties.map((p) => [p.name, p]));
  assert(beagle.color && beagle.color.type === 'string' && beagle.color.description === 'The colour of its coat', `beagle's color, from its old-shape node: string, with its description; got ${show(beagle.color)}`);
  assert(beagle.retired && beagle.retired.type === 'boolean' && beagle.retired.description === 'No longer listed', `beagle's retired: boolean, with its description; got ${show(beagle.retired)}`);
});

test('DC6 [AC3, Decision 5]: treeInLine: true for a tree set-schema built; false, reported, for one whose schema dropped a field', async () => {
  const bot = await main('bot');
  assert(bot.treeInLine === true && !codesOf(bot).includes('tree-behind-schema'), `bot's tree is in line with its schema; got ${show(bot.treeInLine)} ${show(bot.problems)}`);
  const beagle = await main('beagle');
  assert(beagle.treeInLine === false, `beagle's tree holds retired, which its schema lacks: not in line; got ${show(beagle.treeInLine)}`);
  const p = problemOf(beagle, 'tree-behind-schema');
  assert(p && /retired/.test(p.message), `tree-behind-schema names retired; got ${show(beagle.problems)}`);
  assert(beagle.properties.some((x) => x.name === 'retired'), 'the properties listed are the tree\'s: retired among them');
  const hut = await main('hut');
  assert(hut.treeInLine === null, `a tangled tree can't be compared: null; got ${show(hut.treeInLine)}`);
  const person = await main('person');
  const root = problemOf(person, 'tree-behind-schema');
  assert(person.treeInLine === false && root && /another definition of the section/.test(root.message) && /next property write/.test(root.message), `person's schema describes its section as its tree's root doesn't: not in line, the root named, a property write the way on; got ${show(person.problems)}`);
});

test('DC7 [AC1, Decision 1]: superset, sets (each with its kind, its concept and its links) and what the superset is under', async () => {
  const { ctx } = await mainRun();
  const bot = await main('bot');
  assert(bot.superset && bot.superset.tapestryKey === ctx.sup.bot && show(Object.keys(bot.superset).sort()) === show(NODE_KEYS), `superset is bot's, as a node's five facts; got ${show(bot.superset)}`);
  assert(bot.sets.count === 2 && bot.sets.more === false && bot.sets.listed.length === 2, `bot's superset has two sets directly under it, both listed; got ${show(bot.sets).slice(0, 400)}`);
  const keys = bot.sets.listed.map((x) => x.tapestryKey);
  assert(show(keys) === show(sorted(keys)), 'they are listed by tapestryKey');
  const crew = bot.sets.listed.find((x) => x.tapestryKey === ctx.set.crew);
  assert(crew && crew.kind === 'set' && crew.concept === null && crew.links === 1, `crew is a set, of no concept of its own, with one element linked; got ${show(crew)}`);
  const android = bot.sets.listed.find((x) => x.tapestryKey === ctx.sup.android);
  assert(android && android.kind === 'superset' && android.concept && android.concept.tapestryKey === ctx.c.android && android.concept.name === 'android' && android.links === 1, `android's superset is a superset, of android, with one element; got ${show(android)}`);
  // Three since story graph-operations-first-slice #104: create-concept puts bot's superset under word's too.
  assert(bot.under.count === 3 && bot.under.more === false && bot.under.listed.length === 3, `bot's superset is directly under three nodes; got ${show(bot.under).slice(0, 400)}`);
  assert(bot.under.listed.some((x) => x.kind === 'superset' && x.concepts.some((c) => c.name === 'word')), `one is word's superset; got ${show(bot.under).slice(0, 400)}`);
  const agent = bot.under.listed.find((x) => x.tapestryKey === ctx.sup.agent);
  assert(agent && agent.kind === 'superset' && show(agent.concepts) === show([{ tapestryKey: ctx.c.agent, name: 'agent' }]) && agent.conceptsMore === false, `one is agent's superset, agent's class thread reaching it; got ${show(agent)}`);
  const shelf = bot.under.listed.find((x) => x.tapestryKey === ctx.shelf);
  assert(shelf && shelf.kind === 'set' && show(shelf.concepts) === show([]), `the other is shelf, a set no concept reaches; got ${show(shelf)}`);
  const bare = await main('bare');
  assert(bare.superset === null && bare.sets.count === 0 && bare.under.count === 0, `a concept with no superset has none of these; got ${show({ superset: bare.superset, sets: bare.sets, under: bare.under })}`);
});

test('DC8 [AC1, Decision 4]: elements: kept, leftOut and the first ten are list-elements\', from either point of view', async () => {
  const { a, ctx } = await mainRun();
  for (const [id, le] of [['bot', 'le-bot'], ['bot-everyone', 'le-bot-everyone']]) {
    const d = await main(id);
    const l = a.req(le).body.data;
    assert(l && d.elements.kept === l.kept && d.elements.leftOut === l.leftOut, `${id}: kept and leftOut are list-elements'; got ${show({ kept: d.elements.kept, leftOut: d.elements.leftOut })} against ${show({ kept: l && l.kept, leftOut: l && l.leftOut })}`);
    assert(show(d.elements.first.map(facts)) === show(l.elements.map(facts)) && d.elements.first.every((e) => show(Object.keys(e).sort()) === show(NODE_KEYS)), `${id}: first is list-elements' first page of ten, each a node's five facts; got ${show(d.elements.first.map((e) => e.name))} against ${show(l.elements.map((e) => e.name))}`);
    assert(d.elements.more === (d.elements.kept > d.elements.first.length), `${id}: more says whether it keeps more than are listed`);
  }
  const owner = await main('bot');
  assert(owner.elements.leftOut >= 1 && !owner.elements.first.some((e) => e.tapestryKey === ctx.el.loBot), 'from the owner\'s point of view lo\'s bot is left out');
  // The first ten are the first by tapestryKey, a random UUID, so these two are looked for among every element kept.
  const all = a.req('le-bot-all').body.data.elements.map((e) => e.tapestryKey);
  assert(all.length === owner.elements.kept && all.includes(ctx.el.r2) && all.includes(ctx.el.crewMate), `android's element and crew's are among the ${owner.elements.kept} bot keeps, through its class thread; got ${show(all.length)}`);
  const everyone = await main('bot-everyone');
  assert(everyone.elements.kept === owner.elements.kept + owner.elements.leftOut && everyone.elements.leftOut === 0, 'from everyone\'s, every element counts');
});

test('DC9 [AC1, Decision 6]: fieldsUsed: each field the sampled elements hold against what the schema declares, and the other sections', async () => {
  const { ctx } = await mainRun();
  const bot = await main('bot');
  const f = bot.fieldsUsed;
  assert(f.sampled === bot.elements.kept && f.complete === true, `with fewer than 200 elements every one is sampled: complete; got ${show({ sampled: f.sampled, complete: f.complete, kept: bot.elements.kept })}`);
  assert(f.unreadable === 1 && f.noJson === 1 && f.noSection === 2, `Broken Json is the one unreadable, No Json Bot the one with no JSON, Text Bot and R2 hold no bot object; got ${show({ unreadable: f.unreadable, noJson: f.noJson, noSection: f.noSection })}`);
  assert(f.unreadable + f.noJson + f.noSection + f.withSection === f.sampled, `the four counts add up to sampled; got ${show(f).slice(0, 300)}`);
  assert(f.fieldsMore === false && f.sectionsMore === false, 'with the caps as they ship, nothing is cut');
  const field = Object.fromEntries(f.fields.map((x) => [x.field, x]));
  assert(show(f.fields.map((x) => x.field)) === show(sorted(f.fields.map((x) => x.field))), 'fields come by name');
  assert(field.undeclared && field.undeclared.count === 1 && field.undeclared.declared === false, `undeclared, a field Odd One holds and the schema lacks, is counted and not declared; got ${show(field.undeclared)}`);
  assert(field.flag && field.flag.count === 0 && field.flag.declared === true && field.flag.marked === `${ctx.made.bot.key}_flag`, `flag is declared, marked and held by none: count 0; got ${show(field.flag)}`);
  assert(field.name && field.name.count === f.withSection && field.name.declared === true, `every element with a bot section holds name; got ${show(field.name)} withSection ${f.withSection}`);
  assert(field.project && field.project.count >= 2, `project is held by several; got ${show(field.project)}`);
  assert(field.besideField && field.besideField.count === 1 && field.besideField.declared === false, `hi's letter's section kept beside it is laid over: besideField counted; got ${show(field.besideField)}`);
  const section = Object.fromEntries(f.sections.map((x) => [x.section, x.count]));
  assert(section.word === f.sampled - f.unreadable - f.noJson && section.android === 1 && !('bot' in section), `the other sections: word in each with JSON, android in R2's, bot's own not among them, even as text; got ${show(f.sections)}`);
  const word = await main('word');
  const declared = word.fieldsUsed.fields.filter((x) => x.declared).map((x) => x.field);
  assert(word.schema.node === null && declared.length > 0 && show(declared) === show(sorted(word.properties.filter((p) => p.path.length === 1).map((p) => p.name))), `word has a tree and no schema: its fields are declared by the tree's top level; got ${show(declared)} against ${show(word.properties.map((p) => p.path))}`);
});

// ── AC3: a broken concept is answered ──
test('DC10 [AC3, Decision 5]: a broken concept is answered, each fault in problems', async () => {
  const stall = await main('stall');
  assert(codesOf(stall).includes('no-schema') && stall.schema.node === null && stall.schema.document === null && typeof stall.schema.problem === 'string', `stall has no JSON schema node: no-schema, schema.problem in words; got ${show(stall.schema)} ${show(stall.problems)}`);
  const bird = await main('bird');
  assert(codesOf(bird).includes('no-schema') && bird.schema.document === null && /2|two|more than one/i.test(bird.schema.problem), `bird has two JSON schema nodes: no-schema, saying so; got ${show(bird.schema)}`);
  const mouse = await main('mouse');
  assert(codesOf(mouse).includes('not-wrapped') && mouse.treeInLine === null, `mouse's schema isn't wrapped: not-wrapped, and its tree can't be compared; got ${show(mouse.problems)} ${show(mouse.treeInLine)}`);
  const bare = await main('bare');
  assert(codesOf(bare).includes('no-superset') && codesOf(bare).includes('missing-core-node') && /superset/.test(problemOf(bare, 'missing-core-node').message), `bare has no superset and lacks core nodes, named; got ${show(bare.problems)}`);
  const twin = await main('twin');
  const two = problemOf(twin, 'no-superset');
  assert(two && /2 supersets/.test(two.message), `twin has two supersets: no-superset says so; got ${show(twin.problems)}`);
  const kiosk = await main('kiosk');
  assert(codesOf(kiosk).includes('no-primary-property') && kiosk.properties === null && kiosk.treeInLine === null, `kiosk has no primary property: properties null; got ${show(kiosk.problems)}`);
  assert(kiosk.fieldsUsed.fields.every((x) => x.declared === true || x.count > 0) && kiosk.fieldsUsed.fields.some((x) => x.declared), 'fieldsUsed still knows what the schema declares');
  const hut = await main('hut');
  const tangled = problemOf(hut, 'tangled-tree');
  assert(tangled && /door/.test(tangled.message) && !hut.properties.some((x) => x.name === 'door'), `hut's door hangs under two parents: tangled-tree names it, and it isn't listed; got ${show(hut.problems)}`);
  const bot = await main('bot');
  assert(show(codesOf(bot)) === show(['unreadable-elements']) && /1 of the/.test(bot.problems[0].message), `bot's one fault is Broken Json's JSON; got ${show(bot.problems)}`);
  const tea = await main('tea-house');
  assert(codesOf(tea).includes('no-schema') && typeof tea.schema.node === 'string' && tea.schema.document === null && /can't be read/.test(tea.schema.problem), `tea house's one schema node holds JSON that doesn't parse: its node, no document, no-schema; got ${show(tea.schema)}`);
  assert(/^tea house \(/.test(problemOf(tea, 'no-schema').message), `no-schema names the concept as the other reports do; got ${show(problemOf(tea, 'no-schema'))}`);
  const cabin = await main('cabin');
  assert(cabin.properties === null && /2 primary properties/.test((problemOf(cabin, 'no-primary-property') || {}).message), `cabin has two primary properties: properties null, both counted; got ${show(cabin.problems)}`);
});

test('DC20 [AC3, Decision 5]: a schema the property writes can\'t read is answered, unreadable-schema, with set-schema the way on and its tree not compared', async () => {
  const cat = await main('cat');
  const p = problemOf(cat, 'unreadable-schema');
  assert(p && /favoriteToy/.test(p.message) && /graph set-schema/.test(p.message) && !/add-property/.test(p.message), `cat's favoriteToy has no type: unreadable-schema names it and set-schema, not add-property; got ${show(cat.problems)}`);
  assert(cat.treeInLine === null && !codesOf(cat).includes('tree-behind-schema'), `its tree isn't compared with a schema the writes can't read: treeInLine null, no tree-behind-schema; got ${show(cat.treeInLine)} ${show(codesOf(cat))}`);
  assert(cat.schema.document && cat.fieldsUsed.fields.some((x) => x.field === 'favoriteToy' && x.declared), 'the schema is still given, and its fields still declared');
  const lamp = await main('lamp');
  const q = problemOf(lamp, 'unreadable-schema');
  assert(q && /weird/.test(q.message) && lamp.treeInLine === null, `lamp's field defined as null: answered, unreadable-schema naming it; got ${show(lamp.problems)}`);
  assert(lamp.fieldsUsed.fields.some((x) => x.field === 'weird' && x.declared), `weird is still a declared field; got ${show(lamp.fieldsUsed.fields)}`);
  // Another author's concept: the property writes don't change it, so neither report sends the agent to them.
  const { out } = await capsRun();
  const beagle = capped(out, 'otherBeagle');
  const behind = problemOf(beagle, 'tree-behind-schema');
  assert(beagle.own === false && behind && !/next property write/.test(behind.message) && /stays as it is/.test(behind.message), `another author's beagle: tree-behind-schema says the writes don't change it; got ${show(beagle.problems)}`);
  const otherCat = capped(out, 'otherCat');
  const unread = problemOf(otherCat, 'unreadable-schema');
  assert(otherCat.own === false && unread && !/set-schema replaces/.test(unread.message) && /stays as it is/.test(unread.message), `another author's cat: unreadable-schema says the writes don't change it; got ${show(otherCat.problems)}`);
});

test('DC11 [AC4, Decision 3]: each capped list says so: properties-cut, schema-too-large, sets\' and elements\' more, a sample that isn\'t complete', async () => {
  const { out, ctx } = await capsRun();
  const full = capped(out, 'full');
  const d = capped(out, 'capped');
  assert(d.properties.length === 3 && show(d.properties) === show(full.properties.slice(0, 3)), `with MAX_PROPERTIES 3, the first three in path order; got ${d.properties.length}`);
  assert(codesOf(d).includes('properties-cut') && /3/.test(problemOf(d, 'properties-cut').message), `properties-cut says how many were cut to; got ${show(d.problems)}`);
  assert(d.schema.document === null && d.schema.node === ctx.schema.bot && codesOf(d).includes('schema-too-large') && /characters/.test(problemOf(d, 'schema-too-large').message), `a schema over MAX_SCHEMA: its node, no document, schema-too-large giving its size; got ${show(d.schema)} ${show(d.problems)}`);
  assert(d.sets.count === 2 && d.sets.listed.length === 1 && d.sets.more === true && show(d.sets.listed[0]) === show(full.sets.listed[0]), `with MAX_SETS 1, one listed, both counted, more; got ${show(d.sets).slice(0, 300)}`);
  assert(d.elements.first.length === 2 && d.elements.more === true && d.elements.kept === full.elements.kept && show(d.elements.first) === show(full.elements.first.slice(0, 2)), `with MAX_FIRST 2, the first two, every one counted; got ${show(d.elements).slice(0, 300)}`);
  assert(d.fieldsUsed.sampled === 3 && d.fieldsUsed.complete === false, `with SAMPLE 3, three sampled, not complete; got ${show({ sampled: d.fieldsUsed.sampled, complete: d.fieldsUsed.complete })}`);
  assert(d.under.count === 3 && d.under.listed.length === 1 && d.under.more === true && show(d.under.listed[0]) === show(full.under.listed[0]), `with MAX_UNDER 1, one listed, all three counted, more; got ${show(d.under).slice(0, 300)}`);
  assert(show(full) !== show(d) && !codesOf(full).includes('properties-cut') && !codesOf(full).includes('schema-too-large'), 'with the caps as they ship, nothing of bot\'s is cut');
});

test('DC21 [AC4, Decision 3]: fields, sections, the concepts named for a node and the tangled properties named are capped, each saying so', async () => {
  const { out, ctx } = await capsRun();
  const full = capped(out, 'full').fieldsUsed;
  const cut = capped(out, 'cut').fieldsUsed;
  const declared = full.fields.filter((x) => x.declared).map((x) => x.field);
  assert(out.declared === declared.length && declared.length > 0, 'the child counted the declared fields');
  assert(show(cut.fields.filter((x) => x.declared).map((x) => x.field)) === show(declared), 'every declared field is kept');
  const undeclared = cut.fields.filter((x) => !x.declared).map((x) => x.field);
  assert(show(undeclared) === show(['besideField']) && cut.fieldsMore === true, `room for one undeclared field: the most held, then by name, besideField before undeclared; fieldsMore; got ${show(undeclared)} ${show(cut.fieldsMore)}`);
  assert(show(cut.sections) === show([{ section: 'word', count: full.sections.find((x) => x.section === 'word').count }]) && cut.sectionsMore === true, `with MAX_SECTIONS 1, word, the most carried; sectionsMore; got ${show(cut.sections)} ${show(cut.sectionsMore)}`);
  const android = capped(out, 'android').under.listed[0];
  const cutAndroid = capped(out, 'cutAndroid').under.listed[0];
  assert(android.tapestryKey === ctx.sup.bot && android.concepts.length === 3 && android.concepts.some((c) => c.name === 'word') && android.conceptsMore === false, `android's superset is under bot's, which bot's, agent's and word's class threads reach; got ${show(android)}`);
  assert(show(cutAndroid.concepts) === show(android.concepts.slice(0, 1)) && cutAndroid.conceptsMore === true, `with MAX_CONCEPTS 1, the first by key, conceptsMore; got ${show(cutAndroid)}`);
  const crew = out.cutCrew;
  assert(crew.threw && crew.code === 'not-a-concept' && crew.extra.concepts.length === 1 && /and 2 more \(graph walk/.test(crew.message), `the refusal for crew names one concept and counts the other two, naming the read that finds them; got ${show(crew)}`);
  const hut = capped(out, 'cutHut');
  const tangled = hut.problems.filter((x) => x.code === 'tangled-tree');
  assert(tangled.length === 1 && /1 more tangled propert/.test(tangled[0].message) && !/door/.test(tangled[0].message), `with MAX_TANGLED 0, door isn't named and one report counts it; got ${show(hut.problems)}`);
});

// ── AC2, AC5: refusals ──
test('DC12 [AC2, Decision 2]: a ref that names nothing, or more than one concept, is refused with resolve.js\'s refusals', async () => {
  const { a, ctx } = await mainRun();
  refused(a.req('r-bad-ref'), 'r-bad-ref', 400, 'bad-ref', 'concept');
  refused(a.req('r-blank'), 'r-blank', 400, 'bad-ref', 'concept');
  refused(a.req('r-unknown-name'), 'r-unknown-name', 404, 'unknown-ref', 'concept');
  const amb = refused(a.req('r-ambiguous'), 'r-ambiguous', 409, 'ambiguous-ref', 'concept');
  assert(show(sorted((amb.candidates || []).map((x) => x.tapestryKey))) === show(sorted([ctx.c.bot, ctx.c.otherBot])), `"bot" from everyone's point of view names both bots, each a candidate; got ${show(amb.candidates)}`);
  assert(amb.candidates.every((x) => x.kind === 'concept'), 'each candidate is a concept');
});

test('DC13 [AC5, Decision 5]: a key that names no node, a change entry or a tag is unknown-concept; a set or superset is not-a-concept naming the concepts to ask for; another node, graph describe-node', async () => {
  const { a, ctx } = await mainRun();
  for (const id of ['r-unknown-key', 'r-entry', 'r-tag']) {
    const b = refused(a.req(id), id, 404, 'unknown-concept', 'concept');
    assert(/no node/i.test(b.error), `${id}: the refusal says no node of the graph has the key; got ${b.error}`);
  }
  const set = refused(a.req('r-set'), 'r-set', 409, 'not-a-concept', 'concept');
  assert(/is a set/.test(set.error) && set.concepts.length === 3 && set.concepts.includes(ctx.c.bot) && set.concepts.includes(ctx.c.agent) && show(set.concepts) === show(sorted(set.concepts)), `crew is a set: the refusal names bot, agent and word, whose class threads reach it; got ${set.error} ${show(set.concepts)}`);
  const sup = refused(a.req('r-superset'), 'r-superset', 409, 'not-a-concept', 'concept');
  assert(/is a superset/.test(sup.error) && sup.concepts.includes(ctx.c.android) && sup.error.includes(ctx.c.android), `android's superset: the refusal names android; got ${sup.error}`);
  const element = refused(a.req('r-element'), 'r-element', 409, 'not-a-concept', 'concept');
  assert(/graph describe-node/.test(element.error) && !/graph list-relationships/.test(element.error) && show(element.concepts) === show([]), `an element: the refusal names graph describe-node, the read for any other node; got ${element.error}`);
  const shelf = refused(a.req('r-shelf'), 'r-shelf', 409, 'not-a-concept', 'concept');
  assert(/is a set/.test(shelf.error) && /No concept's class thread reaches it/.test(shelf.error) && show(shelf.concepts) === show([]), `a set no concept reaches: refused, saying so, naming none; got ${shelf.error} ${show(shelf.concepts)}`);
});

test('DC14 [AC5, Decision 7]: a pov, a missing or unknown input; a visitor 401, a stranger 403, an admin reads what the owner reads', async () => {
  const { a } = await mainRun();
  refused(a.req('r-pov'), 'r-pov', 400, 'unknown-pov', 'pov');
  refused(a.req('r-pov-bad'), 'r-pov-bad', 400, 'invalid-input', 'pov');
  refused(a.req('r-missing'), 'r-missing', 400, 'missing-input');
  refused(a.req('r-input'), 'r-input', 400, 'unknown-input');
  const v = a.req('visitor');
  const s = a.req('stranger');
  assert(v.status === 401 && v.body.success === false, `a visitor: 401; got ${v.status} ${show(v.body)}`);
  assert(s.status === 403 && s.body.success === false, `a stranger: 403; got ${s.status} ${show(s.body)}`);
  assert(show(await main('admin')) === show(await main('bot')), 'an admin reads what the owner reads');
});

// ── AC6: a read ──
test('DC15 [AC6, Decision 7]: it changes nothing, records nothing and signs nothing', async () => {
  const { a, before, after } = await mainRun();
  await main('bot');
  assert(graphOf(after) === graphOf(before), 'the graph is as it was: every node\'s labels and properties, every link');
  assert(entriesIn(after).length === entriesIn(before).length, `no change entry is recorded; before ${entriesIn(before).length}, after ${entriesIn(after).length}`);
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
});

test('DC16 [AC6, Decision 7]: the command answers what the route answers, with no sign-in', async () => {
  const { a } = await mainRun();
  needDecl();
  const c = a.cmd('cli');
  assert(c.code === 0, `tapestry graph describe-concept exits 0; got ${c.code} ${String(c.stdout).slice(0, 300)} ${String(c.stderr).slice(-300)}`);
  const body = JSON.parse(c.stdout);
  assert(body.success === true && show(body.data) === show(await main('bot')), `its answer is the route's; got ${show(body).slice(0, 500)}`);
});

test('DC17 [AC6, Decision 7]: it is listed for an admin, with its inputs and refusals, and has its /docs entry', async () => {
  const { a } = await mainRun();
  needDecl();
  const listed = a.req('list');
  const e = ((listed.body.data && listed.body.data.operations) || []).find((o) => o.group === 'graph' && o.name === 'describe-concept');
  assert(e, `graph describe-concept is listed for an admin; problems: ${show(listed.body.data && listed.body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === 'tapestry graph describe-concept', `a GET read for the owner and admins; got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(show(Object.keys(e.inputs).sort()) === show(['concept', 'pov']), `its inputs: concept and pov; got ${show(Object.keys(e.inputs))}`);
  assert(e.inputs.concept.required === true && e.inputs.concept.schema.maxLength === 1000, `concept is a required ref, as resolve.js's refInput gives one; got ${show(e.inputs.concept)}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['bad-ref:400', 'unknown-ref:404', 'ambiguous-ref:409', 'unknown-concept:404', 'not-a-concept:409', 'unknown-pov:400', 'missing-input:400', 'unknown-input:400', 'invalid-input:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c}; got ${show(codes)}`);
  }
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    const names = p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null;
    process.stdout.write('RESULT:' + JSON.stringify({ methods: p ? Object.keys(p) : null, names, text: p ? JSON.stringify(p) : null }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('describe-concept-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const docs = line ? JSON.parse(line) : null;
  assert(docs && show(docs.methods) === show(['get']), `/docs has GET ${ROUTE}; got ${String(line).slice(0, 300)} ${(child.stderr || '').slice(-300)}`);
  assert(show(docs.names) === show(['concept', 'pov']), `/docs gives its two query parameters; got ${show(docs.names)}`);
  for (const code of REPORTS) assert(docs.text.includes(code), `/docs names the report ${code}`);
});

// ── AC7: shared code and the catalog ──
test('DC18 [AC7, Decisions 2 and 4]: one ref helper and one walk: refOf in resolve.js, export nostr\'s words kept; the count and page statements in _walk.js, which list-elements and this read share', async () => {
  const { out, ctx } = await capsRun();
  assert(out.refOf.exported === 'function', 'resolve.js exports refOf');
  const nothing = out.refOf.nothing;
  assert(nothing.threw && nothing.code === 'unknown-ref' && nothing.extra && nothing.extra.input === 'node', `refOf refuses a key that names no node unknown-ref, naming the input; got ${show(nothing)}`);
  assert(nothing.message === 'The node "00000000-0000-4000-8000-000000000000" names no node of this graph: no node has that tapestryKey. Pass a node\'s tapestryKey, or a name, slug or address that names one node; graph resolve lists what a ref names. Nothing was signed or sent.', `in export nostr's words, with the caller's tail; got ${show(nothing.message)}`);
  assert(out.refOf.bot.value === ctx.c.bot && out.refOf.name.value === ctx.c.android, `refOf gives the key a key or a name names; got ${show([out.refOf.bot, out.refOf.name])}`);
  const nostr = fs.readFileSync(path.join(ROOT, 'src/operations/catalog/export/nostr.js'), 'utf8');
  assert(/require\('\.\.\/\.\.\/resolve'\)\.refOf\(/.test(nostr) && !/resolveOne/.test(nostr), 'export nostr takes refOf from resolve.js and no longer resolves a ref itself');
  assert(show(out.walk) === show({ countOf: 'function', pageOf: 'function', countElements: 'function', walkOf: 'function' }), `_walk.js exports walkOf, countOf, pageOf and countElements; got ${show(out.walk)}`);
  for (const f of ['list-elements.js', 'list-misfits.js', '_misfits.js', 'describe-concept.js']) {
    const src = fs.readFileSync(path.join(ROOT, 'src/operations/catalog/graph', f), 'utf8');
    assert(!/count\(CASE WHEN counts/.test(src) && !/WITH DISTINCT e\s+WHERE e\.tapestryKey IS NOT NULL/.test(src), `${f} doesn't write the count or page statement itself`);
  }
  const le = fs.readFileSync(path.join(ROOT, 'src/operations/catalog/graph/list-elements.js'), 'utf8');
  const dc = fs.readFileSync(DECL, 'utf8');
  for (const [f, src] of [['list-elements.js', le], ['describe-concept.js', dc]]) {
    assert(/require\('\.\/_walk'\)/.test(src) && /countElements/.test(src) && /pageOf/.test(src), `${f} counts and pages with _walk.js's countElements and pageOf`);
  }
});

test('DC19 [AC7]: the catalog\'s row and its paragraph on refs say what the read takes and answers', () => {
  const catalog = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8');
  const row = catalog.split('\n').find((l) => l.startsWith('| `describe-concept` |')) || '';
  for (const w of ['`concept`', '`pov?`', '`fieldsUsed`', '`problems`', '`treeInLine`', 'graph-operations-first-slice/0065']) {
    assert(row.includes(w), `the catalog's describe-concept row gives ${w}; got ${show(row.slice(0, 600))}`);
  }
  assert(/\| Built: `GET \/api\/tapestry\/graph\/describe-concept`/.test(row), `its Today column says it is built, and where; got ${show(row.slice(-400))}`);
  const refs = catalog.split('\n').find((l) => /\*\*How an input takes a ref\.\*\*/.test(l)) || '';
  assert(/describe-concept/.test(refs) && /refOf/.test(refs) && !/The first operation that takes a ref builds this/.test(refs), `the paragraph on refs names the reads that take one and refOf; got ${show(refs)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
