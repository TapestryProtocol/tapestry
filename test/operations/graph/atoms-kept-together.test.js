'use strict';
/**
 * What keeps a word's Atoms whole once they are made: their three relationship types are graph create-atoms' alone, no
 * other operation changes an Atom or the elements of atom and tapestry value, and a word that has Atoms can't be
 * deleted. What an Atom points to still can. Run by test/operations.test.js.
 *
 *   Story: engineering-team/stories/node-reduction-verdict/2-create-a-words-atoms.md (AC3, AC6, AC9)
 *   ADR:   engineering-team/decisions/node-reduction-verdict/0002-create-a-words-atoms.md (Decision 5)
 *   Plan:  engineering-team/stories/node-reduction-verdict/2-create-a-words-atoms.test-plan.md (AK1 to AK11)
 *
 * Stack-free, every statement on the Cypher engine. AK1 to AK8 run over test/helpers/atomsGraph.js's graph, with Atoms
 * laid out by hand; AK9 to AK11 over test/helpers/deleteConceptGraph.js's, whose concepts, sets and properties the real
 * operations made and can delete, with an Atom added by hand. Each refusal's guard is the same call on the same kind of
 * node with no Atom in it, which goes through.
 *
 *   AK1  [AC3]  add-relationship, remove-relationship and a batch refuse the three types, reserved-type, naming
 *               create-atoms; another declared type still goes
 *   AK2  [AC3]  list-relationship-types doesn't offer them
 *   AK3  [AC3]  an Atom is refused by update-node, add-to-concept, remove-from-concept, move-element and delete-node:
 *               made-elsewhere, naming create-atoms
 *   AK4  [AC3]  nothing is added to atom or tapestry value by create-element or add-to-concept, nor written into a
 *               word as a section of theirs by update-node, and describe-section says so
 *   AK5  [AC3]  a node that is a value isn't taken out of tapestry value, by remove-from-concept or move-element,
 *               whether it is a word or not
 *   AK6  [AC3]  the lists that offer those say the same: list-elements' reasons, and list-element-moves
 *   AK7  [AC9]  delete-node refuses a word with Atoms, has-atoms, and its dry run answers blocked with that reason
 *   AK8  [AC6]  a word that is only a value can be edited and deleted; the Atom that pointed to it stays
 *   AK9  [AC9]  delete-concept refuses when its header, superset or a property of it has Atoms; delete-set and
 *               remove-property when the set, the property or one inside it has; withLinks doesn't get past it
 *   AK10 [AC9]  their dry runs refuse too, or say so
 *   AK11 [AC6]  an Atom's relationship into a concept's property, into a set, or into a property doesn't hold up its
 *               delete, and the Atom stays
 *   AK12 [AC3]  review round 1: an Atom that is an element of the concept, or of the set, being deleted holds it up:
 *               not-empty, by the write and by its dry run
 *   AK13 [AC3]  link-set and create-set refuse atom and tapestry value at either end, made-elsewhere; a link that is there
 *               already still answers so; list-set-links says it of each of their sets, and of no other
 *   AK14 [AC3]  add-relationship refuses an Atom at either end; remove-relationship still takes one out
 *
 * EXPECTED before the story is built: every test FAILS but AK8 and AK11's remove-property, which hold today and must
 * stay so.
 */

const S = require('../../helpers/graphOpsSuite');
const A = require('../../helpers/atomsGraph');
const G = require('../../helpers/deleteConceptGraph');

const { assert, show } = S;
const { TYPES } = A;
const { test, run } = S.makeSuite('operations: a word\'s Atoms, kept together');
const ADR = 'ADR node-reduction-verdict/0002 Decision 5';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sorted = (xs) => [...xs].sort();
const post = (id, op, body) => ({ id, method: 'POST', url: `/api/tapestry/graph/${op}`, caller: 'owner', body });
const get = (id, op, query) => ({ id, method: 'GET', url: `/api/tapestry/graph/${op}?${new URLSearchParams(query)}`, caller: 'owner' });
const ALIASES = Object.values(TYPES);
/** An Atom of lop's, and one of dutch's whose value is the word burrow. */
const NAME = 'lop:rabbitBreed.name';
const EARS = 'dutch:rabbitBreed.ears';

/** A set and a parent, one of them in the class thread of atom or tapestry value. */
const ENDS = [['pet-superset', 'atom-superset'], ['pet-superset', 'tapestry-value-superset'], ['atom-superset', 'pet-superset'], ['tapestry-value-superset', 'pet-superset'], ['atom-superset', 'tapestry-value-superset']];

const withAtoms = (seed) => { seed.atomize('lop'); seed.atomize('dutch'); };
const SCENES = {
  types: {
    before: withAtoms,
    requests: (k) => [
      ...ALIASES.flatMap((type) => [post(`add ${type}`, 'add-relationship', { from: k.twofold, to: k.burrow, type }), post(`batch ${type}`, 'batch', { steps: [{ op: 'add-relationship', inputs: { from: k.twofold, to: k.burrow, type } }] })]),
      post(`remove ${TYPES.INTO}`, 'remove-relationship', { from: k.lop, to: k[NAME], type: TYPES.INTO }),
      post(`remove ${TYPES.OF}`, 'remove-relationship', { from: k[NAME], to: k['rabbitBreed.name'], type: TYPES.OF }),
      post(`remove ${TYPES.VALUE}`, 'remove-relationship', { from: k[EARS], to: k.burrow, type: TYPES.VALUE }),
      get('listed', 'list-relationship-types', {}),
    ],
  },
  cites: { before: withAtoms, requests: (k) => [post('cites', 'add-relationship', { from: k.twofold, to: k.burrow, type: 'CITES' })] },
  atom: {
    before: withAtoms,
    requests: (k) => [
      post('update-node', 'update-node', { node: k[NAME], name: 'x' }), post('add-to-concept', 'add-to-concept', { node: k[NAME], concept: k.pet }),
      post('remove-from-concept', 'remove-from-concept', { node: k[NAME], concept: k.atom }), post('move-element', 'move-element', { node: k[NAME], from: k['atom-superset'], to: k['pet-superset'] }),
      post('delete-node', 'delete-node', { node: k[NAME] }), post('delete-node, a dry run', 'delete-node', { node: k[NAME], dryRun: true }),
    ],
  },
  members: {
    before: (seed) => { withAtoms(seed); seed.valueNode(seed.keys.loose); },
    requests: (k) => [
      ...['atom', 'tapestry-value'].flatMap((c) => [post(`create-element in ${c}`, 'create-element', { concept: k[c], name: 'by hand' }), post(`add-to-concept, twofold to ${c}`, 'add-to-concept', { node: k.twofold, concept: k[c] })]),
      post('remove-from-concept, burrow', 'remove-from-concept', { node: k.burrow, concept: k['tapestry-value'] }),
      post('remove-from-concept, loose', 'remove-from-concept', { node: k.loose, concept: k['tapestry-value'] }),
      post('update-node, burrow', 'update-node', { node: k.burrow, concept: k['tapestry-value'], fields: { name: 'by hand' } }),
      get('section of burrow', 'describe-section', { node: k.burrow, concept: k['tapestry-value'] }),
      post('move-element, burrow', 'move-element', { node: k.burrow, from: k['tapestry-value-superset'], to: k['pet-superset'] }),
      get('values', 'list-elements', { concept: k['tapestry-value'], pov: 'everyone', sets: 'true' }),
      get('atoms', 'list-elements', { concept: k.atom, pov: 'everyone', sets: 'true' }),
      get('moves of an Atom', 'list-element-moves', { node: k[NAME] }),
      get('moves of burrow', 'list-element-moves', { node: k.burrow }),
    ],
  },
  sets: {
    before: (seed) => { withAtoms(seed); seed.link('atom-superset', 'IS_A_SUPERSET_OF', 'breed-superset'); },
    requests: (k) => [
      ...ENDS.map(([set, parent]) => post(`${set} under ${parent}`, 'link-set', { set: k[set], parent: k[parent] })),
      post('again', 'link-set', { set: k['breed-superset'], parent: k['atom-superset'] }),
      ...['atom', 'tapestry-value', 'pet'].map((c) => get(`links ${c}`, 'list-set-links', { concept: k[c] })),
    ],
  },
  // Before the story, or by an import, a set can stand under tapestry value and pet at once.
  oldLink: {
    before: (seed) => { seed.link('pet-superset', 'IS_A_SUPERSET_OF', 'spare-superset'); seed.link('tapestry-value-superset', 'IS_A_SUPERSET_OF', 'spare-superset'); },
    requests: (k) => [
      post('create-element', 'create-element', { concept: k.pet, set: k['spare-superset'], name: 'Rex', fields: { owner: 'Ann' } }), post('add-to-concept', 'add-to-concept', { node: k.lop, concept: k.pet, set: k['spare-superset'], fields: { owner: 'Ann' } }),
      post('create-element, no set', 'create-element', { concept: k.spare, name: 'Rex' }), post('add-to-concept, no set', 'add-to-concept', { node: k.lop, concept: k.spare }),
    ],
  },
  // A set of pet's in a plain one that such a link put there, which stands nowhere else: that one's own link can't be taken
  // out while it holds a set, so the way to cut is the one between the two.
  nested: {
    before: (seed) => { seed.set('shelf', ['tapestry-value-superset']); seed.set('box', ['pet-superset', 'shelf']); },
    requests: (k) => {
      const rex = { concept: k.pet, set: k.box, name: 'Rex', fields: { owner: 'Ann' } };
      return [post('create-element', 'create-element', rex), post('the outer link', 'unlink-set', { set: k.shelf, parent: k['tapestry-value-superset'] }), post('the inner link', 'unlink-set', { set: k.box, parent: k.shelf }), post('then', 'create-element', rex)];
    },
  },
  plainSets: { requests: (k) => [post('pet under spare', 'link-set', { set: k['pet-superset'], parent: k['spare-superset'] })] },
  ends: {
    before: (seed) => { withAtoms(seed); seed.link(NAME, 'CITES', 'keeper'); },
    requests: (k) => [post('from', 'add-relationship', { from: k[NAME], to: k.burrow, type: 'CITES' }), post('to', 'add-relationship', { from: k.burrow, to: k[NAME], type: 'CITES' }), post('in a batch', 'batch', { steps: [{ op: 'add-relationship', inputs: { from: k.burrow, to: k[NAME], type: 'CITES' } }] }), post('out', 'remove-relationship', { from: k[NAME], to: k.keeper, type: 'CITES' })],
  },
  held: { before: withAtoms, requests: (k) => [post('dutch', 'delete-node', { node: k.dutch }), post('dry', 'delete-node', { node: k.dutch, dryRun: true }), post('free', 'delete-node', { node: k.twofold, dryRun: true })] },
  edited: { before: withAtoms, requests: (k) => [post('fields', 'update-node', { node: k.burrow, concept: k.pet, fields: { owner: 'Zed' } })] },
  gone: { before: withAtoms, requests: (k) => [post('burrow', 'delete-node', { node: k.burrow })] },
};
let ALL = null;
const ran = () => { if (!ALL) ALL = A.runScenes(SCENES); return ALL; };

function refusedWith(r, code, at) {
  assert(r.status === 409 && r.body && r.body.code === code, `${at}: want 409 ${code} (${ADR}); got ${r.status} ${show(r.body).slice(0, 400)}`);
  assert(/Nothing changed\.|takes? only a relationship type/.test(r.body.error), `${at}: it says nothing changed, or what may be done; got ${show(r.body.error)}`);
  return r.body;
}
const graphOf = (s) => show([s.nodes, s.rels]);
const unchanged = (s, at) => assert(graphOf(s.before) === graphOf(s.after), `${at}: the graph is as it was`);

test('AK1 [AC3]: graph add-relationship, a graph batch of it, and graph remove-relationship refuse each of the three types, reserved-type, and say graph create-atoms makes it; CITES, which an admin declared, still goes', async () => {
  const { req, scenes } = await ran();
  assert(req('cites/cites').status === 200, `guard: CITES between the same nodes goes; got ${show(req('cites/cites').body).slice(0, 300)}`);
  for (const type of ALIASES) {
    for (const how of ['add', 'batch', 'remove']) {
      const body = refusedWith(req(`types/${how} ${type}`), 'reserved-type', `${how} ${type}`);
      assert(body.error.includes('graph create-atoms'), `${how} ${type}: it names graph create-atoms; got ${show(body.error)}`);
    }
  }
  unchanged(scenes.types, 'after all nine');
});

test('AK2 [AC3]: graph list-relationship-types, which says what add-relationship takes, lists CITES and none of the three', async () => {
  const { req } = await ran();
  const listed = req('types/listed').body.data.types.map((t) => t.type);
  assert(same(listed, ['CITES']), `it lists CITES alone; got ${show(listed)}`);
});

test('AK3 [AC3]: an Atom can\'t be renamed, added to a concept, taken out of atom, moved or deleted by another operation: made-elsewhere, saying it is an Atom and naming graph create-atoms; nothing changes', async () => {
  const { req, scenes } = await ran();
  for (const { id } of scenes.atom.requests) {
    const body = refusedWith(req(`atom/${id}`), 'made-elsewhere', `${id} on an Atom`);
    assert(/\bAtom\b/.test(body.error) && body.error.includes('graph create-atoms'), `${id}: it says the node is an Atom and names graph create-atoms; got ${show(body.error)}`);
  }
  unchanged(scenes.atom, 'after all six');
});

test('AK4 [AC3]: graph create-element and graph add-to-concept put nothing in atom or tapestry value, and graph update-node gives burrow, a value, no section of tapestry value\'s: made-elsewhere, naming graph create-atoms. Graph describe-section says the same of that section', async () => {
  const { req, scenes } = await ran();
  for (const c of ['atom', 'tapestry-value']) {
    for (const at of [`create-element in ${c}`, `add-to-concept, twofold to ${c}`]) {
      const body = refusedWith(req(`members/${at}`), 'made-elsewhere', at);
      assert(body.error.includes('graph create-atoms'), `${at}: it names graph create-atoms; got ${show(body.error)}`);
    }
  }
  assert(refusedWith(req('members/update-node, burrow'), 'made-elsewhere', 'update-node, burrow').error.includes('graph create-atoms'), 'update-node names graph create-atoms');
  const section = req('members/section of burrow');
  assert(section.status === 200 && section.body.data.fields === 'made-elsewhere', `describe-section: fields made-elsewhere; got ${section.status} ${show(section.body).slice(0, 300)}`);
  unchanged(scenes.members, 'after the scene\'s writes');
});

test('AK5 [AC3]: burrow, a word that one of dutch\'s Atoms points to, isn\'t taken out of tapestry value, nor moved from it, nor is loose, which no other concept holds: made-elsewhere, and each keeps the label and the membership', async () => {
  const { req, scenes } = await ran();
  for (const at of ['remove-from-concept, burrow', 'remove-from-concept, loose', 'move-element, burrow']) refusedWith(req(`members/${at}`), 'made-elsewhere', at);
  unchanged(scenes.members, 'after the scene\'s writes');
});

test('AK6 [AC3]: where a list says what can\'t be taken out, moved or added, it says so for these: every element of atom and tapestry value in list-elements, both concepts\' adds, and both nodes in list-element-moves', async () => {
  const { req, scenes } = await ran();
  const k = scenes.members.seed.keys;
  for (const [at, sup, n] of [['values', 'tapestry-value-superset', 9], ['atoms', 'atom-superset', 16]]) {
    const { data } = req(`members/${at}`).body;
    assert(data.elements.length >= n, `guard: ${at} lists its elements; got ${data.elements.length}`);
    assert(data.addRefused === 'made-elsewhere', `${at}: an add is refused, made-elsewhere; got ${show(data.addRefused)}`);
    const wrong = data.elements.filter((e) => { const s = (e.sets || []).find((x) => x.tapestryKey === k[sup]); return !s || s.removeRefused !== 'made-elsewhere' || s.moveRefused !== 'made-elsewhere'; });
    assert(wrong.length === 0, `${at}: each element's take-out and move are refused, made-elsewhere; not so for ${show(wrong.slice(0, 2))}`);
  }
  const atom = req('members/moves of an Atom').body.data;
  assert(atom.refused === 'made-elsewhere', `an Atom: no move, made-elsewhere; got ${show(atom)}`);
  const from = req('members/moves of burrow').body.data.concepts.flatMap((c) => c.moves).filter((m) => m.from === k['tapestry-value-superset'] && m.refused === null);
  assert(from.length === 0, `burrow: no move from tapestry value is offered; got ${show(from)}`);
});

test('AK7 [AC9]: graph delete-node refuses dutch, which has Atoms: has-atoms, and nothing changes. Its dry run answers blocked with that one reason. Twofold, which has none, would go', async () => {
  const { req, scenes } = await ran();
  assert(req('held/free').body.data.outcome === 'would-delete', `guard: twofold would go; got ${show(req('held/free').body).slice(0, 300)}`);
  const body = refusedWith(req('held/dutch'), 'has-atoms', 'dutch');
  assert(/\bAtoms\b/.test(body.error), `it says dutch has Atoms; got ${show(body.error)}`);
  const dry = req('held/dry');
  assert(dry.status === 200 && dry.body.data.outcome === 'blocked' && same(dry.body.data.reasons.map((x) => x.code), ['has-atoms']), `the dry run is blocked, has-atoms; got ${dry.status} ${show(dry.body).slice(0, 400)}`);
  unchanged(scenes.held, 'after all three');
});

test('AK8 [AC6]: burrow, which has no Atoms and is one\'s value, can be edited and deleted. Dutch\'s Atoms stay as they are, the one that pointed to it with no value', async () => {
  const { req, scenes } = await ran();
  assert(req('edited/fields').status === 200 && req('edited/fields').body.data.outcome === 'updated', `the edit goes; got ${show(req('edited/fields').body).slice(0, 300)}`);
  assert(req('gone/burrow').status === 200 && req('gone/burrow').body.data.outcome === 'deleted', `the delete goes; got ${show(req('gone/burrow').body).slice(0, 300)}`);
  const { seed, before, after } = scenes.gone;
  const [was, is] = [before, after].map((s) => A.shapeOf(s, seed, 'dutch').atoms);
  assert(same(is, was.map((r) => (r.path === 'rabbitBreed.ears' ? { ...r, value: null } : r))), `dutch's Atoms are the same but for that value; got ${show(is)}`);
});

// ── a concept, a set and a property, over deleteConceptGraph.js's graph ──

const ATOM = '22222222-3333-4444-8555-666666666666';
/** One run of `requests` over G's graph, with an Atom joined by [from, type, to] for each link: 'atom' stands for it. */
async function over(label, links, requests, more = () => {}) {
  const p = await G.prepared();
  const link = links(p);
  const { file, dir, before } = await G.fresh(label, { mutate: (s) => {
    s.nodes.push({ eid: s.nextEid++, labels: ['Atom', 'TapestryNode'], props: { tapestryKey: ATOM } });
    const at = (key) => G.nodeOf(s, key).eid;
    for (const [from, type, to] of link) s.rels.push({ eid: s.nextEid++, type, from: at(from), to: at(to), props: {} });
    more(s, p);
  } });
  const a = S.answered(await A.harnessRun({ scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: requests(p) }] }, dir));
  return { req: (id) => a.req(id), before, after: S.readState(file), picks: p };
}
const lamp = (p) => p.made.lamp;
const HELD = {
  'delete-concept, its header': { of: (p) => lamp(p).conceptHeader, call: (p) => ['delete-concept', { concept: lamp(p).conceptHeader }] },
  'delete-concept, its header, withLinks': { of: (p) => lamp(p).conceptHeader, call: (p) => ['delete-concept', { concept: lamp(p).conceptHeader, withLinks: true }] },
  'delete-concept, its superset': { of: (p) => lamp(p).nodes.superset, call: (p) => ['delete-concept', { concept: lamp(p).conceptHeader }] },
  'delete-concept, a property': { of: (p) => p.prop.shade, call: (p) => ['delete-concept', { concept: lamp(p).conceptHeader }] },
  'delete-set, withLinks': { of: (p) => p.set.flower, call: (p) => ['delete-set', { set: p.set.flower, withLinks: true }] },
  'delete-set': { of: (p) => p.set.flower, call: (p) => ['delete-set', { set: p.set.flower }] },
  'remove-property': { of: (p) => p.prop.shade, call: (p) => ['remove-property', { property: p.prop.shade }] },
  'remove-property, one inside it': { of: (p) => p.prop.colour, call: (p) => ['remove-property', { property: p.prop.shade }] },
};
let HELD_RUN = null;
/** Each case of HELD: the call and its dry run where the node has an Atom. */
const heldRuns = () => {
  if (!HELD_RUN) {
    HELD_RUN = (async () => {
      const out = {};
      await A.inPool(Object.entries(HELD).map(([name, c]) => async () => {
        out[name] = await over('atoms-held', (p) => [[c.of(p), TYPES.INTO, ATOM]], (p) => { const [op, body] = c.call(p); return [post('go', op, body), post('dry', op, { ...body, dryRun: true })]; });
      }));
      return out;
    })();
  }
  return HELD_RUN;
};

test('AK9 [AC9]: graph delete-concept refuses lamp when its header, its superset or one of its properties has Atoms; graph delete-set refuses flower, and graph remove-property shade, when it has Atoms, or colour inside it does: has-atoms, with withLinks too, and nothing changes', async () => {
  for (const [name, r] of Object.entries(await heldRuns())) {
    const body = refusedWith(r.req('go'), 'has-atoms', name);
    assert(/\bAtoms\b/.test(body.error), `${name}: it says it has Atoms; got ${show(body.error)}`);
    unchanged(r, name);
  }
});

test('AK10 [AC9]: each dry run of those says it too, and names the node that has them: refused has-atoms, or blocked with that reason', async () => {
  for (const [name, r] of Object.entries(await heldRuns())) {
    const d = r.req('dry');
    const codes = d.status === 200 ? (d.body.data.reasons || []).map((x) => x.code) : [d.body.code];
    assert(codes.includes('has-atoms') && (d.status !== 200 || d.body.data.outcome === 'blocked'), `${name}, a dry run: has-atoms; got ${d.status} ${show(d.body).slice(0, 400)}`);
    // Who has them, for the Explorer's sentence CH369: the reason's nodes, or the refusal's node.
    const has = HELD[name].of(r.picks);
    if (d.status === 200) {
      const reason = d.body.data.reasons.find((x) => x.code === 'has-atoms');
      assert(reason.kind === 'atoms' && reason.count === 1 && same(reason.nodes.map((x) => x.tapestryKey), [has]) && reason.clearedByWithLinks === false, `${name}: the reason is of the kind atoms and names the one node that has them, which withLinks doesn't clear; got ${show(reason).slice(0, 400)}`);
    } else assert(d.body.node && d.body.node.tapestryKey === has, `${name}: the refusal names the node that has them; got ${show(d.body).slice(0, 400)}`);
  }
});

test('AK11 [AC6]: lamp, whose property shade an Atom points to and whose header is an Atom\'s value, goes with no withLinks; so does the set flower, an Atom\'s value; and so does the property shade. The Atom stays each time', async () => {
  const cases = [
    ['delete-concept', (p) => [[ATOM, TYPES.OF, p.prop.shade], [ATOM, TYPES.VALUE, lamp(p).conceptHeader]], (p) => ({ concept: lamp(p).conceptHeader }), (p) => lamp(p).conceptHeader],
    ['delete-set', (p) => [[ATOM, TYPES.VALUE, p.set.flower]], (p) => ({ set: p.set.flower }), (p) => p.set.flower],
    ['remove-property', (p) => [[ATOM, TYPES.OF, p.prop.shade]], (p) => ({ property: p.prop.shade }), (p) => p.prop.shade],
  ];
  const ranEach = {};
  await A.inPool(cases.map(([op, links, body]) => async () => { ranEach[op] = await over(`atoms-free-${op}`, links, (p) => [post('go', op, body(p))]); }));
  for (const [op, , , gone] of cases) {
    const r = ranEach[op];
    const key = gone(await G.prepared());
    assert(r.req('go').status === 200, `${op}: an Atom's relationship doesn't hold it up (${ADR}); got ${r.req('go').status} ${show(r.req('go').body).slice(0, 400)}`);
    const has = (s, x) => s.nodes.some((n) => n.props.tapestryKey === x);
    assert(has(r.before, key) && !has(r.after, key), `${op}: the node is gone`);
    assert(has(r.after, ATOM), `${op}: the Atom stays`);
  }
});

test('AK12 [AC3; Amendment 1, point 3]: a concept, or a set, that holds an Atom isn\'t deleted: not-empty, by the call and by its dry run, whose reason is its elements, 1 of them; the Atom stays in it', async () => {
  const cases = {
    'delete-concept': [(p) => lamp(p).nodes.superset, (p) => ({ concept: lamp(p).conceptHeader })],
    'delete-set': [(p) => p.set.flower, (p) => ({ set: p.set.flower })],
  };
  const ranEach = {};
  await A.inPool(Object.entries(cases).map(([op, [holder, body]]) => async () => { ranEach[op] = await over(`atoms-in-${op}`, (p) => [[holder(p), 'HAS_ELEMENT', ATOM]], (p) => [post('go', op, body(p)), post('dry', op, { ...body(p), dryRun: true })]); }));
  for (const [op, r] of Object.entries(ranEach)) {
    refusedWith(r.req('go'), 'not-empty', op);
    unchanged(r, op);
    const d = r.req('dry');
    const reason = d.status === 200 && d.body.data.outcome === 'blocked' && d.body.data.reasons.find((x) => x.code === 'not-empty');
    assert(reason && reason.kind === 'elements' && reason.count === 1 && same(reason.nodes.map((x) => x.tapestryKey), [ATOM]), `${op}, a dry run: blocked, its elements, the Atom; got ${d.status} ${show(d.body).slice(0, 400)}`);
  }
});

test('AK13 [AC3; Amendment 1, point 4]: no set goes under atom or tapestry value, and neither goes under another: graph link-set refuses each, and graph create-set a set under either, made-elsewhere, naming graph create-atoms. A link that was there answers already-linked. Graph list-set-links says so of each of their sets, as linkRefused, and null of pet\'s', async () => {
  const { req, scenes } = await ran();
  assert(req('plainSets/pet under spare').status === 200, `guard: pet's superset goes under spare's; got ${show(req('plainSets/pet under spare').body).slice(0, 300)}`);
  for (const [set, parent] of ENDS) {
    const body = refusedWith(req(`sets/${set} under ${parent}`), 'made-elsewhere', `${set} under ${parent}`);
    assert(body.error.includes('graph create-atoms'), `${set} under ${parent}: it names graph create-atoms; got ${show(body.error)}`);
  }
  assert(req('sets/again').status === 200 && req('sets/again').body.data.outcome === 'already-linked', `a link that was there: already-linked; got ${show(req('sets/again').body).slice(0, 300)}`);
  unchanged(scenes.sets, 'after all six');
  for (const [c, want] of [['atom', 'made-elsewhere'], ['tapestry-value', 'made-elsewhere'], ['pet', null]]) {
    const { sets } = req(`sets/links ${c}`).body.data;
    assert(sets.length > 0 && sets.every((x) => x.linkRefused === want), `${c}: linkRefused is ${show(want)} for each set; got ${show(sets.map((x) => x.linkRefused))}`);
  }
  // Create-set needs firmware's set concept, which G's graph has: lamp stands for each of the two there.
  for (const slug of ['atom', 'tapestry-value']) {
    const r = await over(`atoms-set-${slug}`, () => [], (p) => [post('go', 'create-set', { parent: lamp(p).nodes.superset, name: 'by hand' })], (s, p) => { G.nodeOf(s, lamp(p).conceptHeader).props.uuid = `39998:${S.TA}:${slug}`; });
    assert(refusedWith(r.req('go'), 'made-elsewhere', `create-set under ${slug}`).error.includes('graph create-atoms'), `create-set under ${slug}: it names graph create-atoms`);
    unchanged(r, `create-set under ${slug}`);
  }
});

test('AK14 [AC3; Amendment 1, point 5]: graph add-relationship, alone and in a batch, refuses an Atom at either end, of a type an admin declared too: made-elsewhere, naming graph create-atoms. One that an older path left is still taken out', async () => {
  const { req, scenes } = await ran();
  for (const id of ['from', 'to', 'in a batch']) {
    const body = refusedWith(req(`ends/${id}`), 'made-elsewhere', `an Atom, ${id}`);
    assert(/\bAtom\b/.test(body.error) && body.error.includes('graph create-atoms'), `${id}: it says the node is an Atom and names graph create-atoms; got ${show(body.error)}`);
  }
  assert(req('ends/out').status === 200 && req('ends/out').body.data.outcome === 'removed', `the one that was there goes; got ${show(req('ends/out').body).slice(0, 300)}`);
  const cites = (s) => s.rels.filter((r) => r.type === 'CITES').length;
  assert(cites(scenes.ends.before) === 1 && cites(scenes.ends.after) === 0, 'and none was added');
});

test('AK15 [AC3; Amendment 2, point 7]: a set that an older link put under tapestry value takes no node: graph create-element and graph add-to-concept refuse it as set, or as concept when it is that concept\'s own superset and no set is given: made-elsewhere, naming tapestry value, graph create-atoms, and graph unlink-set, which cuts the way from that concept down to it, and then it takes nodes', async () => {
  const { req, scenes } = await ran();
  for (const [op, input] of [['create-element', 'set'], ['add-to-concept', 'set'], ['create-element, no set', 'concept'], ['add-to-concept, no set', 'concept']]) {
    const body = refusedWith(req(`oldLink/${op}`), 'made-elsewhere', op);
    assert(body.input === input && ['tapestry value', 'graph create-atoms', 'graph unlink-set'].every((x) => body.error.includes(x)), `${op}: the input ${input}, with tapestry value and both operations named; got ${show([body.input, body.error])}`);
  }
  const nested = refusedWith(req('nested/create-element'), 'made-elsewhere', 'a nested set');
  assert(nested.input === 'set' && /graph unlink-set until no links lead from that concept down to it/.test(nested.error), `it says what to take out, however the set is nested; got ${show(nested.error)}`);
  assert(req('nested/the outer link').body.code === 'not-empty', `guard: the outer set's own link can't go; got ${show(req('nested/the outer link').body).slice(0, 300)}`);
  for (const id of ['the inner link', 'then']) assert(req(`nested/${id}`).status === 200, `${id}: the set takes nodes once no way leads to it; got ${show(req(`nested/${id}`).body).slice(0, 300)}`);
  const { keys } = scenes.oldLink.seed;
  const { nodes, rels } = scenes.oldLink.after;
  const spare = nodes.find((n) => n.props.tapestryKey === keys['spare-superset']).eid;
  assert(!rels.some((r) => r.type === 'HAS_ELEMENT' && r.from === spare), 'the set took none');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
