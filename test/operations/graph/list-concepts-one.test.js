'use strict';
/**
 * graph list-concepts, one concept and its names: story tapestry-explorer-read #3's additions to the read, in a suite
 * of their own (ADR graph-operations-foundation/0001 Decision 12), run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-read/0003-the-concept-page-its-reads-and-its-addresses.md (Decision 1)
 *   Plan:  engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.test-plan.md
 *
 * Stack-free: every request goes through test/helpers/operationsHarness.js, over test/helpers/conceptPageGraph.js's
 * seed and test/helpers/conceptPlacementGraph.js's, for test/helpers/graphFake.js.
 *
 *   LO1  the concept input: a tapestryKey as list-elements' concept is; its two refusals are declared; /docs lists it
 *   LO2  with concept, the answer holds that header's row alone, with its names, description and hasSuperset
 *   LO3  the row for one concept is the full list's row for it, with counts, with placement, from everyone and the owner
 *   LO4  a header the point of view leaves out answers no row, with leftOut 1
 *   LO5  a header with no superset is a row: hasSuperset false, counts 0, placement no-superset with no steps
 *   LO6  refusals: unknown-node (a change entry's key too) and not-a-concept, in list-elements' words; malformed keys
 *   LO7  every row carries names { singular, plural }, each a string or null, and hasSuperset, the no-superset test
 *   LO8  placement's steps over the placement seed: one step a link of the chain, each { superset, set }
 *   LO9  a step's ties: the superset of A first, then its holder, by name without case, as written, by tapestryKey
 *   LO10 the answer carries word with placement: the concept word's tapestryKey, or null; never without placement
 *   LO11 concept joins the cursor's scope; a concept's answer has a null cursor
 *   LO12 the command graph list-concepts --concept prints the route's body, refusals included
 *   LO13 every answer validates against the declared result
 *   LO14 it only reads
 *   LO15 the catalog's list-concepts row names the concept input, names, hasSuperset, steps and word, and ADR 0003
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const { seedPage } = require('../../helpers/conceptPageGraph');
const CP = require('../../helpers/conceptPlacementGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-concepts, one concept');

const ROUTE = '/api/tapestry/graph/list-concepts';
const ELEMENTS = '/api/tapestry/graph/list-elements';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/list-concepts.js');
const ELEMENTS_DECL = path.join(ROOT, 'src/operations/catalog/graph/list-elements.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR tapestry-explorer-read/0003';
const ANSWER_KEYS = ['concepts', 'counted', 'cursor', 'kept', 'leftOut', 'pov'];
// Story tapestry-explorer-change #16 adds asSource (ADR tapestry-explorer-change/0016 Decision 4).
const ROW_KEYS = ['address', 'asSource', 'author', 'description', 'hasSuperset', 'name', 'names', 'own', 'tapestryKey'];
const same = (a, b) => show(a) === show(b);

const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const text = u.toString();
  return text ? `${route}?${text}` : route;
};
const get = (id, params = {}) => ({ id, method: 'GET', url: q(ROUTE, params), caller: 'owner' });
const elementsOf = (id, params) => ({ id, method: 'GET', url: q(ELEMENTS, params), caller: 'owner' });
const runOver = (file, requests, cli = [], { spy = false } = {}) => S.answered(S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: tmp('list-concepts-one-run-') }));

function ok(a, id) {
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.concepts), `${id} answers { pov, kept, leftOut, counted, concepts, cursor }; got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code} (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  assert(typeof x.body.error === 'string' && x.body.error.length > 0, `${id}: the refusal says in words what was wrong; got ${show(x.body)}`);
  return x.body;
}
const rowOf = (d, key) => d.concepts.find((c) => c.tapestryKey === key);

// ── PAGE: the concept page's seed, one run ──
const ONE_IDS = ['custom-nip', 'draft-nip', 'dog', 'image', 'json-names', 'nameless', 'bare', 'lo-concept', 'tapestry', 'tie-order', 'tie-brace'];
let PAGE = null;
function page() {
  if (PAGE) return PAGE;
  const seed = seedPage();
  const file = seed.file(tmp('list-concepts-one-page-'));
  const before = S.readState(file);
  const k = seed.keys;
  const all = { pov: 'everyone', limit: 200 };
  const requests = [
    get('all', all),
    get('all-owner', { limit: 200 }),
    get('all-both', { ...all, counts: true, placement: true }),
    get('all-both-owner', { limit: 200, counts: true, placement: true }),
    get('all-1', { pov: 'everyone', limit: 1 }),
  ];
  for (const id of ONE_IDS) {
    requests.push(get(`one-${id}`, { concept: k[id], pov: 'everyone' }));
    requests.push(get(`one-both-${id}`, { concept: k[id], pov: 'everyone', counts: true, placement: true }));
    requests.push(get(`one-owner-${id}`, { concept: k[id] }));
    requests.push(get(`one-both-owner-${id}`, { concept: k[id], counts: true, placement: true }));
  }
  const unknown = crypto.randomUUID();
  requests.push(
    get('unknown', { concept: unknown }),
    elementsOf('elements-unknown', { concept: unknown }),
    get('entry', { concept: k['change-entry'] }),
    elementsOf('elements-entry', { concept: k['change-entry'] }),
    get('superset', { concept: k['custom-nip-superset'] }),
    elementsOf('elements-superset', { concept: k['custom-nip-superset'] }),
    get('set', { concept: k['a-loose-set'] }),
    elementsOf('elements-set', { concept: k['a-loose-set'] }),
    get('element', { concept: k['alpha-nip'] }),
    elementsOf('elements-element', { concept: k['alpha-nip'] }),
    get('malformed', { concept: 'nope' }),
    get('braces', { concept: '{}' }),
    get('route-cli', { concept: k['custom-nip'], pov: 'everyone', counts: true, placement: true }),
    get('route-cli-refusal', { concept: unknown }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  );
  const a = runOver(file, requests, [
    { id: 'cli', argv: ['graph', 'list-concepts', '--concept', k['custom-nip'], '--pov', 'everyone', '--counts', '--placement'] },
    { id: 'cli-refusal', argv: ['graph', 'list-concepts', '--concept', unknown] },
  ], { spy: true });
  PAGE = { a, seed, k, file, before, after: S.readState(file), unknown };
  return PAGE;
}

// ── PLACE: story 2's placement seed, with the concept word ──
let PLACE = null;
function place() {
  if (PLACE) return PLACE;
  const seed = CP.seedPlacement();
  const file = seed.file(tmp('list-concepts-one-place-'));
  const all = { pov: 'everyone', limit: 200 };
  const a = runOver(file, [
    get('names', all),
    get('place', { ...all, placement: true }),
    get('counts', { ...all, counts: true }),
    get('one-verb', { concept: seed.keys.verb, pov: 'everyone', placement: true }),
    get('one-word', { concept: seed.keys.word, pov: 'everyone' }),
  ]);
  PLACE = { a, seed, file };
  return PLACE;
}

let DECLARED = null;
function declared() {
  if (DECLARED) return DECLARED;
  assert(fs.existsSync(DECL), 'src/operations/catalog/graph/list-concepts.js exists (story tapestry-explorer-read #1)');
  const child = spawnSync(process.execPath, ['-e', `
    const d = require(${JSON.stringify(DECL)});
    const e = require(${JSON.stringify(ELEMENTS_DECL)});
    const pick = (r) => r && { code: r.code, status: r.status };
    process.stdout.write('RESULT:' + JSON.stringify({ inputs: d.inputs, refusals: (d.refusals || []).map(pick), result: d.result, elementsConcept: e.inputs && e.inputs.concept }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-concepts-one-decl-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  DECLARED = line ? JSON.parse(line) : null;
  assert(DECLARED, `the declarations load in a child; ${(child.stderr || '').slice(-600)}`);
  return DECLARED;
}

test('LO1: the concept input is a tapestryKey, its schema list-elements\' concept schema, optional; not-a-concept 409 and unknown-node 404 are declared; the listing and /docs name concept', () => {
  const x = declared();
  const c = x.inputs && x.inputs.concept;
  assert(c && same(c.schema, x.elementsConcept && x.elementsConcept.schema), `list-concepts declares concept with list-elements' concept schema, a tapestryKey (${ADR} Decision 1: KEY_PATTERN); got ${show(c)}, list-elements' ${show(x.elementsConcept)}`);
  assert(!c.required, `concept is optional: without it the read lists every concept (${ADR} Decision 1); got ${show(c)}`);
  const codes = x.refusals.map((r) => `${r.code}:${r.status}`);
  for (const want of ['unknown-node:404', 'not-a-concept:409']) assert(codes.includes(want), `list-concepts declares the refusal ${want} (${ADR} Decision 1, Two refusals); got ${show(codes)}`);
  const { a } = page();
  const list = a.req('list');
  const e = ((list.body && list.body.data && list.body.data.operations) || []).find((o) => o.group === 'graph' && o.name === 'list-concepts');
  assert(e && e.inputs && e.inputs.concept, `the operations listing gives list-concepts the input concept; got ${show(e && Object.keys(e.inputs || {}))}`);
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify(p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-concepts-one-docs-')) });
  const names = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  // ADR tapestry-explorer-change/0019 Decision 3 adds the opt-in input takes, which may stand beside these.
  // Story tapestry-explorer-change #11 (ADR tapestry-explorer-change/0011 Decision 1) adds identity, the seventh.
  assert(same(Array.isArray(names) ? names.filter((n) => n !== 'takes') : names, ['concept', 'counts', 'cursor', 'identity', 'limit', 'placement', 'pov']), `/docs gives seven query parameters, concept among them, and takes may stand beside them; got ${show(names)}`);
});

test('LO2: with concept, the answer holds that header\'s row alone: custom nip with its names, description and hasSuperset; kept 1, leftOut 0, a null cursor', () => {
  const { a, k } = page();
  const d = ok(a, 'one-custom-nip');
  assert(same(Object.keys(d).sort(), ANSWER_KEYS), `without placement the answer keeps its six keys; got ${show(Object.keys(d))}`);
  assert(d.concepts.length === 1 && d.concepts[0].tapestryKey === k['custom-nip'], `the answer holds custom nip's row alone (${ADR} Decision 1); got ${show(d.concepts.map((c) => c.name))}`);
  const r = d.concepts[0];
  assert(same(Object.keys(r).sort(), ROW_KEYS), `the row is ${show(ROW_KEYS)}; got ${show(Object.keys(r).sort())}`);
  assert(r.name === 'custom nip' && same(r.names, { singular: 'custom nip', plural: 'custom nips' }), `its names come from its names tag (${ADR} Decision 1: names, from headersByKey); got ${show({ name: r.name, names: r.names })}`);
  assert(r.description === 'A nostr NIP written outside the NIPs repository.', `its description is its description tag's; got ${show(r.description)}`);
  assert(r.hasSuperset === true, `custom nip points to its superset, so hasSuperset is true; got ${show(r.hasSuperset)}`);
  assert(d.kept === 1 && d.leftOut === 0 && d.cursor === null && d.counted === false, `kept 1, leftOut 0, counted false, a null cursor; got ${show({ kept: d.kept, leftOut: d.leftOut, counted: d.counted, cursor: d.cursor })}`);
});

test('LO3: each concept\'s row alone is the full list\'s row for it: names only, and with counts and placement, from everyone and from the owner', () => {
  const { a, k } = page();
  const full = ok(a, 'all');
  const fullOwner = ok(a, 'all-owner');
  const both = ok(a, 'all-both');
  const bothOwner = ok(a, 'all-both-owner');
  const wrong = [];
  for (const id of ONE_IDS) {
    for (const [one, list] of [[`one-${id}`, full], [`one-both-${id}`, both], [`one-owner-${id}`, fullOwner], [`one-both-owner-${id}`, bothOwner]]) {
      const d = ok(a, one);
      const want = rowOf(list, k[id]);
      if (!want) { if (d.concepts.length !== 0) wrong.push(`${one}: the full list has no row for ${id}, and this answer has ${d.concepts.length}`); continue; }
      if (d.concepts.length !== 1 || !same(d.concepts[0], want)) wrong.push(`${one}: want ${show(want).slice(0, 300)}, got ${show(d.concepts).slice(0, 300)}`);
    }
  }
  assert(wrong.length === 0, `a row is judged and built as in the full list (${ADR} Decision 1: "counts and placement work as for every row"): ${wrong.join('; ')}`);
  const counted = ok(a, 'one-both-custom-nip');
  assert(counted.counted === true && counted.concepts[0].counts && counted.concepts[0].counts.sets === 5, `custom nip counts 5 sets: its superset, draft nip's and nostrhub nip's supersets, a loose set and under brace (the brace set and the keyless set aside); got ${show(counted.concepts[0] && counted.concepts[0].counts)}`);
});

test('LO4: a header the point of view leaves out answers no row, with kept 0 and leftOut 1; from everyone it is a row', () => {
  const { a, k } = page();
  for (const id of ['one-owner-lo-concept', 'one-both-owner-lo-concept']) {
    const d = ok(a, id);
    assert(d.concepts.length === 0 && d.kept === 0 && d.leftOut === 1, `${id}: lo concept, by the low peer, is left out by the owner's point of view: no row, kept 0, leftOut 1 (${ADR} Decision 1); got ${show({ rows: d.concepts.length, kept: d.kept, leftOut: d.leftOut })}`);
  }
  const d = ok(a, 'one-lo-concept');
  assert(d.concepts.length === 1 && d.concepts[0].tapestryKey === k['lo-concept'] && d.kept === 1 && d.leftOut === 0, `from everyone, lo concept is a row; got ${show({ rows: d.concepts.length, kept: d.kept, leftOut: d.leftOut })}`);
});

test('LO5: a header with no superset is a row: hasSuperset false, every count 0, placement no-superset with no chain and no steps', () => {
  const { a, k } = page();
  const d = ok(a, 'one-both-bare');
  assert(d.concepts.length === 1 && d.concepts[0].tapestryKey === k.bare, `bare, a header with no superset, is a row (${ADR} Decision 1: "A header with no superset is a row"); got ${show(d.concepts)}`);
  const r = d.concepts[0];
  assert(r.hasSuperset === false, `bare's hasSuperset is false; got ${show(r.hasSuperset)}`);
  assert(r.counts && r.counts.sets === 0 && r.counts.elements === 0 && r.counts.properties === 0, `bare counts 0 sets, 0 properties and 0 elements; got ${show(r.counts)}`);
  assert(same(r.placement, { reading: 'no-superset', chain: [], steps: [] }), `bare's placement is no-superset, with an empty chain and empty steps; got ${show(r.placement)}`);
});

test('LO6: unknown-node 404 for a key no node has, a change entry\'s included; not-a-concept 409 for a superset, a set or an element; each in list-elements\' words, naming concept; a malformed key is invalid-input', () => {
  const { a } = page();
  for (const [id, other, status, code] of [['unknown', 'elements-unknown', 404, 'unknown-node'], ['entry', 'elements-entry', 404, 'unknown-node'], ['superset', 'elements-superset', 409, 'not-a-concept'], ['set', 'elements-set', 409, 'not-a-concept'], ['element', 'elements-element', 409, 'not-a-concept']]) {
    const b = refused(a, id, status, code, 'concept');
    const e = a.req(other).body;
    assert(e && e.code === code && b.error === e.error, `${id}: the words are list-elements' for the same key and code (${ADR} Decision 1: "Each takes the words and the { input: 'concept' } of list-elements' refusal of the same code"); list-concepts ${show(b.error)}, list-elements ${show(e && e.error)}`);
  }
  refused(a, 'malformed', 400, 'invalid-input', 'concept');
  refused(a, 'braces', 400, 'invalid-input', 'concept');
});

test('LO7: every row carries names, { singular, plural }, each a string or null and never empty, and hasSuperset; hand names; hasSuperset is the no-superset reading\'s test', () => {
  const { a, seed, k } = page();
  const d = ok(a, 'all');
  const wrong = [];
  for (const c of d.concepts) {
    const n = c.names;
    const form = (x) => x === null || (typeof x === 'string' && x !== '');
    if (!n || !same(Object.keys(n).sort(), ['plural', 'singular']) || !form(n.singular) || !form(n.plural)) wrong.push(`${c.name}: names ${show(n)}`);
    if (typeof c.hasSuperset !== 'boolean') wrong.push(`${c.name}: hasSuperset ${show(c.hasSuperset)}`);
  }
  assert(wrong.length === 0, `every row's names is { singular, plural }, each a non-empty string or null, and hasSuperset a boolean (${ADR} Decision 1); ${wrong.join('; ')}`);
  for (const [id, want] of Object.entries(seed.expected.names)) {
    const r = rowOf(d, k[id]);
    assert(r && same(r.names, want), `${id}: names ${show(want)} (names tag, then the JSON's conceptHeader.oNames, then the header's name for the singular; a form it holds nowhere is null); got ${show(r && r.names)}`);
  }
  const p = place();
  const placed = ok(p.a, 'place');
  const off = placed.concepts.filter((c) => c.hasSuperset !== (c.placement.reading !== 'no-superset'));
  assert(off.length === 0, `hasSuperset is false exactly for the rows placement reads no-superset, not a superset included (its header points to a node labelled Set) (${ADR} Decision 1: "Placement's no-superset reading follows the same test"); off: ${show(off.map((c) => [c.name, c.hasSuperset, c.placement.reading]))}`);
  const plain = ok(p.a, 'names');
  const offPlain = plain.concepts.filter((c) => c.hasSuperset !== rowOf(placed, c.tapestryKey).hasSuperset);
  assert(offPlain.length === 0, `the names read answers the same hasSuperset as the placement read, so the Concepts table draws its links at once; off: ${show(offPlain.map((c) => c.name))}`);
});

test('LO8: placement\'s steps over the placement seed: one step a link of the chain, each { superset, set } of { tapestryKey, name }; hand steps for a set between, a passed superset, twins, three links and a parent left out', () => {
  const { a, seed } = place();
  const d = ok(a, 'place');
  const node = (key, name) => ({ tapestryKey: key, name });
  const sup = (id) => node(seed.keys[`${id}-superset`], `${id} superset`);
  const wrong = [];
  for (const c of d.concepts) {
    const p = c.placement;
    if (!p || !same(Object.keys(p).sort(), ['chain', 'reading', 'steps']) || !Array.isArray(p.steps) || p.steps.length !== p.chain.length) { wrong.push(`${c.name}: ${show(p)}`); continue; }
    for (const s of p.steps) {
      const shaped = (x) => x && same(Object.keys(x).sort(), ['name', 'tapestryKey']) && (x.tapestryKey === null || typeof x.tapestryKey === 'string') && (x.name === null || typeof x.name === 'string');
      if (!s || !same(Object.keys(s).sort(), ['set', 'superset']) || !shaped(s.set) || !shaped(s.superset)) wrong.push(`${c.name}: a step ${show(s)}`);
    }
  }
  assert(wrong.length === 0, `placement is { reading, chain, steps }, steps as long as chain, each step { superset, set } of { tapestryKey, name } (${ADR} Decision 1: "Placement gains steps"); ${wrong.join('; ')}`);
  const hidden = seed.notRows['hidden-kind'];
  const hiddenSup = (() => { const s = seed.state; const r = s.rels.find((x) => x.type === 'IS_THE_CONCEPT_FOR' && x.from === hidden.eid); return s.nodes.find((n) => n.eid === r.to); })();
  const brace = seed.notRows['brace-kind'];
  const braceSup = (() => { const s = seed.state; const r = s.rels.find((x) => x.type === 'IS_THE_CONCEPT_FOR' && x.from === brace.eid); return s.nodes.find((n) => n.eid === r.to); })();
  const kinds = seed.state.nodes.find((n) => n.props.name === 'kinds of word');
  const twin = seed.state.nodes.find((n) => n.props.tapestryKey === CP.TWIN_KEYS.highSecond);
  const want = {
    verb: [{ superset: sup('verb'), set: node(kinds.props.tapestryKey, 'kinds of word') }],
    pronoun: [{ superset: sup('pronoun'), set: node(hiddenSup.props.tapestryKey, 'hidden-kind superset') }, { superset: sup('graph'), set: sup('word') }],
    article: [{ superset: sup('article'), set: node(braceSup.props.tapestryKey, 'brace-kind superset') }],
    'twin-high': [{ superset: node(twin.props.tapestryKey, 'twin-high-2 superset'), set: sup('graph') }, { superset: sup('graph'), set: sup('word') }],
    lemma: [{ superset: sup('lemma'), set: sup('noun-phrase') }, { superset: sup('noun-phrase'), set: sup('graph') }, { superset: sup('graph'), set: sup('word') }],
    'lo-child': [{ superset: sup('lo-child'), set: sup('lo-parent') }, { superset: sup('lo-parent'), set: sup('word') }],
    'draft-nip': [{ superset: sup('draft-nip'), set: sup('custom-nip') }, { superset: sup('custom-nip'), set: sup('written-content') }],
    'orphan-child': [{ superset: sup('orphan-child'), set: sup('nameless-parent') }],
    word: [],
    language: [],
    'lone-header': [],
  };
  const off = [];
  for (const [id, steps] of Object.entries(want)) {
    const r = rowOf(d, seed.keys[id]);
    if (!r || !same(r.placement && r.placement.steps, steps)) off.push(`${id}: want ${show(steps)}, got ${show(r && r.placement && r.placement.steps)}`);
  }
  assert(off.length === 0, `each step names the superset of A and the node holding it directly on the way up to B's superset (${ADR} Decision 1): ${off.join('; ')}`);
  const one = ok(a, 'one-verb');
  assert(one.concepts.length === 1 && same(one.concepts[0].placement, rowOf(d, seed.keys.verb).placement), `concept with placement answers the steps the full list answers; got ${show(one.concepts[0] && one.concepts[0].placement)}`);
});

test('LO9: a step\'s ties: the superset of A first, then its holder, by name A to Z without case, then as written, then by tapestryKey; only holders on a way to B; a holder keyed {} or with no name answers null there', () => {
  const { a, seed, k } = page();
  const d = ok(a, 'all-both');
  const off = [];
  for (const [id, want] of Object.entries(seed.expected.steps)) {
    const r = rowOf(d, k[id]);
    const chain = (r && r.placement && r.placement.chain || []).map((x) => x.tapestryKey);
    if (!r || !same(chain, want.chain.map((x) => k[x])) || !same(r.placement.steps, want.steps)) off.push(`${id}: want chain ${show(want.chain)} and steps ${show(want.steps)}, got ${show(r && r.placement)}`);
  }
  assert(off.length === 0, `each step follows ${ADR} Decision 1's rule (tie case: A holder before b holder; tie written: Same holder before same holder; tie key: the lower key; tie order: the superset first by name, then its holder; tie filter: the holder on the way to tie parent, though filter a holder comes first; tie brace and tie nameless: null for what can't be read): ${off.join('; ')}`);
});

test('LO10: with placement the answer carries word, the concept word\'s tapestryKey (null in a graph with none); without placement it carries no word', () => {
  const p = place();
  const placed = ok(p.a, 'place');
  assert(same(Object.keys(placed).sort(), [...ANSWER_KEYS, 'word'].sort()) && placed.word === p.seed.keys.word, `with placement the answer gains word, the word concept's tapestryKey (${ADR} Decision 1); got ${show({ keys: Object.keys(placed), word: placed.word })}`);
  const verb = ok(p.a, 'one-verb');
  assert(verb.word === p.seed.keys.word, `concept with placement carries word too; got ${show(verb.word)}`);
  for (const id of ['names', 'counts', 'one-word']) {
    const d = ok(p.a, id);
    assert(!('word' in d), `${id}: without placement there is no word; got ${show(Object.keys(d))}`);
  }
  const { a } = page();
  const none = ok(a, 'all-both');
  assert('word' in none && none.word === null, `in a graph with no concept word, word is null; got ${show(none.word)}`);
});

test('LO11: concept joins the cursor\'s scope: the full list\'s cursor is refused with concept; a concept\'s answer has a null cursor', () => {
  const { a, k, seed } = page();
  const first = ok(a, 'all-1');
  assert(typeof first.cursor === 'string', `the full list at limit 1 gives a cursor; got ${show(first.cursor)}`);
  const file = seed.file(tmp('list-concepts-one-cursor-'));
  const b = runOver(file, [
    get('with-concept', { pov: 'everyone', limit: 1, concept: k.dog, cursor: first.cursor }),
    get('without', { pov: 'everyone', limit: 1, cursor: first.cursor }),
  ]);
  refused(b, 'with-concept', 400, 'invalid-cursor');
  ok(b, 'without');
  for (const id of ONE_IDS) {
    const d = ok(a, `one-${id}`);
    assert(d.cursor === null, `one-${id}: a concept's answer has a null cursor; got ${show(d.cursor)}`);
  }
});

test('LO12: the command graph list-concepts --concept <key> --pov everyone --counts --placement prints the route\'s body; its refusal exits 1 and prints the route\'s', () => {
  const { a } = page();
  for (const [c, r, code] of [['cli', 'route-cli', 0], ['cli-refusal', 'route-cli-refusal', 1]]) {
    const cmd = a.cmd(c);
    assert(cmd.code === code, `${c} exits ${code}; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
    let body = null;
    try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
    assert(body && show(body) === show(a.req(r).body), `${c} prints what ${r} answers; command ${show(body).slice(0, 300)}, route ${show(a.req(r).body).slice(0, 300)}`);
  }
  ok(a, 'route-cli');
});

test('LO13: every answer validates against the declared result: one concept, names, hasSuperset, steps and word', () => {
  const x = declared();
  const schema = x.result && x.result.schema;
  assert(schema && schema.properties && schema.properties.word, `the declared result describes word (${ADR} Decision 1); got ${show(schema && Object.keys(schema.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const { a } = page();
  for (const id of ['all', 'all-both', 'all-both-owner', 'one-custom-nip', 'one-both-custom-nip', 'one-both-bare', 'one-owner-lo-concept', 'one-both-tie-brace']) {
    const d = ok(a, id);
    assert(valid(d), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
  const p = place();
  for (const id of ['place', 'one-verb']) {
    const d = ok(p.a, id);
    assert(valid(d), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
  const rowSchema = schema.properties.concepts && schema.properties.concepts.items;
  const props = (rowSchema && rowSchema.properties) || {};
  assert(props.names && props.hasSuperset, `the row schema describes names and hasSuperset; got ${show(Object.keys(props))}`);
});

test('LO14: it only reads: one concept with counts and placement opens no write, and the graph is as it was', () => {
  const { a, before, after } = page();
  ok(a, 'one-both-custom-nip');
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `list-concepts opens no write transaction (D3); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  const graphOf = (g) => show({ nodes: g.nodes, rels: g.rels });
  assert(graphOf(after) === graphOf(before), 'the graph has the same nodes, properties and relationships');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
});

test('LO15: the catalog\'s list-concepts row names the concept input, names, hasSuperset, steps and word, and cites ADR tapestry-explorer-read/0003', () => {
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith('| `list-concepts` |')) || '';
  for (const w of ['`concept?`', '`names`', '`hasSuperset`', '`steps`', '`word`', 'tapestry-explorer-read/0003']) {
    assert(row.includes(w), `the catalog's §1 list-concepts row names ${w} (${ADR} Implementation notes); got ${show(row.slice(0, 400))}`);
  }
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
