'use strict';
/**
 * graph mark-field checks its own inputs — story graph-operations-first-slice #105's suite, run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/105-mark-field-checks-its-own-inputs.md (AC1–AC7)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0105-mark-field-checks-its-own-inputs.md (Decisions
 *          1–7, Option B)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/105-mark-field-checks-its-own-inputs.test-plan.md
 *
 * Stack-free: the real catalog through the harness, over test/helpers/graphFake.js.
 *
 * FIELDS is test/helpers/fieldGraph.js's seedFields(), with the seed options the rule's own suite
 * (test/operations/rules/field-mark-allowed.test.js) gives each of its cases; CASES copies that suite's case table, so
 * the rule's suite stays untouched, and adds six the rule's suite doesn't ask: constructor as a field, and five fields
 * whose schema (SCHEMAS, through the seed's dogFields) isn't plain in one of notPlain's other ways. Each seed is made once, and both the rule's file (in a child, over the seed as the
 * rule's suite reads it) and the route (in one harness run per seed) are asked about it.
 *
 * LAMP is test/helpers/propertyGraph.js's seed, as concept-writes-take-header-lock.test.js prepares it: lamp with a
 * string field color, and copies of it after another write ran alone. added-alone is the base where add-property
 * adds shade, a string.
 *
 *   MC1  no operation lists field-mark-allowed as a guard; mark-field lists none, and neither it nor _fields.js
 *        requires the rule
 *   MC2  each refusing case of the rule's suite, a field named constructor, and a field for each of notPlain's other
 *        five wordings: the status the rule gives the code, the code, no `rule`, and nothing changed
 *   MC3  the words: each refusal's error is the rule's message for the same input, and each listed refusal has the
 *        rule's status and `when` (a guard on the copy, deleted with the rule's file)
 *   MC4  a field that breaks two checks is refused with the earlier one (a guard on the order)
 *   MC5  the listing gives the built-in codes, then the eight, then too-many-elements; the declaration's own refusals
 *        hold the nine; _fields.js exports MARK_REFUSALS and checkMark
 *   MC6  a refused mark's first two statements are the lock on lamp's header, with nothing read before them, and it
 *        rolls back
 *   MC7  a mark of a field add-property adds while the mark waits for lamp's header is made
 *   MC8  a first mark reads the concept once and its elements once before it writes the mark
 *   MC9  above 10,000 elements, an element that already carries the name is refused property-in-use, as today
 *   MC10 the field-marked change names no rule
 *   MC11 /docs, the catalog's row, the description and the two header comments name no rule and no guard
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const FG = require('../../helpers/fieldGraph');
const P = require('../../helpers/propertyGraph');
const G = require('../../helpers/graphFake');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph mark-field checks its own inputs');

const ROUTE = '/api/tapestry/graph/mark-field';
const MF = path.join(ROOT, 'src/operations/catalog/graph/mark-field.js');
const FIELDS = path.join(ROOT, 'src/operations/catalog/graph/_fields.js');
const RULE = 'field-mark-allowed';
const NOBODY = '00000000-0000-4000-8000-0000000000dd';
const EIGHT = ['not-installed', 'unknown-concept', 'unknown-field', 'no-property-node', 'not-plain', 'unusable-name', 'property-taken', 'property-in-use'];
const NINE = [...EIGHT, 'too-many-elements'];
const TASK_ID = [/\b[A-Z]\d+\.\d+/, /\bP-\d+/];
/** mark-field's description as a sha256 of the string (AC7: it doesn't change). It was bc199b0d… at staging 35e6e8b03; ADR
 *  graph-operations-first-slice/0125 Decision 4 changed it once, to say only the owner can call POST
 *  /api/normalize/generate-property-tree and to name graph set-schema first. */
const DESCRIPTION_SHA256 = 'c3ce51d6e1b491e0a3808a853ec667df34a70c539606c3af0f9b57f3dbf107f3';

const post = (id, body) => ({ id, method: 'POST', url: ROUTE, caller: 'owner', body });
const mark = P.post('mark');
const add = P.post('add');

/** Dog's fields, five of them given a schema that isn't plain in a way the rule suite's seeds never ask (finding 4). */
const SCHEMAS = {
  ...FG.DOG_FIELDS,
  age: {},
  weight: { type: ['string', 'integer'] },
  vaccinated: { type: 'date' },
  scores: { type: 'array', items: { type: ['string', 'number'] } },
  checks: { type: 'array' },
};
/** What notPlain says each of those five holds. */
const HOLDS = {
  noType: 'no type its schema names',
  twoTypes: 'more than one type (string, integer)',
  otherType: 'a date',
  mixedItems: 'a list of string or number',
  untypedItems: 'a list whose items have no type',
};

// ── CASES, copied from the rule's suite and added to: each names its seed, its item, and the code it is refused with ──
const item = (concept, field) => ({ concept, field });
const CASES = {
  noConcept: { item: item('@dog', 'breed'), seed: { noConcept: true }, code: 'not-installed' },
  noFirstSet: { item: item('@dog', 'breed'), seed: { noFirstSet: true }, code: 'not-installed' },
  unknownKey: { item: item(NOBODY, 'breed'), code: 'unknown-concept' },
  notAHeader: { item: item('@rover', 'breed'), code: 'unknown-concept' },
  wordSection: { item: item('@dog', 'wordTypes'), code: 'unknown-field' },
  leftSchema: { item: item('@dog', 'retired'), code: 'unknown-field' },
  noNode: { item: item('@dog', 'microchip'), code: 'no-property-node' },
  createPropertyOnly: { item: item('@dog', 'nickname'), code: 'no-property-node' },
  noPrimaryProperty: { item: item('@rock', 'hardness'), code: 'no-property-node' },
  object: { item: item('@dog', 'owner'), code: 'not-plain' },
  listOfObjects: { item: item('@dog', 'toys'), code: 'not-plain' },
  listOfLists: { item: item('@dog', 'grid'), code: 'not-plain' },
  unusable: { item: item('@weird', 'color'), code: 'unusable-name' },
  taken: { item: item('@dog', 'name'), seed: { marks: [['otherDog', 'name']] }, code: 'property-taken' },
  inUse: { item: item('@dog', 'slug'), seed: { copies: { spot: { dog_slug: 'written-by-hand' } } }, code: 'property-in-use' },
  // Not the rule suite's: a field named like a member of Object.prototype is no field of dog.
  protoName: { item: item('@dog', 'constructor'), code: 'unknown-field' },
  // Not the rule suite's: notPlain's other five wordings, each on a field of dog's tree whose schema this seed changes.
  noType: { item: item('@dog', 'age'), seed: { dogFields: SCHEMAS }, code: 'not-plain' },
  twoTypes: { item: item('@dog', 'weight'), seed: { dogFields: SCHEMAS }, code: 'not-plain' },
  otherType: { item: item('@dog', 'vaccinated'), seed: { dogFields: SCHEMAS }, code: 'not-plain' },
  mixedItems: { item: item('@dog', 'scores'), seed: { dogFields: SCHEMAS }, code: 'not-plain' },
  untypedItems: { item: item('@dog', 'checks'), seed: { dogFields: SCHEMAS }, code: 'not-plain' },
  // The rule suite's FR11: each breaks the two checks named, and is refused with the first.
  order1: { item: item(NOBODY, 'breed'), seed: { noConcept: true }, code: 'not-installed', later: 'unknown-concept' },
  order2: { item: item('@dog', 'collar'), code: 'no-property-node', later: 'not-plain' },
  order3: { item: item('@weird', 'shape'), code: 'not-plain', later: 'unusable-name' },
  order4: { item: item('@weird', 'color'), seed: { marks: [['otherWeird', 'color']] }, code: 'unusable-name', later: 'property-taken' },
  order5: { item: item('@dog', 'name'), seed: { marks: [['otherDog', 'name']], copies: { spot: { dog_name: 'written-by-hand' } } }, code: 'property-taken', later: 'property-in-use' },
};
const REFUSING = ['noConcept', 'noFirstSet', 'unknownKey', 'notAHeader', 'wordSection', 'leftSchema', 'protoName', 'noNode', 'createPropertyOnly', 'noPrimaryProperty', 'object', 'listOfObjects', 'listOfLists', ...Object.keys(HOLDS), 'unusable', 'taken', 'inUse'];
const ORDERS = ['order1', 'order2', 'order3', 'order4', 'order5'];

/** `body` run in a child with the run's environment; it fills `out`, which comes back. */
function child(dir, body) {
  const outFile = path.join(dir, `out-${crypto.randomUUID()}.json`);
  const script = path.join(dir, `child-${crypto.randomUUID()}.js`);
  fs.writeFileSync(script, `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
const out = {};
(async () => {
  try {
    ${body}
  } catch (e) { out.error = String((e && e.stack) || e); }
  require('fs').writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(out));
  process.exit(0);
})();
`);
  const c = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 300000, maxBuffer: 256 * 1024 * 1024 });
  let out = null;
  try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported below */ }
  assert(out, `the child wrote no answer: ${(c.stderr || '').slice(-600)}`);
  assert(!out.error, `the child failed: ${String(out.error).slice(0, 800)}`);
  return out;
}

// ── the FIELDS runs: each seed once, the rule over it in a child, then the route over it ──
let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const dir = tmp('mark-checks-');
  const seeds = new Map();
  for (const [name, c] of Object.entries(CASES)) {
    const id = show(c.seed || {});
    if (!seeds.has(id)) {
      const seed = FG.seedFields(c.seed || {});
      const sub = path.join(dir, `seed-${seeds.size}`);
      fs.mkdirSync(sub);
      seeds.set(id, { seed, file: seed.file(sub), dir: sub, names: [] });
    }
    seeds.get(id).names.push(name);
  }
  const resolve = (keys, x) => (typeof x === 'string' && x.startsWith('@') ? keys[x.slice(1)] : x);
  const items = {};
  for (const s of seeds.values()) for (const name of s.names) items[name] = { file: s.file, concept: resolve(s.seed.keys, CASES[name].item.concept), field: CASES[name].item.field };
  // The rule's file, as its own suite runs it: violations([item], readerOver(state)).
  const rule = child(dir, `
    const { readerOver, readState } = require(ROOT + '/test/helpers/graphFake.js');
    const { findRule } = require(ROOT + '/src/operations/rules/index.js');
    const rule = findRule(${JSON.stringify(RULE)});
    out.refusals = rule ? rule.refusals.map(({ code, status, when }) => ({ code, status, when })) : null;
    out.cases = {};
    for (const [name, it] of Object.entries(${JSON.stringify(items)})) {
      const v = rule ? await rule.violations([{ concept: it.concept, field: it.field }], readerOver(readState(it.file))) : [];
      out.cases[name] = v.length ? { code: v[0].code, message: v[0].message } : null;
    }`);
  const route = {};
  const before = {};
  const after = {};
  let list = null;
  for (const s of seeds.values()) {
    before[s.file] = S.readState(s.file);
    const requests = s.names.map((name) => post(name, { concept: items[name].concept, field: items[name].field }));
    if (!list) requests.push({ id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' });
    const a = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: s.file }, requests }] }, { dir: s.dir }));
    for (const name of s.names) route[name] = { ...a.req(name), file: s.file };
    if (!list) list = a.req('list');
    after[s.file] = S.readState(s.file);
  }
  MAIN = { rule, route, before, after, list, items };
  return MAIN;
}
const listed = () => {
  const l = main().list;
  assert(l.status === 200, `the operations list answers 200; got ${l.status} ${show(l.body).slice(0, 300)}`);
  return l.body.data.operations;
};
const markField = () => {
  const e = listed().find((o) => o.group === 'graph' && o.name === 'mark-field');
  assert(e, 'graph mark-field is listed');
  return e;
};

// ── what the declarations say, read in a child ──
let FACTS = null;
function facts() {
  if (FACTS) return FACTS;
  FACTS = child(tmp('mark-checks-facts-'), `
    const { loadOperations } = require(ROOT + '/src/operations/index.js');
    const { builtInRefusalsFor } = require(ROOT + '/src/operations/declaration.js');
    const op = loadOperations().operations.find((o) => o.group === 'graph' && o.name === 'mark-field');
    out.declared = op ? op.declaredRefusals.map((r) => r.code) : null;
    out.builtIn = op ? builtInRefusalsFor(op.declaration).map((r) => r.code) : null;
    out.description = op ? op.declaration.description : null;
    const F = require(ROOT + '/src/operations/catalog/graph/_fields.js');
    out.markRefusals = Array.isArray(F.MARK_REFUSALS) ? F.MARK_REFUSALS.map(({ code, status, when }) => ({ code, status, when })) : null;
    out.checkMark = typeof F.checkMark;
    const { withOperationDocs } = require(ROOT + '/src/operations/openapi.js');
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    out.docs = p && p.post ? p.post.description : null;`);
  return FACTS;
}

// ── LAMP: lamp with color, and copies of it ──
let LAMPS = null;
function lamps() {
  if (LAMPS) return LAMPS;
  LAMPS = (async () => {
    P.needDecls(['add-property', 'mark-field']);
    const ctx = await P.prepare('mark-checks-lamp');
    const LAMP = ctx.made.lamp.conceptHeader;
    const color = P.runOn(ctx.file, [add('color', 'owner', { concept: LAMP, name: 'color', type: 'string' })]).req('color');
    assert(color.status === 200, `the setup's add-property of color must succeed; got ${color.status} ${show(color.body)}`);
    const base = S.readState(ctx.file);
    const addedAlone = copyOf(ctx.file, 'added-alone');
    const shade = P.runOn(addedAlone, [add('shade', 'owner', { concept: LAMP, name: 'shade', type: 'string' })]).req('shade');
    assert(shade.status === 200, `the setup's add-property of shade, alone, must succeed; got ${shade.status} ${show(shade.body)}`);
    const markAlone = copyOf(ctx.file, 'mark-alone');
    const m = P.runOn(markAlone, [mark('alone', 'owner', { concept: LAMP, field: 'color' })]).req('alone');
    assert(m.status === 200 && m.body.data.outcome === 'marked', `the setup's mark of color, alone, lands; got ${m.status} ${show(m.body)}`);
    const refused = copyOf(ctx.file, 'refused');
    const r = P.runOn(refused, [mark('refused', 'owner', { concept: LAMP, field: 'nope' })]).req('refused');
    return { ctx, LAMP, base, addedAlone, shadeKey: shade.body.data.property.property, markAlone, refused, refusedAnswer: r };
  })();
  return LAMPS;
}
function copyOf(file, name) {
  const to = path.join(path.dirname(file), `${name}.json`);
  fs.copyFileSync(file, to);
  return to;
}
/** What each read in a mark's transaction is, by the statement's shape (_fields.js's S1–S5). */
function readOf(st) {
  const q = String(st.query || '');
  if (/^MATCH \(s:TapestryNode \{uuid: \$uuid\}\) WHERE s:Set/.test(q)) return 'first set';
  if (/^MATCH \(h:TapestryNode \{tapestryKey: \$key\}\) WHERE h:ConceptHeader OR h:ListHeader OPTIONAL MATCH \(h\)-\[:HAS_TAG\]/.test(q)) return 'concept';
  if (/^MATCH \(h:TapestryNode \{tapestryKey: \$key\}\) WHERE h:ConceptHeader OR h:ListHeader MATCH \(h\)<-\[:\w+\]-/.test(q)) return 'property node';
  if (/^MATCH \(s:TapestryNode \{uuid: \$set\}\)-\[:\w+\]->\(p:Property\)/.test(q)) return 'marks';
  if (/^MATCH \(h:TapestryNode \{tapestryKey: \$key\}\) WHERE h:ConceptHeader OR h:ListHeader MATCH \(h\)-\[:\w+\]->\(:Superset\)/.test(q)) return 'elements';
  return `other: ${q.slice(0, 80)}`;
}

test('MC1 [AC1; Decision 1]: no operation lists field-mark-allowed as a guard; mark-field lists none, and neither it nor _fields.js requires the rule', () => {
  const e = markField();
  assert(Array.isArray(e.guards) && e.guards.length === 0, `graph mark-field lists guards: []; got ${show(e.guards)}`);
  const holding = listed().filter((o) => Array.isArray(o.guards) && o.guards.includes(RULE)).map((o) => `${o.group} ${o.name}`);
  assert(!holding.length, `no operation lists ${RULE} among its guards; got ${show(holding)}`);
  const src = fs.readFileSync(MF, 'utf8');
  assert(!src.includes(RULE), `mark-field.js holds no ${RULE}`);
  assert(!/require\(\s*['"][^'"]*\/rules['"]\s*\)/.test(src) && !/require\(\s*['"][^'"]*\/rules\/[^'"]*['"]\s*\)/.test(src), "mark-field.js doesn't require the rules' loader or a rule");
  const code = S.stripComments(fs.readFileSync(FIELDS, 'utf8'));
  assert(!/require\(\s*['"][^'"]*\/rules(\/[^'"]*)?['"]\s*\)/.test(code), 'no line of code in _fields.js requires a file under src/operations/rules/');
});

test('MC2 [AC2; Decision 2]: each refusing case of the rule\'s suite is refused with the rule\'s status and code, no rule, and nothing changed', () => {
  const { rule, route, before, after } = main();
  assert(Array.isArray(rule.refusals), `the rule's file loads (its suite holds it, FR1); got ${show(rule.refusals)}`);
  for (const name of REFUSING) {
    const x = route[name];
    const want = CASES[name].code;
    const status = (rule.refusals.find((r) => r.code === want) || {}).status;
    assert(x.status === status && x.body && x.body.code === want, `${name}: ${status} ${want}; got ${x.status} ${show(x.body).slice(0, 300)}`);
    assert(!Object.prototype.hasOwnProperty.call(x.body, 'rule'), `${name}: the refusal has no rule key; got ${show(x.body).slice(0, 300)}`);
  }
  for (const file of Object.keys(before)) {
    assert(P.same(P.graphOf(after[file]), P.graphOf(before[file])), `${path.basename(path.dirname(file))}: the graph is as it was before the calls`);
    assert(S.entriesOf(after[file]).length === S.entriesOf(before[file]).length, `${path.basename(path.dirname(file))}: no change entry was recorded`);
  }
});

test('MC3 [AC2, AC3; Decisions 2 and 4] guard: each refusal\'s error is the rule\'s message, word for word, and each listed refusal has the rule\'s status and when', () => {
  const { rule, route } = main();
  for (const name of [...REFUSING, ...ORDERS]) {
    const v = rule.cases[name];
    assert(v && v.code && v.message, `${name}: the rule gives a code and a message; got ${show(v)}`);
    const x = route[name];
    assert(x.body.code === v.code, `${name}: the route's code is the rule's, ${v.code}; got ${show(x.body.code)}`);
    assert(x.body.error === v.message, `${name}: the route's error is the rule's message, character for character;\n  rule:  ${show(v.message)}\n  route: ${show(x.body.error)}`);
    if (HOLDS[name]) assert(String(x.body.error).startsWith(`${CASES[name].item.field} holds ${HOLDS[name]}, `), `${name}: it says the field holds ${HOLDS[name]}; got ${show(x.body.error)}`);
  }
  const e = markField();
  for (const code of EIGHT) {
    const mine = e.refusals.find((r) => r.code === code);
    const theirs = rule.refusals.find((r) => r.code === code);
    assert(mine && theirs && mine.status === theirs.status && mine.when === theirs.when, `${code}: mark-field lists it with the rule's status and when; listed ${show(mine)}, the rule's ${show(theirs)}`);
  }
});

test('MC4 [AC2; Decision 2] guard: a field that breaks two checks is refused with the earlier one', () => {
  const { route } = main();
  for (const name of ORDERS) {
    const { code, later } = CASES[name];
    assert(EIGHT.indexOf(code) < EIGHT.indexOf(later), 'the pairs follow the order');
    const x = route[name];
    assert(x.body && x.body.code === code, `${name} breaks ${code} and ${later}: refused ${code}; got ${x.status} ${show(x.body).slice(0, 300)}`);
  }
});

test('MC5 [AC3; Decision 4]: the listing gives the built-in codes, the eight, then too-many-elements; the declaration holds the nine; _fields.js exports MARK_REFUSALS and checkMark', () => {
  const f = facts();
  const codes = markField().refusals.map((r) => r.code);
  assert(show(codes) === show([...f.builtIn, ...NINE]), `the listing's codes in today's order: the built-in ones, the eight, too-many-elements; got ${show(codes)}`);
  assert(show(f.declared) === show(NINE), `the declaration's own refusals are the eight then too-many-elements; got ${show(f.declared)}`);
  assert(Array.isArray(f.markRefusals) && show(f.markRefusals.map((r) => r.code)) === show(EIGHT), `_fields.js exports MARK_REFUSALS, the eight in the rule's order; got ${show(f.markRefusals)}`);
  assert(f.checkMark === 'function', `_fields.js exports checkMark; got ${f.checkMark}`);
});

test('MC6 [AC4; Decision 6]: a refused mark\'s first two statements are the lock on lamp\'s header, nothing is read before them, and it rolls back', async () => {
  const L = await lamps();
  const x = L.refusedAnswer;
  assert(x.status === 404 && x.body.code === 'unknown-field', `the mark of lamp's nope is refused unknown-field; got ${x.status} ${show(x.body)}`);
  const ts = P.transactions(S.readState(L.refused).log, L.base.log.length);
  assert(ts.length === 1 && ts[0].end === 'rollback', `one transaction, rolled back; got ${show(ts.map((t) => t.end))}`);
  const steps = ts[0].steps;
  const isLock = (st) => st && st.call === 'tx.run' && st.kind === 'copies' && show(st.keys) === show([L.LAMP]);
  assert(isLock(steps[0]) && isLock(steps[1]), `its first two statements set and clear the lock on lamp's header (${L.LAMP}), with no read before them; got ${show(steps.slice(0, 4))}`);
  assert(steps.slice(2).some((st) => st.call === 'tx.read'), `its checks read after the lock; got ${show(steps)}`);
});

test('MC7 [AC4; Option B]: a mark of a field add-property adds while the mark waits for lamp\'s header is made', async () => {
  const L = await lamps();
  const file = copyOf(L.ctx.file, 'race-added');
  const s = S.readState(file);
  const o = S.readState(L.addedAlone);
  s.failures = { ...(s.failures || {}), meanwhile: { at: L.LAMP, graph: { nodes: o.nodes, rels: o.rels, nextEid: o.nextEid } } };
  G.writeState(file, s);
  const from = s.log.length;
  const x = P.runOn(file, [mark('race', 'owner', { concept: L.LAMP, field: 'shade' })]).req('race');
  const after = S.readState(file);
  assert(P.transactions(after.log, from).some((t) => t.steps.some((st) => st.call === 'meanwhile' && st.at === L.LAMP)), `the mark waited for lamp's header (failures.meanwhile fired in its transaction); the answer: ${x.status} ${show(x.body).slice(0, 300)}`);
  assert(x.status === 200 && x.body.data.outcome === 'marked', `marked, as the same call after the add is; got ${x.status} ${show(x.body).slice(0, 400)}`);
  assert(x.body.data.mark.node === L.shadeKey, `the mark is of the shade node add-property made (${L.shadeKey}); got ${show(x.body.data.mark)}`);
  // The graph is added-alone's, plus the mark's edge and its change entry.
  const eids = new Set(o.nodes.map((n) => n.eid));
  const kept = new Map(after.nodes.map((n) => [n.eid, n]));
  for (const n of o.nodes) assert(P.same(kept.get(n.eid), n), `node ${n.props.tapestryKey} is as added-alone left it; got ${show(kept.get(n.eid)).slice(0, 300)}`);
  const extra = after.nodes.filter((n) => !eids.has(n.eid));
  assert(extra.length === 1 && extra[0].labels.includes('GraphChange'), `one node more: the mark's change entry; got ${show(extra.map((n) => n.labels))}`);
  const relIds = new Set(o.rels.map((r) => r.eid));
  const keptRels = new Map(after.rels.map((r) => [r.eid, r]));
  for (const r of o.rels) assert(P.same(keptRels.get(r.eid), r), `relationship ${r.eid} is as added-alone left it`);
  const set1 = after.nodes.find((n) => n.props.uuid === P.SET1);
  const shade = P.node(after, L.shadeKey);
  const newRels = after.rels.filter((r) => !relIds.has(r.eid));
  const markRels = newRels.filter((r) => r.type === 'HAS_ELEMENT' && set1 && shade && r.from === set1.eid && r.to === shade.eid);
  assert(markRels.length === 1, `one HAS_ELEMENT from the first set to shade's node; got ${show(newRels)}`);
  const rest = newRels.filter((r) => r !== markRels[0]);
  assert(rest.every((r) => r.from === extra[0].eid || r.to === extra[0].eid), `every other new relationship is the change entry's; got ${show(rest)}`);
});

test('MC8 [AC5; Decisions 3 and 5]: a first mark reads the concept once and its elements once before it writes the mark', async () => {
  const L = await lamps();
  const t = P.transactions(S.readState(L.markAlone).log, L.base.log.length).find((x) => x.end === 'commit' && x.steps.some((st) => st.kind === 'merge'));
  assert(t, 'the mark\'s committed transaction is in the log');
  const merge = t.steps.findIndex((st) => st.kind === 'merge');
  const reads = t.steps.slice(0, merge).filter((st) => st.call === 'tx.read').map(readOf);
  const n = (what) => reads.filter((r) => r === what).length;
  assert(n('concept') === 1, `the concept (S1) is read once before the MERGE; got ${n('concept')} in ${show(reads)}`);
  const elements = t.steps.filter((st) => st.call === 'tx.read' && readOf(st) === 'elements').length;
  assert(elements === 1, `its elements (S4) are read once in the whole transaction; got ${elements}`);
});

test('MC9 [AC5; Decision 5] guard: above 10,000 elements, an element that already carries the name is refused property-in-use, before too-many-elements', () => {
  const dir = tmp('mark-checks-big-');
  const seed = FG.seedFields({ bigCount: 10001 });
  FG.nodeOf(seed.state, seed.keys.bigElements[0]).props.big_label = 'written-by-hand';
  const file = seed.file(dir);
  const a = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [post('x', { concept: seed.keys.big, field: 'label' })] }] }, { dir }));
  const x = a.req('x');
  assert(x.status === 409 && x.body.code === 'property-in-use', `the eight come before too-many-elements: 409 property-in-use; got ${x.status} ${show(x.body).slice(0, 300)}`);
  assert(String(x.body.error).includes(seed.keys.bigElements[0]) || String(x.body.error).includes(`:big-0`), `it names the element that carries big_label; got ${show(x.body.error).slice(0, 300)}`);
});

test('MC10 [AC6] guard: the field-marked change of a mark names the node, the concept, the field and the property, and no rule', () => {
  const dir = tmp('mark-checks-entry-');
  const seed = FG.seedFields({});
  const file = seed.file(dir);
  const a = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [post('mf1', { concept: seed.keys.dog, field: 'breed' })] }] }, { dir }));
  const x = a.req('mf1');
  assert(x.status === 200 && x.body.data.outcome === 'marked', `dog's breed is marked; got ${x.status} ${show(x.body).slice(0, 300)}`);
  const fm = (x.body.data.change.changes || []).find((c) => c.change === 'field-marked');
  assert(fm && show(Object.keys(fm).sort()) === show(['change', 'concept', 'field', 'node', 'property']), `the field-marked change has change, node, concept, field and property, and nothing else; got ${show(fm)}`);
  const kept = S.entriesOf(S.readState(file)).find((e) => e.tapestryKey === x.body.data.change.id);
  assert(kept && !JSON.stringify(kept.changes).includes(RULE), 'the kept entry names no rule');
});

test('MC11 [AC7; Decision 7]: /docs, the catalog\'s row, the description and the two header comments name no rule and no guard, and hold no task id', () => {
  const f = facts();
  assert(typeof f.docs === 'string' && f.docs.length, `mark-field has its /docs entry; got ${show(f.docs)}`);
  assert(!f.docs.includes(RULE) && !f.docs.includes('Guards'), `the /docs entry names no ${RULE} and has no Guards line; got ${show(f.docs).slice(-600)}`);
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `mark-field` |')) || '';
  assert(row, 'the catalog has a row for mark-field');
  assert(!row.includes(RULE) && !row.includes('by the rule'), `the catalog's row names no ${RULE} and no "by the rule"; got ${show(row)}`);
  for (const words of ['an unknown concept or field', 'no property node', "a field that isn't a plain value or a list of them", 'an unusable name', 'a name another mark yields', 'a name an element already carries', 'more than 10,000 elements']) {
    assert(row.includes(words), `the catalog's row still names ${words}; got ${show(row)}`);
  }
  const hash = crypto.createHash('sha256').update(String(f.description)).digest('hex');
  assert(hash === DESCRIPTION_SHA256, `mark-field's description is unchanged, character for character; its sha256 is ${hash}`);
  const header = (file) => { const src = fs.readFileSync(file, 'utf8'); const m = src.match(/\/\*\*[\s\S]*?\*\//); return m ? m[0] : ''; };
  for (const file of [MF, FIELDS]) {
    const h = header(file);
    assert(h && !/its guard is/.test(h) && !h.includes(`the rule ${RULE}`), `${path.basename(file)}'s header comment says the checks are the operation's own: no "its guard is", no "the rule ${RULE}"; got ${show(h).slice(0, 600)}`);
    for (const re of TASK_ID) assert(!re.test(h), `${path.basename(file)}'s header comment holds no task id (${re})`);
  }
  for (const re of TASK_ID) assert(!re.test([f.description, f.docs, row].join(' ')), `nothing published holds a task id (${re})`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
