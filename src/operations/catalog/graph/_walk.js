'use strict';
/**
 * The walk from a concept or a set to its elements, through the class thread, and the two statements that read it,
 * which graph list-elements, graph list-misfits and graph describe-concept share, and the walk back up from a node to
 * its concepts, which graph search and graph describe-node share (ADR graph-operations-first-slice/0011
 * Decision 2; ADR dlist-watchlist/0003 Decision 2; ADR graph-operations-first-slice/0065 Decision 4): moved here from
 * list-elements.js, unchanged, so the reads can't drift and can't count the same concept two ways.
 *
 *   types()                          the class thread's relationship types, as firmware names them
 *   walkOf(T, { fromConcept, direct })  the walk to `e`, from one of four fixed texts: a concept's or a set's, all or
 *                                    direct. Its parameter is $key, the header's or the set's tapestryKey
 *   countOf(T, opts)                 the count statement over that walk: each keyed element once, how many there are
 *                                    (`seen`) and how many the point of view keeps (`kept`). Its parameters are $key and
 *                                    reads.js's trustParams
 *   pageOf(T, opts, limit)           the page statement: the elements the point of view keeps after $after, in
 *                                    tapestryKey order, `limit` of them (a checked whole number, written into the text:
 *                                    the driver would send a parameter as a float). Its parameters are countOf's and $after
 *   countElements(read, T, opts, params)  countOf run → { seen, kept }
 *   conceptsOf(read, keys, T)        the concepts whose class threads reach each node keyed, by name: graph search's S2,
 *                                    which graph describe-node reads too (ADR graph-operations-first-slice/0066
 *                                    Decision 4)
 *   reachedCountOf(T)                WG0: every keyed node some concept header's class thread reaches, each once, how
 *                                    many there are (`seen`) and how many the point of view keeps (`kept`), walked down
 *                                    from the headers. Its parameters are reads.js's trustParams (ADR
 *                                    graph-operations-first-slice/0078 Decision 2)
 *   reachedPageOf(T, limit)          WG1: those nodes the point of view keeps after $after, in tapestryKey order, `limit`
 *                                    of them, a checked whole number written into the text. Its parameters are
 *                                    reachedCountOf's and $after, '' for the first chunk: graph list-misfits with no
 *                                    concept walks them
 *   setsByElement(rows)              each element's sets, ordered: graph list-elements' order of an element's sets,
 *                                    which the reads of one word share (ADR tapestry-explorer-read/0005 Decision 1)
 *
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

const R = require('../../reads');

/** The class thread's relationship types, as the installed firmware names them (as _fields.js takes them; ADR 0093). */
function types() {
  const { INIT, PROP, TERM } = require('../../../lib/installedFirmware').rel();
  return { INIT, PROP, TERM };
}

/** The walk to `e`, from one of four fixed texts: a concept's or a set's, all or direct. Nothing comes from input. */
function walkOf(T, { fromConcept, direct }) {
  const down = direct ? '' : `-[:${T.PROP}*0..]->()`;
  return fromConcept
    ? `MATCH (h:TapestryNode {tapestryKey: $key})
     WHERE h:ConceptHeader OR h:ListHeader
     MATCH (h)-[:${T.INIT}]->(:Superset)${down}-[:${T.TERM}]->(e)`
    : `MATCH (s:TapestryNode {tapestryKey: $key})
     WHERE (s:Set OR s:Superset) AND s.uuid IS NOT NULL
     MATCH (s)${down}-[:${T.TERM}]->(e)`;
}

/** The count statement: every keyed element the walk reaches, once, and how many of them the point of view keeps. */
function countOf(T, opts) {
  return `${walkOf(T, opts)}
       WITH DISTINCT e
       WHERE e.tapestryKey IS NOT NULL AND e.tapestryKey <> '{}'
       ${R.trust('e')}
       RETURN count(e) AS seen, count(CASE WHEN counts THEN 1 END) AS kept`;
}

/** The page statement: up to `limit` of the elements the point of view keeps after $after, by tapestryKey. */
function pageOf(T, opts, limit) {
  if (!Number.isInteger(limit) || limit < 1) throw new Error(`_walk.js pageOf: the limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
  return `${walkOf(T, opts)}
       WITH DISTINCT e
       WHERE e.tapestryKey IS NOT NULL AND e.tapestryKey <> '{}' AND ($after IS NULL OR e.tapestryKey > $after)
       ${R.trust('e')}
       WHERE counts
       RETURN ${R.nodeColumns('e')}
       ORDER BY tapestryKey
       LIMIT ${limit}`;
}

/**
 * The test that some concept header's class thread reaches `e`: header, initiation, a superset, propagations,
 * termination, `e` (ADR graph-operations-first-slice/0078 Decision 1). walkOf and conceptsOf walk the same thread. Each
 * superset above `e` is taken once before its header is read, so Neo4j walks each node once and a loop in the thread
 * costs what a chain does (story graph-operations-first-slice #102, ADR graph-operations-first-slice/0102 Decision 14).
 */
function reachedBy(T) {
  return `EXISTS { MATCH (e)<-[:${T.TERM}]-()<-[:${T.PROP}*0..]-(s:Superset) WITH DISTINCT s MATCH (s)<-[:${T.INIT}]-(h) WHERE h:ConceptHeader OR h:ListHeader }`;
}

/**
 * WG0: every keyed node, no change entry, that some concept's thread reaches, once; and how many the point of view
 * keeps. It walks down from the headers, so it reads the threads and not every node: WG1's nodes, counted with about a
 * third of the hits of WG1's test run over every node (ADR graph-operations-first-slice/0078 Measured).
 */
function reachedCountOf(T) {
  return `MATCH (h)-[:${T.INIT}]->(:Superset)-[:${T.PROP}*0..]->()-[:${T.TERM}]->(e:TapestryNode)
       WHERE (h:ConceptHeader OR h:ListHeader)
         AND e.tapestryKey IS NOT NULL AND e.tapestryKey <> '{}' AND NOT e:GraphChange
       WITH DISTINCT e
       ${R.trust('e')}
       RETURN count(e) AS seen, count(CASE WHEN counts THEN 1 END) AS kept`;
}

/**
 * Whether node variable `v` is a relationship letter as the install target builds one, for a node with an installed
 * record: not labelled Set, and holding each of LETTER_TAGS (ADR graph-operations-first-slice/0095 Decision 1).
 */
function letterColumn(v) {
  const { LETTER_TAGS } = require('./_concepts');
  const tags = LETTER_TAGS.map((t, i) => `(${v})-[:HAS_TAG]->(t${i}:NostrEventTag)`).join(', ');
  const types = LETTER_TAGS.map((t, i) => `t${i}.type = '${t}'`).join(' AND ');
  return `CASE WHEN ${v}.installed IS NULL OR ${v}:Set THEN false ELSE EXISTS { MATCH ${tags} WHERE ${types} } END AS relationshipLetter`;
}

/**
 * WG1: up to `limit` of those nodes the point of view keeps after $after, by tapestryKey. Nodes are walked in key order
 * and each is kept when a thread reaches it, so Neo4j can read the tapestry_key index in order and stop at the limit
 * (ADR graph-operations-first-slice/0078 Decision 2, shape B). $after is '' for the first chunk, never null: no key is
 * '' and every text key sorts after it. With `$after IS NULL OR …` Neo4j scanned every node and sorted instead (ADR
 * 0078 Measured). Each row carries the node's install record, cameFrom and installed, and whether it is a relationship
 * letter (not a Set, and holding each of _concepts.js's LETTER_TAGS), by which a node firmware installed for one of its
 * set links is firmware's own (ADR graph-operations-first-slice/0095 Decision 5). The tags are looked at only for a node
 * with an installed record, so the other nodes cost two property reads each.
 */
function reachedPageOf(T, limit) {
  if (!Number.isInteger(limit) || limit < 1) throw new Error(`_walk.js reachedPageOf: the limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
  return `MATCH (e:TapestryNode)
       WHERE e.tapestryKey > $after AND e.tapestryKey <> '{}'
         AND NOT e:GraphChange
         AND ${reachedBy(T)}
       ${R.trust('e')}
       WHERE counts
       RETURN ${R.nodeColumns('e')}, e.cameFrom AS cameFrom, e.installed AS installed,
         ${letterColumn('e')}
       ORDER BY tapestryKey
       LIMIT ${limit}`;
}

/**
 * Each element's sets, by key: the listed superset or set first, then by name A to Z without case, as written, by key.
 * Moved here from list-elements.js, unchanged (ADR tapestry-explorer-read/0005 Decision 1): graph list-elements orders
 * an element's sets with it, and the reads of one word (_word.js) a concept's sets that hold the word.
 */
function setsByElement(rows) {
  const code = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const byName = (a, b) => {
    if (a.name === null || b.name === null) return (a.name === null) - (b.name === null);
    return code(a.name.toLowerCase(), b.name.toLowerCase()) || code(a.name, b.name);
  };
  const out = new Map();
  for (const r of rows) {
    if (typeof r.element !== 'string') continue;
    if (!out.has(r.element)) out.set(r.element, new Map());
    const held = out.get(r.element);
    if (held.has(r.id)) { if (r.listed === true) held.get(r.id).listed = true; continue; }
    const key = typeof r.tapestryKey === 'string' && r.tapestryKey !== '' && r.tapestryKey !== '{}' ? r.tapestryKey : null;
    held.set(r.id, { id: String(r.id), listed: r.listed === true, tapestryKey: key, name: typeof r.name === 'string' && r.name !== '' ? r.name : null });
  }
  const sorted = new Map();
  for (const [element, held] of out) {
    const list = [...held.values()].sort((a, b) => (b.listed - a.listed) || byName(a, b) || code(a.tapestryKey || '', b.tapestryKey || '') || code(a.id, b.id));
    sorted.set(element, list.map((x) => ({ tapestryKey: x.tapestryKey, name: x.name })));
  }
  return sorted;
}

// asCount: a count as Neo4j answers one (an integer object, or a number from the fake), for any reader of these statements.
const asCount = (x) => (typeof x === 'number' ? x : x && typeof x.toNumber === 'function' ? x.toNumber() : Number(x) || 0);

/** countOf, run with `params` ($key and trustParams) → { seen, kept }. */
async function countElements(read, T, opts, params) {
  const rows = await read(countOf(T, opts), params);
  return { seen: rows.length ? asCount(rows[0].seen) : 0, kept: rows.length ? asCount(rows[0].kept) : 0 };
}

/**
 * The concepts whose class threads reach each of `keys`, with each header's name → Map(key → [{ tapestryKey, name }]),
 * each list by name (a header with none last), then by tapestryKey. graph search's S2, moved here unchanged (ADR
 * graph-operations-first-slice/0066 Decision 4): search names the concepts of each node on a page with it, and graph
 * describe-node the concepts of one node. A key that names a change entry, or no node, has no entry.
 *
 * It starts from each key through UNWIND, so Neo4j seeks each node by the tapestry-keys rule and walks up from it. Written
 * as `WHERE e.tapestryKey IN $keys`, Neo4j 2026.01 planned it from a scan of every Superset, walking every class thread
 * down to every element before it kept the keys asked (ADR tapestry-explorer-read/0007, Amendment 2): the cost of the whole
 * instance's class threads, not of the keys. graph check-elements reads it for up to 100 keys a request.
 *
 * atom and tapestry value, which make no node a word, come last in each list. The Map's `aside` is a Set of their
 * tapestryKeys, for isReachedWord (ADR node-reduction-verdict/0002 Decision 6).
 */
async function conceptsOf(read, keys, T = types()) {
  const out = new Map();
  if (!keys.length) return out;
  const rows = await read(
    `UNWIND $keys AS k
     MATCH (e:TapestryNode {tapestryKey: k}) WHERE NOT e:GraphChange
     MATCH (e)<-[:${T.TERM}]-()<-[:${T.PROP}*0..]-(:Superset)<-[:${T.INIT}]-(h)
     WHERE h:ConceptHeader OR h:ListHeader
     RETURN DISTINCT e.tapestryKey AS key, h.tapestryKey AS concept, coalesce(h.tapestryValue, h.name) AS name, h.uuid AS uuid`,
    { keys },
  );
  const { holdsNoWords } = require('./_concepts');
  const aside = new Set(rows.filter((r) => holdsNoWords(r.uuid)).map((r) => r.concept));
  out.aside = aside;
  for (const r of rows) {
    if (typeof r.key !== 'string' || typeof r.concept !== 'string') continue;
    if (!out.has(r.key)) out.set(r.key, []);
    const list = out.get(r.key);
    if (!list.some((c) => c.tapestryKey === r.concept)) list.push({ tapestryKey: r.concept, name: typeof r.name === 'string' && r.name ? r.name : null });
  }
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  for (const list of out.values()) list.sort((a, b) => (aside.has(a.tapestryKey) - aside.has(b.tapestryKey)) || ((a.name === null) - (b.name === null)) || cmp(a.name || '', b.name || '') || cmp(a.tapestryKey, b.tapestryKey));
  return out;
}

/**
 * Whether the node keyed `key` in an answer of conceptsOf is a word: a concept other than atom and tapestry value reaches
 * it (ADR node-reduction-verdict/0002 Decision 6).
 */
function isReachedWord(reached, key) {
  return (reached.get(key) || []).some((c) => !reached.aside.has(c.tapestryKey));
}

module.exports = { types, isReachedWord, walkOf, countOf, pageOf, countElements, asCount, conceptsOf, reachedCountOf, reachedPageOf, setsByElement };
