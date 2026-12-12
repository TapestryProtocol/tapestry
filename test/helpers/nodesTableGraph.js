'use strict';
/**
 * The graph the graph list-nodes and graph list-labels suites seed (story tapestry-explorer-nodes #1, ADR
 * tapestry-explorer-nodes/0001 Decisions 1 to 6; its test plan, "The seed"), in test/helpers/graphFake.js's shape, which
 * test/helpers/cypherEngine.js runs. Built by hand, with ASCII names only.
 *
 * Every node carries TapestryNode. Every keyed node's tapestryKey is fixed, made from its id below by keyOf(id), so the
 * order by key is the same on every run and owes nothing to the order the nodes are made in or to their names. The
 * relationship types are firmware 1.0.0's: IS_THE_CONCEPT_FOR (INIT), IS_A_SUPERSET_OF (PROP), HAS_ELEMENT (TERM),
 * HAS_TAG and REFERENCES. Every node labelled NostrEvent carries created_at, except the two placeholders. TA, OWNER and
 * the peers are test/helpers/graphOpsSuite.js's and test/helpers/elementsGraph.js's.
 *
 * The concepts. word is the header at 39998:<TA>:word, the address firmwareUuid('word') gives with no installed list
 * (the suites run with firmwareList false, so the harness adds no list node to the rows). word's superset holds
 * animal's superset, and animal's superset holds dog's (IS_A_SUPERSET_OF), so dog sits under animal and animal under
 * word. No concept reaches a header or a superset through HAS_ELEMENT, so each of them reads outside (Decision 2).
 *
 * The rows, in the name order, A to Z (Decision 4): group 1 (a name of its own), then group 2 (a worked-out name
 * only), then group 3 (neither, by tapestryKey). A person node answers no name of its own, whatever it holds, and its
 * worked-out name from its pubkey (Amendment 1), so person-owner, which holds the name Ada, stands in group 2.
 * "Labels" is the stored labels other than TapestryNode, as the Labels cell reads them. Concepts are in B11's order (A11.4's conceptOrder rule, worked by hand: the most specific first,
 * then each concept above it, the one with the most concepts of the word above it first). Every other row's concepts
 * are []. A description of — is null.
 *
 *   #  id                   key       labels (without TapestryNode)        kind          name (own) or worked-out name                    concepts           description
 *   1  animal               d16f69cb  ConceptHeader ListHeader NostrEvent  outside       animal (own)                                     —                  Living things that move. (json tag, headersByKey)
 *   2  dog                  78b13325  ConceptHeader ListHeader NostrEvent  outside       dog (own)                                        —                  —
 *   3  lonely               258f4663  ListItem NostrEvent                  word          lonely word (own)                                word               —
 *   4  pinned-tag           371227f8  NostrEventTag                        tag-node      pinned tag (own; type name, rover's)             —                  —
 *   5  rover                4d889909  ListItem NostrEvent                  word          Rover (own)                                      dog, animal, word  A good dog. (description tag)
 *   6  stray                b13ca130  ListItem NostrEvent                  outside       stray item (own)                                 —                  —
 *   7  animal-superset      c5f635d3  ListItem NostrEvent Superset         outside       superset for the concept of animals (own)        —                  —
 *   8  dog-superset         74e728cd  ListItem NostrEvent Superset         outside       superset for the concept of dogs (own)           —                  —
 *   9  word-superset        cf31a512  ListItem NostrEvent Superset         outside       superset for the concept of words (own)          —                  —
 *  10  theirs               18368683  ListItem NostrEvent                  outside       their note (own; by PEERS.nouser)                —                  —
 *  11  word                 79797ec3  ConceptHeader ListHeader NostrEvent  outside       word (own)                                       —                  —
 *  12  zebra-header         9e430d67  ConceptHeader ListHeader NostrEvent  outside       Zebra (own; by PEERS.hi)                         —                  —
 *  13  loose-set            22c7a238  Set                                  outside       zebra (own)                                      —                  —
 *  14  rover-description    152ec932  NostrEventTag                        tag-node      description tag node of Rover                    —                  —
 *  15  change-other         0fff735d  GraphChange                          change-entry  graph add-relationship · 15 Jun 2026, 12:00 UTC  —                  —
 *  16  change-mar           9fc02bc1  GraphChange                          change-entry  graph update-node · 9 Mar 2026, 05:07 UTC        —                  —
 *  17  change-dec           b7966e8f  GraphChange                          change-entry  graph update-node · 8 Dec 2026, 20:14 UTC        —                  —
 *  18  animal-json          286f68b6  NostrEventTag                        tag-node      json tag node of animal                          —                  —
 *  19  rover-json           5ca5a8b9  NostrEventTag                        tag-node      json tag node of Rover                           —                  —
 *  20  rover-name           1d4f598d  NostrEventTag                        tag-node      name tag node of Rover                           —                  —
 *  21  person-hi            f1a85548  NostrUser                            person-node   person 11111111… (pubkey PEERS.hi, 0.2)          —                  —
 *  22  person-owner         d504a063  NostrUser                            person-node   person aaaaaaaa… (pubkey OWNER, 1; holds Ada)    —                  —
 *  23  placeholder-dog      962e08ef  NostrEvent                           placeholder   placeholder for dog                              —                  —
 *  24  placeholder-zebra    035a2824  NostrEvent                           placeholder   placeholder for Zebra                            —                  —
 *  25  change-short-at      0353102c  GraphChange                          change-entry  — (its at is '2026-12-08', 10 characters)        —                  —
 *  26  orphan-tag           120ebca1  NostrEventTag                        tag-node      — (no node points to it)                         —                  —
 *  27  unnamed-description  1a9cb489  NostrEventTag                        tag-node      — (the node it belongs to has no name)           —                  —
 *  28  person-no-pubkey     3fe1b7a0  NostrUser                            person-node   — (no pubkey)                                    —                  —
 *  29  rover-untyped        48ffb03c  NostrEventTag                        tag-node      — (its type is '')                               —                  —
 *  30  placeholder-alone    66b0d463  (none: TapestryNode and an address)  placeholder   — (no node points to it)                         —                  —
 *  31  unnamed-word         94614864  ListItem NostrEvent                  word          — (no name)                                      dog, animal, word  — (its description tag is '')
 *  32  stray-unnamed        b57854b8  ListItem NostrEvent                  outside       — (no name)                                      —                  —
 *  33  change-no-operation  f7017a67  GraphChange                          change-entry  — (its operation is 42, not text)                —                  —
 *      no-key-empty         ''        LegacyNode                           no row        legacy empty
 *      no-key-brace         '{}'      LegacyNode                           no row        legacy brace
 *      no-key-none          (none)    LegacyNode                           no row        legacy none
 *
 * Rows 1 to 13 are group 1, rows 14 to 24 group 2 and rows 25 to 33 group 3. In the name column "(own)" marks a name
 * of the node's own, not R.NODE's own fact: that is false for theirs, zebra-header and person-hi (authored by a peer;
 * a person node's pubkey reads as its author), and true for every other row. The key column holds
 * the first 8 characters of the key keyOf gives. NAME_ORDER below holds rows 1 to 24 written out; seedNodes() puts group 3 after
 * them by key and checks that its comparator gives the same order, so a change to a name or to keyOf that moves a row
 * fails there, naming both orders.
 *
 * What each row is there for:
 *   - rover: reached by dog, animal and word, so its concepts have a B11 order (dog, animal, word) that is neither the
 *     name order (animal, dog, word) nor conceptsOf's. Its tags: json, name and description (each worked out from
 *     Rover's name), one whose type is '', and pinned-tag. Its description tag gives its description.
 *   - pinned-tag: a name tag node of Rover's with a name of its own, "pinned tag": it shows that name in group 1 and
 *     has no worked-out name (Decision 3: a node with a name of its own gets none), though Rover would give it one.
 *   - lonely: only word reaches it, so it is a word whose one concept is word.
 *   - unnamed-word: a word with no name; its one tag, a description tag whose value is '', belongs to a node with no
 *     name, and gives no description.
 *   - person-hi: a NostrUser that animal's superset reaches through HAS_ELEMENT; it stays a person node, concepts [].
 *     Its pubkey is PEERS.hi's, whose influence (0.2) the owner's point of view keeps.
 *   - person-owner: a NostrUser that holds the name Ada. A person node's row shows no stored name (ADR
 *     tapestry-explorer-nodes/0001 Amendment 1), so it answers name null and the worked-out name from its pubkey, the
 *     owner's ("person aaaaaaaa…"), and stands in group 2 by it, after person 11111111…; the filter Ada matches no row.
 *   - change-mar and change-dec: one operation, two months. By time Mar comes first; by the text of their worked-out
 *     names ("8 Dec" < "9 Mar") Dec would, so the order by time is told from an order by text.
 *   - placeholder-dog: the NostrEvent label and no created_at (R1's first form), named by dog through REFERENCES.
 *   - placeholder-zebra: named by animal and by Zebra through REFERENCES; by code point "Zebra" sorts before "animal",
 *     though not without case, so the first name by code point (Decision 3) is told from the first by A to Z.
 *   - placeholder-alone: TapestryNode alone, with an address and no created_at (R1's second form, which _nodes.js's
 *     whoseNode does not tell), and no node points to it.
 *   - zebra-header (Zebra) and loose-set (zebra): two own names equal without case, so "lowercased, then as written"
 *     puts Zebra first.
 *   - animal: a ConceptHeader whose description stands in its json tag's conceptHeader.description alone, which
 *     _concepts.js's headersByKey reads.
 *   - theirs: by PEERS.nouser, an author with no NostrUser node, so the owner's point of view leaves it out (C2:
 *     no influence is not above the cutoff). Every other author's node is kept from the owner's point of view.
 *   - no-key-empty, no-key-brace and no-key-none: keyed '', keyed '{}' and with no key, each labelled LegacyNode and
 *     TapestryNode: no row. LegacyNode is a label only they carry.
 *
 * The labels the rows carry, A to Z without case: ConceptHeader 4, GraphChange 5, ListHeader 4, ListItem 9 (8 from the
 * owner), NostrEvent 15 (14), NostrEventTag 8, NostrUser 3, Set 1, Superset 3, TapestryNode 33 (32). NostrEventTag and
 * GraphChange share no node, so their two-label total is 13. LegacyNode is carried by no row.
 *
 * seedNodes(opts) → { state, keys, ids, expected, file(dir) }:
 *   keys       { <id>: tapestryKey } for every keyed node
 *   expected   the hand answer:
 *     rows       { <id>: { tapestryKey, name, address, author, own, labels, kind, workedOutName, worked, concepts,
 *                description, keptByOwner } }, labels as the read answers them (A to Z without case, then as written,
 *                TapestryNode included), concepts as [{ tapestryKey, name }] in B11's order, worked the form of W7 and its
 *                values ({ form: 0..4, values }) or null
 *     wordKey    the tapestryKey of the header at 39998:<TA>:word, or null with opts.word false
 *     counts     { everyone: [{ label, count }], owner: [...] }, A to Z without case, then as written
 *     query(q)   q { labels = [], filter = '', sort = 'name', dir = 'asc', pov = 'everyone' } → { total, matched, ids }:
 *                the ids of every matched row in the order Decision 4 gives
 *     shown(id)  the shown name: the name, else the worked-out name, else null
 *   opts.word  false leaves out word's header (and its IS_THE_CONCEPT_FOR): a graph with no concept word. lonely is then
 *              reached by no concept (outside), and rover's concepts are dog and animal.
 *   opts.tapestryNodes  a whole number: plain person nodes are added until that many nodes carry TapestryNode (ADR
 *              tapestry-explorer-nodes/0001 Amendment 3, a large graph). Each is labelled NostrUser and TapestryNode
 *              and holds a pubkey and a tapestryKey (bulk-<n>) and nothing else, and nothing points to it. The hand
 *              answer leaves them out, so a test reads them only through the labels they carry.
 * stored(state, label) → how many nodes of the state carry the label, keyed or not: Neo4j's own count of it.
 * NAME_ORDER is the order by name, A to Z, from everyone's point of view, of groups 1 and 2, written out; GROUP_3 is the
 * rows of group 3, which go after them by tapestryKey.
 */

const path = require('path');
const crypto = require('crypto');
const { emptyState, writeState } = require('./graphFake');
const S = require('./graphOpsSuite');
const { PEERS } = require('./elementsGraph');

const { TA, OWNER } = S;
const CREATED = 1765000000;

/** A fixed tapestryKey for the node `id`, in a UUID's shape. */
function keyOf(id) {
  const h = crypto.createHash('sha256').update(`tapestry-explorer-nodes #1: ${id}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** Labels A to Z without case, then as written. */
const labelOrder = (a, b) => byCode(a.toLowerCase(), b.toLowerCase()) || byCode(a, b);

/** The order by name, A to Z, from everyone's point of view, written out by hand (group 3 by tapestryKey). */
const NAME_ORDER = Object.freeze([
  // group 1: a name of its own
  'animal', 'dog', 'lonely', 'pinned-tag', 'rover', 'stray', 'animal-superset', 'dog-superset', 'word-superset',
  'theirs', 'word', 'zebra-header', 'loose-set',
  // group 2: a worked-out name only (a person node always, Amendment 1)
  'rover-description', 'change-other', 'change-mar', 'change-dec', 'animal-json', 'rover-json', 'rover-name',
  'person-hi', 'person-owner', 'placeholder-dog', 'placeholder-zebra',
  // group 3: neither, by tapestryKey (filled in below from keyOf, and checked)
]);
const GROUP_3 = Object.freeze(['rover-untyped', 'unnamed-description', 'orphan-tag', 'change-no-operation', 'change-short-at',
  'person-no-pubkey', 'placeholder-alone', 'stray-unnamed', 'unnamed-word']);

function seedNodes({ word: withWord = true, tapestryNodes = null } = {}) {
  const s = emptyState();
  const keys = {};
  const nodes = {};
  const add = (id, labels, props, key = keyOf(id)) => {
    const p = { ...props };
    if (key !== null) p.tapestryKey = key;
    const n = { eid: s.nextEid++, labels: [...labels, 'TapestryNode'], props: p };
    s.nodes.push(n);
    nodes[id] = n;
    if (key !== null && key !== '' && key !== '{}') keys[id] = key;
    return n;
  };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: nodes[from].eid, to: nodes[to].eid, props: {} }); };
  const header = (id, name, author = TA) => add(id, ['NostrEvent', 'ListHeader', 'ConceptHeader'], { kind: 39998, uuid: `39998:${author}:${id}`, name, pubkey: author, created_at: CREATED });
  const superset = (id, name) => add(id, ['NostrEvent', 'ListItem', 'Superset'], { kind: 39999, uuid: `39999:${TA}:${id}`, name, pubkey: TA, created_at: CREATED });
  const item = (id, props, author = TA) => add(id, ['NostrEvent', 'ListItem'], { kind: 39999, uuid: `39999:${author}:${id}`, pubkey: author, created_at: CREATED, ...props });
  const tag = (id, owner, type, value) => { add(id, ['NostrEventTag'], { type, value }); if (owner) link(owner, 'HAS_TAG', id); };
  const change = (id, props) => add(id, ['GraphChange'], { byRole: 'owner', byPubkey: OWNER, keys: [], changes: '[]', ...props });

  // ── the concepts: word > animal > dog ──
  if (withWord) header('word', 'word');
  superset('word-superset', 'superset for the concept of words');
  header('animal', 'animal');
  superset('animal-superset', 'superset for the concept of animals');
  header('dog', 'dog');
  superset('dog-superset', 'superset for the concept of dogs');
  if (withWord) link('word', 'IS_THE_CONCEPT_FOR', 'word-superset');
  link('animal', 'IS_THE_CONCEPT_FOR', 'animal-superset');
  link('dog', 'IS_THE_CONCEPT_FOR', 'dog-superset');
  link('word-superset', 'IS_A_SUPERSET_OF', 'animal-superset');
  link('animal-superset', 'IS_A_SUPERSET_OF', 'dog-superset');
  tag('animal-json', 'animal', 'json', JSON.stringify({
    word: { slug: 'animal', name: 'animal', wordTypes: ['word', 'conceptHeader'] },
    conceptHeader: { description: 'Living things that move.', oNames: { singular: 'animal', plural: 'animals' } },
  }));
  header('zebra-header', 'Zebra', PEERS.hi);

  // ── the words ──
  item('rover', { name: 'Rover' });
  link('dog-superset', 'HAS_ELEMENT', 'rover');
  tag('rover-json', 'rover', 'json', JSON.stringify({ word: { slug: 'rover', name: 'Rover', wordTypes: ['word', 'dog'] }, dog: { name: 'Rover' } }));
  tag('rover-name', 'rover', 'name', 'Rover');
  tag('rover-description', 'rover', 'description', 'A good dog.');
  tag('rover-untyped', 'rover', '', 'loose');
  // A tag node with a name of its own: it shows that name, and no worked-out name (Decision 3).
  add('pinned-tag', ['NostrEventTag'], { type: 'name', value: 'Rover', name: 'pinned tag' });
  link('rover', 'HAS_TAG', 'pinned-tag');
  item('lonely', { name: 'lonely word' });
  link('word-superset', 'HAS_ELEMENT', 'lonely');
  item('unnamed-word', {});
  link('dog-superset', 'HAS_ELEMENT', 'unnamed-word');
  tag('unnamed-description', 'unnamed-word', 'description', '');
  tag('orphan-tag', null, 'z', `39998:${TA}:dog`);

  // ── person nodes ──
  add('person-hi', ['NostrUser'], { pubkey: PEERS.hi, influence: 0.2 });
  link('animal-superset', 'HAS_ELEMENT', 'person-hi');
  add('person-owner', ['NostrUser'], { pubkey: OWNER, influence: 1, name: 'Ada' });
  add('person-no-pubkey', ['NostrUser'], {});

  // ── change entries ──
  change('change-dec', { operation: 'graph update-node', at: '2026-12-08T20:14:33.512Z' });
  change('change-mar', { operation: 'graph update-node', at: '2026-03-09T05:07:41.000Z' });
  change('change-other', { operation: 'graph add-relationship', at: '2026-06-15T12:00:00.000Z' });
  change('change-no-operation', { operation: 42, at: '2026-07-01T10:00:00.000Z' });
  change('change-short-at', { operation: 'graph create-set', at: '2026-12-08' });

  // ── placeholders ──
  add('placeholder-dog', ['NostrEvent'], { uuid: `39998:${PEERS.hi}:cat` });
  link('dog', 'REFERENCES', 'placeholder-dog');
  add('placeholder-zebra', ['NostrEvent'], { uuid: `39998:${PEERS.hi}:bird` });
  link('animal', 'REFERENCES', 'placeholder-zebra');
  link('zebra-header', 'REFERENCES', 'placeholder-zebra');
  add('placeholder-alone', [], { uuid: `39998:${PEERS.hi}:fish` });

  // ── outside every concept ──
  item('stray', { name: 'stray item' });
  item('stray-unnamed', {});
  add('loose-set', ['Set'], { uuid: `39999:${TA}:loose-set`, name: 'zebra', pubkey: TA });
  item('theirs', { name: 'their note' }, PEERS.nouser);

  // ── no key: no row ──
  add('no-key-empty', ['LegacyNode'], { name: 'legacy empty' }, '');
  add('no-key-brace', ['LegacyNode'], { name: 'legacy brace' }, '{}');
  add('no-key-none', ['LegacyNode'], { name: 'legacy none' }, null);

  // ── the hand answer ──
  const own = [TA, OWNER];
  const influence = { [PEERS.hi]: 0.2, [OWNER]: 1 };
  const kept = (author) => author === null || own.includes(author) || (influence[author] || 0) > 0.05;
  const B11 = withWord ? ['dog', 'animal', 'word'] : ['dog', 'animal'];
  const concept = (id) => ({ tapestryKey: keys[id], name: nodes[id].props.name });
  const KINDS = {
    'tag-node': ['animal-json', 'rover-json', 'rover-name', 'rover-description', 'rover-untyped', 'unnamed-description', 'orphan-tag', 'pinned-tag'],
    'change-entry': ['change-dec', 'change-mar', 'change-other', 'change-no-operation', 'change-short-at'],
    'person-node': ['person-hi', 'person-owner', 'person-no-pubkey'],
    placeholder: ['placeholder-dog', 'placeholder-zebra', 'placeholder-alone'],
    word: withWord ? ['rover', 'lonely', 'unnamed-word'] : ['rover', 'unnamed-word'],
  };
  const kindOf = (id) => Object.keys(KINDS).find((k) => KINDS[k].includes(id)) || 'outside';
  const CONCEPTS = { rover: B11, 'unnamed-word': B11, ...(withWord ? { lonely: ['word'] } : {}) };
  // W7's forms by index: 0 json tag, 1 other tag, 2 change entry, 3 person node, 4 placeholder.
  const WORKED = {
    'rover-json': [0, { name: 'Rover' }, 'json tag node of Rover'],
    'animal-json': [0, { name: 'animal' }, 'json tag node of animal'],
    'rover-name': [1, { type: 'name', name: 'Rover' }, 'name tag node of Rover'],
    'rover-description': [1, { type: 'description', name: 'Rover' }, 'description tag node of Rover'],
    'change-dec': [2, { operation: 'graph update-node', at: '2026-12-08T20:14:33.512Z' }, 'graph update-node · 8 Dec 2026, 20:14 UTC'],
    'change-mar': [2, { operation: 'graph update-node', at: '2026-03-09T05:07:41.000Z' }, 'graph update-node · 9 Mar 2026, 05:07 UTC'],
    'change-other': [2, { operation: 'graph add-relationship', at: '2026-06-15T12:00:00.000Z' }, 'graph add-relationship · 15 Jun 2026, 12:00 UTC'],
    'person-hi': [3, { '8 characters': PEERS.hi.slice(0, 8) }, `person ${PEERS.hi.slice(0, 8)}…`],
    // Amendment 1: a person node's worked-out name stands though it holds a name (Ada).
    'person-owner': [3, { '8 characters': OWNER.slice(0, 8) }, `person ${OWNER.slice(0, 8)}…`],
    'placeholder-dog': [4, { name: 'dog' }, 'placeholder for dog'],
    'placeholder-zebra': [4, { name: 'Zebra' }, 'placeholder for Zebra'],
  };
  const DESCRIPTIONS = { rover: 'A good dog.', animal: 'Living things that move.' };
  const text = (x) => (typeof x === 'string' && x.length > 0 ? x : null);

  const rows = {};
  for (const id of Object.keys(keys)) {
    const n = nodes[id];
    const author = text(n.props.pubkey);
    const w = WORKED[id] || null;
    rows[id] = {
      id,
      tapestryKey: keys[id],
      // Amendment 1: a person node answers no name, whatever it holds.
      name: kindOf(id) === 'person-node' ? null : text(n.props.tapestryValue) || text(n.props.name),
      address: text(n.props.uuid),
      author,
      own: author === null || own.includes(author),
      labels: [...n.labels].sort(labelOrder),
      kind: kindOf(id),
      workedOutName: w ? w[2] : null,
      worked: w ? { form: w[0], values: w[1] } : null,
      operation: kindOf(id) === 'change-entry' ? n.props.operation : null,
      at: kindOf(id) === 'change-entry' ? n.props.at : null,
      concepts: (CONCEPTS[id] || []).map(concept),
      description: DESCRIPTIONS[id] || null,
      keptByOwner: kept(author),
    };
  }

  const shown = (id) => rows[id].name || rows[id].workedOutName || null;
  /** Decision 4's keys by name: the group, then the shown name lowercased and as written (a change entry's operation), then its at. */
  const nameKeys = (r) => {
    if (r.name !== null) return [0, r.name.toLowerCase(), r.name, ''];
    if (r.workedOutName !== null) {
      if (r.kind === 'change-entry') return [1, r.operation.toLowerCase(), r.operation, r.at];
      return [1, r.workedOutName.toLowerCase(), r.workedOutName, ''];
    }
    return [2, '', '', ''];
  };
  const byName = (dir) => (a, b) => {
    const x = nameKeys(a);
    const y = nameKeys(b);
    const d = dir === 'desc' ? -1 : 1;
    return (x[0] - y[0]) || d * (byCode(x[1], y[1]) || byCode(x[2], y[2]) || byCode(x[3], y[3]) || byCode(a.tapestryKey, b.tapestryKey));
  };
  const cell = (r) => r.labels.filter((l) => l !== 'TapestryNode').join(' ');
  const byLabels = (dir) => (a, b) => {
    const d = dir === 'desc' ? -1 : 1;
    return d * (byCode(cell(a).toLowerCase(), cell(b).toLowerCase()) || byCode(cell(a), cell(b))) || byName('asc')(a, b);
  };
  function query({ labels = [], filter = '', sort = 'name', dir = 'asc', pov = 'everyone' } = {}) {
    const seen = Object.values(rows).filter((r) => pov === 'everyone' || r.keptByOwner);
    const carried = seen.filter((r) => labels.length === 0 || r.labels.some((l) => labels.includes(l)));
    const f = String(filter).toLowerCase();
    const matched = carried.filter((r) => f === '' || (shown(r.id) !== null && shown(r.id).toLowerCase().includes(f)));
    const ids = [...matched].sort(sort === 'labels' ? byLabels(dir) : byName(dir)).map((r) => r.id);
    return { total: carried.length, matched: matched.length, ids };
  }
  const countsFrom = (pov) => {
    const m = new Map();
    for (const r of Object.values(rows)) {
      if (pov === 'owner' && !r.keptByOwner) continue;
      for (const l of r.labels) m.set(l, (m.get(l) || 0) + 1);
    }
    return [...m.entries()].sort(([a], [b]) => labelOrder(a, b)).map(([label, count]) => ({ label, count }));
  };

  if (withWord) {
    const group3 = [...GROUP_3].sort((a, b) => byCode(keys[a], keys[b]));
    const want = [...NAME_ORDER, ...group3];
    const got = query().ids;
    if (JSON.stringify(got) !== JSON.stringify(want)) {
      throw new Error(`nodesTableGraph.js: the comparator's name order is not NAME_ORDER, the hand answer; got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }

  if (tapestryNodes !== null) {
    const have = stored(s, 'TapestryNode');
    for (let i = 0; i < tapestryNodes - have; i++) {
      s.nodes.push({ eid: s.nextEid++, labels: ['NostrUser', 'TapestryNode'], props: { pubkey: `bulk-person-${i}`, tapestryKey: `bulk-${String(i).padStart(6, '0')}` } });
    }
  }

  return {
    state: s,
    keys,
    ids: Object.keys(keys),
    expected: {
      rows,
      wordKey: withWord ? keys.word : null,
      counts: { everyone: countsFrom('everyone'), owner: countsFrom('owner') },
      query,
      shown,
    },
    /** Write the state to <dir>/graph.json and return its path. */
    file(dir) { const f = path.join(dir, 'graph.json'); writeState(f, s); return f; },
  };
}

/** How many nodes of the state carry `label`, keyed or not: what Neo4j's count store answers for it. */
function stored(state, label) {
  return state.nodes.filter((n) => n.labels.includes(label)).length;
}

module.exports = { seedNodes, stored, keyOf, NAME_ORDER, GROUP_3 };
