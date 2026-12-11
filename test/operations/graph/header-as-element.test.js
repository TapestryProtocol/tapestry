'use strict';
/**
 * graph add-to-concept and remove-from-concept take a concept header — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/49-a-concept-header-as-an-element.md (AC1–AC5, and
 *          AC6's declarations and internal command, over the fake; the live check covers the rest)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0049-a-concept-header-as-an-element.md
 *          (Decisions 1–5 and 7)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/49-a-concept-header-as-an-element.test-plan.md
 *
 * Stack-free: the real catalog in the harness's child process, over test/helpers/headerElementGraph.js's seed for
 * test/helpers/graphFake.js (it says what it changes in add-to-concept's seed), with the spy on everything that signs or
 * reads a key. MAIN adds concept headers to pet and reads pet's, beagle's and the concept-header concept's elements
 * before and after; REMOVE takes them out again over MAIN's graph, and UNDO puts beagle's header back with the fields
 * its change entry kept; REF holds every refusal, so its graph must end as it began; the locks have a run of their own.
 *
 *   HA1  [AC1] beagle's header, the instance's own, joins pet: directly under pet's superset; its JSON gains pet's
 *        section beside its word block and conceptHeader section, wordTypes gains pet, a z naming pet; the answer
 *   HA1b [AC1, AC6] the change entry; nothing signed; the internal command adds cat's header too
 *   HA2  [AC1] the same add again is already-element, with no entry, for a header kept in its JSON and one kept beside
 *   HA3  [AC2] mouse's header goes directly into lap pets, one of pet's sets: an n naming it, a z naming pet
 *   HA4  [AC3] list-elements on pet lists the headers and none of beagle's elements; beagle's header is still an element
 *        of the concept-header concept; beagle's elements, superset, sets and core nodes are as they were
 *   HA6  [AC4] remove-from-concept takes beagle's header out of pet: link, section (kept whole in the entry) and z go,
 *        its JSON as it was; still in the concept-header concept; list-elements drops it; the same call again is
 *        already-removed
 *   HA6b [AC4, AC2] out of lap pets, mouse's n and z go; json-data-type's section beside goes, its letter as it was
 *   HA6c [AC4] the fields the removal's entry kept put beagle's header back as it was
 *   HA7  [AC1, Decision 3] a firmware concept's header, json-data-type's, is kept beside: tapestryOwnSections, its letter
 *        and tags as they were, no z
 *   HA8  [AC1] another author's header, the nostr relay's, found only by its labels, is kept beside, its letter as it was
 *   HA9  [AC4, Decision 4] firmware's own header memberships (the manifest's elements.<category> existing-nodes) are
 *        refused firmware-membership, naming the installed-firmware list, which names them: word's header out of node
 *        type, golden retriever's out of dog breed
 *   HA10 [AC5, Decision 2] a header out of the concept-header concept, or a concept whose elements another operation
 *        makes, is refused made-elsewhere naming concept: delete-concept for the concept-header concept
 *   HA11 [AC5] a header into the concept-header concept or a core-node concept is refused made-elsewhere naming concept
 *   HA12 [AC5, Decisions 1 and 7] core nodes, a JSON schema, a property, a set and a graph rule are still refused
 *        made-elsewhere as the node, by add and remove; a core node's refusal names graph create-concept, and none names
 *        graph update-concept
 *   HA13 [AC5] a header whose section doesn't fit is refused invalid-fields, every problem named
 *   HA14 [AC5, AC6, Decision 7] the declarations say a concept header is taken, kept beside when firmware's; neither
 *        operation's words name update-concept; remove-from-concept's made-elsewhere covers the concept
 *   HA14b [AC5, AC6] their /docs entries and the catalog's rows say a concept header is taken
 *   HA15 [Decision 5] a header's add or removal takes its two locks in tapestryKey order, either way round; any other
 *        node keeps the node's lock, then the header's
 *   HA18 [AC4] a membership another author's letter claims for their header stays: author-claim
 *   HA19 [AC5] the refusal run changed nothing, recorded nothing and signed nothing
 *   HA20 move-element still refuses a concept header (story 49, Out of scope): its published made-elsewhere still names
 *        a concept header and no concept case (a guard of what the code does)
 *   HA21 [AC4, AC5, Amendment 1 item 1] another author's header whose only concept is pet, taken out of pet, is refused
 *        last-concept up front by node-has-a-concept's guard, in true words: its way on names graph add-to-concept and
 *        a firmware reinstall's pass 1d½, never delete-node, and no other write is blamed; nothing changes
 * HA5 is in update-concept.test.js, HA9b and HA16 in memberships-shared.test.js, HA17 in
 * memberships-agent-through-cli.test.js.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');
const H = require('../../helpers/headerElementGraph');
const MG = require('../../helpers/membershipGraph');

const { ROOT, OWNER, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph add-to-concept and remove-from-concept take a concept header');

const ADD = '/api/tapestry/graph/add-to-concept';
const RM = '/api/tapestry/graph/remove-from-concept';
const DECLS = ['add-to-concept', 'remove-from-concept'].map((n) => path.join(ROOT, `src/operations/catalog/graph/${n}.js`));
const ADR = 'ADR graph-operations-first-slice/0049';
const HAS_ELEMENT = 'HAS_ELEMENT';
const PROPERTY = 'tapestryOwnSections';
const BIG = 'ffffffff-ffff-4fff-bfff-fffffffffffe';
const dtag = require(path.join(ROOT, 'src/lib/dtag.js'));

function needDecls() {
  const missing = DECLS.find((f) => !fs.existsSync(f));
  if (missing) throw new Error(`${path.relative(ROOT, missing)} does not exist (story graph-operations-first-slice #22 built it)`);
}
const add = (id, node, concept, extra = {}, caller = 'owner') => ({ id, method: 'POST', url: ADD, caller, body: { node, concept, ...extra } });
const rm = (id, node, concept, extra = {}, caller = 'owner') => ({ id, method: 'POST', url: RM, caller, body: { node, concept, ...extra } });
/** list-elements from everyone's point of view, so another author's node counts as the instance's own do. */
const list = (id, concept) => ({ id, method: 'GET', url: `/api/tapestry/graph/list-elements?concept=${concept}&pov=everyone&limit=200`, caller: 'owner' });

/** One harness run over a state file; { r, a }. */
function runOn(file, requests, { cli = [], spy = false } = {}) {
  const dir = path.dirname(file);
  const r = S.runHarness({ spy, firmwareList: MG.firmwareListOf(S.readState(file)), scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir });
  return { r, a: S.answered(r) };
}
/** A fresh seed in a directory of its own; { file, k, u, seed }. `mutate(state, keys)` changes it first. */
async function fresh(mutate = null) {
  const seed = await H.seedHeaderElements();
  if (mutate) mutate(seed.state, seed.keys);
  const file = seed.file(tmp('header-as-element-'));
  return { file, k: seed.keys, u: seed.uuids, seed };
}

// ── reading a state ──
const nodeByKey = (g, key) => g.nodes.find((n) => n.props.tapestryKey === key) || null;
const entriesIn = (g) => g.nodes.filter((n) => n.labels.includes('GraphChange'));
const into = (g, key) => C.into(g, key, HAS_ELEMENT).sort();
const tagsBut = (g, key, type) => C.tagArrays(g, key).filter((t) => t[0] !== type);
const jsonTags = (g, key) => C.tags(g, key).filter((t) => t.type === 'json');
const ownSections = (g, key) => { const n = nodeByKey(g, key); const v = n && n.props[PROPERTY]; return typeof v === 'string' ? JSON.parse(v) : v; };
const changeOf = (d, name) => ((d && d.change && d.change.changes) || []).filter((c) => c.change === name);
const conceptKeys = (d) => ((d && d.concepts) || []).map((c) => c.concept);
const err = (body) => String(body && body.error);
const uuidOf = (g, key) => C.node(g, key).props.uuid;
const sortKeys = (o) => Object.fromEntries(Object.keys(o || {}).sort().map((k) => [k, o[k]]));
const same = (a, b) => show(sortKeys(a)) === show(sortKeys(b));
/** Every relationship but a tag's and the installed-firmware list's (story 110), as "TYPE from>to" by tapestryKey, sorted: what a write left of the class threads. */
function relLines(state) {
  const g = MG.withoutList(state);
  const keyOf = new Map(g.nodes.map((n) => [n.eid, n.props.tapestryKey]));
  return g.rels.filter((r) => r.type !== 'HAS_TAG').map((r) => `${r.type} ${keyOf.get(r.from)}>${keyOf.get(r.to)}`).sort();
}
const minus = (a, b) => { const left = [...b]; return a.filter((x) => { const i = left.indexOf(x); if (i < 0) return true; left.splice(i, 1); return false; }); };
/** The tapestryKeys a list-elements answer lists. */
function listed(x, id) {
  assert(x.status === 200 && x.body && x.body.data && Array.isArray(x.body.data.elements), `${id}: list-elements must answer 200 with elements; got ${x.status} ${show(x.body).slice(0, 300)}`);
  return x.body.data.elements.map((e) => e.tapestryKey).sort();
}

/** The transactions the fake logged from `from` on: [{ end, error, steps }]. */
function transactions(log, from = 0) {
  const out = [];
  let cur = null;
  for (const l of log.slice(from)) {
    if (l.call === 'begin') cur = { steps: [] };
    else if (l.call === 'commit' || l.call === 'rollback') { if (cur) out.push({ end: l.call, error: l.error || null, steps: cur.steps }); cur = null; } else if (cur) cur.steps.push(l);
  }
  return out;
}

// ── MAIN: concept headers join pet ──
const BEAGLE_FIELDS = { description: 'the beagles, filed as a kind of pet' };
let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    needDecls();
    const { file, k, u } = await fresh();
    const before = S.readState(file);
    const { a } = runOn(file, [
      list('pet-before', k.pet),
      list('beagle-before', k.beagle),
      add('ha1', k.beagle, k.pet, { fields: BEAGLE_FIELDS }),
      add('ha1-again', k.beagle, k.pet, { fields: BEAGLE_FIELDS }),
      add('ha3', k.mouse, k.pet, { set: k.lapPets, fields: { description: 'the mice, kept on laps' } }),
      add('ha7', k.jsonDataType, k.pet, { fields: { description: 'the JSON data types, filed as pets' } }),
      add('ha7-again', k.jsonDataType, k.pet, { fields: { description: 'the JSON data types, filed as pets' } }),
      add('ha8', k.relay, k.pet, { fields: { description: "another author's relays, filed as pets" } }),
      list('pet-after', k.pet),
      list('beagle-after', k.beagle),
      list('ch-after', k.conceptHeader),
    ], {
      spy: true,
      cli: [{ id: 'cli', argv: ['graph', 'add-to-concept', '--node', k.cat, '--concept', k.pet, '--fields', '{"description":"the cats, filed from the command"}'] }],
    });
    return { a, k, u, file, before, after: S.readState(file) };
  })();
  return MAIN;
}
async function ok(id) {
  const x = (await main()).a.req(id);
  assert(x.status === 200, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}

test('HA1 [AC1, Decisions 1 and 3]: beagle\'s header, the instance\'s own, joins pet directly under its superset; its JSON gains pet\'s section beside its word block and conceptHeader section, and a z naming pet', async () => {
  const d = await ok('ha1');
  const { k, before, after: g } = await main();
  assert(d.outcome === 'added' && d.concept === k.pet && d.set === null && d.kept === 'json-tag', `added to pet, its sections kept in its own JSON, as for any of the instance's own nodes (Decision 3); got ${show(d).slice(0, 400)}`);
  assert(d.node && d.node.tapestryKey === k.beagle && d.node.address === uuidOf(before, k.beagle) && d.node.name === 'beagle', `the answer's node is beagle's header, by its key, address and name; got ${show(d.node)}`);
  assert(show(into(g, k.beagle)) === show([k.conceptHeaderSuperset, k.petSuperset].sort()), `it is directly under pet's superset, and still under the concept-header concept's (AC1, AC3); got ${show(into(g, k.beagle))}`);
  const was = C.json(before, k.beagle);
  const j = C.json(g, k.beagle);
  assert(show(j.pet) === show({ name: 'beagle', slug: 'beagle', ...BEAGLE_FIELDS }), `pet's section holds the header's name, the slug its name gives, and the fields given; got ${show(j.pet)}`);
  assert(show(Object.keys(j)) === show(['word', 'conceptHeader', 'pet']) && show(j.conceptHeader) === show(was.conceptHeader), `the section sits beside its word block and its conceptHeader section, which is as it was; got ${show(j)}`);
  assert(show({ ...j.word, wordTypes: null }) === show({ ...was.word, wordTypes: null }) && show(j.word.wordTypes) === show(['word', 'conceptHeader', 'pet']), `its word block is as it was, wordTypes gaining pet at its end; got ${show(j.word)}`);
  assert(show(tagsBut(g, k.beagle, 'json')) === show([...tagsBut(before, k.beagle, 'json'), ['z', uuidOf(before, k.pet)]]), `its tags are as they were, with a z naming pet's header added, as create-element's tags are (Decision 3); got ${show(tagsBut(g, k.beagle, 'json'))}`);
  const jt = jsonTags(g, k.beagle);
  assert(jt.length === 1 && jt[0].key === jsonTags(before, k.beagle)[0].key, 'its one json tag is rewritten in place');
  assert(same(nodeByKey(g, k.beagle).props, nodeByKey(before, k.beagle).props) && show(nodeByKey(g, k.beagle).labels) === show(nodeByKey(before, k.beagle).labels), 'its node properties and labels are as they were');
  const cs = d.concepts || [];
  assert(cs[0] && cs[0].concept === k.pet && cs[0].key === 'pet' && cs[0].fits === true, `the named concept first, fitting; got ${show(cs)}`);
  const ch = cs.find((c) => c.concept === k.conceptHeader);
  assert(ch && ch.key === 'conceptHeader' && cs.length === 2, `then the concept-header concept, the one other concept it belongs to, reported; got ${show(cs)}`);
  assert(d.letterOutOfDate === true && d.cacheOutOfDate === false && show(d.differs) === show([]), `its letter now differs from it, never cached, nothing differs; got ${show({ l: d.letterOutOfDate, c: d.cacheOutOfDate, differs: d.differs })}`);
});

test('HA1b [AC1, AC6, story 22 Decision 14]: the change entry names the membership, the section, the z and wordTypes; nothing is signed; the internal command adds cat\'s header too', async () => {
  const d = await ok('ha1');
  const { a, k, before, after: g } = await main();
  assert(d.change && d.change.operation === 'graph add-to-concept' && show(d.change.by) === show({ role: 'owner', pubkey: OWNER }), `the owner's entry, through graph add-to-concept; got ${show(d.change).slice(0, 300)}`);
  const m = changeOf(d, 'membership-added');
  assert(m.length === 1 && m[0].type === HAS_ELEMENT && m[0].from === k.petSuperset && m[0].to === k.beagle && m[0].concept === k.pet, `membership-added, from pet's superset to the header; got ${show(m)}`);
  const sec = changeOf(d, 'section-added');
  assert(sec.length === 1 && sec[0].field === 'pet' && (sec[0].was === null || !('was' in sec[0])) && show(sec[0].now) === show({ name: 'beagle', slug: 'beagle', ...BEAGLE_FIELDS }) && sec[0].property === undefined, `section-added: pet's, in the header's own JSON; got ${show(sec)}`);
  const t = changeOf(d, 'tag-added');
  assert(t.length === 1 && t[0].field === 'z' && t[0].now === uuidOf(before, k.pet), `tag-added: the z naming pet; got ${show(t)}`);
  const w = changeOf(d, 'field-changed').filter((c) => c.field === 'word.wordTypes');
  assert(w.length === 1 && show(w[0].was) === show(['word', 'conceptHeader']) && show(w[0].now) === show(['word', 'conceptHeader', 'pet']), `wordTypes, was and now; got ${show(changeOf(d, 'field-changed'))}`);
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key: "Nothing is signed or sent" (AC1); the spy saw ${show(a.spy)}`);
  const c = a.cmd('cli');
  assert(c.code === 0, `the internal command adds a concept header too (AC6); got ${c.code} ${c.stdout} ${c.stderr}`);
  const body = JSON.parse(c.stdout);
  assert(body.data.outcome === 'added' && body.data.node.tapestryKey === k.cat && body.data.kept === 'json-tag' && show(body.data.change.by) === show({ role: 'local', pubkey: null }), `cat's header, added by the command, recorded as the command's; got ${show(body).slice(0, 300)}`);
  assert(C.json(g, k.cat).pet && C.json(g, k.cat).pet.description === 'the cats, filed from the command', "the command's fields are kept in cat's header's JSON");
});

test('HA2 [AC1]: the same add again changes nothing and answers already-element, with no entry, whether the header keeps its sections in its JSON or beside', async () => {
  for (const id of ['ha1-again', 'ha7-again']) {
    const d = await ok(id);
    assert(d.outcome === 'already-element' && d.change === null && show(d.differs) === show([]), `${id}: already-element, nothing recorded, nothing differs (AC1); got ${show(d).slice(0, 300)}`);
  }
  const { k, before, after: g } = await main();
  assert(C.into(g, k.beagle, HAS_ELEMENT).filter((x) => x === k.petSuperset).length === 1, 'one link from pet\'s superset, not two');
  const made = (s) => S.entriesOf(s).filter((e) => Array.isArray(e.changes) && e.changes.some((c) => c.change === 'membership-added' && c.to === k.beagle && c.concept === k.pet));
  assert(made(before).length === 0 && made(g).length === 1, `one entry records beagle's header joining pet; got ${made(g).length}`);
});

test('HA3 [AC2]: mouse\'s header goes directly into lap pets, one of pet\'s sets: its link runs from the set, with an n naming it and a z naming pet', async () => {
  const d = await ok('ha3');
  const { k, before, after: g } = await main();
  assert(d.outcome === 'added' && d.set === k.lapPets && d.kept === 'json-tag', `added, into lap pets; got ${show(d).slice(0, 300)}`);
  assert(show(into(g, k.mouse)) === show([k.conceptHeaderSuperset, k.lapPets].sort()), `directly in lap pets, not under pet's superset (AC2); got ${show(into(g, k.mouse))}`);
  const j = C.json(g, k.mouse);
  assert(show(j.pet) === show({ name: 'mouse', slug: 'mouse', description: 'the mice, kept on laps' }) && show(j.word.wordTypes) === show(['word', 'conceptHeader', 'pet']), `pet's section, and pet in wordTypes; got ${show(j)}`);
  const added = C.tagArrays(g, k.mouse).filter((t) => t[0] !== 'json').slice(tagsBut(before, k.mouse, 'json').length);
  assert(show(added) === show([['z', uuidOf(before, k.pet)], ['n', uuidOf(before, k.lapPets)]]), `a z naming pet and an n naming lap pets are added, as for any node put in a set; got ${show(added)}`);
  const m = changeOf(d, 'membership-added');
  assert(m.length === 1 && m[0].from === k.lapPets && m[0].to === k.mouse, `the entry's membership runs from lap pets; got ${show(m)}`);
  assert((d.concepts || [])[0] && d.concepts[0].concept === k.pet && d.concepts[0].fits === true, `pet judges it and it fits; got ${show(d.concepts)}`);
});

test('HA4 [AC3]: list-elements on pet lists the headers added and none of beagle\'s elements; beagle\'s header is still in the concept-header concept, and its own elements, superset, sets and core nodes are as they were', async () => {
  await ok('ha1');
  const { a, k, before, after: g } = await main();
  const petBefore = listed(a.req('pet-before'), 'pet-before');
  const petAfter = listed(a.req('pet-after'), 'pet-after');
  const headers = [k.beagle, k.mouse, k.jsonDataType, k.relay];
  assert(show(petAfter) === show([...new Set([...petBefore, ...headers])].sort()), `pet's elements are as they were with the four headers added, and nothing else: B reaching A's header doesn't reach A's elements (AC3); added ${show(minus(petAfter, petBefore))}, gone ${show(minus(petBefore, petAfter))}`);
  const beagleBefore = listed(a.req('beagle-before'), 'beagle-before');
  const beagleAfter = listed(a.req('beagle-after'), 'beagle-after');
  assert(show(beagleAfter) === show(beagleBefore), `beagle's elements are as they were; added ${show(minus(beagleAfter, beagleBefore))}, gone ${show(minus(beagleBefore, beagleAfter))}`);
  for (const n of ['rover', 'lucky', 'odie', 'fetch']) assert(beagleBefore.includes(k[n]) && !petAfter.includes(k[n]), `${n}, an element of beagle and not of pet, isn't listed among pet's`);
  assert(listed(a.req('ch-after'), 'ch-after').includes(k.beagle), "beagle's header is still listed among the concept-header concept's elements (AC3)");
  const gained = minus(relLines(g), relLines(before));
  const lost = minus(relLines(before), relLines(g));
  const want = [[k.petSuperset, k.beagle], [k.lapPets, k.mouse], [k.petSuperset, k.jsonDataType], [k.petSuperset, k.relay], [k.petSuperset, k.cat]].map(([f, t]) => `${HAS_ELEMENT} ${f}>${t}`).sort();
  assert(show(lost) === show([]) && show(gained.sort()) === show(want), `the only class-thread links made are the five memberships, and none is taken out: every link of beagle's superset and sets, and the header's IS_THE_CONCEPT_FOR, is as it was; gained ${show(gained)}, lost ${show(lost)}`);
  const cores = Object.entries(k.beagleNodes).filter(([role]) => role !== 'conceptHeader').map(([, key]) => key);
  assert(show(C.facts(g, cores)) === show(C.facts(before, cores)), "beagle's superset, JSON schema, properties and graphs are as they were: its names, slug, description, schema and properties (AC3)");
  assert(show(C.tagArrays(g, k.beagle).filter((t) => ['names', 'slug', 'd'].includes(t[0]))) === show(C.tagArrays(before, k.beagle).filter((t) => ['names', 'slug', 'd'].includes(t[0]))), "beagle's names, slug and d tags are as they were");
});

test('HA7 [AC1, Decision 3]: a firmware concept\'s header, json-data-type\'s, is kept beside: pet\'s section in tapestryOwnSections, its letter, tags and json tag as firmware made them, and no z', async () => {
  const d = await ok('ha7');
  const { k, before, after: g } = await main();
  assert(d.outcome === 'added' && d.kept === 'beside', `added, kept beside: a firmware reinstall rebuilds its header from its definition, so its JSON is never written (Decision 3); got ${show(d).slice(0, 300)}`);
  const name = nodeByKey(before, k.jsonDataType).props.name;
  assert(same(ownSections(g, k.jsonDataType), { pet: { name, slug: dtag.slug(name), description: 'the JSON data types, filed as pets' } }), `tapestryOwnSections holds pet's section; got ${show(ownSections(g, k.jsonDataType))}`);
  assert(show(C.tagArrays(g, k.jsonDataType)) === show(C.tagArrays(before, k.jsonDataType)), 'its tags, its json tag among them, are as firmware made them: no z, no section in its JSON');
  assert(into(g, k.jsonDataType).includes(k.petSuperset), 'it is under pet\'s superset');
  assert(d.letterOutOfDate === false && changeOf(d, 'tag-added').length === 0 && changeOf(d, 'field-changed').length === 0, `no letter out of date, no tag, no wordTypes; got ${show(d.change && d.change.changes)}`);
  const sec = changeOf(d, 'section-added');
  assert(sec.length === 1 && sec[0].property === PROPERTY && sec[0].field === 'pet', `section-added, naming the property it is kept in; got ${show(sec)}`);
  assert((d.concepts || [])[0] && d.concepts[0].concept === k.pet && d.concepts[0].fits === true, `pet judges its JSON with the section laid over, and it fits; got ${show(d.concepts)}`);
});

test('HA8 [AC1, Decision 1]: another author\'s header, the nostr relay\'s, found only by its labels, is kept beside: their letter as it was', async () => {
  const d = await ok('ha8');
  const { k, before, after: g } = await main();
  assert(d.outcome === 'added' && d.kept === 'beside' && d.node.tapestryKey === k.relay, `added, kept beside, as any of another author's nodes is; got ${show(d).slice(0, 300)}`);
  assert(same(ownSections(g, k.relay), { pet: { name: 'nostr relay', slug: 'nostr-relay', description: "another author's relays, filed as pets" } }), `tapestryOwnSections holds pet's section; got ${show(ownSections(g, k.relay))}`);
  assert(show(C.tagArrays(g, k.relay)) === show(C.tagArrays(before, k.relay)), 'their letter, its tags and json tag, is as the graph recorded it');
  assert(show(into(g, k.relay)) === show([k.petSuperset]), 'it is under pet\'s superset');
});

// ── REMOVE and UNDO, over MAIN's graph ──
let REMOVE = null;
function removeRun() {
  if (REMOVE) return REMOVE;
  REMOVE = (async () => {
    const m = await main();
    const { file, k } = m;
    const { a } = runOn(file, [
      rm('ha6', k.beagle, k.pet),
      rm('ha6-again', k.beagle, k.pet),
      list('pet-removed', k.pet),
      list('ch-removed', k.conceptHeader),
      rm('ha6-set', k.mouse, k.pet, { set: k.lapPets }),
      rm('ha6-beside', k.jsonDataType, k.pet),
    ], { spy: true });
    return { a, k, file, before: m.before, added: m.after, after: S.readState(file) };
  })();
  return REMOVE;
}
async function removed(id) {
  needDecls();
  const x = (await removeRun()).a.req(id);
  assert(x.status === 200, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}
let UNDO = null;
function undoRun() {
  if (UNDO) return UNDO;
  UNDO = (async () => {
    const d = await removed('ha6');
    const { file, k } = await removeRun();
    const sec = changeOf(d, 'section-removed').find((c) => c.field === 'pet');
    assert(sec && sec.was && typeof sec.was === 'object', `the removal's entry keeps pet's section whole; got ${show(d.change)}`);
    const { name, slug, ...fields } = sec.was;
    void name; void slug;
    const { a } = runOn(file, [add('undo', k.beagle, k.pet, { fields })]);
    return { a, k, was: sec.was, after: S.readState(file) };
  })();
  return UNDO;
}

test('HA6 [AC4]: remove-from-concept takes beagle\'s header out of pet: the link, pet\'s section and its z go, its JSON is as it was before the add, and it is still in the concept-header concept', async () => {
  const d = await removed('ha6');
  const { k, before, after: g } = await removeRun();
  assert(d.outcome === 'removed' && d.kept === 'json-tag' && d.node.tapestryKey === k.beagle, `removed; got ${show(d).slice(0, 400)}`);
  assert(Array.isArray(d.links) && d.links.length === 1 && d.links[0].from === k.petSuperset && d.links[0].to === k.beagle, `the link from pet's superset is taken out; got ${show(d.links)}`);
  assert(show((d.left || []).map((c) => c.concept)) === show([k.pet]) && (d.concepts || []).some((c) => c.concept === k.conceptHeader), `it left pet alone and is still in the concept-header concept (AC3, AC4); got left ${show(d.left)}, concepts ${show(d.concepts)}`);
  assert(show(into(g, k.beagle)) === show([k.conceptHeaderSuperset]), `only the concept-header concept's superset still holds it; got ${show(into(g, k.beagle))}`);
  assert(show(C.json(g, k.beagle)) === show(C.json(before, k.beagle)), `its JSON is as it was before the add: pet's section and key gone, word block and conceptHeader section kept; got ${show(C.json(g, k.beagle))}`);
  assert(show(C.tagArrays(g, k.beagle).filter((t) => t[0] !== 'json')) === show(tagsBut(before, k.beagle, 'json')), 'its z naming pet is gone; its other tags stay');
  const sec = changeOf(d, 'section-removed');
  assert(sec.length === 1 && sec[0].field === 'pet' && show(sec[0].was) === show({ name: 'beagle', slug: 'beagle', ...BEAGLE_FIELDS }), `the entry keeps pet's section whole (AC4); got ${show(sec)}`);
  assert(changeOf(d, 'tag-removed').some((t) => t.field === 'z' && t.was === uuidOf(before, k.pet)), `the entry records the z taken out; got ${show(changeOf(d, 'tag-removed'))}`);
  const again = await removed('ha6-again');
  assert(again.outcome === 'already-removed' && again.change === null, `the same call again: already-removed, nothing recorded; got ${show(again).slice(0, 300)}`);
  const { a } = await removeRun();
  assert(!listed(a.req('pet-removed'), 'pet-removed').includes(k.beagle), 'list-elements on pet no longer lists it');
  assert(listed(a.req('ch-removed'), 'ch-removed').includes(k.beagle), 'and the concept-header concept still does');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signed; the spy saw ${show(a.spy)}`);
});

test('HA6b [AC4, AC2]: out of lap pets, mouse\'s header leaves pet, with its n and its z; json-data-type\'s section beside goes, its letter as firmware made it', async () => {
  const s = await removed('ha6-set');
  const { k, before, after: g } = await removeRun();
  assert(s.outcome === 'removed' && show((s.left || []).map((c) => c.concept)) === show([k.pet]), `mouse's header leaves pet, which reached it only through lap pets; got ${show(s).slice(0, 400)}`);
  assert(show(into(g, k.mouse)) === show([k.conceptHeaderSuperset]), `only the concept-header concept's superset still holds it; got ${show(into(g, k.mouse))}`);
  assert(show(C.json(g, k.mouse)) === show(C.json(before, k.mouse)) && show(tagsBut(g, k.mouse, 'json')) === show(tagsBut(before, k.mouse, 'json')), 'its JSON and tags are as they were before the add: the n naming lap pets and the z naming pet are gone');
  const b = await removed('ha6-beside');
  assert(b.outcome === 'removed' && b.kept === 'beside', `json-data-type's header: removed, beside; got ${show(b).slice(0, 300)}`);
  assert(ownSections(g, k.jsonDataType) === undefined || ownSections(g, k.jsonDataType) === null, `its last section beside goes, and the property with it; got ${show(ownSections(g, k.jsonDataType))}`);
  assert(show(C.tagArrays(g, k.jsonDataType)) === show(C.tagArrays(before, k.jsonDataType)), 'its letter, tags and json tag, is as firmware made it');
});

test('HA6c [AC4]: adding beagle\'s header back with the fields its removal\'s entry kept puts pet\'s section back as it was', async () => {
  const { a, k, was, after: g } = await undoRun();
  const x = a.req('undo');
  assert(x.status === 200 && x.body.data.outcome === 'added', `added back; got ${x.status} ${show(x.body).slice(0, 300)}`);
  assert(show(C.json(g, k.beagle).pet) === show(was), `pet's section is the one the entry kept; got ${show(C.json(g, k.beagle).pet)}`);
  assert(into(g, k.beagle).includes(k.petSuperset), 'it is under pet\'s superset again');
});

// ── REF: every refusal, over a graph that must end as it began ──
/** The nodes another operation looks after, each with the operation its refusal names (Decisions 1 and 7). */
const LOOKED_AFTER = (k) => ([
  ['superset', k.beagleNodes.superset, /graph create-concept/],
  ['primary-property', k.beagleNodes.primaryProperty, /graph create-concept/],
  ['properties-set', k.beagleNodes.properties, /graph create-concept/],
  ['property-tree-graph', k.beagleNodes.propertyTreeGraph, /graph create-concept/],
  ['concept-graph', k.beagleNodes.conceptGraph, /graph create-concept/],
  ['core-nodes-graph', k.beagleNodes.coreNodesGraph, /graph create-concept/],
  ['json-schema', k.beagleNodes.jsonSchema, /set-schema/],
  ['property', k.propertyNode, /update-property/],
  ['set', k.walkers, /link-set/],
  ['graph-rule', k.ruleElement, /rulebook/],
]);
let REF = null;
function ref() {
  if (REF) return REF;
  REF = (async () => {
    needDecls();
    const { file, k } = await fresh();
    const before = S.readState(file);
    const { a } = runOn(file, [
      // Decision 2: a header taken out of a concept whose elements another operation makes
      rm('ha10-ch', k.beagle, k.conceptHeader),
      rm('ha10-superset', k.beagle, k.fw.superset),
      rm('ha10-json-schema', k.beagle, k.fw['json-schema']),
      rm('ha10-set', k.beagle, k.fw.set),
      // AC5: a header put into one
      add('ha11-ch', k.beagle, k.conceptHeader),
      add('ha11-core-nodes-graph', k.beagle, k.fw['core-nodes-graph']),
      // Decisions 1 and 7: the nodes another operation looks after, as the node
      ...LOOKED_AFTER(k).flatMap(([slug, key]) => [add(`ha12-add-${slug}`, key, k.pet, { fields: { description: 'x' } }), rm(`ha12-rm-${slug}`, key, k.pet)]),
      // AC5: sections that don't fit
      add('ha13-type', k.beagle, k.gadget, { fields: { size: 'big' } }),
      add('ha13-missing', k.mouse, k.gadget),
      add('ha13-pet', k.beagle, k.pet),
      // AC4, Decision 4: firmware's own header memberships
      rm('ha9-word', k.word, k.nodeType),
      rm('ha9-golden', k.goldenRetriever, k.dogBreed),
      // AC4: another author's claim
      rm('ha18-claim', k.claimedHeader, k.pet),
    ], { spy: true });
    return { a, k, file, before };
  })();
  return REF;
}
async function refused(id, status, code) {
  const x = (await ref()).a.req(id);
  assert(x.status === status && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body;
}

test('HA9 [AC4, Decision 4; story 110 AC3]: firmware\'s own header memberships, which the installed-firmware list names as the manifest\'s elements.<category> existing-nodes make them, are refused firmware-membership, naming the list and the membership', async () => {
  const { k, before } = await ref();
  const list = `the installed-firmware list (39999:${S.TA}:installed-firmware)`;
  for (const [id, header, superset] of [['ha9-word', k.word, k.nodeTypeSuperset], ['ha9-golden', k.goldenRetriever, k.dogBreedSuperset]]) {
    const body = await refused(id, 409, 'firmware-membership');
    const words = `which names the membership of ${uuidOf(before, header)} in ${uuidOf(before, superset)}`;
    assert(body.input === 'node' && err(body).includes(list) && err(body).includes(words),
      `${id}: firmware-membership, naming the list, which names the header in its parent concept's superset, as install's pass 1c wires it and a reinstall would wire it again (Decision 4); got ${show(body)}`);
  }
});

test('HA10 [AC5, Decision 2]: a header taken out of the concept-header concept, or out of a concept whose elements another operation makes, is refused made-elsewhere naming concept', async () => {
  const ch = await refused('ha10-ch', 409, 'made-elsewhere');
  assert(ch.input === 'concept' && /delete-concept/.test(err(ch)), `out of the concept-header concept: made-elsewhere, naming concept, saying a header leaves it only with its concept (graph delete-concept, A10.17) (Decision 2); got ${show(ch)}`);
  for (const [id, op] of [['ha10-superset', /graph create-concept/], ['ha10-json-schema', /graph create-concept/], ['ha10-set', /graph create-set/]]) {
    const body = await refused(id, 409, 'made-elsewhere');
    assert(body.input === 'concept' && op.test(err(body)), `${id}: made-elsewhere, naming concept and the operation that makes its elements (${op}); got ${show(body)}`);
  }
  for (const id of ['ha10-ch', 'ha10-superset', 'ha10-json-schema', 'ha10-set']) assert(!/update-concept/.test(err((await ref()).a.req(id).body)), `${id}: never names graph update-concept (AC5)`);
});

test('HA11 [AC5]: a header put into the concept-header concept or a core-node concept is refused made-elsewhere naming concept and graph create-concept', async () => {
  for (const id of ['ha11-ch', 'ha11-core-nodes-graph']) {
    const body = await refused(id, 409, 'made-elsewhere');
    assert(body.input === 'concept' && /graph create-concept/.test(err(body)) && !/update-concept/.test(err(body)), `${id}: made-elsewhere, naming concept and graph create-concept, never update-concept; got ${show(body)}`);
  }
});

test('HA12 [AC5, Decisions 1 and 7]: core nodes, a JSON schema, a property, a set and a graph rule are still refused made-elsewhere as the node; a core node\'s refusal names graph create-concept, and none names update-concept', async () => {
  const { k } = await ref();
  for (const [slug, , op] of LOOKED_AFTER(k)) {
    for (const id of [`ha12-add-${slug}`, `ha12-rm-${slug}`]) {
      const body = await refused(id, 409, 'made-elsewhere');
      assert(body.input === 'node' && op.test(err(body)) && !/update-concept/.test(err(body)), `${id}: made-elsewhere naming node and ${op}, and never graph update-concept, which changes a concept's names, not its nodes' memberships (Decision 7); got ${show(body)}`);
    }
  }
});

test('HA13 [AC5]: a header whose section doesn\'t fit the concept\'s schema is refused invalid-fields by element-fits-schema, every problem named', async () => {
  const type = await refused('ha13-type', 400, 'invalid-fields');
  assert(type.rule === 'element-fits-schema' && /gadget\.size/.test(err(type)) && /integer/.test(err(type)), `gadget wants size, an integer: named; got ${show(type)}`);
  const missing = await refused('ha13-missing', 400, 'invalid-fields');
  assert(/gadget\.size`? is required/.test(err(missing)), `a required field left out is named, never filled in; got ${err(missing)}`);
  const pet = await refused('ha13-pet', 400, 'invalid-fields');
  assert(/pet\.description/.test(err(pet)), `pet wants a description: named; got ${err(pet)}`);
});

test('HA18 [AC4]: a membership another author\'s letter claims for their header stays: author-claim, naming the tag and its author', async () => {
  const { k, before } = await ref();
  const body = await refused('ha18-claim', 409, 'author-claim');
  const author = nodeByKey(before, k.claimedHeader).props.pubkey;
  assert(body.input === 'node' && err(body).includes(author) && err(body).includes(uuidOf(before, k.pet)), `author-claim names its letter's z, naming pet, and its author; got ${show(body)}`);
});

test('HA19 [AC5]: the refusal run changed nothing, recorded nothing and signed nothing', async () => {
  await refused('ha10-ch', 409, 'made-elsewhere');
  await refused('ha13-type', 400, 'invalid-fields');
  const { file, before, a } = await ref();
  const after = S.readState(file);
  assert(entriesIn(after).length === entriesIn(before).length, `no change entry was recorded; ${entriesIn(before).length} before, ${entriesIn(after).length} after`);
  const [x, y] = [MG.withoutList(after), MG.withoutList(before)];
  assert(show(x.nodes) === show(y.nodes) && show(x.rels) === show(y.rels), 'the graph is as it was: every refusal comes before anything is written');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signed or read a key; the spy saw ${show(a.spy)}`);
});

// ── Decision 5: the locks ──
test('HA15 [Decision 5]: a header\'s add or removal takes its two locks in tapestryKey order, either way round, before any read but its labels\'; any other node keeps the node\'s lock, then the header\'s', async () => {
  needDecls();
  // Command Beagle's key is made the largest, so "the node, then the header" and "in key order" differ for it.
  const { file, k } = await fresh((s, keys) => {
    const n = s.nodes.find((x) => x.props.tapestryKey === keys.commandBeagle);
    n.props.tapestryKey = BIG;
    keys.commandBeagle = BIG;
  });
  const from = S.readState(file).log.length;
  const calls = [
    add('lk-a', k.beagle, k.pet, { fields: BEAGLE_FIELDS }),
    add('lk-b', k.pet, k.beagle, { fields: { description: 'the pets, filed as a kind of beagle' } }),
    rm('lk-c', k.beagle, k.pet),
    rm('lk-d', k.pet, k.beagle),
    add('lk-e', k.commandBeagle, k.pet, { fields: { description: 'locked' } }),
    rm('lk-f', k.commandBeagle, k.pet),
  ];
  const { a } = runOn(file, calls);
  const want = { 'lk-a': 'added', 'lk-b': 'added', 'lk-c': 'removed', 'lk-d': 'removed', 'lk-e': 'added', 'lk-f': 'removed' };
  for (const [id, outcome] of Object.entries(want)) {
    const x = a.req(id);
    assert(x.status === 200 && x.body.data.outcome === outcome, `the path under test ran: ${id} ${outcome}; got ${x.status} ${show(x.body).slice(0, 400)}`);
  }
  const txns = transactions(S.readState(file).log, from);
  assert(txns.length === calls.length && txns.every((t) => t.end === 'commit'), `one committed transaction for each call; got ${show(txns.map((t) => t.end))}`);
  const pair = [k.beagle, k.pet].sort();
  const order = { 'lk-a': pair, 'lk-b': pair, 'lk-c': pair, 'lk-d': pair, 'lk-e': [BIG, k.pet], 'lk-f': [BIG, k.pet] };
  calls.forEach((c, i) => {
    const t = txns[i];
    const firstWrite = t.steps.findIndex((x) => x.call === 'tx.run');
    const four = t.steps.filter((x) => x.call === 'tx.run').slice(0, 4);
    const keys = four.map((x) => (Array.isArray(x.keys) ? x.keys.join(',') : null));
    const [p, q] = order[c.id];
    assert(four.length === 4 && four.every((x) => x.kind === 'copies') && show(keys) === show([p, p, q, q]),
      `${c.id}: its first writes are its two locks, ${c.body.node === k.commandBeagle ? 'the node\'s, then the concept header\'s, as ADR 0022 Decision 4 has it' : 'the two headers\' in tapestryKey order, so add A→B and add B→A can\'t each hold one and wait for the other (Decision 5)'}; got ${show(keys)}`);
    if (c.url === ADD) {
      const pre = t.steps.slice(0, firstWrite);
      assert(pre.length <= 1 && pre.every((x) => x.call === 'tx.read'), `${c.id}: before its locks it reads at most the node's labels, which never change; got ${show(pre)}`);
    }
  });
});

// ── Decision 7: the words ──
/** A text's sentences: split after a full stop, a question mark or an exclamation mark. */
const sentences = (text) => String(text || '').split(/(?<=[.?!])\s+/);
/** A concept header as a node: "concept header", never "the concept's header", which names the concept's own. */
const HEADER = /\bconcept headers?\b/i;
function declOf(name) {
  needDecls();
  return require(path.join(ROOT, `src/operations/catalog/graph/${name}.js`));
}

test('HA14 [AC5, AC6, Decision 7]: both declarations say a concept header is taken, kept beside when firmware\'s or another author\'s; neither names update-concept; remove-from-concept\'s made-elsewhere covers the concept-header concept', () => {
  for (const name of ['add-to-concept', 'remove-from-concept']) {
    const d = declOf(name);
    const description = String(d.description || '');
    const taken = sentences(description).filter((x) => HEADER.test(x) && !/refus/i.test(x));
    assert(taken.length > 0, `${name}'s description has a sentence saying a concept header is taken as the node, not refused (AC5, Decision 7); its sentences naming a header are ${show(sentences(description).filter((x) => HEADER.test(x)))}`);
    assert(!/update-concept/.test(description), `${name}'s description never names graph update-concept for a header's memberships (AC5); got ${show(sentences(description).filter((x) => /update-concept/.test(x)))}`);
    const me = (d.refusals || []).find((r) => r.code === 'made-elsewhere');
    assert(me && !/update-concept/.test(me.when), `${name}'s published made-elsewhere never names graph update-concept: a core node's names graph create-concept, and a header isn't one of them (Decision 7); got ${show(me && me.when)}`);
  }
  const addDescription = String(declOf('add-to-concept').description || '');
  assert(sentences(addDescription).some((x) => HEADER.test(x) && /beside/.test(x) && /firmware/i.test(x)), `add-to-concept's description says a firmware concept's header is kept beside (Decision 3, Decision 7); its sentences naming a header are ${show(sentences(addDescription).filter((x) => HEADER.test(x)))}`);
  const rmMe = (declOf('remove-from-concept').refusals || []).find((r) => r.code === 'made-elsewhere');
  assert(rmMe && /delete-concept/.test(rmMe.when) && /concept-header concept|concept header concept/i.test(rmMe.when), `remove-from-concept's made-elsewhere gains the concept case: a header leaves the concept-header concept only with its concept (graph delete-concept) (Decision 2); got ${show(rmMe && rmMe.when)}`);
});

test('HA14b [AC5, AC6]: the /docs entries carry those words, and the catalog\'s two rows say a concept header is taken', () => {
  needDecls();
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths;
    const out = {};
    for (const r of [${JSON.stringify(ADD)}, ${JSON.stringify(RM)}]) out[r] = p[r] && p[r].post ? String(p[r].post.description || '') : null;
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('header-as-element-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const docs = line ? JSON.parse(line) : {};
  for (const r of [ADD, RM]) {
    assert(typeof docs[r] === 'string' && sentences(docs[r]).some((x) => HEADER.test(x) && !/refus/i.test(x)), `/docs POST ${r} says a concept header is taken (AC5, AC6); got ${show(docs[r]).slice(0, 300)} ${(child.stderr || '').slice(-200)}`);
  }
  const lines = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n');
  for (const name of ['add-to-concept', 'remove-from-concept']) {
    const row = lines.find((l) => l.startsWith(`| \`${name}\` |`)) || '';
    const cells = row.split(' | ');
    assert(cells.length > 2 && HEADER.test(cells[1]), `${name}'s catalog row says, in what it does, that a concept header is taken (AC5; Decision 7); got ${show(cells[1]).slice(0, 400)}`);
    assert(row.includes('graph-operations-first-slice/0049'), `${name}'s row names ${ADR}`);
    assert(!/update-concept/.test(row), `${name}'s row never names update-concept`);
  }
});

test('HA20 (story 49, Out of scope): move-element still refuses a concept header: its published made-elsewhere still names a concept header, and no concept case (a guard of what the code does)', () => {
  const mv = require(path.join(ROOT, 'src/operations/catalog/graph/move-element.js'));
  const me = (mv.refusals || []).find((r) => r.code === 'made-elsewhere');
  assert(me && HEADER.test(me.when), `move-element refuses a header as the node (moving a header between sets is out of story 49's scope), so its published made-elsewhere must still say so, whatever remove-from-concept's now says (it shares _memberships.js's MADE_ELSEWHERE_REMOVE today); got ${show(me && me.when)}`);
  assert(!/delete-concept/.test(me.when), `move-element takes no concept, so its made-elsewhere has no concept case; got ${show(me.when)}`);
});

// ── Amendment 1, item 1: a header the guard judges like any node ──
// The relay's header is another author's, in no concept, as an import leaves it before a reinstall's pass 1d½ wires
// it into the concept-header concept. Once it is in pet, pet is its only concept, so taking it out of pet would leave
// it in no concept but word. Two runs over one fresh seed: the add, then the removal, each read back after it ran.
let GAP = null;
function gapRuns() {
  if (GAP) return GAP;
  GAP = (async () => {
    needDecls();
    const { file, k } = await fresh();
    const added = runOn(file, [add('ha21-add', k.relay, k.pet, { fields: { description: "another author's relays, filed as pets" } })]).a;
    const between = S.readState(file);
    const removedRun = runOn(file, [rm('ha21-rm', k.relay, k.pet)], { spy: true }).a;
    return { k, added, between, removedRun, after: S.readState(file) };
  })();
  return GAP;
}

test('HA21 [AC4, AC5, Amendment 1 item 1]: another author\'s header whose only concept is pet, taken out of pet, is refused last-concept up front by the guard, in true words, and nothing changes', async () => {
  const { k, added, between, removedRun, after } = await gapRuns();
  const a = added.req('ha21-add');
  const x = removedRun.req('ha21-rm');
  assert(a.status === 200 && a.body.data.outcome === 'added', `the path under test ran: the relay's header, another author's, in no concept, was added to pet first, so pet is its only concept; got the add ${a.status} ${show(a.body).slice(0, 300)}; the removal answered ${x.status} ${show(x.body).slice(0, 300)}`);
  assert(show(C.into(between, k.relay, HAS_ELEMENT)) === show([k.petSuperset]), `the premise: pet's superset is the only thing holding it; got ${show(C.into(between, k.relay, HAS_ELEMENT))}`);
  assert(x.status === 409 && x.body.code === 'last-concept' && x.body.rule === 'node-has-a-concept', `refused 409 last-concept by the rule node-has-a-concept (Amendment 1, item 1); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const words = err(x.body);
  assert(/would leave it an element of no concept but word/.test(words), `it says the removal would leave the header in no concept but word; got ${show(words)}`);
  assert(/graph add-to-concept/.test(words) && /reinstall/i.test(words) && /concept-header concept/.test(words) && /1d½/.test(words),
    `its way on names graph add-to-concept, and says a firmware reinstall wires every concept header into the concept-header concept (pass 1d½) (Amendment 1, item 1); got ${show(words)}`);
  assert(!/delete-node/.test(words), `it never names graph delete-node, which refuses a header; got ${show(words)}`);
  assert(!/while this call ran|another write/i.test(words), `it doesn't say another write took the header's other concepts away: the guard answers before any write, and none did (Amendment 1, item 1); got ${show(words)}`);
  assert(show(after.nodes) === show(between.nodes) && show(after.rels) === show(between.rels) && entriesIn(after).length === entriesIn(between).length,
    'nothing changes and nothing is recorded: the graph is as the add left it');
  assert(Array.isArray(removedRun.spy) && removedRun.spy.length === 0, `nothing signed; the spy saw ${show(removedRun.spy)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
