'use strict';
/**
 * The graph the graph list-concepts placement suite seeds for test/helpers/graphFake.js (story tapestry-explorer-read
 * #2, ADR tapestry-explorer-read/0002 Decision 2; its test plan, "The seeds"), built by hand as conceptListGraph.js is,
 * with ASCII names only. Every node carries TapestryNode and a tapestryKey unless it says otherwise, and every concept
 * is the assistant's (TA, test/helpers/graphOpsSuite.js's) unless it says otherwise.
 *
 * A concept is a header (ConceptHeader and ListHeader) that points to its superset through IS_THE_CONCEPT_FOR. "A sits
 * under B" is written below as A < B: B's superset holds A's superset through IS_A_SUPERSET_OF, directly or through
 * sets that are no concept's superset. The concept word is the header at 39998:<TA>:word, the address firmware's
 * conceptUuid('word') gives (firmware/active/manifest.json holds the slug word).
 *
 *   word            the concept word, though it sits under language                is-word
 *   language        word < language; nothing above it                               under-none
 *   graph < word                                                                     reaches-word  word
 *   tapestry < graph                                                                 reaches-word  graph, word
 *   written content, nothing above it                                                under-none
 *   custom nip < written content                                                     outside       written content
 *   draft nip < custom nip                                                           outside       custom nip, written content
 *   verb < word through the set "kinds of word", which is no concept's superset      reaches-word  word
 *   pronoun < graph through the superset of "hidden kind", a header with no key      reaches-word  graph, word
 *   article < word through the superset of "brace kind", a header keyed {}           reaches-word  word
 *   lemma < aardvark top (one step, no word) and < noun phrase < graph < word        reaches-word  noun phrase, graph, word
 *   aardvark top, noun phrase                                                        under-none; reaches-word  graph, word
 *   y tie < Beta top and < alpha top, both with nothing above: names decide without
 *     case, so alpha top wins though "Beta top" comes first as written              outside       alpha top
 *   z tie < noun < word and < adjective < word: names decide                         reaches-word  adjective, word
 *   loop a < loop b < loop a: every concept the walk reaches has a parent           outside       loop b (and loop a)
 *   twin high: its first superset (made first, the lower key) < Beta top, its
 *     second < graph                                                                 reaches-word  graph, word
 *   twin low: its first superset < graph, its second < Beta top                      reaches-word  graph, word
 *   other word, named "word", by the high peer: no stand-in for the concept word     under-none
 *   other child < other word                                                         outside       word (other word's name)
 *   lo parent, by the low peer, < word                                               reaches-word  word
 *   lo child < lo parent: from the owner, lo parent is no row, and still a step      reaches-word  lo parent, word
 *   lone header, lone by hi (the high peer's), not a superset (its class thread
 *     starts at a node labelled Set alone): no superset                              no-superset
 *   nameless parent, a header with no name; orphan child < nameless parent           under-none; outside  (no name)
 * Not rows: hidden kind (no tapestryKey) and brace kind (keyed {}).
 *
 * seedPlacement(opts) → { state, keys, rows, file(dir) }. rows holds, for each row, { id, tapestryKey, name, author,
 * kept (from the owner's point of view), placement: { reading, chain: [{ tapestryKey, name }] } } as Decision 2 gives
 * it. keys maps each named node to its tapestryKey.
 */

const path = require('path');
const crypto = require('crypto');
const { emptyState, writeState } = require('./graphFake');
const S = require('./graphOpsSuite');
const { PEERS } = require('./elementsGraph');

/** Fixed keys for the two supersets of each twin, so "the first" is first by key and by the order made. */
const TWIN_KEYS = Object.freeze({
  highFirst: '11000000-0000-4000-8000-000000000001',
  highSecond: 'ee000000-0000-4000-8000-000000000001',
  lowFirst: '12000000-0000-4000-8000-000000000001',
  lowSecond: 'ef000000-0000-4000-8000-000000000001',
});

function seedPlacement({ owner = S.OWNER, ta = S.TA } = {}) {
  const s = emptyState();
  const keys = {};
  const made = {};
  const own = [ta, owner];
  const kept = (a) => a === null || own.includes(a) || a === PEERS.hi;

  const add = (id, labels, props, key) => {
    const p = { ...props };
    const k = key === undefined ? crypto.randomUUID() : key;
    if (k !== null) p.tapestryKey = k;
    const n = { eid: s.nextEid++, labels: [...labels, 'TapestryNode'], props: p };
    s.nodes.push(n);
    if (id && k !== null) keys[id] = k;
    return n;
  };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  const sub = (holder, held) => link(holder, 'IS_A_SUPERSET_OF', held);

  /** A header, signed, as conceptListGraph.js makes one; name null gives none. */
  const header = (id, { name = id.replace(/-/g, ' '), author = ta, key, slug = id } = {}) => add(id, ['NostrEvent', 'ListHeader', 'ConceptHeader'], {
    kind: 39998, uuid: `39998:${author}:${slug}`, pubkey: author, created_at: 1700000000,
    id: crypto.createHash('sha256').update(`the event of 39998:${author}:${slug}`).digest('hex'),
    ...(name === null ? {} : { name }),
  }, key);
  const superset = (id, author = ta, key) => add(`${id}-superset`, ['NostrEvent', 'ListItem', 'Superset'], { kind: 39999, uuid: `39999:${author}:${id}-superset`, name: `${id} superset`, pubkey: author }, key);
  /** A concept: its header and one superset. */
  function concept(id, opts = {}) {
    const h = header(id, opts);
    const sup = superset(id, opts.author || ta);
    link(h, 'IS_THE_CONCEPT_FOR', sup);
    made[id] = { h, sup, author: opts.author === undefined ? ta : opts.author };
    return made[id];
  }
  /** A header with no superset. */
  function lone(id, opts = {}) {
    const h = header(id, opts);
    made[id] = { h, sup: null, author: opts.author === undefined ? ta : opts.author };
    return made[id];
  }
  const under = (child, parent) => sub(made[parent].sup, made[child].sup);

  concept('language');
  concept('word');
  under('word', 'language');
  concept('graph');
  under('graph', 'word');
  concept('tapestry');
  under('tapestry', 'graph');
  concept('written-content');
  concept('custom-nip');
  under('custom-nip', 'written-content');
  concept('draft-nip');
  under('draft-nip', 'custom-nip');

  // verb < word through a set that is no concept's superset
  concept('verb');
  const kinds = add('kinds-of-word', ['Set'], { uuid: `39999:${ta}:kinds-of-word`, name: 'kinds of word', pubkey: ta });
  sub(made.word.sup, kinds);
  sub(kinds, made.verb.sup);

  // pronoun < graph through the superset of a header with no key; article < word through one keyed {}
  const hidden = header('hidden-kind', { key: null });
  const hiddenSup = superset('hidden-kind');
  link(hidden, 'IS_THE_CONCEPT_FOR', hiddenSup);
  sub(made.graph.sup, hiddenSup);
  concept('pronoun');
  sub(hiddenSup, made.pronoun.sup);
  const brace = header('brace-kind', { key: '{}' });
  const braceSup = superset('brace-kind');
  link(brace, 'IS_THE_CONCEPT_FOR', braceSup);
  sub(made.word.sup, braceSup);
  concept('article');
  sub(braceSup, made.article.sup);

  // lemma: one step to a top, three steps to the word
  concept('aardvark-top');
  concept('noun-phrase');
  under('noun-phrase', 'graph');
  concept('lemma');
  under('lemma', 'aardvark-top');
  under('lemma', 'noun-phrase');

  // y tie: two tops whose names compare one way without case and the other as written
  concept('beta-top', { name: 'Beta top' });
  concept('alpha-top');
  concept('y-tie');
  under('y-tie', 'beta-top');
  under('y-tie', 'alpha-top');

  // z tie: two chains of two steps to the word
  concept('noun');
  under('noun', 'word');
  concept('adjective');
  under('adjective', 'word');
  concept('z-tie');
  under('z-tie', 'noun');
  under('z-tie', 'adjective');

  // a loop of two concepts
  concept('loop-a');
  concept('loop-b');
  under('loop-a', 'loop-b');
  under('loop-b', 'loop-a');

  // two concepts with two supersets each, the word's chain on the second superset of one and the first of the other
  for (const [id, wordFirst, firstKey, secondKey] of [['twin-high', false, TWIN_KEYS.highFirst, TWIN_KEYS.highSecond], ['twin-low', true, TWIN_KEYS.lowFirst, TWIN_KEYS.lowSecond]]) {
    const h = header(id);
    const first = superset(`${id}-1`, ta, firstKey);
    const second = superset(`${id}-2`, ta, secondKey);
    link(h, 'IS_THE_CONCEPT_FOR', first);
    link(h, 'IS_THE_CONCEPT_FOR', second);
    made[id] = { h, sup: first, author: ta };
    sub(wordFirst ? made.graph.sup : made['beta-top'].sup, first);
    sub(wordFirst ? made['beta-top'].sup : made.graph.sup, second);
  }

  // another author's header named word
  concept('other-word', { name: 'word', author: PEERS.hi, slug: 'word' });
  concept('other-child');
  under('other-child', 'other-word');

  // a parent the owner's point of view leaves out
  concept('lo-parent', { author: PEERS.lo });
  under('lo-parent', 'word');
  concept('lo-child');
  under('lo-child', 'lo-parent');

  // no superset
  lone('lone-header');
  lone('lone-by-hi', { author: PEERS.hi });
  const notSup = lone('not-a-superset');
  link(notSup.h, 'IS_THE_CONCEPT_FOR', add('not-a-superset-target', ['Set'], { uuid: `39999:${ta}:not-a-superset-target`, name: 'not a superset target', pubkey: ta }));

  // a parent with no name
  concept('nameless-parent', { name: null });
  concept('orphan-child');
  under('orphan-child', 'nameless-parent');

  // the web of trust's scores, as conceptListGraph.js gives them
  const user = (pubkey, influence) => add(null, ['NostrUser'], influence === undefined ? { pubkey } : { pubkey, influence });
  user(PEERS.hi, 0.2);
  user(PEERS.lo, 0.01);
  user(owner, 1);

  const step = (id) => ({ tapestryKey: made[id].h.props.tapestryKey, name: made[id].h.props.name === undefined ? null : made[id].h.props.name });
  const P = (reading, ...chain) => ({ reading, chain: chain.map(step) });
  const PLACEMENT = {
    word: P('is-word'),
    language: P('under-none'),
    graph: P('reaches-word', 'word'),
    tapestry: P('reaches-word', 'graph', 'word'),
    'written-content': P('under-none'),
    'custom-nip': P('outside', 'written-content'),
    'draft-nip': P('outside', 'custom-nip', 'written-content'),
    verb: P('reaches-word', 'word'),
    pronoun: P('reaches-word', 'graph', 'word'),
    article: P('reaches-word', 'word'),
    'aardvark-top': P('under-none'),
    'noun-phrase': P('reaches-word', 'graph', 'word'),
    lemma: P('reaches-word', 'noun-phrase', 'graph', 'word'),
    'beta-top': P('under-none'),
    'alpha-top': P('under-none'),
    'y-tie': P('outside', 'alpha-top'),
    noun: P('reaches-word', 'word'),
    adjective: P('reaches-word', 'word'),
    'z-tie': P('reaches-word', 'adjective', 'word'),
    'loop-a': P('outside', 'loop-b'),
    'loop-b': P('outside', 'loop-a'),
    'twin-high': P('reaches-word', 'graph', 'word'),
    'twin-low': P('reaches-word', 'graph', 'word'),
    'other-word': P('under-none'),
    'other-child': P('outside', 'other-word'),
    'lo-parent': P('reaches-word', 'word'),
    'lo-child': P('reaches-word', 'lo-parent', 'word'),
    'lone-header': P('no-superset'),
    'lone-by-hi': P('no-superset'),
    'not-a-superset': P('no-superset'),
    'nameless-parent': P('under-none'),
    'orphan-child': P('outside', 'nameless-parent'),
  };
  const rows = Object.entries(PLACEMENT).map(([id, placement]) => ({
    id,
    tapestryKey: made[id].h.props.tapestryKey,
    name: made[id].h.props.name === undefined ? null : made[id].h.props.name,
    author: made[id].author,
    kept: kept(made[id].author),
    placement,
  }));
  return {
    state: s,
    keys,
    rows,
    notRows: { 'hidden-kind': hidden, 'brace-kind': brace },
    /** Write the state to <dir>/graph.json and return its path. */
    file(dir) { const f = path.join(dir, 'graph.json'); writeState(f, s); return f; },
  };
}

module.exports = { seedPlacement, TWIN_KEYS };
