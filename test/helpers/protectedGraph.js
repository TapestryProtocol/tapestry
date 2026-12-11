'use strict';
/**
 * The graph story graph-operations-first-slice #100's suite shares (the owner's protected concepts; ADR
 * graph-operations-first-slice/0100). Its test plan,
 * engineering-team/stories/graph-operations-first-slice/100-protected-concepts-guard.test-plan.md, says what each test
 * holds. Every statement runs on the Cypher engine (test/helpers/cypherEngine.js, through cypherGraphFake.js).
 *
 * world() → Promise<{ state, k }>, built once a process and kept in memory. It starts from conceptGraph.js's
 * seedConcepts (firmware's twelve concepts a new concept's nodes join), adds by hand the relationship type concept with
 * one type an admin declared, CITES, and then the REAL operations, as the owner, make:
 *   create-concept    protected, ruling, toy, ball, shelf
 *   link-set          ball's superset under toy's: ball is toy's subconcept
 *   add-to-concept    toy's header into protected: toy is marked, so toy and ball are protected
 *   create-element    the rulings: toyRuling (concepts [toy]), ballRuling ([ball]), shelfRuling ([shelf]) and
 *                     emptyRuling (no concepts); the elements teddy (toy), red (ball) and oak (shelf)
 * k names each concept as create-concept answered it (k.toy.conceptHeader, k.toy.nodes.superset …), each ruling's and
 * element's tapestryKey (k.toyRuling, k.teddy …), and k.cites, the CITES element.
 *
 * plain() → Promise<{ state, k }>: seedConcepts, the relationship type concept and shelf with its element oak, and
 * neither a protected nor a ruling concept.
 *
 * Over a copy of either: put(state) → { dir, file }; go(file, dir, requests, spec) runs one harness scenario on the
 * Cypher engine and answers S.answered's; post(id, op, body, caller) and get(id, url, caller) make its requests.
 * Readers over a state: has(state, key), entries(state), entryCount(state). withParts(state, k) adds a set and a
 * property to toy by hand (its comment says why).
 *
 * For the other suites, which pin what a write reads or lists:
 *   guardRead(logEntry)  true for the guard's first read, protected.js's OWN_READ, which an admin's write makes before
 *                        its own (ADR 0100 Decision 4): with no protected or ruling concept, it is the guard's one read
 *   withoutGuardRead(t)  a transaction's statements without that read, when it comes first: one at most
 *   ownInputs(inputs)    a listed operation's inputs without ruling, the input every write through the path takes
 *                        (ADR 0100 Decision 2)
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const S = require('./graphOpsSuite');
const C = require('./conceptGraph');
const { readState } = require('./graphFake');

const { TA } = S;
const OP = (name) => `/api/tapestry/graph/${name}`;
const post = (id, op, body, caller = 'owner') => ({ id, method: 'POST', url: OP(op), caller, body });
const get = (id, url, caller = 'owner') => ({ id, method: 'GET', url, caller });
const copy = (x) => JSON.parse(JSON.stringify(x));

/** The relationship type concept, as graphOpsSuite.js's seedGraph makes it, with CITES, an admin's type. */
function relationshipTypes(s) {
  const add = (labels, props) => { const n = { eid: s.nextEid++, labels, props }; s.nodes.push(n); return n; };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  const header = add(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: S.HANDLE, name: 'relationship type', tapestryKey: crypto.randomUUID() });
  const superset = add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: `39999:${TA}:relationship-type-superset`, name: 'relationship types', tapestryKey: crypto.randomUUID() });
  link(header, 'IS_THE_CONCEPT_FOR', superset);
  const cites = add(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: `39999:${TA}:cites`, name: 'cites', slug: 'CITES', tapestryKey: crypto.randomUUID() });
  const tag = add(['NostrEventTag'], { type: 'json', value: JSON.stringify({ word: { slug: 'CITES', name: 'cites', wordTypes: ['word', 'relationshipType'] }, relationshipType: { slug: 'CITES', alias: 'CITES', name: 'cites', category: 'custom', nodeFromType: 'node', nodeToType: 'node' } }) });
  link(cites, 'HAS_TAG', tag);
  link(superset, 'HAS_ELEMENT', cites);
  return cites.props.tapestryKey;
}

function put(state) {
  const dir = S.tmp('protected-');
  const file = path.join(dir, 'graph.json');
  fs.writeFileSync(file, JSON.stringify(state));
  return { dir, file };
}

/** One harness scenario over the state file, every statement on the Cypher engine. */
function go(file, dir, requests, spec = {}) {
  return S.answered(S.runHarness({ ...spec, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests }] }, { dir }));
}

/** Run the requests, each of which must answer 200; → the answers by id. */
function must(file, dir, requests) {
  const a = go(file, dir, requests);
  for (const q of requests) {
    const r = a.req(q.id);
    S.assert(r.status === 200, `building the graph: ${q.id} answered ${r.status}: ${S.show(r.body).slice(0, 600)}`);
  }
  return a;
}

const element = (concept, name, fields) => ({ concept, name, fields: { description: `the ${name}`, ...fields } });

let built = null;
async function world() {
  if (built) return { state: copy(built.state), k: copy(built.k) };
  const seed = await C.seedConcepts();
  const k = { cites: relationshipTypes(seed.state) };
  const { dir, file } = put(seed.state);
  let a = must(file, dir, ['protected', 'ruling', 'toy', 'ball', 'shelf'].map((n) => post(n, 'create-concept', { name: n })));
  for (const n of ['protected', 'ruling', 'toy', 'ball', 'shelf']) k[n] = a.req(n).body.data.concept;
  a = must(file, dir, [
    post('link', 'link-set', { set: k.ball.nodes.superset, parent: k.toy.nodes.superset }),
    post('mark', 'add-to-concept', { node: k.toy.conceptHeader, concept: k.protected.conceptHeader, fields: { description: 'the owner keeps it' } }),
    post('toyRuling', 'create-element', element(k.ruling.conceptHeader, 'toy ruling', { concepts: [k.toy.conceptHeader] })),
    post('ballRuling', 'create-element', element(k.ruling.conceptHeader, 'ball ruling', { concepts: [k.ball.conceptHeader] })),
    post('shelfRuling', 'create-element', element(k.ruling.conceptHeader, 'shelf ruling', { concepts: [k.shelf.conceptHeader] })),
    post('emptyRuling', 'create-element', element(k.ruling.conceptHeader, 'empty ruling')),
    post('teddy', 'create-element', element(k.toy.conceptHeader, 'Teddy')),
    post('red', 'create-element', element(k.ball.conceptHeader, 'Red')),
    post('oak', 'create-element', element(k.shelf.conceptHeader, 'Oak')),
  ]);
  for (const n of ['toyRuling', 'ballRuling', 'shelfRuling', 'emptyRuling', 'teddy', 'red', 'oak']) k[n] = a.req(n).body.data.element.tapestryKey;
  built = { state: readState(file), k };
  return { state: copy(built.state), k: copy(built.k) };
}

let plainBuilt = null;
async function plain() {
  if (plainBuilt) return { state: copy(plainBuilt.state), k: copy(plainBuilt.k) };
  const seed = await C.seedConcepts();
  const k = { cites: relationshipTypes(seed.state) };
  const { dir, file } = put(seed.state);
  let a = must(file, dir, [post('shelf', 'create-concept', { name: 'shelf' })]);
  k.shelf = a.req('shelf').body.data.concept;
  a = must(file, dir, [post('oak', 'create-element', element(k.shelf.conceptHeader, 'Oak'))]);
  k.oak = a.req('oak').body.data.element.tapestryKey;
  plainBuilt = { state: readState(file), k };
  return { state: copy(plainBuilt.state), k: copy(plainBuilt.k) };
}

/**
 * Over a copy of a state: a set under toy's superset (IS_A_SUPERSET_OF) and a property, wheels, under toy's primary
 * property (IS_A_PROPERTY_OF), built by hand, since WORLD's seed gives firmware's set and property concepts no schema
 * and create-set and add-property answer no-schema there. → { state, keys: { set, wheels } }.
 */
function withParts(state, k) {
  const s = copy(state);
  const byKey = (key) => s.nodes.find((n) => n.props.tapestryKey === key);
  const add = (labels, props) => { const n = { eid: s.nextEid++, labels, props: { tapestryKey: crypto.randomUUID(), ...props } }; s.nodes.push(n); return n; };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  const set = add(['ListItem', 'Set', 'TapestryNode'], { uuid: `39999:${TA}:wooden-toys`, kind: 39999, pubkey: TA, name: 'wooden toys' });
  link(byKey(k.toy.nodes.superset), 'IS_A_SUPERSET_OF', set);
  const wheels = add(['ListItem', 'Property', 'TapestryNode'], { uuid: `39999:${TA}:wheels`, kind: 39999, pubkey: TA, name: 'wheels' });
  link(wheels, 'IS_A_PROPERTY_OF', byKey(k.toy.nodes.primaryProperty));
  return { state: s, keys: { set: set.props.tapestryKey, wheels: wheels.props.tapestryKey } };
}

const has = (state, key) => state.nodes.some((n) => n.props && n.props.tapestryKey === key);
function entries(state) {
  return state.nodes.filter((n) => n.labels.includes('GraphChange')).map((n) => {
    let changes = n.props.changes;
    try { changes = JSON.parse(n.props.changes); } catch { /* left as it is */ }
    return { ...n.props, changes };
  });
}
const entryCount = (state) => entries(state).length;

const oneLine = (q) => String(q || '').replace(/\s+/g, ' ').trim();
// The fake's log keeps the start of a statement only, so the guard's read is the one whose logged text starts its own.
const guardRead = (x) => {
  if (!x || x.call !== 'tx.read') return false;
  const q = oneLine(x.query);
  return q.length >= 40 && oneLine(require(path.join(S.ROOT, 'src/operations/protected.js')).OWN_READ).startsWith(q);
};
/** A transaction's statements with the guard's first read left out, when it is the first: at most one, and no other. */
const withoutGuardRead = (t) => (t.length && guardRead(t[0]) ? t.slice(1) : t);
const ownInputs = (inputs) => Object.fromEntries(Object.entries(inputs || {}).filter(([name]) => name !== 'ruling'));

module.exports = { guardRead, withoutGuardRead, ownInputs, withParts, OP, post, get, element, put, go, world, plain, has, entries, entryCount, readState };
