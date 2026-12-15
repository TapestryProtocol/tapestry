'use strict';
/**
 * graph lookup-name with of=concepts: the concepts of the graph whose singular or plural name is a name, case aside, and
 * the concept create-concept would answer already-exists with — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/15-make-a-concept.md (AC "The name is taken", "Already made
 *          here")
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0015-make-a-concept.md (Decisions 2 and 3)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/15-make-a-concept.test-plan.md (LC1 to LC10)
 *
 * Stack-free. Runs through test/helpers/operationsHarness.js over test/helpers/cypherGraphFake.js (engine 'cypher', as
 * lookup-name's own suite runs), on test/helpers/conceptGraph.js's seed ("own" = the assistant's, TA):
 *   the twelve firmware concepts (set/sets among them, firmware's own: K.isFirmware is true at 39998:<TA>:set)
 *   beagle/beagles, own, with its element Rover (a word that is not a concept)
 *   cat/cats, own, whose slug set-slug changed to feline (made slug cat)
 *   bird/birds, own, made as avian/avians and renamed since (its header at 39998:<TA>:avian)
 *   mouse/mice, own; nostr relay/nostr relays, another author's (OTHER); recipe/recipes, the owner's own key's
 *   twelve headers named widget/widgets, each another author's, header only
 *   a node that isn't a concept at 39998:<TA>:held
 *
 *   LC1  the declaration: an `of` input (nodes, the default, or concepts); names and firmware optional in a match's
 *        schema, so node mode's answer keys are unchanged; the catalog row names `of`; the skill's "Before you make a
 *        concept" says to run graph lookup-name --name <word> --of concepts first; _concepts.js exports repeatOf and
 *        both create-concept and lookup-name call it (ADR Decision 3)
 *   LC2  a match is a concept header whose singular or plural is the name, case aside, white space cleaned: mice and
 *        Mouse find mouse, CATS finds cat; a word that is not a concept (Rover), and a node at a concept's address that
 *        is not a header (held), is never a match
 *   LC3  each match: the node's facts, kind, concepts, inConcept null, names { singular, plural } and firmware (true for
 *        firmware's set, false for the instance's own cat)
 *   LC4  the point of view judges matches and total: everyone's keeps another author's nostr relay and the twelve
 *        widgets; the owner's (the default) leaves them out; the repeat is the same from either
 *   LC5  repeat is the concept create-concept answers already-exists with, for every case: by name (beagle), in other
 *        case (CAT), a concept whose slug changed (cat, made slug cat), a renamed concept found by the name it was made
 *        with (avian, now bird, though no match is named avian), firmware's own (set, Set); null exactly where
 *        create-concept makes one (bird, sets, mice, nostr relay, rover, held)
 *   LC6  refusals: concept with of=concepts is invalid-input on concept; an `of` the operation doesn't know is
 *        invalid-input on of; bad-name in create-concept's own words for a name it refuses ('!!!', 201 characters)
 *   LC7  paging in concept mode: tapestryKey ascending, every widget once over pages of 5, total the same on each; a
 *        node-mode cursor is refused in concept mode, and a concept-mode cursor in node mode (invalid-cursor)
 *   LC8  node mode is unchanged: its matches carry no names and no firmware key
 *   LC9  the command: graph lookup-name --name mice --of concepts answers as the route does
 *   LC10 it writes nothing
 *
 * EXPECTED at Test Design: every test fails because lookup-name has no `of` input yet: LC1 at the missing input (and the
 * missing repeatOf), LC2 to LC10 at the refusal unknown-input on `of` (or its absence in a node-mode answer check). The
 * create-concept half of LC5, run beside it, already answers as the test needs: the test fails on lookup-name alone.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph lookup-name of=concepts');

const ROUTE = '/api/tapestry/graph/lookup-name';
const CREATE = '/api/tapestry/graph/create-concept';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/lookup-name.js');
const CONCEPTS = path.join(ROOT, 'src/operations/catalog/graph/_concepts.js');
const CREATE_DECL = path.join(ROOT, 'src/operations/catalog/graph/create-concept.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
const ADR = 'ADR tapestry-explorer-change/0015';

const qs = (params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.append(k, String(v));
  return `${ROUTE}?${u.toString()}`;
};
const get = (id, params = {}, caller = 'owner') => ({ id, method: 'GET', url: qs(params), caller });
const look = (id, name, extra = {}) => get(id, { name, of: 'concepts', pov: 'everyone', ...extra });
const make = (id, body) => ({ id, method: 'POST', url: CREATE, caller: 'owner', body });

function ok(a, id) {
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 500)} (lookup-name takes of=concepts, ${ADR} Decision 2)`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.matches) && typeof d.total === 'number' && 'repeat' in d && 'cursor' in d,
    `${id} answers { pov, name, concept, wordKey, total, matches, repeat, cursor }; got ${show(d).slice(0, 500)}`);
  return d;
}
function refused(a, id, status, code, input) {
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
  const s = await C.seedConcepts({});
  const k = s.keys;
  const at = (uuid) => { const n = s.state.nodes.find((x) => x.props.uuid === uuid); return n ? n.props.tapestryKey : null; };
  k.set = at(`39998:${TA}:set`);
  k.held = at(`39998:${TA}:held`);
  assert(k.set && k.cat && k.bird && k.mouse && k.relay && k.beagle && k.widgets.length === 12, `the seed holds set, cat, bird, mouse, nostr relay, beagle and twelve widgets; got ${show({ set: k.set, cat: k.cat, bird: k.bird })}`);
  SEED = { k, file: () => s.file(tmp('lookup-name-concepts-')) };
  return SEED;
}
async function runOver(requests, cli = []) {
  const { file } = await seed();
  const f = file();
  const r = S.runHarness({ scenarios: [{ graphFake: { stateFile: f, engine: 'cypher' }, requests, cli }] }, { dir: path.dirname(f) });
  return { a: S.answered(r), file: f };
}

// ── MAIN: the plain reads, over one graph ──
let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const { k } = await seed();
    const { a, file } = await runOver([
      look('mice', 'mice'),
      look('Mouse', 'Mouse'),
      look('mouse-spaced', '  mOUSE  '),
      look('CATS', 'CATS'),
      look('cat', 'cat'),
      look('set', 'set'),
      look('rover', 'Rover'),
      look('held', 'held'),
      look('relay', 'nostr relay'),
      look('relay-owner', 'nostr relay', { pov: undefined }),
      look('widget', 'widget'),
      look('widget-owner', 'widget', { pov: 'owner' }),
      look('cat-owner', 'cat', { pov: undefined }),
      look('page-1', 'widget', { limit: 5 }),
      get('node-widget', { name: 'widget', pov: 'everyone', limit: 5 }),
      get('node-cat', { name: 'cat', pov: 'everyone' }),
      look('with-concept', 'cat', { concept: k.beagle }),
      look('bad-of', 'cat', { of: 'elements' }),
      look('bang', '!!!'),
      look('long', 'x'.repeat(201)),
      make('make-bang', { name: '!!!' }),
      make('make-long', { name: 'x'.repeat(201) }),
    ], [
      { id: 'cli', argv: ['graph', 'lookup-name', '--name', 'mice', '--of', 'concepts', '--pov', 'everyone'] },
    ]);
    return { a, file, k };
  })();
  return MAIN;
}

// ── LC1 ──

test('LC1: lookup-name takes `of` (nodes or concepts); a match\'s names and firmware are optional; the catalog and the skill name it; one repeat rule, repeatOf, shared with create-concept', async () => {
  const op = require(DECL);
  const ins = op.inputs || {};
  assert(ins.of, `LC1: lookup-name takes an input \`of\` (${ADR} Decision 2); it takes ${show(Object.keys(ins))}`);
  const schema = ins.of.schema || {};
  assert(Array.isArray(schema.enum) && sorted(schema.enum).join(',') === 'concepts,nodes' && !ins.of.required, `LC1: \`of\` is nodes or concepts, not required (nodes by default); got ${show(ins.of)}`);
  const match = op.result.schema.properties.matches.items;
  assert(match.properties && match.properties.names && match.properties.firmware, `LC1: a match's schema has names and firmware (${ADR} Decision 2, "Each match"); got ${show(Object.keys(match.properties || {}))}`);
  assert(!match.required.includes('names') && !match.required.includes('firmware'), `LC1: names and firmware are optional, so a node-mode answer carries no new key; required is ${show(match.required)}`);
  const doc = fs.readFileSync(CATALOG, 'utf8');
  const row = doc.split('\n').find((l) => l.startsWith('| `lookup-name` |')) || '';
  assert(/`of\??`/.test(row) && /concepts/.test(row), `LC1: docs/GRAPH_OPERATIONS_CATALOG.md's lookup-name row names the input \`of\` and concept mode (${ADR} Implementation notes); the row reads ${show(row.slice(0, 200))}…`);
  const skill = fs.readFileSync(SKILL, 'utf8');
  const at = skill.indexOf('## Before you make a concept');
  const section = at < 0 ? '' : skill.slice(at, skill.indexOf('\n## ', at + 5) === -1 ? undefined : skill.indexOf('\n## ', at + 5));
  assert(/graph lookup-name --name \S+ --of concepts/.test(section), `LC1: SKILL.md's "Before you make a concept" says to run \`graph lookup-name --name <word> --of concepts\` first (${ADR} Implementation notes)`);
  const K = require(CONCEPTS);
  assert(typeof K.repeatOf === 'function', `LC1: _concepts.js exports repeatOf(own, name, ta) (${ADR} Decision 3); it exports ${show(Object.keys(K).filter((n) => /repeat|standing/i.test(n)))}`);
  const strip = (f) => S.stripComments(fs.readFileSync(f, 'utf8'));
  assert(/repeatOf\s*\(/.test(strip(CREATE_DECL)), 'LC1: create-concept finds its repeat through K.repeatOf (a refactor with no change in behaviour)');
  assert(/repeatOf\s*\(/.test(strip(DECL)), 'LC1: lookup-name\'s concept mode finds the repeat through K.repeatOf, so CH151 shows exactly when create-concept would answer already-exists');
});

// ── LC2 to LC4 ──

test('LC2: a match is a concept header whose singular or plural is the name, case aside; a word that is not a concept, and a node that is no header, never match', async () => {
  const { a, k } = await main();
  for (const id of ['mice', 'Mouse', 'mouse-spaced']) {
    const d = ok(a, id);
    assert(show(keysOf(d)) === show([k.mouse]) && d.total === 1, `LC2 (${id}): mouse matches by its plural mice or its singular, case aside and white space cleaned; got ${show(d.matches.map((m) => m.name))}, total ${d.total}`);
  }
  assert(ok(a, 'mouse-spaced').name === 'mOUSE', `LC2: the answer echoes the name as cleanName leaves it; got ${show(ok(a, 'mouse-spaced').name)}`);
  const cats = ok(a, 'CATS');
  assert(show(keysOf(cats)) === show([k.cat]), `LC2: CATS finds cat by its plural; got ${show(cats.matches.map((m) => m.name))}`);
  const rover = ok(a, 'rover');
  assert(rover.total === 0 && rover.matches.length === 0 && rover.repeat === null, `LC2: Rover, an element of beagle and no concept, is not listed (story Open question 2); got ${show(rover)}`);
  const held = ok(a, 'held');
  assert(!keysOf(held).includes(k.held) && held.total === 0, `LC2: a node at 39998:<TA>:held that is no concept header is not listed; got ${show(held.matches)}`);
});

test('LC3: each match gives the node\'s facts, its kind and concepts, inConcept null, its names and whether firmware made it', async () => {
  const { a, k } = await main();
  const cat = byKey(ok(a, 'cat'), k.cat);
  assert(cat && cat.name === 'cat' && cat.author === TA && cat.own === true && typeof cat.address === 'string' && cat.address.startsWith('39998:'),
    `LC3: a match carries R.nodeOf's facts; got ${show(cat)}`);
  assert(['word', 'outside', 'placeholder'].includes(cat.kind) && Array.isArray(cat.concepts) && cat.inConcept === null, `LC3: its kind, its concepts, and inConcept null (a new concept is made in no concept); got ${show({ kind: cat.kind, concepts: cat.concepts, inConcept: cat.inConcept })}`);
  assert(cat.names && cat.names.singular === 'cat' && cat.names.plural === 'cats', `LC3: names { singular, plural } read by K.headerOf's rule; got ${show(cat.names)}`);
  assert(cat.firmware === false, `LC3: the instance's own cat is not firmware's; got ${show(cat.firmware)}`);
  const set = byKey(ok(a, 'set'), k.set);
  assert(set && set.firmware === true && set.names && set.names.plural === 'sets', `LC3: firmware's set: firmware true (K.isFirmware), its plural sets; got ${show(set)}`);
  const relay = byKey(ok(a, 'relay'), k.relay);
  assert(relay && relay.own === false && relay.firmware === false, `LC3: another author's nostr relay: own false, firmware false; got ${show(relay)}`);
});

test('LC4: the point of view judges the matches and the total; the repeat is the same from every point of view', async () => {
  const { a, k } = await main();
  const relay = ok(a, 'relay');
  assert(keysOf(relay).includes(k.relay) && relay.pov.name === 'everyone', `LC4: from everyone's point of view another author's nostr relay is kept; got ${show(relay.matches.map((m) => m.name))}`);
  const relayOwner = ok(a, 'relay-owner');
  assert(!keysOf(relayOwner).includes(k.relay) && relayOwner.pov.name === 'owner', `LC4: from the owner's point of view, the default, it is left out; got ${show(relayOwner.matches.map((m) => m.author))}`);
  const w = ok(a, 'widget');
  assert(w.total === 12 && sorted(keysOf(w)).join() === sorted(k.widgets).join(), `LC4: twelve widgets, each another author's, from everyone's point of view; got total ${w.total}`);
  const wo = ok(a, 'widget-owner');
  assert(wo.total === 0 && wo.matches.length === 0, `LC4: none from the owner's; got ${wo.total}`);
  const catOwner = ok(a, 'cat-owner');
  const cat = ok(a, 'cat');
  assert(catOwner.repeat && cat.repeat && catOwner.repeat.tapestryKey === k.cat && cat.repeat.tapestryKey === k.cat, `LC4: the repeat is cat from either point of view (computed outside it); got ${show({ owner: catOwner.repeat, everyone: cat.repeat })}`);
});

// ── LC5: the repeat agrees with create-concept ──

test('LC5: repeat is the concept create-concept answers already-exists with, and null exactly where create-concept makes one', async () => {
  const { k } = await seed();
  const repeats = { beagle: k.beagle, CAT: k.cat, cat: k.cat, avian: k.bird, set: k.set, Set: k.set };
  const fresh = ['bird', 'sets', 'mice', 'nostr relay', 'rover', 'held'];
  const names = [...Object.keys(repeats), ...fresh];
  // Every lookup first, then create-concept of each name: the repeats change nothing, and the ones it makes come last.
  const { a } = await runOver([
    ...names.map((n) => look(`look-${n}`, n)),
    ...names.map((n) => make(`make-${n}`, { name: n })),
  ]);
  for (const [n, key] of Object.entries(repeats)) {
    const m = a.req(`make-${n}`);
    assert(m.status === 200 && m.body.data.outcome === 'already-exists' && m.body.data.concept.conceptHeader === key, `LC5: (the path under test) create-concept answers ${n} already-exists with the seed's concept; got ${m.status} ${show(m.body).slice(0, 300)}`);
    const d = ok(a, `look-${n}`);
    assert(d.repeat && d.repeat.tapestryKey === m.body.data.concept.conceptHeader, `LC5: ${n}: repeat is the concept create-concept answers already-exists with (${ADR} Decision 3, K.repeatOf); got ${show(d.repeat)}`);
    assert(d.repeat.names && typeof d.repeat.firmware === 'boolean' && d.repeat.firmware === m.body.data.concept.firmware, `LC5: ${n}: the repeat carries the same facts as a match, its firmware flag create-concept's; got ${show(d.repeat)}`);
  }
  const avian = ok(a, 'look-avian');
  assert(avian.total === 0 && avian.repeat && avian.repeat.tapestryKey === k.bird, `LC5: avian: no concept is named avian now, yet the repeat is bird, made as avian (the name it was made with); got ${show({ total: avian.total, repeat: avian.repeat })}`);
  for (const n of fresh) {
    const m = a.req(`make-${n}`);
    assert(m.status === 200 && m.body.data.outcome === 'created', `LC5: (the path under test) create-concept makes ${n}; got ${m.status} ${show(m.body).slice(0, 300)}`);
    const d = ok(a, `look-${n}`);
    assert(d.repeat === null, `LC5: ${n}: no repeat, since create-concept makes one (a plural match, a renamed concept's new name, another author's, a word, a node that is no header); got ${show(d.repeat)}`);
  }
  const bird = ok(a, 'look-bird');
  assert(keysOf(bird).includes(k.bird), `LC5: bird is still a match by its singular, though no repeat; got ${show(bird.matches.map((m) => m.name))}`);
});

// ── LC6: refusals ──

test('LC6: concept with of=concepts is refused on concept; an unknown `of` is refused; a bad name is refused in create-concept\'s own words', async () => {
  const { a } = await main();
  refused(a, 'with-concept', 400, 'invalid-input', 'concept');
  refused(a, 'bad-of', 400, 'invalid-input', 'of');
  for (const [id, made] of [['bang', 'make-bang'], ['long', 'make-long']]) {
    const r = refused(a, id, 400, 'bad-name', 'name');
    const m = a.req(made);
    assert(m.body && m.body.code === 'bad-name', `LC6: (the path under test) create-concept refuses ${id} bad-name; got ${show(m.body)}`);
    assert(r.error === m.body.error, `LC6: ${id}: refused with create-concept's own words, since the name is cleaned with CN.cleanName and checked with CN.nameProblem as create-concept checks it (${ADR} Decision 2); got ${show(r.error)} beside ${show(m.body.error)}`);
  }
});

// ── LC7: paging and the cursor's scope ──

test('LC7: concept-mode pages run by tapestryKey, give every match once with the same total; a cursor of one mode is refused in the other', async () => {
  const { a, k } = await main();
  const first = ok(a, 'page-1');
  assert(first.matches.length === 5 && typeof first.cursor === 'string' && first.total === 12, `LC7: a page of 5 of 12 widgets with a cursor; got ${show({ n: first.matches.length, cursor: first.cursor, total: first.total })}`);
  const nodeCursor = ok(a, 'node-widget').cursor;
  assert(typeof nodeCursor === 'string', 'LC7: (the path under test) node mode pages the widgets too');
  const seen = [...keysOf(first)];
  const totals = [first.total];
  let cursor = first.cursor;
  for (let i = 0; i < 4 && cursor; i++) {
    const { a: b } = await runOver([
      look('next', 'widget', { limit: 5, cursor }),
      ...(i === 0 ? [
        get('concept-cursor-in-node-mode', { name: 'widget', pov: 'everyone', limit: 5, cursor }),
        look('node-cursor-in-concept-mode', 'widget', { limit: 5, cursor: nodeCursor }),
      ] : []),
    ]);
    if (i === 0) {
      refused(b, 'concept-cursor-in-node-mode', 400, 'invalid-cursor', 'cursor');
      refused(b, 'node-cursor-in-concept-mode', 400, 'invalid-cursor', 'cursor');
    }
    const d = ok(b, 'next');
    seen.push(...keysOf(d));
    totals.push(d.total);
    cursor = d.cursor;
  }
  assert(cursor === null, 'LC7: the last page answers a null cursor');
  assert(show(seen) === show(sorted(k.widgets)), `LC7: the pages give every widget once, in tapestryKey order; got ${show(seen)}`);
  assert(totals.every((t) => t === 12), `LC7: total is the same on every page; got ${show(totals)}`);
});

// ── LC8: node mode unchanged ──

test('LC8: node mode is unchanged: its matches carry no names and no firmware key', async () => {
  const { a, k } = await main();
  const d = ok(a, 'node-cat');
  const cat = byKey(d, k.cat);
  assert(cat, `LC8: node mode still finds the header named cat by its node name; got ${show(d.matches.map((m) => m.name))}`);
  const extra = d.matches.filter((m) => 'names' in m || 'firmware' in m);
  assert(extra.length === 0, `LC8: a node-mode match carries no names and no firmware (${ADR} Decision 2, "Node mode is unchanged"); got ${show(extra.slice(0, 2))}`);
  // The concept mode must exist for this to say anything: the same name in concept mode carries both.
  const c = byKey(ok(a, 'cat'), k.cat);
  assert(c && 'names' in c && 'firmware' in c, 'LC8: (the path under test) concept mode carries names and firmware');
});

// ── LC9: the command ──

test('LC9: graph lookup-name --name mice --of concepts answers as the route does', async () => {
  const { a, k } = await main();
  const c = a.cmd('cli');
  assert(c.code === 0, `LC9: the command exits 0; got ${c.code} ${String(c.stdout).slice(0, 300)} ${String(c.stderr).slice(0, 300)}`);
  const body = JSON.parse(c.stdout);
  assert(body.success === true && show(body.data.matches.map((m) => m.tapestryKey)) === show([k.mouse]), `LC9: the command finds mouse by its plural, as the route does; got ${show(body).slice(0, 400)}`);
});

// ── LC10: a read ──

test('LC10: concept mode writes nothing', async () => {
  const { a, file } = await main();
  ok(a, 'mice');
  const after = S.readState(file);
  const writes = (after.log || []).filter((l) => l.call === 'begin' || l.kind === 'write');
  // make-bang and make-long are refused before they write; any write transaction they open rolls back.
  const committed = (after.log || []).filter((l) => l.call === 'commit');
  assert(committed.length === 0, `LC10: nothing is committed; got ${show(committed).slice(0, 300)}`);
  void writes;
  assert(!after.nodes.some((n) => n.labels.includes('GraphChange')), 'LC10: no change entry is recorded');
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
