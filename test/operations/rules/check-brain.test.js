'use strict';
/**
 * rules check-brain: the firmware's rules, in their own folder — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/57-check-brain-runs-r0-and-r8.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0057-check-brain-runs-r0-and-r8.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/57-check-brain-runs-r0-and-r8.test-plan.md
 *   R2:    engineering-team/stories/graph-operations-first-slice/58-check-brain-runs-r2.md, ADR 0058, and its test plan
 *   R1:    engineering-team/stories/graph-operations-first-slice/59-check-brain-runs-r1.md, ADR 0059, and its test plan
 *   R3-R6: engineering-team/stories/graph-operations-first-slice/61-check-brain-runs-r3-r5-r6.md, ADR 0061, and its test plan
 *   R4-R9: engineering-team/stories/graph-operations-first-slice/62-check-brain-runs-r4-r7-r9.md, ADR 0062, and its test plan
 *   Kept:  engineering-team/stories/graph-operations-first-slice/60-check-brain-runs-two-kept-entries.md, ADR 0060, and its
 *          test plan
 *   Links: engineering-team/stories/graph-operations-first-slice/63-check-brain-runs-tapestry-links.md, ADR 0063, and its
 *          test plan
 *   Seed:  engineering-team/stories/graph-operations-first-slice/64-check-brain-seed-firmware-texts.md, ADR 0064, and its
 *          test plan
 *
 * Stack-free. The operation runs in this process through callOperation, with src/operations/graph.js's read replaced
 * by test/helpers/cypherEngine.js over a graph built here; SHOW CONSTRAINTS, which the engine doesn't run, answers the
 * rows each test gives. The toy graphs restate the firmware engine's cases for R0 and R8: a graph with no node breaks
 * R0; R8 holds when π is an element of a set on ρ's class thread, at any depth, and breaks otherwise; R2 breaks for
 * each type on a link that no element of a set on ρ's class thread declares; R1 breaks for each node that is an element of
 * no set on any concept's class thread.
 *
 *   CB1  the registry: 15 rules, in order, each with its id, name and sentence
 *   CB2  over the whole graph it runs R0 to R9 and the three kept entries, and names R10 and R11 not-built, in order;
 *        complete is false;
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
 *   CB9  a concept's or a node's scope: the firmware's rules built can't run there, and say why
 *   CB10 rules names some: the rest are not-asked; naming one not built runs nothing; an unknown name is refused
 *   CB11 the cursor: pages give one call's findings and counts; read by read inside a call too, a full read followed
 *        by one more; its fingerprint; a place changed by hand, a cursor from before tapestry-link-names-a-node was built, another rules list's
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
 *   CB23 R2 lets no type pass for its maker: the software's fourteen are findings, each naming what writes it
 *   CB24 R2 with ρ's concept missing, or its header without ConceptHeader or TapestryNode: every type in use is a
 *        finding, says why, and gives the firmware's install as the way on
 *   CB25 R2's items come in the order of their subject's text, in one call and page by page, whatever the names hold
 *   CB26 R2 reads a json tag held in the LMDB store, and no other tag; a store that throws, or has no entry for the
 *        json, leaves an undeclared type unjudged
 *   CB27 R2 can't run with no assistant key, or no address for ρ; notRun says why
 *   CB28 R2: a type the database lists that no link has gives no finding
 *   CB29 R1 on the kernel toy finds nothing, judges each node but its tags, and lists no change entry
 *   CB30 R1: a node no concept's class thread reaches, 12 sets down at most, is no-concept; the concept and the first
 *        set below it need no label
 *   CB31 R1: a node word alone reaches is only-word; word is found at firmwareUuid('word'); with no concept there (its
 *        header gone, without its link or without TapestryNode, or at another address), R1 can't run and says to
 *        install the firmware again
 *   CB32 R1 counts what it doesn't judge, by kind, once a check: no key, person nodes, placeholders, the trust
 *        pipeline's nodes; tags and change entries are neither listed nor counted; the scan alone lists none of them,
 *        and it, the counts and the tags and change entries cover every node once
 *   CB33 R1's way on fits the node: a structural node, one of firmware's own, another author's node, this instance's
 *        own; each case has its own text
 *   CB34 R1's items come in the order of their keys, in one call, page by page and read by read
 *   CB35 R1 can't run with no address for word; notRun says why
 *   CB36 the walk's countLeftOut: a rule without one answers as before, and rules check's rules have none; its counts
 *        add to what violations marked; a page that fills inside a subject counts nothing
 *   CB37 R1 lists a key two nodes share once and leaves it unjudged, key-shared, in one read and in reads of 1
 * Story 60 (ADR 0060), the two kept entries:
 *   CB38 word-types is the old rule: rules check's findings, ids, fixes and counts, over the graph, a concept and a node
 *   CB39 word-types: a shared key is key-shared and not handed on; the nodes it can't list are no-key, once a check
 *   CB40 enumerated-value-allowed reads a value as its guard does, on the guard's own cases; its findings and ways on
 *   CB41 enumerated-value-allowed's scan: the elements of each enumerated concept, by key, over each scope; each page
 *        by the cheaper of its two reads, cut by LIMIT
 *   CB42 enumerated-value-allowed's unjudged kinds, key-shared and no-key
 *   CB43 the guard's check, with and without its two new options
 * Story 61 (ADR 0061), R3, R5 and R6, on the firmware engine's 16-node kernel and its cases:
 *   CB44 R3: a concept with an instance outside κ is not-a-concept; one with none holds; 12 sets down counts, 13 doesn't
 *   CB45 R5: no-superset, many-supersets (two links to one node are one superset), superset-not-in-superset-concept
 *        and not-a-set, each the engine's case; two codes on one node; its three kinds of item, each listed once
 *   CB46 R6: a node an ε or π link starts at that isn't a set is not-a-set; 12 sets down holds, 13 doesn't; it runs
 *        with no concept in the graph
 *   CB47 the way on of each, by node: firmware's own, another author's, a set or superset, the instance's own
 *   CB48 what they judge and count: tags and change entries neither; no-key once a node; placeholders, person nodes
 *        and card sets judged; a shared key once, key-shared
 *   CB49 their items by key, in one call, page by page and read by read; the scan alone, from a key, inclusive or not
 *   CB50 R5 on a fresh install's shape: each superset left under set's superset is a finding, with the install's way on
 *   CB51 R3 and R5 can't run without κ, R5 without σ, and say why; R6 needs neither; no address behind canRun is
 *        no-address
 *   CB52 R6 reads down from the sets while every ε and π link starts at one, from the links otherwise; both list the
 *        same keys and count the same
 * Story 62 (ADR 0062), R4, R7 and R9, on the same kernel and the engine's cases:
 *   CB53 R4: a node of two sorts or three is two-sorts, naming them in the engine's order; 12 sets down counts, 13 doesn't
 *   CB54 R7: not-validated, not-an-intension and validates-many, each the engine's case; two links from one intension
 *        to one concept hold; two intensions for one concept are validated-many (ADR 0062 Amendment 1)
 *   CB55 R9: with τ above σ's superset, nothing; without, each superset; a set outside τ; a π target that isn't a set
 *        holds; 12 sets down counts as a set, 13 doesn't
 *   CB56 what they judge and count: tags and change entries neither; no-key once; placeholders judged; a shared key once
 *   CB57 their items by key, in one call, page by page and read by read; the scan alone, from a key
 *   CB58 the way on of each code, by node: firmware's own, another author's, a concept header, a JSON schema or a set,
 *        the instance's own
 *   CB59 R4 and R7 can't run without κ, ρ or ν; R9's gate, no-set-concept, and its cannot-run; behind canRun, no-address
 *   CB60 a diamond ladder of sets: the same findings as a chain, and the sets above each node read once
 *   CB61 tapestry-link-names-a-node: every keyed node by key over the graph, in pages and read by read; a concept's
 *        header and elements, 12 sets down; a node with no read
 *   CB62 what it reads (the instance's own JSON, the sections kept beside any node, lmdb: values) and what is dead
 *   CB63 its finding: one a node, its id, its message, 20 links named, and the way on of each kind of node
 *   CB64 key-shared, unreadable-json, and no-key once a check for the nodes it can't list that hold text
 *   CB65 its reads stay bounded: no link, no lookup; 1,000 keys a lookup; concepts read for a finding only
 * Story 64 (ADR 0064), what each form of lifecycle seed-firmware puts back:
 *   CB66 each way on and cannot-run reason that names lifecycle seed-firmware names the form that mends its case (a
 *        plain run, --take naming the node, --takeAll), or says no run does; none says "install the firmware again"
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const G = require('../../helpers/graphFake');
const E = require('../../helpers/cypherEngine');
const OC = require('../../helpers/operationsCatalog');
const IFG = require('../../helpers/installedFirmwareGraph');

const { ROOT, assert, show, TA, HANDLE } = S;
const { test: suiteTest, run: runSuite } = S.makeSuite('operations: rules check-brain runs the firmware\'s rules');
/** Each test starts with the reader loaded from a list naming firmware's nodes (story graph-operations-first-slice #110). */
const test = (name, fn) => suiteTest(name, async (...a) => { await listed(); return fn(...a); });

/**
 * The test TA goes in TA_PUBKEY only while the suite runs, and back out as the suite found it. The LMDB store's get
 * throws while the suite runs, unless a test puts its own over it: this process sets no TAPESTRY_LMDB_PATH, so a read of
 * the real store would open the home folder's.
 */
async function run(...args) {
  const hadTa = Object.prototype.hasOwnProperty.call(process.env, 'TA_PUBKEY');
  const savedTa = process.env.TA_PUBKEY;
  const store = require(path.join(ROOT, 'src/lib/tapestry-store'));
  const get = store.get;
  process.env.TA_PUBKEY = TA;
  store.get = () => { throw new Error('the LMDB store was read: stub the store in this test'); };
  try {
    return await runSuite(...args);
  } finally {
    store.get = get;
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
const BUILT = ['r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'r9', 'tapestry-link-names-a-node', 'enumerated-value-allowed', 'word-types-hold-concept-keys'];
/** The firmware's rules built, which judge the whole graph only. */
const FIRMWARE_BUILT = ['r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'r9'];
/** The kept entries built, which run over any scope. */
const KEPT_BUILT = ['tapestry-link-names-a-node', 'enumerated-value-allowed', 'word-types-hold-concept-keys'];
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
 * `supersetLabel` false leaves its superset without the label Superset. Word's header, at firmwareUuid('word'),
 * IS_THE_CONCEPT_FOR its superset, so R1 can run; neither is an element of a set.
 */
function toy({ pi = 'subset', concept = true, headerLabel = true, headerNode = true, supersetLabel = true } = {}) {
  const s = G.emptyState();
  // Each node has a letter (created_at), as firmware's have: a NostrEvent without one is a placeholder, which R1 leaves out.
  const add = (labels, props) => { const n = { eid: s.nextEid++, labels, props: { tapestryKey: key(), created_at: 1796400000, ...props } }; s.nodes.push(n); return n; };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  const typeNode = (slug, alias) => {
    const e = add(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: `39999:${TA}:${slug.toLowerCase()}`, name: slug.toLowerCase().replace(/_/g, ' ') });
    const t = add(['NostrEventTag', 'TapestryNode'], { uuid: key(), type: 'json', value: JSON.stringify({ word: { slug, wordTypes: ['word', 'relationshipType'] }, relationshipType: { slug, alias } }) });
    link(e, 'HAS_TAG', t);
    return e;
  };
  const word = add(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: `39998:${TA}:word`, name: 'word' });
  link(word, 'IS_THE_CONCEPT_FOR', add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: `39999:${TA}:word-superset`, name: 'words' }));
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

/**
 * Firmware's own nodes, as the installed-firmware list names them (story graph-operations-first-slice #110: the helpers
 * read the list, not the files). The addresses come once from the firmware folder's target, so the toy graphs here keep
 * the firmware they had before the list: its nodes, without the relationship letters. fwElements() → Map address → file.
 */
let fwTarget = null;
function target() {
  if (!fwTarget) {
    const F = require(path.join(ROOT, 'src/api/normalize/firmware.js'));
    fwTarget = require(path.join(ROOT, 'src/firmware/target.js')).buildTarget({ dir: F.firmwareDir(), ta: TA });
  }
  return fwTarget;
}
const fwNodes = () => target().nodes.filter((n) => n && !n.letter && typeof n.address === 'string').map((n) => n.address);
const fwElements = () => new Map(target().nodes.filter((n) => n && n.role === 'element' && typeof n.address === 'string' && typeof n.file === 'string').map((n) => [n.address, n.file]));

/**
 * A copy of `state` whose installed-firmware list names fwNodes(): a list already there (the harness's, naming the
 * kernel's headers) goes first, with its tags and links, since addList keeps a list it finds.
 */
function withFwList(state) {
  const copy = JSON.parse(JSON.stringify(state));
  const at = `39999:${TA}:${IFG.INSTALLED_D}`;
  const gone = new Set(copy.nodes.filter((n) => n.props && n.props.uuid === at && !n.labels.includes('NostrEventTag')).map((n) => n.eid));
  for (const r of copy.rels) if (r.type === 'HAS_TAG' && gone.has(r.from)) gone.add(r.to);
  copy.nodes = copy.nodes.filter((n) => !gone.has(n.eid));
  copy.rels = copy.rels.filter((r) => !gone.has(r.from) && !gone.has(r.to));
  copy.nextEid = undefined;
  IFG.addList(copy, { ta: TA, nodes: fwNodes() });
  return copy;
}

/** The reader's read of the list's stamp alone. */
const isStamp = (q) => /\{type: 'json'\}\)\s+RETURN n\.installed AS installed\s*$/.test(String(q));

/**
 * The reader, loaded afresh over `state` with that list beside it: a copy of the state gains the list, so the operation
 * itself reads the state as the test built it. callOperation's own load then finds the snapshot fresh, once its read of
 * the list's stamp (ADR graph-operations-first-slice/0080, Amendment 1) answers from the copy: → that copy's reader.
 */
async function listed(state = G.emptyState()) {
  const copy = withFwList(state);
  const R = require(path.join(ROOT, 'src/lib/installedFirmware.js'));
  R.invalidate();
  const list = readerOf(copy, []);
  await R.ensure(list);
  assert(R.firmwareState() === 'listed', `setup: the reader reads the list; got ${R.firmwareState()}`);
  return list;
}

const op = () => OPS().findOperation('rules', 'check-brain');

/** One call of the operation, as a route makes it: the raw query, checked, then run over `state`. → { status, data, body, sent } */
async function call(state, query, { constraints, caller = 'admin', name = 'check-brain' } = {}) {
  const o = OPS().findOperation('rules', name);
  assert(o, `rules ${name} is in the catalog`);
  const list = await listed(state);
  const read = readerOf(state, constraints);
  const g = graph();
  const before = g.read;
  g.read = (q, params) => (isStamp(q) ? list(q, params) : read(q, params));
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
/**
 * Story 64: each text that sends the owner to lifecycle seed-firmware, by the kind of case it is about, as the tests
 * that make the case meet it. CB66 reads them, and pins the form of the command each names.
 */
const SEED_WAYS = new Map();
const seen = (kind, text) => { if (!SEED_WAYS.has(kind)) SEED_WAYS.set(kind, text); return text; };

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
  assert(show(rules.filter((r) => r.rule).map((r) => r.name)) === show(BUILT), `R0 to R9 and the three kept entries alone are built; got ${show(rules.filter((r) => r.rule).map((r) => r.name))}`);
});

test('CB2: over the whole graph it runs R0 to R9 and the three kept entries, names R10 and R11 not-built in order, and isn\'t complete', async () => {
  const walker = X();
  const realWalk = walker.walk;
  let order;
  walker.walk = (read, scope, rules, opts) => { order = opts && opts.order; return realWalk(read, scope, rules, opts); };
  let d;
  try {
    const t = kernel16();
    withConcept(t, 'word');
    withTau(t);
    d = ok(await call(t.s, { scope: 'graph' }), 'a check');
  } finally {
    walker.walk = realWalk;
  }
  // The walk's own order would put r10 before r9, from the old rulebook's files; the command passes the list's.
  const standIns = ['r9', 'r10'].map((name) => ({ name }));
  assert(typeof order === 'function' && show(order(standIns).map((r) => r.name)) === show(['r9', 'r10']), `the walk is given the list's order; got ${show(order && order(standIns).map((r) => r.name))}`);
  assert(show(d.rules) === show(BUILT), `it ran r0 to r9 and the three kept entries; got ${show(d.rules)}`);
  assert(show(d.notRun) === show(B().RULES.filter((r) => !BUILT.includes(r.name)).map((r) => ({ id: r.id, name: r.name, why: 'not-built' }))), `r10 and r11, in order, not-built; got ${show(d.notRun)}`);
  assert(show(d.notRun.map((x) => x.name)) === show(['r10', 'r11']), `notRun names r10 and r11 alone; got ${show(d.notRun)}`);
  assert(d.complete === false && d.cursor === null && d.stopped === null, `not complete, with no cursor; got ${show([d.complete, d.cursor, d.stopped])}`);
  assert(show(d.scope) === show({ kind: 'graph' }) && Array.isArray(d.notJudged) && d.notJudged.every((n) => n.rule === 'word-types-hold-concept-keys' && n.why === 'no-json'), `its scope, and notJudged only the nodes word-types finds no json on; got ${show([d.scope, d.notJudged])}`);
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
  if (empty.violations.length) seen('r0 no-node', empty.violations[0].choice.wayOn);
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
    seen(`r8 ${code}`, f[0].choice.wayOn);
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
    assert(show(d.rules) === show(['r0', 'r1', 'r2', 'r6', ...KEPT_BUILT]), `r0, r1, r2, r6 and the kept two still ran; got ${show(d.rules)}`);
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

test('CB9: over a concept or a node, the firmware\'s rules can\'t run, and say why; the three kept entries run', async () => {
  const t = toy();
  const header = t.s.nodes.find((n) => n.props.uuid === HANDLE).props.tapestryKey;
  const node = t.s.nodes.find((n) => n.props.uuid === `39999:${TA}:class_thread_propagation`).props.tapestryKey;
  for (const scope of [header, node]) {
    const d = ok(await call(t.s, { scope }), scope);
    assert(show(d.rules) === show(KEPT_BUILT) && d.violations.length === 0, `the three kept entries ran, and found nothing; got ${show([d.rules, d.violations])}`);
    for (const n of FIRMWARE_BUILT) assert(/^cannot-run: .*whole graph/.test(whyOf(d)[n]), `${n} says it judges the whole graph; got ${show(whyOf(d)[n])}`);
    assert(d.notRun.length === 12 && d.complete === false, `the 12 others in notRun; got ${d.notRun.length}`);
  }
});

test('CB10: rules names some; the rest are not-asked; one not built runs nothing; an unknown name is refused', async () => {
  const s = toy().s;
  const one = ok(await call(s, { scope: 'graph', rules: 'r8' }), 'r8 alone');
  assert(show(one.rules) === show(['r8']) && whyOf(one).r0 === 'not-asked' && whyOf(one).r10 === 'not-built', `r0 not-asked, r10 not-built; got ${show(one.notRun)}`);
  assert(show(one.notRun.map((x) => x.name)) === show(NAMES.filter((n) => n !== 'r8')), 'notRun keeps the registry\'s order');
  const unbuilt = ok(await call(s, { scope: 'graph', rules: ['r10', 'r11'] }), 'two not built');
  assert(unbuilt.rules.length === 0 && whyOf(unbuilt).r10 === 'not-built' && whyOf(unbuilt).r11 === 'not-built' && whyOf(unbuilt)['tapestry-link-names-a-node'] === 'not-asked' && whyOf(unbuilt).r0 === 'not-asked' && whyOf(unbuilt)['word-types-hold-concept-keys'] === 'not-asked', `nothing ran; got ${show(unbuilt.notRun)}`);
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
  // π not declared breaks R2 too: links of IS_A_SUPERSET_OF are in use. R1 finds the three headers, the three
  // supersets and the set, which no concept reaches in this toy, and counts the seven nodes with no key.
  assert(whole.found === 17 && whole.violations.length === 17 && whole.cursor === null, `the rule, seven nodes, seven unreached, π's type and π; got ${show([whole.found, whole.violations.length])}`);
  assert(show(whole.violations.map((v) => v.rule)) === show([...Array(8).fill('r0'), ...Array(7).fill('r1'), 'r2', 'r8']), `r0's findings, then r1's, r2's and r8's; got ${show(whole.violations.map((v) => v.rule))}`);
  assert(show(whole.notJudged) === show([{ rule: 'r1', why: 'no-key', count: 7 }]), `r1 counts the seven nodes with no key; got ${show(whole.notJudged)}`);
  const all = await pages(t.s, { scope: 'graph', limit: '2' }, { constraints });
  assert(all.length === 9 && all.slice(0, -1).every((p) => p.cursor && p.stopped === 'page-full' && p.complete === false), `nine pages, each full but the last; got ${show(all.map((p) => [p.violations.length, p.stopped]))}`);
  assert(show(all.flatMap((p) => p.violations.map((v) => v.id))) === show(whole.violations.map((v) => v.id)), 'the pages\' findings are the call\'s, in its order');
  const last = all[all.length - 1];
  assert(last.found === whole.found && last.judged === whole.judged && show(last.notRun) === show(whole.notRun) && show(last.notJudged) === show(whole.notJudged), `the last page has the totals; got ${show([last.found, last.judged, last.notJudged])}`);
  assert(all.every((p, i) => i === 0 || p.found >= all[i - 1].found), 'the counts rise page by page');

  // Read by read inside one call: the scan asked for two at a time gives what one read gives.
  const rules = B().RULES.filter((r) => whole.rules.includes(r.name)).map((r) => r.rule);
  const read = readerOf(t.s, constraints);
  const small = await X().walk(read, { kind: 'graph' }, rules, { limit: 200, bounds: { read: 2, items: 1000, ms: 60000 }, order: (rs) => rs });
  assert(show(small.page.map((x) => x.id)) === show(whole.violations.map((v) => v.id)) && small.judged === whole.judged, `two at a time; got ${show(small.page.map((x) => x.id))}`);
  const stopped = await X().walk(read, { kind: 'graph' }, rules, { limit: 200, bounds: { read: 2, items: 3, ms: 60000 }, order: (rs) => rs });
  assert(stopped.stopped === 'item-limit' && stopped.next, `three items and it stops; got ${show(stopped.stopped)}`);
  const rest = await X().walk(read, { kind: 'graph' }, rules, { limit: 200, from: stopped.next, order: (rs) => rs });
  assert(show([...stopped.page, ...rest.page].map((x) => x.id)) === show(whole.violations.map((v) => v.id)) && rest.judged === whole.judged && show(rest.notJudged) === show(whole.notJudged), 'and carried on, the same');
  // A read that comes back full is followed by one more: one item a read, and a read the size of R0's nine items.
  for (const size of [1, 9]) {
    const full = await X().walk(read, { kind: 'graph' }, rules, { limit: 200, bounds: { read: size, items: 1000, ms: 60000 }, order: (rs) => rs });
    assert(show(full.page.map((x) => x.id)) === show(whole.violations.map((v) => v.id)) && full.judged === whole.judged && full.next === null, `${size} a read; got ${show([full.page.length, full.judged, full.stopped])}`);
  }

  const first = all[0];
  // The cursor's fingerprint: the version, the scope and the names asked for.
  const decoded = JSON.parse(Buffer.from(first.cursor, 'base64url').toString('utf8'));
  const reads = require(path.join(ROOT, 'src/operations/reads'));
  assert(decoded[0] === 'rules check-brain' && decoded[1] === reads.scopeOf(['brain-rules-8', 'graph', NAMES]), `the fingerprint; got ${show(decoded.slice(0, 2))}`);
  // A cursor made before R1, R2, the kept entries, R3, R5 and R6, R4, R7 and R9, or tapestry-link-names-a-node were built, whose place is past R2's, is refused:
  // carried on, a rule built since would never run. So is one made before R7's validated-many (ADR 0062 Amendment 1).
  for (const version of ['brain-rules-1', 'brain-rules-2', 'brain-rules-3', 'brain-rules-4', 'brain-rules-5', 'brain-rules-6', 'brain-rules-7']) {
    const before = Buffer.from(JSON.stringify([decoded[0], reads.scopeOf([version, 'graph', NAMES]), { ...decoded[2], at: ['r2', null, null] }])).toString('base64url');
    const old = await call(t.s, { scope: 'graph', limit: '2', cursor: before }, { constraints });
    assert(old.status === 400 && old.body.code === 'invalid-cursor', `a cursor of ${version} is refused; got ${old.status} ${show(old.body).slice(0, 300)}`);
  }
  // A place changed by hand is refused: a rule that doesn't run in this call, no rule, a count below 0, notJudged as text.
  const forged = (change) => { const p = JSON.parse(JSON.stringify(decoded[2])); change(p); return Buffer.from(JSON.stringify([decoded[0], decoded[1], p])).toString('base64url'); };
  const same = await call(t.s, { scope: 'graph', limit: '2', cursor: forged(() => {}) }, { constraints });
  assert(same.status === 200, `setup: the cursor, decoded and made again, is taken; got ${same.status} ${show(same.body).slice(0, 300)}`);
  for (const [what, change] of [['r4', (p) => { p.at[0] = 'r4'; }], ['nope', (p) => { p.at[0] = 'nope'; }], ['judged -1', (p) => { p.judged = -1; }], ['notJudged text', (p) => { p.notJudged = 'none'; }]]) {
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
  for (const n of FIRMWARE_BUILT) assert(!files.includes(n) && !fs.existsSync(path.join(dir, `${n}.js`)), `no ${n}.js among the old rule files`);
  assert(path.relative(dir, path.dirname(require.resolve(path.join(ROOT, 'src/operations/brain-rules')))).startsWith('..'), 'the new folder isn\'t inside the old one');
  // One file of the new folder requires one of the old rulebook's, the old word-types rule, and only when it runs
  // (ADR 0060 Decision 1): taking the old rulebook out moves that rule's file here. Any other require of it fails.
  const brainDir = path.join(ROOT, 'src/operations/brain-rules');
  const OLD_REQUIRE = /require\(\s*[^)]*?(?:\.\.\/rules\b|operations\/rules\b)[^)]*\)/g;
  const joins = fs.readdirSync(brainDir, { recursive: true }).filter((f) => f.endsWith('.js')).flatMap((f) => [...fs.readFileSync(path.join(brainDir, f), 'utf8').matchAll(OLD_REQUIRE)].map((m) => `${f}: ${m[0]}`));
  assert(show(joins) === show(["word-types-hold-concept-keys.js: require('../rules/word-types-hold-concept-keys')"]), `the word-types entry alone requires the old rulebook, and only its rule; got ${show(joins)}`);
  const entryText = fs.readFileSync(path.join(brainDir, 'word-types-hold-concept-keys.js'), 'utf8');
  assert(/=>\s*require\('\.\.\/rules\/word-types-hold-concept-keys'\)/.test(entryText), 'it requires the old rule inside a function');
  // Required in a fresh process, the folder loads nothing of the old rulebook.
  const { spawnSync } = require('child_process');
  const probe = spawnSync(process.execPath, ['-e', `const B = require(${JSON.stringify(brainDir)}); const old = Object.keys(require.cache).filter((k) => k.includes(${JSON.stringify(`${path.sep}src${path.sep}operations${path.sep}rules${path.sep}`)})); process.stdout.write(JSON.stringify({ rules: B.RULES.length, old }));`], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
  const fresh = (() => { try { return JSON.parse(probe.stdout); } catch { return null; } })();
  assert(fresh && fresh.rules === 15 && fresh.old.length === 0, `a fresh process that requires the folder loads nothing of src/operations/rules/; got ${show(fresh)} ${String(probe.stderr).slice(-300)}`);
  // Run, in a fresh process, each built rule's canRun, its scan over each scope, its count and its violations of what the
  // scan listed, over enumToy's graph on the fake engine, with one bad value, so each rule reaches each of its functions:
  // of the old rulebook, only word-types' lazy load of its rule is loaded, and what that rule loads itself,
  // rules/index.js, and nothing of catalog/rules/, the walk the folder's rules are run by. The other eight run in a
  // process of their own and load none of either. A require that reaches the old rulebook any other way, by any path,
  // fails here.
  const runDir = S.tmp('check-brain-cb13-');
  const toy = enumToy();
  const toyBad = toy.bot('bad', { project: 'Loom' }).props.tapestryKey;
  toy.bot('good', { project: ref(toy.loom) });
  // A dead link, which tapestry-link-names-a-node finds; its project is allowed.
  toy.bot('linked', { project: ref(toy.loom), notes: '[gone](tapestry:00000000-0000-4000-8000-0000000000aa)' });
  const toyFile = path.join(runDir, 'graph.json');
  G.writeState(toyFile, toy.s);
  const script = path.join(runDir, 'run-rules.js');
  fs.writeFileSync(script, `'use strict';
const B = require(${JSON.stringify(brainDir)});
const OPS = ${JSON.stringify(`${path.sep}src${path.sep}operations${path.sep}`)};
const E = require(${JSON.stringify(path.join(ROOT, 'test/helpers/cypherEngine.js'))});
const state = JSON.parse(require('fs').readFileSync(${JSON.stringify(toyFile)}, 'utf8'));
const read = async (q, p) => (/^\\s*SHOW\\s+CONSTRAINTS\\b/i.test(q) ? [] : E.run(state, q, p || {}, { write: false }).rows);
(async () => {
  const ran = [];
  const found = {};
  const only = JSON.parse(process.argv[2]);
  for (const entry of B.RULES.filter((r) => r.rule && only.includes(r.name))) {
    const rule = entry.rule;
    const items = [];
    for (const scope of [{ kind: 'graph' }, { kind: 'concept', key: ${JSON.stringify(toy.c.bot.header.props.tapestryKey)} }, { kind: 'node', key: ${JSON.stringify(toyBad)} }]) {
      try { await entry.canRun(read, scope); } catch {}
      try { items.push(...await rule.scan(read, scope, { after: null, limit: 100, inclusive: false })); } catch {}
      try { if (typeof rule.countLeftOut === 'function') await rule.countLeftOut(read, scope); } catch {}
    }
    try { found[entry.name] = (await rule.violations(items, read)).filter((f) => !f.unjudged).length; } catch (e) { found[entry.name] = String(e.message); }
    ran.push(entry.name);
  }
  const old = Object.keys(require.cache).filter((k) => k.includes(OPS)).map((k) => k.slice(k.indexOf(OPS) + OPS.length).split(require('path').sep).join('/')).filter((k) => k.startsWith('rules/') || k.startsWith('catalog/rules/')).sort();
  require('fs').writeFileSync(process.argv[3], JSON.stringify({ ran, found, old }));
  process.exit(0);
})();
`);
  const runEnv = S.childEnv(runDir);
  const runOf = (names, label) => {
    const out = path.join(runDir, `${label}.json`);
    const child = spawnSync(process.execPath, [script, JSON.stringify(names), out], { cwd: ROOT, encoding: 'utf8', env: runEnv, timeout: 120000 });
    const got = (() => { try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; } })();
    assert(got && show(got.ran) === show(names), `${label}: the rules ran in a fresh process; got ${show(got)} ${String(child.stderr).slice(-400)}`);
    return got;
  };
  const others = runOf(['r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'r9', 'tapestry-link-names-a-node', 'enumerated-value-allowed'], 'others');
  assert(others.found['enumerated-value-allowed'] === 1, `enumerated-value-allowed reached its finding, the bad value; got ${show(others.found)}`);
  assert(others.found['tapestry-link-names-a-node'] === 1, `tapestry-link-names-a-node reached its finding, the dead link; got ${show(others.found)}`);
  assert(show(others.old) === '[]', `running R0 to R9, tapestry-link-names-a-node and enumerated-value-allowed loads nothing of the old rulebook or of catalog/rules/; got ${show(others.old)}`);
  const wordTypes = runOf(['word-types-hold-concept-keys'], 'word-types');
  assert(show(wordTypes.old) === show(['rules/index.js', 'rules/word-types-hold-concept-keys.js']), `running word-types loads, of the old rulebook, its rule and that rule's rules/index.js alone, and nothing of catalog/rules/; got ${show(wordTypes.old)}`);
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
  for (const w of ['firmware', 'reports', 'changes nothing', 'not-built', 'cannot-run', 'not-asked', 'R0', 'R2', 'R8', 'rules check', 'already share', 'json-unreadable', 'not-declared', 'db.relationshipTypes', 'TAGS', 'R1', 'no-concept', 'only-word', 'person-node', 'placeholder', 'trust-pipeline-node', 'no-key', 'word', 'enumerated-value-allowed', 'word-types-hold-concept-keys', 'value-not-allowed', 'missing-concept-key', 'key-shared', 'rules repair', 'no-json', 'unreadable-json', 'tapestry:<tapestryKey>', 'R3', 'R5', 'R6', 'not-a-concept', 'no-superset', 'many-supersets', 'superset-not-in-superset-concept', 'not-a-set', 'no-address', 'R4', 'R7', 'R9', 'two-sorts', 'not-validated', 'validated-many', 'not-an-intension', 'validates-many', 'not-in-set-concept', 'no-set-concept', 'tapestry-link-names-a-node', 'dead-link', 'thirteen', '`node` is null on the violations of R0, R2 and R8', 'The three kept entries count in `notJudged` `key-shared` as R3, R4, R5, R6, R7 and R9 do, once a check and a node once however many ways it is reached, judging neither node']) assert(text.includes(w), `the description says ${w}`);
  // Each rule a fresh install breaks nowhere says so in its own paragraph (story graph-operations-first-slice #67).
  for (const id of ['R4', 'R7', 'R9']) {
    const own = text.split('\n\n').find((p) => p.startsWith(`${id}, `)) || '';
    assert(own.includes('A fresh install of firmware v1.0.0 breaks none of R4, R7 and R9.'), `${id}'s paragraph says a fresh install breaks none of R4, R7 and R9; got ${show(own)}`);
  }
  // A concept two intensions validate no longer passes R7 (ADR 0062 Amendment 1).
  assert(!/two intensions validate passes/.test(text), 'the description no longer says a concept two intensions validate passes');
  const props = d.result.schema.properties;
  for (const p of ['scope', 'rules', 'judged', 'found', 'notJudged', 'notRun', 'complete', 'violations', 'stopped', 'cursor']) assert(props[p], `the result has ${p}`);
  assert(show(props.notRun.items.required) === show(['id', 'name', 'why']), `notRun's items are { id, name, why }; got ${show(props.notRun.items.required)}`);
  const catalog = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8');
  const row = catalog.split('\n').find((l) => l.startsWith('| `check-brain` |')) || '';
  assert(!/a concept two intensions validate passes/.test(row), 'the catalog\'s row no longer says a concept two intensions validate passes');
  for (const w of ['0057', '0058', '0059', '0060', 'R0', 'R1', 'R2', 'R8', 'enumerated-value-allowed', 'word-types-hold-concept-keys', 'value-not-allowed', 'missing-concept-key', 'key-shared', 'no-json', 'unreadable-json', 'no-key', 'GET /api/tapestry/rules/check-brain', 'not-built', 'not-declared', 'no-concept', 'only-word', '0061', 'R3', 'R5', 'R6', 'not-a-concept', 'no-superset', 'many-supersets', 'superset-not-in-superset-concept', 'not-a-set', 'no-address', '0062', 'R4', 'R7', 'R9', 'two-sorts', 'not-validated', 'validated-many', 'not-an-intension', 'validates-many', 'not-in-set-concept', 'no-set-concept', '0063', 'tapestry-link-names-a-node', 'dead-link']) assert(row.includes(w), `the catalog's row names ${w}; got ${show(row).slice(0, 300)}`);
  // The counts come from the catalog's own rows, never a literal (story test-suite-hermeticity #5): the Rules bullet
  // lists exactly §4's rows, check-brain among them, and every count "At a glance" states matches the rows.
  const counted = OC.countedProblems(catalog, 'Rules', ['list-rules', 'check', 'check-brain', 'repair']);
  assert(counted.length === 0, `"At a glance" counts the four rules operations, check-brain among them; ${counted.join('; ')}`);
});

test('CB16: each scan alone: R0 refuses an element id it can\'t order, and each judges the whole graph only', async () => {
  const R0 = require(path.join(ROOT, 'src/operations/brain-rules/r0'));
  const R8 = require(path.join(ROOT, 'src/operations/brain-rules/r8'));
  const R2 = require(path.join(ROOT, 'src/operations/brain-rules/r2'));
  const R1 = require(path.join(ROOT, 'src/operations/brain-rules/r1'));
  const [R3, R4, R5, R6, R7, R9] = ['r3', 'r4', 'r5', 'r6', 'r7', 'r9'].map((n) => require(path.join(ROOT, "src/operations/brain-rules", n)));
  const rowsOf = (id) => async (q) => (/tapestryKey/.test(q) ? [{ id, labels: [], key: id.replace(/:/g, '%3A') }] : []);
  const fine = await R0.scan(rowsOf('4:db:7'), { kind: 'graph' });
  assert(show(fine.map((i) => i.kind)) === show(['constraint', 'element-id', 'graph']), `setup: an id of digits and ':' is read; got ${show(fine)}`);
  let odd = null;
  try { await R0.scan(rowsOf('4:db:a b'), { kind: 'graph' }); } catch (e) { odd = e; }
  assert(odd && /order/.test(odd.message), `an id whose text encodes more than ':' is the scan's error; got ${show(odd && odd.message)}`);
  for (const rule of [R0, R1, R2, R3, R4, R5, R6, R7, R8, R9]) {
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

test('CB23: R2 lets no type pass for its maker: the software\'s fourteen are findings, each naming what writes it', async () => {
  // The last three are graph create-atoms' (ADR node-reduction-verdict/0002 Decision 5).
  const FOURTEEN = {
    INHERITS_FROM: /import nostr/, FOLLOWS: /trust pipeline/, MUTES: /trust pipeline/, REPORTS: /trust pipeline/, TAGS: /tagging-edges/,
    PROVIDED_THE_TEMPLATE_FOR: /copy-node/, IMPORT: /merge-nodes/, SUPERCEDES: /merge-nodes/, SPECIFIC_INSTANCE: /cards/, WOT_METRICS_CARDS: /cards/, SERVES: /goals/,
    IS_ATOMIZED_INTO: /create-atoms/, IS_AN_ATOM_OF: /create-atoms/, HAS_TAPESTRY_VALUE: /create-atoms/,
  };
  const t = toy();
  // constructor and toString are names every object inherits; neither is one of the fourteen.
  for (const type of [...Object.keys(FOURTEEN), 'OTHER_ONE', 'constructor', 'toString']) linked(t, type);
  const d = ok(await call(t.s, { scope: 'graph', rules: 'r2' }), 'the fourteen');
  const f = of(d, 'r2');
  assert(f.length === 17 && f.every((x) => x.code === 'not-declared'), `seventeen not-declared findings; got ${show(f.map((x) => [x.code, x.subject.key]))}`);
  for (const [type, maker] of Object.entries(FOURTEEN)) {
    const m = (f.find((x) => x.subject.key === type) || {}).message || '';
    assert(maker.test(m) && /writes it/.test(m), `${type}: the message names what writes it; got ${show(m)}`);
  }
  for (const other of ['OTHER_ONE', 'constructor', 'toString']) {
    const m = f.find((x) => x.subject.key === other).message;
    assert(!/writes it/.test(m), `${other}, of no known maker, names none; got ${show(m)}`);
  }
  // Declared like any other type, one of the fourteen holds.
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
    seen('r2 no concept', f[0].choice.wayOn);
    // There is no concept to declare a type in: the way on is lifecycle seed-firmware, each form for what it puts back
    // (story 64).
    assert(f.every((x) => /^Run lifecycle seed-firmware\. A plain run makes the relationship type concept's header/.test(x.choice.wayOn) && /--take naming it/.test(x.choice.wayOn) && /--takeAll/.test(x.choice.wayOn) && !/Install the firmware again/.test(x.choice.wayOn) && !/as an element of a set|take its links out/.test(x.choice.wayOn) && !/declare the type|take its links out/.test(x.choice.why)), `the way on is lifecycle seed-firmware, by form, with no choice between declaring and taking out; got ${show(f[0].choice)}`);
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
    assert(show(d.rules) === show(['r0', 'r1', 'r6', 'r8', ...KEPT_BUILT]), `r0, r1, r6, r8 and the kept two still ran; got ${show(d.rules)}`);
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
    assert(/^cannot-run: /.test(whyOf(d).r2) && /^cannot-run: /.test(whyOf(d).r8) && /^cannot-run: /.test(whyOf(d).r1) && show(d.rules) === show(['r0', 'r6', ...KEPT_BUILT]), `r1, r2 and r8 cannot-run; got ${show(d.notRun.slice(0, 9))}`);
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

// ── R1 ──

const WORD = `39998:${TA}:word`;

/**
 * The firmware engine's smallest brain, in today's shapes: the concepts concept-header, superset, set and word, each
 * header an element of concept-header's superset, each superset an element of superset's, word's superset above the
 * others', as firmware puts it; a dog concept with a set under its superset, an element in each, each element with a
 * json tag; and one change entry. Every node but the tags and the change entry is an instance of some concept other
 * than word. Every node has a key, the label TapestryNode and a letter (created_at).
 */
function kernel() {
  const s = G.emptyState();
  const add = (labels, props) => { const n = { eid: s.nextEid++, labels, props: { tapestryKey: key(), created_at: 1796400000, ...props } }; s.nodes.push(n); return n; };
  const link = (from, type, to) => { const r = { eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }; s.rels.push(r); return r; };
  const concept = (slug) => {
    const header = add(['ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: `39998:${TA}:${slug}`, name: slug });
    const superset = add(['ListItem', 'Superset', 'TapestryNode'], { uuid: `39999:${TA}:${slug}-superset`, name: `${slug}s` });
    link(header, 'IS_THE_CONCEPT_FOR', superset);
    return { header, superset };
  };
  const c = { header: concept('concept-header'), superset: concept('superset'), set: concept('set'), word: concept('word'), dog: concept('dog') };
  for (const one of Object.values(c)) {
    link(c.header.superset, 'HAS_ELEMENT', one.header);
    link(c.superset.superset, 'HAS_ELEMENT', one.superset);
    if (one !== c.word) link(c.word.superset, 'IS_A_SUPERSET_OF', one.superset);
  }
  const small = add(['ListItem', 'Set', 'TapestryNode'], { uuid: `39999:${TA}:small-dogs`, name: 'small dogs' });
  link(c.dog.superset, 'IS_A_SUPERSET_OF', small);
  link(c.set.superset, 'HAS_ELEMENT', small);
  const element = (name, holder) => {
    const e = add(['ListItem', 'TapestryNode'], { uuid: `39999:${TA}:${name}`, name });
    link(holder, 'HAS_ELEMENT', e);
    link(e, 'HAS_TAG', add(['NostrEventTag', 'TapestryNode'], { uuid: key(), type: 'json', value: JSON.stringify({ word: { slug: name } }) }));
    return e;
  };
  const rex = element('rex', c.dog.superset);
  const fido = element('fido', small);
  add(['GraphChange', 'TapestryNode'], { at: 1, operation: 'graph create-element' });
  return { s, add, link, c, small, rex, fido };
}
/** Nodes the kernel toy's R1 judges: five headers, five supersets, a set and two elements. */
const KERNEL_JUDGED = 13;
/** A node of the kernel toy with a key and a letter, in no concept. */
const loose = (t, name, labels = ['ListItem', 'TapestryNode'], props = {}) => t.add(labels, { uuid: `39999:${TA}:${name}`, name, ...props });
const r1Of = (d) => of(d, 'r1');

test('CB29: R1 on the kernel toy finds nothing, judges each node but its tags, and lists no change entry', async () => {
  const t = kernel();
  const d = ok(await call(t.s, { scope: 'graph', rules: 'r1' }), 'r1');
  assert(show(d.rules) === show(['r1']) && d.violations.length === 0 && d.found === 0, `nothing found; got ${show(d.violations.map((v) => [v.code, v.message]))}`);
  assert(d.judged === KERNEL_JUDGED && d.notJudged.length === 0, `${KERNEL_JUDGED} nodes judged, nothing counted unjudged; got ${show([d.judged, d.notJudged])}`);
  // Every finding R1 could give names a node of this graph: the change entry and the tags are never its items.
  const R1 = B().RULES.find((r) => r.name === 'r1').rule;
  const listed = await R1.scan(readerOf(t.s), { kind: 'graph' });
  const keys = new Set(listed.map((i) => i.node));
  const kinds = t.s.nodes.filter((n) => keys.has(n.props.tapestryKey)).map((n) => n.labels);
  assert(listed.length === KERNEL_JUDGED && kinds.every((l) => !l.includes('GraphChange') && !l.includes('NostrEventTag')), `no tag and no change entry listed; got ${show(kinds)}`);
  const counted = await R1.countLeftOut(readerOf(t.s), { kind: 'graph' });
  assert(counted.every((c) => c.count === 0) && show(counted.map((c) => c.why)) === show(['no-key', 'person-node', 'placeholder', 'trust-pipeline-node']), `four kinds counted, each 0; got ${show(counted)}`);
});

test('CB30: R1: a node no concept\'s class thread reaches, 12 sets down at most, is no-concept', async () => {
  const codeOf = async (t, node) => {
    const d = ok(await call(t.s, { scope: 'graph', rules: 'r1' }), node.props.name);
    return r1Of(d).filter((v) => v.subject.key === node.props.tapestryKey).map((v) => v.code).concat(r1Of(d).length > r1Of(d).filter((v) => v.subject.key === node.props.tapestryKey).length ? ['other findings'] : []);
  };
  const t1 = kernel();
  assert(show(await codeOf(t1, loose(t1, 'stray'))) === show(['no-concept']), 'a node in no set: no-concept');
  const t2 = kernel();
  const orphanSet = loose(t2, 'orphan set', ['ListItem', 'Set', 'TapestryNode']);
  t2.link(t2.c.set.superset, 'HAS_ELEMENT', orphanSet);
  const inOrphan = loose(t2, 'in orphan');
  t2.link(orphanSet, 'HAS_ELEMENT', inOrphan);
  assert(show(await codeOf(t2, inOrphan)) === show(['no-concept']), 'an element of a set no concept\'s class thread reaches: no-concept');
  for (const [depth, want] of [[12, []], [13, ['no-concept']]]) {
    const t = kernel();
    let at = t.c.dog.superset;
    for (let i = 1; i <= depth; i++) {
      const next = loose(t, `dog set ${i}`, ['ListItem', 'Set', 'TapestryNode']);
      t.link(at, 'IS_A_SUPERSET_OF', next);
      t.link(t.c.set.superset, 'HAS_ELEMENT', next);
      at = next;
    }
    const deep = loose(t, 'deep');
    t.link(at, 'HAS_ELEMENT', deep);
    // Word's superset is one set above dog's, so word reaches 12 sets below dog's superset only up to 11.
    assert(show(await codeOf(t, deep)) === show(want), `${depth} sets below dog's superset: ${show(want)}; got ${show(await codeOf(t, deep))}`);
  }
  // As in the firmware's engine, a concept is any node with IS_THE_CONCEPT_FOR, and the node it reaches needs no label.
  const t3 = kernel();
  // A concept with no address at all still counts: only the node at word's address is word.
  const bare = loose(t3, 'bare concept', ['TapestryNode']);
  delete bare.props.uuid;
  const top = loose(t3, 'bare top', ['TapestryNode']);
  t3.link(bare, 'IS_THE_CONCEPT_FOR', top);
  const reached = loose(t3, 'reached');
  t3.link(top, 'HAS_ELEMENT', reached);
  const d3 = ok(await call(t3.s, { scope: 'graph', rules: 'r1' }), 'a bare concept');
  assert(show(r1Of(d3).map((v) => v.subject.key).sort()) === show([bare.props.tapestryKey, top.props.tapestryKey].sort()), `the element of a bare concept holds; the bare concept and its top don't; got ${show(r1Of(d3).map((v) => v.message))}`);
});

test('CB31: R1: a node word alone reaches is only-word; word is found at firmwareUuid(\'word\'), and with no concept there R1 can\'t run', async () => {
  const t = kernel();
  const wordy = loose(t, 'wordy');
  t.link(t.c.word.superset, 'HAS_ELEMENT', wordy);
  const both = loose(t, 'both');
  t.link(t.c.word.superset, 'HAS_ELEMENT', both);
  t.link(t.c.dog.superset, 'HAS_ELEMENT', both);
  const d = ok(await call(t.s, { scope: 'graph', rules: 'r1' }), 'word alone');
  assert(show(r1Of(d).map((v) => [v.code, v.subject.key])) === show([['only-word', wordy.props.tapestryKey]]), `only-word for the node word alone reaches; the other holds; got ${show(r1Of(d).map((v) => [v.code, v.subject.key]))}`);
  assert(/word alone/.test(r1Of(d)[0].message) && r1Of(d)[0].message.includes(wordy.props.uuid), `the message says word alone reaches it, and names it; got ${show(r1Of(d)[0].message)}`);

  // With no concept at word's address, word can't be told from another concept, so R1 can't run, and says to install
  // the firmware again: word's header gone, or there without its IS_THE_CONCEPT_FOR link.
  const cannot = (d, what) => {
    assert(!d.rules.includes('r1') && r1Of(d).length === 0, `${what}: r1 doesn't run; got ${show(d.rules)}`);
    assert(/^cannot-run: /.test(whyOf(d).r1) && whyOf(d).r1.includes(WORD) && /lifecycle seed-firmware/.test(whyOf(d).r1), `${what}: cannot-run, naming word's address and the install; got ${show(whyOf(d).r1)}`);
    seen('r1 cannot-run', whyOf(d).r1);
  };
  const gone = kernel();
  gone.link(gone.c.word.superset, 'HAS_ELEMENT', loose(gone, 'alone'));
  gone.s.rels = gone.s.rels.filter((r) => r.from !== gone.c.word.header.eid && r.to !== gone.c.word.header.eid);
  gone.s.nodes = gone.s.nodes.filter((n) => n !== gone.c.word.header);
  cannot(ok(await call(gone.s, { scope: 'graph', rules: 'r1' }), 'word\'s header gone'), 'word\'s header gone');
  const unlinked = kernel();
  unlinked.s.rels = unlinked.s.rels.filter((r) => !(r.from === unlinked.c.word.header.eid && r.type === 'IS_THE_CONCEPT_FOR'));
  cannot(ok(await call(unlinked.s, { scope: 'graph', rules: 'r1' }), 'word\'s header unlinked'), 'word\'s header without its link');
  const unlabelled = kernel();
  unlabelled.c.word.header.labels = unlabelled.c.word.header.labels.filter((l) => l !== 'TapestryNode');
  cannot(ok(await call(unlabelled.s, { scope: 'graph', rules: 'r1' }), 'word\'s header without TapestryNode'), 'word\'s header without TapestryNode');

  // Word is the node at firmwareUuid('word'): moved there, it is still word; with only the old address held, R1 can't run.
  const C = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
  const before = C.firmwareUuid;
  const moved = `39998:${TA}:word-moved`;
  C.firmwareUuid = (slug) => (slug === 'word' ? moved : before(slug));
  try {
    const m = kernel();
    const w = loose(m, 'w');
    m.link(m.c.word.superset, 'HAS_ELEMENT', w);
    const at = ok(await call(m.s, { scope: 'graph', rules: 'r1' }), 'word at the old address');
    assert(!at.rules.includes('r1') && /^cannot-run: /.test(whyOf(at).r1) && whyOf(at).r1.includes(moved) && /lifecycle seed-firmware/.test(whyOf(at).r1), `word at another address than firmwareUuid's: cannot-run, naming the address it looked at; got ${show(whyOf(at).r1)}`);
    m.c.word.header.props.uuid = moved;
    const there = ok(await call(m.s, { scope: 'graph', rules: 'r1' }), 'word at the moved address');
    assert(show(r1Of(there).map((v) => v.code)) === show(['only-word']), `word found at the moved address; got ${show(r1Of(there).map((v) => v.code))}`);
  } finally {
    C.firmwareUuid = before;
  }
});

test('CB32: R1 counts what it doesn\'t judge, by kind, once a check; tags and change entries are neither listed nor counted', async () => {
  const t = kernel();
  const plain = (labels, props) => { const n = t.add(labels, props); return n; };
  const drop = (n, ...ps) => { for (const p of ps) delete n.props[p]; return n; };
  // No key: missing, '', '{}', a number, and a key on a node without TapestryNode; a person node with no key is one too.
  drop(plain(['Set'], {}), 'tapestryKey');
  plain(['ListItem', 'TapestryNode'], { tapestryKey: '' });
  plain(['ListItem', 'TapestryNode'], { tapestryKey: '{}' });
  plain(['ListItem', 'TapestryNode'], { tapestryKey: 5 });
  plain(['ListItem'], {});
  drop(plain(['NostrUser', 'TapestryNode'], { pubkey: 'aa'.repeat(32) }), 'tapestryKey');
  plain(['NostrUser', 'TapestryNode'], { pubkey: 'a1'.repeat(32), tapestryKey: '{}' });
  // Person nodes, one of them also shaped as a placeholder, placeholders of both shapes, a card set and a card.
  plain(['NostrUser', 'TapestryNode'], { pubkey: 'bb'.repeat(32) });
  drop(plain(['NostrUser', 'NostrEvent', 'TapestryNode'], { pubkey: 'cc'.repeat(32) }), 'created_at');
  drop(plain(['NostrEvent', 'TapestryNode'], { uuid: `39998:${'dd'.repeat(32)}:thing` }), 'created_at');
  drop(plain(['TapestryNode'], { uuid: `39998:${'dd'.repeat(32)}:other-thing` }), 'created_at');
  plain(['SetOfNostrUserWotMetricsCards', 'TapestryNode'], {});
  plain(['NostrUserWotMetricsCard', 'TapestryNode'], {});
  // A node that fits more than one kind is counted under the first it fits: a person node that is also a card is a
  // person node; a card shaped as a placeholder is a placeholder; a NostrUser with a key and no TapestryNode has no key;
  // a card that is a tag is counted nowhere.
  plain(['NostrUser', 'NostrUserWotMetricsCard', 'TapestryNode'], { pubkey: 'c1'.repeat(32) });
  const cardPlaceholder = drop(plain(['NostrUserWotMetricsCard', 'NostrEvent', 'TapestryNode'], {}), 'created_at');
  plain(['NostrUser'], { pubkey: 'c2'.repeat(32) });
  plain(['NostrEventTag', 'NostrUserWotMetricsCard', 'TapestryNode'], {});
  // Not left out: a lone TapestryNode with a letter, one with neither a letter nor an address, one with no letter whose
  // address is '' or isn't text, and one with an address, no letter and a second label; each a finding.
  const lettered = plain(['TapestryNode'], { uuid: `39999:${TA}:lettered` });
  const unaddressed = drop(plain(['TapestryNode'], {}), 'created_at');
  const emptyAddress = drop(plain(['TapestryNode'], { uuid: '' }), 'created_at');
  const numberAddress = drop(plain(['TapestryNode'], { uuid: 5 }), 'created_at');
  const twoLabels = drop(plain(['ListItem', 'TapestryNode'], { uuid: `39999:${TA}:two-labels` }), 'created_at');
  const judgedHere = [lettered, unaddressed, emptyAddress, numberAddress, twoLabels];
  // Neither listed nor counted: more tags and change entries, one without a key.
  plain(['NostrEventTag', 'TapestryNode'], { type: 'p', value: 'x' });
  drop(plain(['NostrEventTag'], {}), 'tapestryKey');
  drop(plain(['GraphChange'], {}), 'tapestryKey');
  const want = [{ rule: 'r1', why: 'no-key', count: 8 }, { rule: 'r1', why: 'person-node', count: 3 }, { rule: 'r1', why: 'placeholder', count: 3 }, { rule: 'r1', why: 'trust-pipeline-node', count: 2 }];
  // The scan alone lists no node of a kind it leaves out, so violations never sees one: a scan that did would give the
  // same totals, one item at a time. With the four counts and the tags and change entries, it covers every node once.
  const R1scan = B().RULES.find((r) => r.name === 'r1').rule;
  const scanned = new Set((await R1scan.scan(readerOf(t.s), { kind: 'graph' })).map((i) => i.node));
  const leftOutKind = (n) => ['NostrUser', 'NostrEventTag', 'GraphChange', 'SetOfNostrUserWotMetricsCards', 'NostrUserWotMetricsCard'].some((l) => n.labels.includes(l))
    || (n.props.created_at === undefined && (n.labels.includes('NostrEvent') || (typeof n.props.uuid === 'string' && n.props.uuid !== '' && n.labels.length === 1)));
  const leaks = t.s.nodes.filter((n) => scanned.has(n.props.tapestryKey) && leftOutKind(n));
  assert(leaks.length === 0, `the scan lists no person node, placeholder, card set, card, tag or change entry; got ${show(leaks.map((n) => n.labels))}`);
  const tallied = (await R1scan.countLeftOut(readerOf(t.s), { kind: 'graph' })).reduce((a, c) => a + c.count, 0);
  const exempt = t.s.nodes.filter((n) => n.labels.includes('NostrEventTag') || n.labels.includes('GraphChange')).length;
  assert(scanned.size + tallied + exempt === t.s.nodes.length, `listed ${scanned.size}, counted ${tallied}, tags and change entries ${exempt}: every node once, of ${t.s.nodes.length}`);
  const d = ok(await call(t.s, { scope: 'graph', rules: 'r1' }), 'left out');
  assert(show(d.notJudged) === show(want), `each kind counted; got ${show(d.notJudged)}`);
  assert(show(r1Of(d).map((v) => v.subject.key).sort()) === show(judgedHere.map((n) => n.props.tapestryKey).sort()) && r1Of(d).every((v) => v.code === 'no-concept'), `the nodes that aren't placeholders are judged; got ${show(r1Of(d).map((v) => [v.code, v.message]))}`);
  assert(d.judged === KERNEL_JUDGED + judgedHere.length && d.complete === false, `the kernel's nodes and the five; got ${show([d.judged, d.complete])}`);
  // Counted once a check: in pages of 1, and in calls of three items.
  const paged = await pages(t.s, { scope: 'graph', rules: 'r1', limit: '1' });
  assert(paged.length === judgedHere.length && show(paged[paged.length - 1].notJudged) === show(want) && paged.slice(0, -1).every((p) => p.notJudged.length === 0), `pages of 1: counted on the call R1 ends in; got ${show(paged.map((p) => p.notJudged))}`);
  const R1 = B().RULES.find((r) => r.name === 'r1').rule;
  const read = readerOf(t.s);
  let from = null;
  let last;
  for (let i = 0; i < 20; i++) {
    last = await X().walk(read, { kind: 'graph' }, [R1], { limit: 200, from, bounds: { read: 2, items: 3, ms: 60000 }, order: (rs) => rs });
    if (!last.next) break;
    from = last.next;
  }
  assert(last.next === null && show(last.notJudged) === show(want) && last.judged === d.judged, `calls of three items: counted once; got ${show([last.notJudged, last.judged])}`);
  // Handed a node of a kind it leaves out, violations leaves it unjudged with its kind; a tag or a change entry, it skips.
  const handed = [
    [(n) => n.props.pubkey === 'bb'.repeat(32), 'person-node'],
    [(n) => n.props.uuid === `39998:${'dd'.repeat(32)}:thing`, 'placeholder'],
    [(n) => n.props.uuid === `39998:${'dd'.repeat(32)}:other-thing`, 'placeholder'],
    [(n) => n.labels.includes('SetOfNostrUserWotMetricsCards'), 'trust-pipeline-node'],
    [(n) => show(n.labels) === show(['NostrUserWotMetricsCard', 'TapestryNode']), 'trust-pipeline-node'],
    [(n) => n.props.pubkey === 'c1'.repeat(32), 'person-node'],
    [(n) => n === cardPlaceholder, 'placeholder'],
  ];
  for (const [which, kind] of handed) {
    const n = t.s.nodes.find(which);
    const out = await R1.violations([{ node: n.props.tapestryKey }], read);
    assert(show(out.map((x) => [x.unjudged, x.code])) === show([[true, kind]]), `${show(n.labels)} handed to violations: unjudged, ${kind}; got ${show(out)}`);
  }
  // Handed a node it judges, whatever its address, violations judges it as the scan lists it.
  for (const n of judgedHere) {
    const out = await R1.violations([{ node: n.props.tapestryKey }], read);
    assert(show(out.map((x) => [x.unjudged === true, x.code])) === show([[false, 'no-concept']]), `${show([n.labels, n.props.uuid])} handed to violations: no-concept; got ${show(out)}`);
  }
  const tag = t.s.nodes.find((n) => n.labels.includes('NostrEventTag') && n.props.tapestryKey);
  const entry = t.s.nodes.find((n) => n.labels.includes('GraphChange') && n.props.tapestryKey);
  const none = await R1.violations([{ node: tag.props.tapestryKey }, { node: entry.props.tapestryKey }], read);
  assert(none.length === 0, `a tag and a change entry handed to violations give nothing; got ${show(none)}`);
});

test('CB32b: R1 judges undated NostrEvent nodes holding a name, content text, or a HAS_TAG tag (both Cypher scan and JS violations)', async () => {
  const t = kernel();
  const drop = (n, ...ps) => { for (const p of ps) delete n.props[p]; return n; };
  const bare = drop(t.add(['NostrEvent', 'TapestryNode'], { uuid: `39998:${TA}:cb32b-bare` }), 'created_at');
  const withName = drop(t.add(['NostrEvent', 'TapestryNode'], { uuid: `39998:${TA}:cb32b-name`, name: 'Has Name' }), 'created_at');
  const withContent = drop(t.add(['NostrEvent', 'TapestryNode'], { uuid: `39998:${TA}:cb32b-content`, content: 'Has body text' }), 'created_at');
  const withTag = drop(t.add(['NostrEvent', 'TapestryNode'], { uuid: `39998:${TA}:cb32b-tag` }), 'created_at');
  const tagNode = t.add(['NostrEventTag', 'TapestryNode'], { type: 'note', value: 'hi' });
  t.link(withTag, 'HAS_TAG', tagNode);

  // 1. Whole-graph rules check-brain (Cypher scan + countLeftOut): the 3 live undated nodes are reported no-concept; only `bare` counts as placeholder.
  const d = ok(await call(t.s, { scope: 'graph', rules: 'r1' }), 'undated live NostrEvent nodes');
  assert(show(d.notJudged) === show([{ rule: 'r1', why: 'placeholder', count: 1 }]), `only the bare undated node counts as placeholder; got ${show(d.notJudged)}`);
  const foundKeys = new Set(r1Of(d).filter((v) => v.code === 'no-concept').map((v) => v.subject.key));
  for (const [label, node] of [['name', withName], ['content', withContent], ['tag', withTag]]) {
    assert(foundKeys.has(node.props.tapestryKey), `Cypher scan reports undated NostrEvent with ${label} as no-concept; got ${show([...foundKeys])}`);
  }
  assert(!foundKeys.has(bare.props.tapestryKey), 'bare undated NostrEvent is not reported no-concept');

  // 2. Direct R1.violations (JS leftOutOf half): agrees on all 4 nodes.
  const R1 = B().RULES.find((r) => r.name === 'r1').rule;
  const read = readerOf(t.s);
  const bareOut = await R1.violations([{ node: bare.props.tapestryKey }], read);
  assert(show(bareOut.map((x) => [x.unjudged, x.code])) === show([[true, 'placeholder']]), `JS violations leaves bare placeholder unjudged; got ${show(bareOut)}`);
  for (const [label, node] of [['name', withName], ['content', withContent], ['tag', withTag]]) {
    const out = await R1.violations([{ node: node.props.tapestryKey }], read);
    assert(show(out.map((x) => [x.unjudged === true, x.code])) === show([[false, 'no-concept']]), `JS violations reports undated NostrEvent with ${label} as no-concept; got ${show(out)}`);
  }
});

test('CB33: R1\'s way on fits the node: a structural node, one of firmware\'s own, another author\'s node, this instance\'s own', async () => {
  const t = kernel();
  const header = loose(t, 'lost header', ['ListHeader', 'ConceptHeader', 'TapestryNode']);
  const conceptHeaderOnly = loose(t, 'lost concept header', ['ConceptHeader', 'TapestryNode']);
  const superset = loose(t, 'lost superset', ['ListItem', 'Superset', 'TapestryNode']);
  const set = loose(t, 'lost set', ['ListItem', 'Set', 'TapestryNode']);
  const property = loose(t, 'lost property', ['ListItem', 'Property', 'TapestryNode']);
  const schema = loose(t, 'lost schema', ['ListItem', 'JSONSchema', 'TapestryNode']);
  const imported = loose(t, 'imported header', ['ListHeader', 'TapestryNode'], { pubkey: 'ee'.repeat(32) });
  const theirs = loose(t, 'theirs', ['ListItem', 'TapestryNode'], { pubkey: 'ee'.repeat(32) });
  const theirsWord = loose(t, 'theirs by word', ['ListItem', 'TapestryNode'], { pubkey: 'ee'.repeat(32) });
  t.link(t.c.word.superset, 'HAS_ELEMENT', theirsWord);
  const mine = loose(t, 'mine', ['ListItem', 'TapestryNode'], { pubkey: TA });
  const mineWord = loose(t, 'mine by word', ['ListItem', 'TapestryNode'], { pubkey: TA });
  t.link(t.c.word.superset, 'HAS_ELEMENT', mineWord);
  // Two of firmware's own elements, neither a header nor a structural node, out of their sets: graph delete-node
  // refuses each (firmware-node), so the way on is the install, whichever finding it is.
  const C = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
  const [fwA, fwB] = [...fwElements().keys()];
  assert(fwA && fwB && C.isFirmwareNode(fwA) && C.isFirmwareNode(fwB), `setup: two of firmware's elements, each a firmware node; got ${show([fwA, fwB])}`);
  const firmwareLoose = loose(t, 'firmware loose', ['ListItem', 'TapestryNode'], { uuid: fwA, pubkey: TA });
  const firmwareWord = loose(t, 'firmware by word', ['ListItem', 'TapestryNode'], { uuid: fwB, pubkey: TA });
  t.link(t.c.word.superset, 'HAS_ELEMENT', firmwareWord);
  const d = ok(await call(t.s, { scope: 'graph', rules: 'r1' }), 'way on');
  const by = new Map(r1Of(d).map((v) => [v.subject.key, v]));
  const check = (node, code, wayOn, not) => {
    const f = by.get(node.props.tapestryKey);
    assert(f && f.code === code, `${node.props.name}: ${code}; got ${show(f && f.code)}`);
    assert(wayOn.every((w) => w.test(f.choice.wayOn)) && !not.some((w) => w.test(f.choice.wayOn)), `${node.props.name}: its way on; got ${show(f.choice.wayOn)}`);
    assert(f.fix === null && /only reports/.test(f.choice.why) && f.node && f.node.tapestryKey === node.props.tapestryKey && f.node.name === node.props.name, `${node.props.name}: no fix, a why, and the node; got ${show(f)}`);
    assert(f.message.includes(node.props.uuid) && f.message.includes(`"${node.props.name}"`) && node.labels.every((l) => f.message.includes(l)), `${node.props.name}: the message names it, its address and its labels; got ${show(f.message)}`);
    assert(new RegExp(`^r1:${node.props.tapestryKey}:[0-9a-f]{12}$`).test(f.id) && X().parseId(f.id).rule === 'r1', `${node.props.name}: its id; got ${f.id}`);
  };
  for (const n of [header, conceptHeaderOnly, superset, set, property, schema, imported]) check(n, 'no-concept', [/made-elsewhere/, /graph create-concept/, /lifecycle seed-firmware/], [/graph delete-node/]);
  // The labels come in the order of their text, whatever order the graph gives them in.
  assert(by.get(header.props.tapestryKey).message.includes('labels ConceptHeader, ListHeader, TapestryNode,'), `the labels by their text; got ${show(by.get(header.props.tapestryKey).message)}`);
  check(theirs, 'no-concept', [/another author's/, /graph delete-node leaves it/, /graph add-to-concept/], [/seed-firmware/]);
  check(theirsWord, 'only-word', [/another author's/, /graph add-to-concept/], [/seed-firmware/]);
  check(mine, 'no-concept', [/graph add-to-concept/, /graph delete-node refuses a node no concept's class thread reaches at any depth \(not-an-element\)/], [/another author's/, /seed-firmware/, /can't delete/, /delete it/]);
  check(mineWord, 'only-word', [/a concept other than word \(graph add-to-concept\)/, /delete it \(graph delete-node\)/], [/another author's/, /seed-firmware/, /not-an-element/]);
  check(firmwareLoose, 'no-concept', [/firmware's own nodes/, /graph delete-node refuses it \(firmware-node\)/, /lifecycle seed-firmware/], [/add-to-concept/, /another author's/, /made-elsewhere/]);
  check(firmwareWord, 'only-word', [/firmware's own nodes/, /graph delete-node refuses it \(firmware-node\)/, /lifecycle seed-firmware/], [/add-to-concept/, /another author's/, /made-elsewhere/]);
  // Each case has its own text, and the two cases of one kind share it.
  const wayOf = (n) => by.get(n.props.tapestryKey).choice.wayOn;
  seen('r1 firmware', wayOf(firmwareLoose));
  seen('r1 structure', wayOf(header));
  const texts = [header, firmwareLoose, theirs, mineWord, mine].map(wayOf);
  assert(new Set(texts).size === 5 && wayOf(firmwareWord) === wayOf(firmwareLoose) && wayOf(theirsWord) === wayOf(theirs) && [conceptHeaderOnly, superset, set, property, schema, imported].every((n) => wayOf(n) === wayOf(header)), `five texts, one a case; got ${show(texts)}`);
  assert(r1Of(d).length === 13 && d.found === 13, `thirteen findings; got ${r1Of(d).length}`);
  // The finding carries its node from R1's own read, as reads answer one.
  const R1 = B().RULES.find((r) => r.name === 'r1').rule;
  const direct = await R1.violations([{ node: mine.props.tapestryKey }, { node: theirs.props.tapestryKey }], readerOf(t.s));
  assert(direct.length === 2, `two findings; got ${show(direct)}`);
  for (const [n, own] of [[mine, true], [theirs, false]]) {
    const f = direct.find((x) => x.item.node === n.props.tapestryKey);
    assert(f && f.node && f.node.tapestryKey === n.props.tapestryKey && f.node.name === n.props.name && f.node.address === n.props.uuid && f.node.own === own, `${n.props.name}: violations gives the node, own ${own}; got ${show(f && f.node)}`);
  }
  assert(/no concept's class thread reaches it/.test(by.get(mine.props.tapestryKey).message), `no-concept says no class thread reaches it; got ${show(by.get(mine.props.tapestryKey).message)}`);
});

test('CB34: R1\'s items come in the order of their keys, in one call, page by page and read by read', async () => {
  const t = kernel();
  const made = Array.from({ length: 10 }, (_, i) => loose(t, `stray ${i}`));
  const want = made.map((n) => n.props.tapestryKey).sort();
  const once = ok(await call(t.s, { scope: 'graph', rules: 'r1' }), 'ten strays');
  assert(show(r1Of(once).map((v) => v.subject)) === show(want.map((k) => ({ kind: 'node', key: k }))), `by key; got ${show(r1Of(once).map((v) => v.subject.key))}`);
  const paged = await pages(t.s, { scope: 'graph', rules: 'r1', limit: '1' });
  assert(show(paged.flatMap((p) => p.violations.map((v) => v.id))) === show(r1Of(once).map((v) => v.id)) && paged[paged.length - 1].judged === once.judged, 'pages of 1 give the one call\'s findings and totals');
  const R1 = B().RULES.find((r) => r.name === 'r1').rule;
  const read = readerOf(t.s);
  const small = await X().walk(read, { kind: 'graph' }, [R1], { limit: 200, bounds: { read: 3, items: 1000, ms: 60000 }, order: (rs) => rs });
  assert(show(small.page.map((x) => x.id)) === show(r1Of(once).map((v) => v.id)) && small.judged === once.judged, 'three at a time');
  // The scan alone: a page from a key, inclusive or not, at most `limit`.
  const all = (await R1.scan(read, { kind: 'graph' })).map((i) => i.node);
  assert(show(all) === show([...all].sort()) && all.length === KERNEL_JUDGED + 10, `the scan with no page lists all, rising; got ${all.length}`);
  const from = all[4];
  const inc = (await R1.scan(read, { kind: 'graph' }, { after: from, limit: 2, inclusive: true })).map((i) => i.node);
  const exc = (await R1.scan(read, { kind: 'graph' }, { after: from, limit: 2 })).map((i) => i.node);
  assert(show(inc) === show(all.slice(4, 6)) && show(exc) === show(all.slice(5, 7)), `inclusive from the key, exclusive past it; got ${show([inc, exc])}`);
  let bad = null;
  try { await R1.scan(read, { kind: 'graph' }, { after: null, limit: 0 }); } catch (e) { bad = e; }
  assert(bad && /limit/.test(bad.message), `a page with no limit is the scan's error; got ${show(bad && bad.message)}`);
});

test('CB35: R1 can\'t run with no address for word, and notRun says why', async () => {
  const r1 = B().RULES.find((r) => r.name === 'r1');
  const before = r1.rule.handle;
  r1.rule.handle = () => null;
  try {
    const d = ok(await call(toy().s, { scope: 'graph' }), 'no address');
    assert(/^cannot-run: /.test(whyOf(d).r1) && /assistant/.test(whyOf(d).r1) && /word/.test(whyOf(d).r1), `r1 cannot-run, naming the assistant's key and word; got ${show(whyOf(d).r1)}`);
    assert(show(d.rules) === show(['r0', 'r2', 'r6', 'r8', ...KEPT_BUILT]), `the others still ran; got ${show(d.rules)}`);
    const t = kernel();
    const out = await r1.rule.violations([{ node: t.rex.props.tapestryKey }], readerOf(t.s));
    assert(show(out.map((x) => [x.unjudged, x.code])) === show([[true, 'no-address']]), `handle replaced: no-address, unjudged; got ${show(out)}`);
  } finally {
    r1.rule.handle = before;
  }
  const C = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
  const firmwareUuid = C.firmwareUuid;
  C.firmwareUuid = (slug) => (slug === 'word' ? null : firmwareUuid(slug));
  try {
    const d = ok(await call(toy().s, { scope: 'graph' }), 'no word in the firmware');
    assert(/^cannot-run: /.test(whyOf(d).r1) && show(d.rules) === show(['r0', 'r2', 'r6', 'r8', ...KEPT_BUILT]), `r1 cannot-run, the others run; got ${show(d.notRun.slice(0, 3))}`);
    const t = kernel();
    const out = await r1.rule.violations([{ node: t.rex.props.tapestryKey }], readerOf(t.s));
    assert(show(out.map((x) => [x.unjudged, x.code])) === show([[true, 'no-address']]), `no-address, unjudged; got ${show(out)}`);
  } finally {
    C.firmwareUuid = firmwareUuid;
  }
});

test('CB36: the walk\'s countLeftOut: a rule without one answers as before, and rules check\'s rules have none', async () => {
  const made = (name, extra = {}) => ({ name, scan: async (read, scope, page) => (page && page.after ? [] : [{ node: 'k' }]), violations: async (items) => items.map((item) => ({ item, unjudged: true, code: 'x' })), ...extra });
  const plain = await X().walk(async () => [], { kind: 'graph' }, [made('a')], { limit: 10, order: (rs) => rs });
  assert(show(plain.notJudged) === show([{ rule: 'a', why: 'x', count: 1 }]), `without countLeftOut, only what violations marks; got ${show(plain.notJudged)}`);
  const counted = await X().walk(async () => [], { kind: 'graph' }, [made('a', { countLeftOut: async () => [{ why: 'x', count: 3 }, { why: 'y', count: 4 }, { why: 'z', count: 0 }] })], { limit: 10, order: (rs) => rs });
  assert(show(counted.notJudged) === show([{ rule: 'a', why: 'x', count: 4 }, { rule: 'a', why: 'y', count: 4 }]), `with it, its counts above 0 are added, to what violations marked of the same kind too; got ${show(counted.notJudged)}`);
  // A page that fills inside a subject doesn't end the rule: what it left out is counted once, on the call it ends in.
  const twice = made('t', {
    // One subject: listed from the start, and again on a page that starts at it; past it, nothing.
    scan: async (read, scope, page) => (page && page.after !== null && page.inclusive !== true ? [] : [{ node: 'k' }]),
    violations: async (items) => items.flatMap((item) => [{ item, code: 'f1', message: 'm1' }, { item, code: 'f2', message: 'm2' }]),
    countLeftOut: async () => [{ why: 'y', count: 2 }],
  });
  const calls = [];
  let at = null;
  for (let i = 0; i < 5; i++) {
    const one = await X().walk(async () => [], { kind: 'graph' }, [twice], { limit: 1, from: at, order: (rs) => rs });
    calls.push(one);
    if (!one.next) break;
    at = one.next;
  }
  assert(calls.length >= 2 && calls[0].stopped === 'page-full' && calls[0].next.at[2] !== null, `setup: the first call's page fills inside the subject; got ${show(calls.map((c) => [c.stopped, c.next && c.next.at]))}`);
  assert(calls.slice(0, -1).every((c) => c.notJudged.length === 0) && show(calls[calls.length - 1].notJudged) === show([{ rule: 't', why: 'y', count: 2 }]) && calls[calls.length - 1].found === 2, `counted once, on the last call; got ${show(calls.map((c) => [c.found, c.notJudged]))}`);
  // A whole rule's are counted on the call that starts it, once, however its findings are paged.
  const wholeRule = made('w', { whole: true, scan: async () => [{ node: 'k1' }, { node: 'k2' }], violations: async (items) => items.map((item) => ({ item, code: 'f', message: 'm' })), countLeftOut: async () => [{ why: 'y', count: 2 }] });
  let from = null;
  let last;
  for (let i = 0; i < 5; i++) {
    last = await X().walk(async () => [], { kind: 'graph' }, [wholeRule], { limit: 1, from, order: (rs) => rs });
    if (!last.next) break;
    from = last.next;
  }
  assert(last.next === null && last.found === 2 && show(last.notJudged) === show([{ rule: 'w', why: 'y', count: 2 }]), `a whole rule paged one finding a call: counted once; got ${show([last.found, last.notJudged])}`);
  const { loadRules } = require(path.join(ROOT, 'src/operations/rules'));
  assert(loadRules().rules.every((r) => r.countLeftOut === undefined), 'no rule of the old rulebook counts what it leaves out');
});

test('CB37: R1 lists a key two nodes share once and leaves it unjudged, key-shared, in one read and in reads of 1', async () => {
  const t = kernel();
  const a = loose(t, 'twin a');
  loose(t, 'twin b', ['ListItem', 'TapestryNode'], { tapestryKey: a.props.tapestryKey });
  const stray = loose(t, 'stray');
  const want = [{ rule: 'r1', why: 'key-shared', count: 1 }];
  const R1 = B().RULES.find((r) => r.name === 'r1').rule;
  const read = readerOf(t.s);
  const listed = (await R1.scan(read, { kind: 'graph' })).map((i) => i.node);
  assert(listed.filter((k) => k === a.props.tapestryKey).length === 1 && listed.length === KERNEL_JUDGED + 2, `the scan lists the shared key once; got ${show(listed.length)}`);
  const d = ok(await call(t.s, { scope: 'graph', rules: 'r1' }), 'a shared key');
  assert(show(r1Of(d).map((v) => [v.code, v.subject.key])) === show([['no-concept', stray.props.tapestryKey]]), `the stray alone is a finding; got ${show(r1Of(d).map((v) => [v.code, v.subject.key]))}`);
  assert(show(d.notJudged) === show(want) && d.judged === KERNEL_JUDGED + 1, `the shared key counted key-shared, once; got ${show([d.notJudged, d.judged])}`);
  const paged = await pages(t.s, { scope: 'graph', rules: 'r1', limit: '1' });
  assert(show(paged[paged.length - 1].notJudged) === show(want) && paged[paged.length - 1].judged === d.judged, `pages of 1: the same; got ${show(paged.map((p) => p.notJudged))}`);
  const one = await X().walk(read, { kind: 'graph' }, [R1], { limit: 200, bounds: { read: 1, items: 1000, ms: 60000 }, order: (rs) => rs });
  assert(one.next === null && show(one.notJudged) === show(want) && one.judged === d.judged && one.page.length === 1, `reads of 1: the same; got ${show([one.notJudged, one.judged, one.page.length])}`);
  const out = await R1.violations([{ node: a.props.tapestryKey }], read);
  assert(show(out.map((x) => [x.unjudged, x.code])) === show([[true, 'key-shared']]), `violations handed the key: key-shared; got ${show(out)}`);
});

// ── the kept entries (story 60) ──

const WT = 'word-types-hold-concept-keys';
const EV = 'enumerated-value-allowed';
const keptRule = (name) => B().RULES.find((r) => r.name === name).rule;
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** A graph's nodes and links by hand: add(labels, props) and link(from, type, to), each with the next element id. */
const handOf = (s) => ({
  add: (labels, props) => { const n = { eid: s.nextEid++, labels, props }; s.nodes.push(n); return n; },
  link: (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); },
  byKey: (k) => s.nodes.find((n) => n.props.tapestryKey === k),
});

test('CB38: word-types in check-brain is the old rule: the same findings, ids, fixes and counts as rules check, over the graph, a concept and a node', async () => {
  const W = require('../../helpers/wordTypesGraph');
  const seed = await W.seedWordTypes('check-brain-word-types');
  const s = G.readState(seed.file);
  const before = JSON.stringify(s);
  const sameAs = (brain, old, what) => {
    assert(show(brain.violations) === show(old.violations), `${what}: the same findings as rules check; got ${show(brain.violations.map((v) => v.id))} and ${show(old.violations.map((v) => v.id))}`);
    assert(brain.judged === old.judged, `${what}: as many judged; got ${brain.judged} and ${old.judged}`);
    const ours = brain.notJudged.filter((t) => t.why !== 'no-key');
    const theirs = old.notJudged.filter((t) => t.rule === WT);
    assert(show(ours) === show(theirs), `${what}: the same left unjudged; got ${show(brain.notJudged)} and ${show(old.notJudged)}`);
  };
  const whole = ok(await call(s, { scope: 'graph', rules: WT, limit: '200' }), 'check-brain over the graph');
  const oldWhole = ok(await call(s, { scope: 'graph', rules: WT, limit: '200' }, { name: 'check' }), 'rules check over the graph');
  assert(show(whole.rules) === show([WT]), `it ran word-types alone; got ${show(whole.rules)}`);
  sameAs(whole, oldWhole, 'the graph');
  const pairs = whole.violations.map((v) => ({ node: v.subject.key, key: v.key })).sort((a, b) => byText(a.node, b.node) || byText(a.key, b.key));
  assert(show(pairs) === show(seed.FINDINGS), `the seed's nine findings; got ${show(pairs)}`);
  assert(whole.violations.every((v) => v.code === 'missing-concept-key' && /^word-types-hold-concept-keys:[0-9a-f-]{36}:[0-9a-f]{12}$/.test(v.id) && v.node && v.node.tapestryKey === v.subject.key), `each a missing-concept-key about its node, with the old rule's id form; got ${show(whole.violations[0])}`);
  const planned = whole.violations.filter((v) => v.fix);
  assert(planned.length >= 1 && planned.every((v) => v.fix.kind === 'add-word-types' && v.fix.node === v.subject.key && v.choice === null), `the old rule's fix, what rules repair would do, with no choice; got ${show(planned)}`);
  assert(whole.violations.filter((v) => !v.fix).every((v) => v.choice && v.choice.why && v.choice.wayOn), 'the others carry the old rule\'s choice');
  assert(show(whole.notJudged) === show([{ rule: WT, why: 'no-json', count: 1 }, { rule: WT, why: 'no-key', count: 1 }, { rule: WT, why: 'unreadable-json', count: 4 }]), `the seed's five unjudged, and its unlabelled node counted no-key; got ${show(whole.notJudged)}`);
  const paged = await pages(s, { scope: 'graph', rules: WT, limit: '1' });
  const last = paged[paged.length - 1];
  assert(show(paged.flatMap((p) => p.violations.map((v) => v.id))) === show(whole.violations.map((v) => v.id)) && show(last.notJudged) === show(whole.notJudged) && last.judged === whole.judged, `pages of 1 give the one call; got ${show([paged.length, last.notJudged, last.judged])}`);
  for (const [scope, what] of [[seed.k.hound, 'the hound concept'], [seed.k.walker, 'the walker node']]) {
    const brain = ok(await call(s, { scope, rules: WT, limit: '200' }), what);
    const old = ok(await call(s, { scope, rules: WT, limit: '200' }, { name: 'check' }), `rules check over ${what}`);
    assert(show(brain.rules) === show([WT]) && brain.violations.length > 0, `${what}: word-types ran and found; got ${show([brain.rules, brain.violations.length])}`);
    sameAs(brain, old, what);
    assert(!brain.notJudged.some((t) => t.why === 'no-key'), `${what}: nothing counted no-key; got ${show(brain.notJudged)}`);
  }
  assert(JSON.stringify(s) === before, 'the graph is the same after: rules check-brain makes no fix');
});

test('CB39: word-types: a key two nodes share is key-shared and not handed on; the nodes it can\'t list are no-key, once a check', async () => {
  const W = require('../../helpers/wordTypesGraph');
  const seed = await W.seedWordTypes('check-brain-word-types-shared');
  const s = G.readState(seed.file);
  const h = handOf(s);
  const hound = h.byKey(seed.k.houndSuperset);
  // halfChamp lacks hound's key; a second node on its key, in hound's superset.
  h.link(hound, 'HAS_ELEMENT', h.add(['ListItem', 'TapestryNode'], { tapestryKey: seed.k.halfChamp, uuid: `39999:${TA}:twin`, name: 'twin', pubkey: TA, created_at: 1 }));
  // Two more the old scan can't list: a key of '' and a key that isn't text. A tag and a change entry: neither.
  h.link(hound, 'HAS_ELEMENT', h.add(['ListItem', 'TapestryNode'], { tapestryKey: '', uuid: `39999:${TA}:blank`, name: 'blank', pubkey: TA, created_at: 1 }));
  h.link(hound, 'HAS_ELEMENT', h.add(['ListItem', 'TapestryNode'], { tapestryKey: 5, uuid: `39999:${TA}:five`, name: 'five', pubkey: TA, created_at: 1 }));
  h.link(hound, 'HAS_ELEMENT', h.add(['NostrEventTag', 'TapestryNode'], { tapestryKey: key(), type: 'json', value: '{}' }));
  h.link(hound, 'HAS_ELEMENT', h.add(['GraphChange'], { at: 1 }));
  // Not counted again or at all: an unkeyed node held by the superset and by a set below it is one; a tag without
  // TapestryNode is none; an unkeyed node under a superset whose concept node isn't a header is none.
  const below = h.add(['Set', 'TapestryNode'], { tapestryKey: key(), uuid: `39999:${TA}:below`, name: 'below' });
  h.link(hound, 'IS_A_SUPERSET_OF', below);
  const both = h.add(['ListItem', 'TapestryNode'], { uuid: `39999:${TA}:both`, name: 'both', pubkey: TA, created_at: 1 });
  h.link(hound, 'HAS_ELEMENT', both);
  h.link(below, 'HAS_ELEMENT', both);
  h.link(hound, 'HAS_ELEMENT', h.add(['NostrEventTag'], { type: 'json', value: '{}' }));
  const notHeader = h.add(['TapestryNode'], { tapestryKey: key(), uuid: `39999:${TA}:not-header`, name: 'not a header' });
  const itsSuperset = h.add(['Superset', 'TapestryNode'], { tapestryKey: key(), uuid: `39999:${TA}:its-superset`, name: 'its superset' });
  h.link(notHeader, 'IS_THE_CONCEPT_FOR', itsSuperset);
  h.link(itsSuperset, 'HAS_ELEMENT', h.add(['ListItem', 'TapestryNode'], { uuid: `39999:${TA}:under-no-header`, name: 'under no header' }));
  // A tag and a change entry that carry a judged node's key share it with nobody: the node stays judged.
  h.add(['NostrEventTag', 'TapestryNode'], { tapestryKey: seed.k.rex, type: 'json', value: '{}' });
  h.add(['GraphChange', 'TapestryNode'], { tapestryKey: seed.k.walker, at: 1 });
  const old = require(path.join(ROOT, 'src/operations/rules/word-types-hold-concept-keys.js'));
  const real = old.violations;
  const handed = [];
  old.violations = async (items, read) => { handed.push(...items.map((i) => i.node)); return real.call(old, items, read); };
  const want = [{ rule: WT, why: 'key-shared', count: 1 }, { rule: WT, why: 'no-json', count: 1 }, { rule: WT, why: 'no-key', count: 4 }, { rule: WT, why: 'unreadable-json', count: 4 }];
  try {
    const d = ok(await call(s, { scope: 'graph', rules: WT, limit: '200' }), 'a shared key');
    assert(!d.violations.some((v) => v.subject.key === seed.k.halfChamp) && d.violations.length === seed.FINDINGS.length - 1, `the shared key's finding is gone, the others stay; got ${show(d.violations.map((v) => v.subject.key))}`);
    assert(handed.length > 0 && !handed.includes(seed.k.halfChamp), `the old rule is never handed the shared key; got ${show(handed.length)}`);
    assert(show(d.notJudged) === show(want), `key-shared once (not rex's or walker's, whose twins are a tag and a change entry), and no-key for the unkeyed node held twice, the unlabelled node, '' and 5; got ${show(d.notJudged)}`);
    const paged = await pages(s, { scope: 'graph', rules: WT, limit: '1' });
    assert(show(paged[paged.length - 1].notJudged) === show(want) && paged.slice(0, -1).every((p) => !p.notJudged.some((t) => t.why === 'no-key')), `pages of 1: counted once, on the last; got ${show(paged.map((p) => p.notJudged))}`);
    const out = await keptRule(WT).violations([{ node: seed.k.halfChamp }], readerOf(s));
    assert(show(out.map((x) => [x.unjudged, x.code])) === show([[true, 'key-shared']]), `violations handed the key: key-shared; got ${show(out)}`);
    for (const scope of [seed.k.hound, seed.k.rex]) {
      const one = ok(await call(s, { scope, rules: WT }), `scope ${scope}`);
      assert(!one.notJudged.some((t) => t.why === 'no-key'), `over a concept or a node nothing is counted no-key; got ${show(one.notJudged)}`);
    }
  } finally {
    old.violations = real;
  }
  const read = readerOf(s);
  for (const name of [WT, EV]) {
    for (const scope of [{ kind: 'graph' }, { kind: 'concept', key: seed.k.hound }, { kind: 'node', key: seed.k.rex }]) {
      assert(await keptRule(name).canRun(read, scope) === null, `${name} runs over ${show(scope)}`);
    }
    assert(typeof await keptRule(name).canRun(read, { kind: 'set', key: 'x' }) === 'string', `${name} says why it can't run over a scope it doesn't know`);
  }
});

/**
 * A graph with one enumerated field: bot, whose primary property has the property project, which project's superset
 * ENUMERATES. project's elements: loom and harness, with no author, so they count; low, a peer's, scored below the cutoff.
 * lapsang is an element of tea, not of project. bot(name, fields, more) makes an element of bot's superset, the
 * instance's own, with a json tag holding its bot section; more.json replaces the tag's value, more.tags gives several
 * or none, more.props adds properties.
 */
function enumToy() {
  const s = G.emptyState();
  const h = handOf(s);
  const add = (labels, props) => h.add(labels, { tapestryKey: key(), created_at: 1796400000, ...props });
  const tag = (n, value) => h.link(n, 'HAS_TAG', add(['NostrEventTag', 'TapestryNode'], { uuid: key(), type: 'json', value }));
  const concept = (name, oKey) => {
    const header = add(['ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: `39998:${TA}:${name}`, name, pubkey: TA });
    tag(header, JSON.stringify({ conceptHeader: { oNames: { singular: name, plural: `${name}s` }, oKeys: { singular: oKey, plural: `${oKey}s` } } }));
    const superset = add(['ListItem', 'Superset', 'TapestryNode'], { uuid: `39999:${TA}:${name}-superset`, name: `${name}s`, pubkey: TA });
    h.link(header, 'IS_THE_CONCEPT_FOR', superset);
    return { header, superset };
  };
  const c = { bot: concept('bot', 'bot'), project: concept('project', 'project'), tea: concept('tea', 'tea') };
  const pp = add(['ListItem', 'Property', 'TapestryNode'], { uuid: `39999:${TA}:bot-primary-property`, name: 'bot', pubkey: TA });
  h.link(pp, 'IS_THE_PRIMARY_PROPERTY_FOR', c.bot.header);
  const prop = add(['ListItem', 'Property', 'TapestryNode'], { uuid: `39999:${TA}:bot-project`, name: 'project', pubkey: TA });
  h.link(prop, 'IS_A_PROPERTY_OF', pp);
  h.link(c.project.superset, 'ENUMERATES', prop);
  const element = (holder, name, json, { tags, props = {} } = {}) => {
    const e = add(['ListItem', 'TapestryNode'], { uuid: `39999:${TA}:${name}`, name, ...props });
    for (const v of tags || [json]) tag(e, v);
    h.link(holder, 'HAS_ELEMENT', e);
    return e;
  };
  const loom = element(c.project.superset, 'loom', JSON.stringify({ project: { name: 'loom' } }));
  const harness = element(c.project.superset, 'harness', JSON.stringify({ project: { name: 'harness' } }));
  const peer = 'cc'.repeat(32);
  add(['NostrUser'], { pubkey: peer, influence: 0.01 });
  const low = element(c.project.superset, 'low', JSON.stringify({ project: { name: 'low' } }), { props: { pubkey: peer } });
  const lapsang = element(c.tea.superset, 'lapsang', JSON.stringify({ tea: { name: 'lapsang' } }));
  const bot = (name, fields, more = {}) => element(c.bot.superset, name, JSON.stringify({ word: { slug: name, wordTypes: ['word', 'bot'] }, bot: { name, ...fields } }), { ...more, props: { pubkey: TA, ...(more.props || {}) }, ...(more.json !== undefined ? { tags: [more.json] } : {}) });
  return { s, h, add, tag, concept, c, pp, prop, element, loom, harness, low, lapsang, bot, peer };
}
const ref = (n) => `tapestry:${n.props.tapestryKey}`;

test('CB40: enumerated-value-allowed reads a value as its guard does: on the guard\'s own cases, the same fields and values; its findings and ways on', async () => {
  const EG = require('../../helpers/enumerationGraph');
  const ctx = await EG.prepareLinked('check-brain-enumerated');
  const { c, el, uuid } = ctx;
  // As the guard's suite: a link from a set, which no check reads, and here a field linked from two supersets.
  EG.link(ctx.file, ctx.set.flagship, ctx.f.bot.flag);
  EG.link(ctx.file, ctx.sup.project, ctx.f.bot.twice);
  EG.link(ctx.file, ctx.sup.person, ctx.f.bot.twice);
  const R = EG.ref;
  const cases = {
    name: ['bot', { project: 'Loom' }], slug: ['bot', { project: 'loom' }], address: ['bot', { project: uuid[el.loom] }],
    naddr: ['bot', { project: 'nostr:naddr1qvzqqqr4gupzpqzwyyvl4tw9c5yjxqzwyyvl4tw9c5yjxqzwyyvl4tw9c5yjxqqzq' }],
    upper: ['bot', { project: `tapestry:${el.loom.toUpperCase()}` }], bare: ['bot', { project: el.loom }], empty: ['bot', { project: '' }], number: ['bot', { project: 5 }],
    nobody: ['bot', { project: R(EG.NOBODY) }], notHeld: ['bot', { project: R(el.lapsang) }], header: ['bot', { project: R(c.project) }], superset: ['bot', { project: R(ctx.sup.project) }],
    lo: ['bot', { project: R(el.peerLo) }], atCutoff: ['bot', { project: R(el.atCutoff) }], unscored: ['bot', { project: R(el.unscored) }], adminLow: ['bot', { project: R(el.adminProject) }],
    own: ['bot', { project: R(el.infiniteHarness) }], ownEventless: ['bot', { project: R(el.loom) }], owners: ['bot', { project: R(el.ownersPlan) }], hi: ['bot', { project: R(el.peerHi) }],
    noAuthor: ['bot', { project: R(el.noAuthor) }], deep: ['bot', { project: R(el.deep) }],
    list: ['bot', { projects: [R(el.loom), 'Loom', R(el.peerLo)] }], listOk: ['bot', { projects: [R(el.loom), R(el.infiniteHarness)] }], listEmpty: ['bot', { projects: [] }],
    nullField: ['bot', { nickname: null }], nickRef: ['bot', { nickname: R(el.loom) }], nickBad: ['bot', { nickname: 'Loom' }], absent: ['bot', {}],
    nullItem: ['bot', { pastProjects: [null] }], nullItemRef: ['bot', { pastProjects: [null, R(el.loom)] }], nullItemName: ['bot', { pastProjects: [null, 'A Name'] }],
    setStart: ['bot', { flag: 'not a reference at all', project: 'Loom' }], nested: ['bot', { team: { lead: 'Ada' } }], nestedOk: ['bot', { team: { lead: R(el.ada) } }],
    self: ['person', { mentor: R(el.grace) }], selfBad: ['person', { mentor: 'Grace' }], grok: ['grokBot', { project: 'Infinite Harness' }], grokOk: ['grokBot', { project: R(el.infiniteHarness) }],
    noEnum: ['teaHouse', { project: 'Loom' }], firmwareEdge: ['bot', { spare: 'anything at all' }], twoFields: ['bot', { project: 'Loom', projects: ['Loom'] }],
    twice: ['bot', { twice: 'Loom' }], reasons: ['bot', { projects: [R(EG.NOBODY), R(el.lapsang), R(el.peerLo), 'Loom'] }],
  };
  const s = G.readState(ctx.file);
  const h = handOf(s);
  const supOf = (header) => { const n = h.byKey(header); const r = s.rels.find((x) => x.from === n.eid && x.type === 'IS_THE_CONCEPT_FOR'); return s.nodes.find((x) => x.eid === r.to); };
  const [fw, fw2] = [...fwElements().keys()];
  assert(typeof fw === 'string' && typeof fw2 === 'string', 'setup: two of firmware\'s element addresses');
  const made = {};
  const element = (id, conceptId, fields, { author = TA, address = `39999:${author}:probe-${id.toLowerCase()}`, beside = null, labels = [], noLetter = false } = {}) => {
    const oKey = conceptId;
    const json = EG.elementJson(oKey, fields, `Probe ${id}`);
    const n = h.add(['ListItem', ...labels, 'TapestryNode'], { tapestryKey: key(), uuid: address, kind: 39999, pubkey: author, name: `Probe ${id}`, ...(noLetter ? {} : { created_at: 1796400000 }), ...(beside ? { tapestryOwnSections: JSON.stringify(beside) } : {}) });
    h.link(n, 'HAS_TAG', h.add(['NostrEventTag', 'TapestryNode'], { tapestryKey: key(), uuid: key(), type: 'json', value: JSON.stringify(json) }));
    h.link(supOf(c[conceptId]), 'HAS_ELEMENT', n);
    // The guard judges the JSON a write would store: with a section kept beside, the node's view.
    made[id] = { key: n.props.tapestryKey, concept: c[conceptId], json: beside ? { ...json, ...beside } : json };
  };
  for (const [id, [conceptId, fields]] of Object.entries(cases)) element(id, conceptId, fields);
  // The way on by the node: another author's letter; another author's node with the owner's bot section kept beside it;
  // one of firmware's own.
  element('letter', 'bot', { project: 'Loom' }, { author: EG.OTHER });
  element('beside', 'bot', { project: R(el.infiniteHarness) }, { author: EG.OTHER, beside: { bot: { name: 'Probe beside', project: 'Loom' } } });
  element('firmware', 'bot', { project: 'Loom' }, { address: fw });
  // The concept's section kept beside a node graph update-node can change only there: one of firmware's own, a person
  // node, a placeholder. And another author's node whose only kept section is another concept's.
  const keptBad = { bot: { name: 'Probe kept', project: 'Loom' } };
  element('firmwareBeside', 'bot', { project: R(el.infiniteHarness) }, { address: fw2, beside: keptBad });
  element('personBeside', 'bot', { project: R(el.infiniteHarness) }, { author: EG.OTHER, labels: ['NostrUser'], beside: keptBad });
  element('placeholderBeside', 'bot', { project: R(el.infiniteHarness) }, { author: EG.OTHER, labels: ['NostrEvent'], noLetter: true, beside: keptBad });
  element('otherSection', 'bot', { project: 'Loom' }, { author: EG.OTHER, beside: { teaHouse: { name: 'Probe tea' } } });
  // A person node and a placeholder of this instance's own author, with no section beside: graph update-node refuses
  // their JSON, so the way on is add-to-concept's section, not update-node on the node's JSON.
  element('personOwn', 'bot', { project: 'Loom' }, { labels: ['NostrUser'] });
  element('placeholderOwn', 'bot', { project: 'Loom' }, { labels: ['NostrEvent'], noLetter: true });
  const dir = path.dirname(ctx.file);
  const file = path.join(dir, 'graph-cb40.json');
  G.writeState(file, s);
  const listFile = path.join(dir, 'graph-cb40-listed.json');
  G.writeState(listFile, withFwList(s));
  const madeFile = path.join(dir, 'made-cb40.json');
  fs.writeFileSync(madeFile, JSON.stringify(made));
  const outFile = path.join(dir, 'out-cb40.json');
  const script = path.join(dir, 'child-cb40.js');
  fs.writeFileSync(script, `'use strict';
const fs = require('fs');
const ROOT = ${JSON.stringify(ROOT)};
const out = {};
(async () => {
  try {
    const E = require(ROOT + '/test/helpers/cypherEngine.js');
    const state = JSON.parse(fs.readFileSync(${JSON.stringify(file)}, 'utf8'));
    const made = JSON.parse(fs.readFileSync(${JSON.stringify(madeFile)}, 'utf8'));
    const read = async (q, p) => E.run(state, q, p || {}, { write: false }).rows;
    // The reader, from a copy of the state with the installed-firmware list beside it (story #110).
    const R = require(ROOT + '/src/lib/installedFirmware.js');
    const withList = JSON.parse(fs.readFileSync(${JSON.stringify(listFile)}, 'utf8'));
    const listed = async () => { R.invalidate(); await R.ensure(async (q, p) => E.run(withList, q, p || {}, { write: false }).rows); };
    await listed();
    const guard = require(ROOT + '/src/operations/rules/enumerated-value-allowed.js');
    const rule = require(ROOT + '/src/operations/brain-rules').RULES.find((r) => r.name === 'enumerated-value-allowed').rule;
    out.guard = {};
    for (const [id, m] of Object.entries(made)) {
      out.guard[id] = (await guard.violations([{ concept: m.concept, json: m.json }], read)).map((f) => ({ field: f.field, values: f.values, message: f.message, source: f.source }));
    }
    const items = await rule.scan(read, { kind: 'graph' });
    out.items = items.map((i) => i.node);
    out.check = (await rule.violations(items, read)).map((f) => ({ node: f.item.node, unjudged: f.unjudged === true, code: f.code, key: f.key, values: f.values, reasons: f.reasons, message: f.message, concepts: (f.concepts || []).map((x) => x.tapestryKey), fix: f.fix, choice: f.choice }));
    const g = require(ROOT + '/src/operations/graph.js');
    g.read = read;
    const OPS = require(ROOT + '/src/operations');
    await listed();
    const answer = await OPS.callOperation(OPS.findOperation('rules', 'check-brain'), { scope: 'graph', rules: 'enumerated-value-allowed', limit: '200' }, { via: 'http', caller: { role: 'admin', pubkey: null } }, { source: 'query' });
    out.answer = answer.body && answer.body.data;
    out.status = answer.status;
    if (!out.answer) out.body = answer.body;
  } catch (e) { out.error = String((e && e.stack) || e); }
  fs.writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(out));
  process.exit(0);
})();
`);
  const { spawnSync } = require('child_process');
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 240000 });
  let out = null;
  try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported below */ }
  assert(out && !out.error, `the child answered; got ${out ? out.error : String(child.stderr).slice(-800)}`);

  // Agreement: for each case, the check's fields and values on the element are the guard's on its JSON.
  const fieldsOf = (findings) => {
    const m = new Map();
    for (const f of findings) { if (!m.has(f.field)) m.set(f.field, new Set()); for (const v of f.values) m.get(f.field).add(JSON.stringify(v)); }
    return show([...m.entries()].map(([f, vs]) => [f, [...vs].sort()]).sort((a, b) => byText(a[0], b[0])));
  };
  const checkOf = (id) => out.check.filter((f) => f.node === made[id].key && !f.unjudged);
  for (const id of Object.keys(made)) {
    const theirs = fieldsOf(out.guard[id]);
    const ours = fieldsOf(checkOf(id).map((f) => ({ field: f.key, values: f.values })));
    assert(ours === theirs, `${id}: the check finds what the guard finds; got ${ours} and ${theirs}`);
  }
  assert(Object.keys(made).every((id) => out.items.includes(made[id].key) === (made[id].concept !== c.teaHouse)), 'every element of an enumerated concept is listed, and tea house\'s isn\'t');
  // What each reads a value as: only tapestry:<key in lower case> names an element.
  const reasonsOf = (id) => checkOf(id).flatMap((f) => f.reasons);
  for (const id of ['name', 'slug', 'address', 'naddr', 'upper', 'bare', 'empty', 'number']) assert(show(reasonsOf(id)) === show(['not-a-reference']), `${id}: not-a-reference; got ${show(reasonsOf(id))}`);
  for (const [id, why] of [['nobody', 'names-no-node'], ['notHeld', 'not-in-source'], ['header', 'not-in-source'], ['superset', 'not-in-source'], ['lo', 'not-counted'], ['atCutoff', 'not-counted'], ['unscored', 'not-counted'], ['adminLow', 'not-counted']]) {
    assert(show(reasonsOf(id)) === show([why]), `${id}: ${why}; got ${show(reasonsOf(id))}`);
  }
  for (const id of ['own', 'ownEventless', 'owners', 'hi', 'noAuthor', 'deep', 'listOk', 'listEmpty', 'nullField', 'nickRef', 'absent', 'nullItem', 'nullItemRef', 'nestedOk', 'self', 'grokOk', 'noEnum']) {
    assert(checkOf(id).length === 0, `${id}: nothing found; got ${show(checkOf(id))}`);
  }
  // Story graph-operations-first-slice #123 (ADR 0122 Decision 1): firmware's edge to bot's JSON schema node is read, and
  // 'anything at all' is no slug of person's elements.
  assert(show(checkOf('firmwareEdge').map((f) => [f.key, f.reasons])) === show([['bot.spare', ['not-a-source-value']]]), `firmwareEdge: one finding at bot.spare, not-a-source-value; got ${show(checkOf('firmwareEdge'))}`);
  // A finding: one for each node, concept and field; the guard's message; the concept; no fix.
  const named = checkOf('name')[0];
  assert(checkOf('name').length === 1 && named.code === 'value-not-allowed' && named.key === 'bot.project' && named.message === out.guard.name[0].message, `one finding, its place, the guard's message; got ${show(named)}`);
  assert(show(named.concepts) === show([c.bot]) && named.fix === null && named.choice && /only reports/.test(named.choice.why), `the concept, no fix, a choice; got ${show(named)}`);
  const twice = checkOf('twice');
  const bySuperset = [...out.guard.twice].sort((a, b) => byText(a.source.superset, b.source.superset)).map((g) => g.message).join(' ');
  assert(twice.length === 1 && out.guard.twice.length === 2 && twice[0].message === bySuperset, `a field linked from two supersets is one finding, its messages in the order of the supersets' keys; got ${show([twice, out.guard.twice])}`);
  assert(show(twice[0].values) === show(['Loom']) && show(twice[0].reasons) === show(['not-a-reference']), `its value and its reason, each once; got ${show([twice[0].values, twice[0].reasons])}`);
  assert(show(checkOf('twoFields').map((f) => f.key).sort()) === show(['bot.project', 'bot.projects']), 'two fields, two findings');
  assert(show(checkOf('reasons')[0].reasons) === show(['names-no-node', 'not-in-source', 'not-counted', 'not-a-reference']), `each value's reason, in the values' order; got ${show(checkOf('reasons')[0].reasons)}`);
  // The way on: by the node, then a sentence for each reason, in a fixed order.
  const way = (id) => checkOf(id)[0].choice.wayOn;
  assert(/graph update-node --fields/.test(way('name')) && !/kept beside|lifecycle seed-firmware|its author/.test(way('name')), `the instance's own: graph update-node; got ${show(way('name'))}`);
  assert(/its author/i.test(way('letter')) && /graph unenumerate/.test(way('letter')) && !/kept beside/.test(way('letter')), `another author's letter; got ${show(way('letter'))}`);
  assert(/kept beside/.test(way('beside')) && /graph update-node/.test(way('beside')), `a section kept beside; got ${show(way('beside'))}`);
  assert(/lifecycle seed-firmware/.test(way('firmware')) && /firmware/.test(way('firmware')), `firmware's own; got ${show(way('firmware'))}`);
  seen('enumerated-value-allowed firmware', way('firmware'));
  for (const id of ['firmwareBeside', 'personBeside', 'placeholderBeside']) {
    assert(/kept beside/.test(way(id)) && /graph update-node --fields/.test(way(id)) && !/lifecycle seed-firmware|its author/.test(way(id)), `${id}: the section kept beside, which graph update-node changes; got ${show(way(id))}`);
  }
  assert(/person node or a placeholder/.test(way('personOwn')) && /graph add-to-concept/.test(way('personOwn')) && !/this instance's own node|its author's letter/.test(way('personOwn')), `personOwn: a section from graph add-to-concept, not the node's JSON; got ${show(way('personOwn'))}`);
  assert(/this instance's own node/.test(way('placeholderOwn')) && /graph update-node --fields/.test(way('placeholderOwn')) && !/person node or a placeholder|kept beside/.test(way('placeholderOwn')), `placeholderOwn (filled undated own node): graph update-node on the instance's own node; got ${show(way('placeholderOwn'))}`);
  assert(/its author/.test(way('otherSection')) && !/kept beside/.test(way('otherSection')), `a section kept beside for another concept: the author's letter; got ${show(way('otherSection'))}`);
  const starts = ['name', 'letter', 'beside', 'firmware'].map((id) => way(id).split('. ')[0]);
  assert(new Set(starts).size === 4, `each node's case its own text; got ${show(starts)}`);
  // Each reason's sentence, once, in a fixed order: not-a-reference, names-no-node, not-in-source, not-counted.
  const SAYS = ['graph resolve', 'names no node', 'graph add-to-concept', "owner's point of view"];
  const r = way('reasons');
  const at = SAYS.map((w) => r.indexOf(w));
  assert(at.every((i) => i >= 0) && at.every((i, n) => n === 0 || i > at[n - 1]), `each reason's sentence, in order; got ${show(r)}`);
  for (const [id, n] of [['name', 0], ['nobody', 1], ['notHeld', 2], ['lo', 3]]) {
    assert(SAYS.every((w, m) => way(id).includes(w) === (m === n)), `${id}: its reason's sentence alone; got ${show(way(id))}`);
  }
  // The operation's answer: the walk's ids, each about its node, with the concept and the place.
  assert(out.status === 200 && out.answer && out.answer.cursor === null, `the operation answered; got ${out.status} ${String(show(out.answer || out.body)).slice(0, 600)}`);
  const ans = out.answer.violations.find((v) => v.subject.key === made.name.key);
  assert(ans && /^enumerated-value-allowed:[0-9a-f-]{36}:[0-9a-f]{12}$/.test(ans.id) && ans.key === 'bot.project' && ans.concepts[0].tapestryKey === c.bot && ans.node.tapestryKey === made.name.key && ans.fix === null, `its answer; got ${show(ans)}`);
  assert(out.answer.found === out.check.filter((f) => !f.unjudged).length && out.answer.violations.every((v) => v.rule === EV), `the answer holds every finding; got ${show([out.answer.found, out.check.length])}`);
});


test('CB41: enumerated-value-allowed lists the elements of each concept with an enumerated field, by key, over the graph, a concept and a node', async () => {
  // No ENUMERATES: one read, no item.
  const bare = G.emptyState();
  const plain = handOf(bare);
  plain.add(['ListHeader', 'ConceptHeader', 'TapestryNode'], { tapestryKey: key(), uuid: `39998:${TA}:dog`, name: 'dog' });
  const r0 = readerOf(bare);
  assert(show(await keptRule(EV).scan(r0, { kind: 'graph' }, { after: null, limit: 10, inclusive: false })) === '[]' && r0.sent.length === 1, `no link: one read, nothing; got ${r0.sent.length} reads`);
  const none = ok(await call(bare, { scope: 'graph', rules: EV }), 'no link');
  assert(none.judged === 0 && none.violations.length === 0 && none.notJudged.length === 0, `nothing judged, found or counted; got ${show(none)}`);

  const t = enumToy();
  const bad = t.bot('bad', { project: 'Loom' });
  const good = t.bot('good', { project: ref(t.loom) });
  const blank = t.bot('blank', {});
  // A set under bot's superset, and an element of it; a tag and a change entry held by the superset, neither listed.
  const sub = t.add(['ListItem', 'Set', 'TapestryNode'], { uuid: `39999:${TA}:bot-subset`, name: 'some bots' });
  t.h.link(t.c.bot.superset, 'IS_A_SUPERSET_OF', sub);
  const deep = t.element(sub, 'deep', JSON.stringify({ word: { slug: 'deep', wordTypes: ['word', 'bot'] }, bot: { name: 'deep', project: ref(t.lapsang) } }), { props: { pubkey: TA } });
  t.h.link(t.c.bot.superset, 'HAS_ELEMENT', t.add(['NostrEventTag', 'TapestryNode'], { uuid: key(), type: 'json', value: '{}' }));
  t.h.link(t.c.bot.superset, 'HAS_ELEMENT', t.h.add(['GraphChange'], { tapestryKey: key(), at: 1 }));
  const want = [bad, good, blank, deep].map((n) => n.props.tapestryKey).sort(byText);
  const rule = keptRule(EV);
  const read = readerOf(t.s);
  const keysOf = (items) => items.map((i) => i.node);
  assert(show(keysOf(await rule.scan(read, { kind: 'graph' }, { after: null, limit: 100, inclusive: false }))) === show(want), `bot's elements, a set's included, in key order; got ${show(keysOf(await rule.scan(read, { kind: 'graph' }, { after: null, limit: 100, inclusive: false })))}`);
  // Reads of 1, after and inclusive.
  const one = [];
  let after = null;
  for (;;) {
    const got = keysOf(await rule.scan(read, { kind: 'graph' }, { after, limit: 1, inclusive: false }));
    if (!got.length) break;
    one.push(...got);
    after = got[0];
  }
  assert(show(one) === show(want), `reads of 1 give the same; got ${show(one)}`);
  assert(show(keysOf(await rule.scan(read, { kind: 'graph' }, { after: want[1], limit: 2, inclusive: true }))) === show(want.slice(1, 3)), 'inclusive: from the key itself');
  // The read a page takes (ADR 0060 Decision 3): the sizes, from the count store and the sets' degrees, then the cheaper
  // read, each a key-ordered read cut by LIMIT. Down from the headers (ELEMENTS) while held² ≤ 8 × nodes × limit, from
  // the key's index (LISTED) past it; both list the same page. The toy is small: ELEMENTS.
  const shapes = read.sent.length;
  await rule.scan(read, { kind: 'graph' }, { after: null, limit: 100, inclusive: false });
  const [, sizes, scanRead] = read.sent.slice(shapes);
  assert(read.sent.length - shapes === 3 && /^MATCH \(n:TapestryNode\)\s+WITH count\(n\) AS nodes\b/.test(sizes) && /sum\(COUNT \{ \(s\)-\[:HAS_ELEMENT\]->\(\) \}\) AS held\s*$/.test(sizes), `three reads, the second the sizes; got ${show(read.sent.slice(shapes))}`);
  const sized = (await read(sizes, { concepts: [t.c.bot.header.props.tapestryKey] }))[0];
  assert(show([sized.nodes, sized.held]) === show([t.s.nodes.filter((n) => n.labels.includes('TapestryNode')).length, 6]), `nodes, and held: bot's superset holds five (a tag and a change entry among them), its set one; got ${show(sized)}`);
  const ELEMENTS_READ = /^MATCH \(h:TapestryNode\)-\[:IS_THE_CONCEPT_FOR\]->\(:Superset\)[\s\S]* ORDER BY key LIMIT 100$/;
  const LISTED_READ = /^MATCH \(e:TapestryNode\)\s+WHERE e\.tapestryKey > \$after AND NOT e:GraphChange AND NOT e:NostrEventTag\s+AND EXISTS \{[\s\S]* ORDER BY key LIMIT 100$/;
  assert(ELEMENTS_READ.test(scanRead), `the toy's page: ELEMENTS, cut by LIMIT; got ${show(scanRead)}`);
  const sizedAs = (nodes, held) => {
    const r = async (q, p) => { r.sent.push(String(q)); return /count\(n\) AS nodes/.test(q) ? [{ nodes, held }] : read(q, p); };
    r.sent = [];
    return r;
  };
  for (const [nodes, held, which] of [[1000, 894, 'ELEMENTS'], [1000, 895, 'LISTED'], [10, 1000000, 'LISTED'], [1000000000, 6, 'ELEMENTS'], [0, 0, 'ELEMENTS']]) {
    const r = sizedAs(nodes, held);
    const got = keysOf(await rule.scan(r, { kind: 'graph' }, { after: null, limit: 100, inclusive: false }));
    const last = r.sent[r.sent.length - 1];
    assert((which === 'LISTED' ? LISTED_READ : ELEMENTS_READ).test(last), `${held} held of ${nodes} nodes, pages of 100: ${which}; got ${show(last)}`);
    assert(show(got) === show(want), `${which} lists the same page; got ${show(got)}`);
    const from = keysOf(await rule.scan(r, { kind: 'graph' }, { after: want[0], limit: 2, inclusive: false }));
    assert(show(from) === show(want.slice(1, 3)), `${which}, from a key, two; got ${show(from)}`);
  }
  // A concept: bot's elements; project and tea have no enumerated field.
  assert(show(keysOf(await rule.scan(read, { kind: 'concept', key: t.c.bot.header.props.tapestryKey }))) === show(want), 'over bot, its elements');
  for (const c of [t.c.project, t.c.tea]) assert(show(await rule.scan(read, { kind: 'concept', key: c.header.props.tapestryKey })) === '[]', 'over a concept with no enumerated field, nothing');
  // A node: itself, with no read.
  const quiet = readerOf(t.s);
  assert(show(keysOf(await rule.scan(quiet, { kind: 'node', key: bad.props.tapestryKey }))) === show([bad.props.tapestryKey]) && quiet.sent.length === 0, 'over a node, itself, with no read');
  // A node that is no element of an enumerated concept, with no json tag: listed over the node, judged, and left alone.
  const stray = t.add(['ListItem', 'TapestryNode'], { uuid: `39999:${TA}:stray`, name: 'stray' });
  const strayAt = ok(await call(t.s, { scope: stray.props.tapestryKey, rules: EV }), 'a node no enumerated field reaches');
  assert(strayAt.judged === 1 && strayAt.violations.length === 0 && strayAt.notJudged.length === 0, `judged, nothing found, nothing unjudged; got ${show([strayAt.judged, strayAt.violations, strayAt.notJudged])}`);

  // Through the command: the bad values, in one call and in pages of 1.
  const d = ok(await call(t.s, { scope: 'graph', rules: EV }), 'the toy');
  const found = d.violations.map((v) => [v.subject.key, v.key]);
  assert(show(found) === show([[bad.props.tapestryKey, 'bot.project'], [deep.props.tapestryKey, 'bot.project']].sort((a, b) => byText(a[0], b[0]))), `the two bad values, each about its node; got ${show(found)}`);
  assert(d.judged === 4 && d.notJudged.length === 0 && d.complete === false, `four judged; got ${show([d.judged, d.notJudged])}`);
  const paged = await pages(t.s, { scope: 'graph', rules: EV, limit: '1' });
  assert(show(paged.flatMap((p) => p.violations.map((v) => v.id))) === show(d.violations.map((v) => v.id)), 'pages of 1 give the same ids');
  for (const [scope, n] of [[t.c.bot.header.props.tapestryKey, 2], [bad.props.tapestryKey, 1], [good.props.tapestryKey, 0], [t.c.tea.header.props.tapestryKey, 0]]) {
    const at = ok(await call(t.s, { scope, rules: EV }), `scope ${scope}`);
    assert(at.violations.length === n && show(at.rules) === show([EV]), `over ${scope}, ${n} findings; got ${show(at.violations.map((v) => v.message))}`);
  }
  // The finding's id hangs on the node, the code, the field and the concept, not the values.
  const before = d.violations.find((v) => v.subject.key === bad.props.tapestryKey).id;
  const tag = t.s.rels.find((r) => r.type === 'HAS_TAG' && r.from === bad.eid);
  t.s.nodes.find((n) => n.eid === tag.to).props.value = JSON.stringify({ word: { slug: 'bad', wordTypes: ['word', 'bot'] }, bot: { name: 'bad', project: 'Something Else' } });
  const again = ok(await call(t.s, { scope: bad.props.tapestryKey, rules: EV }), 'another bad value');
  assert(again.violations.length === 1 && again.violations[0].id === before && /Something Else/.test(again.violations[0].message), `the same id for another bad value; got ${show(again.violations.map((v) => [v.id, before]))}`);

  // Two enumerated concepts, and a node in both: crew, whose tea field tea's superset ENUMERATES. Over a concept, its
  // own elements alone; the node in both is judged for each, and its bad value in each found.
  const two = enumToy();
  const crew = two.concept('crew', 'crew');
  const crewPrimary = two.add(['ListItem', 'Property', 'TapestryNode'], { uuid: `39999:${TA}:crew-primary-property`, name: 'crew', pubkey: TA });
  two.h.link(crewPrimary, 'IS_THE_PRIMARY_PROPERTY_FOR', crew.header);
  const crewTea = two.add(['ListItem', 'Property', 'TapestryNode'], { uuid: `39999:${TA}:crew-tea`, name: 'tea', pubkey: TA });
  two.h.link(crewTea, 'IS_A_PROPERTY_OF', crewPrimary);
  two.h.link(two.c.tea.superset, 'ENUMERATES', crewTea);
  const botOnly = two.bot('botOnly', { project: ref(two.loom) });
  const dual = two.element(two.c.bot.superset, 'dual', JSON.stringify({ word: { slug: 'dual', wordTypes: ['word', 'bot', 'crew'] }, bot: { name: 'dual', project: 'Loom' }, crew: { name: 'dual', tea: 'Lapsang' } }), { props: { pubkey: TA } });
  two.h.link(crew.superset, 'HAS_ELEMENT', dual);
  const crewOnly = two.element(crew.superset, 'crewOnly', JSON.stringify({ crew: { name: 'crewOnly', tea: ref(two.lapsang) } }), { props: { pubkey: TA } });
  // squad's one enumerated field is nested, lead under team; and a chain to a node that isn't a header, with an element.
  const squad = two.concept('squad', 'squad');
  const prop2 = (name, under) => { const n = two.add(['ListItem', 'Property', 'TapestryNode'], { uuid: `39999:${TA}:${name}`, name: name.split('-').pop(), pubkey: TA }); two.h.link(n, under[0], under[1]); return n; };
  const squadPrimary = prop2('squad-primary', ['IS_THE_PRIMARY_PROPERTY_FOR', squad.header]);
  const squadLead = prop2('squad-lead', ['IS_A_PROPERTY_OF', prop2('squad-team', ['IS_A_PROPERTY_OF', squadPrimary])]);
  two.h.link(two.c.tea.superset, 'ENUMERATES', squadLead);
  const squadEl = two.element(squad.superset, 'squadEl', JSON.stringify({ squad: { name: 'squadEl', team: { lead: 'Lapsang' } } }), { props: { pubkey: TA } });
  const notHeader = two.add(['TapestryNode'], { uuid: `39999:${TA}:not-a-header`, name: 'not a header' });
  const notHeaderSuperset = two.add(['ListItem', 'Superset', 'TapestryNode'], { uuid: `39999:${TA}:not-a-header-superset`, name: 'its superset' });
  two.h.link(notHeader, 'IS_THE_CONCEPT_FOR', notHeaderSuperset);
  two.h.link(two.c.tea.superset, 'ENUMERATES', prop2('not-a-header-field', ['IS_A_PROPERTY_OF', prop2('not-a-header-primary', ['IS_THE_PRIMARY_PROPERTY_FOR', notHeader])]));
  two.element(notHeaderSuperset, 'underNoHeader', JSON.stringify({ x: { field: 'Lapsang' } }), { props: { pubkey: TA } });
  const k2 = (...ns) => ns.map((n) => n.props.tapestryKey).sort(byText);
  const read2 = readerOf(two.s);
  assert(show(keysOf(await rule.scan(read2, { kind: 'concept', key: two.c.bot.header.props.tapestryKey }))) === show(k2(botOnly, dual)), 'over bot, its elements, not crew\'s');
  assert(show(keysOf(await rule.scan(read2, { kind: 'concept', key: crew.header.props.tapestryKey }))) === show(k2(dual, crewOnly)), 'over crew, its elements, not bot\'s');
  assert(show(keysOf(await rule.scan(read2, { kind: 'graph' }, { after: null, limit: 100, inclusive: false }))) === show(k2(botOnly, dual, crewOnly, squadEl)), 'over the graph, each once: squad\'s too, whose field is nested; none under a node that isn\'t a header');
  const squadFound = (await rule.violations([{ node: squadEl.props.tapestryKey }], read2)).filter((f) => !f.unjudged);
  assert(show(squadFound.map((f) => [f.key, f.values])) === show([['squad.team.lead', ['Lapsang']]]), `squad's nested value found; got ${show(squadFound)}`);
  const dualFound = (await rule.violations([{ node: dual.props.tapestryKey }], read2)).filter((f) => !f.unjudged);
  const dualWant = [['bot.project', two.c.bot.header.props.tapestryKey, ['Loom']], ['crew.tea', crew.header.props.tapestryKey, ['Lapsang']]].sort((a, b) => byText(a[1], b[1]));
  assert(show(dualFound.map((f) => [f.key, ...f.concepts.map((x) => x.tapestryKey), f.values])) === show(dualWant), `the node in both: a finding under each concept; got ${show(dualFound)}`);
  const overCrew = ok(await call(two.s, { scope: crew.header.props.tapestryKey, rules: EV }), 'over crew');
  assert(overCrew.judged === 2 && show(overCrew.violations.map((v) => [v.subject.key, v.key]).sort((a, b) => byText(a[1], b[1]))) === show([[dual.props.tapestryKey, 'bot.project'], [dual.props.tapestryKey, 'crew.tea']]), `over crew: two judged, and the node in both judged whole; got ${show([overCrew.judged, overCrew.violations.map((v) => v.key)])}`);
});

test('CB42: enumerated-value-allowed: a node it can\'t judge is unjudged by kind; a shared key is key-shared; one it can\'t list is no-key, once a check', async () => {
  const store = require(path.join(ROOT, 'src/lib/tapestry-store'));
  const get = store.get;
  try {
    // The store, replaced: it has no entry for the reference, and no LMDB is opened.
    store.get = () => null;
    const t = toy2();
    const d = ok(await call(t.s, { scope: 'graph', rules: EV, limit: '200' }), 'the unjudged');
    const want = [{ rule: EV, why: 'key-shared', count: 1 }, { rule: EV, why: 'no-json', count: 1 }, { rule: EV, why: 'no-key', count: 2 }, { rule: EV, why: 'unreadable-json', count: 6 }];
    assert(show(d.notJudged) === show(want), `by kind; got ${show(d.notJudged)}`);
    assert(show(d.violations.map((v) => v.subject.key)) === show([t.judged, t.sectionsOnly].sort(byText)) && d.judged === 2, `the two nodes it reads are judged, one with only a section kept beside it; got ${show([d.violations.map((v) => v.subject), d.judged])}`);
    const paged = await pages(t.s, { scope: 'graph', rules: EV, limit: '1' });
    const last = paged[paged.length - 1];
    assert(show(last.notJudged) === show(want) && paged.slice(0, -1).every((p) => !p.notJudged.some((x) => x.why === 'no-key')), `pages of 1: no-key counted once, on the last; got ${show(paged.map((p) => p.notJudged))}`);
    const one = ok(await call(t.s, { scope: t.c.bot.header.props.tapestryKey, rules: EV }), 'over bot');
    assert(!one.notJudged.some((x) => x.why === 'no-key'), `over a concept nothing is counted no-key; got ${show(one.notJudged)}`);
    // A store that throws on read: unreadable-json, where the old word-types rule's read would fail the call.
    store.get = () => { throw new Error('the store is unreadable'); };
    const thrown = ok(await call(t.s, { scope: t.lmdb, rules: EV }), 'a store that throws');
    assert(show(thrown.notJudged) === show([{ rule: EV, why: 'unreadable-json', count: 1 }]), `a store that throws: unreadable-json; got ${show(thrown.notJudged)}`);
  } finally {
    store.get = get;
  }
  /** enumToy's graph with a node of each kind it can't judge, and one it judges. */
  function toy2() {
    const t = enumToy();
    t.judged = t.bot('judged', { project: 'Loom' }).props.tapestryKey;
    t.sectionsOnly = t.bot('sectionsOnly', {}, { tags: [], props: { tapestryOwnSections: JSON.stringify({ bot: { name: 'sectionsOnly', project: 'Loom' } }) } }).props.tapestryKey;
    t.bot('mute', {}, { tags: [] });
    t.bot('twoJson', {}, { tags: [JSON.stringify({ bot: { project: 'a' } }), JSON.stringify({ bot: { project: 'b' } })] });
    t.bot('garbled', {}, { json: '{not json' });
    t.bot('listJson', {}, { json: '[1, 2]' });
    t.bot('besideBroken', {}, { props: { tapestryOwnSections: 'not json' } });
    t.bot('besideList', {}, { props: { tapestryOwnSections: '[1]' } });
    t.lmdb = t.bot('lmdbMissing', {}, { json: 'lmdb:no-such-entry' }).props.tapestryKey;
    const twin = t.bot('twinA', { project: 'Loom' });
    t.bot('twinB', { project: 'Loom' }, { props: { tapestryKey: twin.props.tapestryKey } });
    // Two elements it can't list: no TapestryNode label, and a key of ''. A tag and a change entry: neither.
    const unlabelled = t.h.add(['ListItem'], { tapestryKey: key(), uuid: `39999:${TA}:unlabelled`, name: 'unlabelled' });
    t.h.link(t.c.bot.superset, 'HAS_ELEMENT', unlabelled);
    t.bot('blankKey', { project: 'Loom' }, { props: { tapestryKey: '' } });
    t.h.link(t.c.bot.superset, 'HAS_ELEMENT', t.add(['NostrEventTag', 'TapestryNode'], { uuid: key(), type: 'json', value: '{}' }));
    t.h.link(t.c.bot.superset, 'HAS_ELEMENT', t.h.add(['GraphChange'], { at: 1 }));
    return t;
  }
});

test('CB43: the guard\'s check without its options answers as it did; with them, the headers it read and each value\'s reason', async () => {
  const Enum = require(path.join(ROOT, 'src/operations/catalog/graph/_enumerations.js'));
  const R = require(path.join(ROOT, 'src/operations/reads.js'));
  const t = enumToy();
  const bot = t.c.bot.header.props.tapestryKey;
  const read = readerOf(t.s);
  const fields = new Map([[bot, await Enum.enumeratedFieldsOf(read, bot)]]);
  const pov = await R.resolvePov(read, 'owner');
  const items = [{ concept: bot, json: { bot: { name: 'x', project: 'Loom' } } }, { concept: bot, json: { bot: { name: 'y', project: ref(t.lapsang) } } }, { concept: bot, json: { bot: { name: 'z', project: ref(t.loom) } } }];
  const plain = readerOf(t.s);
  const as = await Enum.check(plain, items, { fields, pov });
  assert(as.length === 2 && as.every((f) => !('reasons' in f)) && show(Object.keys(as[0])) === show(['item', 'concept', 'code', 'field', 'values', 'source', 'message']), `without its options, no reasons; got ${show(as.map((f) => Object.keys(f)))}`);
  assert(plain.sent.some((q) => /tapestryKey IN \$keys|UNWIND \$keys/.test(q)), 'it reads its headers');
  const headers = new Map();
  const first = readerOf(t.s);
  const opt = await Enum.check(first, items, { fields, pov, headers, codes: true });
  assert(show(opt.map((f) => f.reasons)) === show([['not-a-reference'], ['not-in-source']]), `each value's reason; got ${show(opt.map((f) => f.reasons))}`);
  assert(show(opt.map(({ reasons, ...f }) => f)) === show(as), 'otherwise the same findings');
  assert(headers.has(bot) && headers.has(t.c.project.header.props.tapestryKey), `the headers it read, kept; got ${show([...headers.keys()])}`);
  const second = readerOf(t.s);
  await Enum.check(second, items, { fields, pov, headers, codes: true });
  assert(second.sent.length === first.sent.length - 1, `a header already kept isn't read again; got ${second.sent.length} and ${first.sent.length} reads`);
});

// ── R3, R5 and R6 (story 61, ADR 0061) ──

const KAPPA = `39998:${TA}:concept-header`;
const SIGMA = `39998:${TA}:superset`;
const R356 = ['r3', 'r5', 'r6'];
/** The findings of R3, R5 and R6, each [rule, code, the node's name], sorted. */
const r356Of = (d) => d.violations.filter((v) => R356.includes(v.rule)).map((v) => [v.rule, v.code, v.node && v.node.name]).sort((a, b) => byText(a.join('|'), b.join('|')));
const brainRule = (name) => B().RULES.find((r) => r.name === name).rule;
const ruleCall = async (t, rules = R356, query = {}) => ok(await call(t.s, { scope: 'graph', rules, ...query }), show(rules));

/**
 * The firmware engine's kernel in today's shapes: the concepts κ (concept-header), ρ (relationship-type), σ
 * (superset) and ν (validation-tool), each header IS_THE_CONCEPT_FOR its superset, each with an intension, a JSON
 * schema IS_THE_JSON_SCHEMA_FOR the header; κ's superset holds the four headers, σ's the four supersets, ν's the four
 * intensions and ρ's the nodes of the four link types. 16 nodes, 24 links; each node has a key, TapestryNode and a
 * letter.
 */
function kernel16() {
  const s = G.emptyState();
  const add = (labels, props) => { const n = { eid: s.nextEid++, labels, props: { tapestryKey: key(), created_at: 1796400000, ...props } }; s.nodes.push(n); return n; };
  const link = (from, type, to) => { const r = { eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }; s.rels.push(r); return r; };
  const concept = (slug, name) => {
    const header = add(['ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: `39998:${TA}:${slug}`, name });
    const superset = add(['ListItem', 'Superset', 'TapestryNode'], { uuid: `39999:${TA}:${slug}-superset`, name: `${name}s` });
    const intension = add(['ListItem', 'JSONSchema', 'TapestryNode'], { uuid: `39999:${TA}:${slug}-intension`, name: `${name} intension` });
    link(header, 'IS_THE_CONCEPT_FOR', superset);
    link(intension, 'IS_THE_JSON_SCHEMA_FOR', header);
    return { header, superset, intension };
  };
  const c = { kappa: concept('concept-header', 'concept header'), rho: concept('relationship-type', 'relationship type'), sigma: concept('superset', 'superset'), nu: concept('validation-tool', 'validation tool') };
  for (const one of Object.values(c)) {
    link(c.kappa.superset, 'HAS_ELEMENT', one.header);
    link(c.sigma.superset, 'HAS_ELEMENT', one.superset);
    link(c.nu.superset, 'HAS_ELEMENT', one.intension);
  }
  for (const type of ['HAS_ELEMENT', 'IS_THE_CONCEPT_FOR', 'IS_A_SUPERSET_OF', 'IS_THE_JSON_SCHEMA_FOR']) {
    link(c.rho.superset, 'HAS_ELEMENT', add(['ListItem', 'TapestryNode'], { uuid: `39999:${TA}:link-type-${type.toLowerCase()}`, name: type }));
  }
  return { s, add, link, c };
}

/** A concept added to the 16-node kernel as the engine's cases add one: its header, superset and intension, in κ's, σ's and ν's supersets unless told. */
function withConcept(t, name, { noK = false, noS = false, noB = false, props = {} } = {}) {
  const header = t.add(['ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: `39998:${TA}:${name}`, name, ...props });
  const superset = t.add(['ListItem', 'Superset', 'TapestryNode'], { uuid: `39999:${TA}:${name}-superset`, name: `${name}s`, ...props });
  const intension = t.add(['ListItem', 'JSONSchema', 'TapestryNode'], { uuid: `39999:${TA}:${name}-intension`, name: `${name} intension`, ...props });
  t.link(header, 'IS_THE_CONCEPT_FOR', superset);
  if (!noK) t.link(t.c.kappa.superset, 'HAS_ELEMENT', header);
  if (!noS) t.link(t.c.sigma.superset, 'HAS_ELEMENT', superset);
  t.link(t.c.nu.superset, 'HAS_ELEMENT', intension);
  if (!noB) t.link(intension, 'IS_THE_JSON_SCHEMA_FOR', header);
  return { header, superset, intension };
}
/** A chain of `n` sets below `top` by IS_A_SUPERSET_OF → the last. */
function chain(t, top, n, name = 'step') {
  let at = top;
  for (let i = 1; i <= n; i++) {
    const next = loose(t, `${name} ${i}`, ['ListItem', 'Set', 'TapestryNode']);
    t.link(at, 'IS_A_SUPERSET_OF', next);
    at = next;
  }
  return at;
}
const THEIRS = 'ee'.repeat(32);
/** Items the 16-node kernel's rules judge: R3 the 4 headers, R5 the 4 headers and the 4 supersets, R6 the 4 supersets. */
const SMALL_JUDGED = 4 + 8 + 4;

test('CB44: R3: a node with an instance and no class thread of κ reaching it is not-a-concept; one with no instance holds', async () => {
  const C = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
  assert(!C.isFirmwareNode(`39998:${TA}:kettle`) && !C.isFirmwareNode(`39999:${TA}:kettles`) && !C.isFirmwareNode(`39998:${TA}:mug`), 'setup: the cases\' own concepts aren\'t firmware\'s');
  const plain = await ruleCall(kernel16());
  assert(show(plain.rules) === show(R356) && r356Of(plain).length === 0 && plain.judged === SMALL_JUDGED && plain.notJudged.length === 0, `the 16-node kernel: nothing, ${SMALL_JUDGED} judged; got ${show([plain.rules, r356Of(plain), plain.judged, plain.notJudged])}`);
  const withKettle = kernel16();
  withConcept(withKettle, 'kettle');
  const control = await ruleCall(withKettle);
  assert(r356Of(control).length === 0 && control.judged === SMALL_JUDGED + 1 + 2, `the 16-node kernel with a concept: nothing; got ${show([r356Of(control), control.judged])}`);

  // The engine's R3 case: a concept outside κ's superset, in ρ's so R1 holds, with an element.
  const t = kernel16();
  const kettle = withConcept(t, 'kettle', { noK: true });
  t.link(t.c.rho.superset, 'HAS_ELEMENT', kettle.header);
  t.link(kettle.superset, 'HAS_ELEMENT', loose(t, 'kettle one'));
  const d = await ruleCall(t);
  assert(show(r356Of(d)) === show([['r3', 'not-a-concept', 'kettle']]), `R3 alone, on kettle; got ${show(r356Of(d))}`);
  assert(d.judged === SMALL_JUDGED + 1 + 1 + 1 && d.found === 1, `judged and found; got ${show([d.judged, d.found])}`);
  // With no element it has no instance, and R3 holds.
  const bare = kernel16();
  const empty = withConcept(bare, 'kettle', { noK: true });
  bare.link(bare.c.rho.superset, 'HAS_ELEMENT', empty.header);
  assert(r356Of(await ruleCall(bare)).length === 0, 'no instance: nothing');
  // Its instance 12 sets below its superset counts; 13 doesn't, as R1 reads a class thread.
  for (const [depth, want] of [[12, [['r3', 'not-a-concept', 'kettle']]], [13, []]]) {
    const deep = kernel16();
    const k = withConcept(deep, 'kettle', { noK: true });
    deep.link(chain(deep, k.superset, depth), 'HAS_ELEMENT', loose(deep, 'deep one'));
    const got = r356Of(await ruleCall(deep, ['r3']));
    assert(show(got) === show(want), `an instance ${depth} sets down: ${show(want)}; got ${show(got)}`);
  }
  // An instance of κ is an element 12 sets below κ's superset at most, as R1 reads a class thread: a header with two
  // supersets 12 sets down is an instance, R5's many-supersets; 13 down it is none, R3's not-a-concept, and R5 doesn't
  // list it (the 13th set, no set, is R6's).
  for (const [depth, want] of [[12, [['r5', 'many-supersets', 'deep header']]], [13, [['r3', 'not-a-concept', 'deep header'], ['r6', 'not-a-set', 'header step 13']]]]) {
    const deep = kernel16();
    const header = loose(deep, 'deep header', ['ListHeader', 'ConceptHeader', 'TapestryNode']);
    deep.link(chain(deep, deep.c.kappa.superset, depth, 'header step'), 'HAS_ELEMENT', header);
    for (const name of ['deep top', 'deep other top']) {
      const top = loose(deep, name, ['ListItem', 'Superset', 'TapestryNode']);
      deep.link(header, 'IS_THE_CONCEPT_FOR', top);
      deep.link(deep.c.sigma.superset, 'HAS_ELEMENT', top);
      deep.link(top, 'HAS_ELEMENT', loose(deep, `${name} one`));
    }
    const got = r356Of(await ruleCall(deep));
    assert(show(got) === show(want), `a header ${depth} sets below κ's superset: ${show(want)}; got ${show(got)}`);
  }
  // A node with no header's label is a concept by its link, as in the engine.
  const unlabelled = kernel16();
  const odd = loose(unlabelled, 'odd concept', ['ListItem', 'TapestryNode']);
  const top = loose(unlabelled, 'odd top', ['ListItem', 'TapestryNode']);
  unlabelled.link(odd, 'IS_THE_CONCEPT_FOR', top);
  unlabelled.link(top, 'HAS_ELEMENT', loose(unlabelled, 'odd one'));
  const u = await ruleCall(unlabelled, ['r3']);
  assert(show(r356Of(u)) === show([['r3', 'not-a-concept', 'odd concept']]), `a concept by its link alone; got ${show(r356Of(u))}`);
});

test('CB45: R5: no-superset, many-supersets, superset-not-in-superset-concept and not-a-set, each the engine\'s case', async () => {
  const cases = [];
  // R5a: a concept with a second superset.
  const two = kernel16();
  const k2 = withConcept(two, 'kettle');
  const extra = loose(two, 'kettle extra', ['ListItem', 'Superset', 'TapestryNode']);
  two.link(k2.header, 'IS_THE_CONCEPT_FOR', extra);
  two.link(two.c.sigma.superset, 'HAS_ELEMENT', extra);
  cases.push(['a second superset', two, [['r5', 'many-supersets', 'kettle']]]);
  // Two links to one superset are one superset: the engine keeps a triple once.
  const twice = kernel16();
  const kt = withConcept(twice, 'kettle');
  twice.link(kt.header, 'IS_THE_CONCEPT_FOR', kt.superset);
  cases.push(['two links to one superset', twice, []]);
  // R5a: a concept in κ's superset with no superset.
  const none = kernel16();
  const mug = none.add(['ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: `39998:${TA}:mug`, name: 'mug' });
  const mugI = none.add(['ListItem', 'JSONSchema', 'TapestryNode'], { uuid: `39999:${TA}:mug-intension`, name: 'mug intension' });
  none.link(none.c.kappa.superset, 'HAS_ELEMENT', mug);
  none.link(none.c.nu.superset, 'HAS_ELEMENT', mugI);
  none.link(mugI, 'IS_THE_JSON_SCHEMA_FOR', mug);
  cases.push(['no superset', none, [['r5', 'no-superset', 'mug']]]);
  // R5b: a superset outside σ's superset.
  const outside = kernel16();
  withConcept(outside, 'kettle', { noS: true });
  cases.push(['a superset outside σ', outside, [['r5', 'superset-not-in-superset-concept', 'kettles']]]);
  // R5c: an element of σ's superset no concept's class thread reaches as a set.
  const orphan = kernel16();
  orphan.link(orphan.c.sigma.superset, 'HAS_ELEMENT', loose(orphan, 'orphan'));
  cases.push(['an instance of σ that is no set', orphan, [['r5', 'not-a-set', 'orphan']]]);
  // R5 (c) asks for a set, not a superset: a set below a concept's superset, in σ's superset, holds.
  const inSigma = kernel16();
  const kin = withConcept(inSigma, 'kettle');
  inSigma.link(inSigma.c.sigma.superset, 'HAS_ELEMENT', chain(inSigma, kin.superset, 1, 'small kettles'));
  cases.push(['a set in σ', inSigma, []]);
  // Controls: the 16-node kernel, alone and with a concept.
  cases.push(['the 16-node kernel', kernel16(), []]);
  const kc = kernel16();
  withConcept(kc, 'kettle');
  cases.push(['the 16-node kernel with a concept', kc, []]);
  for (const [what, t, want] of cases) {
    const d = await ruleCall(t);
    assert(show(r356Of(d)) === show(want), `${what}: ${show(want)}; got ${show(r356Of(d))}`);
  }
  // A node can break two parts: in κ's superset with no superset of its own, and another concept's superset outside σ's.
  const both = kernel16();
  const pot = both.add(['ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: `39998:${TA}:pot`, name: 'pot' });
  both.link(both.c.kappa.superset, 'HAS_ELEMENT', pot);
  const lid = loose(both, 'lid concept', ['ListItem', 'TapestryNode']);
  both.link(lid, 'IS_THE_CONCEPT_FOR', pot);
  const bd = await ruleCall(both, ['r5']);
  assert(show(r356Of(bd)) === show([['r5', 'no-superset', 'pot'], ['r5', 'superset-not-in-superset-concept', 'pot']]), `two codes on one node; got ${show(r356Of(bd))}`);
  const ids = of(bd, 'r5').map((v) => v.id);
  assert(new Set(ids).size === 2 && of(bd, 'r5').every((v) => v.subject.key === pot.props.tapestryKey), `two ids, one subject; got ${show(ids)}`);
  // Its three kinds of item, each listed: the headers in κ's superset, the ends of IS_THE_CONCEPT_FOR, and σ's elements.
  const R5 = brainRule('r5');
  const t = kernel16();
  const loner = loose(t, 'loner header', ['ListHeader', 'ConceptHeader', 'TapestryNode']);
  t.link(t.c.kappa.superset, 'HAS_ELEMENT', loner);
  const end = loose(t, 'end only', ['ListItem', 'TapestryNode']);
  t.link(loose(t, 'start'), 'IS_THE_CONCEPT_FOR', end);
  const member = loose(t, 'member only');
  t.link(t.c.sigma.superset, 'HAS_ELEMENT', member);
  const listed = (await R5.scan(readerOf(t.s), { kind: 'graph' })).map((i) => i.node);
  const want = [...Object.values(t.c).flatMap((c) => [c.header, c.superset]), loner, end, member].map((n) => n.props.tapestryKey).sort();
  assert(show(listed) === show(want), `each kind listed, each once, by key; got ${listed.length} of ${want.length}`);
});

test('CB46: R6: a node an ε or π link starts at that isn\'t a set is not-a-set; a set 12 sets down holds, 13 doesn\'t', async () => {
  // The engine's two R6 cases: an ε from a node in ρ's superset, and a π from an element of a concept's superset.
  const e = kernel16();
  withConcept(e, 'kettle');
  const bag = loose(e, 'bag');
  e.link(e.c.rho.superset, 'HAS_ELEMENT', bag);
  e.link(bag, 'HAS_ELEMENT', loose(e, 'kettle one'));
  const de = await ruleCall(e);
  assert(show(r356Of(de)) === show([['r6', 'not-a-set', 'bag']]), `an ε from bag; got ${show(r356Of(de))}`);
  assert(/starts 1 HAS_ELEMENT link and 0 IS_A_SUPERSET_OF links/.test(of(de, 'r6')[0].message), `the message counts its links; got ${show(of(de, 'r6')[0].message)}`);
  const p = kernel16();
  const k = withConcept(p, 'kettle');
  const pbag = loose(p, 'bag');
  const tee = loose(p, 'tee');
  p.link(k.superset, 'HAS_ELEMENT', pbag);
  p.link(pbag, 'IS_A_SUPERSET_OF', tee);
  p.link(k.superset, 'HAS_ELEMENT', tee);
  const dp = await ruleCall(p);
  assert(show(r356Of(dp)) === show([['r6', 'not-a-set', 'bag']]), `a π from bag; got ${show(r356Of(dp))}`);
  assert(/starts 0 HAS_ELEMENT links and 1 IS_A_SUPERSET_OF link/.test(of(dp, 'r6')[0].message), `the message counts its links; got ${show(of(dp, 'r6')[0].message)}`);
  // Control: a concept with a set under its superset and an element in each.
  const c = kernel16();
  const kc = withConcept(c, 'kettle');
  const small = chain(c, kc.superset, 1, 'small kettles');
  c.link(kc.superset, 'HAS_ELEMENT', loose(c, 'kettle one'));
  c.link(small, 'HAS_ELEMENT', loose(c, 'kettle two'));
  const dc = await ruleCall(c);
  assert(r356Of(dc).length === 0 && dc.judged === SMALL_JUDGED + 1 + 2 + 2, `a concept with a set: nothing; got ${show([r356Of(dc), dc.judged])}`);
  for (const [depth, want] of [[12, []], [13, [['r6', 'not-a-set', 'step 13']]]]) {
    const deep = kernel16();
    const kd = withConcept(deep, 'kettle');
    deep.link(chain(deep, kd.superset, depth), 'HAS_ELEMENT', loose(deep, 'deep one'));
    const got = r356Of(await ruleCall(deep, ['r6']));
    assert(show(got) === show(want), `a set ${depth} sets down: ${show(want)}; got ${show(got)}`);
  }
  // R6 needs no concept: with neither κ nor σ in the graph it runs, and R3 and R5 can't.
  const s = G.emptyState();
  const n = (name) => { const x = { eid: s.nextEid++, labels: ['ListItem', 'TapestryNode'], props: { tapestryKey: key(), name, uuid: `39999:${TA}:${name}`, created_at: 1 } }; s.nodes.push(x); return x; };
  const holder = n('holder');
  s.rels.push({ eid: s.nextEid++, type: 'HAS_ELEMENT', from: holder.eid, to: n('held').eid, props: {} });
  const bareD = ok(await call(s, { scope: 'graph', rules: R356 }), 'no concepts');
  assert(show(bareD.rules) === show(['r6']) && show(r356Of(bareD)) === show([['r6', 'not-a-set', 'holder']]), `R6 alone runs, and finds holder; got ${show([bareD.rules, r356Of(bareD)])}`);
  assert(/^cannot-run: /.test(whyOf(bareD).r3) && /^cannot-run: /.test(whyOf(bareD).r5), `R3 and R5 can't run; got ${show(bareD.notRun.slice(0, 6))}`);
});

test('CB47: R3\'s, R5\'s and R6\'s way on fits the code and the node; each finding has its node, its message, no fix and its id', async () => {
  const C = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
  const t = kernel16();
  // R3: an own header, another author's header, a node with no header's label, and firmware's word header out of κ.
  const withElement = (header, name) => { const s = loose(t, `${name} top`, ['ListItem', 'Superset', 'TapestryNode']); t.link(header, 'IS_THE_CONCEPT_FOR', s); t.link(t.c.sigma.superset, 'HAS_ELEMENT', s); t.link(s, 'HAS_ELEMENT', loose(t, `${name} one`)); return s; };
  const ownHeader = loose(t, 'own header', ['ListHeader', 'ConceptHeader', 'TapestryNode']);
  withElement(ownHeader, 'own header');
  const theirHeader = loose(t, 'their header', ['ListHeader', 'ConceptHeader', 'TapestryNode'], { pubkey: THEIRS });
  withElement(theirHeader, 'their header');
  const notHeader = loose(t, 'not a header');
  withElement(notHeader, 'not a header');
  const fwHeader = loose(t, 'firmware header', ['ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: `39998:${TA}:word` });
  withElement(fwHeader, 'firmware header');
  // R5: no-superset, many-supersets, a superset outside σ (own and firmware's), not-a-set (a set's labels, a plain node, another author's).
  const noSup = loose(t, 'no superset', ['ListHeader', 'ConceptHeader', 'TapestryNode']);
  t.link(t.c.kappa.superset, 'HAS_ELEMENT', noSup);
  const many = withConcept(t, 'kettle');
  const second = loose(t, 'second superset', ['ListItem', 'Superset', 'TapestryNode']);
  t.link(many.header, 'IS_THE_CONCEPT_FOR', second);
  t.link(t.c.sigma.superset, 'HAS_ELEMENT', second);
  const outOwn = withConcept(t, 'mug', { noS: true }).superset;
  const fwSuperset = withConcept(t, 'pan', { noS: true }).superset;
  fwSuperset.props.uuid = `39999:${TA}:word-superset`;
  fwSuperset.props.name = 'firmware superset';
  assert(C.isFirmwareNode(fwSuperset.props.uuid), 'setup: word\'s superset is firmware\'s');
  const setLabelled = loose(t, 'labelled set', ['ListItem', 'Set', 'TapestryNode']);
  const plainMember = loose(t, 'plain member');
  const theirMember = loose(t, 'their member', ['ListItem', 'TapestryNode'], { pubkey: THEIRS });
  for (const n of [setLabelled, plainMember, theirMember]) t.link(t.c.sigma.superset, 'HAS_ELEMENT', n);
  // Firmware's own (story 64): tag's header with no superset, web-of-trust's with a second, and an element of firmware's
  // in σ that is no set.
  const [, fwElement] = [...fwElements().keys()];
  const fwNoSup = loose(t, 'firmware no superset', ['ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: `39998:${TA}:tag` });
  t.link(t.c.kappa.superset, 'HAS_ELEMENT', fwNoSup);
  const fwMany = withConcept(t, 'web-of-trust');
  const fwSecond = loose(t, 'firmware second superset', ['ListItem', 'Superset', 'TapestryNode']);
  t.link(fwMany.header, 'IS_THE_CONCEPT_FOR', fwSecond);
  t.link(t.c.sigma.superset, 'HAS_ELEMENT', fwSecond);
  const fwMember = loose(t, 'firmware member', ['ListItem', 'TapestryNode'], { uuid: fwElement });
  t.link(t.c.sigma.superset, 'HAS_ELEMENT', fwMember);
  for (const n of [fwNoSup, fwMany.header, fwMember]) assert(C.isFirmwareNode(n.props.uuid), `setup: ${n.props.uuid} is firmware's`);
  // R6: firmware's, another author's, a set's labels, a plain node.
  const holder = (name, labels, props) => { const n = loose(t, name, labels, props); t.link(t.c.rho.superset, 'HAS_ELEMENT', n); t.link(n, 'HAS_ELEMENT', loose(t, `${name} held`)); return n; };
  const [fwA] = [...fwElements().keys()];
  const fwHolder = holder('firmware holder', ['ListItem', 'TapestryNode'], { uuid: fwA });
  const theirHolder = holder('their holder', ['ListItem', 'TapestryNode'], { pubkey: THEIRS });
  const setHolder = holder('set holder', ['ListItem', 'Set', 'TapestryNode']);
  const plainHolder = holder('plain holder');
  // A node with a set's label and no address is no set graph link-set takes: its own way on.
  const bareSetHolder = holder('bare set holder', ['ListItem', 'Set', 'TapestryNode']);
  const bareSetMember = loose(t, 'bare set member', ['ListItem', 'Set', 'TapestryNode']);
  t.link(t.c.sigma.superset, 'HAS_ELEMENT', bareSetMember);
  for (const n of [bareSetHolder, bareSetMember]) delete n.props.uuid;
  // Another author's set with an address: graph link-set takes it whoever wrote it, so the set's way on comes first.
  const theirSetHolder = holder('their set holder', ['ListItem', 'Set', 'TapestryNode'], { pubkey: THEIRS });
  const theirSetMember = loose(t, 'their set member', ['ListItem', 'Set', 'TapestryNode'], { pubkey: THEIRS });
  t.link(t.c.sigma.superset, 'HAS_ELEMENT', theirSetMember);

  const d = await ruleCall(t, R356, { limit: '200' });
  const by = new Map(d.violations.filter((v) => R356.includes(v.rule)).map((v) => [`${v.rule}|${v.code}|${v.subject.key}`, v]));
  const check = (rule, code, node, wayOn, not = []) => {
    const f = by.get(`${rule}|${code}|${node.props.tapestryKey}`);
    assert(f, `${node.props.name}: ${rule} ${code}; got ${show([...by.keys()].filter((k) => k.endsWith(node.props.tapestryKey)))}`);
    assert(wayOn.every((w) => w.test(f.choice.wayOn)) && !not.some((w) => w.test(f.choice.wayOn)), `${node.props.name}, ${code}: its way on; got ${show(f.choice.wayOn)}`);
    assert(f.fix === null && /only reports/.test(f.choice.why) && f.node && f.node.tapestryKey === node.props.tapestryKey && f.node.name === node.props.name && f.node.address === node.props.uuid, `${node.props.name}: no fix, a why, and the node; got ${show(f)}`);
    assert(f.message.includes(`"${node.props.name}" (${node.props.uuid})`) && f.message.includes(`labels ${[...node.labels].sort(byText).join(', ')},`), `${node.props.name}: the message names it, its address and its labels by their text; got ${show(f.message)}`);
    assert(new RegExp(`^${rule}:${node.props.tapestryKey}:[0-9a-f]{12}$`).test(f.id) && X().parseId(f.id).rule === rule, `${node.props.name}: its id; got ${f.id}`);
    return f.choice.wayOn;
  };
  const texts = [];
  texts.push(check('r3', 'not-a-concept', ownHeader, [/made-elsewhere/, /graph create-concept/, /graph delete-concept/], [/seed-firmware/, /another author's/]));
  texts.push(check('r3', 'not-a-concept', theirHeader, [/another author's/, /made-elsewhere/], [/seed-firmware/, /delete-concept/]));
  texts.push(check('r3', 'not-a-concept', notHeader, [/isn't a concept header/, /graph remove-relationship refuses a class-thread link/, /made-elsewhere/], [/seed-firmware/]));
  texts.push(seen('r3 firmware', check('r3', 'not-a-concept', fwHeader, [/firmware's own/, /lifecycle seed-firmware/], [/made-elsewhere/, /another author's/])));
  assert(/concept with an instance/.test(by.get(`r3|not-a-concept|${ownHeader.props.tapestryKey}`).message) && by.get(`r3|not-a-concept|${ownHeader.props.tapestryKey}`).message.includes(KAPPA), 'R3\'s message names κ\'s address');
  texts.push(check('r5', 'no-superset', noSup, [/no-superset/, /graph create-concept/, /graph delete-concept refuses it too \(no-superset\)/, /POST \/api\/normalize\/skeleton/], [/seed-firmware/, /deletes one/]));
  texts.push(check('r5', 'many-supersets', many.header, [/graph remove-relationship refuses a class-thread link/, /graph delete-concept/], [/seed-firmware/]));
  assert(/end at 2 nodes/.test(by.get(`r5|many-supersets|${many.header.props.tapestryKey}`).message), 'many-supersets counts them');
  texts.push(check('r5', 'superset-not-in-superset-concept', outOwn, [/made-elsewhere/, /graph create-concept/], [/seed-firmware/]));
  texts.push(seen('r5 superset-not-in-superset-concept firmware', check('r5', 'superset-not-in-superset-concept', fwSuperset, [/firmware's own supersets/, /made-elsewhere/, /--takeAll \(it also rewrites every firmware node edited since\) puts it back, where a plain run leaves it out/, /No run of lifecycle seed-firmware takes out an IS_THE_CONCEPT_FOR link added since that ends at it/, /2026-12-08-install-leaves-supersets-outside-sigma/, /no run of lifecycle seed-firmware puts those there/, /change to the install/], [/nine/, /doesn't put it there/, /makes the memberships the install makes/])));
  assert(by.get(`r5|superset-not-in-superset-concept|${outOwn.props.tapestryKey}`).message.includes(SIGMA), 'R5\'s message names σ\'s address');
  texts.push(check('r5', 'not-a-set', setLabelled, [/graph link-set/, /graph delete-set/], [/remove-from-concept/]));
  texts.push(check('r5', 'not-a-set', plainMember, [/No graph operation takes it out/, /graph remove-from-concept refuses it \(made-elsewhere\)/], [/graph link-set puts it/, /Take it out/]));
  texts.push(check('r5', 'not-a-set', theirMember, [/another author's/], [/link-set/, /remove-from-concept/]));
  texts.push(seen('r5 no-superset firmware', check('r5', 'no-superset', fwNoSup, [/firmware's own concepts/, /--takeAll \(it also rewrites every firmware node edited since\) puts it back, where a plain run leaves it out/, /if its superset is gone, a plain run makes it again/, /No run of lifecycle seed-firmware takes it out of the concept for concepts if it was put there since/], [/no-superset\)/, /another author's/])));
  texts.push(seen('r5 many-supersets firmware', check('r5', 'many-supersets', fwMany.header, [/firmware's own concepts/, /No run of lifecycle seed-firmware takes out an IS_THE_CONCEPT_FOR link added since/], [/puts it back/, /delete-concept/])));
  texts.push(seen('r5 not-a-set firmware', check('r5', 'not-a-set', fwMember, [/firmware's own nodes/, /a plain run of lifecycle seed-firmware puts it back only when the node at its other end is gone too/, /--takeAll \(it also rewrites every firmware node edited since\) puts it back either way/, /No run of lifecycle seed-firmware takes it out of the superset concept/], [/link-set/, /another author's/, /where a plain run leaves it out/])));
  texts.push(seen('r6 firmware', check('r6', 'not-a-set', fwHolder, [/firmware's own/, /lifecycle seed-firmware/], [/another author's/])));
  texts.push(check('r6', 'not-a-set', theirHolder, [/another author's/, /graph delete-node leaves/], [/seed-firmware/]));
  texts.push(check('r6', 'not-a-set', setHolder, [/graph link-set/], [/seed-firmware/, /holds-elements/]));
  texts.push(check('r6', 'not-a-set', plainHolder, [/holds-elements/, /graph remove-relationship refuses a class-thread link/], [/seed-firmware/, /link-set/]));
  for (const [rule, n] of [['r5', theirSetMember], ['r6', theirSetHolder]]) check(rule, 'not-a-set', n, [/graph link-set puts it/, /adds this instance's link and leaves the node as its author wrote it/], [/It is another author's node/]);
  for (const [rule, n, want, not] of [['r6', bareSetHolder, /holds-elements/, /link-set/], ['r5', bareSetMember, /remove-from-concept refuses/, /graph link-set puts it/]]) {
    const f = by.get(`${rule}|not-a-set|${n.props.tapestryKey}`);
    assert(f && want.test(f.choice.wayOn) && !not.test(f.choice.wayOn) && f.node.address === null, `${n.props.name}: no address, its own way on; got ${show(f && [f.choice.wayOn, f.node])}`);
  }
  // Each way on of a rule is its own text.
  const [r3t, r5t, r6t] = [texts.slice(0, 4), texts.slice(4, 14), texts.slice(14)];
  assert(new Set(r3t).size === 4 && new Set(r5t).size === 10 && new Set(r6t).size === 4, `each case its own text; got ${show([new Set(r3t).size, new Set(r5t).size, new Set(r6t).size])}`);
  // violations alone gives the node, own or not.
  const direct = await brainRule('r6').violations([{ node: plainHolder.props.tapestryKey }, { node: theirHolder.props.tapestryKey }], readerOf(t.s));
  for (const [n, own] of [[plainHolder, true], [theirHolder, false]]) {
    const f = direct.find((x) => x.item.node === n.props.tapestryKey);
    assert(f && f.node.own === own && f.node.author === (own ? null : THEIRS), `${n.props.name}: own ${own}; got ${show(f && f.node)}`);
  }
});

test('CB48: what R3, R5 and R6 judge and count: tags and change entries neither; no-key once; placeholders judged; a shared key once', async () => {
  const t = kernel16();
  // A tag and a change entry of every kind: each starts an IS_THE_CONCEPT_FOR link to a superset with an element, ends
  // one, is in κ's and σ's supersets, and starts an ε and a π link.
  for (const labels of [['NostrEventTag', 'TapestryNode'], ['GraphChange', 'TapestryNode'], ['NostrEventTag'], ['GraphChange']]) {
    const x = t.add(labels, { uuid: key(), name: `aside ${labels[0]}` });
    const s = loose(t, `aside top ${labels.join(' ')}`, ['ListItem', 'Superset', 'TapestryNode']);
    t.link(x, 'IS_THE_CONCEPT_FOR', s);
    t.link(t.c.sigma.superset, 'HAS_ELEMENT', s);
    t.link(s, 'HAS_ELEMENT', loose(t, `aside one ${labels.join(' ')}`));
    t.link(loose(t, `aside start ${labels.join(' ')}`, ['ListHeader', 'ConceptHeader', 'TapestryNode']), 'IS_THE_CONCEPT_FOR', x);
    t.link(t.c.kappa.superset, 'HAS_ELEMENT', x);
    t.link(x, 'HAS_ELEMENT', loose(t, `aside held ${labels.join(' ')}`));
    t.link(x, 'IS_A_SUPERSET_OF', loose(t, `aside below ${labels.join(' ')}`));
  }
  const asides = t.s.nodes.filter((n) => n.labels.includes('NostrEventTag') || n.labels.includes('GraphChange')).map((n) => n.props.tapestryKey);
  const read = readerOf(t.s);
  for (const r of R356) {
    const listed = (await brainRule(r).scan(read, { kind: 'graph' })).map((i) => i.node);
    assert(!listed.some((k) => asides.includes(k)), `${r} lists no tag and no change entry`);
    const counted = await brainRule(r).countLeftOut(read, { kind: 'graph' });
    assert(show(counted) === show([{ why: 'no-key', count: 0 }]), `${r} counts none of them; got ${show(counted)}`);
  }

  // Unkeyed nodes of each kind: counted no-key, a node of two kinds once.
  const u = kernel16();
  const unkeyed = (name, labels = ['ListItem', 'TapestryNode'], tapestryKey) => { const n = u.add(labels, { uuid: `39999:${TA}:${name}`, name }); if (tapestryKey === undefined) delete n.props.tapestryKey; else n.props.tapestryKey = tapestryKey; return n; };
  // R3: a node with no key starts an IS_THE_CONCEPT_FOR link.
  u.link(unkeyed('no key concept'), 'IS_THE_CONCEPT_FOR', u.c.kappa.superset);
  // R5: '' in κ's superset and the end of a link (two kinds, once); '{}' in σ's.
  const twoKinds = unkeyed('empty key', ['ListItem', 'TapestryNode'], '');
  u.link(u.c.kappa.superset, 'HAS_ELEMENT', twoKinds);
  u.link(loose(u, 'its concept'), 'IS_THE_CONCEPT_FOR', twoKinds);
  u.link(u.c.sigma.superset, 'HAS_ELEMENT', unkeyed('braces key', ['ListItem', 'TapestryNode'], '{}'));
  // R6: a number for a key starts an ε and a π (once); a key with no TapestryNode starts an ε.
  const numbered = unkeyed('number key', ['ListItem', 'TapestryNode'], 7);
  u.link(numbered, 'HAS_ELEMENT', loose(u, 'n held'));
  u.link(numbered, 'IS_A_SUPERSET_OF', loose(u, 'n below'));
  u.link(numbered, 'HAS_ELEMENT', loose(u, 'n held again'));
  u.link(unkeyed('no label', ['ListItem'], key()), 'HAS_ELEMENT', loose(u, 'l held'));
  const want = [{ rule: 'r3', why: 'no-key', count: 1 }, { rule: 'r5', why: 'no-key', count: 2 }, { rule: 'r6', why: 'no-key', count: 2 }];
  const once = await ruleCall(u);
  assert(show(once.notJudged) === show(want), `no-key by rule, each node once; got ${show(once.notJudged)}`);
  const paged = await pages(u.s, { scope: 'graph', rules: R356, limit: '1' });
  assert(show(paged[paged.length - 1].notJudged) === show(want) && paged[paged.length - 1].judged === once.judged, `pages of 1: the same; got ${show(paged[paged.length - 1].notJudged)}`);
  const rules = R356.map(brainRule);
  let from = null;
  let walked;
  for (let i = 0; i < 100; i++) {
    walked = await X().walk(readerOf(u.s), { kind: 'graph' }, rules, { limit: 200, from, bounds: { read: 1, items: 1, ms: 60000 }, order: (rs) => rs });
    if (!walked.next) break;
    from = walked.next;
  }
  assert(walked.next === null && show(walked.notJudged) === show(want) && walked.judged === once.judged, `calls of one item: the same; got ${show([walked.notJudged, walked.judged])}`);
  assert(show(await brainRule('r3').countLeftOut(readerOf(u.s), { kind: 'node', key: 'k' })) === '[]', 'over another scope, nothing counted');

  // A placeholder, a person node and a card set are judged and found like any node.
  const p = kernel16();
  const kinds = [['placeholder', ['NostrEvent', 'TapestryNode'], { created_at: null }], ['person', ['NostrUser', 'TapestryNode'], {}], ['card set', ['SetOfNostrUserWotMetricsCards', 'TapestryNode'], {}]];
  for (const [name, labels, props] of kinds) {
    const n = loose(p, name, labels, props);
    if (props.created_at === null) delete n.props.created_at;
    const s = loose(p, `${name} top`, ['ListItem', 'Superset', 'TapestryNode']);
    p.link(n, 'IS_THE_CONCEPT_FOR', s);
    p.link(p.c.sigma.superset, 'HAS_ELEMENT', s);
    p.link(s, 'HAS_ELEMENT', loose(p, `${name} one`));
  }
  // A tag with TapestryNode on a judged node's key is no second node for that key.
  const onKey = p.s.nodes.find((n) => n.props.name === 'placeholder');
  p.add(['NostrEventTag', 'TapestryNode'], { tapestryKey: onKey.props.tapestryKey, type: 'json', value: '{}' });
  const pd = await ruleCall(p);
  assert(show(r356Of(pd)) === show(kinds.map(([name]) => ['r3', 'not-a-concept', name]).sort((a, b) => byText(a.join('|'), b.join('|')))) && pd.notJudged.length === 0, `each judged and found; got ${show([r356Of(pd), pd.notJudged])}`);

  // Two nodes on one key, each starting an IS_THE_CONCEPT_FOR link: listed once, key-shared, neither judged.
  const sh = kernel16();
  const a = withConcept(sh, 'kettle', { noK: true });
  const b = withConcept(sh, 'mug', { noK: true });
  b.header.props.tapestryKey = a.header.props.tapestryKey;
  for (const c of [a, b]) sh.link(c.superset, 'HAS_ELEMENT', loose(sh, `${c.header.props.name} one`));
  const listed = (await brainRule('r3').scan(readerOf(sh.s), { kind: 'graph' })).map((i) => i.node);
  assert(listed.filter((k) => k === a.header.props.tapestryKey).length === 1, 'the shared key is listed once');
  const sd = await ruleCall(sh, ['r3']);
  assert(r356Of(sd).length === 0 && show(sd.notJudged) === show([{ rule: 'r3', why: 'key-shared', count: 1 }]), `key-shared once, neither judged; got ${show([r356Of(sd), sd.notJudged])}`);
  const out = await brainRule('r3').violations([{ node: a.header.props.tapestryKey }], readerOf(sh.s));
  assert(show(out.map((x) => [x.unjudged, x.code])) === show([[true, 'key-shared']]), `violations handed it: key-shared; got ${show(out)}`);
});

test('CB49: R3\'s, R5\'s and R6\'s items come in the order of their keys, in one call, page by page and read by read', async () => {
  const t = kernel16();
  // Concepts outside κ's and σ's supersets, each with an element: findings for R3 and R5; holders for R6.
  for (let i = 0; i < 6; i++) {
    const c = withConcept(t, `kettle${i}`, { noK: true, noS: i % 2 === 0 });
    t.link(t.c.rho.superset, 'HAS_ELEMENT', c.header);
    t.link(c.superset, 'HAS_ELEMENT', loose(t, `kettle${i} one`));
    const bag = loose(t, `bag${i}`);
    t.link(c.superset, 'HAS_ELEMENT', bag);
    t.link(bag, 'HAS_ELEMENT', loose(t, `bag${i} one`));
  }
  const once = await ruleCall(t);
  for (const r of R356) {
    const keys = of(once, r).map((v) => v.subject.key);
    assert(keys.length >= 3 && show(keys) === show([...keys].sort()), `${r}: by key; got ${show(keys.length)}`);
  }
  const paged = await pages(t.s, { scope: 'graph', rules: R356, limit: '1' });
  assert(show(paged.flatMap((p) => p.violations.map((v) => v.id))) === show(once.violations.map((v) => v.id)) && paged[paged.length - 1].judged === once.judged, 'pages of 1 give the one call\'s findings and totals');
  const rules = R356.map(brainRule);
  for (const size of [1, 2, 3]) {
    const small = await X().walk(readerOf(t.s), { kind: 'graph' }, rules, { limit: 200, bounds: { read: size, items: 1000, ms: 60000 }, order: (rs) => rs });
    assert(show(small.page.map((x) => x.id)) === show(once.violations.map((v) => v.id)) && small.judged === once.judged, `${size} a read; got ${show([small.page.length, small.judged])}`);
  }
  // The scan alone: a page from a key, inclusive or not, at most `limit`; R5's three kinds merged, each key once.
  const read = readerOf(t.s);
  for (const r of R356) {
    const all = (await brainRule(r).scan(read, { kind: 'graph' })).map((i) => i.node);
    assert(all.length >= 6 && show(all) === show([...new Set(all)].sort()), `${r}: rising, each once; got ${all.length}`);
    const from = all[2];
    const inc = (await brainRule(r).scan(read, { kind: 'graph' }, { after: from, limit: 2, inclusive: true })).map((i) => i.node);
    const exc = (await brainRule(r).scan(read, { kind: 'graph' }, { after: from, limit: 2 })).map((i) => i.node);
    assert(show(inc) === show(all.slice(2, 4)) && show(exc) === show(all.slice(3, 5)), `${r}: inclusive from the key, exclusive past it; got ${show([inc, exc])}`);
    let bad = null;
    try { await brainRule(r).scan(read, { kind: 'graph' }, { after: null, limit: 0 }); } catch (e) { bad = e; }
    assert(bad && /limit/.test(bad.message), `${r}: a page with no limit is the scan's error`);
  }
});

test('CB50: R5 on a fresh install\'s shape: each superset left under set\'s superset alone is superset-not-in-superset-concept, superset\'s own among them', async () => {
  const s = G.emptyState();
  const add = (labels, props) => { const n = { eid: s.nextEid++, labels, props: { tapestryKey: key(), created_at: 1796400000, pubkey: TA, ...props } }; s.nodes.push(n); return n; };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  const concept = (slug) => {
    const header = add(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: `39998:${TA}:${slug}`, name: slug });
    const superset = add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: `39999:${TA}:${slug}-superset`, name: `${slug} superset` });
    link(header, 'IS_THE_CONCEPT_FOR', superset);
    return { header, superset };
  };
  const c = Object.fromEntries(['concept-header', 'superset', 'set', 'word', 'relationship-type', 'validation-tool', 'list', 'image'].map((slug) => [slug, concept(slug)]));
  const S = (slug) => c[slug].superset;
  for (const one of Object.values(c)) link(S('concept-header'), 'HAS_ELEMENT', one.header);
  // Set's superset above superset's; set's superset an element of itself; word's above the others'.
  link(S('set'), 'IS_A_SUPERSET_OF', S('superset'));
  link(S('set'), 'HAS_ELEMENT', S('set'));
  for (const slug of Object.keys(c)) if (slug !== 'word') link(S('word'), 'IS_A_SUPERSET_OF', S(slug));
  // Most supersets are elements of superset's superset; three, superset's own among them, of set's superset alone.
  const left = ['superset', 'word', 'validation-tool'];
  for (const slug of Object.keys(c)) link(left.includes(slug) ? S('set') : S('superset'), 'HAS_ELEMENT', S(slug));
  const C = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
  assert(left.every((slug) => C.isFirmwareNode(S(slug).props.uuid)), 'setup: each is firmware\'s own superset');
  const d = ok(await call(s, { scope: 'graph', rules: R356 }), 'the install\'s shape');
  assert(show(d.rules) === show(R356), `all three run; got ${show(d.rules)}`);
  const want = left.map((slug) => ['r5', 'superset-not-in-superset-concept', `${slug} superset`]).sort((a, b) => byText(a.join('|'), b.join('|')));
  assert(show(r356Of(d)) === show(want), `the supersets left under set's superset, and nothing else; got ${show(r356Of(d))}`);
  for (const f of of(d, 'r5')) assert(/firmware's own supersets/.test(f.choice.wayOn) && /change to the install/.test(f.choice.wayOn), `${f.node.name}: the install's way on; got ${show(f.choice.wayOn)}`);
});

test('CB51: R3 and R5 can\'t run without κ, R5 without σ, and say why; R6 needs neither; behind canRun, no-address', async () => {
  const cannot = (d, rule, address) => {
    assert(!d.rules.includes(rule) && /^cannot-run: /.test(whyOf(d)[rule]) && whyOf(d)[rule].includes(address) && /lifecycle seed-firmware/.test(whyOf(d)[rule]), `${rule}: cannot-run, naming ${address} and the install; got ${show(whyOf(d)[rule])}`);
    seen(`${rule} cannot-run`, whyOf(d)[rule]);
  };
  const gone = (t, which) => { const h = t.c[which].header; t.s.rels = t.s.rels.filter((r) => r.from !== h.eid && r.to !== h.eid); t.s.nodes = t.s.nodes.filter((n) => n !== h); };
  const unlinked = (t, which) => { const h = t.c[which].header; t.s.rels = t.s.rels.filter((r) => !(r.from === h.eid && r.type === 'IS_THE_CONCEPT_FOR')); };
  const unlabelled = (t, which) => { const h = t.c[which].header; h.labels = h.labels.filter((l) => l !== 'TapestryNode'); };
  for (const [what, change] of [['gone', gone], ['without its link', unlinked], ['without TapestryNode', unlabelled]]) {
    const tk = kernel16();
    change(tk, 'kappa');
    const dk = await ruleCall(tk);
    cannot(dk, 'r3', KAPPA);
    cannot(dk, 'r5', KAPPA);
    assert(/every concept with an element would be a finding/.test(whyOf(dk).r3) && show(dk.rules) === show(['r6']), `κ ${what}: R6 alone runs; got ${show(dk.rules)}`);
    const ts = kernel16();
    change(ts, 'sigma');
    const ds = await ruleCall(ts);
    cannot(ds, 'r5', SIGMA);
    assert(/every superset would be a finding/.test(whyOf(ds).r5) && show(ds.rules) === show(['r3', 'r6']), `σ ${what}: R3 and R6 run; got ${show(ds.rules)}`);
  }
  // κ is the node at firmwareUuid('concept-header'): moved there, it is found; with only the old address held, R3 can't run.
  const C = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
  const before = C.firmwareUuid;
  const moved = `39998:${TA}:concept-header-moved`;
  C.firmwareUuid = (slug) => (slug === 'concept-header' ? moved : before(slug));
  try {
    const m = kernel16();
    cannot(await ruleCall(m), 'r3', moved);
    m.c.kappa.header.props.uuid = moved;
    const there = await ruleCall(m);
    assert(show(there.rules) === show(R356) && r356Of(there).length === 0, `κ found at the moved address; got ${show([there.rules, r356Of(there)])}`);
  } finally {
    C.firmwareUuid = before;
  }
  // No address for κ or σ: cannot-run, naming the assistant's key; behind canRun, each item no-address.
  for (const slug of ['concept-header', 'superset']) {
    C.firmwareUuid = (s) => (s === slug ? null : before(s));
    try {
      const d = await ruleCall(kernel16());
      assert(/^cannot-run: /.test(whyOf(d).r5) && /assistant key/.test(whyOf(d).r5) && whyOf(d).r5.includes(slug), `no address for ${slug}: r5 cannot-run; got ${show(whyOf(d).r5)}`);
      if (slug === 'concept-header') assert(/^cannot-run: .*assistant key/.test(whyOf(d).r3), `no address for κ: r3 cannot-run; got ${show(whyOf(d).r3)}`);
    } finally {
      C.firmwareUuid = before;
    }
  }
  const t = kernel16();
  const item = { node: t.c.kappa.header.props.tapestryKey };
  for (const [rule, field] of [['r3', 'kappa'], ['r5', 'kappa'], ['r5', 'sigma']]) {
    const r = brainRule(rule);
    const handles = r.handles;
    r.handles = () => ({ ...handles(), [field]: null });
    try {
      const out = await r.violations([item, item], readerOf(t.s));
      assert(show(out.map((x) => [x.unjudged, x.code])) === show([[true, 'no-address']]), `${rule} with no ${field}: no-address, once; got ${show(out)}`);
    } finally {
      r.handles = handles;
    }
  }
  for (const rule of R356) {
    for (const scope of [{ kind: 'concept', key: 'k' }, { kind: 'node', key: 'k' }]) {
      assert(/whole graph/.test(await brainRule(rule).canRun(readerOf(t.s), scope)), `${rule} over ${scope.kind}: the whole graph only`);
    }
  }
});

test('CB52: R6 reads down from the sets while every ε and π link starts at one, and from the links otherwise; both list the same', async () => {
  const R6 = brainRule('r6');
  const FROM_LINKS = /^MATCH \(a\)-\[:HAS_ELEMENT\]->\(\)/;
  const FROM_SETS = /^MATCH \(\)-\[:IS_THE_CONCEPT_FOR\]->\(\)-\[:IS_A_SUPERSET_OF\*0\.\.12\]->\(a\)/;
  const sentBy = async (t, fn) => { const read = readerOf(t.s); const got = await fn(read); return { got, sent: read.sent.map((q) => q.trim()) }; };
  // A set under two parents, as every set below word's superset and another is on an installed brain: summed once.
  const healthy = () => { const t = kernel16(); const k = withConcept(t, 'kettle'); const low = chain(t, k.superset, 2, 'kettle set'); t.link(k.superset, 'IS_A_SUPERSET_OF', low); t.link(low, 'HAS_ELEMENT', loose(t, 'kettle one')); return t; };
  // A graph where every link starts at a set: three size reads, then from the sets; never a walk of the element links.
  const h = healthy();
  const scanned = await sentBy(h, (read) => R6.scan(read, { kind: 'graph' }, { after: null, limit: 100 }));
  assert(scanned.sent.length === 4 && /count\(r\)/.test(scanned.sent[0]) && /count\(r\)/.test(scanned.sent[1]) && /sum\(COUNT/.test(scanned.sent[2]) && FROM_SETS.test(scanned.sent[3]) && /LIMIT 100$/.test(scanned.sent[3]), `sizes, then from the sets; got ${show(scanned.sent.map((q) => q.slice(0, 60)))}`);
  assert(!scanned.sent.some((q) => FROM_LINKS.test(q)), 'no read walks the element links');
  const counted = await sentBy(h, (read) => R6.countLeftOut(read, { kind: 'graph' }));
  assert(counted.sent.length === 4 && FROM_SETS.test(counted.sent[3]) && show(counted.got) === show([{ why: 'no-key', count: 0 }]), `the count from the sets too; got ${show(counted.sent.map((q) => q.slice(0, 60)))}`);
  assert(await R6.readFrom(readerOf(h.s)) === 'sets', 'readFrom: sets');
  // Both reads list the same keys over it, whole and a page at a time.
  const T6 = require(path.join(ROOT, 'src/operations/brain-rules/_thread.js'));
  const all = async (t, from, page) => (await T6.scan(readerOf(t.s), R6.kinds(from), page)).map((i) => i.node);
  const bySets = await all(h, 'sets');
  assert(bySets.length === 7 && show(bySets) === show(await all(h, 'links')), `the same keys; got ${show([bySets.length])}`);
  for (let i = 0; i < bySets.length; i++) {
    const page = { after: i ? bySets[i - 1] : null, limit: 1 };
    assert(show(await all(h, 'sets', page)) === show(await all(h, 'links', page)), `page ${i + 1} of 1: the same`);
  }
  assert(show(await T6.countNoKey(readerOf(h.s), R6.kinds('sets'))) === show(await T6.countNoKey(readerOf(h.s), R6.kinds('links'))), 'the same count');
  // A node that isn't a set starts an ε link, or a π link, or a set 13 deep starts one: from the links, and it is listed.
  const breaks = [
    ['an ε from a node', (t) => { const bag = loose(t, 'bag'); t.link(bag, 'HAS_ELEMENT', loose(t, 'bag one')); return bag; }],
    ['a π from a node', (t) => { const bag = loose(t, 'bag'); t.link(bag, 'IS_A_SUPERSET_OF', loose(t, 'bag below')); return bag; }],
    ['a set 13 deep', (t) => { const deep = chain(t, t.c.kappa.superset, 13, 'deep'); t.link(deep, 'HAS_ELEMENT', loose(t, 'deep one')); return deep; }],
  ];
  for (const [what, make] of breaks) {
    const t = healthy();
    const bad = make(t);
    assert(await R6.readFrom(readerOf(t.s)) === 'links', `${what}: readFrom links`);
    const s = await sentBy(t, (read) => R6.scan(read, { kind: 'graph' }, { after: null, limit: 100 }));
    assert(s.sent.slice(3).every((q) => /^MATCH \(a\)-\[:(HAS_ELEMENT|IS_A_SUPERSET_OF)\]->\(\)/.test(q)) && s.got.some((i) => i.node === bad.props.tapestryKey), `${what}: from the links, and listed; got ${show(s.sent.map((q) => q.slice(0, 50)))}`);
    assert(show(r356Of(await ruleCall(t, ['r6']))) === show([['r6', 'not-a-set', bad.props.name]]), `${what}: found`);
  }
  // A tag that starts an ε link sends R6 to the links, and lists nothing new.
  const tagged = healthy();
  const tag = tagged.add(['NostrEventTag', 'TapestryNode'], { uuid: key(), type: 'json', value: '{}' });
  tagged.link(tag, 'HAS_ELEMENT', loose(tagged, 'tag one'));
  assert(await R6.readFrom(readerOf(tagged.s)) === 'links', 'a tag\'s ε: links');
  assert(show((await R6.scan(readerOf(tagged.s), { kind: 'graph' })).map((i) => i.node)) === show(bySets.length ? await all(tagged, 'sets') : []), 'the same items as from the sets');
  let refused = null;
  try { R6.kinds('nodes'); } catch (e) { refused = e; }
  assert(refused, 'kinds refuses a read it doesn\'t have');
});

// ── R4, R7 and R9 (story 62) ──

const RHO = `39998:${TA}:relationship-type`;
const NU = `39998:${TA}:validation-tool`;
const TAU = `39998:${TA}:set`;
const R479 = ['r4', 'r7', 'r9'];
/** The findings of R4, R7 and R9, each [rule, code, the node's name], sorted. */
const r479Of = (d) => d.violations.filter((v) => R479.includes(v.rule)).map((v) => [v.rule, v.code, v.node && v.node.name]).sort((a, b) => byText(a.join('|'), b.join('|')));
const sorted = (list) => [...list].sort((a, b) => byText(a.join('|'), b.join('|')));
/** The set concept τ, added to the kernel as the engine's cases add it; with `under`, set's superset is above σ's. */
function withTau(t, { under = true } = {}) {
  const tau = withConcept(t, 'set');
  if (under) t.link(tau.superset, 'IS_A_SUPERSET_OF', t.c.sigma.superset);
  return tau;
}
/** `n` made an element of the supersets of the kernel's concepts named, by their keys in t.c. */
const into = (t, n, ...which) => { for (const w of which) t.link(t.c[w].superset, 'HAS_ELEMENT', n); return n; };
const HEADER_LABELS = ['ListHeader', 'ConceptHeader', 'TapestryNode'];

test('CB53: R4: a node of two sorts or more is two-sorts, naming them in the engine\'s order; 12 sets down counts, 13 doesn\'t', async () => {
  const cases = [];
  cases.push(['the 16-node kernel', kernel16(), []]);
  const kc = kernel16();
  withConcept(kc, 'kettle');
  cases.push(['the kernel with a concept', kc, []]);
  // The engine's two R4 cases: a concept in ρ's superset; a concept's superset in ν's.
  const cr = kernel16();
  into(cr, withConcept(cr, 'kettle').header, 'rho');
  cases.push(['a concept that is a relationship type', cr, [['r4', 'two-sorts', 'kettle']]]);
  const si = kernel16();
  into(si, withConcept(si, 'kettle').superset, 'nu');
  cases.push(['a superset that is an intension', si, [['r4', 'two-sorts', 'kettles']]]);
  // The two pairs with a set that hold neither ν nor the other: a relationship type that is a set, a concept that is one.
  const rs = kernel16();
  into(rs, chain(rs, withConcept(rs, 'kettle').superset, 1, 'rs'), 'rho');
  cases.push(['a relationship type that is a set', rs, [['r4', 'two-sorts', 'rs 1']]]);
  const ks = kernel16();
  into(ks, chain(ks, withConcept(ks, 'kettle').superset, 1, 'ks'), 'kappa');
  cases.push(['a concept that is a set', ks, [['r4', 'two-sorts', 'ks 1']]]);
  const three = kernel16();
  into(three, loose(three, 'triple'), 'kappa', 'rho', 'nu');
  cases.push(['three sorts', three, [['r4', 'two-sorts', 'triple']]]);
  const four = kernel16();
  into(four, withConcept(four, 'kettle').superset, 'kappa', 'rho', 'nu');
  cases.push(['four sorts', four, [['r4', 'two-sorts', 'kettles']]]);
  for (const [what, t, want] of cases) {
    const d = await ruleCall(t, ['r4']);
    assert(show(d.rules) === show(['r4']) && show(r479Of(d)) === show(want), `${what}: ${show(want)}; got ${show([d.rules, r479Of(d)])}`);
  }
  const message = async (t) => of(await ruleCall(t, ['r4']), 'r4')[0].message;
  const order = (m, parts) => parts.every((p, i) => m.includes(p) && (i === 0 || m.indexOf(parts[i - 1]) < m.indexOf(p)));
  const m1 = await message(cr);
  assert(/is of 2 sorts/.test(m1) && order(m1, ['a concept,', 'a relationship type,']) && m1.includes(KAPPA) && m1.includes(RHO) && !m1.includes('a set,'), `concept, then relationship type, with their addresses; got ${show(m1)}`);
  const m2 = await message(si);
  assert(/is of 2 sorts/.test(m2) && order(m2, ['a set,', 'an intension,']) && m2.includes(NU) && m2.includes('IS_THE_CONCEPT_FOR'), `set, then intension; got ${show(m2)}`);
  const m3 = await message(rs);
  assert(/is of 2 sorts/.test(m3) && order(m3, ['a relationship type,', 'a set,']) && !m3.includes('a concept,'), `relationship type, then set; got ${show(m3)}`);
  const m4 = await message(ks);
  assert(/is of 2 sorts/.test(m4) && order(m4, ['a concept,', 'a set,']) && !m4.includes('an intension,'), `concept, then set; got ${show(m4)}`);
  assert(/is of 3 sorts/.test(await message(three)) && order(await message(three), ['a concept,', 'a relationship type,', 'an intension,']), 'three sorts, in order');
  assert(/is of 4 sorts/.test(await message(four)) && order(await message(four), ['a concept,', 'a relationship type,', 'a set,', 'an intension,']), 'four sorts, in order');
  // An instance 12 sets below ρ's superset counts; 13 doesn't. A set 12 sets below a superset is one; 13 isn't.
  for (const [depth, want] of [[12, [['r4', 'two-sorts', 'kettle']]], [13, []]]) {
    const t = kernel16();
    t.link(chain(t, t.c.rho.superset, depth), 'HAS_ELEMENT', withConcept(t, 'kettle').header);
    const got = r479Of(await ruleCall(t, ['r4']));
    assert(show(got) === show(want), `a concept ${depth} sets below ρ's superset: ${show(want)}; got ${show(got)}`);
  }
  for (const [depth, want] of [[12, [['r4', 'two-sorts', 'step 12']]], [13, []]]) {
    const t = kernel16();
    into(t, chain(t, withConcept(t, 'kettle').superset, depth), 'nu');
    const got = r479Of(await ruleCall(t, ['r4']));
    assert(show(got) === show(want), `a node ${depth} sets below a superset, in ν's: ${show(want)}; got ${show(got)}`);
  }
  // Its items: the instances of κ, ρ and ν, each once, by key.
  const t = kernel16();
  const both = into(t, loose(t, 'both'), 'kappa', 'rho');
  const listed = (await brainRule('r4').scan(readerOf(t.s), { kind: 'graph' })).map((i) => i.node);
  const want = [...Object.values(t.c).flatMap((c) => [c.header, c.intension]), ...t.s.nodes.filter((n) => /:link-type-/.test(n.props.uuid || '')), both].map((n) => n.props.tapestryKey).sort();
  assert(show(listed) === show(want), `κ's, ρ's and ν's instances, each once, by key; got ${listed.length} of ${want.length}`);
});

test('CB54: R7: not-validated, not-an-intension and validates-many, each the engine\'s case; two links hold; two intensions are validated-many', async () => {
  const SCHEMA = 'IS_THE_JSON_SCHEMA_FOR';
  const cases = [];
  cases.push(['the 16-node kernel', kernel16(), []]);
  const kc = kernel16();
  withConcept(kc, 'kettle');
  cases.push(['the kernel with a concept', kc, []]);
  const noB = kernel16();
  withConcept(noB, 'kettle', { noB: true });
  cases.push(['a concept no link validates', noB, [['r7', 'not-validated', 'kettle']]]);
  const two = kernel16();
  two.link(withConcept(two, 'kettle').intension, SCHEMA, two.c.kappa.header);
  cases.push(['an intension that validates κ too', two, [['r7', 'validated-many', 'concept header'], ['r7', 'validates-many', 'kettle intension']]]);
  const x = kernel16();
  const kx = withConcept(x, 'kettle', { noB: true });
  const xn = loose(x, 'x');
  x.link(kx.superset, 'HAS_ELEMENT', xn);
  x.link(xn, SCHEMA, kx.header);
  cases.push(['an element of the concept that validates it', x, [['r7', 'not-an-intension', 'x']]]);
  const twice = kernel16();
  const kt = withConcept(twice, 'kettle');
  twice.link(kt.intension, SCHEMA, kt.header);
  cases.push(['two links from one intension to one concept', twice, []]);
  const pair = kernel16();
  const kp = withConcept(pair, 'kettle');
  pair.link(into(pair, loose(pair, 'second intension', ['ListItem', 'JSONSchema', 'TapestryNode']), 'nu'), SCHEMA, kp.header);
  cases.push(['two intensions for one concept', pair, [['r7', 'validated-many', 'kettle']]]);
  // Two links from each of two intensions: the sources are counted, each once.
  const pairTwice = kernel16();
  const kq = withConcept(pairTwice, 'kettle');
  const second = into(pairTwice, loose(pairTwice, 'second intension', ['ListItem', 'JSONSchema', 'TapestryNode']), 'nu');
  pairTwice.link(second, SCHEMA, kq.header);
  pairTwice.link(second, SCHEMA, kq.header);
  pairTwice.link(kq.intension, SCHEMA, kq.header);
  cases.push(['two intensions for one concept, each with two links', pairTwice, [['r7', 'validated-many', 'kettle']]]);
  // Two nodes validate one concept, and one of them is no intension: both findings, each on its node.
  const mixed = kernel16();
  const km = withConcept(mixed, 'kettle');
  const y = loose(mixed, 'y');
  mixed.link(y, SCHEMA, km.header);
  cases.push(['two nodes for one concept, one no intension', mixed, [['r7', 'not-an-intension', 'y'], ['r7', 'validated-many', 'kettle']]]);
  // Two intensions that end at a node that is no instance of κ, itself an item as a β start: part (a) asks only of κ's.
  const notK = kernel16();
  const kk = withConcept(notK, 'kettle');
  for (const i of [1, 2]) notK.link(into(notK, loose(notK, `pointer ${i}`, ['ListItem', 'JSONSchema', 'TapestryNode']), 'nu'), SCHEMA, kk.intension);
  cases.push(['two intensions for a node that is no concept', notK, []]);
  const both = kernel16();
  const kb = withConcept(both, 'kettle');
  const mb = withConcept(both, 'mug');
  const xb = loose(both, 'x');
  both.link(xb, SCHEMA, kb.header);
  both.link(xb, SCHEMA, mb.header);
  cases.push(['a node outside ν that validates two', both, [['r7', 'not-an-intension', 'x'], ['r7', 'validated-many', 'kettle'], ['r7', 'validated-many', 'mug'], ['r7', 'validates-many', 'x']]]);
  for (const [what, t, want] of cases) {
    const d = await ruleCall(t, ['r7']);
    assert(show(d.rules) === show(['r7']) && show(r479Of(d)) === show(want), `${what}: ${show(want)}; got ${show([d.rules, r479Of(d)])}`);
  }
  const msg = async (t, code) => of(await ruleCall(t, ['r7']), 'r7').find((f) => f.code === code).message;
  assert((await msg(noB, 'not-validated')).includes(KAPPA) && /no IS_THE_JSON_SCHEMA_FOR link ends at it/.test(await msg(noB, 'not-validated')), 'not-validated names κ and the link');
  assert((await msg(x, 'not-an-intension')).includes(NU), 'not-an-intension names ν');
  assert(/links to 2 nodes/.test(await msg(two, 'validates-many')), 'validates-many counts them');
  const vm = await msg(pairTwice, 'validated-many');
  assert(vm.includes(KAPPA) && /IS_THE_JSON_SCHEMA_FOR links from 2 nodes end at it/.test(vm) && /2 nodes validate this concept, where one intension validates a concept/.test(vm), `validated-many names κ and counts the nodes, each once; got ${show(vm)}`);
  const md = await ruleCall(mixed, ['r7']);
  assert(of(md, 'r7').find((f) => f.code === 'validated-many').subject.key === km.header.props.tapestryKey && of(md, 'r7').find((f) => f.code === 'not-an-intension').subject.key === y.props.tapestryKey, 'validated-many on the concept, not-an-intension on the node');
  const bd = await ruleCall(both, ['r7']);
  const onX = of(bd, 'r7').filter((f) => f.code !== 'validated-many');
  assert(onX.length === 2 && new Set(onX.map((f) => f.id)).size === 2 && onX.every((f) => f.subject.key === xb.props.tapestryKey), 'two ids, one subject');
  // Its items: κ's instances and the nodes a β link starts at, each once, by key.
  const listed = (await brainRule('r7').scan(readerOf(x.s), { kind: 'graph' })).map((i) => i.node);
  const want = [...Object.values(x.c).flatMap((c) => [c.header, c.intension]), kx.header, xn].map((n) => n.props.tapestryKey).sort();
  assert(show(listed) === show(want), `κ's instances and β's starts, each once; got ${listed.length} of ${want.length}`);
});

test('CB55: R9: with τ above σ\'s superset nothing; without, every superset; a set outside τ; a π end that isn\'t a set holds', async () => {
  const under = kernel16();
  withTau(under);
  const du = await ruleCall(under, ['r9']);
  assert(show(du.rules) === show(['r9']) && r479Of(du).length === 0 && du.judged === 5, `τ above σ's superset: nothing, the 5 supersets judged; got ${show([du.rules, r479Of(du), du.judged])}`);
  const over = kernel16();
  withTau(over, { under: false });
  const want = ['concept headers', 'relationship types', 'supersets', 'validation tools', 'sets'].map((n) => ['r9', 'not-in-set-concept', n]);
  assert(show(r479Of(await ruleCall(over, ['r9']))) === show(sorted(want)), 'τ not above σ\'s superset: each superset, set\'s own among them');
  // A set under κ's superset, outside τ; put in τ's superset, it holds.
  const t = kernel16();
  const tau = withTau(t);
  const tee = chain(t, t.c.kappa.superset, 1, 'tee');
  const dt = await ruleCall(t, ['r9']);
  assert(show(r479Of(dt)) === show([['r9', 'not-in-set-concept', 'tee 1']]), `a set outside τ; got ${show(r479Of(dt))}`);
  const m = of(dt, 'r9')[0].message;
  assert(m.includes(TAU) && /isn't an instance of τ/.test(m) && /IS_THE_CONCEPT_FOR/.test(m), `the message names τ; got ${show(m)}`);
  t.link(tau.superset, 'HAS_ELEMENT', tee);
  assert(r479Of(await ruleCall(t, ['r9'])).length === 0, 'in τ\'s superset: nothing');
  // A π link between two nodes that aren't sets: its end is an item, and holds here (its start is R6's).
  const p = kernel16();
  withTau(p);
  const below = loose(p, 'below');
  p.link(loose(p, 'above'), 'IS_A_SUPERSET_OF', below);
  const dp = await ruleCall(p, ['r9']);
  assert(r479Of(dp).length === 0 && dp.judged === 6, `a π end that isn't a set: judged, nothing; got ${show([r479Of(dp), dp.judged])}`);
  // A node 12 sets below a superset is a set; 13 below isn't.
  for (const [depth, want2] of [[12, [['r9', 'not-in-set-concept', 'step 12']]], [13, []]]) {
    const d = kernel16();
    const dtau = withTau(d);
    chain(d, withConcept(d, 'kettle').superset, depth);
    for (const n of d.s.nodes.filter((x) => /^step \d+$/.test(x.props.name || '') && Number(x.props.name.slice(5)) < depth)) d.link(dtau.superset, 'HAS_ELEMENT', n);
    const got = r479Of(await ruleCall(d, ['r9']));
    assert(show(got) === show(want2), `${depth} sets down, the ones above in τ: ${show(want2)}; got ${show(got)}`);
  }
});

test('CB56: what R4, R7 and R9 judge and count: tags and change entries neither; no-key once; placeholders judged; a shared key once', async () => {
  const t = kernel16();
  withTau(t);
  for (const labels of [['NostrEventTag', 'TapestryNode'], ['GraphChange', 'TapestryNode'], ['NostrEventTag'], ['GraphChange']]) {
    const x = into(t, t.add(labels, { uuid: key(), name: `aside ${labels.join(' ')}` }), 'kappa', 'rho', 'nu');
    t.link(x, 'IS_THE_JSON_SCHEMA_FOR', t.c.kappa.header);
    t.link(loose(t, `aside start ${labels.join(' ')}`, HEADER_LABELS), 'IS_THE_CONCEPT_FOR', x);
    t.link(t.c.kappa.superset, 'IS_A_SUPERSET_OF', x);
  }
  const asides = t.s.nodes.filter((n) => n.labels.includes('NostrEventTag') || n.labels.includes('GraphChange')).map((n) => n.props.tapestryKey);
  for (const r of R479) {
    const listed = (await brainRule(r).scan(readerOf(t.s), { kind: 'graph' })).map((i) => i.node);
    assert(!listed.some((k) => asides.includes(k)), `${r} lists no tag and no change entry`);
    assert(show(await brainRule(r).countLeftOut(readerOf(t.s), { kind: 'graph' })) === show([{ why: 'no-key', count: 0 }]), `${r} counts none of them`);
  }
  // Unkeyed nodes of each kind, counted no-key, a node of two kinds once.
  const u = kernel16();
  withTau(u);
  const unkeyed = (name, labels = ['ListItem', 'TapestryNode'], tapestryKey) => { const n = u.add(labels, { uuid: `39999:${TA}:${name}`, name }); if (tapestryKey === undefined) delete n.props.tapestryKey; else n.props.tapestryKey = tapestryKey; return n; };
  into(u, unkeyed('no key node'), 'kappa', 'rho');
  into(u, unkeyed('braces key', ['ListItem', 'TapestryNode'], '{}'), 'nu');
  u.link(unkeyed('number key', ['ListItem', 'TapestryNode'], 7), 'IS_THE_JSON_SCHEMA_FOR', u.c.kappa.header);
  u.link(loose(u, 'its concept'), 'IS_THE_CONCEPT_FOR', unkeyed('no label', ['ListItem'], key()));
  const want = [{ rule: 'r4', why: 'no-key', count: 2 }, { rule: 'r7', why: 'no-key', count: 2 }, { rule: 'r9', why: 'no-key', count: 1 }];
  const once = await ruleCall(u, R479);
  assert(show(once.notJudged) === show(want), `no-key by rule, each node once; got ${show(once.notJudged)}`);
  const paged = await pages(u.s, { scope: 'graph', rules: R479, limit: '1' });
  assert(show(paged[paged.length - 1].notJudged) === show(want) && paged[paged.length - 1].judged === once.judged, `pages of 1: the same; got ${show(paged[paged.length - 1].notJudged)}`);
  // A placeholder, a person node and a card set of two sorts are judged and found.
  const p = kernel16();
  const kinds = [['placeholder', ['NostrEvent', 'TapestryNode'], { created_at: null }], ['person', ['NostrUser', 'TapestryNode'], {}], ['card set', ['SetOfNostrUserWotMetricsCards', 'TapestryNode'], {}]];
  for (const [name, labels, props] of kinds) {
    const n = into(p, loose(p, name, labels, props), 'rho', 'nu');
    if (props.created_at === null) delete n.props.created_at;
  }
  // A tag that carries TapestryNode and a judged node's key is neither judged nor read for its sorts.
  const tagged = p.s.nodes.find((n) => n.props.name === 'person');
  p.add(['NostrEventTag', 'TapestryNode'], { uuid: key(), name: 'a tag on the person' }).props.tapestryKey = tagged.props.tapestryKey;
  const pd = await ruleCall(p, ['r4']);
  assert(show(r479Of(pd)) === show(sorted(kinds.map(([name]) => ['r4', 'two-sorts', name]))) && pd.notJudged.length === 0, `each judged and found; got ${show([r479Of(pd), pd.notJudged])}`);
  // Two nodes on one key, each of two sorts: listed once, key-shared, neither judged.
  const sh = kernel16();
  const a = into(sh, loose(sh, 'shared a'), 'rho', 'nu');
  into(sh, loose(sh, 'shared b'), 'rho', 'nu').props.tapestryKey = a.props.tapestryKey;
  const listed = (await brainRule('r4').scan(readerOf(sh.s), { kind: 'graph' })).map((i) => i.node);
  assert(listed.filter((k) => k === a.props.tapestryKey).length === 1, 'the shared key is listed once');
  const sd = await ruleCall(sh, ['r4']);
  assert(r479Of(sd).length === 0 && show(sd.notJudged) === show([{ rule: 'r4', why: 'key-shared', count: 1 }]), `key-shared once, neither judged; got ${show([r479Of(sd), sd.notJudged])}`);
  for (const r of R479) {
    const out = await brainRule(r).violations([{ node: a.props.tapestryKey }], readerOf(sh.s));
    assert(show(out.map((y) => [y.unjudged, y.code])) === show([[true, 'key-shared']]), `${r} handed it: key-shared; got ${show(out)}`);
  }
});

test('CB57: R4\'s, R7\'s and R9\'s items come in the order of their keys, in one call, page by page and read by read', async () => {
  const t = kernel16();
  withTau(t, { under: false });
  for (let i = 0; i < 6; i++) into(t, withConcept(t, `kettle${i}`, { noB: i % 2 === 0 }).header, 'rho');
  const once = await ruleCall(t, R479);
  for (const r of R479) {
    const keys = of(once, r).map((v) => v.subject.key);
    assert(keys.length >= 3 && show(keys) === show([...keys].sort()), `${r}: by key; got ${show(keys.length)}`);
  }
  const paged = await pages(t.s, { scope: 'graph', rules: R479, limit: '1' });
  assert(show(paged.flatMap((p) => p.violations.map((v) => v.id))) === show(once.violations.map((v) => v.id)) && paged[paged.length - 1].judged === once.judged, 'pages of 1 give the one call\'s findings and totals');
  const rules = R479.map(brainRule);
  for (const size of [1, 2, 3]) {
    const small = await X().walk(readerOf(t.s), { kind: 'graph' }, rules, { limit: 200, bounds: { read: size, items: 1000, ms: 60000 }, order: (rs) => rs });
    assert(show(small.page.map((x) => x.id)) === show(once.violations.map((v) => v.id)) && small.judged === once.judged, `${size} a read; got ${show([small.page.length, small.judged])}`);
  }
  const read = readerOf(t.s);
  for (const r of R479) {
    const all = (await brainRule(r).scan(read, { kind: 'graph' })).map((i) => i.node);
    assert(all.length >= 6 && show(all) === show([...new Set(all)].sort()), `${r}: rising, each once; got ${all.length}`);
    const inc = (await brainRule(r).scan(read, { kind: 'graph' }, { after: all[2], limit: 2, inclusive: true })).map((i) => i.node);
    const exc = (await brainRule(r).scan(read, { kind: 'graph' }, { after: all[2], limit: 2 })).map((i) => i.node);
    assert(show(inc) === show(all.slice(2, 4)) && show(exc) === show(all.slice(3, 5)), `${r}: inclusive from the key, exclusive past it; got ${show([inc, exc])}`);
  }
});

test('CB58: R4\'s, R7\'s and R9\'s way on fits the code and the node; each finding has its node, its message, no fix and its id', async () => {
  const C = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
  const [fwA, fwB, fwC] = [...fwElements().keys()];
  assert(fwA && fwB && fwC && [fwA, fwB, fwC].every((a) => C.isFirmwareNode(a)), 'setup: three of firmware\'s own addresses');
  const SCHEMA = 'IS_THE_JSON_SCHEMA_FOR';
  const t = kernel16();
  withTau(t);
  const kettle = withConcept(t, 'kettle');
  const mug = withConcept(t, 'mug');
  // R4: firmware's own, another author's, a concept header, a JSON schema, a superset, the instance's own, a JSON
  // schema with no address.
  const fw4 = into(t, loose(t, 'firmware sorts', ['ListItem', 'TapestryNode'], { uuid: fwA }), 'rho', 'nu');
  const their4 = into(t, loose(t, 'their sorts', ['ListItem', 'TapestryNode'], { pubkey: THEIRS }), 'rho', 'nu');
  const header4 = into(t, withConcept(t, 'pot').header, 'rho');
  const schema4 = into(t, withConcept(t, 'pan').intension, 'rho');
  const set4 = into(t, withConcept(t, 'jug').superset, 'nu');
  const own4 = into(t, loose(t, 'own sorts'), 'rho', 'nu');
  const bare4 = into(t, loose(t, 'bare schema', ['ListItem', 'JSONSchema', 'TapestryNode']), 'rho', 'nu');
  delete bare4.props.uuid;
  // Labels graph add-to-concept and graph remove-from-concept refuse by: a superset with no address, a property; a Set
  // only with one. A header by either label alone; another author's header.
  const bareSup4 = into(t, loose(t, 'bare superset', ['ListItem', 'Superset', 'TapestryNode']), 'rho', 'nu');
  delete bareSup4.props.uuid;
  const prop4 = into(t, loose(t, 'a property', ['ListItem', 'Property', 'TapestryNode']), 'rho', 'nu');
  const bareSet4 = into(t, loose(t, 'bare set', ['ListItem', 'Set', 'TapestryNode']), 'rho', 'nu');
  delete bareSet4.props.uuid;
  const list4 = into(t, loose(t, 'list header', ['ListHeader', 'TapestryNode']), 'rho', 'nu');
  const conc4 = into(t, loose(t, 'concept header only', ['ConceptHeader', 'TapestryNode']), 'rho', 'nu');
  const theirHeader4 = into(t, loose(t, 'their header', HEADER_LABELS, { pubkey: THEIRS }), 'rho', 'nu');
  // R7: not-validated (firmware's, another author's, own); not-an-intension (firmware's, another author's, a JSON
  // schema, own); validates-many (firmware's, another author's, own).
  const fwConcept = into(t, loose(t, 'firmware concept', HEADER_LABELS, { uuid: `39998:${TA}:word` }), 'kappa');
  const theirConcept = into(t, loose(t, 'their concept', HEADER_LABELS, { pubkey: THEIRS }), 'kappa');
  const ownConcept = withConcept(t, 'cup', { noB: true }).header;
  // validated-many (ADR 0062 Amendment 1): firmware's own concept, another author's, and the instance's own (kettle,
  // which the validators below and kettle's intension validate).
  const twoIntensions = (header) => { for (const i of [1, 2]) t.link(into(t, loose(t, `${header.props.name} intension ${i}`), 'nu'), SCHEMA, header); return header; };
  const fwPair = twoIntensions(into(t, loose(t, 'firmware pair', HEADER_LABELS, { uuid: `39998:${TA}:dog` }), 'kappa'));
  assert(C.isFirmwareNode(fwPair.props.uuid), 'setup: dog\'s header is firmware\'s');
  const theirPair = twoIntensions(into(t, loose(t, 'their pair', HEADER_LABELS, { pubkey: THEIRS }), 'kappa'));
  const validator = (name, labels, props) => { const n = loose(t, name, labels, props); t.link(n, SCHEMA, kettle.header); return n; };
  const fwVal = validator('firmware validator', ['ListItem', 'TapestryNode'], { uuid: fwB });
  const theirVal = validator('their validator', ['ListItem', 'TapestryNode'], { pubkey: THEIRS });
  const schemaVal = validator('loose schema', ['ListItem', 'JSONSchema', 'TapestryNode']);
  const ownVal = validator('own validator');
  const many = (name, props) => { const n = into(t, loose(t, name, ['ListItem', 'TapestryNode'], props), 'nu'); t.link(n, SCHEMA, kettle.header); t.link(n, SCHEMA, mug.header); return n; };
  const fwMany = many('firmware many', { uuid: fwC });
  const theirMany = many('their many', { pubkey: THEIRS });
  t.link(kettle.intension, SCHEMA, mug.header);
  // R9: firmware's own superset, another author's, a set with an address, a set by its links alone.
  const jar = withConcept(t, 'jar', { noS: true }).superset;
  jar.props.uuid = `39999:${TA}:word-superset`;
  jar.props.name = 'firmware superset';
  assert(C.isFirmwareNode(jar.props.uuid), 'setup: word\'s superset is firmware\'s');
  const theirSet = withConcept(t, 'bowl', { noS: true, props: { pubkey: THEIRS } }).superset;
  const ownSet = chain(t, kettle.superset, 1, 'own set');
  const plainSet = loose(t, 'plain set');
  t.link(kettle.superset, 'IS_A_SUPERSET_OF', plainSet);
  const bareSet9 = loose(t, 'bare set below', ['ListItem', 'Set', 'TapestryNode']);
  delete bareSet9.props.uuid;
  t.link(kettle.superset, 'IS_A_SUPERSET_OF', bareSet9);

  const d = await ruleCall(t, R479, { limit: '200' });
  const by = new Map(d.violations.filter((v) => R479.includes(v.rule)).map((v) => [`${v.rule}|${v.code}|${v.subject.key}`, v]));
  const check = (rule, code, node, wayOn, not = []) => {
    const f = by.get(`${rule}|${code}|${node.props.tapestryKey}`);
    assert(f, `${node.props.name}: ${rule} ${code}; got ${show([...by.keys()].filter((k) => k.endsWith(node.props.tapestryKey)))}`);
    assert(wayOn.every((w) => w.test(f.choice.wayOn)) && !not.some((w) => w.test(f.choice.wayOn)), `${node.props.name}, ${code}: its way on; got ${show(f.choice.wayOn)}`);
    assert(f.fix === null && /only reports/.test(f.choice.why) && f.node && f.node.tapestryKey === node.props.tapestryKey && f.node.name === node.props.name && f.node.address === (node.props.uuid || null), `${node.props.name}: no fix, a why, and the node; got ${show(f)}`);
    assert(f.message.includes(node.props.uuid ? `"${node.props.name}" (${node.props.uuid})` : `"${node.props.name}" (${node.props.tapestryKey})`) && f.message.includes(`labels ${[...node.labels].sort(byText).join(', ')},`), `${node.props.name}: the message names it and its labels; got ${show(f.message)}`);
    assert(new RegExp(`^${rule}:${node.props.tapestryKey}:[0-9a-f]{12}$`).test(f.id) && X().parseId(f.id).rule === rule, `${node.props.name}: its id; got ${f.id}`);
    return f.choice.wayOn;
  };
  const r4t = [
    seen('r4 firmware', check('r4', 'two-sorts', fw4, [/firmware's own/, /firmware-membership/, /lifecycle seed-firmware\) keeps a membership added since/], [/another author's/])),
    check('r4', 'two-sorts', their4, [/another author's/, /author-claim/], [/seed-firmware/]),
    check('r4', 'two-sorts', header4, [/concept header/, /made-elsewhere/, /graph delete-concept/, /graph remove-relationship refuses/, /graph unlink-set refuses/], [/seed-firmware/]),
    check('r4', 'two-sorts', list4, [/concept header/], [/seed-firmware/]),
    check('r4', 'two-sorts', conc4, [/concept header/], [/seed-firmware/]),
    check('r4', 'two-sorts', theirHeader4, [/another author's/, /author-claim/], [/concept header/, /seed-firmware/]),
    check('r4', 'two-sorts', schema4, [/JSON schema, superset, set or property/, /made-elsewhere/, /graph delete-set/], [/seed-firmware/]),
    check('r4', 'two-sorts', set4, [/JSON schema, superset, set or property/], [/seed-firmware/]),
    check('r4', 'two-sorts', own4, [/graph remove-from-concept takes it out/, /unless it is an instance of a concept whose elements another graph operation makes/, /no concept but word/, /graph remove-relationship refuses/, /graph unlink-set refuses a node that isn't a set by its labels and address \(not-a-set\)/], [/seed-firmware/, /JSON schema, superset, set or property/]),
    check('r4', 'two-sorts', bare4, [/JSON schema, superset, set or property/, /made-elsewhere/], [/graph remove-from-concept takes it out/]),
    check('r4', 'two-sorts', bareSup4, [/JSON schema, superset, set or property/, /made-elsewhere/], [/graph remove-from-concept takes it out/]),
    check('r4', 'two-sorts', prop4, [/JSON schema, superset, set or property/, /made-elsewhere/], [/graph remove-from-concept takes it out/]),
    check('r4', 'two-sorts', bareSet4, [/graph remove-from-concept takes it out/, /graph unlink-set refuses/], [/JSON schema, superset, set or property/]),
  ];
  const r7t = [
    seen('r7 not-validated firmware', check('r7', 'not-validated', fwConcept, [/firmware's own concepts/, /reserved-type/, /doesn't put back a link/], [/another author's/, /skeleton/])),
    check('r7', 'not-validated', theirConcept, [/another author's concept/, /reserved-type/], [/seed-firmware/, /delete-concept/, /skeleton/]),
    check('r7', 'not-validated', ownConcept, [/reserved-type/, /graph create-concept makes each concept/, /graph set-schema refuses a concept with none linked \(no-schema\)/, /POST \/api\/normalize\/skeleton with node "schema" makes a JSON schema and its link/, /makes a second schema and leaves the first unlinked/, /shared-part/], [/seed-firmware/]),
    seen('r7 not-an-intension firmware', check('r7', 'not-an-intension', fwVal, [/firmware's own nodes/, /graph add-to-concept puts a node/, /doesn't put back a membership/], [/another author's/])),
    check('r7', 'not-an-intension', theirVal, [/another author's node/, /fits that concept's schema/, /reserved-type/], [/seed-firmware/]),
    check('r7', 'not-an-intension', schemaVal, [/concept's JSON schema/, /made-elsewhere/, /graph delete-concept/], [/seed-firmware/]),
    check('r7', 'not-an-intension', ownVal, [/graph add-to-concept puts it in the validation tool concept once its JSON fits that concept's schema \(invalid-fields otherwise\)/, /unless it is an instance of a concept whose elements another graph operation makes/, /reserved-type/], [/seed-firmware/, /It is a concept's JSON schema/]),
    seen('r7 validates-many firmware', check('r7', 'validates-many', fwMany, [/firmware's own nodes/, /reserved-type/, /keeps a link added since/], [/another author's/])),
    check('r7', 'validates-many', theirMany, [/another author's node/, /reserved-type/], [/seed-firmware/, /shared-part/]),
    check('r7', 'validates-many', kettle.intension, [/reserved-type/, /shared-part/], [/seed-firmware/, /another author's/]),
    seen('r7 validated-many firmware', check('r7', 'validated-many', fwPair, [/firmware's own concepts/, /reserved-type/, /firmware-concept/, /keeps a link added since/, /graph delete-node deletes an extra one/, /firmware-node/], [/It is another author's/, /--take/])),
    check('r7', 'validated-many', theirPair, [/another author's concept/, /reserved-type/, /not-own-node/, /graph delete-node deletes an extra one/], [/seed-firmware/, /shared-part/]),
    check('r7', 'validated-many', kettle.header, [/reserved-type/, /graph set-schema refuses a concept with more than one JSON schema node \(no-schema\)/, /graph delete-node deletes an extra one/, /made-elsewhere/, /graph delete-concept deletes the concept with every JSON schema that validates it/, /shared-part/], [/seed-firmware/, /It is another author's/]),
  ];
  const r9t = [
    seen('r9 firmware', check('r9', 'not-in-set-concept', jar, [/firmware's own sets/, /made-elsewhere/, /doesn't put back a membership/], [/another author's/])),
    check('r9', 'not-in-set-concept', theirSet, [/another author's set/, /made-elsewhere/], [/seed-firmware/]),
    check('r9', 'not-in-set-concept', ownSet, [/graph create-set makes each set/, /graph delete-set/], [/seed-firmware/]),
    check('r9', 'not-in-set-concept', plainSet, [/class-thread links alone/, /graph remove-relationship refuses/, /graph unlink-set refuses/], [/seed-firmware/, /create-set makes/]),
    check('r9', 'not-in-set-concept', bareSet9, [/class-thread links alone/, /graph unlink-set refuses/], [/create-set makes/]),
  ];
  assert(new Set(r4t).size === 5 && new Set(r7t).size === 13 && new Set(r9t).size === 4, `each case its own text; got ${show([new Set(r4t).size, new Set(r7t).size, new Set(r9t).size])}`);
  assert(show(r479Of(d).filter(([r]) => r === 'r7').map(([, c, n]) => `${c} ${n}`)) === show([...['not-an-intension firmware validator', 'not-an-intension loose schema', 'not-an-intension own validator', 'not-an-intension their validator', 'not-validated cup', 'not-validated firmware concept', 'not-validated their concept', 'validated-many firmware pair', 'validated-many kettle', 'validated-many mug', 'validated-many their pair', 'validates-many firmware many', 'validates-many kettle intension', 'validates-many their many']].sort()), `R7: these and no more; got ${show(r479Of(d).filter(([r]) => r === 'r7'))}`);
});

test('CB59: R4 and R7 can\'t run without κ, ρ or ν; R9 has the engine\'s gate, no-set-concept; behind canRun, no-address', async () => {
  const cannot = (d, rule, address) => {
    assert(!d.rules.includes(rule) && /^cannot-run: /.test(whyOf(d)[rule]) && whyOf(d)[rule].includes(address) && /lifecycle seed-firmware/.test(whyOf(d)[rule]), `${rule}: cannot-run, naming ${address} and the install; got ${show(whyOf(d)[rule])}`);
    seen(`${rule} cannot-run`, whyOf(d)[rule]);
  };
  const gone = (t, h) => { t.s.rels = t.s.rels.filter((r) => r.from !== h.eid && r.to !== h.eid); t.s.nodes = t.s.nodes.filter((n) => n !== h); };
  const unlinked = (t, h) => { t.s.rels = t.s.rels.filter((r) => !(r.from === h.eid && r.type === 'IS_THE_CONCEPT_FOR')); };
  const unlabelled = (t, h) => { h.labels = h.labels.filter((l) => l !== 'TapestryNode'); };
  const at = { kappa: KAPPA, rho: RHO, nu: NU };
  for (const [what, change] of [['gone', gone], ['without its link', unlinked], ['without TapestryNode', unlabelled]]) {
    for (const which of ['kappa', 'rho', 'nu']) {
      const t = kernel16();
      withTau(t);
      change(t, t.c[which].header);
      const d = await ruleCall(t, R479);
      cannot(d, 'r4', at[which]);
      assert(/no node would be of the sort/.test(whyOf(d).r4), `r4 says what it would misjudge; got ${show(whyOf(d).r4)}`);
      if (which === 'rho') assert(d.rules.includes('r7'), `ρ ${what}: R7 runs`);
      else cannot(d, 'r7', at[which]);
      if (which === 'kappa') assert(/no concept would be judged for its intension/.test(whyOf(d).r7), 'r7 without κ says why');
      if (which === 'nu') assert(/every node that validates a concept would be a finding/.test(whyOf(d).r7), 'r7 without ν says why');
    }
  }
  // A second node at κ's address without TapestryNode starts no class thread of κ.
  const twin = kernel16();
  const fake = twin.add(['ListHeader', 'ConceptHeader'], { uuid: KAPPA, name: 'unlabelled twin' });
  const twinSet = loose(twin, 'twin superset', ['ListItem', 'Superset', 'TapestryNode']);
  twin.link(fake, 'IS_THE_CONCEPT_FOR', twinSet);
  twin.link(twinSet, 'HAS_ELEMENT', into(twin, loose(twin, 'twin element'), 'rho'));
  const tw = await ruleCall(twin, ['r4']);
  assert(show(tw.rules) === show(['r4']) && r479Of(tw).length === 0, `an unlabelled node at κ's address: no concept; got ${show([tw.rules, r479Of(tw)])}`);
  // R9: with no node at τ's address, the engine's gate; with τ's header there without its link, cannot-run.
  const none = await ruleCall(kernel16(), R479);
  assert(show(none.rules) === show(['r4', 'r7']) && /^no-set-concept: /.test(whyOf(none).r9) && whyOf(none).r9.includes(TAU) && !/cannot-run/.test(whyOf(none).r9) && none.complete === false, `no τ: r9 in notRun, no-set-concept, naming τ's address; not complete; got ${show([none.rules, whyOf(none).r9, none.complete])}`);
  const alone = await ruleCall(kernel16(), ['r9']);
  assert(alone.rules.length === 0 && /^no-set-concept: /.test(whyOf(alone).r9) && alone.complete === false, `r9 alone: no-set-concept, not complete; got ${show([alone.rules, whyOf(alone).r9])}`);
  const noLink = kernel16();
  unlinked(noLink, withTau(noLink).header);
  const dl = await ruleCall(noLink, ['r9']);
  cannot(dl, 'r9', TAU);
  assert(/every set would be a finding/.test(whyOf(dl).r9), `r9 says what it would misjudge; got ${show(whyOf(dl).r9)}`);
  const noLabel = kernel16();
  unlabelled(noLabel, withTau(noLabel).header);
  assert(/^no-set-concept: /.test(whyOf(await ruleCall(noLabel, ['r9'])).r9), 'τ\'s header without TapestryNode: no-set-concept');
  // No address: cannot-run, naming the assistant's key.
  const C = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
  const before = C.firmwareUuid;
  for (const [slug, rules] of [['concept-header', ['r4', 'r7']], ['relationship-type', ['r4']], ['validation-tool', ['r4', 'r7']], ['set', ['r9']]]) {
    C.firmwareUuid = (x) => (x === slug ? null : before(x));
    try {
      const t = kernel16();
      withTau(t);
      const d = await ruleCall(t, R479);
      for (const r of rules) assert(/^cannot-run: /.test(whyOf(d)[r]) && /assistant key/.test(whyOf(d)[r]) && whyOf(d)[r].includes(slug), `no address for ${slug}: ${r} cannot-run; got ${show(whyOf(d)[r])}`);
      assert(show(d.rules) === show(R479.filter((r) => !rules.includes(r))), `no address for ${slug}: the others run; got ${show(d.rules)}`);
    } finally {
      C.firmwareUuid = before;
    }
  }
  // Behind canRun, each item no-address, once.
  const t = kernel16();
  const item = { node: t.c.kappa.header.props.tapestryKey };
  for (const [rule, field] of [['r4', 'kappa'], ['r4', 'rho'], ['r4', 'nu'], ['r7', 'kappa'], ['r7', 'nu'], ['r9', 'tau']]) {
    const r = brainRule(rule);
    const handles = r.handles;
    r.handles = () => ({ ...handles(), [field]: null });
    try {
      const out = await r.violations([item, item], readerOf(t.s));
      assert(show(out.map((x) => [x.unjudged, x.code])) === show([[true, 'no-address']]), `${rule} with no ${field}: no-address, once; got ${show(out)}`);
    } finally {
      r.handles = handles;
    }
  }
  for (const rule of R479) {
    for (const scope of [{ kind: 'concept', key: 'k' }, { kind: 'node', key: 'k' }]) {
      const why = await brainRule(rule).canRun(readerOf(t.s), scope);
      assert(typeof why === 'string' && /whole graph/.test(why), `${rule} over ${scope.kind}: the whole graph only; got ${show(why)}`);
    }
  }
});

test('CB60: a diamond ladder of sets: the same findings as a chain, and the sets above each node read once', async () => {
  const deepCase = (build) => {
    const t = kernel16();
    const tau = withTau(t);
    const bottom = build(t);
    for (const n of t.s.nodes.filter((x) => /^rung /.test(x.props.name || ''))) t.link(tau.superset, 'HAS_ELEMENT', n);
    const deep = into(t, loose(t, 'deep header', HEADER_LABELS), 'rho');
    for (const b of bottom) t.link(b, 'HAS_ELEMENT', deep);
    return t;
  };
  // Two wide and twelve deep under κ's superset: 4,096 paths from its foot to κ's superset, 24 sets.
  const ladder = deepCase((t) => {
    let level = [t.c.kappa.superset];
    for (let d = 1; d <= 12; d++) {
      const next = [1, 2].map((i) => loose(t, `rung ${d}.${i}`, ['ListItem', 'Set', 'TapestryNode']));
      for (const a of level) for (const b of next) t.link(a, 'IS_A_SUPERSET_OF', b);
      level = next;
    }
    return level;
  });
  const straight = deepCase((t) => {
    let at = t.c.kappa.superset;
    for (let d = 1; d <= 12; d++) { const next = loose(t, `rung ${d}`, ['ListItem', 'Set', 'TapestryNode']); t.link(at, 'IS_A_SUPERSET_OF', next); at = next; }
    return [at];
  });
  const want = [['r4', 'two-sorts', 'deep header'], ['r7', 'not-validated', 'deep header']];
  const viaLadder = await call(ladder.s, { scope: 'graph', rules: R479 });
  const d = ok(viaLadder, 'the ladder');
  assert(show(r479Of(d)) === show(want), `the ladder: ${show(want)}; got ${show(r479Of(d))}`);
  assert(show(r479Of(await ruleCall(straight, R479))) === show(want), 'a chain: the same');
  // Each judging read of the three reads no class thread path by path: the sorts read collects the sets once.
  const judging = viaLadder.sent.filter((q) => /^\s*UNWIND \$keys AS key/.test(q));
  const UP = /<-\[:HAS_ELEMENT\]-\(\)<-\[:IS_A_SUPERSET_OF\*0\.\.12\]-\(\)<-\[:IS_THE_CONCEPT_FOR\]-|EXISTS \{ MATCH \(n\)<-\[:IS_A_SUPERSET_OF\*0\.\.12\]-\(\)<-\[:IS_THE_CONCEPT_FOR\]-\(\) \}/;
  assert(judging.length >= 6 && !judging.some((q) => UP.test(q)), `no up-walk in ${judging.length} judging reads`);
  assert(judging.filter((q) => /collect\(DISTINCT a\) AS thread/.test(q)).length >= 3, 'the sorts read, for each rule, collects the sets once');
});

// ── tapestry-link-names-a-node (story 63) ──

const TL = 'tapestry-link-names-a-node';
const linkRule = () => keptRule(TL);
/** A key in the graph's form that no node holds, numbered. */
const nobody = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const md = (k) => `see [this](tapestry:${k})`;

/**
 * A graph for the links: kettle, a concept of the instance's own with a superset and a set below it, and its header's
 * JSON. node(name, json, more) makes a node, an element of kettle's superset (more.holder: another holder, or null for
 * none), with a json tag holding `json` (more.tags: several, or none) and, with more.beside, sections kept beside it;
 * more.author, more.labels, more.address and more.noLetter set who it is. live is an element of kettle's own with no link.
 */
function linkToy() {
  const s = G.emptyState();
  const h = handOf(s);
  const add = (labels, props) => h.add(labels, { tapestryKey: key(), created_at: 1796400000, ...props });
  const tag = (n, value) => h.link(n, 'HAS_TAG', add(['NostrEventTag', 'TapestryNode'], { uuid: key(), type: 'json', value: typeof value === 'string' ? value : JSON.stringify(value) }));
  const header = add(['ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: `39998:${TA}:kettle`, name: 'kettle', pubkey: TA });
  const superset = add(['ListItem', 'Superset', 'TapestryNode'], { uuid: `39999:${TA}:kettle-superset`, name: 'kettles', pubkey: TA });
  h.link(header, 'IS_THE_CONCEPT_FOR', superset);
  const set = add(['ListItem', 'Set', 'TapestryNode'], { uuid: `39999:${TA}:steel-kettles`, name: 'steel kettles', pubkey: TA });
  h.link(superset, 'IS_A_SUPERSET_OF', set);
  const headerJson = (description) => ({ conceptHeader: { description, oNames: { singular: 'kettle', plural: 'kettles' }, oKeys: { singular: 'kettle', plural: 'kettles' } } });
  tag(header, headerJson('A kettle boils water.'));
  const node = (name, json, { author = TA, labels = ['ListItem'], address = `39999:${author}:${name.toLowerCase()}`, beside, holder = superset, tags, noLetter = false, props = {} } = {}) => {
    const n = add([...labels, 'TapestryNode'], { uuid: address, name, pubkey: author, ...(beside ? { tapestryOwnSections: typeof beside === 'string' ? beside : JSON.stringify(beside) } : {}), ...props });
    if (noLetter) delete n.props.created_at;
    for (const v of tags || (json === undefined ? [] : [json])) tag(n, v);
    if (holder) h.link(holder, 'HAS_ELEMENT', n);
    return n;
  };
  const live = node('live', { word: { slug: 'live', wordTypes: ['word', 'kettle'] }, kettle: { name: 'live' } });
  return { s, h, add, tag, header, superset, set, headerJson, node, live };
}
/** An element's JSON, its kettle section holding `kettle`. */
const kettleJson = (name, kettle) => ({ word: { slug: name, wordTypes: ['word', 'kettle'] }, kettle: { name, ...kettle } });
const deadOf = (d) => Object.fromEntries(of(d, TL).map((v) => [v.node && v.node.name, v]));
/** The store's get, given entries by key, while `fn` runs; a key mapped to an Error throws it. */
async function withStore(entries, fn) {
  const store = require(path.join(ROOT, 'src/lib/tapestry-store'));
  const before = store.get;
  store.get = (k) => {
    if (!Object.prototype.hasOwnProperty.call(entries, k)) return undefined;
    if (entries[k] instanceof Error) throw entries[k];
    return { updatedAt: 1, data: entries[k] };
  };
  try { return await fn(); } finally { store.get = before; }
}

test('CB61: tapestry-link-names-a-node lists every keyed node by key over the graph, a concept\'s header and elements, and a node with no read', async () => {
  const t = linkToy();
  t.node('plain', kettleJson('plain', {}));
  t.node('inSet', kettleJson('inSet', {}), { holder: t.set });
  t.add(['ListItem'], { name: 'unlabelled' });
  t.add(['ListItem', 'TapestryNode'], { tapestryKey: '', name: 'blank' });
  t.add(['ListItem', 'TapestryNode'], { tapestryKey: '{}', name: 'braces' });
  t.add(['GraphChange', 'TapestryNode'], { at: 1 });
  // Twelve sets down from the superset, a node held there; thirteen down, one past the class thread's bound.
  let below = t.set;
  const chain = [];
  for (let i = 0; i < 12; i++) { const next = t.add(['ListItem', 'Set', 'TapestryNode'], { uuid: `39999:${TA}:deep-${i}`, name: `deep ${i}` }); t.h.link(below, 'IS_A_SUPERSET_OF', next); chain.push(next); below = next; }
  const twelve = t.node('twelve', kettleJson('twelve', {}), { holder: chain[10] });
  const deep = t.node('deep', kettleJson('deep', {}), { holder: below });
  // A tag and a change entry the superset holds, labelled TapestryNode: neither is an item.
  const heldTag = t.add(['NostrEventTag', 'TapestryNode'], { type: 'name', value: 'x' });
  t.h.link(t.superset, 'HAS_ELEMENT', heldTag);
  t.h.link(t.superset, 'HAS_ELEMENT', t.add(['GraphChange', 'TapestryNode'], { at: 1 }));
  // A key two nodes share: one item, so a read of 2 still comes back full.
  const twinKey = key();
  t.node('twin a', kettleJson('twinA', {}), { props: { tapestryKey: twinKey } });
  t.node('twin b', kettleJson('twinB', {}), { props: { tapestryKey: twinKey } });
  const want = [...new Set(t.s.nodes.filter((n) => n.labels.includes('TapestryNode') && !n.labels.includes('NostrEventTag') && !n.labels.includes('GraphChange') && typeof n.props.tapestryKey === 'string' && n.props.tapestryKey && n.props.tapestryKey !== '{}').map((n) => n.props.tapestryKey))].sort(byText);
  const read = readerOf(t.s);
  const items = await linkRule().scan(read, { kind: 'graph' });
  assert(show(items.map((i) => i.node)) === show(want), `every keyed TapestryNode but tags and change entries, by key; got ${items.length} of ${want.length}`);
  const one = ok(await call(t.s, { scope: 'graph', rules: TL, limit: '200' }), 'one call');
  assert(one.judged === want.length - 1 && one.violations.length === 0 && show(one.notJudged) === show([{ rule: TL, why: 'key-shared', count: 1 }]), `each judged but the shared key, nothing found; got ${show([one.judged, one.violations.length, one.notJudged])}`);
  const paged = await pages(t.s, { scope: 'graph', rules: TL, limit: '1' });
  assert(paged[paged.length - 1].judged === one.judged, 'pages of 1 judge the same');
  for (const size of [1, 2]) {
    const small = await X().walk(readerOf(t.s), { kind: 'graph' }, [linkRule()], { limit: 200, bounds: { read: size, items: 1000, ms: 60000 }, order: (rs) => rs });
    assert(small.judged === one.judged && small.next === null, `${size} keys a read, the shared key one item; got ${show([small.judged, small.stopped])}`);
  }
  // The scan alone, from a key: past it, and from it when inclusive; its read from the key's index, cut by LIMIT.
  const page = await linkRule().scan(read, { kind: 'graph' }, { after: want[2], limit: 3, inclusive: false });
  assert(show(page.map((i) => i.node)) === show(want.slice(3, 6)), `past a key; got ${show(page)}`);
  const from = await linkRule().scan(read, { kind: 'graph' }, { after: want[2], limit: 3, inclusive: true });
  assert(show(from.map((i) => i.node)) === show(want.slice(2, 5)), `from a key; got ${show(from)}`);
  const q = String(read.sent[read.sent.length - 1]).replace(/\s+/g, ' ').trim();
  assert(/^MATCH \(n:TapestryNode\) WHERE n\.tapestryKey >= \$after/.test(q) && / ORDER BY key LIMIT 3$/.test(q), `from the key's index, cut by LIMIT; got ${q}`);
  // Over the concept: its header and the nodes its superset and the sets below it hold by HAS_ELEMENT, 12 sets down.
  const inConcept = (await linkRule().scan(read, { kind: 'concept', key: t.header.props.tapestryKey })).map((i) => i.node);
  const held = [...new Set(t.s.rels.filter((r) => r.type === 'HAS_ELEMENT').map((r) => t.s.nodes.find((n) => n.eid === r.to)).filter((n) => !n.labels.includes('NostrEventTag') && !n.labels.includes('GraphChange')).map((n) => n.props.tapestryKey))].filter((k) => k !== deep.props.tapestryKey);
  assert(show(inConcept) === show([t.header.props.tapestryKey, ...held].sort(byText)) && inConcept.includes(twelve.props.tapestryKey) && !inConcept.includes(deep.props.tapestryKey) && !inConcept.includes(heldTag.props.tapestryKey), `the header and its elements, 12 sets down and not 13, no tag or change entry; got ${show(inConcept)}`);
  assert(show(await linkRule().scan(read, { kind: 'concept', key: heldTag.props.tapestryKey })) === '[]', 'a tag\'s key names no concept to list');
  const before = read.sent.length;
  const alone = await linkRule().scan(read, { kind: 'node', key: deep.props.tapestryKey });
  assert(show(alone) === show([{ node: deep.props.tapestryKey }]) && read.sent.length === before, 'a node, with no read');
  for (const scope of [{ kind: 'graph' }, { kind: 'concept', key: 'k' }, { kind: 'node', key: 'k' }]) assert(await linkRule().canRun(read, scope) === null, `it runs over ${scope.kind}`);
});

test('CB62: tapestry-link-names-a-node reads the instance\'s own markdown and the sections kept beside any node; what a link is, and what is dead', async () => {
  const t = linkToy();
  const other = 'cc'.repeat(32);
  const theirs = t.node('theirs', kettleJson('theirs', {}), { author: other });
  const tagged = t.add(['NostrEventTag', 'TapestryNode'], { type: 'name', value: 'x' });
  const change = t.add(['GraphChange', 'TapestryNode'], { at: 1 });
  const unlabelled = t.add(['ListItem'], { name: 'unlabelled', tapestryKey: key() });
  const sharedKey = key();
  t.add(['ListItem', 'TapestryNode'], { tapestryKey: sharedKey, name: 'twin a' });
  t.add(['ListItem', 'TapestryNode'], { tapestryKey: sharedKey, name: 'twin b' });
  const liveKey = t.live.props.tapestryKey;
  const [fw] = [...fwElements().keys()];
  assert(require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js')).isFirmwareNode(fw), 'setup: one of firmware\'s elements');
  const n = (name, kettle, more) => t.node(name, kettleJson(name, kettle), more);
  // What is dead.
  n('missing', { notes: md(nobody(1)) });
  n('tagOnly', { notes: md(tagged.props.tapestryKey) });
  n('changeOnly', { notes: md(change.props.tapestryKey) });
  n('unlabelledOnly', { notes: md(unlabelled.props.tapestryKey) });
  n('upper', { notes: md(liveKey.toUpperCase()) });
  n('bareWord', { notes: '[a](tapestry:kettle)' });
  n('empty', { notes: '[a](tapestry:)' });
  n('fragment', { notes: `[a](tapestry:${liveKey}#top)` });
  // What isn't: a live key, another author's node, a key two nodes share, a node that doesn't count from the owner's
  // point of view.
  n('live2', { notes: md(liveKey) });
  n('toTheirs', { notes: md(theirs.props.tapestryKey) });
  n('toShared', { notes: md(sharedKey) });
  const peer = 'ab'.repeat(32);
  t.add(['NostrUser'], { pubkey: peer, influence: 0.01 });
  n('toUncounted', { notes: md(t.node('uncounted', kettleJson('uncounted', {}), { author: peer }).props.tapestryKey) });
  // The forms of a link, and what isn't one.
  n('image', { notes: `![a kettle](tapestry:${nobody(2)})` });
  n('autolink', { notes: `<tapestry:${nobody(3)}>` });
  n('reference', { notes: `[one][r] and [two][r]\n\n[r]: tapestry:${nobody(4)}` });
  n('code', { notes: `\`[a](tapestry:${nobody(5)})\`\n\n\`\`\`\n[b](tapestry:${nobody(5)})\n\`\`\`` });
  n('capital', { notes: `[a](TAPESTRY:${nobody(6)}) beside ${md(liveKey)}` });
  n('nostr', { notes: '[a](nostr:npub1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq)' });
  n('nested', { parts: { lid: ['plain', md(nobody(7))] } });
  // Whose markdown is read.
  n('ownBeside', {}, { beside: { kettle: { name: 'ownBeside', notes: md(nobody(8)) } } });
  n('theirLetter', { notes: md(nobody(9)) }, { author: other });
  n('theirBeside', { notes: md(nobody(10)) }, { author: other, beside: { kettle: { notes: md(nobody(11)) } } });
  // A person node's and a placeholder's letter, its dead link in a section the one kept beside doesn't replace.
  t.node('person', { ...kettleJson('person', {}), extra: { notes: md(nobody(12)) } }, { labels: ['NostrUser'], beside: { kettle: { notes: md(nobody(13)) } } });
  t.node('placeholder', { ...kettleJson('placeholder', {}), extra: { notes: md(nobody(14)) } }, { labels: ['NostrEvent'], noLetter: true, beside: { kettle: { notes: md(nobody(15)) } } });
  n('firmware', { notes: md(nobody(16)) }, { address: fw });
  // An lmdb: json tag, and lmdb: strings inside the JSON: one text, one an object.
  t.node('storedTag', undefined, { tags: ['lmdb:stored-tag'] });
  const STORED_TEXT = key();
  const STORED_OBJECT = key();
  n('storedText', { notes: `lmdb:${STORED_TEXT}` });
  n('storedObject', { notes: `lmdb:${STORED_OBJECT}` });
  // Text that starts lmdb: and isn't lmdb: and a key is text.
  n('prose', { notes: `lmdb: pointers hold text; ${md(nobody(21))}` });
  // A tag and a change entry that hold judged nodes' keys share them with nobody.
  t.add(['NostrEventTag', 'TapestryNode'], { tapestryKey: 'x', type: 'name', value: 'y' });
  // The header's description, in its JSON and in its description tag.
  const headerTag = t.s.rels.find((r) => r.from === t.header.eid && r.type === 'HAS_TAG');
  t.s.nodes.find((x) => x.eid === headerTag.to).props.value = JSON.stringify(t.headerJson(md(nobody(17))));
  t.h.link(t.header, 'HAS_TAG', t.add(['NostrEventTag', 'TapestryNode'], { type: 'description', value: md(nobody(17)) }));
  const entries = {
    'stored-tag': JSON.stringify(kettleJson('storedTag', { notes: md(nobody(18)) })),
    [STORED_TEXT]: `${md(nobody(19))} and lmdb:not-read`,
    [STORED_OBJECT]: { deep: md(nobody(20)), again: `lmdb:${STORED_TEXT}` },
  };
  const byName = (name) => t.s.nodes.find((x) => x.props.name === name).props.tapestryKey;
  t.add(['NostrEventTag', 'TapestryNode'], { tapestryKey: byName('missing'), type: 'name', value: 'missing' });
  t.add(['GraphChange', 'TapestryNode'], { tapestryKey: byName('image'), at: 1 });
  const d = await withStore(entries, async () => ok(await call(t.s, { scope: 'graph', rules: TL, limit: '200' }), 'a check'));
  const found = deadOf(d);
  const dead = {
    missing: [['kettle.notes', nobody(1)]], tagOnly: [['kettle.notes', 'x']], changeOnly: [['kettle.notes', 'x']], unlabelledOnly: [['kettle.notes', 'x']],
    upper: [['kettle.notes', liveKey.toUpperCase()]], bareWord: [['kettle.notes', 'kettle']], empty: [['kettle.notes', '']], fragment: [['kettle.notes', `${liveKey}#top`]],
    image: [['kettle.notes', nobody(2)]], autolink: [['kettle.notes', nobody(3)]], reference: [['kettle.notes', nobody(4)]], nested: [['kettle.parts.lid.1', nobody(7)]],
    ownBeside: [['kettle.notes', nobody(8)]], theirBeside: [['kettle.notes', nobody(11)]], person: [['kettle.notes', nobody(13)]], placeholder: [['extra.notes', nobody(14)], ['kettle.notes', nobody(15)]],
    firmware: [['kettle.notes', nobody(16)]], storedTag: [['kettle.notes', nobody(18)]], storedText: [['kettle.notes', nobody(19)]], storedObject: [['kettle.notes.deep', nobody(20)]],
    kettle: [['conceptHeader.description', nobody(17)]], prose: [['kettle.notes', nobody(21)]],
  };
  dead.tagOnly[0][1] = tagged.props.tapestryKey;
  dead.changeOnly[0][1] = change.props.tapestryKey;
  dead.unlabelledOnly[0][1] = unlabelled.props.tapestryKey;
  assert(show(Object.keys(found).sort()) === show(Object.keys(dead).sort()), `the nodes with a dead link, and no other; got ${show(Object.keys(found).sort())}`);
  for (const [name, fields] of Object.entries(dead)) {
    const m = found[name].message;
    for (const [field, k] of fields) assert(m.includes(`${field}`) && m.includes(`tapestry:${k}`), `${name}: ${field} and tapestry:${k}; got ${m}`);
    assert((m.match(/tapestry:/g) || []).length === fields.length + 1, `${name}: each dead link named once; got ${m}`);
  }
  for (const name of ['upper', 'bareWord', 'empty', 'fragment']) assert(/which isn't a tapestryKey/.test(found[name].message), `${name}: not a key in the graph's form; got ${found[name].message}`);
  for (const name of ['missing', 'tagOnly', 'image']) assert(!/isn't a tapestryKey/.test(found[name].message), `${name}: a key in the graph's form; got ${found[name].message}`);
  for (const name of ['ownBeside', 'theirBeside', 'person', 'placeholder']) assert(/kept beside it\) links to/.test(found[name].message), `${name}: the field marked kept beside; got ${found[name].message}`);
  for (const name of ['missing', 'firmware', 'storedText', 'kettle']) assert(!/kept beside it\)/.test(found[name].message), `${name}: not marked; got ${found[name].message}`);
  assert(show(d.notJudged) === show([{ rule: TL, why: 'key-shared', count: 1 }]), `the twins' key, and nothing else, is left out: the unlabelled node holds nothing to read; got ${show(d.notJudged)}`);
});

test('CB63: tapestry-link-names-a-node\'s finding: one a node, its id, its message, and a way on that fits the node', async () => {
  const t = linkToy();
  const other = 'cc'.repeat(32);
  const [fw] = [...fwElements().keys()];
  const n = (name, kettle, more) => t.node(name, kettleJson(name, kettle), more);
  const many = n('many', { a: Array.from({ length: 15 }, (_, i) => md(nobody(100 + i))).join(' '), b: Array.from({ length: 10 }, (_, i) => md(nobody(200 + i))).join(' ') });
  const two = n('two', { a: `${md(nobody(1))} ${md('kettle')} ${md(nobody(1))}`, b: md(nobody(2)) });
  n('own', { notes: md(nobody(3)) });
  t.node('loose', { thing: { notes: md(nobody(4)) } }, { holder: null });
  t.node('kettleProperty', { property: { description: md(nobody(5)) } }, { labels: ['ListItem', 'Property'], holder: null });
  t.node('kettleSchema', { jsonSchema: { description: md(nobody(6)) } }, { labels: ['JSONSchema'], holder: null });
  t.node('aSet', { set: { description: md(nobody(7)) } }, { labels: ['ListItem', 'Set'], holder: null });
  n('firmware', { notes: md(nobody(8)) }, { address: fw });
  n('theirBeside', {}, { author: other, beside: { kettle: { notes: md(nobody(9)) } } });
  t.node('theirHeader', { conceptHeader: {} }, { author: other, labels: ['ListHeader', 'ConceptHeader'], holder: null, beside: { kettle: { notes: md(nobody(10)) } } });
  t.node('both', { ...kettleJson('both', {}), extra: { notes: md(nobody(11)) } }, { beside: { kettle: { name: 'both', notes: md(nobody(12)) } } });
  const headerTag = t.s.rels.find((r) => r.from === t.header.eid && r.type === 'HAS_TAG');
  t.s.nodes.find((x) => x.eid === headerTag.to).props.value = JSON.stringify(t.headerJson(md(nobody(13))));
  n('twenty', { a: Array.from({ length: 20 }, (_, i) => md(nobody(300 + i))).join(' ') });
  // A core node: kettle's superset.
  t.tag(t.superset, { set: { name: 'kettles', description: md(nobody(14)) } });
  // A property with dead links in its JSON and in a section kept beside it: one sentence for both.
  t.node('twice', { property: { description: md(nobody(15)) } }, { labels: ['ListItem', 'Property'], holder: null, beside: { kettle: { notes: md(nobody(16)) } } });
  // Another author's node whose section kept beside is reached by no concept now.
  t.node('cutOff', {}, { author: other, holder: null, beside: { kettle: { notes: md(nobody(17)) } } });
  const C = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
  const conceptAt = (uuid, name, oKey, description) => {
    const h = t.add(['ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid, name, pubkey: TA });
    t.tag(h, { conceptHeader: { ...(description ? { description } : {}), oNames: { singular: name, plural: `${name}s` }, oKeys: { singular: oKey, plural: `${oKey}s` } } });
    const sup = t.add(['ListItem', 'Superset', 'TapestryNode'], { uuid: `${uuid}-superset`.replace('39998:', '39999:'), name: `${name}s`, pubkey: TA });
    t.h.link(h, 'IS_THE_CONCEPT_FOR', sup);
    return { h, sup };
  };
  // Word, firmware's header, with a dead link in its JSON; a node word alone reaches.
  const word = conceptAt(C.firmwareUuid('word'), 'word', 'word', md(nobody(18)));
  t.node('wordOnly', { word: { slug: 'word-only' }, notes: md(nobody(19)) }, { holder: word.sup });
  // A plain node made elsewhere by its concept alone: an element of firmware's set concept.
  t.node('setElement', { set: { description: md(nobody(20)) } }, { holder: conceptAt(C.firmwareUuid('set'), 'set', 'set').sup });
  // One of firmware's graph rules.
  const ruleAt = [...fwElements().entries()].find(([, v]) => /graph-rule/.test(String(v)))[0];
  t.node('aRule', { graphRule: { description: md(nobody(21)) } }, { address: ruleAt, holder: conceptAt(C.firmwareUuid('graph-rule'), 'graph rule', 'graphRule').sup });
  const d = ok(await call(t.s, { scope: 'graph', rules: TL, limit: '200' }), 'a check');
  const found = deadOf(d);
  const f = found.two;
  const named = ['many', 'two', 'own', 'loose', 'kettleProperty', 'kettleSchema', 'aSet', 'firmware', 'theirBeside', 'theirHeader', 'both', 'kettle', 'twenty', 'kettles', 'twice', 'cutOff', 'word', 'wordOnly', 'setElement', 'aRule'];
  assert(show(Object.keys(found).sort()) === show([...named].sort()) && d.notJudged.length === 0, `a finding for each; got ${show([Object.keys(found), d.notJudged])}`);
  assert(of(d, TL).filter((v) => v.node.name === 'two').length === 1, 'one finding a node');
  assert(f.code === 'dead-link' && show(f.subject) === show({ kind: 'node', key: two.props.tapestryKey }) && f.node.tapestryKey === two.props.tapestryKey && f.key === null && f.fix === null, `its code, subject, node, key and fix; got ${show(f)}`);
  assert(new RegExp(`^${TL}:[0-9a-f-]{36}:[0-9a-f]{12}$`).test(f.id) && /only reports/.test(f.choice.why), `its id and why; got ${show([f.id, f.choice])}`);
  assert(f.message === `The node "two" (${two.props.tapestryKey}) has 3 tapestry: links that name no node of this graph: kettle.a links to tapestry:${nobody(1)} and tapestry:kettle, which isn't a tapestryKey; kettle.b links to tapestry:${nobody(2)}.`, `its message; got ${f.message}`);
  // The id holds while the node has a dead link, whichever.
  const tagOf = t.s.nodes.find((x) => x.eid === t.s.rels.find((r) => r.from === two.eid && r.type === 'HAS_TAG').to);
  tagOf.props.value = JSON.stringify(kettleJson('two', { a: md(nobody(99)) }));
  const again = deadOf(ok(await call(t.s, { scope: 'graph', rules: TL, limit: '200' }), 'again')).two;
  assert(again.id === f.id && again.message !== f.message, `the same id, another message; got ${show([again.id, f.id])}`);
  const m = found.many.message;
  assert(/has 25 tapestry: links/.test(m) && (m.match(/tapestry:0/g) || []).length === 20 && /; and 5 more\.$/.test(m) && m.includes(nobody(204)) && !m.includes(nobody(205)), `20 named, 5 counted; got ${m}`);
  assert(found.many.node.tapestryKey === many.props.tapestryKey, 'many\'s node');
  assert(/has 20 tapestry: links/.test(found.twenty.message) && !/more\.$/.test(found.twenty.message) && found.twenty.message.includes(nobody(319)), `twenty: each named; got ${found.twenty.message}`);
  const way = (name) => found[name].choice.wayOn;
  const LAST = /Point each link at a node that exists \(graph resolve gives a node's key from its name\), or make it plain text\.$/;
  for (const name of Object.keys(found)) assert(LAST.test(way(name)), `${name}: the last sentence; got ${way(name)}`);
  assert(/this instance's own element: graph update-node --fields/.test(way('own')) && !/kept beside|made-elsewhere|firmware/.test(way('own')), `own: ${way('own')}`);
  assert(/not-an-element/.test(way('loose')) && /graph add-to-concept/.test(way('loose')), `loose: ${way('loose')}`);
  assert(/graph update-concept --description/.test(way('kettle')) && /made-elsewhere/.test(way('kettle')), `the header: ${way('kettle')}`);
  assert(/It is a property/.test(way('kettleProperty')) && /graph update-property --description/.test(way('kettleProperty')), `a property: ${way('kettleProperty')}`);
  assert(/JSON schema/.test(way('kettleSchema')) && /graph set-schema/.test(way('kettleSchema')), `a schema: ${way('kettleSchema')}`);
  assert(/It is a set/.test(way('aSet')) && /no graph operation changes a set's text/.test(way('aSet')), `a set: ${way('aSet')}`);
  assert(/one of firmware's own nodes/.test(way('firmware')) && /firmware-node/.test(way('firmware')) && /lifecycle seed-firmware with --take/.test(way('firmware')), `firmware: ${way('firmware')}`);
  assert(/one of firmware's own nodes/.test(way('word')) && /made-elsewhere for a concept header/.test(way('word')) && !/graph update-concept --description/.test(way('word')), `firmware's header: ${way('word')}`);
  assert(/firmware's graph rules/.test(way('aRule')) && /any run of lifecycle seed-firmware puts it back/.test(way('aRule')) && !/--take/.test(way('aRule')), `firmware's graph rule: ${way('aRule')}`);
  seen('tapestry-link firmware', way('firmware'));
  seen('tapestry-link graph rule', way('aRule'));
  assert(/one of a concept's core nodes/.test(way('kettles')), `a core node: ${way('kettles')}`);
  assert(/It is a set/.test(way('setElement')), `made elsewhere by its concept: ${way('setElement')}`);
  assert(/not-an-element/.test(way('wordOnly')) && !/own element/.test(way('wordOnly')), `word alone: ${way('wordOnly')}`);
  assert((way('twice').match(/It is a property/g) || []).length === 1 && !/marked kept beside/.test(way('twice')), `made elsewhere, links in its JSON and beside: one sentence; got ${way('twice')}`);
  assert(/no concept's class thread reaches the node now/.test(way('cutOff')) && /not-an-element/.test(way('cutOff')) && !/changes it while/.test(way('cutOff')), `kept beside a node no concept reaches: ${way('cutOff')}`);
  assert(/while that concept's class thread reaches the node \(not-its-concept otherwise/.test(way('theirBeside')), `kept beside: ${way('theirBeside')}`);
  assert(/kept beside the node: graph update-node --fields, with --concept/.test(way('theirBeside')) && !/own element|firmware/.test(way('theirBeside')), `kept beside: ${way('theirBeside')}`);
  assert(/graph update-concept/.test(way('theirHeader')) && !/kept beside the node: graph update-node/.test(way('theirHeader')), `another author's header, kept beside: update-node refuses it; got ${way('theirHeader')}`);
  assert(/own element/.test(way('both')) && /kept beside the node/.test(way('both')), `both: ${way('both')}`);
  const starts = ['own', 'loose', 'kettle', 'kettleProperty', 'kettleSchema', 'aSet', 'firmware', 'theirBeside'].map((x) => way(x).split(': ')[0]);
  assert(new Set(starts).size === starts.length, `each its own text; got ${show(starts)}`);
});

test('CB64: tapestry-link-names-a-node counts key-shared, unreadable-json, and the nodes it can\'t list that hold text, once a check', async () => {
  const t = linkToy();
  const other = 'cc'.repeat(32);
  const dead = kettleJson('x', { notes: md(nobody(1)) });
  const sharedKey = key();
  t.node('twinA', dead, { props: { tapestryKey: sharedKey } });
  t.node('twinB', dead, { props: { tapestryKey: sharedKey } });
  t.node('twoTags', undefined, { tags: [JSON.stringify(dead), JSON.stringify(kettleJson('y', {}))] });
  t.node('sameTwice', undefined, { tags: [JSON.stringify(dead), JSON.stringify(dead)] });
  t.node('badParse', undefined, { tags: ['{'] });
  t.node('aList', undefined, { tags: ['[]'] });
  t.node('badBeside', undefined, { tags: [], beside: '{' });
  t.node('tagMissing', undefined, { tags: ['lmdb:none'] });
  t.node('tagThrows', undefined, { tags: ['lmdb:throws'] });
  const NONE = key();
  const BROKE = key();
  t.node('innerMissing', kettleJson('innerMissing', { notes: `lmdb:${NONE}` }));
  t.node('innerThrows', kettleJson('innerThrows', { notes: `lmdb:${BROKE}` }));
  t.node('noJson', undefined, { tags: [] });
  t.node('theirBadLetter', undefined, { author: other, tags: ['{'] });
  // Left out of the scan: counted when it holds what the rule would read.
  t.node('keylessOwn', dead, { labels: ['ListItem'], props: { tapestryKey: key() } }).labels = ['ListItem'];
  t.node('blankOwn', dead, { props: { tapestryKey: '' } });
  t.node('bracesOwn', dead, { props: { tapestryKey: '{}' } });
  t.node('keylessTheirsBeside', undefined, { author: other, tags: [], props: { tapestryKey: '' }, beside: { kettle: {} } });
  t.node('keylessOwnNoTag', undefined, { tags: [], props: { tapestryKey: '' } });
  t.node('keylessTheirLetter', dead, { author: other, props: { tapestryKey: '' } });
  // A keyless person node's letter, a bare keyless placeholder, and an own keyless node whose one tag isn't json:
  // none counted. An undated NostrEvent with a name and json tag is live (own), so it IS counted under no-key.
  t.node('keylessPerson', dead, { labels: ['NostrUser'], props: { tapestryKey: '' } });
  t.node('keylessPlaceholder', dead, { labels: ['NostrEvent'], noLetter: true, props: { tapestryKey: '' } });
  t.add(['NostrEvent', 'TapestryNode'], { uuid: `39999:${TA}:bare-keyless-ph`, pubkey: TA, tapestryKey: '' });
  const nameOnly = t.node('keylessNameTag', undefined, { tags: [], props: { tapestryKey: '' } });
  t.h.link(nameOnly, 'HAS_TAG', t.add(['NostrEventTag', 'TapestryNode'], { type: 'name', value: 'keylessNameTag' }));
  t.add(['NostrEventTag'], { tapestryKey: '', type: 'json', value: '{}' });
  t.add(['GraphChange'], { tapestryKey: '', at: 1 });
  const want = [{ rule: TL, why: 'key-shared', count: 1 }, { rule: TL, why: 'no-key', count: 5 }, { rule: TL, why: 'unreadable-json', count: 8 }];
  await withStore({ throws: new Error('the store broke'), [BROKE]: new Error('the store broke') }, async () => {
    const d = ok(await call(t.s, { scope: 'graph', rules: TL, limit: '200' }), 'a check');
    assert(show(d.notJudged) === show(want), `key-shared once, eight unreadable, four left out; got ${show(d.notJudged)}`);
    assert(show(Object.keys(deadOf(d)).sort()) === show(['sameTwice']), `only the node whose two tags agree is judged and found; got ${show(Object.keys(deadOf(d)))}`);
    const total = t.s.nodes.filter((x) => x.labels.includes('TapestryNode') && !x.labels.includes('NostrEventTag') && !x.labels.includes('GraphChange') && typeof x.props.tapestryKey === 'string' && x.props.tapestryKey && x.props.tapestryKey !== '{}');
    assert(d.judged === new Set(total.map((x) => x.props.tapestryKey)).size - 1 - 8, `every listed node judged, the shared key and the unreadable aside; got ${d.judged}`);
    const paged = await pages(t.s, { scope: 'graph', rules: TL, limit: '1' });
    const last = paged[paged.length - 1];
    assert(show(last.notJudged) === show(want) && paged.slice(0, -1).every((p) => !p.notJudged.some((x) => x.why === 'no-key')), `pages of 1: no-key once, on the last; got ${show(paged.map((p) => p.notJudged))}`);
    for (const scope of [t.header.props.tapestryKey, t.live.props.tapestryKey]) {
      const one = ok(await call(t.s, { scope, rules: TL }), scope);
      assert(!one.notJudged.some((x) => x.why === 'no-key'), `over a concept or a node, nothing is no-key; got ${show(one.notJudged)}`);
    }
  });
});

test('CB65: tapestry-link-names-a-node\'s reads stay bounded: no link, no lookup; keys looked up 1,000 a read; concepts read only for a finding', async () => {
  const t = linkToy();
  for (let i = 0; i < 5; i++) t.node(`quiet${i}`, kettleJson(`quiet${i}`, { notes: 'no links here, [a](https://example.com)' }));
  const theirs = t.node('theirs', kettleJson('theirs', {}), { author: 'cc'.repeat(32) });
  const keys = t.s.nodes.filter((n) => n.labels.includes('TapestryNode') && !n.labels.includes('NostrEventTag')).map((n) => ({ node: n.props.tapestryKey }));
  const sent = [];
  const base = readerOf(t.s);
  const read = async (q, p) => { sent.push({ q: String(q).replace(/\s+/g, ' ').trim(), p: p || {} }); return base(q, p); };
  // Only a string that holds tapestry: goes to the parser.
  const ML = require(path.join(ROOT, 'src/lib/markdownLinks'));
  const findLinks = ML.findLinks;
  let parsed = 0;
  ML.findLinks = (...a) => { parsed++; return findLinks(...a); };
  try {
    assert((await linkRule().violations(keys, read)).length === 0 && sent.length === 2, `the nodes and their json tags, and nothing else; got ${show(sent.map((s) => s.q.slice(0, 60)))}`);
  } finally { ML.findLinks = findLinks; }
  assert(parsed === 0, `no string holds tapestry:, so none is parsed; got ${parsed}`);
  assert(/HAS_TAG/.test(sent[1].q) && !sent[1].p.keys.includes(theirs.props.tapestryKey) && sent[1].p.keys.includes(t.live.props.tapestryKey), `json tags read for the instance's own nodes alone; got ${show(sent[1].p.keys.length)}`);
  const many = t.node('many', kettleJson('many', { notes: Array.from({ length: 2500 }, (_, i) => md(nobody(i + 1))).join('\n\n'), word: md('kettle') }));
  sent.length = 0;
  const allLive = t.node('allLive', kettleJson('allLive', { notes: md(t.live.props.tapestryKey) }));
  const found = await linkRule().violations([{ node: many.props.tapestryKey }, { node: t.live.props.tapestryKey }, { node: allLive.props.tapestryKey }], read);
  const lookups = sent.filter((s) => /^UNWIND \$keys AS key MATCH \(n:TapestryNode \{tapestryKey: key\}\) WHERE NOT n:GraphChange AND NOT n:NostrEventTag RETURN DISTINCT key$/.test(s.q));
  assert(show(lookups.map((s) => s.p.keys.length)) === show([1000, 1000, 501]) && !lookups.some((s) => s.p.keys.includes('kettle')), `2,500 keys in three reads, the word never looked up; got ${show(lookups.map((s) => s.p.keys.length))}`);
  assert(found.length === 1 && /has 2501 tapestry: links/.test(found[0].message) && /; and 2481 more\.$/.test(found[0].message), `one finding, 20 named; got ${show(found.map((f) => f.message.slice(-80)))}`);
  // Then graph update-node's two reads of a node's concepts, for the node with a finding alone.
  const after = sent.slice(2 + lookups.length);
  assert(lookups.length === 3 && after.length === 2 && show(after[0].p.keys) === show([many.props.tapestryKey]), `the nodes, the tags, the lookups, then the concepts of the node with a finding, not the one whose links are live; got ${show(sent.map((s) => [s.q.slice(0, 50), s.p.keys && s.p.keys.length]))}`);
});

// ── Story 64 (ADR 0064): what each form of lifecycle seed-firmware puts back ──

/**
 * What a run of lifecycle seed-firmware does, as its plan reads it (catalog/lifecycle/_seed.js): a plain run adds a
 * firmware node that is gone, with its links, keeps one edited since the install as it is, and puts graph-rule items
 * back; --take <ref> writes the named edited node again as its file says; --takeAll does that for every node and puts
 * back a link gone between two nodes that are there, which neither of the others does; no run takes out a link added
 * since. Each case kind's text names the form that mends it, or says that none does.
 */
const PLAIN_MAKES = /[Aa] plain run (of lifecycle seed-firmware )?makes (it|the relationship type concept's header)[^.;]* again/;
const TAKE = /lifecycle seed-firmware with --take naming it writes it again as its file says, where a plain run keeps it as it is|comes back as its file says with --take naming it, where a plain run keeps it as it is/;
/** What --takeAll does beside the case, said the same way after each --takeAll a text sends the owner to (review 64, finding 1). */
const TAKE_ALL_ALSO = ' (it also rewrites every firmware node edited since)';
const TAKE_ALL = /lifecycle seed-firmware (with )?--takeAll \(it also rewrites every firmware node edited since\) (puts|does)|comes back with --takeAll \(it also rewrites every firmware node edited since\)/;
/** A link that makes a node a set: a plain run puts it back with the node at its other end, when that node is gone too. */
const PLAIN_OTHER_END = /a plain run of lifecycle seed-firmware puts it back only when the node at its other end is gone too, and makes that node again; lifecycle seed-firmware with --takeAll \(it also rewrites every firmware node edited since\) puts it back either way/;
const PLAIN_LEAVES = /where a plain run leaves it out|A plain run of lifecycle seed-firmware doesn't put back/;
const NONE = /No run of lifecycle seed-firmware takes|no run of lifecycle seed-firmware puts those there|keeps a (link|membership) added since/;
const SEED_KINDS = Object.freeze({
  'r0 no-node': { want: [/^Install the firmware: lifecycle seed-firmware\.$/], not: [/--take/] },
  'r1 cannot-run': { want: [PLAIN_MAKES, TAKE_ALL], not: [/--take naming/] },
  'r1 firmware': { want: [TAKE_ALL, PLAIN_LEAVES], not: [/--take naming/] },
  'r1 structure': { want: [TAKE_ALL, PLAIN_LEAVES], not: [/--take naming/] },
  'r2 no concept': { want: [PLAIN_MAKES, TAKE, TAKE_ALL], not: [] },
  'r3 cannot-run': { want: [PLAIN_MAKES, TAKE_ALL], not: [/--take naming/] },
  'r3 firmware': { want: [TAKE_ALL, PLAIN_LEAVES, NONE], not: [/--take naming/] },
  'r4 cannot-run': { want: [PLAIN_MAKES, TAKE_ALL], not: [/--take naming/] },
  'r4 firmware': { want: [NONE], not: [/--take/] },
  'r5 cannot-run': { want: [PLAIN_MAKES, TAKE_ALL], not: [/--take naming/] },
  'r5 no-superset firmware': { want: [TAKE_ALL, PLAIN_LEAVES, /if its superset is gone, a plain run makes it again/, NONE], not: [/--take naming/] },
  'r5 many-supersets firmware': { want: [NONE, /with --takeAll or without/], not: [PLAIN_MAKES, /puts it back/] },
  'r5 superset-not-in-superset-concept firmware': { want: [TAKE_ALL, PLAIN_LEAVES, NONE, /change to the install/], not: [/--take naming/] },
  'r5 not-a-set firmware': { want: [TAKE_ALL, PLAIN_OTHER_END, NONE], not: [/--take naming/, PLAIN_LEAVES] },
  'r6 firmware': { want: [TAKE_ALL, PLAIN_OTHER_END, NONE], not: [/--take naming/, PLAIN_LEAVES] },
  'r7 cannot-run': { want: [PLAIN_MAKES, TAKE_ALL], not: [/--take naming/] },
  'r7 not-validated firmware': { want: [PLAIN_LEAVES, TAKE_ALL], not: [/--take naming/] },
  'r7 not-an-intension firmware': { want: [PLAIN_LEAVES, TAKE_ALL], not: [/--take naming/] },
  'r7 validates-many firmware': { want: [NONE], not: [/--take/] },
  'r7 validated-many firmware': { want: [NONE], not: [/--take/] },
  'r8 no-concept': { want: [PLAIN_MAKES], not: [/--take/] },
  'r8 not-an-instance': { want: [PLAIN_MAKES, TAKE, TAKE_ALL], not: [] },
  'r9 cannot-run': { want: [TAKE_ALL], not: [/--take naming/] },
  'r9 firmware': { want: [PLAIN_LEAVES, TAKE_ALL], not: [/--take naming/] },
  'enumerated-value-allowed firmware': { want: [TAKE, /a value its file holds waits for a firmware release/], not: [/--takeAll/] },
  'tapestry-link firmware': { want: [/lifecycle seed-firmware with --take naming it writes it again as its file says, where a plain run keeps it as it is/], not: [/--takeAll/] },
  'tapestry-link graph rule': { want: [/any run of lifecycle seed-firmware puts it back/], not: [/--take/] },
});

test('CB66: each way on that sends the owner to lifecycle seed-firmware names the form that mends its case, or says none does', () => {
  const met = [...SEED_WAYS.keys()].sort();
  assert(show(met) === show(Object.keys(SEED_KINDS).sort()), `the tests before met each kind of case once; got ${show(met)}, want ${show(Object.keys(SEED_KINDS).sort())}`);
  for (const [kind, { want, not }] of Object.entries(SEED_KINDS)) {
    const text = SEED_WAYS.get(kind);
    assert(want.every((w) => w.test(text)) && !not.some((w) => w.test(text)), `${kind}: the form it names; got ${show(text)}, want ${show(want.map(String))}, not ${show(not.map(String))}`);
    // "Installing the firmware again" stays where it is true of every form: R4's and R7's "keeps … added since".
    assert(!/install the firmware again/i.test(text), `${kind}: no bare "install the firmware again"; got ${show(text)}`);
  }
  // No text in the folder or the description says it bare, whether or not a test meets it.
  const dir = path.join(ROOT, 'src/operations/brain-rules');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => path.join(dir, f)).concat(path.join(ROOT, 'src/operations/catalog/rules/check-brain.js'));
  const bare = files.filter((f) => /install the firmware again/i.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(ROOT, f));
  assert(bare.length === 0, `no file says "install the firmware again"; got ${show(bare)}`);
  // Each --takeAll a text sends the owner to says what else it does; the one that says no form mends its case needn't.
  const unsaid = files.filter((f) => !f.endsWith('check-brain.js')).flatMap((f) => fs.readFileSync(f, 'utf8').split('--takeAll').slice(1).filter((rest) => !rest.startsWith(TAKE_ALL_ALSO) && !rest.startsWith(' or without')).map(() => path.relative(ROOT, f)));
  assert(unsaid.length === 0, `each --takeAll says it also rewrites every firmware node edited since; got ${show(unsaid)}`);
  const sends = files.reduce((n, f) => n + fs.readFileSync(f, 'utf8').split(`--takeAll${TAKE_ALL_ALSO}`).length - 1, 0);
  assert(sends === 14, `fourteen texts send the owner to --takeAll; got ${sends}`);
  const description = op().declaration.description;
  assert(description.includes('`--takeAll` also writes every firmware node edited since the install again as its file says, and brings each firmware link whose properties were changed back in line'), `the description says what else --takeAll does; got ${show(description.slice(description.indexOf('--takeAll') - 200, description.indexOf('--takeAll') + 400))}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
