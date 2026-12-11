'use strict';
/**
 * The graph the concept page's operation suites seed for test/helpers/graphFake.js (story tapestry-explorer-read #3,
 * ADR tapestry-explorer-read/0003 Decisions 1 to 4; its test plan, "The seeds"), built by hand as
 * conceptPlacementGraph.js is, with ASCII names only. Every node carries TapestryNode and a tapestryKey unless it says
 * otherwise, and every node is the assistant's (TA, test/helpers/graphOpsSuite.js's) unless it says otherwise.
 *
 * A concept is a header (ConceptHeader and ListHeader) that points to its superset through IS_THE_CONCEPT_FOR. A set
 * sits inside another through IS_A_SUPERSET_OF, and holds an element through HAS_ELEMENT.
 *
 *   custom nip       names tag "custom nip" / "custom nips", a description tag. Its superset CN sits inside the
 *                    superset of written content. Inside CN: the supersets of draft nip (DN) and nostrhub nip (NH),
 *                    the set "a loose set" (LS, inside DN as well, made there first), and "brace set" (keyed {}),
 *                    which holds the set "under brace" (UB).
 *   its elements     Alpha NIP, Beta NIP, Gamma NIP in DN; Decentralized Lists in NH; Both NIP in DN and NH; Loose NIP
 *                    in CN and LS; Low NIP, by the low peer, in DN; Brace NIP in brace set; Under brace NIP in UB;
 *                    Foreign NIP in DN and in "foreign set", a set of the concept other thing. An element with no key
 *                    sits in DN and is no element. "Other only" sits in foreign set alone.
 *   dog              names tag "dog" / "dogs", description "Dog is a concept."; its superset holds Rover directly and
 *                    sits inside no set
 *   image            no names tag and no json: its singular is the header's name, its plural none; no element
 *   json names       its names in its json tag's conceptHeader.oNames
 *   nameless         a header with no name and no names: both forms none
 *   bare             a header with no superset
 *   lo concept       by the low peer, with a superset
 *   tapestry         the header at 39998:<TA>:tapestry, the address firmware's conceptUuid('tapestry') gives
 *                    (firmware/active/manifest.json holds the slug tapestry). Its superset holds eight tapestries:
 *                      firmware      lists custom nip, dog and image in graph.nodes
 *                      validation    by the low peer; lists custom nip
 *                      physics       lists dog
 *                      broken        a json tag that is no JSON
 *                      no json       no json tag
 *                      empty         JSON with no graph
 *                      stringy       graph.nodes holds custom nip's address as a bare string, no { uuid }
 *                      imports only  custom nip under graph.imports alone
 *   other tapestry   the high peer's own concept named tapestry (39998:<hi>:tapestry); its one element, elsewhere,
 *                    lists custom nip and is no tapestry here
 *   no address       a keyed node with no uuid
 *   change entry     a keyed GraphChange node, which names no node for unknown-node
 *   keyless set      a set with no tapestryKey inside CN, holding "Keyless held NIP": the element's direct set answers
 *                    a null tapestryKey
 *   the ties         list-concepts' steps when a step has two holders or two supersets (ADR Decision 1's order):
 *                      tie parent      the concept every tie case sits under; zz other, a second concept
 *                      tie case        holders "b holder" and "A holder": A to Z without case
 *                      tie written     holders "same holder" and "Same holder": then as written
 *                      tie key         two holders "one holder", keyed TIE_KEYS: then by tapestryKey
 *                      tie order       two supersets, each held: the superset first, then the holder
 *                      tie filter      one holder under zz other's superset, which no step to tie parent passes
 *                      tie brace       its holder keyed {}: a null tapestryKey
 *                      tie nameless    its holder with no name: a null name
 *
 * seedPage(opts) → { state, keys, addresses, expected, file(dir) }. keys maps each named node to its tapestryKey,
 * addresses each node to its uuid. expected holds the hand answers the suites compare with (see below).
 */

const path = require('path');
const crypto = require('crypto');
const { emptyState, writeState } = require('./graphFake');
const S = require('./graphOpsSuite');
const { PEERS } = require('./elementsGraph');

/** Fixed keys for the two holders of tie key, so the lower key is the second one made. */
const TIE_KEYS = Object.freeze({
  low: '10000000-0000-4000-8000-0000000000a1',
  high: 'f0000000-0000-4000-8000-0000000000a1',
});

function seedPage({ owner = S.OWNER, ta = S.TA } = {}) {
  const s = emptyState();
  const keys = {};
  const addresses = {};
  const nodes = {};

  const add = (id, labels, props, key) => {
    const p = { ...props };
    const k = key === undefined ? crypto.randomUUID() : key;
    if (k !== null) p.tapestryKey = k;
    const n = { eid: s.nextEid++, labels: [...labels, 'TapestryNode'], props: p };
    s.nodes.push(n);
    if (id) {
      nodes[id] = n;
      if (k !== null) keys[id] = k;
      if (p.uuid) addresses[id] = p.uuid;
    }
    return n;
  };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  const tag = (n, props) => link(n, 'HAS_TAG', add(null, ['NostrEventTag'], props));
  const sub = (holder, held) => link(holder, 'IS_A_SUPERSET_OF', held);
  const has = (holder, element) => link(holder, 'HAS_ELEMENT', element);

  const header = (id, { name = id.replace(/-/g, ' '), author = ta, slug = id, key } = {}) => add(id, ['NostrEvent', 'ListHeader', 'ConceptHeader'], {
    kind: 39998, uuid: `39998:${author}:${slug}`, pubkey: author, created_at: 1700000000,
    id: crypto.createHash('sha256').update(`the event of 39998:${author}:${slug}`).digest('hex'),
    ...(name === null ? {} : { name }),
  }, key);
  const superset = (id, name, author = ta) => add(`${id}-superset`, ['NostrEvent', 'ListItem', 'Superset'], { kind: 39999, uuid: `39999:${author}:${id}-superset`, name, pubkey: author });
  const set = (id, name, { key, author = ta } = {}) => add(id, ['Set'], { uuid: `39999:${author}:${id}`, name, pubkey: author }, key);
  const element = (id, name, { author = ta, key } = {}) => add(id, ['NostrEvent', 'ListItem'], { kind: 39999, uuid: `39999:${author}:${id}`, name, pubkey: author }, key);
  function concept(id, supName, opts = {}) {
    const h = header(id, opts);
    const sup = superset(id, supName, opts.author || ta);
    link(h, 'IS_THE_CONCEPT_FOR', sup);
    return { h, sup };
  }

  // ── custom nip and its thread ──
  const wc = concept('written-content', 'superset for the concept of written content');
  const cn = concept('custom-nip', 'superset for the concept of custom nips');
  tag(cn.h, { type: 'names', value: 'custom nip', value1: 'custom nips' });
  tag(cn.h, { type: 'description', value: 'A nostr NIP written outside the NIPs repository.' });
  sub(wc.sup, cn.sup);
  const dn = concept('draft-nip', 'superset for the concept of draft nips');
  const nh = concept('nostrhub-nip', 'superset for the concept of nostrhub nips');
  sub(cn.sup, dn.sup);
  sub(cn.sup, nh.sup);
  const ls = set('a-loose-set', 'a loose set');
  sub(dn.sup, ls);
  sub(cn.sup, ls);
  const br = set('brace-set', 'brace set', { key: '{}' });
  sub(cn.sup, br);
  const ub = set('under-brace', 'under brace');
  sub(br, ub);
  const other = concept('other-thing', 'superset for the concept of other things');
  const fs = set('foreign-set', 'foreign set');
  sub(other.sup, fs);

  const e = {};
  for (const [id, name] of [['alpha-nip', 'Alpha NIP'], ['beta-nip', 'Beta NIP'], ['gamma-nip', 'Gamma NIP']]) { e[id] = element(id, name); has(dn.sup, e[id]); }
  e['decentralized-lists'] = element('decentralized-lists', 'Decentralized Lists');
  has(nh.sup, e['decentralized-lists']);
  e['both-nip'] = element('both-nip', 'Both NIP');
  has(dn.sup, e['both-nip']);
  has(nh.sup, e['both-nip']);
  e['loose-nip'] = element('loose-nip', 'Loose NIP');
  has(ls, e['loose-nip']);
  has(cn.sup, e['loose-nip']);
  e['low-nip'] = element('low-nip', 'Low NIP', { author: PEERS.lo });
  has(dn.sup, e['low-nip']);
  e['brace-nip'] = element('brace-nip', 'Brace NIP');
  has(br, e['brace-nip']);
  e['under-brace-nip'] = element('under-brace-nip', 'Under brace NIP');
  has(ub, e['under-brace-nip']);
  e['foreign-nip'] = element('foreign-nip', 'Foreign NIP');
  has(dn.sup, e['foreign-nip']);
  has(fs, e['foreign-nip']);
  has(dn.sup, element('keyless-nip', 'Keyless NIP', { key: null }));
  has(fs, element('other-only', 'Other only'));
  const ks = set('keyless-set', 'keyless set', { key: null });
  sub(cn.sup, ks);
  e['keyless-held-nip'] = element('keyless-held-nip', 'Keyless held NIP');
  has(ks, e['keyless-held-nip']);

  // ── dog, image, json names, nameless, bare, lo concept ──
  const dog = concept('dog', 'superset for the concept of dogs');
  tag(dog.h, { type: 'names', value: 'dog', value1: 'dogs' });
  tag(dog.h, { type: 'description', value: 'Dog is a concept.' });
  has(dog.sup, element('rover', 'Rover'));
  concept('image', 'superset for the concept of images');
  const jn = concept('json-names', 'superset for the concept of json things');
  tag(jn.h, { type: 'json', value: JSON.stringify({ conceptHeader: { oNames: { singular: 'json thing', plural: 'json things' }, description: 'Named in its JSON.' } }) });
  concept('nameless', 'superset with no named concept', { name: null });
  header('bare');
  concept('lo-concept', 'superset for the concept of lo things', { author: PEERS.lo });

  // ── tapestries ──
  const tp = concept('tapestry', 'superset for the concept of tapestries');
  const listing = (...ids) => ({ tapestry: { slug: 'x' }, graph: { nodes: ids.map((id) => ({ uuid: addresses[id], slug: id })) } });
  const tapestry = (id, json, { author = ta, holder = tp.sup } = {}) => {
    const t = element(id, id.replace(/-/g, ' '), { author });
    has(holder, t);
    if (json !== undefined) tag(t, { type: 'json', value: typeof json === 'string' ? json : JSON.stringify(json) });
    return t;
  };
  tapestry('firmware', listing('custom-nip', 'dog', 'image'));
  tapestry('validation', listing('custom-nip'), { author: PEERS.lo });
  tapestry('physics', listing('dog'));
  tapestry('broken', '{"graph": {"nodes": [');
  tapestry('no-json');
  tapestry('empty', { tapestry: { slug: 'empty' } });
  tapestry('stringy', { graph: { nodes: [addresses['custom-nip']] } });
  tapestry('imports-only', { graph: { nodes: [], imports: [{ uuid: addresses['custom-nip'] }] } });
  const otherTp = concept('other-tapestry', 'superset for the high peer\'s tapestries', { name: 'tapestry', author: PEERS.hi, slug: 'tapestry' });
  tapestry('elsewhere', listing('custom-nip'), { holder: otherTp.sup, author: PEERS.hi });
  add('no-address', ['NostrEvent', 'ListItem'], { name: 'no address', pubkey: ta });
  add('change-entry', ['GraphChange'], { at: '2026-01-01T00:00:00.000Z', byRole: 'owner', byPubkey: owner, operation: 'graph add-relationship', keys: [], changes: '[]' });

  // ── ties for placement's steps: each concept sits under tie parent, through the holders named ──
  const tieParent = concept('tie-parent', 'tie parent superset');
  concept('zz-other', 'zz other superset');
  const holder = (id, name, { key, under = tieParent.sup } = {}) => {
    const h = add(id, ['Set'], { uuid: `39999:${ta}:${id}`, ...(name === null ? {} : { name }), pubkey: ta }, key);
    sub(under, h);
    return h;
  };
  const tie = (id, ...holders) => { const c = concept(id, `${id.replace(/-/g, ' ')} superset`); for (const h of holders) sub(h, c.sup); return c; };
  tie('tie-case', holder('b-holder', 'b holder'), holder('a-holder', 'A holder'));
  tie('tie-written', holder('same-lower', 'same holder'), holder('same-upper', 'Same holder'));
  tie('tie-key', holder('one-high', 'one holder', { key: TIE_KEYS.high }), holder('one-low', 'one holder', { key: TIE_KEYS.low }));
  const order = header('tie-order');
  for (const [sup, hold, name] of [['tie-order-b', 'order-a-holder', 'order a holder'], ['tie-order-a', 'order-z-holder', 'order z holder']]) {
    const x = add(`${sup}-superset`, ['NostrEvent', 'ListItem', 'Superset'], { kind: 39999, uuid: `39999:${ta}:${sup}-superset`, name: `${sup.replace(/-/g, ' ')} superset`, pubkey: ta });
    link(order, 'IS_THE_CONCEPT_FOR', x);
    sub(holder(hold, name), x);
  }
  tie('tie-filter', holder('filter-a-holder', 'filter a holder', { under: nodes['zz-other-superset'] }), holder('filter-b-holder', 'filter b holder'));
  tie('tie-brace', holder('brace-holder', 'brace holder', { key: '{}' }));
  tie('tie-nameless', holder('nameless-holder', null));

  // the web of trust's scores, as conceptListGraph.js gives them
  const user = (pubkey, influence) => add(null, ['NostrUser'], { pubkey, influence });
  user(PEERS.hi, 0.2);
  user(PEERS.lo, 0.01);
  user(owner, 1);

  // ── the hand answers ──
  const ref = (id) => ({ tapestryKey: keys[id] === undefined || keys[id] === '{}' ? null : keys[id], name: nodes[id].props.name === undefined ? null : nodes[id].props.name });
  const step = (sup, held) => ({ superset: ref(sup), set: ref(held) });
  const BRACE = { tapestryKey: null, name: 'brace set' };
  const expected = {
    /** list-concepts' names per concept: { singular, plural }. */
    names: {
      'custom-nip': { singular: 'custom nip', plural: 'custom nips' },
      dog: { singular: 'dog', plural: 'dogs' },
      image: { singular: 'image', plural: null },
      'json-names': { singular: 'json thing', plural: 'json things' },
      nameless: { singular: null, plural: null },
      bare: { singular: 'bare', plural: null },
    },
    /** list-elements with sets, concept custom nip: each element by id, with its direct sets in order. */
    customNipElements: {
      'alpha-nip': [ref('draft-nip-superset')],
      'beta-nip': [ref('draft-nip-superset')],
      'gamma-nip': [ref('draft-nip-superset')],
      'decentralized-lists': [ref('nostrhub-nip-superset')],
      'both-nip': [ref('draft-nip-superset'), ref('nostrhub-nip-superset')],
      'loose-nip': [ref('custom-nip-superset'), ref('a-loose-set')],
      'low-nip': [ref('draft-nip-superset')],
      'brace-nip': [BRACE],
      'under-brace-nip': [ref('under-brace')],
      'foreign-nip': [ref('draft-nip-superset')],
      'keyless-held-nip': [{ tapestryKey: null, name: 'keyless set' }],
    },
    /** list-elements with sets, set draft nip's superset: the listed set first, then by name. */
    draftNipSetElements: {
      'alpha-nip': [ref('draft-nip-superset')],
      'beta-nip': [ref('draft-nip-superset')],
      'gamma-nip': [ref('draft-nip-superset')],
      'both-nip': [ref('draft-nip-superset')],
      'loose-nip': [ref('a-loose-set')],
      'low-nip': [ref('draft-nip-superset')],
      'foreign-nip': [ref('draft-nip-superset')],
    },
    /** list-sets, concept custom nip: each row by id, from everyone and from the owner. */
    customNipSets: {
      'custom-nip-superset': { superset: true, inside: [ref('written-content-superset')], elements: 1, ownerElements: 1 },
      'draft-nip-superset': { superset: false, inside: [ref('custom-nip-superset')], elements: 6, ownerElements: 5 },
      'nostrhub-nip-superset': { superset: false, inside: [ref('custom-nip-superset')], elements: 2, ownerElements: 2 },
      'a-loose-set': { superset: false, inside: [ref('custom-nip-superset'), ref('draft-nip-superset')], elements: 1, ownerElements: 1 },
      'under-brace': { superset: false, inside: [BRACE], elements: 1, ownerElements: 1 },
    },
    dogSets: { 'dog-superset': { superset: true, inside: [], elements: 1, ownerElements: 1 } },
    imageSets: { 'image-superset': { superset: true, inside: [], elements: 0, ownerElements: 0 } },
    /** list-tapestries: every tapestry; and with lists, the ones that list each node, from everyone and the owner. */
    tapestries: ['firmware', 'validation', 'physics', 'broken', 'no-json', 'empty', 'stringy', 'imports-only'],
    tapestriesByOwner: ['firmware', 'physics', 'broken', 'no-json', 'empty', 'stringy', 'imports-only'],
    lists: {
      'custom-nip': { everyone: ['firmware', 'validation'], owner: ['firmware'] },
      dog: { everyone: ['firmware', 'physics'], owner: ['firmware', 'physics'] },
      image: { everyone: ['firmware'], owner: ['firmware'] },
      bare: { everyone: [], owner: [] },
      'alpha-nip': { everyone: [], owner: [] },
      'no-address': { everyone: [], owner: [] },
    },
    unread: { everyone: 2, owner: 2 },
    /** placement's chain and steps for the concepts of this seed that test a step's rule. */
    steps: {
      'custom-nip': { chain: ['written-content'], steps: [step('custom-nip-superset', 'written-content-superset')] },
      'draft-nip': { chain: ['custom-nip', 'written-content'], steps: [step('draft-nip-superset', 'custom-nip-superset'), step('custom-nip-superset', 'written-content-superset')] },
      'tie-case': { chain: ['tie-parent'], steps: [step('tie-case-superset', 'a-holder')] },
      'tie-written': { chain: ['tie-parent'], steps: [step('tie-written-superset', 'same-upper')] },
      'tie-key': { chain: ['tie-parent'], steps: [step('tie-key-superset', 'one-low')] },
      'tie-order': { chain: ['tie-parent'], steps: [step('tie-order-a-superset', 'order-z-holder')] },
      'tie-filter': { chain: ['tie-parent'], steps: [step('tie-filter-superset', 'filter-b-holder')] },
      'tie-brace': { chain: ['tie-parent'], steps: [step('tie-brace-superset', 'brace-holder')] },
      'tie-nameless': { chain: ['tie-parent'], steps: [step('tie-nameless-superset', 'nameless-holder')] },
      dog: { chain: [], steps: [] },
      bare: { chain: [], steps: [] },
    },
  };

  return {
    state: s,
    keys,
    addresses,
    expected,
    /** Write the state to <dir>/graph.json and return its path. */
    file(dir) { const f = path.join(dir, 'graph.json'); writeState(f, s); return f; },
  };
}

module.exports = { seedPage, TIE_KEYS };
