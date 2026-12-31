'use strict';
/**
 * tapestry-explorer-finish #22 and #23 (ADR tapestry-explorer-finish/0014): bars and threads on the nine remaining
 * hand-made Explorer lists, narrow-window folding on Lists 1 to 4, and the form of the seven several-choice controls.
 *
 * Stack-free. Each page is rendered through the whole Explorer with a stand-in for Loom that keeps every layer rendered
 * on the page. What each thread passes over is compared with the words the rendered row shows, not with the fixture data.
 */

const fs = require('fs');
const path = require('path');
const { all, text, press } = require('./helpers/jsxRender');
const { mountExplorer, jsonResp, keys } = require('./tapestry-explorer-tapestry.test.js').helpers;
const FX = require('./helpers/conceptHeadersFixture');
const { WORDS } = require('../src/lib/explorerWords.js');
const { INTEGRATION_WORDS } = require('../src/lib/explorerIntegrationGraph.js');
const { TRUST_WORDS } = require('../src/lib/explorerTrust.js');
const { NOT_SET } = require('../src/lib/explorerConcept.js');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const lib = () => require('../src/lib/threads.js');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const show = (v) => JSON.stringify(v);
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const same = (got, want, what) => assert(show(got) === show(want), `${what}: want ${show(want)}, got ${show(got)}`);
const flat = (n) => text(n).replace(/\s+/g, ' ').trim();
const has = (n, c) => String((n && n.props && n.props.className) || '').split(/\s+/).includes(c);
const byClass = (tree, c) => all(tree, (n) => has(n, c));
const settle = async (app) => { await new Promise((r) => setTimeout(r, 35)); await app.env.settle(); };

const k = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const DOG = k(10);
const NO_SUPERSET = k(11);
const WORD = k(2);
const ROVER = k(20);
const BUDDY = k(21);
const SCHEMA_DOG = k(60);
const SCHEMA_CAT = k(61);
const SCHEMA_PET = k(62);
const PROP_NAME = k(53);
const SHOW_SET = k(41);
const SUPERSET = k(40);
const PERSON = k(301);
const FRIEND_A = k(302);
const FRIEND_B = k(303);
const REL_CONCEPT = k(70);
const POV = { name: 'everyone' };
const OWN_PUB = 'a'.repeat(64);
const TRUSTED_PUB = 'b'.repeat(64);
const ok = (data) => jsonResp(200, { success: true, data });
const ref = (key, name) => ({ tapestryKey: key, name });
const wordRow = (key, name) => ({ tapestryKey: key, name, address: null, author: null, own: true });

const CONCEPT_DOG = {
  tapestryKey: DOG, name: 'dog', names: { singular: 'dog', plural: 'dogs' }, description: null,
  hasSuperset: true, own: true, firmware: false, nameKeyed: false, authorAs: 'assistant',
  counts: { elements: 2, sets: 2, properties: 2, leftOut: 0 },
  placement: { reading: 'reaches-word', chain: [ref(WORD, 'word')], steps: [] },
};
const CONCEPT_BARE = {
  tapestryKey: NO_SUPERSET, name: 'loose header', names: { singular: 'loose header', plural: 'loose headers' }, description: null,
  hasSuperset: false, own: true, firmware: false, nameKeyed: false, authorAs: 'assistant',
  counts: { elements: 0, sets: 0, properties: 0, leftOut: 0 },
  placement: { reading: 'no-superset', chain: [], steps: [] },
};

const CORE_ROWS = [
  { role: 'conceptHeader', tapestryKey: k(101), name: 'dog', labels: ['ConceptHeader', 'TapestryNode'] },
  { role: 'superset', tapestryKey: k(102), name: '', labels: ['Set', 'TapestryNode'] },
];
const CORE_MISSING = ['jsonSchema'];

const relNode = (key, name, kind) => ({ tapestryKey: key, name, address: null, author: null, own: true, workedOutName: null, kind, isWord: kind === 'word' });
const WORD_REL_OUT = [
  { type: 'IS_A_FRIEND_OF', direction: 'out', from: ROVER, to: BUDDY, node: relNode(BUDDY, 'buddy', 'word') },
  { type: 'IN_SET', direction: 'out', from: ROVER, to: SHOW_SET, node: relNode(SHOW_SET, 'show dogs', 'set') },
];
const WORD_REL_IN = [
  { type: 'HAS_ELEMENT', direction: 'in', from: SUPERSET, to: ROVER, node: relNode(SUPERSET, 'superset for dogs', 'superset') },
  { type: 'NAMES_PROPERTY', direction: 'in', from: PROP_NAME, to: ROVER, node: relNode(PROP_NAME, 'name', 'property') },
];

const CONCEPT_RELS = [
  { type: 'IS_A_FRIEND_OF', from: { ...ref(ROVER, 'rover'), element: true }, to: { ...ref(BUDDY, 'buddy'), element: true }, listedBy: [] },
  { type: 'HAS_ELEMENT', from: { ...ref(SUPERSET, 'superset for dogs'), element: false }, to: { ...ref(ROVER, 'rover'), element: true }, listedBy: [{ ...ref(k(80), 'concept graph for dogs'), role: 'conceptGraph' }] },
];

const SCHEMA_FIELDS = [
  { name: 'alpha', type: 'string', required: true, property: ref(PROP_NAME, 'alpha') },
  { name: 'beta', type: 'integer', required: true, property: null },
  { name: 'gamma', type: 'boolean', required: false, property: ref(k(54), 'gamma') },
  { name: 'delta', type: 'string', required: false, property: null },
];

const PASS = { outcome: 'passes', cause: null };
const MATCH = { ...PASS, blockedBy: null, unreadable: 0, differences: [] };
const healthSchema = (n, over = {}) => ({
  tapestryKey: k(n), name: `JSON schema ${n}`, tapestryJson: PASS, usable: { ...PASS, problem: null },
  propertyTree: { ...PASS, primaryProperties: [PROP_NAME] }, propertyTreeMatch: MATCH, jsonTag: 'same', ...over,
});
const CONCEPT_HEALTH = {
  concept: { tapestryKey: DOG, name: 'dog', key: 'dog', byAssistant: true },
  pov: { name: 'everyone', observer: null, cutoff: null, scored: null },
  answer: { outcome: 'fails', notPassing: 1, total: 3 },
  coreNodes: { ...PASS, missing: [] },
  orphans: {
    outcome: 'fails', cause: 'no-concept', judged: 5, count: 1,
    nodes: [{ tapestryKey: k(190), name: 'lost set', address: null, author: null, own: true, as: 'set' }],
    wordAlone: 0,
  },
  propertyTree: { ...PASS, schemas: [healthSchema(60)] },
};

const ELEMENTS = ['alba', 'bruno', 'cleo'].map((name, i) => ({ ...wordRow(k(20 + i), name), sets: [] }));
const STATUS_ROWS = ELEMENTS.map((e, i) => ({
  tapestryKey: e.tapestryKey, name: e.name, kind: 'word', concepts: [0], orphan: false, key: 'unique', holders: 1, reduced: i === 0,
}));
const REDUCTION_ANSWERS = [
  { state: 'not-ready', part: null, atoms: null, reasons: [{ reason: 'no-json', names: [], more: 0 }] },
  { state: 'not-ready', part: null, atoms: null, reasons: [{ reason: 'no-json', names: [], more: 0 }, { reason: 'no-property-node', names: ['age'], more: 0 }] },
  { state: 'ready', part: null, atoms: null, reasons: [] },
];
const VALIDATION_ANSWERS = [
  { outcome: 'passes', causes: [], concepts: [] },
  { outcome: 'fails', causes: ['does-not-fit'], concepts: [ref(DOG, 'dog')] },
  { outcome: 'passes', causes: [], concepts: [] },
];

const NODES_LIST = [
  { ...wordRow(ROVER, 'rover'), labels: ['ListItem', 'TapestryNode'], kind: 'word', workedOutName: null, concepts: [ref(DOG, 'dog')], description: null },
  { ...wordRow(SHOW_SET, 'show dogs'), labels: ['Set', 'TapestryNode'], kind: 'set', workedOutName: null, concepts: [], description: null },
];

const SCHEMA_AUDIT = [
  {
    tapestryKey: k(100), name: 'cat', key: 'cat', firmware: false, hasSuperset: true,
    schemas: [{
      tapestryKey: k(110), name: 'JSON schema for cat', tapestryJson: PASS, usable: { ...PASS, problem: null },
      propertyTree: { ...PASS, primaryProperties: [k(1)] },
      propertyTreeMatch: { ...PASS, blockedBy: null, unreadable: 0, differences: { schema: 0, tree: 0, type: 0 } },
      fields: { named: 3, held: 3 },
    }],
  },
];

const graphPicture = (pov = 'everyone', scored = true) => {
  const pairs = [
    { concept: { tapestryKey: DOG, name: 'dog', address: null, author: OWN_PUB, own: true }, superset: { tapestryKey: SUPERSET, name: 'superset for dogs', address: null, author: OWN_PUB, own: true }, ownProperties: [] },
    { concept: { tapestryKey: k(12), name: 'cat', address: null, author: TRUSTED_PUB, own: false }, superset: { tapestryKey: k(42), name: 'superset for cats', address: null, author: TRUSTED_PUB, own: false }, ownProperties: [] },
  ];
  const relationships = pairs.map((p) => ({
    type: 'IS_THE_CONCEPT_FOR', from: p.concept.tapestryKey, to: p.superset.tapestryKey, fromConcept: p.concept.tapestryKey, toConcept: p.concept.tapestryKey,
  }));
  return {
    pov: pov === 'owner' ? { name: 'owner', observer: OWN_PUB, cutoff: 0.02, scored } : { name: 'everyone', observer: null, cutoff: null, scored: null },
    kept: pairs.length, leftOut: 0, pairs, relationships, joins: [],
  };
};

const graph = (over = () => null) => (s) => {
  if (!s.includes('/graph/')) return null;
  const u = new URL(s, 'https://x.example');
  const q = u.searchParams;
  const op = u.pathname.split('/').pop();
  const given = over(op, q);
  if (given) return given;
  switch (op) {
    case 'list-concepts': {
      const want = q.get('concept');
      const allConcepts = [CONCEPT_DOG, CONCEPT_BARE];
      const concepts = want ? allConcepts.filter((c) => c.tapestryKey === want) : allConcepts;
      return ok({ pov: POV, concepts, total: concepts.length, cursor: null, word: WORD });
    }
    case 'list-core-nodes': return ok({ concept: q.get('concept'), pov: POV, total: CORE_ROWS.length, missing: CORE_MISSING, coreNodes: CORE_ROWS, cursor: null });
    case 'list-concept-relationships': return ok({ pov: POV, total: CONCEPT_RELS.length, relationships: CONCEPT_RELS, cursor: null });
    case 'list-node-relationships': {
      const node = q.get('node');
      return ok({
        node: wordRow(node, node === NO_SUPERSET ? 'loose header' : 'rover'),
        pov: POV,
        types: [{ type: 'IS_A_FRIEND_OF', count: 1 }, { type: 'IN_SET', count: 1 }, { type: 'HAS_ELEMENT', count: 1 }, { type: 'NAMES_PROPERTY', count: 1 }],
        tagCount: 0,
        hasAuthor: true,
        out: { total: WORD_REL_OUT.length, matched: WORD_REL_OUT.length, offset: 0, relationships: WORD_REL_OUT },
        in: { total: WORD_REL_IN.length, matched: WORD_REL_IN.length, offset: 0, relationships: WORD_REL_IN },
      });
    }
    case 'list-relationship-types': return ok({
      types: [{ type: 'IS_A_FRIEND_OF', slug: 'friend', alias: null, reverse: null }],
      reserved: ['HAS_ELEMENT'],
      concept: ref(REL_CONCEPT, 'relationship'),
    });
    case 'describe-relationship': return ok({ type: q.get('type'), from: q.get('from'), to: q.get('to'), properties: {}, pov: POV });
    case 'list-relationships': return ok({
      node: { ...wordRow(PERSON, null), kind: 'person-node' },
      type: 'FOLLOWS', direction: 'both', pov: POV, kept: 2, total: 2,
      relationships: [
        { type: 'FOLLOWS', direction: 'out', from: PERSON, to: FRIEND_A, node: { ...wordRow(FRIEND_A, 'friend one'), kind: 'person-node' }, properties: {} },
        { type: 'FOLLOWS', direction: 'in', from: FRIEND_B, to: PERSON, node: { ...wordRow(FRIEND_B, 'friend two'), kind: 'person-node' }, properties: {} },
      ],
      cursor: null,
    });
    case 'list-validation-nodes': {
      const node = q.get('node');
      if (node === PERSON) return ok({ node: wordRow(PERSON, null), kind: 'person-node', workedOutName: 'person 9f8e7d6c…', pov: POV, person: { pubkeyPrefix: '9f8e7d6c' }, isWord: false, concepts: [], validationNodes: [], place: null, relationshipRecord: false, tapestry: false });
      if (node === SCHEMA_DOG) return ok({ node: wordRow(SCHEMA_DOG, 'JSON schema for dogs'), pov: POV, concepts: [ref(k(3), 'JSON Schema')], validationNodes: [], place: { as: 'jsonSchema', concept: ref(DOG, 'dog') }, relationshipRecord: false, tapestry: false });
      return ok({
        node: wordRow(ROVER, 'rover'),
        pov: POV,
        concepts: [ref(DOG, 'dog'), ref(k(12), 'cat'), ref(k(13), 'pet')],
        validationNodes: [
          { tapestryKey: SCHEMA_DOG, name: 'JSON schema for dogs', concept: DOG },
          { tapestryKey: SCHEMA_CAT, name: 'JSON schema for cats', concept: k(12) },
          { tapestryKey: SCHEMA_PET, name: 'JSON schema for pets', concept: k(13) },
        ],
        place: null, relationshipRecord: false, tapestry: false,
      });
    }
    case 'describe-non-word': {
      const node = q.get('node');
      if (node === PERSON) return ok({ node: wordRow(PERSON, null), kind: 'person-node', workedOutName: 'person 9f8e7d6c…', pov: POV, person: { pubkeyPrefix: '9f8e7d6c' } });
      return ok({ node: wordRow(node, 'rover'), kind: 'word', pov: POV });
    }
    case 'describe-part': return ok({
      node: wordRow(SCHEMA_DOG, 'JSON schema for dogs'),
      pov: POV,
      role: 'jsonSchema',
      concept: ref(DOG, 'dog'),
      schema: {
        conceptKey: 'dog',
        elementsCount: 2,
        summary: { conceptKey: 'dog', required: ['alpha', 'beta'], optional: ['gamma', 'delta'] },
        fields: SCHEMA_FIELDS,
        enumerations: [],
      },
    });
    case 'list-elements': return ok({ pov: POV, total: 0, elements: [], cursor: null });
    case 'list-node-concepts': return ok({ node: ROVER, pov: POV, concepts: [] });
    case 'list-node-fields': return ok({ node: ROVER, pov: POV, fields: [] });
    case 'check-node': return ok({
      node: ROVER, pov: POV, built: true, builtAt: null, json: 'held',
      checks: [
        { schema: ref(SCHEMA_DOG, 'JSON schema for dogs'), concept: { ...ref(DOG, 'dog'), key: 'dog' }, outcome: 'passes', cause: null, problem: null, findings: [] },
        { schema: ref(SCHEMA_CAT, 'JSON schema for cats'), concept: { ...ref(k(12), 'cat'), key: 'cat' }, outcome: 'fails', cause: 'does-not-fit', problem: null, findings: [] },
      ],
    });
    case 'check-concept': return ok(CONCEPT_HEALTH);
    case 'check-json-schemas': return ok({ pov: POV, total: SCHEMA_AUDIT.length, concepts: SCHEMA_AUDIT, cursor: null });
    case 'list-node-status': return ok({
      pov: POV, total: STATUS_ROWS.length, words: STATUS_ROWS.length, reduced: 1,
      orphans: { total: 0, tags: 0, changes: 0, people: 0, cards: 0, others: 0 },
      keys: { outcome: 'passes', missing: 0, shared: 0, sharers: 0 },
      listed: true, concepts: [ref(DOG, 'dog')], rows: STATUS_ROWS,
    });
    case 'check-validation': return ok({ pov: POV, entries: q.getAll('nodes').map((id) => ({ node: id, ...VALIDATION_ANSWERS[STATUS_ROWS.findIndex((r) => r.tapestryKey === id)] })) });
    case 'check-reduction-states': return ok({ pov: POV, entries: q.getAll('nodes').map((id) => ({ node: id, ...REDUCTION_ANSWERS[STATUS_ROWS.findIndex((r) => r.tapestryKey === id)] })) });
    case 'list-nodes': return ok({ pov: POV, wordKey: WORD, total: NODES_LIST.length, matched: NODES_LIST.length, offset: 0, nodes: NODES_LIST, bound: 50000, held: NODES_LIST.length, listed: true });
    case 'list-labels': return ok({ pov: POV, labels: [{ label: 'ListItem', count: 1 }, { label: 'Set', count: 1 }, { label: 'GraphChange', count: 0 }], bound: 50000, stored: false });
    case 'picture': return ok(graphPicture(q.get('pov') || 'everyone', true));
    case 'concept-headers': return ok(FX.answer('whole'));
    case 'concept-integration': return ok(FX.answer('whole'));
    default: return null;
  }
};

/** Renders `start` and records every Loom layer props object rendered on the current pass. */
async function on(start, opts, fn) {
  let layers = [];
  const orig = globalThis.__lcRenderReset;
  const app = await mountExplorer({
    start, width: 1440, role: 'owner', ...opts, answer: graph(opts.over || undefined),
    stubs: () => ({
      'skins/Loom': {
        __esModule: true,
        default: (props) => {
          layers.push(props);
          return null;
        },
      },
    }),
  });
  const freshLayers = () => {
    // jsxRender re-renders the whole tree on each state update; keep only the last render's occurrences by reading the
    // trailing slice matching the mounted Loom count via a marker pass isn't available, so instead track by index map:
    return layers;
  };
  try {
    await settle(app);
    return await fn(app, () => app.env.tree, () => layers, () => { layers = []; });
  } finally {
    globalThis.__lcRenderReset = orig;
    app.cleanup();
  }
}

/** Keeps the latest Loom props per unique render slot (rows selector + sequential order after clearing on click). */
async function onLatest(start, opts, fn) {
  const bySlot = new Map();
  let lastPass = [];
  const app = await mountExplorer({
    start, width: 1440, role: 'owner', ...opts, answer: graph(opts.over || undefined),
    stubs: () => ({
      'skins/Loom': {
        __esModule: true,
        default: (props) => {
          const slot = `${props.rows}|${props.moves || ''}|${props.asKey ? 'k' : 'r'}`;
          // Record latest props pushed; callers inspect layers in DOM order using matchLooms(tree, allSeen).
          lastPass.push(props);
          bySlot.set(slot, props);
          return null;
        },
      },
    }),
  });
  try {
    await settle(app);
    return await fn(app, () => app.env.tree, () => lastPass, () => { lastPass = []; bySlot.clear(); });
  } finally {
    app.cleanup();
  }
}

const cells = (row) => row.children.filter((c) => c && typeof c === 'object');
const reads = (row) => cells(row).map(flat);
const tableRows = (tbl) => all(all(tbl, (n) => n.type === 'tbody')[0], (n) => n.type === 'tr');
const dataRows = (tbl) => tableRows(tbl).filter((r) => r.children.some((c) => c && c.type === 'th'));
const hold = (name) => (op) => (op === name ? new Promise(() => {}) : null);

/** Verify `given` matches `rows` using rendered cell-word predicates `first` and `second`. */
function agrees(rows, given, first, second, what) {
  assert(given, `${what}: missing Loom layer`);
  same(given.over.length, rows.length, `${what}: fact count matches row count`);
  same([given.threads, given.always], [[true, true], true], `${what}: both threads run with always: true`);
  rows.forEach((r, i) => {
    const said = reads(r);
    const want = [first, second].flatMap((fn, idx) => (fn && fn(said) ? [idx] : []));
    same(given.over[i], want, `${what}: row ${i} (${show(said)})`);
  });
  return given.over;
}

/** Take the trailing `count` Loom calls with matching `rows` selector. */
const tailLayers = (list, rowsSel, count = 1) => list.filter((p) => p.rows === rowsSel).slice(-count);

// ── Part 1: Pure rules ────────────────────────────────────────────────────────────────────────────────────────────

test('LC1: threads.js exports the five new rules with expected facts semantics', () => {
  const { coreNodeThreads, wordRelationshipThreads, nonWordRelationshipThreads, schemaFieldThreads, reductionReasonThreads } = lib();
  for (const [name, fn] of Object.entries({ coreNodeThreads, wordRelationshipThreads, nonWordRelationshipThreads, schemaFieldThreads, reductionReasonThreads })) {
    assert(typeof fn === 'function', `${name} must be exported from src/lib/threads.js`);
  }
  same(coreNodeThreads([{ node: { tapestryKey: 'a' } }, { node: null }]), { over: [[0], []], threads: [true, true], always: true }, 'coreNodeThreads');
  same(coreNodeThreads([]), { over: [], threads: [true, true], always: true }, 'coreNodeThreads empty');
  same(wordRelationshipThreads([
    { node: { kind: 'word' } },
    { node: { kind: 'set' } },
    { node: { kind: 'superset' } },
    { node: { kind: 'property' } },
    { node: null },
  ]), { over: [[0], [1], [1], [], []], threads: [true, true], always: true }, 'wordRelationshipThreads');
  same(nonWordRelationshipThreads([{ direction: 'in' }, { direction: 'out' }]), { over: [[], []], threads: [true, true], always: true }, 'nonWordRelationshipThreads');
  same(schemaFieldThreads([
    { required: true, property: { tapestryKey: 'p1' } },
    { required: true, property: null },
    { required: false, property: { tapestryKey: 'p2' } },
    { required: null, property: null },
  ]), { over: [[0, 1], [0], [1], []], threads: [true, true], always: true }, 'schemaFieldThreads');
  same(reductionReasonThreads([{ only: 3 }, { only: 0 }, { only: null }]), { over: [[0], [], []], threads: [true, true], always: true }, 'reductionReasonThreads');
});

// ── List 1: Core nodes ────────────────────────────────────────────────────────────────────────────────────────────

test('LC2: Core nodes: left thread over rows naming a node (not "Not set"), dark bar on Preview, folds at <= 860 px', async () => {
  const at = `/explorer/concept/${DOG}/core`;
  await onLatest(at, { width: 1440 }, async (app, tree, seen) => {
    const tbl = byClass(tree(), 'explorer-table')[0];
    const rows = dataRows(tbl);
    const layer = tailLayers(seen(), ':scope > table > tbody > tr', 1)[0];
    agrees(rows, layer, (said) => said[1] !== NOT_SET, null, 'Core nodes');
    assert(byClass(tree(), 'explorer-woven').length >= 1, 'Core nodes ScrollBox carries explorer-woven');
    same(layer.tone, ['white', 'white', 'white'], 'no preview selected yet');
    all(tbl, (n) => n.type === 'button' && flat(n) === WORDS.X69)[0].props.onClick({ currentTarget: { isConnected: true, focus() {}, closest: () => null }, preventDefault() {} });
    await settle(app);
    const after = tailLayers(seen(), ':scope > table > tbody > tr', 1)[0];
    same(after.tone, ['black', 'white', 'white'], 'selected row takes dark bar tone');
  });
  for (const [width, wantFold] of [[320, 1], [860, 1], [861, 0], [1440, 0]]) {
    await onLatest(at, { width }, (app, tree) => {
      same(byClass(tree(), 'explorer-table-folded').length, wantFold, `Core nodes fold at ${width}`);
      same(byClass(tree(), 'explorer-scroll-folded').length, wantFold, `Core nodes scroll fold at ${width}`);
    });
  }
  await onLatest(at, { width: 390 }, (app, tree) => {
    const rows = dataRows(byClass(tree(), 'explorer-table')[0]);
    assert(cells(rows[0]).every((c) => c.props && c.props.role), 'folded Core nodes cells carry ARIA roles');
    assert(reads(rows[0])[2].startsWith(`${WORDS.X122[2]} `), `folded Labels cell repeats heading: ${show(reads(rows[0]))}`);
  });
});

// ── List 2: Word Relationships (and no-superset concept) ──────────────────────────────────────────────────────────

test('LC3: Word Relationships: both tables woven, move card excluded with data-row/moves, concept without superset covered, folds at <= 860 px', async () => {
  const at = `/explorer/node/${ROVER}/relationships`;
  await onLatest(at, { width: 1440 }, async (app, tree, seen, clear) => {
    const tables = byClass(tree(), 'explorer-table');
    same(tables.length, 2, 'two direction tables');
    const layers = tailLayers(seen(), ':scope > table > tbody > tr[data-row]', 2);
    same(layers.length, 2, 'two Loom layers for Word Relationships with change controls');
    const isWord = (said) => said[2] === WORDS.X169[0];
    const isSetOrSup = (said) => said[2] === WORDS.X183[4] || said[2] === WORDS.X183[1];
    agrees(dataRows(tables[0]), layers[0], isWord, isSetOrSup, 'From this word');
    agrees(dataRows(tables[1]), layers[1], isWord, isSetOrSup, 'To this word');
    assert(layers[0].moves === ':scope > table', 'Loom passes moves=":scope > table"');
    assert(dataRows(tables[0]).every((r) => r.props['data-row'] !== undefined), 'data rows carry data-row');

    // Open Move card under the first row.
    clear();
    const moveBtn = all(tables[0], (n) => n.type === 'button' && flat(n) === WORDS.CH95[0])[0];
    assert(moveBtn, 'Move button present for owner');
    await press(app.env, moveBtn);
    await settle(app);
    const updatedTables = byClass(tree(), 'explorer-table');
    const allTr = tableRows(updatedTables[0]);
    const cardTr = allTr.find((r) => !r.children.some((c) => c && c.type === 'th'));
    assert(cardTr, 'move card row opened under row');
    assert(cardTr.props['data-row'] === undefined, 'move card row must NOT carry data-row');
    assert(all(cardTr, (n) => has(n, 'explorer-row-under')).length === 1, 'move card cell carries explorer-row-under');
    const afterLayers = tailLayers(seen(), ':scope > table > tbody > tr[data-row]', 2);
    same(afterLayers[0].over.length, dataRows(updatedTables[0]).length, 'Loom over length stays equal to data rows with move card open');
  });

  // Concept with no superset (read-only WordRelationshipsView, no change controls)
  await onLatest(`/explorer/concept/${NO_SUPERSET}/relationships`, { width: 1440 }, (app, tree, seen) => {
    const tables = byClass(tree(), 'explorer-table');
    same(tables.length, 2, 'no-superset concept renders two direction tables');
    const layers = tailLayers(seen(), ':scope > table > tbody > tr', 2);
    same(layers.length, 2, 'both tables get threads without change controls');
    agrees(dataRows(tables[0]), layers[0], (s) => s[2] === WORDS.X169[0], (s) => s[2] === WORDS.X183[4] || s[2] === WORDS.X183[1], 'no-superset out');
    agrees(dataRows(tables[1]), layers[1], (s) => s[2] === WORDS.X169[0], (s) => s[2] === WORDS.X183[4] || s[2] === WORDS.X183[1], 'no-superset in');
  });

  for (const [width, wantFold] of [[320, 1], [860, 1], [861, 0], [1440, 0]]) {
    await onLatest(at, { width }, (app, tree) => {
      same(byClass(tree(), 'explorer-table-folded').length, wantFold * 2, `Word Relationships fold at ${width}`);
    });
  }
  await onLatest(at, { width: 390 }, (app, tree) => {
    const rows = dataRows(byClass(tree(), 'explorer-table')[0]);
    assert(cells(rows[0]).every((c) => c.props && c.props.role), 'folded Word Relationships cells carry ARIA roles');
    assert(reads(rows[0])[1].startsWith(`${WORDS.X138[3]} `), `folded other node repeats heading: ${show(reads(rows[0]))}`);
    assert(reads(rows[0])[2].startsWith(`${WORDS.X138[4]} `), `folded kind repeats heading: ${show(reads(rows[0]))}`);
  });
});

// ── List 3: Non-word Relationships ────────────────────────────────────────────────────────────────────────────────

test('LC4: Non-word Relationships (person node): ScrollBox woven, both threads always under every row, folds at <= 860 px', async () => {
  const at = `/explorer/node/${PERSON}/relationships`;
  await onLatest(at, { width: 1440 }, (app, tree, seen) => {
    const tbl = byClass(tree(), 'explorer-table')[0];
    const rows = dataRows(tbl);
    assert(byClass(tree(), 'explorer-woven').length >= 1, 'Non-word Relationships box carries explorer-woven');
    const layer = tailLayers(seen(), ':scope > table > tbody > tr', 1)[0];
    agrees(rows, layer, null, null, 'Non-word Relationships');
  });
  for (const [width, wantFold] of [[320, 1], [860, 1], [861, 0], [1440, 0]]) {
    await onLatest(at, { width }, (app, tree) => {
      same(byClass(tree(), 'explorer-table-folded').length, wantFold, `Non-word Relationships fold at ${width}`);
    });
  }
  await onLatest(at, { width: 390 }, (app, tree) => {
    const rows = dataRows(byClass(tree(), 'explorer-table')[0]);
    assert(cells(rows[0]).every((c) => c.props && c.props.role), 'folded Non-word Relationships cells carry ARIA roles');
    assert(reads(rows[0])[1].startsWith(`${WORDS.X138[3]} `), 'folded other node repeats heading');
    assert(reads(rows[0])[2].startsWith(`${WORDS.X138[4]} `), 'folded direction cell repeats heading');
  });
});

// ── List 4: JSON Schema "Fields it names" ─────────────────────────────────────────────────────────────────────────

test('LC5: JSON Schema "Fields it names": left over "Yes" Required, right over "Yes" Has a property node, folds with repeated headings', async () => {
  const at = `/explorer/node/${SCHEMA_DOG}`;
  await onLatest(at, { width: 1440 }, (app, tree, seen) => {
    const tbl = byClass(tree(), 'explorer-table')[0];
    const rows = dataRows(tbl);
    const layer = tailLayers(seen(), ':scope > table > tbody > tr', 1)[0];
    const over = agrees(rows, layer, (s) => s[2] === WORDS.X118[0], (s) => s[3] === WORDS.X118[0], 'Fields it names');
    same(over, [[0, 1], [0], [1], []], 'all four combinations including both threads on one row');
  });
  for (const [width, wantFold] of [[320, 1], [860, 1], [861, 0], [1440, 0]]) {
    await onLatest(at, { width }, (app, tree) => {
      same(byClass(tree(), 'explorer-table-folded').length, wantFold, `Fields it names fold at ${width}`);
    });
  }
  await onLatest(at, { width: 390 }, (app, tree) => {
    const rows = dataRows(byClass(tree(), 'explorer-table')[0]);
    const said = reads(rows[0]);
    assert(cells(rows[0]).every((c) => c.props && c.props.role), 'folded Fields it names cells carry ARIA roles');
    assert(said[1].startsWith(`${WORDS.X154[1]} `), `folded JSON type repeats heading: ${show(said)}`);
    assert(said[2].startsWith(`${WORDS.X154[2]} `), `folded Required repeats heading: ${show(said)}`);
    assert(said[3].startsWith(`${WORDS.X154[3]} `), `folded Has a property node repeats heading: ${show(said)}`);
  });
});

// ── List 5: Health Audit, Node Reduction, "What is in the way" ────────────────────────────────────────────────────

test('LC6: Node Reduction "What is in the way": wrapped in explorer-scroll explorer-woven, left over 1+ in last column, never folds', async () => {
  const at = '/explorer/health-audit/node-reduction';
  await onLatest(at, { width: 1440 }, (app, tree, seen) => {
    const tables = byClass(tree(), 'explorer-table');
    same(tables.length, 2, 'InTheWay table plus words table');
    const layers = tailLayers(seen(), ':scope > table > tbody > tr', 2);
    same(layers.length, 2, 'both tables have their own Loom layer');
    const wayRows = dataRows(tables[0]);
    const noneWord = WORDS.HA62[WORDS.HA62.length - 1];
    agrees(wayRows, layers[0], (s) => s[2] !== noneWord, null, 'What is in the way');
    const wayBox = byClass(tree(), 'explorer-reduction-way')[0];
    assert(wayBox && all(wayBox, (n) => has(n, 'explorer-scroll') && has(n, 'explorer-woven')).length === 1, 'InTheWay wrapped in explorer-scroll explorer-woven');
  });
  await onLatest(at, { width: 390 }, (app, tree) => {
    same(byClass(tree(), 'explorer-table-folded').length, 0, 'Health Audit Node Reduction does not fold');
  });
});

// ── List 6: Concept Health Audit checks ───────────────────────────────────────────────────────────────────────────

test('LC7: Concept Health Audit checks: markThreads over ol > li, "Show details" keeps layer aligned, narrow CSS stacks to 1 column', async () => {
  const at = `/explorer/concept/${DOG}/health-audit`;
  await onLatest(at, { width: 1440 }, async (app, tree, seen, clear) => {
    const ol = all(tree(), (n) => n.type === 'ol' && has(n, 'explorer-health-rows'))[0];
    const items = ol.children.filter((c) => c && c.type === 'li');
    const layer = tailLayers(seen(), ':scope > ol > li', 1)[0];
    assert(layer, 'Concept Health Audit draws a Loom layer over :scope > ol > li');
    same(layer.over.length, 6, 'six check rows');
    same([layer.threads, layer.always], [[true, true], true], 'both threads always run');
    items.forEach((li, i) => {
      const t = flat(li);
      const want = t.startsWith(WORDS.W3[0]) ? [0] : t.startsWith(WORDS.W3[1]) ? [1] : [];
      same(layer.over[i], want, `row ${i} (${t.slice(0, 40)})`);
    });
    // Open "Show details" and confirm layer keeps 6 rows
    clear();
    const det = all(ol, (n) => n.type === 'button' && flat(n) === 'Show details')[0];
    assert(det, 'Show details button present');
    await press(app.env, det);
    await settle(app);
    same(tailLayers(seen(), ':scope > ol > li', 1)[0].over.length, 6, 'still six rows with details open');
  });
  const css = read('ui/src/pages/explorer/explorer.css');
  assert(/\.explorer-columns-tabs\.explorer-columns-one \.explorer-woven-list \.explorer-reduction-row\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/.test(css), 'narrow concept tab stacks check rows to 1 column');
});

// ── List 7: Health Audit Overview checks ──────────────────────────────────────────────────────────────────────────

test('LC8: Health Audit Overview: markThreads over ol > li as each read arrives or fails; verdict stays outside woven box', async () => {
  const at = '/explorer/health-audit';
  await onLatest(at, { width: 1440, over: hold('list-node-status') }, (app, tree, seen) => {
    const ol = all(tree(), (n) => n.type === 'ol' && has(n, 'explorer-health-rows'))[0];
    const items = ol.children.filter((c) => c && c.type === 'li');
    const layer = tailLayers(seen(), ':scope > ol > li', 1)[0];
    assert(layer, 'Overview draws Loom layer');
    items.forEach((li, i) => {
      const t = flat(li);
      const want = t.startsWith(WORDS.W3[0]) ? [0] : t.startsWith(WORDS.W3[1]) ? [1] : [];
      same(layer.over[i], want, `pending row ${i} (${t.slice(0, 40)})`);
    });
    assert(layer.over[3].includes(0), 'schemas row already passes while nodes read is pending');
    const wovenBoxes = byClass(tree(), 'explorer-woven-list');
    assert(wovenBoxes.length === 1 && all(wovenBoxes[0], (n) => has(n, 'explorer-audit-line')).length === 0, 'verdict line stays outside woven box');
  });
  await onLatest(at, { width: 1440, over: (op) => (op === 'check-json-schemas' ? jsonResp(500, { success: false }) : null) }, (app, tree, seen) => {
    const ol = all(tree(), (n) => n.type === 'ol' && has(n, 'explorer-health-rows'))[0];
    const items = ol.children.filter((c) => c && c.type === 'li');
    const layer = tailLayers(seen(), ':scope > ol > li', 1)[0];
    same(layer.over[3], [], 'failed schemas row leaves threads under');
    items.forEach((li, i) => {
      const t = flat(li);
      const want = t.startsWith(WORDS.W3[0]) ? [0] : t.startsWith(WORDS.W3[1]) ? [1] : [];
      same(layer.over[i], want, `mixed row ${i} (${t.slice(0, 40)})`);
    });
  });
});

// ── List 8: Health Audit Node Status checks ───────────────────────────────────────────────────────────────────────

test('LC9: Health Audit Node Status: checks list has its own Loom layer over the shared table layer', async () => {
  const at = '/explorer/health-audit/node-status';
  await onLatest(at, { width: 1440, over: hold('check-validation') }, (app, tree, seen) => {
    const olLayer = tailLayers(seen(), ':scope > ol > li', 1)[0];
    const tblLayer = tailLayers(seen(), ':scope > table > tbody > tr', 1)[0];
    assert(olLayer && tblLayer, 'both checks <ol> and table have their own Loom layers');
    const ol = all(tree(), (n) => n.type === 'ol' && has(n, 'explorer-status-checks'))[0];
    const items = ol.children.filter((c) => c && c.type === 'li');
    items.forEach((li, i) => {
      const t = flat(li);
      const want = t.startsWith(WORDS.W3[0]) ? [0] : t.startsWith(WORDS.W3[1]) ? [1] : [];
      same(olLayer.over[i], want, `pending check ${i} (${t.slice(0, 40)})`);
    });
  });
  await onLatest(at, { width: 1440 }, (app, tree, seen) => {
    const olLayer = tailLayers(seen(), ':scope > ol > li', 1)[0];
    const ol = all(tree(), (n) => n.type === 'ol' && has(n, 'explorer-status-checks'))[0];
    const items = ol.children.filter((c) => c && c.type === 'li');
    items.forEach((li, i) => {
      const t = flat(li);
      const want = t.startsWith(WORDS.W3[0]) ? [0] : t.startsWith(WORDS.W3[1]) ? [1] : [];
      same(olLayer.over[i], want, `settled check ${i} (${t.slice(0, 40)})`);
    });
  });
});

// ── List 9: Word "Validation nodes" ───────────────────────────────────────────────────────────────────────────────

test('LC10: Word Validation nodes: markThreads over ul > li, under while checking or "No mark", left over "Passes", right over "Fails"', async () => {
  const at = `/explorer/node/${ROVER}`;
  await onLatest(at, { width: 1440, over: hold('check-node') }, (app, tree, seen) => {
    const layer = tailLayers(seen(), ':scope > ul > li', 1)[0];
    assert(layer, 'Validation nodes draws a Loom layer over :scope > ul > li');
    same(layer.over, [[], [], []], 'all under while checking');
  });
  await onLatest(at, { width: 1440 }, (app, tree, seen) => {
    const ul = all(tree(), (n) => n.type === 'ul' && has(n, 'explorer-mark-rows'))[0];
    const items = ul.children.filter((c) => c && c.type === 'li');
    const layer = tailLayers(seen(), ':scope > ul > li', 1)[0];
    assert(layer, 'Validation nodes settled layer present');
    same(layer.over.length, items.length, 'one entry per validation node row');
    items.forEach((li, i) => {
      const t = flat(li);
      const want = t.includes(WORDS.W3[0]) ? [0] : t.includes(WORDS.W3[1]) ? [1] : [];
      same(layer.over[i], want, `validation row ${i} (${t})`);
    });
  });
});

// ── Part 2: Several-choice controls ───────────────────────────────────────────────────────────────────────────────

test('LC11: Controls 1 and 2 (Concept and Word Relationships types) carry explorer-several and toggle independently', async () => {
  for (const at of [`/explorer/concept/${DOG}/relationships`, `/explorer/node/${ROVER}/relationships`]) {
    await onLatest(at, { width: 1440 }, async (app, tree) => {
      const boxes = byClass(tree(), 'explorer-choices').filter((b) => has(b, 'explorer-several'));
      same(boxes.length, 1, `${at}: one explorer-several choices box`);
      const btns = all(boxes[0], (n) => n.type === 'button');
      assert(btns.length >= 2, `${at}: multiple type buttons`);
      assert(btns.every((b) => b.props.className === 'explorer-choice body-small'), `${at}: button classes unchanged`);
      const before = btns.map((b) => b.props['aria-pressed']);
      await press(app.env, btns[0]);
      await settle(app);
      const after = all(byClass(tree(), 'explorer-several')[0], (n) => n.type === 'button').map((b) => b.props['aria-pressed']);
      same(after[0], !before[0], `${at}: first button toggled`);
      same(after.slice(1), before.slice(1), `${at}: other buttons unchanged`);
    });
  }
});

test('LC12: Controls 3 and 4 (whole-graph and tapestry Nodes labels) carry explorer-several on label row only', async () => {
  await onLatest('/explorer/nodes', { width: 1440 }, async (app, tree) => {
    const boxes = byClass(tree(), 'explorer-choices');
    assert(has(boxes[0], 'explorer-several'), 'whole-graph labels container carries explorer-several');
    const btns = all(boxes[0], (n) => n.type === 'button');
    assert(btns.every((b) => b.props.className === 'explorer-choice body-small'), 'label button classes exact');
    const zero = btns.find((b) => flat(b).includes('GraphChange'));
    assert(zero && zero.props.disabled === true, '0-count label stays disabled');
    const before = btns.map((b) => b.props['aria-pressed']);
    const idx = btns.findIndex((b) => !b.props.disabled);
    assert(idx >= 0, 'at least one enabled label button');
    await press(app.env, btns[idx]);
    await settle(app);
    const after = all(byClass(tree(), 'explorer-several')[0], (n) => n.type === 'button').map((b) => b.props['aria-pressed']);
    same(after[idx], !before[idx], 'enabled label toggled');
    same(after.filter((_, i) => i !== idx), before.filter((_, i) => i !== idx), 'sibling labels unchanged');
    for (const other of boxes.slice(1)) assert(!has(other, 'explorer-several'), 'non-label choice boxes do not carry explorer-several');
  });

  const tapKey = keys.physics;
  await onLatest(`/explorer/nodes?graph=${tapKey}`, { width: 1440 }, async (app, tree) => {
    const box = byClass(tree(), 'explorer-choices')[0];
    assert(box && has(box, 'explorer-several'), 'tapestry labels container carries explorer-several');
    const btns = all(box, (n) => n.type === 'button');
    assert(btns.length >= 2, 'tapestry label buttons present');
    assert(btns.every((b) => b.props.className === 'explorer-choice body-small'), 'tapestry label button classes exact');
    const before = btns.map((b) => b.props['aria-pressed']);
    await press(app.env, btns[0]);
    await settle(app);
    const after = all(byClass(tree(), 'explorer-several')[0], (n) => n.type === 'button').map((b) => b.props['aria-pressed']);
    same(after[0], !before[0], 'first tapestry label toggled');
    same(after.slice(1), before.slice(1), 'other tapestry labels unchanged');
  });
});

test('LC13: Control 5 (Graphical View kinds) carries explorer-several, drops line-through, keeps faded sample and --tp-wash ground', async () => {
  await onLatest('/explorer/picture?picture=graphical', { width: 1440 }, async (app, tree) => {
    const box = byClass(tree(), 'explorer-whole-kinds')[0];
    assert(box && has(box, 'explorer-several'), 'explorer-whole-kinds carries explorer-several');
    const btns = all(box, (n) => n.type === 'button');
    const before = btns.map((b) => b.props['aria-pressed']);
    await press(app.env, btns[0]);
    await settle(app);
    const after = all(byClass(tree(), 'explorer-whole-kinds')[0], (n) => n.type === 'button').map((b) => b.props['aria-pressed']);
    same(after[0], !before[0], 'first kind toggled');
    same(after.slice(1), before.slice(1), 'other kinds unchanged');
    assert(btns.some((b) => flat(b) === INTEGRATION_WORDS.kinds.SUBSUMES), 'existing kind words preserved');
  });
  const gCss = read('ui/src/pages/explorer/explorer-graphical.css');
  assert(!/text-decoration\s*:\s*line-through/.test(gCss), 'line-through removed from explorer-graphical.css');
  assert(/\.explorer-whole-kinds \[data-type\]\[aria-pressed="false"\] svg\s*\{\s*opacity:\s*0\.4;/.test(gCss), 'faded sample kept');
  const kCss = read('ui/src/skins/kilim.css');
  assert(/\.explorer-whole-kinds\.explorer-several \.explorer-choice:is\(\*, :hover\)\s*\{\s*background:\s*var\(--tp-wash\);/.test(kCss), 'Kilim unpressed chip on pale card takes --tp-wash');
});

test('LC14: Control 6 (PictureFoot relationship types) stacks heading above span.explorer-choices.explorer-several', async () => {
  for (const at of ['/explorer/picture', '/explorer/picture?picture=headers']) {
    await onLatest(at, { width: 1440 }, async (app, tree) => {
      const wrap = byClass(tree(), 'explorer-picture-types')[0];
      assert(wrap, `${at}: explorer-picture-types present`);
      const kids = wrap.children.filter((c) => c && typeof c === 'object');
      same(kids[0].type, 'h3', `${at}: heading first`);
      assert(kids[1] && kids[1].type === 'span' && has(kids[1], 'explorer-choices') && has(kids[1], 'explorer-several'), `${at}: buttons wrapped in span.explorer-choices.explorer-several`);
      const btns = all(kids[1], (n) => n.type === 'button');
      assert(btns.every((b) => b.props.className === 'explorer-choice mono'), `${at}: button classes unchanged`);
      const before = btns.map((b) => b.props['aria-pressed']);
      await press(app.env, btns[0]);
      await settle(app);
      const after = all(byClass(byClass(tree(), 'explorer-picture-types')[0], 'explorer-several')[0], (n) => n.type === 'button').map((b) => b.props['aria-pressed']);
      same(after[0], !before[0], `${at}: first type toggled`);
      same(after.slice(1), before.slice(1), `${at}: other types unchanged`);
    });
  }
  const eCss = read('ui/src/pages/explorer/explorer.css');
  assert(/\.explorer \.explorer-picture-types\s*\{[^}]*flex-direction:\s*column/.test(eCss), 'explorer-picture-types stacks heading over buttons');
});

test('LC15: Control 7 (TrustLens) carries explorer-several, keeps words and pressed buttons with no switch or On/Off', async () => {
  await onLatest('/explorer/picture', { width: 1440 }, async (app, tree) => {
    const box = byClass(tree(), 'explorer-trust-controls')[0];
    assert(box && has(box, 'explorer-several'), 'explorer-trust-controls carries explorer-several');
    const first = all(box, (n) => n.type === 'button')[0];
    same(flat(first), TRUST_WORDS.toggle, 'exact Shade by trust label');
    assert(first.props.role !== 'switch', 'no switch role before owners decide');
    await press(app.env, first);
    await settle(app);
    const btns = all(byClass(tree(), 'explorer-trust-controls')[0], (n) => n.type === 'button');
    same(btns.length, 2, 'two trust buttons shown when on');
    same(flat(btns[1]), TRUST_WORDS.onlyTrusted, 'exact Only concepts by trusted authors label');
    await press(app.env, btns[1]);
    await settle(app);
    const after = all(byClass(tree(), 'explorer-trust-controls')[0], (n) => n.type === 'button');
    same(after[0].props['aria-pressed'], true, 'first stays pressed');
    same(after[1].props['aria-pressed'], true, 'second toggled independently');
    assert(!/\b(On|Off)\b/.test(flat(byClass(tree(), 'explorer-trust-controls')[0])), 'no On/Off words added');
  });

  await onLatest('/explorer/picture', {
    width: 1440,
    over: (op, q) => (op === 'picture' && q.get('pov') === 'owner' ? ok(graphPicture('owner', false)) : null),
  }, async (app, tree) => {
    await press(app.env, all(byClass(tree(), 'explorer-trust-controls')[0], (n) => n.type === 'button')[0]);
    await settle(app);
    const second = all(byClass(tree(), 'explorer-trust-controls')[0], (n) => n.type === 'button')[1];
    same(second.props['aria-disabled'], true, 'unavailable second button keeps aria-disabled');
    assert(second.props['aria-describedby'], 'unavailable second button keeps aria-describedby');
  });
});

test('LC16: CSS rules for explorer-several match the design in both skins, and choices of one stay untouched', async () => {
  const kCss = read('ui/src/skins/kilim.css');
  const lCss = read('ui/src/skins/linen.css');
  assert(/\.explorer \.explorer-several \.explorer-choice\s*\{[^}]*min-height:\s*46px/.test(kCss), 'Kilim several min-height 46px');
  assert(/\.explorer \.explorer-several \.explorer-choice\s*\{[^}]*margin-right:\s*-8px/.test(kCss), 'Kilim several overlap -8px');
  assert(/\.explorer \.explorer-several \.explorer-choice\s*\{[^}]*clip-path:\s*polygon\(/.test(kCss), 'Kilim several slanted clip-path');
  assert(/\.explorer \.explorer-several \.explorer-choice:focus-visible\s*\{[^}]*outline-offset:\s*-6px/.test(kCss), 'Kilim several inset focus ring');
  assert(/@media \(forced-colors: active\)[\s\S]*?\.explorer-several \.explorer-choice[\s\S]*?clip-path:\s*none/.test(kCss), 'Kilim forced-colors unclipped border');
  assert(/\.explorer \.explorer-several\s*\{[^}]*gap:\s*8px/.test(lCss), 'Linen several 8px gap');
  assert(/\.explorer \.explorer-several \.explorer-choice\s*\{[^}]*min-height:\s*44px/.test(lCss), 'Linen several min-height 44px');
  await onLatest('/explorer/concepts', { width: 1440 }, (app, tree) => {
    same(byClass(tree(), 'explorer-several').length, 0, 'Concepts choices of one have no explorer-several');
  });
  await onLatest(`/explorer/concept/${DOG}/sets`, { width: 1440 }, (app, tree) => {
    same(byClass(tree(), 'explorer-several').length, 0, 'SetsTab link choices have no explorer-several');
  });
});

async function run() {
  console.log('\ntapestry-explorer-finish #22 and #23: remaining lists and several-choice controls');
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass += 1; } catch (e) { console.log(`  FAIL  ${name}\n        ${e.message}`); failures.push({ name, message: e.message }); fail += 1; }
  }
  console.log(`\ntapestry-explorer-lists-and-choices: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) {
  run().then((r) => { process.exitCode = r.fail > 0 ? 1 : 0; });
}

module.exports = { run };
