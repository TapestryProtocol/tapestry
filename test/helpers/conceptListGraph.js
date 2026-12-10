'use strict';
/**
 * The graph the graph list-concepts suites seed for test/helpers/graphFake.js (story tapestry-explorer-read #1, ADR
 * tapestry-explorer-read/0001 Decision 1; the test plan's seed table), built by hand as elementsGraph.js is, with
 * ASCII names only. Story tapestry-explorer-read #2 (ADR tapestry-explorer-read/0002 Decision 1; its test plan, "The
 * seeds") makes every keyed concept header a row, those with no superset included (NO_SUPERSET), and gives some rows a
 * description (DESCRIPTIONS). It is shaped as the class thread is (BIBLE §6): a header points to its superset
 * (IS_THE_CONCEPT_FOR), a superset or a set to the sets below it (IS_A_SUPERSET_OF), a superset or a set to its
 * elements (HAS_ELEMENT); a primary property points to its header (IS_THE_PRIMARY_PROPERTY_FOR), and a property to
 * the property above it (IS_A_PROPERTY_OF). Every node carries TapestryNode and a tapestryKey unless it says otherwise.
 * Every concept is the assistant's (TA, test/helpers/graphOpsSuite.js's) unless it says otherwise.
 *
 * Signed records (ADR Decision 1, Rows: "A header with no signed record is a row like any other"). A header with an
 * author carries what marks a signed record in src/operations: the NostrEvent label, the event's id and its created_at
 * (_nodes.js's hasLetter, the import's FIELDS in import/_letters.js), unless it says otherwise. Three headers carry none.
 * Two have no NostrEvent label and no id, as _eventless.js says of a node with no event: dog, made here by the
 * assistant as graph create-concept makes a concept (its address, kind, author and created_at, its tapestryValue its
 * name), and the header with no author, which records no event. The third, ladder, is a placeholder (PLACEHOLDERS): the
 * NostrEvent label with its address, kind and author, and no id and no created_at, which _nodes.js and the import read
 * as a placeholder, holding no letter; it keeps its name and its header labels. Rows, names, trust and counts never
 * read any of these marks, so all three stand as they would with a signed record (UNSIGNED; rows[].signed).
 *
 * The rows, with the counts Decision 1 gives them, by hand (COUNTS; any row not there is a superset alone: 1 set,
 * 0 properties, 0 elements, 0 left out, from either point of view):
 *   dog      sets: its superset, walkers, puppies (under walkers), lo-set (by the low peer); not nokey-set (no key)
 *            or brace-set (keyed '{}') → 4. Elements: rover, bella (under the superset and walkers, counted once),
 *            pip (under puppies), lo-dog (by the low peer, under walkers), lo-set-dog (the assistant's, under lo-set);
 *            not nokey-dog or brace-dog → 5 from everyone; the owner leaves lo-dog out → 4 kept, 1 left out.
 *            Properties: a JSON schema (IS_THE_JSON_SCHEMA_FOR dog) with the primary property under it
 *            (IS_A_PROPERTY_OF), color and size under the primary property, unit under size, shared under color and
 *            size, lo-prop (by the low peer) under the primary property → 6 with the primary property; not brace-prop
 *            ('{}'), nokey-prop (no key), schema-only (hung on the JSON schema alone) or not-a-property (a ListItem
 *            under the primary property that is no Property).
 *   mammal   its superset holds dog's superset (a class link) and its own element whale; no primary property:
 *            sets 5 (its superset, and dog's 4), properties 0, elements 6 (whale and dog's 5); the owner 5 and 1.
 *   ladder   seven sets in a chain below its superset (sets 8), one element at the foot (1), and a primary property
 *            with a chain of 35 properties below it (36): past the 32 levels describe-concept keeps. Its header is a
 *            placeholder (above), so all three walks start from a header with no signed record.
 *   cabin    two primary properties; door under the first, window under the second, frame under both: properties 5.
 *   twin     two supersets; twin-a in the first, twin-b in the second, twin-c in both: sets 2, elements 3, one row.
 *   cat      a header labelled ListHeader only (one the nostr import brought in), with the element tom.
 *   loop     sets loop-1, loop-2, loop-3 in a loop under its superset (sets 4), one element under loop-2.
 *   empty    a superset alone.
 *   json twice  a superset alone, and two json tag nodes on its header: one row.
 *   one concept by each author: the owner, hi (a peer GrapeRank scores 0.2), lo (0.01), noscore (a NostrUser with no
 *            influence), the admin (0.01: an admin counts by score) and nobody (no pubkey and no uuid). The owner's
 *            point of view keeps the owner's, hi's and nobody's, and leaves out lo's, noscore's and the admin's. Each
 *            one's superset is by an author that point of view judges the other way (the owner's by lo, hi's by
 *            noscore, lo's by the assistant, noscore's by the owner, the admin's by hi, nobody's by the admin), so a
 *            read that judged the superset rather than the header would keep and leave out the wrong rows.
 *   the order: APPLE, Apple and apple (fixed keys in the opposite order, made in the opposite order, so only the name
 *            as written ranks them); two named zebra (fixed keys, the higher made first); one named zzz whose
 *            tapestryValue is Banana; three with no name (fixed keys, the higher made first), which come last: two with no name
 *            property, and one whose name is the empty string, which the read answers as no name.
 * Rows with no superset (NO_SUPERSET; story #2): bare (the assistant's, signed), bare by lo (the low peer's, so the
 *            owner's point of view leaves it out), bare made here (no signed record), bare with property (a primary
 *            property with one property under it, so its properties count is 2: ADR 0002 Decision 1 counts every row
 *            by the same walks), not-a-superset (its class thread starts at a node labelled Set alone, which is no
 *            superset), and dog by lo (the low peer's, named dog, so two rows share the name dog). Each counts 0 sets
 *            and 0 elements.
 * Descriptions (DESCRIPTIONS; story #2, ADR 0002 Decision 1: the description tag, else the json tag's
 *            conceptHeader.description, else null, an empty string as null): dog has a description tag; mammal a json
 *            tag alone; cabin both, and the tag wins; twin an empty description tag and a json description, which
 *            wins; cat an empty description tag alone (null); loop a json description that is empty (null); bare a
 *            description tag. Every other row's description is null; json twice's json tags hold no conceptHeader.
 * Not rows (NOT_ROWS): no-key (a header with no tapestryKey), brace-key (a header keyed '{}') and lone-superset (a
 * superset no header points to). `bulk` adds that many rows named "item 001" and on, each a superset alone, for paging.
 *
 * The NostrUser nodes: hi 0.2, lo 0.01, noscore (no influence), the admin 0.01 and the owner 1.
 *
 * seedConcepts(opts) → { state, keys, addresses, rows, expected(pov), file(dir) }. keys maps each named node to its
 * tapestryKey, addresses each named node to its uuid; rows holds, for each header that must be a row, { id,
 * tapestryKey, name (as the read answers it), address, author, own, kept (from the owner's point of view), signed
 * (whether its header carries a signed record), superset (whether it has one), description (as the read answers it) };
 * expected(pov) is the rows the point of view keeps, in Decision 1's order.
 */

const path = require('path');
const crypto = require('crypto');
const { emptyState, writeState } = require('./graphFake');
const S = require('./graphOpsSuite');
const { PEERS } = require('./elementsGraph');

/** Fixed keys, so the order's last tie-break, tapestryKey, is known. */
const KEYS = Object.freeze({
  appleLower: '30000000-0000-4000-8000-000000000001',
  appleTitle: '40000000-0000-4000-8000-000000000001',
  appleUpper: '50000000-0000-4000-8000-000000000001',
  zebraLow: '10000000-0000-4000-8000-000000000001',
  zebraHigh: 'f0000000-0000-4000-8000-000000000001',
  unnamedLow: '20000000-0000-4000-8000-000000000001',
  unnamedHigh: 'e0000000-0000-4000-8000-000000000001',
  unnamedEmpty: '80000000-0000-4000-8000-000000000001',
});

/** By hand, from ADR tapestry-explorer-read/0001 Decision 1: { sets, properties, everyone: [elements, leftOut], owner: [...] }. */
const COUNTS = Object.freeze({
  dog: { sets: 4, properties: 6, everyone: [5, 0], owner: [4, 1] },
  mammal: { sets: 5, properties: 0, everyone: [6, 0], owner: [5, 1] },
  ladder: { sets: 8, properties: 36, everyone: [1, 0], owner: [1, 0] },
  cabin: { sets: 1, properties: 5, everyone: [0, 0], owner: [0, 0] },
  twin: { sets: 2, properties: 0, everyone: [3, 0], owner: [3, 0] },
  cat: { sets: 1, properties: 0, everyone: [1, 0], owner: [1, 0] },
  loop: { sets: 4, properties: 0, everyone: [1, 0], owner: [1, 0] },
  // Story #2: the rows with no superset. Each walk starts at a superset, so none counts a set or an element.
  bare: { sets: 0, properties: 0, everyone: [0, 0], owner: [0, 0] },
  'bare-by-lo': { sets: 0, properties: 0, everyone: [0, 0], owner: [0, 0] },
  'bare-made-here': { sets: 0, properties: 0, everyone: [0, 0], owner: [0, 0] },
  'bare-with-property': { sets: 0, properties: 2, everyone: [0, 0], owner: [0, 0] },
  'not-a-superset': { sets: 0, properties: 0, everyone: [0, 0], owner: [0, 0] },
  'dog-by-lo': { sets: 0, properties: 0, everyone: [0, 0], owner: [0, 0] },
});
const PLAIN = Object.freeze({ sets: 1, properties: 0, elements: 0, leftOut: 0 });

const NOT_ROWS = Object.freeze(['no-key', 'brace-key', 'lone-superset']);
/** Story #2: the rows whose header has no superset. */
const NO_SUPERSET = Object.freeze(['bare', 'bare-by-lo', 'bare-made-here', 'bare-with-property', 'not-a-superset', 'dog-by-lo']);
/** Story #2: the description each row answers, by the rule above; every row not here answers null. */
const DESCRIPTIONS = Object.freeze({
  dog: 'A domesticated canine.',
  mammal: 'An animal that nurses its young.',
  cabin: 'From the description tag.',
  twin: 'From the json, after an empty description tag.',
  bare: 'A header with no superset in this graph.',
});
/** The rows whose header carries no signed record: dog, made here with no event; the header with no author; ladder; bare made here (story #2). */
const UNSIGNED = Object.freeze(['dog', 'by-nobody', 'ladder', 'bare-made-here']);
/** The rows of UNSIGNED whose header is a placeholder: the NostrEvent label, no id and no created_at. */
const PLACEHOLDERS = Object.freeze(['ladder']);
/** The created_at every header with an author carries, signed or not, but a placeholder (a fixed time: no reader orders or filters by it). */
const SIGNED_AT = 1700000000;

/** A row's counts, from 'everyone' or the owner's point of view, as the hand count above gives them. */
function countsOf(id, pov) {
  const c = COUNTS[id];
  if (!c) return { ...PLAIN };
  const [elements, leftOut] = c[pov === 'everyone' ? 'everyone' : 'owner'];
  return { sets: c.sets, properties: c.properties, elements, leftOut };
}

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** Decision 1's order: the name compared without case, then as written, then the tapestryKey; a row with no name last. */
function byOrder(a, b) {
  if (a.name === null || b.name === null) {
    if (a.name === null && b.name === null) return cmp(a.tapestryKey, b.tapestryKey);
    return a.name === null ? 1 : -1;
  }
  return cmp(a.name.toLowerCase(), b.name.toLowerCase()) || cmp(a.name, b.name) || cmp(a.tapestryKey, b.tapestryKey);
}

function seedConcepts({ bulk = 0, owner = S.OWNER, admin = S.ADMIN, ta = S.TA } = {}) {
  const s = emptyState();
  const keys = {};
  const addresses = {};
  const rows = [];
  const own = [ta, owner];

  /** A node; key undefined gives a fresh key, null none, and any other value that key. */
  const add = (id, labels, props, key) => {
    const p = { ...props };
    const k = key === undefined ? crypto.randomUUID() : key;
    if (k !== null) p.tapestryKey = k;
    const n = { eid: s.nextEid++, labels: [...labels, 'TapestryNode'], props: p };
    s.nodes.push(n);
    if (id) {
      if (k !== null) keys[id] = k;
      if (p.uuid) addresses[id] = p.uuid;
    }
    return n;
  };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  /**
   * A header. With an author it carries a signed record, the NostrEvent label, the event's id and its created_at, unless
   * `signed` is false or it is a `placeholder`; with none it records no event. An unsigned header is made as
   * _eventless.js's makeNode makes a node: no NostrEvent label and no id, its created_at the time it was made, its
   * tapestryValue its name. A placeholder has the NostrEvent label, its address, kind and author, no id and no created_at.
   */
  const header = (id, { name = id, value, author = ta, signed = author !== null, placeholder = false, labels, key } = {}) => {
    const uuid = author ? `39998:${author}:${id}` : undefined;
    const held = Boolean(author) && placeholder;
    const signs = Boolean(author) && signed && !held;
    const tapestryValue = value !== undefined ? value : author && !signs && !held && name !== null ? name : undefined;
    return add(id, labels || (signs || held ? ['NostrEvent', 'ListHeader', 'ConceptHeader'] : ['ListHeader', 'ConceptHeader']), {
      ...(author ? { kind: 39998, uuid, pubkey: author } : {}),
      ...(author && !held ? { created_at: SIGNED_AT } : {}),
      // The event's id: 64 hex characters, made here, never written as a literal.
      ...(signs ? { id: crypto.createHash('sha256').update(`the event of ${uuid}`).digest('hex') } : {}),
      ...(name === null ? {} : { name }),
      ...(tapestryValue === undefined ? {} : { tapestryValue }),
    }, key);
  };
  const superset = (id, author = ta) => add(id, ['NostrEvent', 'ListItem', 'Superset'], { kind: 39999, uuid: `39999:${author}:${id}`, name: id, pubkey: author });
  const set = (id, author = ta, key) => add(id, ['Set'], { uuid: `39999:${author}:${id}`, name: id, pubkey: author }, key);
  const item = (id, author = ta, key) => add(id, ['NostrEvent', 'ListItem'], { kind: 39999, uuid: `39999:${author}:${id}`, name: id, pubkey: author }, key);
  const prop = (id, author = ta, key) => add(id, ['ListItem', 'Property'], { uuid: `39999:${author}:${id}`, name: id, pubkey: author }, key);
  const sub = (parent, child) => link(parent, 'IS_A_SUPERSET_OF', child);
  const under = (holder, node) => link(holder, 'HAS_ELEMENT', node);
  const member = (child, parent) => link(child, 'IS_A_PROPERTY_OF', parent);
  const primary = (p, h) => link(p, 'IS_THE_PRIMARY_PROPERTY_FOR', h);
  const kept = (a) => a === null || own.includes(a) || a === PEERS.hi;

  /** A concept that must be a row: its header and one superset, by the header's author unless `supersetBy` names another. */
  /** A row: the header made, pushed with what the read answers for it. */
  function pushRow(id, h, author, superset) {
    const raw = h.props.tapestryValue !== undefined ? h.props.tapestryValue : h.props.name;
    rows.push({
      id,
      tapestryKey: h.props.tapestryKey,
      name: typeof raw === 'string' && raw.length > 0 ? raw : null,
      address: h.props.uuid || null,
      author,
      own: author === null || own.includes(author),
      kept: kept(author),
      signed: h.labels.includes('NostrEvent') && typeof h.props.id === 'string' && h.props.created_at !== undefined,
      superset,
      description: Object.prototype.hasOwnProperty.call(DESCRIPTIONS, id) ? DESCRIPTIONS[id] : null,
    });
  }
  function concept(id, opts = {}) {
    const author = opts.author === undefined ? ta : opts.author;
    const h = header(id, { ...opts, author });
    const sup = superset(`${id}-superset`, opts.supersetBy || author || ta);
    link(h, 'IS_THE_CONCEPT_FOR', sup);
    pushRow(id, h, author, true);
    return { h, sup };
  }
  /** Story #2: a header with no superset, a row like any other (ADR tapestry-explorer-read/0002 Decision 1). */
  function lone(id, opts = {}) {
    const author = opts.author === undefined ? ta : opts.author;
    const h = header(id, { ...opts, author });
    pushRow(id, h, author, false);
    return h;
  }
  /** A tag node on a header, as the import makes one: { type, value }. */
  const tag = (h, type, value) => link(h, 'HAS_TAG', add(null, ['NostrEventTag'], { type, value }));

  // ── dog, made here: its header carries no signed record ──
  const dog = concept('dog', { signed: false });
  const walkers = set('walkers');
  const puppies = set('puppies');
  const loSet = set('lo-set', PEERS.lo);
  sub(dog.sup, walkers);
  sub(walkers, puppies);
  sub(dog.sup, loSet);
  sub(dog.sup, set('nokey-set', ta, null));
  sub(dog.sup, set('brace-set', ta, '{}'));
  under(dog.sup, item('rover'));
  const bella = item('bella');
  under(dog.sup, bella);
  under(walkers, bella);
  under(puppies, item('pip'));
  under(walkers, item('lo-dog', PEERS.lo));
  under(loSet, item('lo-set-dog'));
  under(dog.sup, item('nokey-dog', ta, null));
  under(dog.sup, item('brace-dog', ta, '{}'));
  const schema = add('dog-schema', ['ListItem', 'JSONSchema'], { uuid: `39999:${ta}:dog-schema`, name: 'json schema for dog', pubkey: ta });
  link(schema, 'IS_THE_JSON_SCHEMA_FOR', dog.h);
  const dogPrimary = prop('dog-primary-property');
  primary(dogPrimary, dog.h);
  member(dogPrimary, schema);
  const color = prop('color');
  member(color, dogPrimary);
  const size = prop('size');
  member(size, dogPrimary);
  member(prop('unit'), size);
  const shared = prop('shared');
  member(shared, color);
  member(shared, size);
  member(prop('lo-prop', PEERS.lo), dogPrimary);
  member(prop('brace-prop', ta, '{}'), dogPrimary);
  member(prop('nokey-prop', ta, null), dogPrimary);
  member(prop('schema-only'), schema);
  member(add('not-a-property', ['ListItem'], { uuid: `39999:${ta}:not-a-property`, name: 'not a property', pubkey: ta }), dogPrimary);

  // ── mammal: dog's superset under its own ──
  const mammal = concept('mammal');
  sub(mammal.sup, dog.sup);
  under(mammal.sup, item('whale'));

  // ── ladder: seven sets deep, 35 properties deep; its header a placeholder ──
  const ladder = concept('ladder', { placeholder: true });
  let rung = ladder.sup;
  for (let i = 1; i <= 7; i++) {
    const next = set(`rung-${i}`);
    sub(rung, next);
    rung = next;
  }
  under(rung, item('ladder-foot'));
  const ladderPrimary = prop('ladder-primary-property');
  primary(ladderPrimary, ladder.h);
  let step = ladderPrimary;
  for (let i = 1; i <= 35; i++) {
    const next = prop(`step-${i}`);
    member(next, step);
    step = next;
  }

  // ── cabin: two primary properties ──
  const cabin = concept('cabin');
  const cabinFirst = prop('cabin-primary-property-1');
  const cabinSecond = prop('cabin-primary-property-2');
  primary(cabinFirst, cabin.h);
  primary(cabinSecond, cabin.h);
  const door = prop('door');
  member(door, cabinFirst);
  const pane = prop('window');
  member(pane, cabinSecond);
  const frame = prop('frame');
  member(frame, door);
  member(frame, pane);

  // ── twin: two supersets ──
  const twin = concept('twin');
  const twinSecond = superset('twin-superset-2');
  link(twin.h, 'IS_THE_CONCEPT_FOR', twinSecond);
  under(twin.sup, item('twin-a'));
  under(twinSecond, item('twin-b'));
  const both = item('twin-c');
  under(twin.sup, both);
  under(twinSecond, both);

  // ── cat, as the nostr import brings a concept in: ListHeader only ──
  const cat = concept('cat', { labels: ['NostrEvent', 'ListHeader'] });
  under(cat.sup, item('tom'));

  // ── loop: sets in a loop ──
  const loop = concept('loop');
  const l1 = set('loop-1');
  const l2 = set('loop-2');
  const l3 = set('loop-3');
  sub(loop.sup, l1);
  sub(l1, l2);
  sub(l2, l3);
  sub(l3, l1);
  under(l2, item('loop-element'));

  // ── empty, and json twice ──
  concept('empty');
  const jsonTwice = concept('json-twice', { name: 'json twice' });
  for (const value of ['{"word":{"slug":"json-twice"}}', '{"word":{"slug":"json-twice","name":"json twice"}}']) {
    link(jsonTwice.h, 'HAS_TAG', add(null, ['NostrEventTag'], { type: 'json', value }));
  }

  // ── story #2: rows with no superset ──
  const bare = lone('bare');
  lone('bare-by-lo', { name: 'bare by lo', author: PEERS.lo });
  lone('bare-made-here', { name: 'bare made here', signed: false });
  const withProperty = lone('bare-with-property', { name: 'bare with property' });
  const lonePrimary = prop('bare-primary-property');
  primary(lonePrimary, withProperty);
  member(prop('bare-property'), lonePrimary);
  link(lone('not-a-superset'), 'IS_THE_CONCEPT_FOR', set('not-a-superset-target'));
  lone('dog-by-lo', { name: 'dog', author: PEERS.lo });

  // ── story #2: descriptions (DESCRIPTIONS) ──
  const conceptHeaderJson = (description) => JSON.stringify({ conceptHeader: { description } });
  tag(dog.h, 'description', DESCRIPTIONS.dog);
  tag(mammal.h, 'json', conceptHeaderJson(DESCRIPTIONS.mammal));
  tag(cabin.h, 'description', DESCRIPTIONS.cabin);
  tag(cabin.h, 'json', conceptHeaderJson('From the json, which the description tag outranks.'));
  tag(twin.h, 'description', '');
  tag(twin.h, 'json', conceptHeaderJson(DESCRIPTIONS.twin));
  tag(cat.h, 'description', '');
  tag(loop.h, 'json', conceptHeaderJson(''));
  tag(bare, 'description', DESCRIPTIONS.bare);

  // ── not rows ──
  link(header('no-key', { key: null }), 'IS_THE_CONCEPT_FOR', superset('no-key-superset'));
  link(header('brace-key', { key: '{}' }), 'IS_THE_CONCEPT_FOR', superset('brace-key-superset'));
  superset('lone-superset');

  // ── one concept by each author, its superset by an author the owner judges the other way, so only the header's
  //    author can decide whether the row is kept (Decision 1: R.trust('h')) ──
  concept('by-owner', { name: 'owner concept', author: owner, supersetBy: PEERS.lo });
  concept('by-hi', { name: 'hi concept', author: PEERS.hi, supersetBy: PEERS.noscore });
  concept('by-lo', { name: 'lo concept', author: PEERS.lo, supersetBy: ta });
  concept('by-noscore', { name: 'noscore concept', author: PEERS.noscore, supersetBy: owner });
  concept('by-admin', { name: 'admin concept', author: admin, supersetBy: PEERS.hi });
  concept('by-nobody', { name: 'nobody concept', author: null, supersetBy: admin });

  // ── the order: each tie made in the opposite order to the one the read answers ──
  concept('apple-lower', { name: 'apple', key: KEYS.appleLower });
  concept('apple-title', { name: 'Apple', key: KEYS.appleTitle });
  concept('apple-upper', { name: 'APPLE', key: KEYS.appleUpper });
  concept('zebra-high', { name: 'zebra', key: KEYS.zebraHigh });
  concept('zebra-low', { name: 'zebra', key: KEYS.zebraLow });
  concept('banana', { name: 'zzz', value: 'Banana' });
  concept('unnamed-high', { name: null, key: KEYS.unnamedHigh });
  concept('unnamed-empty', { name: '', key: KEYS.unnamedEmpty });
  concept('unnamed-low', { name: null, key: KEYS.unnamedLow });

  // ── bulk, for paging ──
  for (let i = 1; i <= bulk; i++) {
    const n = String(i).padStart(3, '0');
    concept(`item-${n}`, { name: `item ${n}` });
  }

  // ── the web of trust's scores ──
  const user = (pubkey, influence) => add(null, ['NostrUser'], influence === undefined ? { pubkey } : { pubkey, influence });
  user(PEERS.hi, 0.2);
  user(PEERS.lo, 0.01);
  user(PEERS.noscore);
  user(admin, 0.01);
  user(owner, 1);

  return {
    state: s,
    keys,
    addresses,
    rows,
    pubkeys: { ta, owner, admin, ...PEERS },
    /** The rows `pov` ('everyone', or anything else for the owner's) keeps, in Decision 1's order. */
    expected(pov) { return rows.filter((r) => pov === 'everyone' || r.kept).sort(byOrder); },
    /** Write the state to <dir>/graph.json and return its path. */
    file(dir) { const f = path.join(dir, 'graph.json'); writeState(f, s); return f; },
  };
}

module.exports = { seedConcepts, countsOf, byOrder, COUNTS, PLAIN, KEYS, NOT_ROWS, NO_SUPERSET, DESCRIPTIONS, UNSIGNED, PLACEHOLDERS, PEERS };
