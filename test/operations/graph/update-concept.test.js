'use strict';
/**
 * graph update-concept — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/16-create-concept-and-update-concept.md (AC5–AC8 over
 *          the fake; the live check covers the rest)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0016-create-concept-and-update-concept.md
 *          (Decisions 2, 4–6, 9–11, 13)
 *
 * Stack-free, over test/helpers/conceptGraph.js's seed (it says what the graph holds). Two harness runs share one state:
 * the first makes lamp/lamps and dog-house with graph create-concept, the second changes them and the seeded concepts.
 *
 *   UC1  a rename of a concept with no event: its names, tapestryValue, titles, core-node names and default
 *        descriptions follow; its slugs, key, labels, address, d-tags and tapestryKeys stay; its entry names each field
 *        changed, was and now, and the core nodes renamed; no letter is out of date
 *   UC2  a rename of a lettered concept (beagle): a value edited by hand stays, the rest follows, its elements still read
 *        as its elements, and the answer says its letter is out of date
 *   UC3  a slug: the slug tag changes and oSlugs stays; a slug is checked for its shape alone (story
 *        graph-operations-first-slice #103, ADR 0103 Decision 6), so create-concept named by the new slug makes a
 *        second concept that holds it too; the name the concept was made with, and a name that gives its address and
 *        the slug it was made with, answer already-exists with it; a slug only another author holds is taken
 *   UC4  a description is set, and then removed: the tag goes and the JSON's default for the current names comes back
 *   UC5  the same values again change nothing, record nothing, and answer unchanged
 *   UC6  each refusal: unknown-concept (no node, or not a header), not-own-concept (another author's, the owner's own
 *        key's), firmware-concept, name-keyed (a new singular; a new plural is allowed), nothing-to-change, bad-name,
 *        and a slug that isn't kebab-case; nothing changes. A slug another own concept holds is taken (slug-shared)
 *   UC7  nothing is signed; a visitor gets 401, a stranger 403, a text/plain body 415, and none changes anything; an
 *        admin's update is the admin's; the command updates too, its refusal matching the route's; it is listed with no
 *        guard, its repeatKey and refusals (firmware-slug among them, slug-in-use not), and has its /docs entry
 *   (review round 1) UC8 a rename of a concept whose names tag has no plural lands, and repeating it answers
 *        unchanged; UC9 a bad name is refused before anything is read; UC10 a rename onto a name-keyed name is
 *        refused (the owner's ruling)
 *   (review round 2) UC11 a tag the update can't find when it writes fails the update, which changes nothing
 *   Story graph-operations-first-slice #49 (ADR graph-operations-first-slice/0049 Decision 6; its test plan), over a seed
 *   of its own: HA5 teacup's header, made an element of cupboard by add-to-concept, keeps cupboard's section through a
 *   rename, its name and slug following; HA5b the rename alone, over a header already holding cupboard's section and
 *   one edited by hand, which stays
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');
const G = require('../../helpers/graphFake');

const { ROOT, TA, OWNER, ADMIN, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph update-concept');

const ROUTE = '/api/tapestry/graph/update-concept';
const CREATE = '/api/tapestry/graph/create-concept';
const DECLS = ['create-concept', 'update-concept'].map((n) => path.join(ROOT, `src/operations/catalog/graph/${n}.js`));
const NOBODY = '00000000-0000-4000-8000-0000000000bb';

function needDecls() {
  const missing = DECLS.find((f) => !fs.existsSync(f));
  if (missing) throw new Error(`${path.relative(ROOT, missing)} does not exist yet (ADR graph-operations-first-slice/0016 Decisions 7 and 9)`);
}
const post = (id, caller, body, extra = {}) => ({ id, method: 'POST', url: ROUTE, caller, body, ...extra });
const create = (id, body) => ({ id, method: 'POST', url: CREATE, caller: 'owner', body });
const runOn = (file, requests, cli = [], spy = false) => S.answered(S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: path.dirname(file) }));

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    needDecls();
    const seed = await C.seedConcepts();
    // A names tag with no plural, as a header the dlist curation copies from the community can have (review round 1,
    // blocking 1): mouse's loses its plural.
    const mouse = C.node(seed.state, seed.keys.mouse);
    const namesTag = seed.state.rels.filter((r) => r.from === mouse.eid && r.type === 'HAS_TAG').map((r) => seed.state.nodes.find((n) => n.eid === r.to)).find((t) => t.props.type === 'names');
    delete namesTag.props.value1;
    const file = seed.file(tmp('update-concept-'));
    const k = seed.keys;
    const first = runOn(file, [create('lamp', { name: 'lamp' }), create('dog-house', { name: 'dog-house' })]);
    for (const id of ['lamp', 'dog-house']) {
      const x = first.req(id);
      assert(x.status === 200 && x.body.data.outcome === 'created', `the setup's create of ${id} must succeed; got ${x.status} ${show(x.body)}`);
    }
    const lamp = first.req('lamp').body.data.concept;
    const dogHouse = first.req('dog-house').body.data.concept;
    const before = S.readState(file);
    const a = runOn(file, [
      post('visitor', 'visitor', { concept: lamp.conceptHeader, name: 'visitor lamp' }),
      post('stranger', 'stranger', { concept: lamp.conceptHeader, name: 'stranger lamp' }),
      post('text', 'owner', null, { contentType: 'text/plain', rawBody: JSON.stringify({ concept: lamp.conceptHeader, name: 'text lamp' }) }),
      post('rename', 'owner', { concept: lamp.conceptHeader, name: 'light', plural: 'lights' }),
      post('again', 'owner', { concept: lamp.conceptHeader, name: 'Light', plural: 'lights' }),
      post('slug', 'owner', { concept: lamp.conceptHeader, slug: 'lantern' }),
      create('c-new-slug', { name: 'lantern' }),
      create('c-old-name', { name: 'lamp' }),
      post('desc', 'owner', { concept: lamp.conceptHeader, description: 'A thing that gives light.' }),
      post('desc-clear', 'owner', { concept: lamp.conceptHeader, description: '' }),
      post('slug-shared', 'owner', { concept: lamp.conceptHeader, slug: 'beagle' }),
      post('slug-bad', 'owner', { concept: lamp.conceptHeader, slug: 'Not Kebab' }),
      post('name-bad', 'owner', { concept: lamp.conceptHeader, name: '   ' }),
      post('beagle', 'owner', { concept: k.beagle, name: 'hound', plural: 'hounds' }),
      post('goal-name', 'owner', { concept: k.goal, name: 'owner goal' }),
      post('goal-plural', 'owner', { concept: k.goal, plural: 'tapestry owner aims' }),
      post('unknown', 'owner', { concept: NOBODY, name: 'ghost' }),
      post('not-header', 'owner', { concept: k.rover, name: 'ghost' }),
      post('other', 'owner', { concept: k.relay, name: 'relay' }),
      post('owner-key', 'owner', { concept: k.recipe, name: 'dish' }),
      post('firmware', 'owner', { concept: k.word, plural: 'wordz' }),
      post('nothing', 'owner', { concept: lamp.conceptHeader }),
      post('dh-slug', 'owner', { concept: dogHouse.conceptHeader, slug: 'kennel' }),
      create('c-dog-house', { name: 'dog house' }),
      post('other-slug', 'owner', { concept: lamp.conceptHeader, slug: 'widget' }),
      post('mouse-rat', 'owner', { concept: k.mouse, name: 'rat' }),
      post('mouse-rat-again', 'owner', { concept: k.mouse, name: 'rat' }),
      post('order-name-slug', 'owner', { concept: lamp.conceptHeader, name: '   ', slug: 'beagle' }),
      post('onto-goal', 'owner', { concept: k.bird, name: '  Tapestry   Owner Goal ' }),
      post('onto-set', 'owner', { concept: k.bird, name: 'set', plural: 'sets' }),
      post('admin', 'admin', { concept: dogHouse.conceptHeader, description: 'Where a dog sleeps.' }),
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    ], [
      { id: 'cli', argv: ['graph', 'update-concept', '--concept', dogHouse.conceptHeader, '--plural', 'dog-homes'] },
      { id: 'cli-refused', argv: ['graph', 'update-concept', '--concept', k.relay, '--name', 'relay'] },
    ], true);
    return { a, k, file, lamp, dogHouse, before };
  })();
  return MAIN;
}
const graph = async () => S.readState((await main()).file);
async function ok(id) {
  const x = (await main()).a.req(id);
  assert(x.status === 200, `${id} must answer 200; got ${x.status} ${show(x.body)}`);
  return x.body.data;
}
async function refused(id, status, code) {
  const x = (await main()).a.req(id);
  assert(x.status === status && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body)}`);
  return x.body;
}
const changes = (d, name) => ((d && d.change && d.change.changes) || []).filter((c) => c.change === name);
const field = (d, f) => changes(d, 'concept-updated').find((c) => c.field === f);

test('UC1: a rename of a concept with no event: names, titles and core-node names follow; slugs, key, labels and addresses stay', async () => {
  const { lamp, before } = await main();
  const d = await ok('rename');
  assert(d.outcome === 'updated' && show([...d.changed].sort()) === show(['name', 'plural']) && d.letterOutOfDate === false, `updated, name and plural changed, no letter out of date; got ${show(d)}`);
  assert(show(field(d, 'name')) === show({ change: 'concept-updated', concept: lamp.conceptHeader, field: 'name', was: 'lamp', now: 'light' })
    && show(field(d, 'plural')) === show({ change: 'concept-updated', concept: lamp.conceptHeader, field: 'plural', was: 'lamps', now: 'lights' }), `the entry names each field, was and now; got ${show(d.change)}`);
  const renamed = changes(d, 'core-nodes-renamed')[0];
  const cores = Object.entries(lamp.nodes).filter(([r]) => r !== 'conceptHeader').map(([, x]) => x).sort();
  assert(renamed && renamed.concept === lamp.conceptHeader && show([...renamed.nodes].sort()) === show(cores) && renamed.count === 7, `and the seven core nodes renamed; got ${show(renamed)}`);
  assert(d.concept.names.singular === 'light' && d.concept.slug === 'lamp' && d.concept.key === 'lamp' && d.concept.address === lamp.address, `the concept as it now is: renamed, its slug, key and address as they were; got ${show(d.concept)}`);
  const g = await graph();
  const h = C.node(g, lamp.conceptHeader);
  assert(h.props.name === 'light' && h.props.tapestryValue === 'light' && h.props.uuid === lamp.address, `the header's name and tapestryValue follow (D11), its address stays; got ${show(h.props)}`);
  assert(show(C.tagArrays(g, lamp.conceptHeader).find((t) => t[0] === 'names')) === show(['names', 'light', 'lights']) && C.tags(g, lamp.conceptHeader).find((t) => t.type === 'd').value === 'lamp', 'its names tag follows, its d tag stays');
  const hj = C.json(g, lamp.conceptHeader);
  assert(show(hj.conceptHeader.oNames) === show({ singular: 'light', plural: 'lights' }) && show(hj.conceptHeader.oTitles) === show({ singular: 'Light', plural: 'Lights' }), `oNames and oTitles follow; got ${show(hj.conceptHeader)}`);
  assert(show(hj.conceptHeader.oSlugs) === show({ singular: 'lamp', plural: 'lamps' }) && show(hj.conceptHeader.oKeys) === show({ singular: 'lamp', plural: 'lamps' }) && show(hj.conceptHeader.oLabels) === show({ singular: 'Lamp', plural: 'Lamps' }), `oSlugs, oKeys and oLabels stay (the Dictionary's rule); got ${show(hj.conceptHeader)}`);
  assert(hj.word.name === 'concept header for the concept of lights' && hj.word.title === 'Concept Header for the Concept of Lights' && hj.word.slug === 'concept-header-for-the-concept-of-lamps', `the header's word name and title follow, its slug stays; got ${show(hj.word)}`);
  const sup = C.node(g, lamp.nodes.superset);
  const sj = C.json(g, lamp.nodes.superset);
  assert(sup.props.name === 'superset for the concept of lights' && sup.props.tapestryValue === sup.props.name && C.tags(g, lamp.nodes.superset).find((t) => t.type === 'name').value === sup.props.name, `the superset's name, tapestryValue and name tag follow; got ${show(sup.props)}`);
  assert(sj.superset.name === 'lights' && sj.superset.title === 'Lights' && sj.superset.slug === 'lamps' && sj.superset.description === 'This is the superset of all known lights.' && sj.word.slug === 'superset-for-the-concept-of-lamps',
    `its JSON's names, title and default description follow, its slugs stay; got ${show(sj)}`);
  const js = C.json(g, lamp.nodes.jsonSchema).jsonSchema;
  assert(js.name === 'light' && js.title === 'Light' && js.properties.lamp && js.properties.lamp.name === 'light' && js.properties.lamp.slug === 'lamp' && show(js.required) === show(['lamp']), `the schema's names follow under the same key; got ${show(js)}`);
  for (const [role, key] of Object.entries(lamp.nodes)) {
    const was = C.node(before, key);
    const now = C.node(g, key);
    assert(now && now.props.uuid === was.props.uuid && show(now.labels) === show(was.labels), `the ${role} keeps its tapestryKey, address and labels`);
  }
});

test('UC2: a rename of a lettered concept keeps a hand edit, follows the rest, keeps its elements, and says its letter is out of date', async () => {
  const { k } = await main();
  const d = await ok('beagle');
  assert(d.outcome === 'updated' && d.letterOutOfDate === true, `updated, and its letter is out of date (D2); got ${show(d)}`);
  const g = await graph();
  const sj = C.json(g, k.beagleNodes.superset);
  assert(sj.superset.description === 'All the beagles we know of.' && sj.superset.name === 'hounds' && sj.set.description === 'This is a set of hounds.', `a value edited by hand stays, the defaults follow; got ${show(sj)}`);
  assert(C.node(g, k.beagle).props.uuid === `39998:${TA}:beagle` && show(d.concept.nodes) === show(k.beagleNodes), 'its address and keys stay');
  // The test TA goes in TA_PUBKEY for _fields.js, and back out as this test found it: operations.test.js runs this
  // suite in the gate's own process, and the gate fails a suite that leaves process.env changed
  // (test-suite-hermeticity #4, ADR test-suite-hermeticity/0002, Amendment 2).
  const hadTa = Object.prototype.hasOwnProperty.call(process.env, 'TA_PUBKEY');
  const savedTa = process.env.TA_PUBKEY;
  process.env.TA_PUBKEY = TA;
  try {
    const F = require(path.join(ROOT, 'src/operations/catalog/graph/_fields.js'));
    const read = G.readerOver(g);
    const concept = await F.conceptOf(read, k.beagle);
    const elements = concept ? await F.elementsOf(read, concept, 10) : [];
    assert(concept && concept.oKey === 'beagle' && elements.map((e) => e.key).includes(k.rover), `its key is still beagle, and rover still reads as its element; got ${show({ concept, elements })}`);
  } finally {
    if (hadTa) process.env.TA_PUBKEY = savedTa;
    else delete process.env.TA_PUBKEY;
  }
});

test('UC3: a slug: create-concept makes a second concept that holds it, finds the concept by the name it was made with, and a slug only other authors hold is taken', async () => {
  const { lamp, dogHouse, k } = await main();
  const d = await ok('slug');
  assert(d.outcome === 'updated' && show(d.changed) === show(['slug']) && d.concept.slug === 'lantern', `updated, the slug changed; got ${show(d)}`);
  assert(show(field(d, 'slug')) === show({ change: 'concept-updated', concept: lamp.conceptHeader, field: 'slug', was: 'lamp', now: 'lantern' }), `its entry; got ${show(d.change)}`);
  const made2 = await ok('c-new-slug');
  assert(made2.outcome === 'created' && made2.concept.address === `39998:${TA}:lantern` && made2.concept.key === 'lantern' && made2.concept.slug === 'lantern', `lantern is a second concept, at its own address and with its own key (ADR 0103 Decision 3); got ${show(made2.concept)}`);
  const near = (made2.similar || []).find((x) => x.concept === lamp.conceptHeader);
  assert(near && near.match === 'same-slug' && near.own === true && near.slug === 'lantern', `its similar lists lamp, which holds the slug, as same-slug and own (Decision 7); got ${show(made2.similar)}`);
  const old = await ok('c-old-name');
  assert(old.outcome === 'already-exists' && old.concept.conceptHeader === lamp.conceptHeader, `its old name answers it: the address lamp gives, and the slug lamp was made with; got ${show(old)}`);
  const by = Object.fromEntries((old.differs || []).map((x) => [x.input, x]));
  assert(by.name && by.name.given === 'lamp' && by.name.holds === 'light', `differs names the name, given lamp, held light; got ${show(old.differs)}`);
  const dh = await ok('dh-slug');
  assert(dh.outcome === 'updated' && dh.concept.slug === 'kennel', `dog-house's slug is kennel; got ${show(dh.concept)}`);
  const made = await ok('c-dog-house');
  assert(made.outcome === 'already-exists' && made.concept.conceptHeader === dogHouse.conceptHeader, `dog house gives dog-house's address and the slug it was made with, so it answers it; got ${show(made.concept)}`);
  const dhBy = Object.fromEntries((made.differs || []).map((x) => [x.input, x]));
  assert(dhBy.name && dhBy.name.given === 'dog house' && dhBy.name.holds === 'dog-house', `differs names the name; got ${show(made.differs)}`);
  const other = await ok('other-slug');
  assert(other.outcome === 'updated' && other.concept.slug === 'widget', `a slug only other authors hold is taken; got ${show(other)}`);
  const g = await graph();
  assert(C.nodesAt(g, `39998:${TA}:dog-house~1`).length === 0, 'nothing at dog-house~1');
  assert(dogHouse.address === `39998:${TA}:dog-house`, 'the old one keeps its address');
  void k;
  const hj = C.json(g, lamp.conceptHeader);
  assert(show(hj.conceptHeader.oSlugs) === show({ singular: 'lamp', plural: 'lamps' }), `oSlugs stays as it was made; got ${show(hj.conceptHeader.oSlugs)}`);
});

test('UC4: a description is set, then removed: the tag goes, and the JSON\'s default for the current names comes back', async () => {
  const { lamp } = await main();
  const set = await ok('desc');
  assert(set.outcome === 'updated' && show(set.changed) === show(['description']) && set.concept.description === 'A thing that gives light.', `the description is set; got ${show(set)}`);
  assert(field(set, 'description') && field(set, 'description').now === 'A thing that gives light.', `its entry says now; got ${show(set.change)}`);
  const cleared = await ok('desc-clear');
  assert(cleared.outcome === 'updated' && show(cleared.changed) === show(['description']), `removing it is a change; got ${show(cleared)}`);
  const g = await graph();
  assert(!C.tags(g, lamp.conceptHeader).some((t) => t.type === 'description'), 'the description tag is gone');
  assert(C.json(g, lamp.conceptHeader).conceptHeader.description === 'Light is a concept.', `the JSON has the default for the current names; got ${show(C.json(g, lamp.conceptHeader).conceptHeader)}`);
});

test('UC5: the same values again change nothing, record nothing, and answer unchanged', async () => {
  const d = await ok('again');
  assert(d.outcome === 'unchanged' && d.change === null && show(d.changed) === show([]), `unchanged, change null; got ${show(d)}`);
});

test('UC6: each refusal, naming what was wrong; nothing changes', async () => {
  const { k, lamp } = await main();
  await refused('unknown', 404, 'unknown-concept');
  await refused('not-header', 404, 'unknown-concept');
  await refused('other', 409, 'not-own-concept');
  await refused('owner-key', 409, 'not-own-concept');
  await refused('firmware', 409, 'firmware-concept');
  const nk = await refused('goal-name', 409, 'name-keyed');
  assert(/tapestry owner goal/.test(String(nk.error)), `name-keyed names the concept; got ${show(nk)}`);
  assert((await ok('goal-plural')).outcome === 'updated', 'a name-keyed concept\'s plural can change');
  await refused('nothing', 400, 'nothing-to-change');
  const shared = await ok('slug-shared');
  assert(shared.outcome === 'updated' && shared.concept.slug === 'beagle' && show(shared.changed) === show(['slug']), `a slug another own concept holds is taken (ADR 0103 Decision 6); got ${show(shared)}`);
  const badSlug = (await main()).a.req('slug-bad');
  assert(badSlug.status === 400 && badSlug.body.code === 'invalid-input' && badSlug.body.input === 'slug', `a slug that isn't kebab-case: 400 invalid-input; got ${badSlug.status} ${show(badSlug.body)}`);
  const badName = await refused('name-bad', 400, 'bad-name');
  assert(badName.input === 'name', `bad-name names the input; got ${show(badName)}`);
  const g = await graph();
  assert(C.node(g, k.relay).props.name === 'nostr relay' && C.node(g, k.recipe).props.name === 'recipe' && C.tagArrays(g, k.word).find((t) => t[0] === 'names')[2] === 'words', 'another author\'s, the owner\'s and the firmware\'s concepts are as they were');
  assert(C.node(g, k.goal).props.name === 'tapestry owner goal', 'the name-keyed concept keeps its singular name');
  assert(C.tags(await graph(), k.beagle).find((t) => t.type === 'slug').value === 'beagle', 'beagle still holds the slug beagle');
  void lamp;
});

test('UC8: a rename of a concept whose names tag has no plural lands, and the same rename again answers unchanged', async () => {
  const { k } = await main();
  const d = await ok('mouse-rat');
  assert(d.outcome === 'updated' && show(d.changed) === show(['name']) && d.concept.names.singular === 'rat', `the rename lands; got ${show(d)}`);
  const again = await ok('mouse-rat-again');
  assert(again.outcome === 'unchanged' && again.change === null, `the same rename again changes nothing and records nothing (AC6); got ${show(again)}`);
  const g = await graph();
  const names = C.tags(g, k.mouse).find((t) => t.type === 'names');
  assert(names.value === 'rat' && (names.value1 === undefined || names.value1 === null), `the names tag holds the new singular, and still no plural; got ${show(names)}`);
  assert(C.node(g, k.mouse).props.name === 'rat', 'the header\'s name follows too');
});

test('UC9: a bad name is refused before anything is read', async () => {
  const x = await refused('order-name-slug', 400, 'bad-name');
  assert(x.input === 'name', `the name's problem comes first, though the slug is another concept's; got ${show(x)}`);
});

test('UC10: a rename onto a name the server finds a concept by is refused name-keyed, as the Dictionary\'s edit refuses it; nothing changes', async () => {
  const { k } = await main();
  const goal = await refused('onto-goal', 409, 'name-keyed');
  assert(goal.input === 'name' && /tapestry owner goal/.test(String(goal.error)), `the name is cleaned and compared, and the refusal names it; got ${show(goal)}`);
  const set = await refused('onto-set', 409, 'name-keyed');
  assert(set.input === 'name', `any of the name-keyed names; got ${show(set)}`);
  const g = await graph();
  assert(C.node(g, k.bird).props.name === 'bird' && C.tags(g, k.bird).find((t) => t.type === 'names').value === 'bird', `bird keeps its name; got ${show(C.tags(g, k.bird).find((t) => t.type === 'names'))}`);
});

test('UC11: a tag the update can\'t find when it writes fails the update, which changes nothing', async () => {
  needDecls();
  // As CC21: the fake can't change a tag while the update runs, so bird's names tag keeps its key but loses the
  // TapestryNode label. conceptFacts still reads it, and the copies statement finds one row fewer than it was given.
  const seed = await C.seedConcepts();
  const bird = C.node(seed.state, seed.keys.bird);
  const namesTag = seed.state.rels.filter((r) => r.from === bird.eid && r.type === 'HAS_TAG').map((r) => seed.state.nodes.find((n) => n.eid === r.to)).find((t) => t.props.type === 'names');
  namesTag.labels = namesTag.labels.filter((l) => l !== 'TapestryNode');
  const file = seed.file(tmp('update-concept-lost-'));
  const r = runOn(file, [post('lost', 'owner', { concept: seed.keys.bird, name: 'parrot' })]);
  const x = r.req('lost');
  assert(x.status === 500, `the update fails rather than write part of a rename; got ${x.status} ${show(x.body)}`);
  const g = S.readState(file);
  assert(C.node(g, seed.keys.bird).props.name === 'bird' && C.tags(g, seed.keys.bird).find((t) => t.type === 'names').value === 'bird', 'bird is as it was');
});

test('UC7: nothing is signed; callers, the command, the list and /docs', async () => {
  assert((await ok('rename')).outcome === 'updated', 'the path under test ran (UC1 renamed a concept)');
  const { a, dogHouse, k } = await main();
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403 && a.req('text').status === 415, `401, 403 and 415; got ${a.req('visitor').status} ${a.req('stranger').status} ${a.req('text').status}`);
  const g = await graph();
  assert(!g.nodes.some((n) => /^(visitor|stranger|text) lamp$/.test(String(n.props.name))), 'none of them renamed anything');
  const ad = await ok('admin');
  assert(ad.outcome === 'updated' && show(ad.change.by) === show({ role: 'admin', pubkey: ADMIN }), `the admin's update is the admin's; got ${show(ad.change && ad.change.by)}`);
  const c = a.cmd('cli');
  assert(c.code === 0, `the command exits 0; got ${c.code} ${c.stdout} ${c.stderr}`);
  const body = JSON.parse(c.stdout);
  assert(body.data.outcome === 'updated' && body.data.concept.names.plural === 'dog-homes' && show(body.data.change.by) === show({ role: 'local', pubkey: null }), `the command updates, recorded as the command's; got ${show(body)}`);
  const rc = a.cmd('cli-refused');
  const rb = JSON.parse(rc.stdout);
  const route = a.req('other').body;
  assert(rc.code === 1 && rb.code === route.code && rb.error === route.error, `the command's refusal is the route's; command ${show(rb)}, route ${show(route)}`);
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === 'update-concept');
  assert(e && e.kind === 'write' && e.access === 'owner-and-admins' && show(e.guards) === show([]) && show(e.repeatKey) === show(['concept', 'name', 'plural', 'slug', 'description']),
    `listed: a write, no guard, repeatKey [concept, name, plural, slug, description]; got ${show(e && { kind: e.kind, guards: e.guards, repeatKey: e.repeatKey })}`);
  const codes = e.refusals.map((x) => x.code);
  for (const code of ['nothing-to-change', 'bad-name', 'bad-description', 'unknown-concept', 'not-own-concept', 'firmware-concept', 'name-keyed', 'not-installed', 'firmware-slug', 'invalid-input', 'wrong-content-type', 'sign-in-required', 'not-allowed']) {
    assert(codes.includes(code), `its refusals include ${code}; got ${show(codes)}`);
  }
  assert(!codes.includes('slug-in-use'), `slug-in-use is not among them; got ${show(codes)}`);
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify(p ? Object.keys(p) : null));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('update-concept-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line && show(JSON.parse(line)) === show(['post']), `/docs has POST ${ROUTE}; got ${line}`);
  void dogHouse; void k; void OWNER;
});

// ── story graph-operations-first-slice #49: a rename of a concept whose header is another concept's element ──
// ADR graph-operations-first-slice/0049 Decision 6 (story AC3): K.renameRows follows each section of the header's JSON
// other than word and conceptHeader, as X.renamedJson follows an element's: its name where it held the old singular
// name, and its slug where it held the slug that name gave. The section's other fields are never touched.
const ADD = '/api/tapestry/graph/add-to-concept';
const dtag = require(path.join(ROOT, 'src/lib/dtag.js'));
let RENAME = null;
function renameRuns() {
  if (RENAME) return RENAME;
  RENAME = (async () => {
    needDecls();
    const seed = await C.seedConcepts();
    const file = seed.file(tmp('update-concept-header-'));
    const first = runOn(file, [create('teacup', { name: 'teacup', plural: 'teacups' }), create('cupboard', { name: 'cupboard', plural: 'cupboards' }), create('saucer', { name: 'saucer', plural: 'saucers' })]);
    for (const id of ['teacup', 'cupboard', 'saucer']) {
      const x = first.req(id);
      assert(x.status === 200 && x.body.data.outcome === 'created', `the setup's create of ${id} must succeed; got ${x.status} ${show(x.body)}`);
    }
    const [teacup, cupboard, saucer] = ['teacup', 'cupboard', 'saucer'].map((id) => first.req(id).body.data.concept);
    // HA5b's saucer: its header already holds cupboard's section, and a section whose name was edited by hand, and is
    // an element of cupboard, as add-to-concept would leave it, so the rename is tried on its own.
    const s = S.readState(file);
    const header = C.node(s, saucer.conceptHeader);
    const jsonTag = s.rels.filter((r) => r.from === header.eid && r.type === 'HAS_TAG').map((r) => s.nodes.find((n) => n.eid === r.to)).find((t) => t.props.type === 'json');
    const json = JSON.parse(jsonTag.props.value);
    json.word.wordTypes = [...json.word.wordTypes, 'cupboard', 'shelfItem'];
    json.cupboard = { name: 'saucer', slug: 'saucer', description: 'kept under the teacups' };
    json.shelfItem = { name: 'Saucer, edited by hand', slug: 'saucer-plate', description: 'a name nobody gave' };
    jsonTag.props.value = JSON.stringify(json);
    s.rels.push({ eid: s.nextEid++, type: 'HAS_ELEMENT', from: C.node(s, cupboard.nodes.superset).eid, to: header.eid, props: {} });
    G.writeState(file, s);
    const before = S.readState(file);
    const second = runOn(file, [
      { id: 'add', method: 'POST', url: ADD, caller: 'owner', body: { node: teacup.conceptHeader, concept: cupboard.conceptHeader, fields: { description: 'kept on the top shelf' } } },
      post('rename-teacup', 'owner', { concept: teacup.conceptHeader, name: 'mug', plural: 'mugs' }),
      post('rename-saucer', 'owner', { concept: saucer.conceptHeader, name: 'plate', plural: 'plates' }),
    ]);
    return { a: second, file, teacup, cupboard, saucer, before };
  })();
  return RENAME;
}

test('HA5 [story 49 AC3, ADR 0049 Decision 6]: after teacup\'s header is made an element of cupboard, update-concept still renames teacup, and cupboard\'s section on its header follows the new name, its other fields as they were', async () => {
  const { a, file, teacup, cupboard } = await renameRuns();
  const x = a.req('add');
  assert(x.status === 200 && x.body.data.outcome === 'added' && x.body.data.kept === 'json-tag', `the path under test ran: teacup's header, made by create-concept with no event, is added to cupboard (story 49 AC1); got ${x.status} ${show(x.body).slice(0, 400)}`);
  const r = a.req('rename-teacup');
  assert(r.status === 200 && r.body.data.outcome === 'updated', `update-concept on teacup still works (AC3); got ${r.status} ${show(r.body).slice(0, 400)}`);
  const g = S.readState(file);
  const j = C.json(g, teacup.conceptHeader);
  assert(j.cupboard && show(j.cupboard) === show({ name: 'mug', slug: dtag.slug('mug'), description: 'kept on the top shelf' }), `the header keeps cupboard's section, its name and slug following the new name, its description as given (Decision 6); got ${show(j.cupboard)}`);
  assert(j.conceptHeader.oNames.singular === 'mug' && j.word.wordTypes.includes('cupboard'), `the rename's own changes are made, and cupboard stays in wordTypes; got ${show({ oNames: j.conceptHeader.oNames, wordTypes: j.word.wordTypes })}`);
  assert(C.into(g, teacup.conceptHeader, 'HAS_ELEMENT').includes(cupboard.nodes.superset), 'it is still an element of cupboard');
});

test('HA5b [story 49 AC3, ADR 0049 Decision 6]: a rename follows another concept\'s section on the header that held the old name, and leaves one whose name was edited by hand, and every other field, as it was', async () => {
  const { a, file, saucer, before } = await renameRuns();
  const r = a.req('rename-saucer');
  assert(r.status === 200 && r.body.data.outcome === 'updated', `the path under test ran: saucer is renamed plate; got ${r.status} ${show(r.body).slice(0, 400)}`);
  const was = C.json(before, saucer.conceptHeader);
  const j = C.json(S.readState(file), saucer.conceptHeader);
  assert(j.conceptHeader.oNames.singular === 'plate', `the premise: the rename's own changes are made; got ${show(j.conceptHeader.oNames)}`);
  assert(show(j.cupboard) === show({ name: 'plate', slug: dtag.slug('plate'), description: 'kept under the teacups' }), `cupboard's section held the old name and the slug it gave: both follow, and its description stays (Decision 6, by X.renamedJson's rule for an element's sections); got ${show(j.cupboard)}`);
  assert(show(j.shelfItem) === show(was.shelfItem), `a section whose name and slug aren't the old ones is left as it was; got ${show(j.shelfItem)}`);
  assert(show(j.word.wordTypes) === show(was.word.wordTypes), `wordTypes is as it was; got ${show(j.word.wordTypes)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
