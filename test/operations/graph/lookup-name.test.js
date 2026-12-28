'use strict';
/**
 * graph lookup-name: the nodes whose shown name is a name, case aside, and the element create-element would answer
 * already-exists with — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/5-the-name-is-taken.md (AC1, AC2 and AC5's read)
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0005-the-name-is-taken.md (Decision 1)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/5-the-name-is-taken.test-plan.md (LK1 to LK9)
 *
 * Stack-free. Runs through test/helpers/operationsHarness.js over test/helpers/cypherGraphFake.js (engine 'cypher', as
 * lookup-nodes' suite runs: the plain fake can't run valueType() or the walks lookup-nodes and this read share), on
 * test/helpers/createElementGraph.js's seed, with these nodes added ("own" = the assistant's, TA):
 *   rover            the seed's: 'Rover', own, an element of beagle
 *   roverUpper       'ROVER', own, lettered, in no concept: kind outside
 *   dogRover         'Rover', another author's (OTHER), an element of dog: kind word, not in beagle
 *   valueRover       tapestryValue 'Rover', name 'an old name', own, in no concept: its name is its tapestryValue
 *   undatedRover     'Rover', own, a named NostrEvent with no created_at: live, in no concept, kind outside
 * and these, each named Rover in some way (or a bare placeholder) and never a match:
 *   spotValue        tapestryValue 'Spot', name 'Rover': the tapestryValue is its name
 *   greatRover       'Rover the Great'; rove 'Rove': a name that holds the name, or that the name holds
 *   tagRover         a NostrEventTag named 'Rover'; personRover a NostrUser named 'Rover'; changeRover a GraphChange
 *                    named 'Rover'
 *   keylessRover     'Rover' with no tapestryKey; emptyKeyRover 'Rover' keyed '{}'
 *   barePlaceholder  a bare NostrEvent placeholder with no name, text, tags or created_at
 * The seed holds no NostrUser score, so from the owner's point of view only the instance's own nodes count (resolve's
 * RV13): dogRover is left out there and kept from everyone's.
 *
 *   LK1  the declaration: graph lookup-name, a read for the owner and admins, its refusals; the catalog's §1 row and
 *        "At a glance" (the Implementer writes them, ADR Implementation notes); the skill names it; _elements.js's
 *        plainAddress, which create-element step 5 and this read both call
 *   LK2  a match is a node whose shown name is the name, case aside and white space cleaned: never a name that holds
 *        it or that it holds; the tapestryValue is the name when there is one; the answer echoes the cleaned name
 *   LK3  person, tag, change, bare placeholder and keyless nodes are never matches; an undated named node and other
 *        outside nodes are, with their kind
 *   LK4  each match: the node's facts (R.nodeOf), its kind, its concepts by key and name, and inConcept; wordKey; with
 *        no concept given, inConcept is null and so is repeat
 *   LK5  the point of view judges the matches and total (owner's by default, everyone's on asking); the repeat is the
 *        same from either
 *   LK6  repeat is the element create-element answers already-exists with, for every case create-element's own suite
 *        names (by name; in a set; at the name's address under another name; at a nonce; the plain address first;
 *        the lowest key), and null where create-element makes one (another author's; an address held outside the
 *        class thread)
 *   LK7  refusals: bad-name in create-element's own words; unknown-concept for a key that names no node and for a node
 *        that is no concept header; unknown-pov; a missing name; a name past 1,000 characters; a visitor 401, a
 *        stranger 403, and an admin reads
 *   LK8  C1's paging: tapestryKey ascending, every match once across pages, total the same on each, a null cursor on
 *        the last; a cursor given for another name is invalid-cursor
 *   LK9  it writes nothing: no write transaction, the graph as it was, no change entry
 *
 * EXPECTED at Test Design: LK1 to LK9 fail. LK1 at the missing src/operations/catalog/graph/lookup-name.js; LK2 to LK9
 * at the same file (each test asks for it before reading an answer). The create-element half of LK6, run beside it,
 * already answers as the test needs: the test fails on lookup-name alone.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const OC = require('../../helpers/operationsCatalog');
const E = require('../../helpers/createElementGraph');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph lookup-name');

const NAME = 'lookup-name';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const CREATE = '/api/tapestry/graph/create-element';
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const ELEMENTS = path.join(ROOT, 'src/operations/catalog/graph/_elements.js');
const CREATE_DECL = path.join(ROOT, 'src/operations/catalog/graph/create-element.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
const ADR = 'ADR tapestry-explorer-change/0005';
const OTHER = E.OTHER;
const NOBODY = '00000000-0000-4000-8000-0000000000cc';
const dtag = require(path.join(ROOT, 'src/lib/dtag.js'));

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 1)`);
}

const qs = (params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.append(k, String(v));
  const t = u.toString();
  return t ? `${ROUTE}?${t}` : ROUTE;
};
const get = (id, params = {}, caller = 'owner') => ({ id, method: 'GET', url: qs(params), caller });
const make = (id, body) => ({ id, method: 'POST', url: CREATE, caller: 'owner', body });

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.matches) && typeof d.total === 'number' && 'repeat' in d && 'cursor' in d && d.pov,
    `${id} answers { pov, name, concept, wordKey, total, matches, repeat, cursor } (${ADR} Decision 1); got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id}: want ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 400)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}
const keysOf = (d) => d.matches.map((m) => m.tapestryKey);
const sorted = (list) => [...list].sort();
const byKey = (d, k) => d.matches.find((m) => m.tapestryKey === k) || null;

// ── the seed ──
let SEED = null;
async function seed() {
  if (SEED) return SEED;
  const s = await E.seedCreateElement();
  const st = s.state;
  const k = s.keys;
  const eidOf = (key) => st.nodes.find((n) => n.props.tapestryKey === key).eid;
  const add = (name, labels, props) => {
    const n = { eid: st.nextEid++, labels, props: { ...props } };
    st.nodes.push(n);
    if (n.props.tapestryKey !== undefined) k[name] = n.props.tapestryKey;
    return n;
  };
  const key = (n) => `10500000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const lettered = { kind: 39999, created_at: 1763000000 };
  add('roverUpper', ['NostrEvent', 'ListItem', 'TapestryNode'], { tapestryKey: key(1), uuid: `39999:${TA}:rover-upper`, name: 'ROVER', pubkey: TA, ...lettered });
  const dogRover = add('dogRover', ['NostrEvent', 'ListItem', 'TapestryNode'], { tapestryKey: key(2), uuid: `39999:${OTHER}:dog-rover`, name: 'Rover', pubkey: OTHER, ...lettered });
  st.rels.push({ eid: st.nextEid++, type: 'HAS_ELEMENT', from: eidOf(k.dogSuperset), to: dogRover.eid, props: {} });
  add('valueRover', ['ListItem', 'TapestryNode'], { tapestryKey: key(3), tapestryValue: 'Rover', name: 'an old name', pubkey: TA });
  add('undatedRover', ['NostrEvent', 'ListItem', 'TapestryNode'], { tapestryKey: key(4), uuid: `39999:${TA}:undated-rover`, name: 'Rover', pubkey: TA, kind: 39999 });
  add('spotValue', ['ListItem', 'TapestryNode'], { tapestryKey: key(5), tapestryValue: 'Spot', name: 'Rover', pubkey: TA });
  add('greatRover', ['NostrEvent', 'ListItem', 'TapestryNode'], { tapestryKey: key(6), uuid: `39999:${TA}:great-rover`, name: 'Rover the Great', pubkey: TA, ...lettered });
  add('rove', ['NostrEvent', 'ListItem', 'TapestryNode'], { tapestryKey: key(7), uuid: `39999:${TA}:rove`, name: 'Rove', pubkey: TA, ...lettered });
  add('tagRover', ['NostrEventTag', 'TapestryNode'], { tapestryKey: key(8), name: 'Rover', type: 'name', value: 'Rover' });
  add('personRover', ['NostrUser', 'TapestryNode'], { tapestryKey: key(9), name: 'Rover', pubkey: 'ab'.repeat(32) });
  add('changeRover', ['GraphChange', 'TapestryNode'], { tapestryKey: key(10), name: 'Rover', at: '2026-12-15T00:00:00.000Z', byRole: 'owner', operation: 'graph add-relationship', keys: [], changes: '[]' });
  add('keylessRover', ['ListItem', 'TapestryNode'], { name: 'Rover', pubkey: TA });
  add('emptyKeyRover', ['ListItem', 'TapestryNode'], { tapestryKey: '{}', name: 'Rover', pubkey: TA });
  add('barePlaceholder', ['NostrEvent', 'TapestryNode'], { tapestryKey: key(11), uuid: `39999:${TA}:bare-placeholder`, pubkey: TA, kind: 39999 });
  SEED = { seed: s, k, u: s.uuids, file: () => s.file(tmp('lookup-name-')) };
  return SEED;
}

/** One harness run of `requests` over a fresh copy of the seed: { a, file }. */
async function runOver(requests) {
  const { file } = await seed();
  const f = file();
  const r = S.runHarness({ scenarios: [{ graphFake: { stateFile: f, engine: 'cypher' }, requests }] }, { dir: path.dirname(f) });
  return { a: S.answered(r), file: f };
}

// ── MAIN: every read of the plain cases, over one graph ──
let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const { k } = await seed();
    const requests = [
      get('rover-everyone', { name: 'Rover', concept: k.beagle, pov: 'everyone' }),
      get('rover-lower', { name: 'rover', concept: k.beagle, pov: 'everyone' }),
      get('rover-spaced', { name: '  rOVER  ', concept: k.beagle, pov: 'everyone' }),
      get('rover-owner', { name: 'Rover', concept: k.beagle }),
      get('rover-owner-named', { name: 'Rover', concept: k.beagle, pov: 'owner' }),
      get('rover-no-concept', { name: 'Rover', pov: 'everyone' }),
      get('rover-dog', { name: 'Rover', concept: k.dog, pov: 'everyone' }),
      get('spot', { name: 'Spot', pov: 'everyone' }),
      get('nobody-named', { name: 'Nobody Has This Name', concept: k.beagle, pov: 'everyone' }),
      get('page-1', { name: 'Rover', concept: k.beagle, pov: 'everyone', limit: 2 }),
    ];
    const { a, file } = await runOver(requests);
    return { a, file, k };
  })();
  return MAIN;
}

// ── LK1 ──

test('LK1: graph lookup-name is a read for the owner and admins, with its refusals, its catalog row, its skill line, and one address builder shared with create-element', async () => {
  needDecl();
  const op = require(DECL);
  assert(op.group === 'graph' && op.name === NAME && op.kind === 'read' && op.access === 'owner-and-admins',
    `LK1: the declaration is { group: graph, name: lookup-name, kind: read, access: owner-and-admins } (${ADR} Decision 1); got ${show({ group: op.group, name: op.name, kind: op.kind, access: op.access })}`);
  const ins = op.inputs || {};
  const missingInputs = ['name', 'concept', 'pov', 'limit', 'cursor'].filter((i) => !(i in ins));
  assert(missingInputs.length === 0, `LK1: it takes name, concept, pov, limit and cursor; it lacks ${show(missingInputs)}`);
  assert(ins.name.required === true && !(ins.concept && ins.concept.required), 'LK1: name is required and concept is not (the new-concept form, A12.6, calls it without one)');
  const codes = (op.refusals || []).map((r) => r && r.code);
  const lacking = ['bad-name', 'unknown-concept', 'unknown-pov', 'invalid-cursor'].filter((c) => !codes.includes(c));
  assert(lacking.length === 0, `LK1: its refusals are bad-name, unknown-concept, unknown-pov and invalid-cursor; it lacks ${show(lacking)}; got ${show(codes)}`);
  // The catalog row and "At a glance" are the Implementer's to write (ADR Implementation notes, "Server").
  const doc = fs.readFileSync(CATALOG, 'utf8');
  assert(doc.includes(`GET ${ROUTE}`), `LK1: docs/GRAPH_OPERATIONS_CATALOG.md lists GET ${ROUTE} (the Implementer writes its §1 row)`);
  const prob = OC.countedProblems(doc, 'Graph reads', [NAME]);
  assert(prob.length === 0, `LK1: the catalog's §1 holds a row for lookup-name and "At a glance" lists it with its counts raised; ${show(prob)}`);
  const skill = fs.readFileSync(SKILL, 'utf8');
  assert(/graph lookup-name/.test(skill), 'LK1: clients/cli/skill/SKILL.md names graph lookup-name in its Read list, with a sentence on using it before create-element');
  // One function builds the address the name gives, for create-element's repeat and this read's (Decision 1).
  const X = require(ELEMENTS);
  assert(typeof X.plainAddress === 'function', `LK1: _elements.js exports plainAddress(name, conceptUuid, ta) (${ADR} Implementation notes); got ${show(Object.keys(X).filter((n) => /ddress/.test(n)))}`);
  const header = `39998:${TA}:beagle`;
  for (const n of ['Rover', 'Big Rover', 'Crème Brûlée']) {
    const want = `39999:${TA}:${dtag.childDTag(n, header)}`;
    assert(X.plainAddress(n, header, TA) === want, `LK1: plainAddress(${show(n)}) is ${show(want)}; got ${show(X.plainAddress(n, header, TA))}`);
  }
  const strip = (f) => S.stripComments(fs.readFileSync(f, 'utf8'));
  assert(/plainAddress\s*\(/.test(strip(CREATE_DECL)), 'LK1: create-element step 5 builds its address through X.plainAddress (a refactor with no change in behaviour)');
  assert(/plainAddress\s*\(/.test(strip(DECL)), 'LK1: lookup-name builds the repeat\'s address through X.plainAddress, so CH42 matches create-element by construction');
});

// ── LK2 to LK5 ──

test('LK2: a match is a node whose shown name is the name, case aside and white space cleaned; never a name that holds it or that it holds', async () => {
  const { a, k } = await main();
  const d = ok(a, 'rover-everyone');
  const want = [k.rover, k.roverUpper, k.dogRover, k.valueRover, k.undatedRover];
  assert(show(sorted(keysOf(d))) === show(sorted(want)), `LK2: Rover matches rover, ROVER, another author's Rover, a node whose tapestryValue is Rover, and an undated named node Rover; got ${show(d.matches.map((m) => m.name))}`);
  assert(d.total === 5, `LK2: total counts the five; got ${d.total}`);
  for (const id of ['rover-lower', 'rover-spaced']) {
    const x = ok(a, id);
    assert(show(sorted(keysOf(x))) === show(sorted(want)), `LK2 (${id}): the same five, case aside and white space cleaned; got ${show(x.matches.map((m) => m.name))}`);
  }
  assert(ok(a, 'rover-spaced').name === 'rOVER', `LK2: the answer echoes the name as cleanName leaves it (trimmed, its case kept), so the page can tell an old answer from the current one (${ADR} Decision 2); got ${show(ok(a, 'rover-spaced').name)}`);
  assert(d.name === 'Rover', `LK2: the answer echoes the name; got ${show(d.name)}`);
  for (const n of ['spotValue', 'greatRover', 'rove']) assert(!keysOf(d).includes(k[n]), `LK2: ${n} is no match (a tapestryValue other than the name; a name that holds it or that it holds)`);
  assert(byKey(d, k.valueRover).name === 'Rover', `LK2: a node's name is its tapestryValue when it has one; got ${show(byKey(d, k.valueRover))}`);
  const spot = ok(a, 'spot');
  assert(show(keysOf(spot)) === show([k.spotValue]), `LK2: Spot matches the node whose tapestryValue is Spot and whose stored name is Rover; got ${show(spot.matches)}`);
  const none = ok(a, 'nobody-named');
  assert(none.total === 0 && none.matches.length === 0 && none.repeat === null && none.cursor === null, `LK2: a name no node has answers no match, no repeat, a null cursor; got ${show(none)}`);
});

test('LK3: person, tag, change, bare placeholder and keyless nodes are never matches; an undated named node and other outside nodes are, with their kind', async () => {
  const { a, k } = await main();
  const d = ok(a, 'rover-everyone');
  for (const n of ['tagRover', 'personRover', 'changeRover', 'emptyKeyRover', 'barePlaceholder']) assert(!keysOf(d).includes(k[n]), `LK3: ${n} is no match (${ADR} Decision 1: not GraphChange, NostrEventTag, NostrUser or bare placeholder; keyed)`);
  assert(d.matches.every((m) => typeof m.tapestryKey === 'string' && m.tapestryKey !== '' && m.tapestryKey !== '{}'), `LK3: no keyless node is a match; got ${show(keysOf(d))}`);
  const kinds = Object.fromEntries(['rover', 'roverUpper', 'dogRover', 'valueRover', 'undatedRover'].map((n) => [n, (byKey(d, k[n]) || {}).kind]));
  const want = { rover: 'word', roverUpper: 'outside', dogRover: 'word', valueRover: 'outside', undatedRover: 'outside' };
  assert(show(kinds) === show(want), `LK3: each match's kind follows lookup-nodes' rules: placeholder only when bare, else word when a concept's class thread reaches it, else outside; got ${show(kinds)}`);
});

test('LK4: each match gives its facts, its kind, its concepts and whether it is in the concept given; wordKey; no concept, no inConcept and no repeat', async () => {
  const { a, k } = await main();
  const d = ok(a, 'rover-everyone');
  const r = byKey(d, k.rover);
  assert(r && r.name === 'Rover' && r.author === TA && r.own === true && typeof r.address === 'string' && r.address.startsWith('39999:'),
    `LK4: a match carries R.nodeOf's facts: tapestryKey, name, address, author, own; got ${show(r)}`);
  const names = (m) => (m.concepts || []).map((c) => c.name);
  assert(Array.isArray(r.concepts) && r.concepts.some((c) => c.tapestryKey === k.beagle && c.name === 'beagle'), `LK4: rover's concepts hold beagle as { tapestryKey, name }; got ${show(r.concepts)}`);
  assert(r.inConcept === true, `LK4: rover is in beagle, the concept given; got ${show(r.inConcept)}`);
  const dog = byKey(d, k.dogRover);
  assert(dog && dog.own === false && dog.author === OTHER && names(dog).includes('dog') && dog.inConcept === false, `LK4: another author's Rover in dog: not own, its concepts hold dog, not in beagle; got ${show(dog)}`);
  const up = byKey(d, k.roverUpper);
  assert(up && Array.isArray(up.concepts) && up.concepts.length === 0 && up.inConcept === false, `LK4: ROVER is in no concept; got ${show(up)}`);
  assert(d.concept === k.beagle, `LK4: the answer names the concept given; got ${show(d.concept)}`);
  assert(d.wordKey === k.fw.word, `LK4: wordKey is the concept word's header key, so the page can leave word out of a row's line; got ${show(d.wordKey)}, want ${k.fw.word}`);
  const inDog = ok(a, 'rover-dog');
  assert(byKey(inDog, k.dogRover).inConcept === true && byKey(inDog, k.rover).inConcept === false, 'LK4: inConcept follows the concept given: dog\'s Rover is in dog, beagle\'s is not');
  const free = ok(a, 'rover-no-concept');
  assert(free.matches.length === 5 && free.matches.every((m) => m.inConcept === null), `LK4: with no concept given, every inConcept is null; got ${show(free.matches.map((m) => m.inConcept))}`);
  assert(free.repeat === null && free.concept === null, `LK4: with no concept, repeat is null and concept is null; got ${show({ repeat: free.repeat, concept: free.concept })}`);
  assert(free.wordKey === k.fw.word, 'LK4: wordKey stands with no concept too');
});

test('LK5: the point of view judges the matches and the total; the repeat is the same from every point of view', async () => {
  const { a, k } = await main();
  const owner = ok(a, 'rover-owner');
  assert(!keysOf(owner).includes(k.dogRover) && keysOf(owner).includes(k.rover), `LK5: from the owner's point of view (the default), another author's unscored Rover is left out; got ${show(owner.matches.map((m) => [m.name, m.author && m.author.slice(0, 4)]))}`);
  assert(owner.total === 4, `LK5: total counts only what the point of view keeps; got ${owner.total}`);
  assert(owner.pov && owner.pov.name === 'owner', `LK5: the answer names its point of view; got ${show(owner.pov)}`);
  assert(show(ok(a, 'rover-owner-named')) === show(owner), 'LK5: pov=owner reads as the default');
  const all = ok(a, 'rover-everyone');
  assert(keysOf(all).includes(k.dogRover) && all.total === 5 && all.pov.name === 'everyone', `LK5: from everyone's point of view, the Explorer's, it is kept; got total ${all.total}, pov ${show(all.pov)}`);
  assert(owner.repeat && all.repeat && owner.repeat.tapestryKey === k.rover && all.repeat.tapestryKey === k.rover, `LK5: the repeat is beagle's own Rover from either point of view (computed outside it); got ${show({ owner: owner.repeat, everyone: all.repeat })}`);
});

// ── LK6: the repeat agrees with create-element ──

test('LK6: repeat is the element create-element answers already-exists with, and null exactly where create-element makes one', async () => {
  needDecl();
  const { k } = await seed();
  const repeats = ['Rover', 'Lucky', 'Odie', 'Pluto', 'Twin', 'Echo'];
  const fresh = ['Snowy', 'Biscuit'];
  const names = [...repeats, ...fresh];
  // Every lookup first, then create-element of each name: the repeats change nothing, and the two it makes come last.
  const { a } = await runOver([
    ...names.map((n) => get(`look-${n}`, { name: n, concept: k.beagle, pov: 'everyone' })),
    ...names.map((n) => make(`make-${n}`, { concept: k.beagle, name: n, fields: { description: 'a beagle' } })),
  ]);
  const want = { Rover: k.rover, Lucky: k.lucky, Odie: k.odie, Pluto: k.pluto, Twin: k.twinPlain, Echo: k.echoLow };
  for (const n of repeats) {
    const m = a.req(`make-${n}`);
    assert(m.status === 200 && m.body.data.outcome === 'already-exists' && m.body.data.element.tapestryKey === want[n], `LK6: (the path under test) create-element answers ${n} already-exists with the seed's element; got ${m.status} ${show(m.body).slice(0, 300)}`);
    const d = ok(a, `look-${n}`);
    assert(d.repeat && d.repeat.tapestryKey === m.body.data.element.tapestryKey, `LK6: ${n}: repeat is the element create-element answers already-exists with (${ADR} Decision 1, X.findRepeat with X.plainAddress); got ${show(d.repeat)}`);
    assert(d.repeat.own === true && d.repeat.inConcept === true && d.repeat.kind === 'word' && Array.isArray(d.repeat.concepts), `LK6: ${n}: the repeat carries the same facts as a match; got ${show(d.repeat)}`);
  }
  const odie = ok(a, 'look-Odie');
  assert(odie.total === 0 && odie.matches.length === 0 && odie.repeat.name === 'Odie!', `LK6: Odie: no node is named Odie, and the repeat is the element at the address the name gives, under its own name; got ${show({ total: odie.total, repeat: odie.repeat })}`);
  for (const n of fresh) {
    const m = a.req(`make-${n}`);
    assert(m.status === 200 && m.body.data.outcome === 'created', `LK6: (the path under test) create-element makes ${n}; got ${m.status} ${show(m.body).slice(0, 300)}`);
    const d = ok(a, `look-${n}`);
    assert(d.repeat === null, `LK6: ${n}: no repeat, since create-element makes one (another author's element of that name; an address held outside the class thread); got ${show(d.repeat)}`);
  }
  const snowy = ok(a, 'look-Snowy');
  assert(keysOf(snowy).includes(k.snowy) && byKey(snowy, k.snowy).inConcept === true, `LK6: Snowy, another author's element of beagle, is still a match in this concept; got ${show(snowy.matches)}`);
});

// ── LK7: refusals and who may read ──

test('LK7: bad-name in create-element\'s words, unknown-concept, unknown-pov, a missing or too long name; a visitor, a stranger and an admin', async () => {
  needDecl();
  const { k } = await seed();
  const LONG = 'y'.repeat(201);
  const { a } = await runOver([
    get('blank', { name: '   ', concept: k.beagle }),
    get('long', { name: LONG, concept: k.beagle }),
    make('make-blank', { concept: k.beagle, name: '   ' }),
    make('make-long', { concept: k.beagle, name: LONG }),
    get('too-long', { name: 'z'.repeat(1001) }),
    get('no-name', { concept: k.beagle }),
    get('nobody', { name: 'Rover', concept: NOBODY }),
    get('not-a-header', { name: 'Rover', concept: k.rover }),
    get('bad-pov', { name: 'Rover', pov: 'ee'.repeat(32) }),
    get('visitor', { name: 'Rover' }, 'visitor'),
    get('stranger', { name: 'Rover' }, 'stranger'),
    get('admin', { name: 'Rover', concept: k.beagle, pov: 'everyone' }, 'admin'),
  ]);
  for (const [id, made] of [['blank', 'make-blank'], ['long', 'make-long']]) {
    const r = refused(a, id, 400, 'bad-name', 'name');
    const m = a.req(made);
    assert(m.body && m.body.code === 'bad-name', `LK7: (the path under test) create-element refuses ${id} bad-name; got ${show(m.body)}`);
    assert(r.error === m.body.error, `LK7: ${id}: refused with create-element's own words, since X.cleanName cleans and refuses it (${ADR} Decision 1); got ${show(r.error)} beside ${show(m.body.error)}`);
  }
  refused(a, 'too-long', 400, 'invalid-input', 'name');
  refused(a, 'no-name', 400, 'missing-input', 'name');
  refused(a, 'nobody', 404, 'unknown-concept', 'concept');
  refused(a, 'not-a-header', 404, 'unknown-concept', 'concept');
  refused(a, 'bad-pov', 400, 'unknown-pov', 'pov');
  assert(a.req('visitor').status === 401, `LK7: a visitor gets 401; got ${a.req('visitor').status}`);
  assert(a.req('stranger').status === 403, `LK7: a signed-in stranger gets 403; got ${a.req('stranger').status}`);
  const admin = ok(a, 'admin');
  assert(admin.total === 5 && admin.repeat && admin.repeat.tapestryKey === k.rover, `LK7: an admin reads what the owner reads; got ${show({ total: admin.total, repeat: admin.repeat })}`);
});

// ── LK8: paging ──

test('LK8: pages run by tapestryKey ascending, give every match once with the same total, end with a null cursor; another name\'s cursor is refused', async () => {
  const { a, k } = await main();
  const first = ok(a, 'page-1');
  assert(first.matches.length === 2 && typeof first.cursor === 'string' && first.total === 5, `LK8: a page of 2, a cursor, total 5; got ${show({ n: first.matches.length, cursor: first.cursor, total: first.total })}`);
  const seen = [...keysOf(first)];
  const totals = [first.total];
  let cursor = first.cursor;
  for (let i = 0; i < 4 && cursor; i++) {
    const { a: b } = await runOver([
      get('next', { name: 'Rover', concept: k.beagle, pov: 'everyone', limit: 2, cursor }),
      get('elsewhere', { name: 'Spot', concept: k.beagle, pov: 'everyone', limit: 2, cursor }),
      get('nonsense', { name: 'Rover', concept: k.beagle, pov: 'everyone', limit: 2, cursor: 'not-a-cursor' }),
    ]);
    if (i === 0) {
      refused(b, 'elsewhere', 400, 'invalid-cursor', 'cursor');
      refused(b, 'nonsense', 400, 'invalid-cursor', 'cursor');
    }
    const d = ok(b, 'next');
    seen.push(...keysOf(d));
    totals.push(d.total);
    cursor = d.cursor;
  }
  assert(cursor === null, 'LK8: the last page answers a null cursor');
  const all = [k.rover, k.roverUpper, k.dogRover, k.valueRover, k.undatedRover];
  assert(show(seen) === show(sorted(all)), `LK8: the pages give every match once, in tapestryKey order (C1); got ${show(seen)}`);
  assert(totals.every((t) => t === 5), `LK8: total is the same on every page; got ${show(totals)}`);
});

// ── LK9: a read ──

test('LK9: it writes nothing: no write transaction, the graph as it was, no change entry', async () => {
  const { a, file } = await main();
  ok(a, 'rover-everyone');
  const after = S.readState(file);
  const { file: freshFile } = await seed();
  const before = S.readState(freshFile());
  assert(show(after.nodes) === show(before.nodes) && show(after.rels) === show(before.rels), 'LK9: the graph is as it was');
  const writes = (after.log || []).filter((l) => l.call === 'begin' || l.kind === 'write');
  assert(writes.length === 0, `LK9: no write transaction and no statement that writes; got ${show(writes).slice(0, 400)}`);
  assert(!after.nodes.some((n) => n.labels.includes('GraphChange') && !before.nodes.some((b) => b.eid === n.eid)), 'LK9: no change entry is recorded');
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
