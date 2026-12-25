'use strict';
/**
 * A concept's superset goes under word's (R10): graph create-concept writes the link, delete-concept takes it away,
 * link-set leaves it in place, unlink-set refuses it and gives it back — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/104-a-concepts-superset-goes-under-words.md (AC1 to AC9,
 *          AC16 to AC20)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0104-a-concepts-superset-goes-under-words.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/104-a-concepts-superset-goes-under-words.test-plan.md
 *          (WL0 to WL32)
 *
 * Stack-free: the real catalog through test/helpers/operationsHarness.js over test/helpers/graphFake.js, every
 * statement run by test/helpers/cypherEngine.js (engine 'cypher'). SEED is test/helpers/conceptGraph.js's
 * seedConcepts(); WORDS is the same with { wordLinks: true } (its header draws it). R10 is judged by
 * test/helpers/r10.js, which WL0 holds to the firmware specification engine's own answers (ADR 0104 Context 3); each
 * case a test rests on is named beside it. The reach (WL27) and the rules (WL31) run in child processes over the engine.
 *
 *   WL0  the helper gives the engine's answer for W1 to W14 and W18
 *   WL1  create-concept writes one link from word's superset; the answer and the entry keep their shape
 *   WL2  a repeat writes nothing [guard]            WL3  an older concept's repeat writes no link [guard]
 *   WL4  no word: not-installed [guard]             WL5, WL6  the new concept's elements keep R10; without the link
 *                                                             they break it
 *   WL7  the concept lock first, no lock on word's  WL8  two create-concepts at once: each has its link
 *   WL9  delete-concept takes the link with the concept; a dry run lists it; never a reason
 *   WL11, WL12  link-set puts one owed concept under another, one or two levels; word's links stay
 *   WL13 link-set's reads don't grow with the concepts under word's superset
 *   WL14 a plain set under word's superset made redundant is still refused [guard]
 *   WL15 word's superset under a person's superset, or a set below one: firmware-prunes
 *   WL16 to WL20 unlink-set: word-link; under another concept too; firmware-link [guard]; a superset not owed one; the
 *        order of the other answers
 *   WL21 to WL26 unlink-set gives the link back (wordLink), and only where it is owed
 *   WL27 the reach is unchanged, read for read     WL28 unlink-set's reads and locks below a concept under word's
 *   WL29 what the readers answer                    WL30 export's scope [guard]
 *   WL31 rules check-brain and rules check answer the same with the links and without [guard]
 *   WL32 the words
 *   The review's findings (engineering-team/reviews/graph-operations-first-slice/104-…md):
 *   WL33 unlink-set's restore leaves out a superset above word's superset: wordLink null, a note (finding 4)
 *   WL34 link-set of firmware set's superset under pet's: firmware-prunes, word's own link to it kept (finding 3)
 *   WL35 link-set that leaves firmware set's link to superset's redundant: firmware-prunes (finding 6)
 *   WL36 who is owed the link: another author's, a firmware concept, a JSON schema node in a set below the JSON schema
 *        concept's superset, a header that isn't one (finding 5)
 *   WL37 word with two supersets: create-concept and unlink-set take the first by key (finding 8)
 *   WL38 no assistant key: unlink-set reads nothing of word (finding 8)
 *   WL39 a plain set under pet's superset and a concept's outside word: unlink-set from pet leaves nested outside
 *        word's superset, wordLink null (Decision 11; finding 9)
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const G = require('../../helpers/graphFake');
const C = require('../../helpers/conceptGraph');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite("operations: a concept's superset goes under word's (R10)");

const GRAPH = '/api/tapestry/graph';
const PROP = 'IS_A_SUPERSET_OF';
const TASK_ID = /\b[A-Z]\d+\.\d+/;
const at = (d) => `39998:${TA}:${d}`;
const copy = (x) => JSON.parse(JSON.stringify(x));

/** test/helpers/r10.js, which the build adds (ADR 0104 Decision 17). */
function R10() {
  const file = path.join(ROOT, 'test/helpers/r10.js');
  assert(fs.existsSync(file), 'test/helpers/r10.js does not exist yet (ADR graph-operations-first-slice/0104 Decision 17)');
  return require(file);
}

// ── reading a state ──
const nodeOf = (s, key) => s.nodes.find((n) => n.props.tapestryKey === key) || null;
const eidOf = (s, key) => (nodeOf(s, key) || {}).eid;
const keyOfEid = (s, eid) => (s.nodes.find((n) => n.eid === eid) || { props: {} }).props.tapestryKey;
const linksInto = (s, key, type = PROP) => s.rels.filter((r) => r.type === type && r.to === eidOf(s, key)).map((r) => keyOfEid(s, r.from));
const linksFrom = (s, key, type = PROP) => s.rels.filter((r) => r.type === type && r.from === eidOf(s, key)).map((r) => keyOfEid(s, r.to));
const linkCount = (s, from, to, type = PROP) => s.rels.filter((r) => r.type === type && r.from === eidOf(s, from) && r.to === eidOf(s, to)).length;
const addLink = (s, from, to, type = PROP) => { s.rels.push({ eid: s.nextEid++, type, from: eidOf(s, from), to: eidOf(s, to), props: {} }); return s; };
const cutLinks = (s, from, to, type = PROP) => { s.rels = s.rels.filter((r) => !(r.type === type && r.from === eidOf(s, from) && r.to === eidOf(s, to))); return s; };
/** Each transaction of a log, its steps and how it ended. */
function transactions(log) {
  const out = [];
  let cur = null;
  for (const l of log || []) {
    if (l.call === 'begin') cur = [];
    else if ((l.call === 'commit' || l.call === 'rollback') && cur) { out.push({ steps: cur, end: l.call }); cur = null; } else if (cur) cur.push(l);
  }
  return out;
}
const isMerge = (st) => st.call === 'tx.run' && /\bMERGE\b/.test(String(st.query));
// test/helpers/cypherGraphFake.js logs kind 'read' or 'write'; a lock statement of _sets.js's lockNode carries `keys`.
const isLockNode = (st) => st.call === 'tx.run' && Array.isArray(st.keys);
const isConceptLock = (st) => st.call === 'tx.run' && /SET n\.tapestryLock = true REMOVE n\.tapestryLock/.test(String(st.query));
const isRelDelete = (st) => st.call === 'tx.run' && /\bDELETE r\b/.test(String(st.query)) && !/DETACH/.test(String(st.query));

function okOf(a, id) {
  const x = a.req(id);
  assert(x.status === 200 && x.body && x.body.data, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 700)}`);
  return x.body.data;
}
function refusedOf(a, id, status, code) {
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 700)}`);
  return x.body;
}
const post = (id, op, body, caller = 'owner') => ({ id, method: 'POST', url: `${GRAPH}/${op}`, caller, body });
const get = (id, op, query) => ({ id, method: 'GET', url: `${GRAPH}/${op}?${new URLSearchParams(query).toString()}`, caller: 'owner' });
const LIST = { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' };

/**
 * One harness run over the state file, every statement on the Cypher engine. The installed-firmware list the harness
 * adds (story graph-operations-first-slice #110, ADR 0110 Decision 11) also names what WORDS' firmware made: dog and
 * firmware's links among the twelve (conceptGraph.js's wordsFirmware), as the firmware folder's files did before it.
 */
function runOn(file, requests, { spy = false, engine = 'cypher' } = {}) {
  const graphFake = engine ? { stateFile: file, engine } : { stateFile: file };
  return S.answered(S.runHarness({ spy, firmwareList: C.wordsFirmware(), scenarios: [{ graphFake, requests }] }, { dir: path.dirname(file) }));
}
function fileOf(prefix, state) {
  const dir = tmp(`word-link-${prefix}-`);
  const file = path.join(dir, 'graph.json');
  G.writeState(file, { ...copy(state), failures: {}, log: [] });
  return file;
}
const firmwareKeys = (k) => ({ word: k.word, jsonSchema: nodeKeyAt(k, 'json-schema') });
let SEED_KEYS = null;
function nodeKeyAt(k, slug) { return (SEED_KEYS || k).headers[slug]; }

// ── SEED and MAIN ──
let SEED = null;
function seed() {
  if (SEED) return SEED;
  SEED = (async () => {
    const g = await C.seedConcepts();
    const s = g.state;
    const headers = {};
    for (const [slug] of C.FIRMWARE) { const n = s.nodes.find((x) => x.props.uuid === at(slug)); if (n) headers[slug] = n.props.tapestryKey; }
    return { state: copy(s), k: { ...g.keys, headers } };
  })();
  return SEED;
}
/**
 * MAIN, over SEED, in four runs: (A) lamp, its repeat, cat, lantern and shade; (B) Anglepoise in lamp, Desk lamps under
 * lamp's superset, Anglepoise into shade; (C) Banker in Desk lamps, then the readers; (D) remove-from-concept of
 * Anglepoise from lamp, then delete-concept of lantern, dry and wet.
 */
let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const { state, k } = await seed();
    const file = fileOf('main', state);
    const A = runOn(file, [
      post('wl1', 'create-concept', { name: 'lamp' }),
      post('wl2', 'create-concept', { name: 'lamp' }),
      post('wl3', 'create-concept', { name: 'cat', plural: 'cats' }),
      post('lantern', 'create-concept', { name: 'lantern' }),
      post('shade', 'create-concept', { name: 'shade' }),
    ]);
    const afterA = S.readState(file);
    const lamp = okOf(A, 'wl1').concept;
    const lantern = okOf(A, 'lantern').concept;
    const shade = okOf(A, 'shade').concept;
    // Desk lamps is made by hand: create-set refuses no-schema on this seed, whose firmware set has no JSON schema node.
    const desk = crypto.randomUUID();
    const s1 = S.readState(file);
    s1.nodes.push({ eid: s1.nextEid++, labels: ['ListItem', 'Set', 'TapestryNode'], props: { uuid: `39999:${TA}:set-desk-lamps`, name: 'Desk lamps', pubkey: TA, tapestryKey: desk } });
    addLink(s1, lamp.nodes.superset, desk);
    G.writeState(file, s1);
    const B = runOn(file, [
      post('anglepoise', 'create-element', { concept: lamp.conceptHeader, name: 'Anglepoise', fields: { description: 'a desk lamp' } }),
    ]);
    const anglepoise = okOf(B, 'anglepoise').element.tapestryKey;
    const B2 = runOn(file, [
      post('anglepoise-shade', 'add-to-concept', { node: anglepoise, concept: shade.conceptHeader, fields: { description: 'a desk lamp shade' } }),
      post('banker', 'create-element', { concept: lamp.conceptHeader, set: desk, name: 'Banker', fields: { description: 'a banker lamp' } }),
    ]);
    const banker = okOf(B2, 'banker').element.tapestryKey;
    const afterB = S.readState(file);
    const Cr = runOn(file, [
      get('wl29-placement', 'list-concepts', { concept: lamp.conceptHeader, placement: 'true' }),
      get('wl29-describe-lamp', 'describe-concept', { concept: lamp.conceptHeader }),
      get('wl29-describe-word', 'describe-concept', { concept: k.word }),
      get('wl29-sets', 'list-sets', { concept: lamp.conceptHeader }),
      get('wl29-elements-word', 'list-elements', { concept: k.word, limit: '200' }),
      get('wl29-node', 'describe-node', { node: anglepoise }),
    ]);
    const D = runOn(file, [
      post('wl29-remove', 'remove-from-concept', { node: anglepoise, concept: lamp.conceptHeader }),
      post('wl9-dry', 'delete-concept', { concept: lantern.conceptHeader, dryRun: true }),
      post('wl9', 'delete-concept', { concept: lantern.conceptHeader }),
    ]);
    return { file, k, A, B, B2, Cr, D, lamp, lantern, shade, anglepoise, desk, banker, afterA, afterB, end: S.readState(file) };
  })();
  return MAIN;
}

// ── WORDS ──
let WORDS = null;
function words() {
  if (WORDS) return WORDS;
  WORDS = (async () => {
    const g = await C.seedConcepts({ wordLinks: true });
    const s = copy(g.state);
    const k = g.keys;
    const ws = k.wordSupersets;
    const word = k.supersets.word;
    // WL19: word's superset over odd's, linked by the test.
    addLink(s, word, ws.odd);
    const file = fileOf('words', s);
    const before = S.readState(file);
    const unlink = (id, set, parent) => post(id, 'unlink-set', { set, parent });
    const link = (id, set, parent) => post(id, 'link-set', { set, parent });
    const a = runOn(file, [
      link('wl11', ws.mug, ws.pet),
      link('wl12', ws.cup, ws.kitten),
      link('wl14', k.loose, ws.pet),
      link('wl15-pet', word, ws.pet),
      link('wl15-shelf', word, k.shelf),
      unlink('wl16', ws.pet, word),
      unlink('wl17', ws.kitten, word),
      unlink('wl18', k.supersets.set, word),
      unlink('wl19', ws.odd, word),
      unlink('wl20-unknown', crypto.randomUUID(), word),
      unlink('wl20-element', k.wordElements.stray, word),
      unlink('wl20-none', ws.stray, word),
      unlink('wl21', ws.stray, ws.pet),
      unlink('wl22', ws.kitten, ws.pet),
      unlink('wl23', ws.stray, ws.pet),
      unlink('wl24', k.shelf, ws.pet),
      get('wl29-cup', 'list-concepts', { concept: k.words.cup, placement: 'true' }),
      LIST,
    ]);
    return { file, k, a, before, end: S.readState(file) };
  })();
  return WORDS;
}
/** The transaction of the n-th write of a run whose log starts at `from`, counting writes that began one. */
function txOf(log, n) { return transactions(log)[n]; }

// ── WL0: the helper ──
/** A tiny graph: concepts by name, each a header, a superset and an optional JSON schema node under the JSON schema concept. */
function tiny() {
  const s = { nodes: [], rels: [], nextEid: 1 };
  const node = (name, labels = []) => { const n = { eid: s.nextEid++, labels: ['TapestryNode', ...labels], props: { tapestryKey: `k-${name}`, name } }; s.nodes.push(n); return n; };
  const rel = (a, type, b) => s.rels.push({ eid: s.nextEid++, type, from: a.eid, to: b.eid, props: {} });
  const concepts = {};
  const concept = (name, { schema = true } = {}) => {
    const h = node(`${name}-header`, ['ConceptHeader']);
    const sup = node(`${name}-superset`, ['Superset']);
    rel(h, 'IS_THE_CONCEPT_FOR', sup);
    concepts[name] = { h, sup };
    if (schema) {
      const j = node(`${name}-schema`, ['JSONSchema']);
      rel(j, 'IS_THE_JSON_SCHEMA_FOR', h);
      concepts[name].j = j;
    }
    return concepts[name];
  };
  concept('word', { schema: false });
  concept('json-schema', { schema: false });
  const finish = () => { for (const c of Object.values(concepts)) if (c.j && c.j.props.name !== 'nojs-schema') rel(concepts['json-schema'].sup, 'HAS_ELEMENT', c.j); };
  return { s, node, rel, concept, concepts, finish, word: 'k-word-header', jsonSchema: 'k-json-schema-header' };
}
/**
 * The engine's answers, as ADR 0104 Context 3 records them, word for word:
 *   W1  a new concept `cat` with a JSON schema, its superset under word's, no element   no rule broken
 *   W2  the same without the link, no element                                         no rule broken
 *   W3  W1 with one element                                                           no rule broken
 *   W4  W2 with one element                                                           R10 on the element
 *   W5  W2 with a set under cat's superset and an element in the set                  R10 on the element
 *   W6  cat's superset under pet's only, pet's under word's, an element of cat         no rule broken
 *   W7  cat's superset under word's and under pet's, an element of cat                 no rule broken
 *   W8  W6 with pet's link to cat's superset taken out                                 R10 on the element
 *   W9  a concept deleted whole, with its link from word's superset                    no rule broken
 *   W10 a superset node left behind with the link and no concept                       R1, R9 and R10 on that node
 *   W11 a concept whose intension is no JSON schema, its superset under word's, one element   R10 on the element
 *   W12 the same concept without the link                                             no rule broken
 *   W13 a concept with no intension, no link, one element                              R7 on the concept, nothing from R10
 *   W14 word's superset under cat's, cat's under word's                                no rule broken
 *   W18 cat's and pet's supersets under each other, only pet's under word's, an element of cat   no rule broken
 */
const CASES = {
  W1: (t) => { const c = t.concept('cat'); t.rel(t.concepts.word.sup, PROP, c.sup); return []; },
  W2: (t) => { t.concept('cat'); return []; },
  W3: (t) => { const c = t.concept('cat'); t.rel(t.concepts.word.sup, PROP, c.sup); const e = t.node('e'); t.rel(c.sup, 'HAS_ELEMENT', e); return [e]; },
  W4: (t) => { const c = t.concept('cat'); const e = t.node('e'); t.rel(c.sup, 'HAS_ELEMENT', e); return [e]; },
  W5: (t) => { const c = t.concept('cat'); const set = t.node('set', ['Set']); t.rel(c.sup, PROP, set); const e = t.node('e'); t.rel(set, 'HAS_ELEMENT', e); return [e]; },
  W6: (t) => { const c = t.concept('cat'); const p = t.concept('pet'); t.rel(t.concepts.word.sup, PROP, p.sup); t.rel(p.sup, PROP, c.sup); const e = t.node('e'); t.rel(c.sup, 'HAS_ELEMENT', e); return [e]; },
  W7: (t) => { const c = t.concept('cat'); const p = t.concept('pet'); t.rel(t.concepts.word.sup, PROP, p.sup); t.rel(p.sup, PROP, c.sup); t.rel(t.concepts.word.sup, PROP, c.sup); const e = t.node('e'); t.rel(c.sup, 'HAS_ELEMENT', e); return [e]; },
  W8: (t) => { const c = t.concept('cat'); const p = t.concept('pet'); t.rel(t.concepts.word.sup, PROP, p.sup); const e = t.node('e'); t.rel(c.sup, 'HAS_ELEMENT', e); return [e]; },
  W9: (t) => { const p = t.concept('pet'); t.rel(t.concepts.word.sup, PROP, p.sup); const e = t.node('e'); t.rel(p.sup, 'HAS_ELEMENT', e); return [e]; },
  W10: (t) => { const sup = t.node('left-superset', ['Superset']); t.rel(t.concepts.word.sup, PROP, sup); return [sup]; },
  W11: (t) => { const c = t.concept('nojs'); c.j.props.name = 'nojs-schema'; t.rel(t.concepts.word.sup, PROP, c.sup); const e = t.node('e'); t.rel(c.sup, 'HAS_ELEMENT', e); return [e]; },
  W12: (t) => { const c = t.concept('nojs'); c.j.props.name = 'nojs-schema'; const e = t.node('e'); t.rel(c.sup, 'HAS_ELEMENT', e); return [e]; },
  W13: (t) => { const c = t.concept('none', { schema: false }); const e = t.node('e'); t.rel(c.sup, 'HAS_ELEMENT', e); return [e]; },
  W14: (t) => { const c = t.concept('cat'); t.rel(t.concepts.word.sup, PROP, c.sup); t.rel(c.sup, PROP, t.concepts.word.sup); const e = t.node('e'); t.rel(c.sup, 'HAS_ELEMENT', e); return [e]; },
  W18: (t) => { const c = t.concept('cat'); const p = t.concept('pet'); t.rel(t.concepts.word.sup, PROP, p.sup); t.rel(p.sup, PROP, c.sup); t.rel(c.sup, PROP, p.sup); const e = t.node('e'); t.rel(c.sup, 'HAS_ELEMENT', e); return [e]; },
};
// What the engine names under R10, of the nodes each case judges: true when it names them.
const ENGINE = { W1: false, W2: false, W3: false, W4: true, W5: true, W6: false, W7: false, W8: true, W9: false, W10: true, W11: true, W12: false, W13: false, W14: false, W18: false };

test('WL0 [AC19]: r10Breaks gives the engine\'s answer for each of W1 to W14 and W18 (ADR 0104 Context 3)', () => {
  const { r10Breaks } = R10();
  for (const [name, build] of Object.entries(CASES)) {
    const t = tiny();
    const judged = build(t);
    t.finish();
    const keys = judged.map((n) => n.props.tapestryKey);
    const got = r10Breaks(t.s, { word: t.word, jsonSchema: t.jsonSchema, nodes: keys });
    const want = ENGINE[name] ? keys : [];
    assert(show(got) === show(want), `${name}: the engine ${ENGINE[name] ? 'names R10 on' : 'finds no rule broken for'} ${show(keys)}; the helper answered ${show(got)}`);
  }
  // With no word header the engine runs no R10.
  const t = tiny();
  const e = CASES.W4(t);
  t.finish();
  assert(show(r10Breaks(t.s, { word: 'no-such-header', jsonSchema: t.jsonSchema, nodes: [e[0].props.tapestryKey] })) === '[]', 'no word in the graph: nothing named');
});

// ── AC1 ──
test('WL1 [AC1; W1]: create-concept lamp answers created; one link from word\'s superset to lamp\'s, and no other class-thread link into it; the answer and the entry keep their shape', async () => {
  const m = await main();
  const d = okOf(m.A, 'wl1');
  assert(d.outcome === 'created', `created; got ${d.outcome}`);
  const s = m.afterA;
  const sup = d.concept.nodes.superset;
  const word = m.k.supersets.word;
  assert(linkCount(s, word, sup) === 1, `one ${PROP} from word's superset to lamp's superset; got ${linkCount(s, word, sup)}`);
  assert(show(linksInto(s, sup)) === show([word]), `no other class-thread link ends at lamp's superset; got ${show(linksInto(s, sup))}`);
  assert(linkCount(s, sup, word) === 0, 'not the other way round');
  assert(show(Object.keys(d).sort()) === show(['cacheNotRebuilt', 'cacheOutOfDate', 'change', 'concept', 'differs', 'moreSimilar', 'note', 'outcome', 'properties', 'similar']), `this link adds no key to the answer (properties, cacheOutOfDate and cacheNotRebuilt are story graph-operations-first-slice #132's); got ${show(Object.keys(d).sort())}`);
  const entry = d.change.changes;
  assert(show(entry.map((c) => c.change)) === show(['concept-created', 'property-added', 'property-added', 'property-added']) && entry[0].nodes.length === 8 && entry[0].count === 8, `one concept-created of eight nodes, then story #132's three property nodes; got ${show(entry)}`);
  assert(show(Object.keys(entry[0]).sort()) === show(['change', 'concept', 'count', 'name', 'nodes', 'slug']), `no ninth field in the entry; got ${show(Object.keys(entry[0]))}`);
});

test('WL2 [AC1, guard]: lamp again answers already-exists, and its transaction holds no MERGE', async () => {
  const m = await main();
  assert(okOf(m.A, 'wl2').outcome === 'already-exists', 'already-exists');
  const t = txOf(m.afterA.log, 1);
  assert(t && t.steps.length && !t.steps.some(isMerge), `the repeat's transaction holds no MERGE; got ${show((t || { steps: [] }).steps.filter(isMerge).map((x) => x.query))}`);
});

test('WL3 [AC1, guard]: cat, made by SEED without the link, answers already-exists, and no link runs to its superset', async () => {
  const m = await main();
  const d = okOf(m.A, 'wl3');
  assert(d.outcome === 'already-exists' && d.concept.conceptHeader === m.k.cat, `cat's own concept; got ${show(d.concept).slice(0, 300)}`);
  const sup = C.out(m.afterA, m.k.cat, 'IS_THE_CONCEPT_FOR')[0];
  assert(linksInto(m.afterA, sup).length === 0, `no link ends at cat's superset; got ${show(linksInto(m.afterA, sup))}`);
  const t = txOf(m.afterA.log, 2);
  assert(t && !t.steps.some(isMerge), 'its transaction holds no MERGE');
});

test('WL4 [AC1, guard]: over a seed without word, create-concept is refused not-installed, naming word', async () => {
  const g = await C.seedConcepts({ without: ['word'] });
  const file = fileOf('no-word', g.state);
  const a = runOn(file, [post('lamp', 'create-concept', { name: 'lamp' })]);
  const body = refusedOf(a, 'lamp', 409, 'not-installed');
  assert(/\bword\b/.test(body.error), `the refusal names word; got ${show(body.error)}`);
});

// ── AC2 ──
test('WL5 [AC2; W3, W5 with the link]: Anglepoise in lamp, Desk lamps under lamp\'s superset and Banker in it: r10Breaks names none of lamp\'s nodes, the set or the two elements', async () => {
  const { r10Breaks } = R10();
  const m = await main();
  const s = m.afterB;
  const nodes = [...Object.values(m.lamp.nodes), m.desk, m.anglepoise, m.banker];
  const elements = [m.anglepoise, m.banker];
  const got = r10Breaks(s, { word: m.k.word, jsonSchema: m.k.headers['json-schema'], nodes: elements });
  assert(got.length === 0, `neither element breaks R10; got ${show(got)}`);
  assert(nodes.every((n) => nodeOf(s, n)), 'every node the calls made is in the graph');
});

test('WL6 [AC2; W4, W5]: the same graph with word\'s link to lamp taken out by the test: both elements break R10, and nothing else of lamp\'s', async () => {
  const { r10Breaks } = R10();
  const m = await main();
  const s = cutLinks(copy(m.afterB), m.k.supersets.word, m.lamp.nodes.superset);
  const elements = [m.anglepoise, m.banker];
  // Anglepoise is also in shade by now (B2), so it is judged before that: lamp alone.
  const lampOnly = cutLinks(copy(s), m.shade.nodes.superset, m.anglepoise, 'HAS_ELEMENT');
  const got = r10Breaks(lampOnly, { word: m.k.word, jsonSchema: m.k.headers['json-schema'], nodes: elements });
  assert(show(got) === show(elements), `both elements break R10 without the link; got ${show(got)}`);
  const withLink = r10Breaks(m.afterB, { word: m.k.word, jsonSchema: m.k.headers['json-schema'], nodes: elements });
  assert(withLink.length === 0, `with the link, none (WL5); got ${show(withLink)}`);
});

// ── AC3 ──
test('WL7 [AC3]: in WL1\'s committed transaction the concept lock is the first statement, and no lock names word\'s superset or header', async () => {
  const m = await main();
  const t = txOf(m.afterA.log, 0);
  assert(t && t.end === 'commit', 'WL1 committed');
  const first = t.steps.find((st) => st.call === 'tx.run' || st.call === 'tx.read');
  assert(first && isConceptLock(first), `the first statement is the concept lock; got ${show(first)}`);
  const locks = t.steps.filter(isConceptLock);
  assert(locks.length === 1, `one lock statement of C1's shape, the concept lock; got ${locks.length}`);
  const word = [m.k.supersets.word, m.k.word];
  const copies = t.steps.filter((st) => isLockNode(st) && st.keys.some((x) => word.includes(x)));
  assert(copies.length === 0, `no lockNode statement names word's superset or header; got ${show(copies)}`);
  assert(t.steps.filter(isMerge).some((st) => st.query.includes(PROP)), 'the link is merged in the same transaction');
});

test('WL8 [AC3]: two create-concepts at once, on graphFake.js, whose failures.meanwhile stands for the wait: kettle commits while teapot waits at the concept lock; both concepts exist, each with its link', async () => {
  const { state, k } = await seed();
  const dir = tmp('word-link-race-');
  const file = path.join(dir, 'graph.json');
  const other = path.join(dir, 'other.json');
  G.writeState(file, { ...copy(state), failures: {}, log: [] });
  G.writeState(other, { ...copy(state), failures: {}, log: [] });
  const o = runOn(other, [post('kettle', 'create-concept', { name: 'kettle' })], { engine: null });
  const kettle = okOf(o, 'kettle').concept;
  const og = S.readState(other);
  const s = S.readState(file);
  s.failures = { meanwhile: { atLock: true, graph: { nodes: og.nodes, rels: og.rels, nextEid: og.nextEid } } };
  G.writeState(file, s);
  const a = runOn(file, [post('teapot', 'create-concept', { name: 'teapot' })], { engine: null });
  const teapot = okOf(a, 'teapot').concept;
  const g = S.readState(file);
  assert(g.log.some((l) => l.call === 'meanwhile' && l.at === 'lock'), 'the other write committed at the lock');
  for (const [name, c] of [['kettle', kettle], ['teapot', teapot]]) {
    assert(nodeOf(g, c.conceptHeader), `${name} exists`);
    assert(linkCount(g, k.supersets.word, c.nodes.superset) === 1, `${name}'s superset has its link from word's; got ${linkCount(g, k.supersets.word, c.nodes.superset)}`);
  }
});

// ── AC4 ──
test('WL9 [AC4; W9]: delete-concept of lantern: a dry run lists word\'s link and gives no reason; then deleted, the link gone with it, word\'s other links kept, nothing dangling', async () => {
  const { r10Breaks } = R10();
  const m = await main();
  const word = m.k.supersets.word;
  const sup = m.lantern.nodes.superset;
  const isWordLink = (r) => (r.type === PROP || r.relationshipType === PROP) && JSON.stringify(r).includes(word) && JSON.stringify(r).includes(sup);
  const dry = okOf(m.D, 'wl9-dry');
  assert(dry.outcome === 'would-delete', `would-delete; got ${dry.outcome}`);
  assert(Array.isArray(dry.relationships) && dry.relationships.some(isWordLink), `the link from word's superset is among relationships; got ${show(dry.relationships).slice(0, 800)}`);
  assert(Array.isArray(dry.reasons) && dry.reasons.length === 0, `no reason; got ${show(dry.reasons)}`);
  const d = okOf(m.D, 'wl9');
  assert(d.outcome === 'deleted' && d.relationships.some(isWordLink), `deleted, the link among relationships; got ${d.outcome} ${show(d.relationships).slice(0, 600)}`);
  const s = m.end;
  for (const n of Object.values(m.lantern.nodes)) assert(!nodeOf(s, n), `${n} of lantern is gone`);
  const eids = new Set(s.nodes.map((n) => n.eid));
  assert(s.rels.every((r) => eids.has(r.from) && eids.has(r.to)), 'no relationship ends at a node that is gone');
  assert(linkCount(s, word, m.lamp.nodes.superset) === 1 && linkCount(s, word, m.shade.nodes.superset) === 1, 'word\'s superset keeps its links to lamp and shade');
  const left = [m.anglepoise, m.banker, m.desk];
  assert(r10Breaks(s, { word: m.k.word, jsonSchema: m.k.headers['json-schema'], nodes: [m.anglepoise, m.banker] }).length === 0, `the nodes that stay keep R10; ${show(left)}`);
});

// ── AC5 ──
test('WL11 [AC5; W7]: link-set with pet\'s superset as parent and mug\'s as set, both under word\'s: linked; word\'s link to mug stays; concepts names pet', async () => {
  const w = await words();
  const d = okOf(w.a, 'wl11');
  assert(d.outcome === 'linked', `linked; got ${d.outcome}`);
  assert(linkCount(w.end, w.k.supersets.word, w.k.wordSupersets.mug) === 1, 'word\'s link to mug\'s superset stays');
  assert(d.concepts.some((c) => c.concept === w.k.words.pet), `concepts names pet; got ${show(d.concepts)}`);
});

test('WL12 [AC5; W7]: the same two levels down: cup under kitten, which is under pet: linked, and word\'s links to all three stay', async () => {
  const w = await words();
  assert(okOf(w.a, 'wl12').outcome === 'linked', 'linked');
  for (const name of ['pet', 'kitten', 'cup']) assert(linkCount(w.end, w.k.supersets.word, w.k.wordSupersets[name]) === 1, `word's link to ${name}'s superset stays`);
});

/** WORDS with a plain set Drawer under Shelf's sibling place: two plain sets inside pet, and `many` concepts more. */
async function readsOfInnerLink(many) {
  const g = await C.seedConcepts({ wordLinks: true, many });
  const s = copy(g.state);
  const k = g.keys;
  const drawer = { eid: s.nextEid++, labels: ['ListItem', 'Set', 'TapestryNode'], props: { uuid: `39999:${TA}:set-drawer`, name: 'Drawer', pubkey: TA, tapestryKey: crypto.randomUUID() } };
  s.nodes.push(drawer);
  addLink(s, k.wordSupersets.pet, drawer.props.tapestryKey);
  const file = fileOf(`inner-${many}`, s);
  const a = runOn(file, [post('inner', 'link-set', { set: drawer.props.tapestryKey, parent: k.shelf })]);
  const d = okOf(a, 'inner');
  assert(d.outcome === 'linked', `the inner link is made; got ${d.outcome}`);
  const t = transactions(S.readState(file).log).find((x) => x.end === 'commit');
  return t.steps.filter((st) => st.call === 'tx.read').length;
}
test('WL13 [AC6]: link-set of one plain set under another inside pet reads as often with 300 more concepts under word\'s superset as without', async () => {
  const few = await readsOfInnerLink(0);
  const lots = await readsOfInnerLink(300);
  assert(few === lots, `the same number of reads; got ${few} and ${lots}`);
});

test('WL14 [AC5, guard]: link-set with pet\'s superset as parent and Loose, a plain set directly under word\'s, as set: firmware-prunes, naming word\'s superset and Loose', async () => {
  const w = await words();
  const body = refusedOf(w.a, 'wl14', 409, 'firmware-prunes');
  assert(body.error.includes(w.k.supersets.word) && body.error.includes(w.k.loose), `it names word's superset and Loose; got ${show(body.error)}`);
  assert(linkCount(w.end, w.k.wordSupersets.pet, w.k.loose) === 0, 'no link written');
});

// ── AC7 ──
test('WL15 [AC7; ADR 0102 Decision 6]: word\'s superset under pet\'s superset, or under Shelf below it: firmware-prunes (409), and no link written', async () => {
  const w = await words();
  for (const [id, parent] of [['wl15-pet', w.k.wordSupersets.pet], ['wl15-shelf', w.k.shelf]]) {
    refusedOf(w.a, id, 409, 'firmware-prunes');
    assert(linkCount(w.end, parent, w.k.supersets.word) === 0, `${id}: no link from the parent to word's superset`);
  }
});

// ── AC8 ──
const changeOf = (a, id) => (okOf(a, id).change || { changes: [] }).changes;
test('WL16 [AC8]: unlink-set of pet\'s superset from word\'s: 409 word-link, naming both, R10 and graph delete-concept; the link stays; no change entry', async () => {
  const w = await words();
  const body = refusedOf(w.a, 'wl16', 409, 'word-link');
  for (const k of [w.k.supersets.word, w.k.wordSupersets.pet]) assert(body.error.includes(k), `it names ${k}; got ${show(body.error)}`);
  assert(/\bR10\b/.test(body.error) && /graph delete-concept/.test(body.error), `it names R10 and graph delete-concept; got ${show(body.error)}`);
  assert(linkCount(w.end, w.k.supersets.word, w.k.wordSupersets.pet) === 1, 'the link stays');
});
test('WL17 [AC8]: the same for kitten, which also sits under pet: word-link', async () => {
  const w = await words();
  refusedOf(w.a, 'wl17', 409, 'word-link');
  assert(linkCount(w.end, w.k.supersets.word, w.k.wordSupersets.kitten) === 1, 'the link stays');
});
test('WL18 [AC8, guard]: word\'s superset and firmware set\'s superset: firmware-link, as today', async () => {
  const w = await words();
  refusedOf(w.a, 'wl18', 409, 'firmware-link');
});
test('WL19 [AC8]: word\'s superset over odd\'s, linked by the test: unlinked, wordLink null', async () => {
  const w = await words();
  const d = okOf(w.a, 'wl19');
  assert(d.outcome === 'unlinked' && d.wordLink === null, `unlinked, wordLink null; got ${show(d).slice(0, 400)}`);
});
test('WL20 [AC8]: with word\'s superset as parent, an unknown set is unknown-node, an element is not-a-set, and a pair with no link already-unlinked with wordLink null', async () => {
  const w = await words();
  refusedOf(w.a, 'wl20-unknown', 404, 'unknown-node');
  refusedOf(w.a, 'wl20-element', 409, 'not-a-set');
  const d = okOf(w.a, 'wl20-none');
  assert(d.outcome === 'already-unlinked' && d.wordLink === null, `already-unlinked, wordLink null; got ${show(d)}`);
});

// ── AC9 ──
test('WL21 [AC9; W8 mended]: unlink-set of stray from pet: unlinked, reached, wordLink restored; a link from word\'s superset to stray\'s; set-unlinked and set-linked; Tabby keeps R10', async () => {
  const { r10Breaks } = R10();
  const w = await words();
  const d = okOf(w.a, 'wl21');
  assert(d.outcome === 'unlinked' && d.reached === true && d.wordLink === 'restored', `unlinked, reached, restored; got ${show(d).slice(0, 500)}`);
  const ws = w.k.wordSupersets;
  assert(linkCount(w.end, w.k.supersets.word, ws.stray) === 1, 'a link runs from word\'s superset to stray\'s');
  const ch = changeOf(w.a, 'wl21');
  assert(ch.some((c) => c.change === 'set-unlinked' && c.from === ws.pet && c.to === ws.stray), `a set-unlinked from pet's superset; got ${show(ch)}`);
  assert(ch.some((c) => c.change === 'set-linked' && c.from === w.k.supersets.word && c.to === ws.stray), `a set-linked from word's superset; got ${show(ch)}`);
  // Review finding 7: the removal is recorded first, and the restore takes no lock beyond the set's (Decision 10).
  const order = ch.map((c) => c.change);
  assert(order.indexOf('set-unlinked') >= 0 && order.indexOf('set-unlinked') < order.indexOf('set-linked'), `set-unlinked, then set-linked; got ${show(order)}`);
  const file = fileOf('wl21-locks', w.before);
  okOf(runOn(file, [post('wl21-again', 'unlink-set', { set: ws.stray, parent: ws.pet })]), 'wl21-again');
  const t = transactions(S.readState(file).log).find((x) => x.end === 'commit' && x.steps.some(isMerge));
  assert(t, 'the restore committed in one transaction with its merge');
  const del = t.steps.findIndex(isRelDelete);
  const locksAfter = t.steps.slice(del + 1).filter((st) => isLockNode(st) || isConceptLock(st) || /tapestryLock/.test(String(st.query)));
  assert(del >= 0 && !locksAfter.some((st) => JSON.stringify(st).includes(w.k.supersets.word)), `no lock on word's superset after the delete; got ${show(locksAfter.map((st) => st.keys || st.query))}`);
  const fw = { word: w.k.word, jsonSchema: w.k.supersets && nodeKeyOfHeader(w.end, 'json-schema') };
  assert(r10Breaks(w.end, { ...fw, nodes: [w.k.wordElements.stray] }).length === 0, 'Tabby keeps R10');
  const base = cutLinks(copy(w.before), ws.pet, ws.stray);
  assert(show(r10Breaks(base, { ...fw, nodes: [w.k.wordElements.stray] })) === show([w.k.wordElements.stray]), 'the same removal with no link given back leaves Tabby breaking R10 (W8)');
});
function nodeKeyOfHeader(s, slug) { return (s.nodes.find((n) => n.props.uuid === at(slug)) || { props: {} }).props.tapestryKey; }
test('WL22 [AC9]: unlink-set of kitten from pet: wordLink null, one set-unlinked, and no MERGE in its transaction', async () => {
  const w = await words();
  const d = okOf(w.a, 'wl22');
  assert(d.outcome === 'unlinked' && d.wordLink === null, `unlinked, wordLink null; got ${show(d).slice(0, 400)}`);
  const ch = changeOf(w.a, 'wl22');
  assert(ch.length === 1 && ch[0].change === 'set-unlinked', `one set-unlinked; got ${show(ch)}`);
  // The run's write transactions in order: wl11, wl12 and wl21 commit before it; wl22's is the one whose first lock is kitten's.
  const t = transactions(w.end.log).filter((x) => x.end === 'commit' && x.steps.some(isRelDelete)).find((x) => { const l = x.steps.find(isLockNode); return l && show(l.keys) === show([w.k.wordSupersets.kitten]); });
  assert(t && !t.steps.some(isMerge), `kitten's unlink holds no MERGE; got ${t ? show(t.steps.filter(isMerge).map((x) => x.query)) : 'no transaction'}`);
});
test('WL23 [AC9]: the call of WL21 again: already-unlinked, wordLink null, nothing written', async () => {
  const w = await words();
  const d = okOf(w.a, 'wl23');
  assert(d.outcome === 'already-unlinked' && d.wordLink === null && d.change === null, `already-unlinked, null, no change; got ${show(d)}`);
  assert(linkCount(w.end, w.k.supersets.word, w.k.wordSupersets.stray) === 1, 'one link from word\'s, no second');
});
test('WL24 [AC9; Decision 11]: unlink-set of Shelf, a plain set, from pet\'s superset: wordLink null; nested is then under Shelf alone', async () => {
  const w = await words();
  const d = okOf(w.a, 'wl24');
  assert(d.outcome === 'unlinked' && d.wordLink === null, `unlinked, null; got ${show(d).slice(0, 400)}`);
  assert(linksInto(w.end, w.k.wordSupersets.nested).every((p) => p === w.k.shelf), 'nested is under Shelf only');
});
test('WL25 [AC9]: over a seed without word, unlink-set of one own superset from another: unlinked, wordLink null, no link written', async () => {
  const g = await C.seedConcepts({ without: ['word'] });
  const s = copy(g.state);
  const beagleSup = C.out(s, g.keys.beagle, 'IS_THE_CONCEPT_FOR')[0];
  const catSup = C.out(s, g.keys.cat, 'IS_THE_CONCEPT_FOR')[0];
  addLink(s, beagleSup, catSup);
  const file = fileOf('no-word-unlink', s);
  const a = runOn(file, [post('un', 'unlink-set', { set: catSup, parent: beagleSup })]);
  const d = okOf(a, 'un');
  assert(d.outcome === 'unlinked' && d.wordLink === null, `unlinked, null; got ${show(d).slice(0, 400)}`);
  assert(linksInto(S.readState(file), catSup).length === 0, 'no link written to cat\'s superset');
});
test('WL26 [AC9]: GET /api/tapestry/operations: wordLink in unlink-set\'s result, required, nullable, the one value; word-link among its refusals at 409', async () => {
  const w = await words();
  const ops = (w.a.req('list').body.data || {}).operations || [];
  const op = ops.find((o) => o.group === 'graph' && o.name === 'unlink-set');
  assert(op, 'unlink-set is listed');
  const schema = op.result.schema;
  assert(schema.required.includes('wordLink'), `wordLink is required; got ${show(schema.required)}`);
  const wl = schema.properties.wordLink;
  assert(wl && wl.nullable === true && show(wl.enum) === show(['restored']), `nullable, the one value restored; got ${show(wl)}`);
  const r = (op.refusals || []).find((x) => x.code === 'word-link');
  assert(r && r.status === 409, `word-link at 409; got ${show(op.refusals)}`);
});

// ── AC16 ──
/** A child over the engine: run `body` with S (_sets.js) and a counting read over each named state file. */
function childOver(states, body) {
  const dir = tmp('word-link-child-');
  const files = {};
  for (const [name, st] of Object.entries(states)) { files[name] = path.join(dir, `${name}.json`); G.writeState(files[name], st); }
  const script = path.join(dir, 'child.js');
  fs.writeFileSync(script, `
'use strict';
const fs = require('fs');
const ROOT = ${JSON.stringify(ROOT)};
const E = require(ROOT + '/test/helpers/cypherEngine.js');
const S = require(ROOT + '/src/operations/catalog/graph/_sets.js');
const files = ${JSON.stringify(files)};
const counted = (name) => { const state = JSON.parse(fs.readFileSync(files[name], 'utf8')); const c = { reads: 0 }; c.read = async (q, p) => { c.reads++; return E.run(state, q, p || {}, { write: false }).rows; }; return c; };
(async () => { ${body} })().then((out) => process.stdout.write('RESULT:' + JSON.stringify(out))).catch((e) => process.stdout.write('RESULT:' + JSON.stringify({ crashed: String(e && e.stack) })));
`);
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), maxBuffer: 64 * 1024 * 1024, timeout: 300000 });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `the child answered; stderr ${(child.stderr || '').slice(-600)}`);
  const out = JSON.parse(line);
  assert(!out.crashed, `the child ran; got ${out.crashed}`);
  return out;
}
test('WL27 [AC16; Decision 15]: reachedBySuperset of lamp\'s superset, of Desk lamps and of a node under nothing: the same answers and reads with word\'s links and without', async () => {
  const m = await main();
  const withLinks = copy(m.afterB);
  if (!linkCount(withLinks, m.k.supersets.word, m.lamp.nodes.superset)) addLink(withLinks, m.k.supersets.word, m.lamp.nodes.superset);
  const without = cutLinks(copy(withLinks), m.k.supersets.word, m.lamp.nodes.superset);
  const keys = { superset: m.lamp.nodes.superset, set: m.desk, loose: m.anglepoise };
  const out = childOver({ withLinks, without }, `
    const keys = ${JSON.stringify(keys)};
    const out = {};
    for (const which of ['withLinks', 'without']) {
      out[which] = {};
      for (const [name, key] of Object.entries(keys)) { const c = counted(which); out[which][name] = { answer: await S.reachedBySuperset(c.read, key), reads: c.reads }; }
    }
    return out;`);
  assert(show(out.withLinks) === show(out.without), `the same answers and reads; with ${show(out.withLinks)}, without ${show(out.without)}`);
  assert(out.withLinks.superset.answer.reached === true && show(out.withLinks.superset.answer.path) === '[]', 'lamp\'s superset is reached at itself');
  assert(out.withLinks.set.answer.reached === true && show(out.withLinks.set.answer.path) === '[]', 'Desk lamps is reached through lamp\'s superset, directly');
});

/**
 * A chain below pet's superset (WORDS, pet under word's): x under pet's superset and under a chain `levels` deep (for one
 * level, under mug's superset). With `bare`, word's links to pet's and mug's supersets are taken out first.
 */
async function unlinkCounts(levels, bare) {
  const g = await C.seedConcepts({ wordLinks: true });
  const s = copy(g.state);
  const pet = g.keys.wordSupersets.pet;
  if (bare) for (const name of ['pet', 'mug']) cutLinks(s, g.keys.supersets.word, g.keys.wordSupersets[name]);
  const add = (name) => { const n = { eid: s.nextEid++, labels: ['ListItem', 'Set', 'TapestryNode'], props: { uuid: `39999:${TA}:set-${name}`, name, pubkey: TA, tapestryKey: crypto.randomUUID() } }; s.nodes.push(n); return n.props.tapestryKey; };
  const x = add('x');
  addLink(s, pet, x);
  let above = pet;
  for (let i = 1; i < levels; i++) { const c = add(`c${i}`); addLink(s, above, c); above = c; }
  if (levels === 1) addLink(s, g.keys.wordSupersets.mug, x); else addLink(s, above, x);
  const file = fileOf(`unlink-${levels}-${bare ? 'bare' : 'linked'}`, s);
  const a = runOn(file, [post('un', 'unlink-set', { set: x, parent: pet })]);
  const d = okOf(a, 'un');
  assert(d.outcome === 'unlinked' && d.reached === true, `unlinked, reached; got ${show(d).slice(0, 300)}`);
  const t = transactions(S.readState(file).log).find((y) => y.end === 'commit');
  const del = t.steps.findIndex(isRelDelete);
  assert(del >= 0, 'the unlink deletes the link');
  const after = t.steps.slice(del + 1);
  const locks = after.filter(isLockNode);
  return { reads: after.filter((st) => st.call === 'tx.read').length, lockStatements: locks.length, locked: new Set(locks.flatMap((st) => st.keys || [])).size, path: d.path === undefined ? null : d.path };
}
test('WL28 [AC16, guard]: unlink-set\'s reads and locks after its delete, for a set 1, 5 and 15 levels below a concept under word\'s superset, are those it has with word\'s links taken out', async () => {
  for (const levels of [1, 5, 15]) {
    const linked = await unlinkCounts(levels, false);
    const bare = await unlinkCounts(levels, true);
    assert(show(linked) === show(bare), `${levels} level(s): the same with word's links as without; with ${show(linked)}, without ${show(bare)}`);
  }
});

// ── AC17 ──
test('WL29 [AC17; Decision 16]: the readers: placement reaches-word, word in under, inside and concepts; word holds Anglepoise once; remove-from-concept leaves word alone', async () => {
  const m = await main();
  const w = await words();
  const word = m.k.supersets.word;
  const pl = okOf(m.Cr, 'wl29-placement').concepts.find((c) => c.tapestryKey === m.lamp.conceptHeader || c.concept === m.lamp.conceptHeader) || okOf(m.Cr, 'wl29-placement').concepts[0];
  assert(pl.placement && pl.placement.reading === 'reaches-word' && show(pl.placement.chain.map((c) => c.tapestryKey)) === show([m.k.word]), `lamp reaches word, chain [word]; got ${show(pl.placement)}`);
  const cup = okOf(w.a, 'wl29-cup').concepts[0];
  assert(cup.placement.reading === 'reaches-word' && show(cup.placement.chain.map((c) => c.tapestryKey)) === show([w.k.word]), `cup, under kitten under pet and under word, reads the shortest chain, [word]; got ${show(cup.placement)}`);
  const lampD = okOf(m.Cr, 'wl29-describe-lamp');
  assert(lampD.under.listed.some((x) => x.tapestryKey === word), `describe-concept of lamp lists word's superset in under; got ${show(lampD.under)}`);
  const wordD = okOf(m.Cr, 'wl29-describe-word');
  assert(wordD.sets.listed.some((x) => x.tapestryKey === m.lamp.nodes.superset), `describe-concept of word lists lamp's superset in sets; got ${show(wordD.sets).slice(0, 600)}`);
  const sets = okOf(m.Cr, 'wl29-sets').sets;
  const row = sets.find((x) => x.tapestryKey === m.lamp.nodes.superset);
  assert(row && JSON.stringify(row.inside || row).includes(word), `list-sets names word's superset in the superset row's inside; got ${show(row)}`);
  const els = okOf(m.Cr, 'wl29-elements-word').elements.filter((e) => e.tapestryKey === m.anglepoise);
  assert(els.length === 1, `list-elements of word holds Anglepoise once; got ${els.length}`);
  const node = okOf(m.Cr, 'wl29-node');
  const names = node.concepts.map((c) => c.tapestryKey);
  assert(names.includes(m.lamp.conceptHeader) && names.includes(m.k.word), `describe-node of Anglepoise lists lamp and word; got ${show(node.concepts)}`);
  const made = okOf(m.B, 'anglepoise');
  assert(made.outcome === 'created', 'create-element in lamp is created');
  const wordEntry = made.concepts.find((c) => c.concept === m.k.word);
  // SEED's word has no JSON schema node, so its verdict is null; ADR 0104's Measured gives it on each install route.
  assert(wordEntry && wordEntry.fits !== false, `create-element lists word in concepts, and not as a misfit; got ${show(made.concepts)}`);
  const rm = okOf(m.D, 'wl29-remove');
  const left = (rm.left || []).map((c) => c.concept);
  assert(left.includes(m.lamp.conceptHeader) && !left.includes(m.k.word), `remove-from-concept names lamp in left and not word; got ${show(rm.left)}`);
});

test('WL30 [AC17, guard]: export nostr of lamp\'s concept graph, dry: its scope holds nothing of word\'s', async () => {
  const m = await main();
  const file = fileOf('export', m.afterB);
  const a = S.answered(S.runHarness({ assistantKeys: { privkey: '11'.repeat(32) }, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: [{ id: 'ex', method: 'POST', url: '/api/tapestry/export/nostr', caller: 'owner', body: { graph: m.lamp.nodes.conceptGraph, dryRun: true } }] }] }, { dir: path.dirname(file) }));
  const x = a.req('ex');
  assert(x.status === 200 && x.body && x.body.data, `the dry run answers; got ${x.status} ${show(x.body).slice(0, 500)}`);
  const text = JSON.stringify(x.body.data);
  const s = m.afterB;
  const wordUuid = (nodeOf(s, m.k.supersets.word) || { props: {} }).props.uuid;
  assert(!text.includes(m.k.supersets.word) && !(wordUuid && text.includes(wordUuid)) && !text.includes(at('word')), 'nothing of word\'s is in its scope');
  assert(text.includes(m.lamp.nodes.superset) || text.includes((nodeOf(s, m.lamp.nodes.superset) || { props: {} }).props.uuid), 'lamp\'s superset is in it');
});

// ── AC18 ──
test('WL31 [AC18, guard]: rules check-brain and rules check over WORDS, and over it with every link from word\'s superset to an own concept taken out: the same findings; R10 not-built in notRun', async () => {
  const w = await words();
  const st = copy(w.before);
  const wordEid = eidOf(st, w.k.supersets.word);
  const own = new Set(Object.entries(w.k.wordSupersets).filter(([n]) => n !== 'many' && n !== 'dog').map(([, v]) => eidOf(st, v)));
  const without = copy(st);
  without.rels = without.rels.filter((r) => !(r.type === PROP && r.from === wordEid && own.has(r.to)));
  const dir = tmp('word-link-rules-');
  const files = { links: path.join(dir, 'links.json'), without: path.join(dir, 'without.json') };
  G.writeState(files.links, st);
  G.writeState(files.without, without);
  const script = path.join(dir, 'rules.js');
  fs.writeFileSync(script, `
'use strict';
const fs = require('fs');
const ROOT = ${JSON.stringify(ROOT)};
const E = require(ROOT + '/test/helpers/cypherEngine.js');
const store = require(ROOT + '/src/lib/tapestry-store');
store.get = () => { throw new Error('the LMDB store was read'); };
const OPS = require(ROOT + '/src/operations');
const graph = require(ROOT + '/src/operations/graph.js');
const KEY_RULE = { name: 'tapestry_key', type: 'UNIQUENESS', entityType: 'NODE', labelsOrTypes: ['TapestryNode'], properties: ['tapestryKey'] };
async function all(state, name) {
  graph.read = async (q, p) => (/^\\s*SHOW\\s+CONSTRAINTS\\b/i.test(q) ? [{ ...KEY_RULE }] : E.run(state, q, p || {}, { write: false }).rows);
  const o = OPS.findOperation('rules', name);
  const pages = [];
  let cursor = null;
  for (let n = 0; n < 50; n++) {
    const query = { scope: 'graph', limit: '200', ...(cursor ? { cursor } : {}) };
    const out = await OPS.callOperation(o, query, { via: 'http', caller: { role: 'admin', pubkey: null } }, { source: 'query' });
    if (out.status !== 200) return { status: out.status, body: out.body };
    const d = out.body.data;
    pages.push(d);
    cursor = d.cursor;
    if (!cursor) break;
  }
  const last = pages[pages.length - 1];
  const found = pages.flatMap((d) => d.violations).map((v) => [v.rule, v.code, v.subject && v.subject.key, v.node && v.node.tapestryKey].join('|')).sort();
  return { status: 200, found, rules: last.rules, notRun: last.notRun || null };
}
(async () => {
  const out = {};
  for (const which of ['links', 'without']) {
    const state = JSON.parse(fs.readFileSync(${JSON.stringify(dir)} + '/' + which + '.json', 'utf8'));
    out[which] = { brain: await all(state, 'check-brain'), check: await all(state, 'check') };
  }
  process.stdout.write('RESULT:' + JSON.stringify(out));
})().catch((e) => process.stdout.write('RESULT:' + JSON.stringify({ crashed: String(e && e.stack) })));
`);
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), maxBuffer: 64 * 1024 * 1024, timeout: 300000 });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `the child answered; stderr ${(child.stderr || '').slice(-600)}`);
  const out = JSON.parse(line);
  assert(!out.crashed, `the child ran; got ${out.crashed}`);
  for (const op of ['brain', 'check']) {
    assert(out.links[op].status === 200 && out.without[op].status === 200, `${op} answers 200 over both; got ${show([out.links[op].status, out.without[op].status, out.links[op].body])}`);
    assert(show(out.links[op].found) === show(out.without[op].found), `${op}: the same findings with the links and without; with ${show(out.links[op].found).slice(0, 600)}, without ${show(out.without[op].found).slice(0, 600)}`);
  }
  const r10 = (n) => (n || []).find((x) => x.id === 'graph-rule/R10');
  for (const which of ['links', 'without']) {
    const x = r10(out[which].brain.notRun);
    assert(x && /not-built/.test(JSON.stringify(x)), `${which}: R10 is not-built in notRun; got ${show(out[which].brain.notRun)}`);
  }
});

// ── AC20 ──
test('WL32 [AC20]: the words: create-concept, link-set, unlink-set, migrate, the catalog\'s rows and the skill; no task id', () => {
  const decl = (p) => require(path.join(ROOT, p));
  const words_ = (d) => [d.summary, ...(Array.isArray(d.description) ? d.description : [d.description])].join('\n');
  const cc = words_(decl('src/operations/catalog/graph/create-concept.js'));
  assert(/word's superset/.test(cc) && /instance of word/.test(cc), `create-concept says the superset goes under word's, so each element is an instance of word; got ${cc.slice(-600)}`);
  const ls = words_(decl('src/operations/catalog/graph/link-set.js'));
  assert(/word's (link|superset)/.test(ls) && /link from word's superset/.test(ls) && /word's superset under/.test(ls), `link-set says word's link stays and word's superset can't go below a concept; got ${ls.slice(-900)}`);
  const us = decl('src/operations/catalog/graph/unlink-set.js');
  const ust = words_(us);
  assert(/`word-link`/.test(ust) && /`wordLink`/.test(ust), 'unlink-set\'s description names word-link and wordLink');
  const mg = decl('src/operations/catalog/lifecycle/migrate.js');
  assert(/word-over-concepts/.test(mg.summary) && /word-over-concepts/.test(words_(mg)) && /word-over-concepts/.test(mg.inputs.migration.description), 'migrate\'s summary, description and migration input name word-over-concepts');
  const catalog = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8');
  const rowOf = (name) => catalog.split('\n').find((l) => l.startsWith('|') && l.includes(`\`${name}\``)) || '';
  assert(/word's superset/.test(rowOf('create-concept')), `the catalog's create-concept row names word's superset; got ${rowOf('create-concept').slice(0, 300)}`);
  assert(/word's/.test(rowOf('link-set')), 'the catalog\'s link-set row says word\'s link stays');
  assert(/word-link/.test(rowOf('unlink-set')) && /wordLink/.test(rowOf('unlink-set')), 'the catalog\'s unlink-set row names word-link and wordLink');
  assert(/word-over-concepts/.test(catalog), 'the catalog names word-over-concepts');
  const skill = fs.readFileSync(path.join(ROOT, 'clients/cli/skill/SKILL.md'), 'utf8');
  assert(/word's link/.test(skill) && /word-over-concepts/.test(skill), 'the skill says word\'s link stays and names the migration');
  // Review finding 12: the three sentences no test held.
  const prunes = decl('src/operations/catalog/graph/link-set.js').refusals.find((r) => r.code === 'firmware-prunes');
  assert(/link from word's superset/.test(prunes.when) && /R10/.test(prunes.when), `firmware-prunes' when says word's link for R10 never counts; got ${prunes.when}`);
  const first = (mg.refusals || []).find((r) => r.code === 'run-tapestry-keys-first');
  assert(first && /word-over-concepts/.test(first.when), `run-tapestry-keys-first's when names word-over-concepts; got ${show(first)}`);
  const dc = words_(decl('src/operations/catalog/graph/delete-concept.js'));
  assert(/the link from word's superset to its superset/.test(dc), 'delete-concept says the link from word\'s superset goes with the concept');
  assert(/above word's superset/.test(ust) && /`note`/.test(ust), 'unlink-set says it merges no link to a superset above word\'s, and its note says so');
  assert(!/the only parent that put it under word's, it links/.test(skill), 'the skill\'s unlink-set sentence follows the description');
  for (const [what, text] of [['create-concept', cc], ['link-set', ls], ['unlink-set', ust], ['migrate', words_(mg)]]) assert(!TASK_ID.test(text), `${what}'s words name no task id`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

// ── the review's findings ──
/** A node, lettered as the seed's are not: enough for the reads these tests make. */
function addNode(s, labels, props) {
  const n = { eid: s.nextEid++, labels: [...labels, 'TapestryNode'], props: { pubkey: TA, tapestryKey: crypto.randomUUID(), ...props } };
  s.nodes.push(n);
  return n.props.tapestryKey;
}
let REVIEW = null;
/**
 * REVIEW, over WORDS: Rack, a plain set under firmware set's superset alone; pet's superset over dog's and over theirs';
 * word's over theirs'; mug's JSON schema node moved into Schemas, a plain set under the JSON schema concept's superset;
 * fakehead, a node with an IS_THE_CONCEPT_FOR link and a JSON schema node but no header label, its superset under word's.
 */
function review() {
  if (REVIEW) return REVIEW;
  REVIEW = (async () => {
    const g = await C.seedConcepts({ wordLinks: true });
    const s = copy(g.state);
    const k = g.keys;
    const ws = k.wordSupersets;
    const word = k.supersets.word;
    const js = k.supersets['json-schema'];
    const rack = addNode(s, ['NostrEvent', 'ListItem', 'Set'], { uuid: `39999:${TA}:set-rack`, name: 'Rack' });
    addLink(s, k.supersets.set, rack);
    addLink(s, ws.pet, ws.dog);
    addLink(s, ws.pet, ws.theirs);
    addLink(s, word, ws.theirs);
    const schemas = addNode(s, ['NostrEvent', 'ListItem', 'Set'], { uuid: `39999:${TA}:set-schemas`, name: 'Schemas' });
    addLink(s, js, schemas);
    const mugSchema = C.into(s, k.words.mug, 'IS_THE_JSON_SCHEMA_FOR')[0];
    cutLinks(s, js, mugSchema, 'HAS_ELEMENT');
    addLink(s, schemas, mugSchema, 'HAS_ELEMENT');
    const fakehead = addNode(s, ['NostrEvent', 'ListItem'], { uuid: `39999:${TA}:fakehead`, name: 'fakehead' });
    const fakeSup = addNode(s, ['NostrEvent', 'ListItem', 'Superset'], { uuid: `39999:${TA}:fakehead-superset`, name: 'superset of fakehead' });
    const fakeSchema = addNode(s, ['NostrEvent', 'ListItem', 'JSONSchema'], { uuid: `39999:${TA}:fakehead-schema`, name: 'JSON schema for fakehead' });
    addLink(s, fakehead, fakeSup, 'IS_THE_CONCEPT_FOR');
    addLink(s, fakeSchema, fakehead, 'IS_THE_JSON_SCHEMA_FOR');
    addLink(s, js, fakeSchema, 'HAS_ELEMENT');
    addLink(s, word, fakeSup);
    const file = fileOf('review', s);
    const before = S.readState(file);
    const a = runOn(file, [
      post('wl34', 'link-set', { set: k.supersets.set, parent: ws.pet }),
      post('wl35', 'link-set', { set: k.supersets.superset, parent: rack }),
      post('wl36-theirs-word', 'unlink-set', { set: ws.theirs, parent: word }),
      post('wl36-theirs-pet', 'unlink-set', { set: ws.theirs, parent: ws.pet }),
      post('wl36-dog-pet', 'unlink-set', { set: ws.dog, parent: ws.pet }),
      post('wl36-mug', 'unlink-set', { set: ws.mug, parent: word }),
      post('wl36-fakehead', 'unlink-set', { set: fakeSup, parent: word }),
    ]);
    return { file, k, a, before, end: S.readState(file), rack, fakeSup };
  })();
  return REVIEW;
}

test('WL33 [AC9; review finding 4]: over SEED, word\'s superset under cat\'s and cat\'s under beagle\'s; unlink-set of cat from beagle: unlinked, wordLink null, a note naming the loop; no link from word\'s superset to cat\'s', async () => {
  const { state, k } = await seed();
  const word = C.out(state, k.word, 'IS_THE_CONCEPT_FOR')[0];
  const cat = C.out(state, k.cat, 'IS_THE_CONCEPT_FOR')[0];
  const beagle = C.out(state, k.beagle, 'IS_THE_CONCEPT_FOR')[0];
  const file = fileOf('restore-loop', state);
  const a = runOn(file, [
    post('word-under-cat', 'link-set', { set: word, parent: cat }),
    post('cat-under-beagle', 'link-set', { set: cat, parent: beagle }),
    post('wl33', 'unlink-set', { set: cat, parent: beagle }),
  ]);
  for (const id of ['word-under-cat', 'cat-under-beagle']) assert(okOf(a, id).outcome === 'linked', `${id}: linked`);
  const d = okOf(a, 'wl33');
  assert(d.outcome === 'unlinked' && d.wordLink === null, `unlinked, wordLink null; got ${show(d).slice(0, 500)}`);
  assert(typeof d.note === 'string' && /loop/.test(d.note) && d.note.includes(word) && d.note.includes(cat), `the note names word's superset, cat's and the loop; got ${show(d.note)}`);
  assert(linkCount(S.readState(file), word, cat) === 0, 'no link from word\'s superset to cat\'s');
  assert(!changeOf(a, 'wl33').some((c) => c.change === 'set-linked'), 'no set-linked change');
});

test('WL34 [AC5; review finding 3]: link-set of firmware set\'s superset under pet\'s superset: firmware-prunes, naming word\'s superset and set\'s; word\'s own link to it kept', async () => {
  const r = await review();
  const body = refusedOf(r.a, 'wl34', 409, 'firmware-prunes');
  assert(body.error.includes(r.k.supersets.word) && body.error.includes(r.k.supersets.set), `it names word's superset and set's; got ${show(body.error)}`);
  assert(linkCount(r.end, r.k.wordSupersets.pet, r.k.supersets.set) === 0 && linkCount(r.end, r.k.supersets.word, r.k.supersets.set) === 1, 'no link written, and word\'s link to set\'s superset stays');
});

test('WL35 [AC5, guard; review finding 6]: link-set of firmware superset\'s superset under Rack, a plain set under set\'s superset: firmware-prunes, naming set\'s superset and superset\'s', async () => {
  const r = await review();
  const body = refusedOf(r.a, 'wl35', 409, 'firmware-prunes');
  assert(body.error.includes(r.k.supersets.set) && body.error.includes(r.k.supersets.superset), `it names set's superset and superset's; got ${show(body.error)}`);
  assert(linkCount(r.end, r.rack, r.k.supersets.superset) === 0, 'no link written');
});

test('WL36 [AC8, AC9; review finding 5]: who is owed the link: another author\'s concept and a firmware concept aren\'t (unlinked, wordLink null, nothing given back); a JSON schema node in a set below the JSON schema concept\'s superset is (word-link); a node with no header label isn\'t', async () => {
  const r = await review();
  const ws = r.k.wordSupersets;
  const word = r.k.supersets.word;
  for (const id of ['wl36-theirs-word', 'wl36-theirs-pet', 'wl36-dog-pet', 'wl36-fakehead']) {
    const d = okOf(r.a, id);
    assert(d.outcome === 'unlinked' && d.wordLink === null, `${id}: unlinked, wordLink null; got ${show(d).slice(0, 400)}`);
  }
  assert(linkCount(r.end, word, ws.theirs) === 0 && linkCount(r.end, word, ws.dog) === 0 && linkCount(r.end, word, r.fakeSup) === 0, 'no link given back to theirs\', dog\'s or fakehead\'s superset');
  refusedOf(r.a, 'wl36-mug', 409, 'word-link');
  assert(linkCount(r.end, word, ws.mug) === 1, 'word\'s link to mug stays');
});

test('WL37 [AC1, AC8; review finding 8]: word with a second superset, keyed after its first: create-concept links lamp under the first, and unlink-set of lamp from it is refused word-link', async () => {
  const { state, k } = await seed();
  const s = copy(state);
  const first = C.out(s, k.word, 'IS_THE_CONCEPT_FOR')[0];
  const second = 'ffffffff-ffff-4fff-bfff-ffffffffffff';
  assert(first < second, 'the second superset\'s key sorts after the first');
  addNode(s, ['NostrEvent', 'ListItem', 'Superset'], { uuid: `39999:${TA}:word-superset-2`, name: 'a second superset for the concept of words', tapestryKey: second });
  addLink(s, k.word, second, 'IS_THE_CONCEPT_FOR');
  const file = fileOf('two-word-supersets', s);
  const a = runOn(file, [post('lamp', 'create-concept', { name: 'lamp' })]);
  const lamp = okOf(a, 'lamp').concept.nodes.superset;
  const end = S.readState(file);
  assert(linkCount(end, first, lamp) === 1 && linkCount(end, second, lamp) === 0, 'lamp\'s superset is under the first, and not the second');
  const b = runOn(file, [post('wl37', 'unlink-set', { set: lamp, parent: first })]);
  refusedOf(b, 'wl37', 409, 'word-link');
});

test('WL38 [AC9; review finding 8]: with no assistant key, unlink-set of kitten from pet: unlinked, wordLink null, and its transaction reads nothing of word or of JSON schemas', async () => {
  const w = await words();
  const file = fileOf('no-assistant', w.before);
  const dir = path.dirname(file);
  const env = S.childEnv(dir);
  delete env.TA_PUBKEY;
  const a = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: [post('wl38', 'unlink-set', { set: w.k.wordSupersets.kitten, parent: w.k.wordSupersets.pet })] }] }, { dir, env }));
  const d = okOf(a, 'wl38');
  assert(d.outcome === 'unlinked' && d.wordLink === null, `unlinked, null; got ${show(d).slice(0, 400)}`);
  const log = S.readState(file).log || [];
  const steps = transactions(log).flatMap((t) => t.steps);
  assert(steps.length > 0 && !steps.some((st) => /IS_THE_JSON_SCHEMA_FOR/.test(String(st.query))), `no read of a JSON schema; got ${show(steps.filter((st) => /IS_THE_JSON_SCHEMA_FOR/.test(String(st.query))).map((st) => st.query))}`);
});

test('WL39 [AC9; Decision 11; review finding 9]: Shelf under pet\'s superset and dog\'s, not set\'s: unlink-set of Shelf from pet: unlinked, wordLink null; word\'s superset then reaches nested\'s through nothing, so nested\'s elements break R10 until the migration runs', async () => {
  const g = await C.seedConcepts({ wordLinks: true });
  const s = copy(g.state);
  const k = g.keys;
  cutLinks(s, k.supersets.set, k.shelf);
  addLink(s, k.wordSupersets.dog, k.shelf);
  const file = fileOf('shelf-alone', s);
  const a = runOn(file, [post('wl39', 'unlink-set', { set: k.shelf, parent: k.wordSupersets.pet })]);
  const d = okOf(a, 'wl39');
  assert(d.outcome === 'unlinked' && d.reached === true && d.wordLink === null, `unlinked, reached through dog's, null; got ${show(d).slice(0, 400)}`);
  const end = S.readState(file);
  const reach = (from) => { const seen = new Set([from]); const q = [from]; while (q.length) { const x = q.shift(); for (const y of linksFrom(end, x)) if (!seen.has(y)) { seen.add(y); q.push(y); } } return seen; };
  assert(!reach(k.supersets.word).has(k.wordSupersets.nested), 'word\'s superset no longer reaches nested\'s');
  assert(linksInto(end, k.wordSupersets.nested).every((p) => p === k.shelf), 'nested is under Shelf alone');
});

module.exports = { run };
