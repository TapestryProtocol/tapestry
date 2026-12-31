'use strict';
/**
 * The owner's protected concepts, held on the write path (story graph-operations-first-slice #100, ADR
 * graph-operations-first-slice/0100). write.js's writeStep calls it around a write's apply, for an admin's write.
 *
 *   The mark       a concept is marked when its header is an element of the instance's own concept whose slug is
 *                  `protected` (found through that concept's class thread). A marked concept is protected, and so is
 *                  every concept whose superset the marked concept's superset reaches along the class thread.
 *   Its nodes      a protected concept's header, its core nodes, its superset and sets (the class thread, so a
 *                  subconcept's superset and sets too), its property tree and its elements. A primary property that was
 *                  cut off when the concept lost its JSON Schema node is among them, with what hangs under it.
 *   The controls   the own concepts whose slugs are `protected` and `ruling`. The header, core nodes, superset, sets and
 *                  property tree of each, and the elements of `ruling`, change only for the owner or a local caller.
 *                  No ruling opens them.
 *   A ruling       an element of the own concept `ruling` whose section for it holds `concepts`, a list of concept
 *                  headers' tapestryKeys. It opens a protected node when it names a protected concept the node belongs
 *                  to, or a protected concept that one is below.
 *
 *   isGuarded(caller)          whether a write by this caller is held: every caller but the owner and a local one, and
 *                              a caller with held true (the automatic adopt's program, ADR 0126)
 *   stateOf(read)              the protected state, read through `read` (Decision 4, steps 1 and 4); EMPTY when the
 *                              instance has neither a `protected` nor a `ruling` concept of its own, after one read
 *   rulingOf(read, key, state) the cited ruling: { key, concepts: Set } for an element of `ruling` that the state holds,
 *                              its concepts read from its section; null for a key that names no ruling
 *   changedKeys(changes)       the keys a write's changes say it changed: node, from, concept and every one in nodes.
 *                              A key that is only a change's `to` isn't one, so a relationship into a protected node is free
 *   judge({ ... })             throws the refusal protected-concept when a changed key touches a control concept, or a
 *                              protected concept the ruling doesn't open, or when a protected concept whose place under
 *                              protected concepts the write changed isn't opened; answers whether the ruling opened anything
 *   hold({ ..., again })       judge without the throw, for import nostr's events and export nostr's nodes (story
 *                              graph-operations-first-slice #124, ADR graph-operations-first-slice/0124): { held, concepts,
 *                              reason, them, control } or { held: false, opened }; its words say "the same <again>" for
 *                              "the same write"; them names the concepts in words, control is true for a control concept
 *   assess, heldWords          judge's two halves: what a write touched (no read), and the refusal's concepts and words
 *   heldRefusal(held)          the refusal protected-concept for heldWords' or hold's answer, its parts on `held`
 *
 * It holds no state between calls and opens nothing when it loads: the graph helpers are required when first called.
 */

const { refusal } = require('./refusal');
const { KEY } = require('./changes');

const PROTECTED = 'protected';
const RULING = 'ruling';
const CODE = 'protected-concept';

/** The refusal, as the built-in refusals list it (declaration.js). */
const PROTECTED_CONCEPT = Object.freeze({
  code: CODE,
  status: 403,
  when: "An admin's write that would change a concept the owner protects, citing no ruling of the owner's that names it; or one that would change the owner's protected list or rulings, which no ruling opens",
});

/** The input every write through the write path takes (index.js adds it where the operation is loaded). */
const RULING_INPUT = Object.freeze({
  schema: Object.freeze({ type: 'string', pattern: KEY.source }),
  description: "The tapestryKey of a ruling of the owner's (an element of the owner's concept ruling) that names the protected concepts this write may change. Only an admin's write needs one; the owner's and a local caller's are never held",
});

/**
 * The guard's first read: this instance's own concepts, as _concepts.js's ownConcepts reads them, in a statement of the
 * guard's own, so a suite that holds a write's statements in order can tell the guard's read from the write's
 * (create-element's CE12, create-set's CS14; review round 1, finding 6).
 */
const OWN_READ = `MATCH (own)
     WHERE (own:ConceptHeader OR own:ListHeader) AND own.pubkey = $ta
     OPTIONAL MATCH (own)-[:HAS_TAG]->(t:NostrEventTag)
     WHERE t.type IN ['slug', 'names', 'json', 'description']
     RETURN own.tapestryKey AS key, own.uuid AS uuid, own.name AS name, own.pubkey AS author, own.id IS NOT NULL AS hasLetter, t.type AS type, t.value AS value, t.value1 AS value1`;

/** This instance's own concepts, each { key, slug, oKey, … } as headerOf answers it; none with no assistant key. */
async function ownConcepts(read) {
  const K = require('./catalog/graph/_concepts');
  const ta = K.assistant();
  if (!ta) return [];
  const byHeader = new Map();
  for (const r of await read(OWN_READ, { ta })) {
    const id = r.key || r.uuid;
    if (!byHeader.has(id)) byHeader.set(id, []);
    byHeader.get(id).push(r);
  }
  return [...byHeader.values()].map(K.headerOf);
}

const EMPTY = Object.freeze({ empty: true, control: new Map(), byNode: new Map(), up: new Map(), rulings: new Set(), rulingKeys: [] });

/**
 * Whether `caller`'s writes are held: every caller but the owner and a local one (Decision 3), and any caller with held
 * true. The automatic adopt's program calls graph adopt as a local caller with held true, so it is held whoever turned
 * it on (story graph-operations-first-slice #126, ADR graph-operations-first-slice/0126 Decision 1).
 */
function isGuarded(caller) {
  if (caller && caller.held === true) return true;
  return !(caller && (caller.role === 'owner' || caller.role === 'local'));
}

const addTo = (map, key, value) => {
  if (typeof key !== 'string' || !key || typeof value !== 'string' || !value) return;
  if (!map.has(key)) map.set(key, new Set());
  map.get(key).add(value);
};
const unique = (xs) => [...new Set(xs)];
const sameSet = (a, b) => !!a && !!b && a.size === b.size && [...a].every((x) => b.has(x));

/** The nodes of each concept in `keys`: concept → the keys of its header, core nodes, class thread and property tree, and its elements apart. */
async function nodesOf(read, keys) {
  const K = require('./catalog/graph/_concepts');
  const P = require('./catalog/graph/_properties');
  const { topOf, isTop } = require('./catalog/graph/_tops');
  const L = require('../lib/primaryPropertyLink');
  const R = K.rel();
  const nodes = new Map();
  const elements = new Map();
  if (!keys.length) return { nodes, elements };
  for (const k of keys) addTo(nodes, k, k);
  const core = await read(
    `MATCH ${L.coreDown([R.SCHEMA, R.PRIMARY, R.PROPERTIES, R.TREE, R.CORE, R.GRAPH], { h: 'h:TapestryNode', c: 'c:TapestryNode' }, R)}
     WHERE h.tapestryKey IN $keys AND ${L.isCore({}, R)}
     RETURN DISTINCT h.tapestryKey AS concept, h.uuid AS address, c.tapestryKey AS node, type(r) AS type`,
    { keys },
  );
  const cores = new Map();
  for (const r of core) { addTo(nodes, r.concept, r.node); cores.set(r.concept, { address: r.address, primary: r.type === R.PRIMARY || !!(cores.get(r.concept) || {}).primary }); }
  // A class thread may hold a loop: WITH DISTINCT takes each node of it once, however many routes reach it.
  const thread = await read(
    `MATCH (h:TapestryNode)-[:${R.INIT}]->(s:Superset)
     WHERE h.tapestryKey IN $keys
     MATCH (s)-[:${R.PROP}*0..]->(x:TapestryNode)
     WITH DISTINCT h, x
     OPTIONAL MATCH (x)-[:${R.TERM}]->(e:TapestryNode)
     RETURN DISTINCT h.tapestryKey AS concept, x.tapestryKey AS node, e.tapestryKey AS element`,
    { keys },
  );
  for (const r of thread) { addTo(nodes, r.concept, r.node); addTo(elements, r.concept, r.element); }
  const tree = await read(
    `MATCH ${topOf(R, 'h:TapestryNode')}
     WHERE h.tapestryKey IN $keys AND ${isTop(R)}
     MATCH (p:TapestryNode)-[:${R.MEMBER}*0..${P.MAX_DEPTH + 1}]->(pp)
     RETURN DISTINCT h.tapestryKey AS concept, p.tapestryKey AS node`,
    { keys },
  );
  for (const r of tree) addTo(nodes, r.concept, r.node);
  // A concept with no primary property: one that was cut off when the JSON Schema node was lost is its own all the same,
  // with what hangs under it (ADR graph-operations-first-slice/0139 Decision 5).
  for (const [concept, { address, primary }] of cores) {
    const cut = primary ? [] : (await K.cutOffPrimaries(read, address)).map((p) => p.key);
    if (!cut.length) continue;
    const under = await read(`MATCH (p:TapestryNode)-[:${R.MEMBER}*0..${P.MAX_DEPTH + 1}]->(pp:TapestryNode) WHERE pp.tapestryKey IN $cut RETURN DISTINCT p.tapestryKey AS node`, { cut });
    for (const r of under) addTo(nodes, concept, r.node);
  }
  return { nodes, elements };
}

/**
 * The protected state (Decision 4, steps 1 and 4) →
 *   { empty, control: Map(key → Set(control concept)), byNode: Map(key → Set(protected concept)),
 *     up: Map(protected concept → Set(itself and each protected concept it is below)), rulings: Set(ruling keys),
 *     rulingKeys: [the `ruling` concepts' section keys] }
 * One read when the instance has neither control concept; five when it has one, and
 * four more for each of its concepts with no primary property, to look for one that was cut off. With no assistant key the instance has
 * no own concepts, so the state is EMPTY: the guard holds nothing then, and every write through the path refuses on its
 * own, since a write needs that key (not-installed, or a refusal of its own).
 */
async function stateOf(read) {
  const K = require('./catalog/graph/_concepts');
  const own = await ownConcepts(read);
  const of = (slug) => own.filter((h) => h.slug === slug && typeof h.key === 'string' && h.key);
  const marks = of(PROTECTED).map((h) => h.key);
  const rulingConcepts = of(RULING);
  const rulingHeaders = rulingConcepts.map((h) => h.key);
  if (!marks.length && !rulingHeaders.length) return EMPTY;
  const R = K.rel();

  // Each marked header, and each pair of protected concepts, the one above and the one below it (itself included): the
  // marked concepts, and every concept whose superset a marked concept's superset reaches. A marked header with no
  // superset is protected all the same, so the steps from the superset are OPTIONAL (review round 1, finding 3). Each
  // step is a clause of its own, so a zero-length step may come back along the relationship it went out by (one pattern
  // never uses a relationship twice). A class thread may hold a loop (ADR graph-operations-first-slice/0102), so each
  // variable-length step is followed by WITH DISTINCT: Neo4j then takes each node it reaches once, and the routes of
  // one step don't multiply the next's (that ADR's Context 6).
  const up = new Map();
  if (marks.length) {
    const pairs = await read(
      `MATCH (p:TapestryNode)-[:${R.INIT}]->(ps:Superset)
       WHERE p.tapestryKey IN $marks
       MATCH (ps)-[:${R.PROP}*0..]->(x:TapestryNode)
       WITH DISTINCT x
       MATCH (x)-[:${R.TERM}]->(m:TapestryNode)
       WHERE m:ConceptHeader OR m:ListHeader
       WITH DISTINCT m
       OPTIONAL MATCH (m)-[:${R.INIT}]->(ms:Superset)
       OPTIONAL MATCH (ms)-[:${R.PROP}*0..]->(sa:Superset)
       WITH DISTINCT m, sa
       OPTIONAL MATCH (sa)<-[:${R.INIT}]-(a:TapestryNode)
       WHERE a:ConceptHeader OR a:ListHeader
       OPTIONAL MATCH (sa)-[:${R.PROP}*0..]->(sb:Superset)
       WITH DISTINCT m, a, sb
       OPTIONAL MATCH (sb)<-[:${R.INIT}]-(b:TapestryNode)
       WHERE b:ConceptHeader OR b:ListHeader
       RETURN DISTINCT m.tapestryKey AS marked, a.tapestryKey AS above, b.tapestryKey AS below`,
      { marks },
    );
    for (const r of pairs) {
      addTo(up, r.marked, r.marked);
      if (typeof r.above === 'string' && typeof r.below === 'string') { addTo(up, r.below, r.below); addTo(up, r.below, r.above); }
    }
  }
  // A control concept may be protected too, if the owner marks it; judge reads the control concepts first, so that
  // decides nothing.
  const controls = unique([...marks, ...rulingHeaders]);
  const protectedKeys = [...up.keys()];
  const { nodes, elements } = await nodesOf(read, unique([...controls, ...protectedKeys]));

  const control = new Map();
  for (const c of controls) for (const k of nodes.get(c) || []) addTo(control, k, c);
  const rulings = new Set();
  for (const c of rulingHeaders) for (const k of elements.get(c) || []) { addTo(control, k, c); rulings.add(k); }
  const byNode = new Map();
  for (const c of protectedKeys) {
    for (const k of nodes.get(c) || []) addTo(byNode, k, c);
    for (const k of elements.get(c) || []) addTo(byNode, k, c);
  }
  return {
    empty: false,
    control,
    byNode,
    up,
    rulings,
    rulingKeys: unique(rulingConcepts.map((h) => h.oKey).filter((x) => typeof x === 'string' && x)),
  };
}

/**
 * The ruling keyed `key`, read before the write (Decision 2): { key, concepts: Set } for an element of `ruling` the
 * state holds, its concepts the strings in its section's `concepts` (none when it has no such list, or its JSON can't
 * be read); null for a key that names no ruling.
 */
async function rulingOf(read, key, state) {
  if (typeof key !== 'string' || !state || !state.rulings.has(key)) return null;
  const N = require('./catalog/graph/_nodes');
  const M = require('./catalog/graph/_memberships');
  const facts = await N.whoseNode(read, key);
  if (!facts) return null;
  const { row, tags } = await M.readNode(read, key);
  const got = M.jsonRead(row, tags, M.keptIn(facts), { letter: true });
  // A JSON that can't be read gives no view, so it names no concepts.
  const concepts = new Set();
  for (const oKey of state.rulingKeys) {
    const section = got.view && got.view[oKey];
    const list = section && typeof section === 'object' && Array.isArray(section.concepts) ? section.concepts : [];
    for (const c of list) if (typeof c === 'string' && c) concepts.add(c);
  }
  return { key, concepts };
}

/** The changes whose `to` moves in the class thread: the set link-set puts under a parent, or unlink-set takes out. */
const MOVES_TO = new Set(['set-linked', 'set-unlinked']);

/**
 * The keys a write's changes say it changed (Decision 4, step 3): node, from, concept and every one in nodes, each
 * once; and the `to` of a set-linked or set-unlinked change, since that set's place in the class thread changes and
 * with it the concepts its elements are in (review round 1, finding 1).
 */
function changedKeys(changes) {
  const seen = new Set();
  for (const c of Array.isArray(changes) ? changes : []) {
    if (!c || typeof c !== 'object') continue;
    const fields = MOVES_TO.has(c.change) ? ['node', 'from', 'to', 'concept'] : ['node', 'from', 'concept'];
    for (const f of fields) if (typeof c[f] === 'string' && c[f]) seen.add(c[f]);
    if (Array.isArray(c.nodes)) for (const k of c.nodes) if (typeof k === 'string' && k) seen.add(k);
  }
  return [...seen];
}

/** The concepts' names, for the refusal's words: key → a name, or the key itself when no header answers one. */
async function namesOf(read, keys) {
  const K = require('./catalog/graph/_concepts');
  const names = new Map();
  try {
    for (const h of await K.headersByKey(read, keys)) if (h.key) names.set(h.key, h.names.singular || h.name || h.key);
  } catch { /* the keys stand for the names */ }
  return names;
}

const inWords = (keys, names) => {
  const each = keys.map((k) => (names.get(k) && names.get(k) !== k ? `"${names.get(k)}" (${k})` : k));
  return each.length <= 1 ? each.join('') : `${each.slice(0, -1).join(', ')} and ${each[each.length - 1]}`;
};

const upOf = (s, c) => s.up.get(c) || new Set([c]);
/** Whether, in state `s`, protected concept `d` is below `c` and `c` isn't below `d`: on a loop each is below the other. */
const strictlyBelow = (s, d, c) => upOf(s, d).has(c) && !upOf(s, c).has(d);
/**
 * Whether `ruling` opens protected concept `c` in state `s` (Decision 2, "What it opens"; Amendment 3): it names `c`, or
 * a protected concept strictly above `c`. A concept on a loop with `c` is above it and below it too, so naming it opens
 * nothing of `c`'s.
 */
const opens = (s, c, ruling) => !!ruling && [...upOf(s, c)].some((o) => ruling.concepts.has(o) && (o === c || strictlyBelow(s, c, o)));

/**
 * The protected concepts a ruling must open for `key` in state `s`: each of its concepts that none of the others is
 * strictly below. Concepts on one loop are each below the other, so each is needed, and each needs a ruling that names it.
 */
function needed(s, key) {
  const concepts = [...(s.byNode.get(key) || [])];
  return concepts.filter((c) => !concepts.some((d) => d !== c && strictlyBelow(s, d, c)));
}

/**
 * Decision 4, steps 3 to 5, without a read: what the write that changed `changed` did to the protected concepts, with
 * `before` and `after` the state read before apply and again after it, and `ruling` what rulingOf answered for the
 * ruling cited. → { controls: Set, closed: Set, opened }: the control concepts it touched, the protected concepts it
 * touched that the ruling doesn't open, and whether the ruling opened any it touched.
 */
function assess({ changed, before, after, ruling }) {
  const controls = new Set();
  const closed = new Set();
  let opened = false;
  for (const key of changed) {
    for (const s of [before, after]) for (const c of s.control.get(key) || []) controls.add(c);
    // Every protected concept the node is in, in the state before the write and in the state after it, by that state's
    // own `up`, must be opened (review round 1, finding 2). A concept another of the node's concepts is below needs no
    // opener of its own: whatever opens the lower one opens it too, as a ruling on ball opens Red, which is in toy only
    // through ball.
    for (const s of [before, after]) {
      for (const c of needed(s, key)) {
        if (opens(s, c, ruling)) opened = true;
        else closed.add(c);
      }
    }
  }
  // A protected concept whose place under protected concepts changed with the write (its `up` differs between the
  // two states, or only one state holds it) changed too, though no change names it: a link-set above it moves it under
  // other protected concepts, or out from under them. The ruling must open it in each state that holds it, by that
  // state's `up` (review round 2, finding 10). One strictly below another such concept needs nothing more, since
  // whatever opens the higher one opens it; concepts on one loop are each needed, as in `needed`.
  const moved = unique([...before.up.keys(), ...after.up.keys()]).filter((c) => !sameSet(before.up.get(c), after.up.get(c)));
  for (const s of [before, after]) {
    const here = moved.filter((c) => s.up.has(c));
    for (const c of here) {
      if (here.some((d) => d !== c && strictlyBelow(s, c, d))) continue;
      if (opens(s, c, ruling)) opened = true;
      else closed.add(c);
    }
  }
  return { controls, closed, opened };
}

/**
 * The refusal's concepts and words for what assess found, or null when it found nothing held: the control concepts
 * first, which no ruling opens, then the protected concepts the ruling doesn't open. Beside the words, their parts:
 * `them`, the concepts in words, and `control`, whether they are the control concepts, so an operation that takes no
 * ruling can say it its own way (graph adopt, story graph-operations-first-slice #126, review round 1). `again` names what to send again,
 * "the same write" by default; import nostr says "the same import" and export nostr "the same export" (story
 * graph-operations-first-slice #124, ADR graph-operations-first-slice/0124 Decisions 2 and 3).
 */
async function heldWords({ read, operation, controls, closed, cited, ruling, again = 'write' }) {
  if (controls.size) {
    const keys = [...controls].sort();
    const names = await namesOf(read, keys);
    const them = inWords(keys, names);
    return { concepts: keys, them, control: true, reason: `${operation} would change ${them}, the owner's own list of protected concepts and rulings. Only the owner changes them, and no ruling opens them. Stop, and ask the owner to make this change.` };
  }
  if (closed.size) {
    const keys = [...closed].sort();
    const names = await namesOf(read, keys);
    const them = inWords(keys, names);
    const ask = `Stop, ask the owner for a ruling that names ${keys.length > 1 ? 'them' : 'it'}, and send the same ${again} again with ruling set to that ruling's tapestryKey.`;
    let why;
    if (cited === undefined || cited === null) why = 'and it cites no ruling.';
    else if (!ruling) why = `and ${cited}, the ruling it cites, is no ruling of the owner's: no element of the owner's concept ruling has that key.`;
    else why = `and the ruling it cites, ${cited}, doesn't name ${keys.length > 1 ? 'them' : 'it'}.`;
    return { concepts: keys, them, control: false, reason: `${operation} would change ${them}, which the owner protects, ${why} ${ask}` };
  }
  return null;
}

/**
 * Decision 4, steps 3 to 5: the write by `operation` changed `changed`; `before` and `after` are the state read before
 * apply and again after it; `cited` the ruling's key as sent (or undefined), and `ruling` what rulingOf answered for it.
 * Throws protected-concept, naming the concepts in `concepts`. Answers true when the ruling opened a protected node the
 * write changed, so its entry names the ruling; false otherwise.
 */
async function judge({ read, operation, changed, before, after, cited, ruling }) {
  const { controls, closed, opened } = assess({ changed, before, after, ruling });
  const held = await heldWords({ read, operation, controls, closed, cited, ruling });
  if (held) throw heldRefusal(held);
  return opened;
}

/**
 * The refusal protected-concept for what heldWords or hold answered: its words and concepts, as every caller has them,
 * and its parts on `held` ({ them, control }), which isn't enumerable, so no answer carries it.
 */
function heldRefusal(held) {
  const err = refusal(CODE, held.reason, { concepts: held.concepts });
  Object.defineProperty(err, 'held', { value: Object.freeze({ them: held.them, control: held.control === true }) });
  return err;
}

/**
 * judge, without the throw, for the writes outside the write path that hold one item and go on with the rest (story
 * graph-operations-first-slice #124, ADR graph-operations-first-slice/0124 Decisions 2 and 3): import nostr's events and
 * export nostr's nodes. → { held: true, concepts, reason, them, control } where judge would refuse, its words with "the
 * same <again>" in place of "the same write", them the concepts named in words and control true when one is a control
 * concept (heldRefusal's parts); else { held: false, opened }, opened as judge answers it.
 */
async function hold({ read, operation, changed, before, after, cited, ruling, again = 'write' }) {
  const { controls, closed, opened } = assess({ changed, before, after, ruling });
  const held = await heldWords({ read, operation, controls, closed, cited, ruling, again });
  return held ? { held: true, concepts: held.concepts, reason: held.reason, them: held.them, control: held.control } : { held: false, opened };
}

module.exports = { PROTECTED, RULING, CODE, PROTECTED_CONCEPT, RULING_INPUT, OWN_READ, EMPTY, isGuarded, stateOf, rulingOf, changedKeys, assess, heldWords, judge, heldRefusal, hold };
