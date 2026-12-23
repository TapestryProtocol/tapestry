'use strict';
/**
 * Atoms and value nodes are not words for being ones: being an element of atom or of tapestry value makes no node a
 * word, gives a word no concept that counts, and changes nothing a word could do. Run by test/operations.test.js.
 *
 *   Story: engineering-team/stories/node-reduction-verdict/2-create-a-words-atoms.md (AC10, and AC6 for the edits)
 *   ADR:   engineering-team/decisions/node-reduction-verdict/0002-create-a-words-atoms.md (Decisions 6 and 7)
 *   Plan:  engineering-team/stories/node-reduction-verdict/2-create-a-words-atoms.test-plan.md (AW1 to AW14)
 *
 * Stack-free, every statement on the Cypher engine, over test/helpers/atomsGraph.js's graph. The same seed is read
 * twice: `plain`, before it has Atoms, and `atoms`, with those of lop, dutch and twofold laid out by hand. Three nodes
 * that were there become values: burrow, an element of pet, so a word; loose, which no concept holds; and pet's header,
 * which is an element of nothing. The first stays a word. The other two were none, and stay none.
 *
 *   AW1  list-words lists the same words as before
 *   AW2  list-nodes: the kinds atom and tapestry-value; `words=false` leaves out as many rows as before
 *   AW3  check-nodes calls an Atom, loose and pet's header no word, and burrow one
 *   AW4  lookup-nodes and describe-non-word give the two kinds
 *   AW5  list-node-relationships gives an Atom and a value node their kind and isWord false; burrow stays a word
 *   AW6  list-validation-nodes says isWord, which the Explorer's word page goes by
 *   AW7  lookup-name and search-explorer: loose is no word; burrow is
 *   AW8  describe-tapestry: the same for the nodes a tapestry lists
 *   AW9  the two concepts come last where a node's concepts are listed, after word
 *   AW10 update-node and describe-section ask for no concept because of them
 *   AW11 burrow can't be taken out of pet, its last concept that counts, and no list offers it
 *   AW12 the rule word-types-hold-concept-keys asks for neither key
 *   AW13 a list that ends a page at a value node goes on from there: list-elements, list-relationships,
 *        list-concept-relationships and walk
 *   AW15 review round 1: list-nodes finds and sorts a value node by its value, given as workedOutName
 *   AW15b describe-tapestry gives it the same way
 *   AW16 list-elements says which elements are an Atom or a value and no word, one whose value looks like a UUID too
 *   AW17 list-node-concepts says which concepts count
 *   AW18 find-relationship-record takes no record that only tapestry value holds
 *   AW19 what the operations say of a kind names atom and tapestry-value
 *   AW14 export nostr's cursor takes such a key; a cursor with no key, or one that isn't text, is still refused
 *
 * EXPECTED before the story is built: every test FAILS.
 */

const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const A = require('../../helpers/atomsGraph');

const { ROOT, assert, show } = S;
const { test, run } = S.makeSuite('operations: Atoms and value nodes are no words');
const ADR = 'ADR node-reduction-verdict/0002';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sorted = (xs) => [...xs].sort();
const post = (id, op, body) => ({ id, method: 'POST', url: `/api/tapestry/graph/${op}`, caller: 'owner', body });
const get = (id, op, query, group = 'graph') => ({ id, method: 'GET', url: `/api/tapestry/${group}/${op}?${new URLSearchParams(query)}`, caller: 'owner' });
const ATOM = 'lop:rabbitBreed.name';
/** The full-text index graph search-explorer reads, as test/helpers/searchGraph.js has it, online. */
const INDEX = { ...require('../../helpers/searchGraph').INDEX, state: 'ONLINE', populationPercent: 100 };

const E = { pov: 'everyone' };
/** What both graphs are asked; `atoms` alone is asked about its Atom. */
const both = (k) => [
  get('words', 'list-words', { ...E, limit: '200' }), get('nodes', 'list-nodes', { ...E, limit: '200' }), get('nodes, no words', 'list-nodes', { ...E, limit: '200', words: 'false' }),
  ...['loose', 'pet', 'burrow', 'lop'].flatMap((id) => [get(`validation ${id}`, 'list-validation-nodes', { ...E, node: k[id] }), get(`check ${id}`, 'check-nodes', { ...E, nodes: k[id] }), get(`lookup ${id}`, 'lookup-nodes', { ...E, nodes: k[id] })]),
  get('name loose', 'lookup-name', { ...E, name: 'loose' }), get('name burrow', 'lookup-name', { ...E, name: 'burrow' }),
  get('search loose', 'search-explorer', { ...E, q: 'loose' }), get('search burrow', 'search-explorer', { ...E, q: 'burrow' }),
  get('tapestry', 'describe-tapestry', { ...E, tapestry: k.plot }), get('rule', 'check', { scope: 'graph' }, 'rules'),
];
const asked = (k) => [
  ...both(k),
  get('check atom', 'check-nodes', { ...E, nodes: k[ATOM] }), get('lookup atom', 'lookup-nodes', { ...E, nodes: k[ATOM] }), get('validation atom', 'list-validation-nodes', { ...E, node: k[ATOM] }),
  ...[ATOM, 'loose', 'pet'].map((id) => get(`non-word ${id}`, 'describe-non-word', { ...E, node: k[id] })),
  get('rels lop', 'list-node-relationships', { ...E, node: k.lop }), get('rels atom', 'list-node-relationships', { ...E, node: k[ATOM] }),
  get('rels loose', 'list-node-relationships', { ...E, node: k['lop:rabbitBreed.ears'] }), get('rels burrow', 'list-node-relationships', { ...E, node: k['dutch:rabbitBreed.ears'] }),
  get('concepts burrow', 'list-node-concepts', { ...E, node: k.burrow }), get('section', 'describe-section', { node: k.burrow, concept: k.pet }),
  get('elements of pet', 'list-elements', { ...E, concept: k.pet, sets: 'true' }),
  post('take out', 'remove-from-concept', { node: k.burrow, concept: k.pet, dryRun: true }),
];
/** The four lists that give a node's concepts. */
const lists = (k) => [
  get('nodes', 'list-nodes', { limit: '200' }), get('validation burrow', 'list-validation-nodes', { ...E, node: k.burrow }),
  get('name burrow', 'lookup-name', { name: 'burrow' }), get('concepts burrow', 'list-node-concepts', { ...E, node: k.burrow }),
];
/** The seed's two forms. In `atoms`, lop's ears hold loose's key, so loose is a value. */
const withAtoms = (seed) => {
  seed.storeSet('lop', (j) => { j.rabbitBreed.ears = seed.keys.loose; return j; });
  seed.data.lop.rabbitBreed.ears = seed.keys.loose;
  for (const id of ['lop', 'dutch', 'twofold']) seed.atomize(id);
};
/** A value that looks like a tapestryKey, and that no node had. */
const LIKE_A_KEY = '00000000-0000-4000-8000-000000000791';
const START = (seed) => { seed.state.fulltextIndexes = [INDEX]; seed.tapestry('plot', ['loose', 'pet', 'burrow']); };
const PAGED = Object.freeze({
  'list-elements': (k) => ({ concept: k['tapestry-value'] }),
  'list-relationships': (k) => ({ node: k['tapestry-value-superset'] }),
  'list-concept-relationships': (k) => ({ concept: k['tapestry-value'] }),
  walk: (k) => ({ from: k.lop, direction: 'out', depth: '3' }),
});
const ITEMS = { 'list-elements': 'elements', 'list-relationships': 'relationships', 'list-concept-relationships': 'relationships', walk: 'nodes' };
/** The key a list's item stands for: its node's, or the far end of a relationship. */
const lastKey = (item) => (typeof item.to === 'string' ? item.to : item.to ? item.to.tapestryKey : item.tapestryKey);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const upTo = (n) => Array.from({ length: n }, (_, i) => i + 1);
/** The page sizes asked. Lop's walk gives its Atoms and their property nodes first, so its pages must be longer to end at a value. */
const SIZES = { 'list-elements': upTo(14), 'list-relationships': upTo(14), 'list-concept-relationships': upTo(14), walk: upTo(32) };

let ALL = null;
const ran = () => {
  if (!ALL) {
    ALL = (async () => {
      const first = await A.runScenes({
        plain: { before: START, requests: both },
        atoms: { before: (seed) => { START(seed); withAtoms(seed); }, requests: asked },
        edit: { before: (seed) => { START(seed); withAtoms(seed); }, requests: (k) => [post('fields', 'update-node', { node: k.burrow, fields: { owner: 'Zed' } })] },
        // Pet's header is named vole here: by name, its concept would come after tapestry value.
        late: { before: (seed) => { START(seed); withAtoms(seed); seed.nodes.pet.props.name = 'vole'; }, requests: lists },
        values: {
          before: (seed) => {
            seed.tapestry('valued', ['tapestry-value']);
            seed.edit('lop', (j) => { j.rabbitBreed.origin = LIKE_A_KEY; });
            // A record of "burrow CITES keeper", in no concept, which is one of lop's values.
            const rec = seed.nodes.loose;
            for (const [type, value] of [['nodeFrom', seed.keys.burrow], ['nodeTo', seed.keys.keeper], ['relationshipType', 'CITES']]) {
              const { state } = seed;
              state.nodes.push({ eid: state.nextEid, labels: ['NostrEventTag', 'TapestryNode'], props: { type, value, tapestryKey: `0000000${state.nextEid % 10}-1111-4111-8111-${String(state.nextEid).padStart(12, '0')}` } });
              state.rels.push({ eid: state.nextEid + 1, type: 'HAS_TAG', from: rec.eid, to: state.nextEid, props: {} });
              state.nextEid += 2;
            }
            withAtoms(seed);
          },
          requests: (k) => [
            ...['asc', 'desc'].map((dir) => get(`named ${dir}`, 'list-nodes', { ...E, labels: 'TapestryValue', limit: '200', dir })), get('filtered', 'list-nodes', { ...E, filter: 'WIDE / fl', limit: '200' }),
            get('elements', 'list-elements', { ...E, concept: k['tapestry-value'], limit: '200' }), get('atoms', 'list-elements', { ...E, concept: k.atom, limit: '200' }), get('pets', 'list-elements', { ...E, concept: k.pet }),
            get('tapestry', 'describe-tapestry', { ...E, tapestry: k.valued }), get('concepts', 'list-node-concepts', { ...E, node: k.burrow }),
            get('identity', 'list-concepts', { ...E, limit: '200', identity: 'true' }), get('listed', 'list-concepts', { ...E, limit: '200' }), get('one', 'list-concepts', { ...E, concept: k.atom, identity: 'true' }),
            ...['tapestry-value', 'atom', 'pet'].map((c) => get(`thread ${c}`, 'list-concept-relationships', { ...E, concept: k[c], limit: '200' })), get('held', 'list-node-relationships', { ...E, node: k['tapestry-value-superset'], limit: '200' }),
            get('record', 'find-relationship-record', { ...E, type: 'CITES', from: k.burrow, to: k.keeper }),
          ],
        },
        pages: { before: withAtoms, requests: (k) => Object.entries(PAGED).flatMap(([op, q]) => [get(`${op} whole`, op, { ...E, ...q(k), limit: '200' }), ...SIZES[op].map((n) => get(`${op} ${n}`, op, { ...E, ...q(k), limit: String(n) }))]) },
      });
      // Each page's cursor, sent back over the same graph.
      const { seed } = first.scenes.pages;
      const rest = Object.entries(PAGED).flatMap(([op, q]) => SIZES[op]
        .map((n) => [n, (first.req(`pages/${op} ${n}`).body.data || {}).cursor])
        .filter(([, cursor]) => typeof cursor === 'string')
        .map(([n, cursor]) => get(`${op} ${n}`, op, { ...E, ...q(seed.keys), limit: '200', cursor })));
      const second = await A.runScenes({ rest: { seed, requests: () => rest } });
      return { ...first, rest: second };
    })();
  }
  return ALL;
};
async function data(at) {
  const { req } = await ran();
  const r = req(at);
  assert(r.status === 200 && r.body && r.body.data, `guard: ${at} answers 200; got ${r.status} ${show(r.body).slice(0, 500)}`);
  return r.body.data;
}
const keysOf = async (name) => (await ran()).scenes[name].seed.keys;
/** Each node of a list by the seed's id for it, or its key when it has none (a value node made for a text). */
async function named(name, keys) {
  const byKey = new Map(Object.entries(await keysOf(name)).map(([id, k]) => [k, id]));
  return sorted(keys.map((k) => byKey.get(k) || k));
}

test('AW1 [AC10]: graph list-words lists the same words with Atoms in the graph as without: no Atom, no value node, not loose, not pet\'s header, and burrow still', async () => {
  const [before, after] = [await data('plain/words'), await data('atoms/words')];
  const [was, is] = [await named('plain', before.words.map((w) => w.tapestryKey)), await named('atoms', after.words.map((w) => w.tapestryKey))];
  assert(was.includes('burrow') && !was.includes('loose') && !was.includes('pet'), `guard: burrow is a word, loose and pet's header aren't; got ${show(was)}`);
  assert(same(is, was) && after.total === before.total, `the same ${before.total} words (${ADR} Decision 6); now ${after.total}, with ${show(is.filter((x) => !was.includes(x)).slice(0, 8))} more and ${show(was.filter((x) => !is.includes(x)))} fewer`);
});

test('AW2 [AC10]: graph list-nodes gives each Atom the kind atom, and each node that is a value and no word the kind tapestry-value, loose and pet\'s header among them; burrow is a word. words=false leaves out as many rows as before', async () => {
  const k = await keysOf('atoms');
  const d = await data('atoms/nodes');
  assert(d.nodes.length < 200 || d.matched > 200, 'guard: the page holds the nodes');
  const wrong = d.nodes.filter((n) => {
    const labels = n.labels;
    const want = labels.includes('Atom') ? 'atom' : labels.includes('TapestryValue') ? (n.tapestryKey === k.burrow ? 'word' : 'tapestry-value') : null;
    return want !== null && n.kind !== want;
  });
  assert(d.nodes.some((n) => n.labels.includes('Atom')) && d.nodes.some((n) => n.tapestryKey === k.pet), 'guard: Atoms and pet\'s header are on the page');
  assert(wrong.length === 0, `each has its kind; not so for ${wrong.length}: ${show(wrong.slice(0, 3).map((n) => [n.tapestryKey, n.labels, n.kind]))}`);
  const words = async (scene) => (await data(`${scene}/nodes`)).total - (await data(`${scene}/nodes, no words`)).total;
  const [was, is] = [await words('plain'), await words('atoms')];
  assert(was > 0 && is === was, `words=false leaves out ${was} rows, the words, as before; got ${is}`);
});

test('AW3 [AC10]: graph check-nodes calls an Atom, loose and pet\'s header no word, and checks burrow and lop as words', async () => {
  for (const [id, want] of [['atom', false], ['loose', false], ['pet', false], ['burrow', true], ['lop', true]]) {
    const [e] = (await data(`atoms/check ${id}`)).entries;
    assert(e && e.word === want, `${id}: word is ${want}; got ${show(e && e.word)}`);
  }
});

test('AW4 [AC10]: graph lookup-nodes and graph describe-non-word give an Atom the kind atom, and loose and pet\'s header tapestry-value', async () => {
  for (const [id, at, want] of [['atom', ATOM, 'atom'], ['loose', 'loose', 'tapestry-value'], ['pet', 'pet', 'tapestry-value']]) {
    const [n] = (await data(`atoms/lookup ${id}`)).nodes;
    assert(n && n.kind === want, `lookup-nodes, ${id}: ${want}; got ${show(n && n.kind)}`);
    const d = await data(`atoms/non-word ${at}`);
    assert(d.kind === want, `describe-non-word, ${id}: ${want}; got ${show(d.kind)}`);
  }
  assert((await data('atoms/lookup burrow')).nodes[0].kind === 'word', 'lookup-nodes, burrow: word');
});

test('AW5 [AC10]: graph list-node-relationships: lop\'s Atoms are atom and an Atom\'s value is tapestry-value, isWord false; loose, pointed to, isn\'t a word either, and burrow is one', async () => {
  const out = async (at) => (await data(at)).out.relationships;
  const atoms = (await out('atoms/rels lop')).filter((r) => r.type === A.TYPES.INTO);
  assert(atoms.length > 0 && atoms.every((r) => r.node.kind === 'atom' && r.node.isWord === false), `lop's Atoms: atom, isWord false; got ${show(atoms.map((r) => [r.node.kind, r.node.isWord]))}`);
  for (const [at, kind, isWord] of [['atoms/rels atom', 'tapestry-value', false], ['atoms/rels loose', 'tapestry-value', false], ['atoms/rels burrow', null, true]]) {
    const [r] = (await out(at)).filter((x) => x.type === A.TYPES.VALUE);
    assert(r && r.node.isWord === isWord && (kind === null || r.node.kind === kind), `${at}: isWord ${isWord}${kind ? `, ${kind}` : ''}; got ${show(r && [r.node.kind, r.node.isWord])}`);
  }
});

test('AW6 [AC10]: graph list-validation-nodes says isWord: false for an Atom, loose and pet\'s header; true for burrow and lop. Before there were Atoms it says the same', async () => {
  for (const [name, id, want] of [['atoms', 'atom', false], ['atoms', 'loose', false], ['atoms', 'pet', false], ['atoms', 'burrow', true], ['atoms', 'lop', true], ['plain', 'loose', false], ['plain', 'burrow', true]]) {
    const d = await data(`${name}/validation ${id}`);
    assert(d.isWord === want, `${name}, ${id}: isWord is ${want} (${ADR} Decision 6); got ${show(d.isWord)}`);
  }
});

test('AW7 [AC10]: graph lookup-name finds loose and calls it no word, and burrow a word; graph search-explorer, which leaves out what no concept holds, still doesn\'t find loose, and finds burrow', async () => {
  const k = await keysOf('atoms');
  const [loose] = (await data('atoms/name loose')).matches;
  assert(loose && loose.tapestryKey === k.loose && loose.kind !== 'word', `lookup-name, loose: found, and no word; got ${show(loose)}`);
  assert((await data('atoms/name burrow')).matches.some((m) => m.tapestryKey === k.burrow && m.kind === 'word'), 'lookup-name, burrow: a word');
  const found = async (at) => show(await data(at));
  assert((await found('atoms/search burrow')).includes(k.burrow), 'guard: search-explorer finds burrow');
  assert(!(await found('plain/search loose')).includes((await keysOf('plain')).loose), 'guard: it doesn\'t find loose without Atoms');
  assert(!(await found('atoms/search loose')).includes(k.loose), 'search-explorer doesn\'t find loose with them');
});

test('AW8 [AC10]: graph describe-tapestry, for a tapestry that lists loose, pet\'s header and burrow: only burrow is a word', async () => {
  const k = await keysOf('atoms');
  const { nodes } = await data('atoms/tapestry');
  const kind = (id) => { const n = nodes.find((x) => x.tapestryKey === k[id]); assert(n, `guard: the tapestry lists ${id}; got ${show(nodes.map((x) => x.name))}`); return n.kind; };
  assert(kind('burrow') === 'word', `burrow: a word; got ${kind('burrow')}`);
  for (const id of ['loose', 'pet']) assert(kind(id) !== 'word', `${id}: no word; got ${kind(id)}`);
});

test('AW9 [AC10]: burrow\'s concepts are listed pet first and tapestry value last, after word, by list-nodes, list-validation-nodes, lookup-name and list-node-concepts, whatever pet is called; so its place is under pet', async () => {
  for (const [scene, pet] of [['atoms', 'pet'], ['late', 'vole']]) {
    const k = await keysOf(scene);
    const given = {
      'list-nodes': (await data(`${scene}/nodes`)).nodes.find((n) => n.tapestryKey === k.burrow),
      'list-validation-nodes': await data(`${scene}/validation burrow`),
      'lookup-name': (await data(`${scene}/name burrow`)).matches.find((m) => m.tapestryKey === k.burrow),
      'list-node-concepts': await data(`${scene}/concepts burrow`),
    };
    for (const [op, d] of Object.entries(given)) {
      assert(d, `guard: ${op} answers burrow`);
      const got = d.concepts.map((c) => c.name);
      assert(same(got, [pet, 'word', 'tapestry value']), `${op}: ${pet}, word, tapestry value; got ${show(got)}`);
    }
    // Its trail, and the JSON Schema its page opens on.
    const { place, validationNodes } = given['list-validation-nodes'];
    assert(place && place.as === 'element' && place.concept.name === pet, `its place is under ${pet}; got ${show(place)}`);
    assert(validationNodes.length > 1 && validationNodes[0].concept === k.pet, `pet's validation node comes first; got ${show(validationNodes)}`);
  }
});

test('AW10 [AC6, AC10]: graph update-node changes burrow\'s owner with no concept named, since pet is the only one that counts; graph describe-section says the same of it', async () => {
  const { req } = await ran();
  const r = req('edit/fields');
  assert(r.status === 200 && r.body.data.outcome === 'updated', `the edit goes; got ${r.status} ${show(r.body).slice(0, 400)}`);
  const d = await data('atoms/section');
  assert(d.fields === 'yes' && d.rename === 'yes', `describe-section: fields yes, rename yes; got ${show([d.fields, d.rename])}`);
});

test('AW11 [AC10]: burrow, taken out of pet, would be an element of word and tapestry value alone: it is refused, last-concept, and list-elements says so where it lists pet\'s elements', async () => {
  const { req } = await ran();
  const r = req('atoms/take out');
  assert(r.status === 409 && r.body.code === 'last-concept', `want 409 last-concept; got ${r.status} ${show(r.body).slice(0, 300)}`);
  const k = await keysOf('atoms');
  const e = (await data('atoms/elements of pet')).elements.find((x) => x.tapestryKey === k.burrow);
  assert(e && e.sets.every((s) => s.removeRefused === 'last-concept'), `list-elements: last-concept; got ${show(e && e.sets)}`);
});

test('AW12 [AC10]: the rule word-types-hold-concept-keys finds nothing more with Atoms than without: it asks no word for the key atom or tapestryValue', async () => {
  const [was, is] = [await data('plain/rule'), await data('atoms/rule')];
  assert(is.rules.includes('word-types-hold-concept-keys') && is.judged > 0, 'guard: the rule ran');
  const asks = is.violations.filter((v) => ['atom', 'tapestryValue'].includes(v.key));
  assert(asks.length === 0, `it asks for neither key; got ${show(asks.map((v) => v.message)).slice(0, 400)}`);
  assert(is.found === was.found, `it finds ${was.found}, as before; got ${is.found}`);
});

test('AW13 [AC10]: a page that ends at a value node has a next page. For list-elements, list-relationships, list-concept-relationships and walk, a page of any size and what its cursor gives are the whole list', async () => {
  const { req, rest } = await ran();
  for (const op of Object.keys(PAGED)) {
    const whole = (await data(`pages/${op} whole`))[ITEMS[op]];
    assert(Array.isArray(whole) && whole.length > 8, `guard: ${op} has a list to page; got ${show(whole && whole.length)}`);
    let ended = 0;
    for (const n of SIZES[op]) {
      const page = req(`pages/${op} ${n}`).body.data;
      if (typeof page.cursor !== 'string') continue;
      if (!UUID.test(lastKey(page[ITEMS[op]][n - 1]))) ended += 1;
      const next = rest.req(`rest/${op} ${n}`);
      assert(next.status === 200, `${op}, a page of ${n}: its cursor is taken (${ADR} Decision 7); got ${next.status} ${show(next.body).slice(0, 300)}`);
      assert(same([...page[ITEMS[op]], ...next.body.data[ITEMS[op]]], whole), `${op}: a page of ${n} and the rest are the whole list`);
    }
    assert(ended > 0, `guard: some page of ${op} ended at a value node`);
  }
});

const byName = (a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : a < b ? -1 : 1);

test('AW15 [AC10; Amendment 1, point 7]: graph list-nodes gives a value node with no name its value as workedOutName, finds it by part of it without case, and sorts it by it, both ways, with the other worked-out names', async () => {
  const { nodes } = await data('values/filtered');
  assert(same(nodes.map((n) => [n.tapestryKey, n.kind, n.name, n.workedOutName]), [['wide / flat', 'tapestry-value', null, 'wide / flat']]), `one row, the value; got ${show(nodes.map((n) => [n.tapestryKey, n.kind, n.name, n.workedOutName]))}`);
  for (const [dir, turn] of [['asc', (x) => x], ['desc', (x) => x.reverse()]]) {
    const rows = (await data(`values/named ${dir}`)).nodes.filter((n) => n.name === null);
    assert(rows.length > 5 && rows.every((n) => n.workedOutName === n.tapestryKey), `guard: the values with no name; got ${show(rows.map((n) => n.workedOutName))}`);
    const got = rows.map((n) => n.workedOutName);
    assert(same(got, turn([...got].sort(byName))), `${dir}: in the order of their values; got ${show(got)}`);
  }
});

test('AW15b [AC10; Amendment 1, point 7]: graph describe-tapestry gives a value node with no name its value as workedOutName too, and lists it by it', async () => {
  const { nodes } = await data('values/tapestry');
  const rows = nodes.filter((n) => n.kind === 'tapestry-value' && n.name === null);
  assert(rows.length > 5 && rows.every((n) => n.workedOutName === n.tapestryKey), `each its own workedOutName; got ${show(rows.map((n) => [n.tapestryKey, n.workedOutName]))}`);
  const got = rows.map((n) => n.tapestryKey);
  assert(same(got, [...got].sort(byName)), `in the order of their values; got ${show(got)}`);
});

test('AW16 [AC10; Amendment 1, point 7]: graph list-elements gives an element that is a value or an Atom, and no word, its kind, one whose value looks like a tapestryKey too; burrow, a word, and pet\'s elements have none', async () => {
  const k = await keysOf('values');
  const { elements } = await data('values/elements');
  const kindOf = (key) => { const e = elements.find((x) => x.tapestryKey === key); assert(e, `guard: ${key} is listed`); return 'kind' in e ? e.kind : null; };
  for (const [key, want] of [[LIKE_A_KEY, 'tapestry-value'], ['Lop', 'tapestry-value'], [k.loose, 'tapestry-value'], [k.burrow, null]]) assert(kindOf(key) === want, `${key}: ${show(want)}; got ${show(kindOf(key))}`);
  const { elements: atoms } = await data('values/atoms');
  assert(atoms.length > 0 && atoms.every((e) => e.kind === 'atom'), `atom's elements: atom; got ${show(atoms.slice(0, 2))}`);
  const { elements: pets } = await data('values/pets');
  assert(pets.length > 0 && pets.every((e) => !('kind' in e)), `pet's elements: none; got ${show(pets.slice(0, 2))}`);
});

test('AW17 [AC10; Amendment 1, point 8]: graph list-node-concepts says which of burrow\'s concepts count: pet does; word and tapestry value don\'t', async () => {
  const got = (await data('values/concepts')).concepts.map((c) => [c.name, c.counts]);
  assert(same(got, [['pet', true], ['word', false], ['tapestry value', false]]), `counts by concept; got ${show(got)}`);
});

test('AW18 [AC10]: graph find-relationship-record gives no record for a node with the right tags that only tapestry value holds', async () => {
  const d = await data('values/record');
  assert(d.record === null, `none, as before loose was a value; got ${show(d.record)}`);
});

test('AW19 [AC10]: where an operation lists the kinds a node can have, atom and tapestry-value are among them: the declared answers of list-nodes and list-node-relationships, and what the catalog says of the second', () => {
  const op = (name) => require(path.join(ROOT, `src/operations/catalog/graph/${name}.js`));
  const enums = (x, out = []) => { if (x && typeof x === 'object') { if (Array.isArray(x.enum) && x.enum.includes('person-node')) out.push(x.enum); Object.values(x).forEach((v) => enums(v, out)); } return out; };
  for (const name of ['list-nodes', 'list-node-relationships']) {
    const lists = enums(op(name).result.schema);
    assert(lists.length > 0 && lists.every((l) => l.includes('atom') && l.includes('tapestry-value')), `${name}: its declared kinds have both; got ${show(lists)}`);
    assert(['`atom`', '`tapestry-value`'].every((x) => String(op(name).description).includes(x)), `${name}: its description names both`);
  }
  const row = require('fs').readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => /^\|[^|]*list-node-relationships/.test(l));
  assert(row && row.includes('`atom`') && row.includes('`tapestry-value`') && !/sixteen/.test(row), `the catalog's row for list-node-relationships names both; got ${show(row).slice(0, 500)}`);
});

test('AW20 [AC3; Amendment 2, point 3]: with identity, graph list-concepts says of atom and tapestry value alone that graph create-atoms makes their elements, as atomsOnly: true for each of the two, false for every other, and in no answer without identity', async () => {
  const { concepts } = await data('values/identity');
  assert(same(concepts.filter((c) => c.atomsOnly !== false).map((c) => [c.name, c.atomsOnly]), [['atom', true], ['tapestry value', true]]), `the two alone; got ${show(concepts.map((c) => [c.name, c.atomsOnly]))}`);
  assert((await data('values/one')).concepts[0].atomsOnly === true, 'and of atom asked for alone');
  assert((await data('values/listed')).concepts.every((c) => !('atomsOnly' in c)), 'without identity no row has it');
});

test('AW21 [AC10; Amendment 2, point 6]: graph list-concept-relationships gives an end that is a value or an Atom, and no word, its kind, one whose value looks like a tapestryKey too; burrow, a word, and pet\'s sets and elements have none. Graph list-node-relationships gives a value node with no name its value as workedOutName, and sorts by it without case', async () => {
  const k = await keysOf('values');
  const ends = async (c) => new Map((await data(`values/thread ${c}`)).relationships.flatMap((r) => [r.from, r.to]).map((e) => [e.tapestryKey, 'kind' in e ? e.kind : null]));
  const values = await ends('tapestry-value');
  for (const [key, want] of [[LIKE_A_KEY, 'tapestry-value'], ['Lop', 'tapestry-value'], [k.loose, 'tapestry-value'], [k.burrow, null], [k['tapestry-value-superset'], null]]) assert(values.get(key) === want, `${key}: ${show(want)}; got ${show(values.get(key))}`);
  const atoms = [...(await ends('atom')).entries()].filter(([key]) => ![k.atom, k['atom-superset']].includes(key));
  assert(atoms.length > 5 && atoms.every(([, kind]) => kind === 'atom'), `atom's elements: atom; got ${show(atoms.slice(0, 3))}`);
  // Pet's own header is a value here, which no concept but tapestry value holds.
  const pets = [...(await ends('pet'))].filter(([key]) => key !== k.pet);
  assert(pets.length > 3 && pets.every(([, kind]) => kind === null), `pet's other ends: none; got ${show(pets)}`);
  const rows = (await data('values/held')).out.relationships.map((r) => r.node).filter((n) => n.kind === 'tapestry-value' && n.name === null);
  assert(rows.length > 5 && rows.every((n) => n.workedOutName === n.tapestryKey), `each its own workedOutName; got ${show(rows.map((n) => [n.tapestryKey, n.workedOutName]))}`);
  const got = rows.map((n) => n.tapestryKey);
  assert(same(got, [...got].sort(byName)), `in the order of their values; got ${show(got)}`);
});

test('AW22 [AC10; Amendment 2, from review round 2]: graph describe-non-word and graph lookup-name name both kinds where they say which kinds they give, and so do their rows in the catalog', () => {
  const rows = require('fs').readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n');
  for (const name of ['describe-non-word', 'lookup-name']) {
    const { description } = require(path.join(ROOT, `src/operations/catalog/graph/${name}.js`));
    const row = rows.find((l) => l.startsWith(`| \`${name}\``));
    for (const [where, said] of [['its description', String(description)], ['its row in the catalog', String(row)]]) assert(/\batom\b/.test(said) && said.includes('tapestry-value'), `${name}: ${where} names both; got ${show(said).slice(0, 300)}`);
  }
});

test('AW14 [AC10]: the cursor of graph export takes the key of a value node as its last, and still refuses a position with a key that isn\'t text', () => {
  const Sc = require(path.join(ROOT, 'src/operations/catalog/export/_scope.js'));
  const scope = Sc.fingerprint('everything', '');
  const taken = (position) => { try { return same(Sc.decodeCursor(Sc.encodeCursor(scope, position), scope), position); } catch (e) { return e.code || e.message; } };
  assert(taken([0, 0, '11111111-2222-4333-8444-555555555555']) === true, `guard: a UUID is taken; got ${show(taken([0, 0, '11111111-2222-4333-8444-555555555555']))}`);
  assert(taken([0, 0, 5]) !== true, 'guard: a number isn\'t');
  assert(taken([0, 0, 'holland-lop']) === true, `the key holland-lop is taken (${ADR} Decision 7); got ${show(taken([0, 0, 'holland-lop']))}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
