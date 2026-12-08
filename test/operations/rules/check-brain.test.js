'use strict';
/**
 * rules check-brain: the firmware's rules, in their own folder — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/57-check-brain-runs-r0-and-r8.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0057-check-brain-runs-r0-and-r8.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/57-check-brain-runs-r0-and-r8.test-plan.md
 *   R2:    engineering-team/stories/graph-operations-first-slice/58-check-brain-runs-r2.md, ADR 0058, and its test plan
 *
 * Stack-free. The operation runs in this process through callOperation, with src/operations/graph.js's read replaced
 * by test/helpers/cypherEngine.js over a graph built here; SHOW CONSTRAINTS, which the engine doesn't run, answers the
 * rows each test gives. The toy graphs restate the firmware engine's cases for R0 and R8: a graph with no node breaks
 * R0; R8 holds when π is an element of a set on ρ's class thread, at any depth, and breaks otherwise; R2 breaks for
 * each type on a link that no element of a set on ρ's class thread declares.
 *
 *   CB1  the registry: 15 rules, in order, each with its id, name and sentence
 *   CB2  over the whole graph it runs R0, R2 and R8, and names the other 12 not-built, in order; complete is false;
 *        the walk is given the list's order
 *   CB3  R0 on a clean graph finds nothing
 *   CB4  R0 finds each node with no tapestryKey, one item each, in rising order of the id's text, not the order made;
 *        a graph with no node
 *   CB5  R0 finds a missing uniqueness rule; a rule of another name, or a node key, that holds the keys is enough; a
 *        rule on relationships isn't
 *   CB6  R8 holds when π is an element of ρ's superset or of a set under it
 *   CB7  R8 finds π missing, or an element of no set of ρ's, or ρ's concept missing; a header that isn't a
 *        ConceptHeader, or a first hop to a node that isn't a Superset, isn't ρ's
 *   CB8  R8 can't run with no assistant key: notRun says why
 *   CB9  a concept's or a node's scope: R0, R2 and R8 can't run there, and say why
 *   CB10 rules names some: the rest are not-asked; naming one not built runs nothing; an unknown name is refused
 *   CB11 the cursor: pages give one call's findings and counts; read by read inside a call too, a full read followed
 *        by one more; its fingerprint; a place changed by hand, a cursor from before R2 was built, another rules list's
 *        cursor and text that isn't one are refused; the same rules named in another order carry on
 *   CB12 the walk keeps the order it is given; with none, the order it had
 *   CB13 the old rulebook doesn't see the new folder, the new folder doesn't require it, and rules check doesn't know
 *        its rules
 *   CB14 a lookup by key goes through TapestryNode; reading the folder opens nothing
 *   CB15 the declaration, the description and the catalog's row
 *   CB16 each scan alone: R0 refuses an element id it can't order; each throws over a scope that isn't the graph
 *   CB17 R8 reads a json tag held in the LMDB store, as an object or as text; a store that throws, or has no entry for
 *        the json, leaves π unjudged (json-unreadable) unless another element names it
 *   CB18 R8 finds ρ where the graph operations' firmwareUuid says it is, and can't run when that gives no address
 *   CB19 R8 looks 12 sets down from ρ's superset, and no further
 *   CB20 R2 on a clean graph finds nothing, and judges one item per type in use
 *   CB21 R2 finds a type in use that nothing declares: one finding, with the count of its links and two at most, from
 *        then to, each end by its key, or by its element id when it has none
 *   CB22 R2: what declares a type is an element of a set on ρ's class thread, 12 sets down at most, whose json names it
 *   CB23 R2 lets no type pass for its maker: the software's eleven are findings, each naming what writes it
 *   CB24 R2 with ρ's concept missing, or its header without ConceptHeader or TapestryNode: every type in use is a
 *        finding, says why, and gives the firmware's install as the way on
 *   CB25 R2's items come in the order of their subject's text, in one call and page by page, whatever the names hold
 *   CB26 R2 reads a json tag held in the LMDB store, and no other tag; a store that throws, or has no entry for the
 *        json, leaves an undeclared type unjudged
 *   CB27 R2 can't run with no assistant key, or no address for ρ; notRun says why
 *   CB28 R2: a type the database lists that no link has gives no finding
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const G = require('../../helpers/graphFake');
const E = require('../../helpers/cypherEngine');

const { ROOT, assert, show, TA, HANDLE } = S;
const { test, run: runSuite } = S.makeSuite('operations: rules check-brain runs the firmware\'s rules');

/** The test TA goes in TA_PUBKEY only while the suite runs, and back out as the suite found it. */
async function run(...args) {
  const hadTa = Object.prototype.hasOwnProperty.call(process.env, 'TA_PUBKEY');
  const savedTa = process.env.TA_PUBKEY;
  process.env.TA_PUBKEY = TA;
  try {
    return await runSuite(...args);
  } finally {
    if (hadTa) process.env.TA_PUBKEY = savedTa;
    else delete process.env.TA_PUBKEY;
  }
}

const B = () => require(path.join(ROOT, 'src/operations/brain-rules'));
const X = () => require(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'));
const OPS = () => require(path.join(ROOT, 'src/operations'));
const graph = () => require(path.join(ROOT, 'src/operations/graph.js'));

const IDS = [...Array.from({ length: 12 }, (_, i) => `R${i}`), 'tapestry-link-names-a-node', 'enumerated-value-allowed', 'word-types-hold-concept-keys'];
const NAMES = IDS.map((id) => (/^R\d+$/.test(id) ? id.toLowerCase() : id));
const SAYS = [
  'Every node has one identifier.', 'Every node is an instance of some node.',
  'Every middle node is an instance of ρ.', 'Every node with an instance is an instance of κ.',
  'No node is of two sorts.', 'Every concept has exactly one superset.',
  'Every ε and π triple starts at a set.', 'Every concept is validated by one intension.',
  'π is an instance of ρ.', 'Every set is an instance of τ.',
  'A node is an instance of ω exactly when the intension of each other concept it is an instance of is a JSON schema.',
  'Every enumeration runs from a set to a property.',
  'Every tapestry: link in a node\'s text names a node in this graph.',
  'Each value of an enumerated property names an element of the set that enumerates it.',
  'A node\'s wordTypes hold the key of each concept whose class thread reaches it.',
];
const BUILT = ['r0', 'r2', 'r8'];
const UNBUILT = NAMES.filter((n) => !BUILT.includes(n));

/** The uniqueness rule lifecycle migrate's tapestry-keys makes, as SHOW CONSTRAINTS answers it. */
const KEY_RULE = Object.freeze({ name: 'tapestry_key', type: 'UNIQUENESS', entityType: 'NODE', labelsOrTypes: ['TapestryNode'], properties: ['tapestryKey'] });

// ── toy graphs ──
const key = () => crypto.randomUUID();

/**
 * ρ's concept as firmware installs it: its header, at 39998:<TA>:relationship-type, IS_THE_CONCEPT_FOR its superset,
 * which IS_A_SUPERSET_OF a set; types are elements, each with its json tag, and HAS_TAG is one too, so every type the
 * toy's links have is declared but π's when π isn't in place. π (alias IS_A_SUPERSET_OF) goes where `pi`
 * says: 'subset' (the default), 'superset', 'loose' (a node of its own, an element of no set), 'other' (an element of
 * another concept's superset) or 'none'. Every node has a key and the label TapestryNode. `headerLabel` false leaves
 * ρ's header without the label ConceptHeader; `headerNode` false leaves it without the label TapestryNode;
 * `supersetLabel` false leaves its superset without the label Superset.
 */
function toy({ pi = 'subset', concept = true, headerLabel = true, headerNode = true, supersetLabel = true } = {}) {
  const s = G.emptyState();
  const add = (labels, props) => { const n = { eid: s.nextEid++, labels, props: { tapestryKey: key(), ...props } }; s.nodes.push(n); return n; };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  const typeNode = (slug, alias) => {
    const e = add(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: `39999:${TA}:${slug.toLowerCase()}`, name: slug.toLowerCase().replace(/_/g, ' ') });
    const t = add(['NostrEventTag', 'TapestryNode'], { uuid: key(), type: 'json', value: JSON.stringify({ word: { slug, wordTypes: ['word', 'relationshipType'] }, relationshipType: { slug, alias } }) });
    link(e, 'HAS_TAG', t);
    return e;
  };
  const other = add(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: `39998:${TA}:dog`, name: 'dog' });
  const otherSuper = add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: `39999:${TA}:dog-superset`, name: 'dogs' });
  link(other, 'IS_THE_CONCEPT_FOR', otherSuper);
  let superset = null;
  let sub = null;
  if (concept) {
    const header = add(['NostrEvent', 'ListHeader', ...(headerLabel ? ['ConceptHeader'] : []), ...(headerNode ? ['TapestryNode'] : [])], { uuid: HANDLE, name: 'relationship type' });
    superset = add(['NostrEvent', 'ListItem', ...(supersetLabel ? ['Superset'] : []), 'TapestryNode'], { uuid: `39999:${TA}:relationship-type-superset`, name: 'relationship types' });
    link(header, 'IS_THE_CONCEPT_FOR', superset);
    sub = add(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: `39999:${TA}:class-threads`, name: 'class threads' });
    link(superset, 'IS_A_SUPERSET_OF', sub);
    link(sub, 'HAS_ELEMENT', typeNode('CLASS_THREAD_INITIATION', 'IS_THE_CONCEPT_FOR'));
    link(superset, 'HAS_ELEMENT', typeNode('CLASS_THREAD_TERMINATION', 'HAS_ELEMENT'));
    link(superset, 'HAS_ELEMENT', typeNode('HAS_TAG', 'HAS_TAG'));
  }
  if (pi !== 'none') {
    const p = typeNode('CLASS_THREAD_PROPAGATION', 'IS_A_SUPERSET_OF');
    if (pi === 'subset' && sub) link(sub, 'HAS_ELEMENT', p);
    if (pi === 'superset' && superset) link(superset, 'HAS_ELEMENT', p);
    if (pi === 'other') link(otherSuper, 'HAS_ELEMENT', p);
  }
  return { s, add, link, sub, superset, otherSuper, typeNode };
}

/** A read over `state`, as graph.read gives one: SHOW CONSTRAINTS answers `constraints`, the rest runs in the engine. */
function readerOf(state, constraints = [KEY_RULE]) {
  const sent = [];
  const read = async (q, params) => {
    sent.push(String(q));
    if (/^\s*SHOW\s+CONSTRAINTS\b/i.test(q)) return constraints.map((c) => ({ ...c }));
    return E.run(state, q, params || {}, { write: false }).rows;
  };
  read.sent = sent;
  return read;
}

const op = () => OPS().findOperation('rules', 'check-brain');

/** One call of the operation, as a route makes it: the raw query, checked, then run over `state`. → { status, data, body, sent } */
async function call(state, query, { constraints, caller = 'admin' } = {}) {
  const o = op();
  assert(o, 'rules check-brain is in the catalog');
  const read = readerOf(state, constraints);
  const g = graph();
  const before = g.read;
  g.read = read;
  try {
    const out = await OPS().callOperation(o, query, { via: 'http', caller: { role: caller, pubkey: null } }, { source: 'query' });
    return { status: out.status, body: out.body, data: out.body && out.body.data, sent: read.sent };
  } finally {
    g.read = before;
  }
}
const ok = (r, what) => { assert(r.status === 200 && r.data, `${what} must answer 200; got ${r.status} ${show(r.body).slice(0, 500)}`); return r.data; };
const of = (d, name) => d.violations.filter((v) => v.rule === name);
const whyOf = (d) => Object.fromEntries(d.notRun.map((x) => [x.name, x.why]));

/** Every page of a check, from the first: [data, …]. */
async function pages(state, query, opts) {
  const out = [];
  let cursor;
  for (let i = 0; i < 50; i++) {
    const d = ok(await call(state, cursor ? { ...query, cursor } : query, opts), `page ${i + 1}`);
    out.push(d);
    if (d.cursor === null) return out;
    cursor = d.cursor;
  }
  throw new Error('50 pages and still a cursor');
}

// ── the registry ──

test('CB1: the registry holds the 15 rules, in order, each with its id, name and sentence', () => {
  const rules = B().RULES;
  assert(Array.isArray(rules) && Object.isFrozen(rules) && rules.length === 15, `15 rules, a frozen list; got ${rules && rules.length}`);
  assert(show(rules.map((r) => r.id)) === show(IDS.map((i) => `graph-rule/${i}`)), `the ids, in order; got ${show(rules.map((r) => r.id))}`);
  assert(show(rules.map((r) => r.name)) === show(NAMES), `the names, in order; got ${show(rules.map((r) => r.name))}`);
  assert(show(rules.map((r) => r.says)) === show(SAYS), `each one's sentence; got ${show(rules.map((r) => r.says))}`);
  const idRule = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
  for (const r of rules) {
    assert(idRule.test(r.name), `${r.name} fits a finding id's rule part`);
    assert(typeof r.canRun === 'function', `${r.name} has canRun`);
    assert(r.rule === null || (r.rule.name === r.name && typeof r.rule.scan === 'function' && typeof r.rule.violations === 'function' && typeof r.rule.subjectOf === 'function'), `${r.name}: a rule the walk can run, named for it, or null`);
  }
  assert(show(rules.filter((r) => r.rule).map((r) => r.name)) === show(BUILT), `R0, R2 and R8 alone are built; got ${show(rules.filter((r) => r.rule).map((r) => r.name))}`);
});

test('CB2: over the whole graph it runs R0, R2 and R8, names the other 12 not-built in order, and isn\'t complete', async () => {
  const walker = X();
  const realWalk = walker.walk;
  let order;
  walker.walk = (read, scope, rules, opts) => { order = opts && opts.order; return realWalk(read, scope, rules, opts); };
  let d;
  try {
    d = ok(await call(toy().s, { scope: 'graph' }), 'a check');
  } finally {
    walker.walk = realWalk;
  }
  // The walk's own order would put r10 before r9, from the old rulebook's files; the command passes the list's.
  const standIns = ['r9', 'r10'].map((name) => ({ name }));
  assert(typeof order === 'function' && show(order(standIns).map((r) => r.name)) === show(['r9', 'r10']), `the walk is given the list's order; got ${show(order && order(standIns).map((r) => r.name))}`);
  assert(show(d.rules) === show(BUILT), `it ran r0, r2 and r8; got ${show(d.rules)}`);
  assert(show(d.notRun) === show(B().RULES.filter((r) => !BUILT.includes(r.name)).map((r) => ({ id: r.id, name: r.name, why: 'not-built' }))), `the 12 others, in order, not-built; got ${show(d.notRun)}`);
  assert(d.complete === false && d.cursor === null && d.stopped === null, `not complete, with no cursor; got ${show([d.complete, d.cursor, d.stopped])}`);
  assert(show(d.scope) === show({ kind: 'graph' }) && Array.isArray(d.notJudged) && d.notJudged.length === 0, `its scope and an empty notJudged; got ${show([d.scope, d.notJudged])}`);
});

// ── R0 ──

test('CB3: R0 on a clean graph finds nothing, and judges the rule, the graph and no node', async () => {
  const d = ok(await call(toy().s, { scope: 'graph', rules: 'r0' }), 'r0');
  assert(d.violations.length === 0 && d.found === 0, `nothing found; got ${show(d.violations)}`);
  assert(d.judged === 2, `it judged the uniqueness rule and the graph; got ${d.judged}`);
});

test('CB4: R0 finds each node with no tapestryKey, one item each, in rising order, and a graph with no node', async () => {
  const t = toy();
  const keyless = [
    t.add(['NostrUser'], { tapestryKey: null, pubkey: 'ee'.repeat(32) }),
    t.add(['NostrEvent', 'TapestryNode'], { tapestryKey: '{}', uuid: 'x:1' }),
    t.add(['Set'], { tapestryKey: '' }),
  ];
  for (const n of keyless) if (n.props.tapestryKey === null) delete n.props.tapestryKey;
  const d = ok(await call(t.s, { scope: 'graph', rules: 'r0' }), 'r0');
  const found = of(d, 'r0');
  assert(found.length === 3 && d.found === 3 && found.every((f) => f.code === 'no-key'), `three no-key findings; got ${show(found.map((f) => [f.code, f.subject]))}`);
  const eids = keyless.map((n) => `5:00000000-0000-4000-8000-00000000fa4e:${n.eid}`);
  const want = eids.map(encodeURIComponent).sort();
  assert(show(found.map((f) => f.subject)) === show(want.map((k) => ({ kind: 'element-id', key: k }))), `each by its element id, rising; got ${show(found.map((f) => f.subject))}`);
  assert(found.every((f) => f.node === null && f.fix === null && f.choice && /tapestry-keys/.test(f.choice.wayOn)), `no node, no fix, and the way on names the migration; got ${show(found[0])}`);
  assert(found.every((f) => /^r0:element-id=[^:]+:[0-9a-f]{12}$/.test(f.id)), `ids of the second form; got ${show(found.map((f) => f.id))}`);
  assert(show(found.map((f) => X().parseId(f.id).rule)) === show(['r0', 'r0', 'r0']), 'each id parses');
  assert(d.judged === 5, `the rule, three nodes and the graph; got ${d.judged}`);

  const empty = ok(await call(G.emptyState(), { scope: 'graph', rules: 'r0' }), 'an empty graph');
  assert(show(empty.violations.map((v) => [v.code, v.subject])) === show([['no-node', { kind: 'graph', key: 'graph' }]]), `a graph with no node breaks R0, as the firmware's engine has it; got ${show(empty.violations.map((v) => [v.code, v.subject]))}`);

  // The read orders by the subject's text, not by when a node was made: nodes made as 9, 10, 98, 99 and 100 come
  // back as 10, 100, 9, 98, 99, in one call and in pages of 2.
  const late = G.emptyState();
  const made = [9, 10, 98, 99, 100];
  for (const eid of made) late.nodes.push({ eid, labels: ['Set'], props: {} });
  late.nextEid = 101;
  const rising = made.map((e) => encodeURIComponent(`5:00000000-0000-4000-8000-00000000fa4e:${e}`)).sort();
  assert(rising[0].endsWith('%3A10') && rising[2].endsWith('%3A9'), `setup: the text order isn't the order made; got ${show(rising)}`);
  const once = ok(await call(late, { scope: 'graph', rules: 'r0' }), 'ids out of the order they were made');
  assert(show(of(once, 'r0').map((f) => f.subject.key)) === show(rising), `by the id's text; got ${show(of(once, 'r0').map((f) => f.subject.key))}`);
  const paged = await pages(late, { scope: 'graph', rules: 'r0', limit: '2' });
  assert(show(paged.flatMap((p) => p.violations.map((v) => v.id))) === show(once.violations.map((v) => v.id)), 'pages of 2 give the one call\'s findings, in its order');
});

test('CB5: R0 finds a missing uniqueness rule; a rule of another name that holds the keys is enough', async () => {
  const s = toy().s;
  const none = ok(await call(s, { scope: 'graph', rules: 'r0' }, { constraints: [] }), 'no rule');
  assert(show(none.violations.map((v) => [v.code, v.subject])) === show([['no-key-rule', { kind: 'constraint', key: 'TapestryNode.tapestryKey' }]]), `one finding; got ${show(none.violations.map((v) => [v.code, v.subject]))}`);
  assert(/tapestry-keys/.test(none.violations[0].choice.wayOn), 'its way on names the migration');
  const elsewhere = [{ ...KEY_RULE, labelsOrTypes: ['NostrEvent'] }, { ...KEY_RULE, name: 'k2', properties: ['uuid'] }, { ...KEY_RULE, name: 'k3', type: 'NODE_PROPERTY_EXISTENCE' }];
  const wrong = ok(await call(s, { scope: 'graph', rules: 'r0' }, { constraints: elsewhere }), 'rules on other things');
  assert(wrong.violations.length === 1 && wrong.violations[0].code === 'no-key-rule', `a rule on another label, property or of another type is no help; got ${show(wrong.violations)}`);
  const renamed = ok(await call(s, { scope: 'graph', rules: 'r0' }, { constraints: [{ ...KEY_RULE, name: 'keys_once' }] }), 'another name');
  assert(renamed.violations.length === 0, `a rule of another name that holds the keys is enough; got ${show(renamed.violations)}`);
  const newer = ok(await call(s, { scope: 'graph', rules: 'r0' }, { constraints: [{ ...KEY_RULE, type: 'NODE_PROPERTY_UNIQUENESS' }] }), 'the newer type name');
  assert(newer.violations.length === 0, `NODE_PROPERTY_UNIQUENESS is the same rule; got ${show(newer.violations)}`);
  const nodeKey = ok(await call(s, { scope: 'graph', rules: 'r0' }, { constraints: [{ ...KEY_RULE, name: 'tapestry_node_key', type: 'NODE_KEY' }] }), 'a node key');
  assert(nodeKey.violations.length === 0, `a NODE_KEY rule on the same label and property holds the keys too; got ${show(nodeKey.violations)}`);
  const onRels = ok(await call(s, { scope: 'graph', rules: 'r0' }, { constraints: [{ ...KEY_RULE, entityType: 'RELATIONSHIP' }] }), 'a rule on relationships');
  assert(onRels.violations.length === 1 && onRels.violations[0].code === 'no-key-rule', `a rule on relationships of the same names is no help; got ${show(onRels.violations)}`);
});

// ── R8 ──

test('CB6: R8 holds when π is an element of ρ\'s superset, or of a set under it', async () => {
  for (const pi of ['subset', 'superset']) {
    const d = ok(await call(toy({ pi }).s, { scope: 'graph', rules: 'r8' }), pi);
    assert(d.violations.length === 0 && d.judged === 1, `${pi}: nothing found, one item judged; got ${show([d.violations, d.judged])}`);
  }
});

test('CB19: R8 looks 12 sets down from ρ\'s superset, and no further', async () => {
  for (const [depth, found] of [[12, []], [13, ['not-an-instance']]]) {
    const t = toy({ pi: 'loose' });
    let at = t.sub; // one below the superset
    for (let d = 2; d <= depth; d++) {
      const next = t.add(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: `39999:${TA}:set-${d}`, name: `set ${d}` });
      t.link(at, 'IS_A_SUPERSET_OF', next);
      at = next;
    }
    t.link(at, 'HAS_ELEMENT', t.s.nodes.find((n) => n.props.uuid === `39999:${TA}:class_thread_propagation`));
    const d = ok(await call(t.s, { scope: 'graph', rules: 'r8' }), `π ${depth} sets down`);
    assert(show(d.violations.map((v) => v.code)) === show(found), `π ${depth} sets below the superset: ${show(found)}; got ${show(d.violations.map((v) => v.code))}`);
  }
});

/** The json tag of a firmware type node, by its slug. */
function jsonTag(s, slug) {
  const e = s.nodes.find((n) => n.props.uuid === `39999:${TA}:${slug}`);
  const rel = s.rels.find((r) => r.type === 'HAS_TAG' && r.from === e.eid);
  return s.nodes.find((n) => n.eid === rel.to);
}

test('CB17: R8 reads a json tag held in the LMDB store, as an object or as text; a store that throws leaves π unjudged', async () => {
  const store = require(path.join(ROOT, 'src/lib/tapestry-store'));
  const get = store.get;
  try {
    for (const held of ['object', 'text']) {
      const t = toy();
      const tag = jsonTag(t.s, 'class_thread_propagation');
      const json = JSON.parse(tag.props.value);
      tag.props.value = `lmdb:${tag.props.tapestryKey}`;
      store.get = (k) => (k === tag.props.tapestryKey ? { updatedAt: 1, data: held === 'object' ? json : JSON.stringify(json) } : null);
      const d = ok(await call(t.s, { scope: 'graph', rules: 'r8' }), held);
      assert(d.violations.length === 0 && d.judged === 1 && d.notJudged.length === 0, `${held} in the store: π holds; got ${show([d.violations, d.judged, d.notJudged])}`);
    }

    // A read of the store that throws: π unjudged when no other element names it, judged when one does.
    const t = toy();
    const tag = jsonTag(t.s, 'class_thread_propagation');
    tag.props.value = `lmdb:${tag.props.tapestryKey}`;
    store.get = () => { throw new Error('the store is unreadable'); };
    const d = ok(await call(t.s, { scope: 'graph', rules: 'r8' }), 'a store that throws');
    assert(d.violations.length === 0 && d.judged === 0 && show(d.notJudged) === show([{ rule: 'r8', why: 'json-unreadable', count: 1 }]), `π unjudged, json-unreadable; got ${show([d.violations, d.judged, d.notJudged])}`);
    const also = toy();
    jsonTag(also.s, 'class_thread_initiation').props.value = 'lmdb:gone';
    const named = ok(await call(also.s, { scope: 'graph', rules: 'r8' }), 'another element unreadable');
    assert(named.violations.length === 0 && named.judged === 1 && named.notJudged.length === 0, `π named by a readable element holds; got ${show([named.violations, named.judged, named.notJudged])}`);
    // A store with no entry for π's element: π unjudged, not a finding.
    const lost = toy();
    jsonTag(lost.s, 'class_thread_propagation').props.value = 'lmdb:lost';
    store.get = () => null;
    const gone = ok(await call(lost.s, { scope: 'graph', rules: 'r8' }), 'a store with no entry');
    assert(gone.violations.length === 0 && gone.judged === 0 && show(gone.notJudged) === show([{ rule: 'r8', why: 'json-unreadable', count: 1 }]), `no entry: π unjudged, json-unreadable; got ${show([gone.violations, gone.judged, gone.notJudged])}`);
    store.get = () => { throw new Error('the store is unreadable'); };
    const missing = toy({ pi: 'none' });
    jsonTag(missing.s, 'class_thread_initiation').props.value = 'lmdb:gone';
    const none = ok(await call(missing.s, { scope: 'graph', rules: 'r8' }), 'π missing, another element unreadable');
    assert(none.violations.length === 0 && show(none.notJudged) === show([{ rule: 'r8', why: 'json-unreadable', count: 1 }]), `with an element unread, π missing isn't a finding; got ${show([none.violations, none.notJudged])}`);
  } finally {
    store.get = get;
  }
});

test('CB7: R8 finds π missing, an element of no set of ρ\'s, or ρ\'s concept missing', async () => {
  const cases = [
    ['none', true, 'not-an-instance'], ['loose', true, 'not-an-instance'], ['other', true, 'not-an-instance'], ['subset', false, 'no-concept'],
    // A node at ρ's address that isn't a ConceptHeader isn't ρ; a first hop to a node that isn't a Superset isn't ρ's superset.
    ['subset', true, 'no-concept', { headerLabel: false }], ['subset', true, 'not-an-instance', { supersetLabel: false }],
  ];
  for (const [pi, concept, code, more] of cases) {
    const d = ok(await call(toy({ pi, concept, ...more }).s, { scope: 'graph', rules: 'r8' }), `${pi}, concept ${concept}, ${show(more)}`);
    const f = of(d, 'r8');
    assert(f.length === 1 && f[0].code === code && show(f[0].subject) === show({ kind: 'type', key: 'IS_A_SUPERSET_OF' }), `${pi}, concept ${concept}: one ${code} finding about the type; got ${show(f.map((x) => [x.code, x.subject]))}`);
    assert(/^r8:type=IS_A_SUPERSET_OF:[0-9a-f]{12}$/.test(f[0].id) && f[0].node === null && f[0].fix === null && f[0].choice, `its id, no node, no fix, a choice; got ${show(f[0])}`);
    assert(f[0].message.includes(HANDLE), `the message names ρ's concept; got ${show(f[0].message)}`);
    if (code === 'no-concept') assert(/TapestryNode/.test(f[0].message) && /R0/.test(f[0].message), `no-concept says a header without TapestryNode isn't seen, and R0 comes first; got ${show(f[0].message)}`);
  }
});

test('CB8: R8 can\'t run with no assistant key, and notRun says why', async () => {
  const r8 = B().RULES.find((r) => r.name === 'r8');
  const before = r8.rule.handle;
  r8.rule.handle = () => null;
  try {
    const d = ok(await call(toy().s, { scope: 'graph' }), 'no key');
    const at = d.notRun.find((x) => x.name === 'r8');
    assert(at && /^cannot-run: /.test(at.why) && /assistant/.test(at.why), `r8 cannot-run, naming the assistant's key; got ${show(at)}`);
    assert(show(d.rules) === show(['r0', 'r2']), `r0 and r2 still ran; got ${show(d.rules)}`);
  } finally {
    r8.rule.handle = before;
  }
});

test('CB18: R8 finds ρ where the graph operations\' firmwareUuid says it is', async () => {
  const C = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
  const before = C.firmwareUuid;
  const moved = `39998:${TA}:relationship-type-moved`;
  C.firmwareUuid = (slug) => (slug === 'relationship-type' ? moved : before(slug));
  try {
    const t = toy();
    t.s.nodes.find((n) => n.props.uuid === HANDLE).props.uuid = moved;
    const d = ok(await call(t.s, { scope: 'graph', rules: 'r8' }), 'ρ at the helper\'s address');
    assert(d.violations.length === 0 && d.judged === 1, `ρ found at ${moved}; got ${show([d.violations, d.judged])}`);
    const old = ok(await call(toy().s, { scope: 'graph', rules: 'r8' }), 'ρ at the old address');
    assert(show(of(old, 'r8').map((f) => f.code)) === show(['no-concept']) && of(old, 'r8')[0].message.includes(moved), `the old address isn't looked at; got ${show(old.violations)}`);
    C.firmwareUuid = () => null;
    const none = ok(await call(toy().s, { scope: 'graph' }), 'no address');
    assert(/^cannot-run: /.test(whyOf(none).r8), `no address: r8 cannot-run; got ${show(whyOf(none).r8)}`);
  } finally {
    C.firmwareUuid = before;
  }
});

test('CB9: over a concept or a node, R0, R2 and R8 can\'t run, and say why', async () => {
  const t = toy();
  const header = t.s.nodes.find((n) => n.props.uuid === HANDLE).props.tapestryKey;
  const node = t.s.nodes.find((n) => n.props.uuid === `39999:${TA}:class_thread_propagation`).props.tapestryKey;
  for (const scope of [header, node]) {
    const d = ok(await call(t.s, { scope }), scope);
    assert(d.rules.length === 0 && d.violations.length === 0, `nothing ran; got ${show(d.rules)}`);
    for (const n of BUILT) assert(/^cannot-run: .*whole graph/.test(whyOf(d)[n]), `${n} says it judges the whole graph; got ${show(whyOf(d)[n])}`);
    assert(d.notRun.length === 15 && d.complete === false, `all 15 in notRun; got ${d.notRun.length}`);
  }
});

test('CB10: rules names some; the rest are not-asked; one not built runs nothing; an unknown name is refused', async () => {
  const s = toy().s;
  const one = ok(await call(s, { scope: 'graph', rules: 'r8' }), 'r8 alone');
  assert(show(one.rules) === show(['r8']) && whyOf(one).r0 === 'not-asked' && whyOf(one).r3 === 'not-built', `r0 not-asked, r3 not-built; got ${show(one.notRun)}`);
  assert(show(one.notRun.map((x) => x.name)) === show(NAMES.filter((n) => n !== 'r8')), 'notRun keeps the registry\'s order');
  const unbuilt = ok(await call(s, { scope: 'graph', rules: ['r3', 'word-types-hold-concept-keys'] }), 'two not built');
  assert(unbuilt.rules.length === 0 && whyOf(unbuilt).r3 === 'not-built' && whyOf(unbuilt)['word-types-hold-concept-keys'] === 'not-built' && whyOf(unbuilt).r0 === 'not-asked', `nothing ran; got ${show(unbuilt.notRun)}`);
  const bad = await call(s, { scope: 'graph', rules: ['r0', 'r12'] });
  assert(bad.status === 400 && bad.body.code === 'unknown-rule' && /r12/.test(bad.body.error) && /r0, r1, r2/.test(bad.body.error), `unknown-rule naming it and the rules; got ${bad.status} ${show(bad.body)}`);
  const old = await call(s, { scope: 'graph', rules: 'set-has-a-parent' });
  assert(old.status === 400 && old.body.code === 'unknown-rule', `a rule of the old rulebook alone is unknown here; got ${old.status} ${show(old.body)}`);
});

// ── the cursor ──

test('CB11: pages give one call\'s findings and counts; read by read too; another list\'s cursor is refused', async () => {
  const t = toy({ pi: 'none' });
  for (let i = 0; i < 7; i++) t.add(['Set'], { tapestryKey: i % 2 ? '{}' : '' });
  const constraints = [];
  const whole = ok(await call(t.s, { scope: 'graph', limit: '200' }, { constraints }), 'one call');
  // π not declared breaks R2 too: links of IS_A_SUPERSET_OF are in use.
  assert(whole.found === 10 && whole.violations.length === 10 && whole.cursor === null, `the rule, seven nodes, π's type and π; got ${show([whole.found, whole.violations.length])}`);
  assert(show(whole.violations.map((v) => v.rule)) === show([...Array(8).fill('r0'), 'r2', 'r8']), `r0's findings, then r2's, then r8's; got ${show(whole.violations.map((v) => v.rule))}`);
  const all = await pages(t.s, { scope: 'graph', limit: '2' }, { constraints });
  assert(all.length === 5 && all.slice(0, -1).every((p) => p.cursor && p.stopped === 'page-full' && p.complete === false), `five pages, each full but the last; got ${show(all.map((p) => [p.violations.length, p.stopped]))}`);
  assert(show(all.flatMap((p) => p.violations.map((v) => v.id))) === show(whole.violations.map((v) => v.id)), 'the pages\' findings are the call\'s, in its order');
  const last = all[all.length - 1];
  assert(last.found === whole.found && last.judged === whole.judged && show(last.notRun) === show(whole.notRun), `the last page has the totals; got ${show([last.found, last.judged])}`);
  assert(all.every((p, i) => i === 0 || p.found >= all[i - 1].found), 'the counts rise page by page');

  // Read by read inside one call: the scan asked for two at a time gives what one read gives.
  const rules = B().RULES.filter((r) => r.rule).map((r) => r.rule);
  const read = readerOf(t.s, constraints);
  const small = await X().walk(read, { kind: 'graph' }, rules, { limit: 200, bounds: { read: 2, items: 1000, ms: 60000 }, order: (rs) => rs });
  assert(show(small.page.map((x) => x.id)) === show(whole.violations.map((v) => v.id)) && small.judged === whole.judged, `two at a time; got ${show(small.page.map((x) => x.id))}`);
  const stopped = await X().walk(read, { kind: 'graph' }, rules, { limit: 200, bounds: { read: 2, items: 3, ms: 60000 }, order: (rs) => rs });
  assert(stopped.stopped === 'item-limit' && stopped.next, `three items and it stops; got ${show(stopped.stopped)}`);
  const rest = await X().walk(read, { kind: 'graph' }, rules, { limit: 200, from: stopped.next, order: (rs) => rs });
  assert(show([...stopped.page, ...rest.page].map((x) => x.id)) === show(whole.violations.map((v) => v.id)) && rest.judged === whole.judged, 'and carried on, the same');
  // A read that comes back full is followed by one more: one item a read, and a read the size of R0's nine items.
  for (const size of [1, 9]) {
    const full = await X().walk(read, { kind: 'graph' }, rules, { limit: 200, bounds: { read: size, items: 1000, ms: 60000 }, order: (rs) => rs });
    assert(show(full.page.map((x) => x.id)) === show(whole.violations.map((v) => v.id)) && full.judged === whole.judged && full.next === null, `${size} a read; got ${show([full.page.length, full.judged, full.stopped])}`);
  }

  const first = all[0];
  // The cursor's fingerprint: the version, the scope and the names asked for.
  const decoded = JSON.parse(Buffer.from(first.cursor, 'base64url').toString('utf8'));
  const reads = require(path.join(ROOT, 'src/operations/reads'));
  assert(decoded[0] === 'rules check-brain' && decoded[1] === reads.scopeOf(['brain-rules-2', 'graph', NAMES]), `the fingerprint; got ${show(decoded.slice(0, 2))}`);
  // A cursor made before R2 was built, whose place is past R2's, is refused: carried on, R2 would never run.
  const before = Buffer.from(JSON.stringify([decoded[0], reads.scopeOf(['brain-rules-1', 'graph', NAMES]), { ...decoded[2], at: ['r8', null, null] }])).toString('base64url');
  const old = await call(t.s, { scope: 'graph', limit: '2', cursor: before }, { constraints });
  assert(old.status === 400 && old.body.code === 'invalid-cursor', `a cursor from before R2 is refused; got ${old.status} ${show(old.body).slice(0, 300)}`);
  // A place changed by hand is refused: a rule that doesn't run in this call, no rule, a count below 0, notJudged as text.
  const forged = (change) => { const p = JSON.parse(JSON.stringify(decoded[2])); change(p); return Buffer.from(JSON.stringify([decoded[0], decoded[1], p])).toString('base64url'); };
  const same = await call(t.s, { scope: 'graph', limit: '2', cursor: forged(() => {}) }, { constraints });
  assert(same.status === 200, `setup: the cursor, decoded and made again, is taken; got ${same.status} ${show(same.body).slice(0, 300)}`);
  for (const [what, change] of [['r1', (p) => { p.at[0] = 'r1'; }], ['nope', (p) => { p.at[0] = 'nope'; }], ['judged -1', (p) => { p.judged = -1; }], ['notJudged text', (p) => { p.notJudged = 'none'; }]]) {
    const r = await call(t.s, { scope: 'graph', limit: '2', cursor: forged(change) }, { constraints });
    assert(r.status === 400 && r.body.code === 'invalid-cursor', `${what}: invalid-cursor; got ${r.status} ${show(r.body).slice(0, 300)}`);
  }
  // The rules named in another order are the same call.
  const named = ok(await call(t.s, { scope: 'graph', limit: '2', rules: ['r0', 'r8'] }, { constraints }), 'r0 and r8 named');
  const swapped = ok(await call(t.s, { scope: 'graph', limit: '2', rules: ['r8', 'r0'], cursor: named.cursor }, { constraints }), 'r8 and r0 named, with its cursor');
  assert(show(swapped.violations.map((v) => v.id)) === show(whole.violations.slice(2, 4).map((v) => v.id)), `the next page; got ${show(swapped.violations.map((v) => v.id))}`);
  const other = await call(t.s, { scope: 'graph', limit: '2', rules: 'r0', cursor: first.cursor }, { constraints });
  assert(other.status === 400 && other.body.code === 'invalid-cursor', `a cursor for another rules list is refused; got ${other.status} ${show(other.body)}`);
  const junk = await call(t.s, { scope: 'graph', cursor: 'not-a-cursor' }, { constraints });
  assert(junk.status === 400 && junk.body.code === 'invalid-cursor', `text that isn't a cursor is refused; got ${junk.status}`);
  const check = Buffer.from(JSON.stringify(['rules check', 'x', {}])).toString('base64url');
  const fromCheck = await call(t.s, { scope: 'graph', cursor: check }, { constraints });
  assert(fromCheck.status === 400 && fromCheck.body.code === 'invalid-cursor', `rules check's cursor is refused; got ${fromCheck.status}`);
});

// ── the walk ──

test('CB12: the walk keeps the order it is given; with none, the order it had', async () => {
  const made = (name) => ({ name, scan: async () => [{ node: 'k' }], violations: async (items) => items.map((item) => ({ item, code: 'x', message: name })) });
  const rules = ['r2', 'r10', 'r1'].map(made);
  const given = await X().walk(async () => [], { kind: 'graph' }, rules, { limit: 10, order: (rs) => rs });
  assert(show(given.page.map((x) => x.rule.name)) === show(['r2', 'r10', 'r1']), `the order given; got ${show(given.page.map((x) => x.rule.name))}`);
  const before = await X().walk(async () => [], { kind: 'graph' }, rules, { limit: 10 });
  assert(show(before.page.map((x) => x.rule.name)) === show(['r1', 'r10', 'r2']), `with none, by name, as before; got ${show(before.page.map((x) => x.rule.name))}`);
});

// ── the old rulebook ──

test('CB13: the old rulebook doesn\'t see the new folder, and rules check doesn\'t know its rules', () => {
  const { loadRules } = require(path.join(ROOT, 'src/operations/rules'));
  const dir = path.join(ROOT, 'src/operations/rules');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js') && f !== 'index.js').map((f) => f.slice(0, -3)).sort();
  const loaded = loadRules().rules.map((r) => r.name).sort();
  assert(show(loaded) === show(files), `loadRules reads its own folder alone; got ${show(loaded)}`);
  for (const n of BUILT) assert(!files.includes(n) && !fs.existsSync(path.join(dir, `${n}.js`)), `no ${n}.js among the old rule files`);
  assert(path.relative(dir, path.dirname(require.resolve(path.join(ROOT, 'src/operations/brain-rules')))).startsWith('..'), 'the new folder isn\'t inside the old one');
  const brainDir = path.join(ROOT, 'src/operations/brain-rules');
  const joins = fs.readdirSync(brainDir).filter((f) => f.endsWith('.js') && /require\(\s*['"]\.\.\/rules(?:\/[^'"]*)?['"]\s*\)/.test(fs.readFileSync(path.join(brainDir, f), 'utf8')));
  assert(joins.length === 0, `no file of the new folder requires the old rulebook's; got ${show(joins)}`);
  const { SEED_RULES } = require(path.join(ROOT, 'src/operations/catalog/lifecycle/_seed.js'));
  assert(show(SEED_RULES) === show(['set-has-a-parent', 'property-has-one-parent', 'word-types-hold-concept-keys']), `the install's list is as it was; got ${show(SEED_RULES)}`);
  assert(show(X().rulesNamed().map((r) => r.name).sort()) === show(['property-has-one-parent', 'set-has-a-parent', 'word-types-hold-concept-keys']), 'rules check runs what it ran');
  let refused = null;
  try { X().rulesNamed(['r0']); } catch (e) { refused = e; }
  assert(refused && refused.code === 'unknown-rule', `rules check doesn't know r0; got ${show(refused && refused.code)}`);
  const { itemsFor, parseRulebook } = require(path.join(ROOT, 'src/firmware/graph-rules.js'));
  assert(typeof itemsFor === 'function' && typeof parseRulebook === 'function', 'the firmware\'s rule items are made as before');
});

test('CB14: a lookup by key goes through TapestryNode, and reading the folder opens nothing', () => {
  const oneLine = (q) => String(q).replace(/\s+/g, ' ').trim();
  const BARE = /MATCH \((\w+)\) WHERE (?:(?!\b(?:MATCH|RETURN|WITH|MERGE|SET|DELETE|CALL)\b).)*?\b\1\.tapestryKey (?:IN|=) |MATCH \(\w* ?\{ ?tapestryKey:/g;
  const OTHER = /\(\w*:(?!TapestryNode\b)[\w:|]+ \{tapestryKey:/g;
  const dir = path.join(ROOT, 'src/operations/brain-rules');
  const files = [...fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => path.join(dir, f)), path.join(ROOT, 'src/operations/catalog/rules/check-brain.js')];
  const hits = files.flatMap((f) => {
    const text = fs.readFileSync(f, 'utf8');
    return [...oneLine(text).matchAll(BARE), ...text.matchAll(OTHER)].map((m) => `${path.basename(f)}: ${m[0].slice(0, 80)}`);
  });
  assert(files.length >= 4 && hits.length === 0, `none in ${files.length} files; got ${show(hits)}`);
  const index = fs.readFileSync(path.join(dir, 'index.js'), 'utf8');
  assert(!/require\(['"](?:neo4j-driver|\.\.\/graph|\.\.\/\.\.\/lib\/neo4j-driver)['"]\)/.test(index), 'the registry requires no driver at load');
});

test('CB15: the declaration, the description and the catalog\'s row', () => {
  const o = op();
  assert(o && o.kind === 'read' && o.access === 'owner-and-admins', `a read, for the owner and admins; got ${show(o && [o.kind, o.access])}`);
  const d = o.declaration;
  assert(show(Object.keys(d.inputs).sort()) === show(['cursor', 'limit', 'rules', 'scope']), `its inputs; got ${show(Object.keys(d.inputs))}`);
  assert(show(d.refusals.map((r) => r.code).sort()) === show(['invalid-cursor', 'unknown-node', 'unknown-rule']), `its refusals; got ${show(d.refusals.map((r) => r.code))}`);
  const text = d.description;
  for (const w of ['firmware', 'reports', 'changes nothing', 'not-built', 'cannot-run', 'not-asked', 'R0', 'R2', 'R8', 'rules check', 'already share', 'json-unreadable', 'not-declared', 'db.relationshipTypes', 'TAGS']) assert(text.includes(w), `the description says ${w}`);
  const props = d.result.schema.properties;
  for (const p of ['scope', 'rules', 'judged', 'found', 'notJudged', 'notRun', 'complete', 'violations', 'stopped', 'cursor']) assert(props[p], `the result has ${p}`);
  assert(show(props.notRun.items.required) === show(['id', 'name', 'why']), `notRun's items are { id, name, why }; got ${show(props.notRun.items.required)}`);
  const catalog = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8');
  const row = catalog.split('\n').find((l) => l.startsWith('| `check-brain` |')) || '';
  for (const w of ['0057', '0058', 'R0', 'R2', 'R8', 'GET /api/tapestry/rules/check-brain', 'not-built', 'not-declared']) assert(row.includes(w), `the catalog's row names ${w}; got ${show(row).slice(0, 300)}`);
  assert(/At a glance \(67 operations\)/.test(catalog) && /\*\*Rules \(4\):\*\* list-rules, check, check-brain, repair\./.test(catalog), '"At a glance" counts 67, and 4 rules operations');
});

test('CB16: each scan alone: R0 refuses an element id it can\'t order, and each judges the whole graph only', async () => {
  const R0 = require(path.join(ROOT, 'src/operations/brain-rules/r0'));
  const R8 = require(path.join(ROOT, 'src/operations/brain-rules/r8'));
  const R2 = require(path.join(ROOT, 'src/operations/brain-rules/r2'));
  const rowsOf = (id) => async (q) => (/tapestryKey/.test(q) ? [{ id, labels: [], key: id.replace(/:/g, '%3A') }] : []);
  const fine = await R0.scan(rowsOf('4:db:7'), { kind: 'graph' });
  assert(show(fine.map((i) => i.kind)) === show(['constraint', 'element-id', 'graph']), `setup: an id of digits and ':' is read; got ${show(fine)}`);
  let odd = null;
  try { await R0.scan(rowsOf('4:db:a b'), { kind: 'graph' }); } catch (e) { odd = e; }
  assert(odd && /order/.test(odd.message), `an id whose text encodes more than ':' is the scan's error; got ${show(odd && odd.message)}`);
  for (const rule of [R0, R2, R8]) {
    for (const scope of [{ kind: 'concept', key: 'k' }, { kind: 'node', key: 'k' }, null]) {
      let refused = null;
      try { await rule.scan(async () => [], scope); } catch (e) { refused = e; }
      assert(refused && /whole graph/.test(refused.message), `${rule.name} over ${show(scope)} throws; got ${show(refused && refused.message)}`);
    }
  }
});

// ── R2 ──

/** Two nodes of a graph with keys, and `n` links of `type` between them: [from, to]. */
function linked(t, type, n = 1) {
  const a = t.add(['NostrEvent', 'TapestryNode'], { uuid: key() });
  const b = t.add(['NostrEvent', 'TapestryNode'], { uuid: key() });
  for (let i = 0; i < n; i++) t.link(a, type, b);
  return [a, b];
}
const typeSubject = (type) => ({ kind: 'type', key: encodeURIComponent(type) });

test('CB20: R2 on a clean graph finds nothing, and judges one item per type in use', async () => {
  const d = ok(await call(toy().s, { scope: 'graph', rules: 'r2' }), 'r2');
  assert(show(d.rules) === show(['r2']) && d.violations.length === 0 && d.found === 0, `nothing found; got ${show(d.violations)}`);
  // HAS_ELEMENT, HAS_TAG, IS_A_SUPERSET_OF and IS_THE_CONCEPT_FOR.
  assert(d.judged === 4 && d.notJudged.length === 0, `four types judged; got ${show([d.judged, d.notJudged])}`);
});

test('CB21: R2 finds a type in use that nothing declares, with the count of its links and two of them at most', async () => {
  const t = toy();
  const [a, b] = linked(t, 'LIKES', 3);
  const d = ok(await call(t.s, { scope: 'graph', rules: 'r2' }), 'three links of LIKES');
  const f = of(d, 'r2');
  assert(f.length === 1 && d.found === 1 && f[0].code === 'not-declared' && show(f[0].subject) === show(typeSubject('LIKES')), `one not-declared finding about LIKES; got ${show(f.map((x) => [x.code, x.subject]))}`);
  assert(/^r2:type=LIKES:[0-9a-f]{12}$/.test(f[0].id) && X().parseId(f[0].id).rule === 'r2', `its id; got ${f[0].id}`);
  assert(f[0].node === null && f[0].fix === null && f[0].choice && /declare/i.test(f[0].choice.wayOn) && f[0].choice.wayOn.includes(HANDLE), `no node, no fix, and a way on that names ρ's concept; got ${show(f[0])}`);
  const m = f[0].message;
  assert(/\b3 links\b/.test(m) && m.includes('LIKES') && m.includes(HANDLE), `the message gives the count, the type and ρ's concept; got ${show(m)}`);
  assert(m.includes(`Links of it: ${a.props.tapestryKey} to ${b.props.tapestryKey}; ${a.props.tapestryKey} to ${b.props.tapestryKey}.`), `the message names two links by their ends' keys, from then to; got ${show(m)}`);
  assert(!/writes it|written by/i.test(m), `LIKES isn't one the software writes; got ${show(m)}`);
  assert(d.judged === 5, `five types judged; got ${d.judged}`);

  // Two links at most are named: three links from three nodes give two of them.
  const many = toy();
  const to = many.add(['NostrEvent', 'TapestryNode'], { uuid: key() });
  const froms = [0, 1, 2].map(() => { const n = many.add(['NostrEvent', 'TapestryNode'], { uuid: key() }); many.link(n, 'LIKES', to); return n.props.tapestryKey; });
  const named = of(ok(await call(many.s, { scope: 'graph', rules: 'r2' }), 'three froms'), 'r2')[0].message;
  const shown = froms.filter((k) => named.includes(k)).length;
  assert(shown >= 1 && shown <= 2, `one or two links named; got ${shown} in ${show(named)}`);
  const one = toy();
  linked(one, 'LIKES', 1);
  const single = of(ok(await call(one.s, { scope: 'graph', rules: 'r2' }), 'one link'), 'r2')[0].message;
  assert(/\b1 link has\b/.test(single) && /\. A link of it: /.test(single), `one link: "1 link has" and "A link of it"; got ${show(single)}`);
  // A count of a thousand or more is written with a comma.
  const lots = toy();
  linked(lots, 'LIKES', 1000);
  const thousand = of(ok(await call(lots.s, { scope: 'graph', rules: 'r2' }), 'a thousand links'), 'r2')[0].message;
  assert(/^1,000 links have the type LIKES\b/.test(thousand), `"1,000 links"; got ${show(thousand)}`);

  // An end with no key is named by its element id, as R0 names such a node: FOLLOWS between two users, say.
  const users = toy();
  const keyless = (k) => { const n = users.add(['User'], {}); if (k === undefined) delete n.props.tapestryKey; else n.props.tapestryKey = k; return n; };
  const [u, v] = [keyless(undefined), keyless('{}')];
  users.link(u, 'FOLLOWS', v);
  const follows = of(ok(await call(users.s, { scope: 'graph', rules: 'r2' }), 'two keyless ends'), 'r2')[0].message;
  const idOf = (n) => `the node with element id [^ ]*:${n.eid}\\b`;
  assert(new RegExp(`A link of it: ${idOf(u)} to ${idOf(v)}\\.$`).test(follows), `each end by its element id, from then to; got ${show(follows)}`);
});

test('CB22: R2: an element of a set on ρ\'s class thread, 12 sets down at most, whose json names the type, declares it', async () => {
  /** A toy with links of LIKES, and LIKES declared as `where` says. */
  const declared = (where, depth = 1) => {
    const t = toy();
    linked(t, 'LIKES');
    const e = t.typeNode('LIKES', 'LIKES');
    if (where === 'deep') {
      let at = t.superset;
      for (let i = 1; i <= depth; i++) {
        const next = t.add(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: `39999:${TA}:likes-set-${i}`, name: `set ${i}` });
        t.link(at, 'IS_A_SUPERSET_OF', next);
        at = next;
      }
      t.link(at, 'HAS_ELEMENT', e);
    }
    if (where === 'other') t.link(t.otherSuper, 'HAS_ELEMENT', e);
    if (where === 'word-only') {
      const rel = t.s.rels.find((r) => r.type === 'HAS_TAG' && r.from === e.eid);
      t.s.nodes.find((n) => n.eid === rel.to).props.value = JSON.stringify({ word: { slug: 'LIKES', wordTypes: ['word'] } });
      t.link(t.superset, 'HAS_ELEMENT', e);
    }
    return t.s;
  };
  for (const [where, depth, found] of [['deep', 1, []], ['deep', 3, []], ['deep', 12, []], ['deep', 13, ['not-declared']], ['loose', 0, ['not-declared']], ['other', 0, ['not-declared']], ['word-only', 0, ['not-declared']]]) {
    const d = ok(await call(declared(where, depth), { scope: 'graph', rules: 'r2' }), `${where} ${depth}`);
    assert(show(of(d, 'r2').map((v) => v.code)) === show(found), `LIKES declared ${where}${depth ? ` ${depth} sets down` : ''}: ${show(found)}; got ${show(d.violations.map((v) => [v.code, v.subject]))}`);
  }
});

test('CB23: R2 lets no type pass for its maker: the software\'s eleven are findings, each naming what writes it', async () => {
  const ELEVEN = {
    INHERITS_FROM: /import nostr/, FOLLOWS: /trust pipeline/, MUTES: /trust pipeline/, REPORTS: /trust pipeline/, TAGS: /tagging-edges/,
    PROVIDED_THE_TEMPLATE_FOR: /copy-node/, IMPORT: /merge-nodes/, SUPERCEDES: /merge-nodes/, SPECIFIC_INSTANCE: /cards/, WOT_METRICS_CARDS: /cards/, SERVES: /goals/,
  };
  const t = toy();
  // constructor and toString are names every object inherits; neither is one of the eleven.
  for (const type of [...Object.keys(ELEVEN), 'OTHER_ONE', 'constructor', 'toString']) linked(t, type);
  const d = ok(await call(t.s, { scope: 'graph', rules: 'r2' }), 'the eleven');
  const f = of(d, 'r2');
  assert(f.length === 14 && f.every((x) => x.code === 'not-declared'), `fourteen not-declared findings; got ${show(f.map((x) => [x.code, x.subject.key]))}`);
  for (const [type, maker] of Object.entries(ELEVEN)) {
    const m = (f.find((x) => x.subject.key === type) || {}).message || '';
    assert(maker.test(m) && /writes it/.test(m), `${type}: the message names what writes it; got ${show(m)}`);
  }
  for (const other of ['OTHER_ONE', 'constructor', 'toString']) {
    const m = f.find((x) => x.subject.key === other).message;
    assert(!/writes it/.test(m), `${other}, of no known maker, names none; got ${show(m)}`);
  }
  // Declared like any other type, one of the eleven holds.
  const tags = toy();
  linked(tags, 'TAGS');
  tags.link(tags.superset, 'HAS_ELEMENT', tags.typeNode('TAGS', 'TAGS'));
  const held = ok(await call(tags.s, { scope: 'graph', rules: 'r2' }), 'TAGS declared');
  assert(held.violations.length === 0, `TAGS declared holds; got ${show(held.violations)}`);
});

test('CB24: R2 with ρ\'s concept missing: every type in use is a finding, and the message says why', async () => {
  // A header with ConceptHeader and without TapestryNode isn't seen, as R8's message says.
  for (const more of [{ concept: false }, { headerLabel: false }, { headerNode: false }]) {
    const t = toy(more);
    const used = [...new Set(t.s.rels.map((r) => r.type))].sort();
    const d = ok(await call(t.s, { scope: 'graph', rules: 'r2' }), show(more));
    const f = of(d, 'r2');
    assert(show(f.map((x) => x.subject.key)) === show(used) && f.every((x) => x.code === 'not-declared'), `${show(more)}: each type in use, ${show(used)}; got ${show(f.map((x) => [x.code, x.subject.key]))}`);
    assert(f.every((x) => x.message.includes(HANDLE) && /declares no type/.test(x.message)), `each message names ρ's concept and says the graph declares no type; got ${show(f[0].message)}`);
    // There is no concept to declare a type in: the way on is to install the firmware again, as R8's is.
    assert(f.every((x) => /Install the firmware again \(lifecycle seed-firmware\)/.test(x.choice.wayOn) && !/as an element of a set|take its links out/.test(x.choice.wayOn) && !/declare the type|take its links out/.test(x.choice.why)), `the way on is to install the firmware again, with no choice between declaring and taking out; got ${show(f[0].choice)}`);
  }
});

test('CB25: R2\'s items come in the order of their subject\'s text, in one call and page by page', async () => {
  const t = toy();
  const odd = ['BACK_TICK', 'BACK`TICK', 'A B', 'Z:1+2', 'zeta', 'Ä'];
  for (const type of odd) linked(t, type, 2);
  const once = ok(await call(t.s, { scope: 'graph', rules: 'r2' }), 'odd names');
  const f = of(once, 'r2');
  const want = odd.map(encodeURIComponent).sort();
  assert(show(f.map((x) => x.subject.key)) === show(want), `by the subject's text: ${show(want)}; got ${show(f.map((x) => x.subject.key))}`);
  assert(show(want.map(decodeURIComponent)) !== show([...odd].sort()) && want.indexOf('BACK%60TICK') < want.indexOf('BACK_TICK'), 'setup: the encoded order isn\'t the names\' order');
  assert(f.every((x) => /\b2 links have\b/.test(x.message)), `each counted, whatever its name holds; got ${show(f.map((x) => x.message))}`);
  assert(f.every((x) => X().parseId(x.id).rule === 'r2'), 'each id parses');
  const paged = await pages(t.s, { scope: 'graph', rules: 'r2', limit: '1' });
  assert(show(paged.flatMap((p) => p.violations.map((v) => v.id))) === show(f.map((x) => x.id)), `pages of 1 give the one call's findings, in its order; got ${show(paged.flatMap((p) => p.violations.map((v) => v.subject.key)))}`);
  const last = paged[paged.length - 1];
  assert(last.found === once.found && last.judged === once.judged, `the last page has the totals; got ${show([last.found, last.judged])}`);
  // Read by read inside one call: the scan asked for two at a time gives what one read gives.
  const R2 = B().RULES.find((r) => r.name === 'r2').rule;
  const small = await X().walk(readerOf(t.s), { kind: 'graph' }, [R2], { limit: 200, bounds: { read: 2, items: 1000, ms: 60000 }, order: (rs) => rs });
  assert(show(small.page.map((x) => x.id)) === show(f.map((x) => x.id)) && small.judged === once.judged, `two at a time; got ${show(small.page.map((x) => x.id))}`);
});

test('CB26: R2 reads a json tag held in the LMDB store; a store that throws leaves an undeclared type unjudged', async () => {
  const store = require(path.join(ROOT, 'src/lib/tapestry-store'));
  const get = store.get;
  /**
   * A toy with a link of LIKES, declared by an element whose json is held in the store. The element has a second tag,
   * not a json one, whose value is a reference the store throws on: only the json tag is read.
   */
  const held = () => {
    const t = toy();
    linked(t, 'LIKES');
    const e = t.typeNode('LIKES', 'LIKES');
    t.link(t.superset, 'HAS_ELEMENT', e);
    const tag = jsonTag(t.s, 'likes');
    const json = JSON.parse(tag.props.value);
    tag.props.value = `lmdb:${tag.props.tapestryKey}`;
    t.link(e, 'HAS_TAG', t.add(['NostrEventTag', 'TapestryNode'], { uuid: key(), type: 'd', value: 'lmdb:not-json' }));
    return { t, tag, json };
  };
  const storeOf = (answer) => (k) => {
    if (k === 'not-json') throw new Error('only a json tag is read');
    return answer(k);
  };
  try {
    for (const as of ['object', 'text']) {
      const { t, tag, json } = held();
      // HATES, which nothing declares, is a finding: no element's json went unread.
      linked(t, 'HATES');
      store.get = storeOf((k) => (k === tag.props.tapestryKey ? { updatedAt: 1, data: as === 'object' ? json : JSON.stringify(json) } : null));
      const d = ok(await call(t.s, { scope: 'graph', rules: 'r2' }), as);
      assert(show(d.violations.map((v) => [v.code, v.subject.key])) === show([['not-declared', 'HATES']]) && d.notJudged.length === 0 && d.judged === 6, `${as} in the store: LIKES holds, HATES is found; got ${show([d.violations, d.judged, d.notJudged])}`);
    }
    const { t } = held();
    store.get = () => { throw new Error('the store is unreadable'); };
    const d = ok(await call(t.s, { scope: 'graph', rules: 'r2' }), 'a store that throws');
    assert(d.violations.length === 0 && show(d.notJudged) === show([{ rule: 'r2', why: 'json-unreadable', count: 1 }]) && d.judged === 4, `LIKES unjudged, the four declared types judged; got ${show([d.violations, d.judged, d.notJudged])}`);
    // A store with no entry for the declaring element: the element may declare LIKES, so LIKES is unjudged too.
    const lost = held();
    store.get = storeOf(() => null);
    const gone = ok(await call(lost.t.s, { scope: 'graph', rules: 'r2' }), 'a store with no entry');
    assert(gone.violations.length === 0 && show(gone.notJudged) === show([{ rule: 'r2', why: 'json-unreadable', count: 1 }]) && gone.judged === 4, `no entry: LIKES unjudged, json-unreadable; got ${show([gone.violations, gone.judged, gone.notJudged])}`);
  } finally {
    store.get = get;
  }
});

test('CB27: R2 can\'t run with no assistant key, or no address for ρ, and notRun says why', async () => {
  const r2 = B().RULES.find((r) => r.name === 'r2');
  const before = r2.rule.handle;
  r2.rule.handle = () => null;
  try {
    const d = ok(await call(toy().s, { scope: 'graph' }), 'no key');
    assert(/^cannot-run: /.test(whyOf(d).r2) && /assistant/.test(whyOf(d).r2), `r2 cannot-run, naming the assistant's key; got ${show(whyOf(d).r2)}`);
    assert(show(d.rules) === show(['r0', 'r8']), `r0 and r8 still ran; got ${show(d.rules)}`);
    // violations reads the address through the rule's own handle, the one a suite replaces.
    const out = await r2.rule.violations([{ kind: 'type', type: 'LIKES' }], readerOf(toy().s));
    assert(show(out.map((x) => [x.unjudged, x.code])) === show([[true, 'no-address']]), `handle replaced: no-address, unjudged; got ${show(out)}`);
  } finally {
    r2.rule.handle = before;
  }
  const C = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
  const firmwareUuid = C.firmwareUuid;
  C.firmwareUuid = () => null;
  try {
    const d = ok(await call(toy().s, { scope: 'graph' }), 'no address');
    assert(/^cannot-run: /.test(whyOf(d).r2) && /^cannot-run: /.test(whyOf(d).r8) && show(d.rules) === show(['r0']), `r2 and r8 cannot-run; got ${show(d.notRun.slice(0, 9))}`);
    // Behind canRun, a call with no address leaves each type unjudged.
    const R2 = r2.rule;
    const out = await R2.violations([{ kind: 'type', type: 'LIKES' }], readerOf(toy().s));
    assert(show(out.map((x) => [x.unjudged, x.code])) === show([[true, 'no-address']]), `no-address, unjudged; got ${show(out)}`);
  } finally {
    C.firmwareUuid = firmwareUuid;
  }
});

test('CB28: R2: a type the database lists that no link has gives no finding', async () => {
  const t = toy();
  const base = readerOf(t.s);
  const read = async (q, p) => {
    const rows = await base(q, p);
    return /db\.relationshipTypes/.test(q) ? [...rows, { key: 'GONE' }] : rows;
  };
  const R2 = B().RULES.find((r) => r.name === 'r2').rule;
  const walked = await X().walk(read, { kind: 'graph' }, [R2], { limit: 10, order: (rs) => rs });
  assert(walked.page.length === 0 && walked.judged === 5 && walked.notJudged.length === 0, `GONE judged, with no finding; got ${show([walked.page, walked.judged])}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
