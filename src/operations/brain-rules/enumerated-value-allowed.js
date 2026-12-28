'use strict';
/**
 * enumerated-value-allowed, the kept entry "Each value of an enumerated property names an element of the set that
 * enumerates it" (story graph-operations-first-slice #60, ADR graph-operations-first-slice/0060 Decisions 3 to 6).
 *
 * A value is read as the write guard reads it, by the guard's own check (src/operations/catalog/graph/_enumerations.js's
 * enumeratedFieldsOf and check, ADR 0019 Decisions 6 to 8): tapestry:<tapestryKey>, the key in lower case, naming a
 * node, not a tag or a change entry, that the source's superset reaches by IS_A_SUPERSET_OF*0.. then HAS_ELEMENT, and
 * that counts from the owner's point of view. A null, as a field's value or as an item of a list, and a field left
 * out, aren't judged. Nothing here requires the old rulebook.
 *
 * Firmware's form of the link is read too, as the guard reads it (story graph-operations-first-slice #123, ADR
 * graph-operations-first-slice/0122 Amendment 1, item 9): an ENUMERATES from a superset into a concept's JSON schema
 * node, its destinationPath the field (word.wordTypes aside), whose values are those the source's elements give at its
 * sourcePath, else their slugs, then their names (_enumerations.js's schemaFieldsOf and check). A value no element gives
 * is not-a-source-value. On a fresh install of firmware v1.0.0 relationship is such a concept, so its elements, the
 * nodes for firmware's set links among them, are listed, and each of those, having no JSON, is counted no-json.
 *
 * Its items are { node }, by tapestryKey. scan(read, scope, page): over the graph, the concepts with an enumerated
 * field, read from the ENUMERATES (ENUMERATED), then their elements a page at a time, by the cheaper of two reads
 * (SIZES): from the key's index (LISTED) when the concepts hold many of the graph's nodes, else down from their headers
 * (ELEMENTS); over a concept, its elements, when it is one of them (ELEMENTS); over a node, that node, with no read.
 * ENUMERATED and ELEMENTS are the scan an unmerged story of the old rulebook built for this rule.
 *
 * violations(items, read) judges each node, for each enumerated concept that reaches it, from its JSON as the writes
 * keep it (its json tag, with the owner's sections kept beside it laid over). One finding for each node, concept and
 * field: value-not-allowed, `key` the field's place (bot.team.lead), `concepts` the concept, the guard's message, no
 * fix, and a way on by the node and by each reason. A key two nodes hold is key-shared; a node whose JSON can't be
 * read is no-json or unreadable-json. countLeftOut counts no-key over the graph, once a check: an element of an
 * enumerated concept that ELEMENTS can't list. Opens nothing at load.
 */

const NAME = 'enumerated-value-allowed';
const K = require('./_keys');

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = (x) => (typeof x === 'string' && x.length > 0 ? x : null);
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const concepts = () => require('../catalog/graph/_concepts');
const enumerations = () => require('../catalog/graph/_enumerations');
const tops = () => require('../catalog/graph/_tops');
const fieldsOfJson = () => require('../catalog/graph/_fields');
const reads = () => require('../reads');
const scope = () => require('../catalog/export/_scope');
const MAX_DEPTH = () => require('../catalog/graph/_properties').MAX_DEPTH;

// ── reads ──
/**
 * The concepts with an enumerated field, read from the few ENUMERATES, both forms in one read: a concept whose primary
 * property an enumerated property reaches by IS_A_PROPERTY_OF through property nodes (`concept`), and a concept whose
 * JSON schema node an ENUMERATES from a superset runs into (`schemaConcept`, with the link's `destination`, which
 * enumeratedConcepts keeps when the guard reads it; story graph-operations-first-slice #123). A concept whose chain runs
 * through a node that isn't a property is listed too, with no field: its elements are listed, and none is judged.
 */
const ENUMERATED = (T) => `MATCH (:Superset)-[r:${T.ENUM}]->(x)
  OPTIONAL MATCH (x)-[:${T.MEMBER}*1..${MAX_DEPTH() + 1}]->(pp)-[:${T.PRIMARY}|${T.SCHEMA}]->(h:TapestryNode)
  WHERE x:Property AND (h:ConceptHeader OR h:ListHeader) AND ${tops().isTop(T)} AND ${tops().typed('pp', 'x')}
  OPTIONAL MATCH (x)-[:${T.SCHEMA}]->(hs:TapestryNode)
  WHERE x:JSONSchema AND (hs:ConceptHeader OR hs:ListHeader)
  RETURN DISTINCT h.tapestryKey AS concept, hs.tapestryKey AS schemaConcept, r.destinationPath AS destination`;
/**
 * Over the graph, a page of the elements of the concepts in $concepts, from the key's index: each TapestryNode past
 * `after`, tags and change entries aside, that one of their class threads reaches, walked up from the node. The keys
 * are read in order and the filter comes before the LIMIT, so the pages of a check pass over the index once. A page
 * passes about nodes × limit / held nodes of the index, so it is read only when the concepts hold many (Decision 3).
 */
const LISTED = (T, where, tail) => `MATCH (e:TapestryNode)
  WHERE ${where} AND NOT e:GraphChange AND NOT e:NostrEventTag
    AND EXISTS { MATCH (e)<-[:${T.TERM}]-()<-[:${T.PROP}*0..]-(:Superset)<-[:${T.INIT}]-(h:TapestryNode) WHERE h.tapestryKey IN $concepts }
  RETURN DISTINCT e.tapestryKey AS key${tail}`;
/**
 * Over a concept, its elements, each once, by key: down its class thread, pruned by WITH DISTINCT so a set many paths
 * reach is read once.
 */
const ELEMENTS = (T, where, tail) => `MATCH (h:TapestryNode)-[:${T.INIT}]->(:Superset)-[:${T.PROP}*0..]->(s)
  WHERE h.tapestryKey IN $concepts
  WITH DISTINCT s
  MATCH (s)-[:${T.TERM}]->(e:TapestryNode)
  WHERE NOT e:GraphChange AND NOT e:NostrEventTag AND ${where}
  RETURN DISTINCT e.tapestryKey AS key${tail}`;
/**
 * What chooses the graph scan's read: the TapestryNodes in the graph, from the count store, and the HAS_ELEMENT links
 * out of the concepts' supersets and the sets below them, each set once, from each node's degree. Neither touches an
 * element. `held` counts a node held twice twice, and a tag or change entry held too: it is an estimate, from above.
 */
const SIZES = (T) => `MATCH (n:TapestryNode)
  WITH count(n) AS nodes
  MATCH (h:TapestryNode)-[:${T.INIT}]->(:Superset)-[:${T.PROP}*0..]->(s)
  WHERE h.tapestryKey IN $concepts
  WITH DISTINCT nodes, s
  RETURN nodes, sum(COUNT { (s)-[:${T.TERM}]->() }) AS held`;
/**
 * The read costs, in db hits on Neo4j 5.26 (ADR 0060, Measured): LISTED about 37 for each node of the index it passes,
 * ELEMENTS about 5 for each element held. A page of `limit` by LISTED passes about nodes × limit / held nodes, one by
 * ELEMENTS reads all `held`; ELEMENTS is cheaper while held² ≤ RATE × nodes × limit. Either way a read costs at most
 * about 5 × √(RATE × nodes × limit) hits, which grows with the root of the graph, not the graph.
 */
const RATE = 8;
const byIndex = ({ nodes, held }, limit) => Number.isInteger(limit) && held * held > RATE * nodes * limit;
/** The elements of those concepts that ELEMENTS can't list: no TapestryNode label, or a key that isn't text other than ''. */
const NO_KEY = (T) => `MATCH (h:TapestryNode)-[:${T.INIT}]->(:Superset)-[:${T.PROP}*0..]->(s)
  WHERE h.tapestryKey IN $concepts
  WITH DISTINCT s
  MATCH (s)-[:${T.TERM}]->(e)
  WHERE NOT e:GraphChange AND NOT e:NostrEventTag AND NOT coalesce(e:TapestryNode AND e.tapestryKey > '', false)
  RETURN count(DISTINCT e) AS count`;
/** For each key, the enumerated concepts whose class thread reaches its node: from the keys' index, up. */
const REACHING = (T) => `UNWIND $keys AS key
  MATCH (e:TapestryNode {tapestryKey: key})
  WHERE NOT e:GraphChange AND NOT e:NostrEventTag
  MATCH (e)<-[:${T.TERM}]-()<-[:${T.PROP}*0..]-(:Superset)<-[:${T.INIT}]-(h)
  WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IN $concepts
  RETURN DISTINCT key, h.tapestryKey AS concept`;
/** The nodes' JSON: a copy of the old word-types rule's read. */
const NODES = (columns) => `UNWIND $keys AS key
  MATCH (n:TapestryNode {tapestryKey: key})
  WHERE NOT n:GraphChange AND NOT n:NostrEventTag
  WITH key, n, COUNT { MATCH (n)-[:HAS_TAG]->(:NostrEventTag) } AS tagCount
  OPTIONAL MATCH (n)-[:HAS_TAG]->(t:NostrEventTag)
  WHERE t.type = 'json'
  RETURN key, ${columns}, n.tapestryOwnSections AS own, labels(n) AS labels, n.created_at AS createdAt,
         n.name AS rawName, n.tapestryValue AS tapestryValue, n.content AS content, tagCount,
         collect(DISTINCT t.value) AS json`;

/** Every concept with an enumerated field, of either form, by its header's key, sorted: one read. */
async function enumeratedConcepts(read) {
  const rows = await read(ENUMERATED(concepts().rel()), {});
  const E = enumerations();
  const keys = rows.flatMap((r) => [r.concept, E.readsDestination(r.destination) ? r.schemaConcept : null]);
  return [...new Set(keys.filter((c) => typeof c === 'string' && c))].sort(byText);
}

const count = (x) => { const n = Number(x); return Number.isFinite(n) && n > 0 ? n : 0; };

/**
 * The elements of `wanted` (concept keys): over the graph a page by key, from the index or down from the headers by
 * SIZES (two reads); over a concept all, down from its header (one read).
 */
async function elementsOf(read, wanted, page, graph) {
  const T = concepts().rel();
  let listed = false;
  if (graph) {
    const [row] = await read(SIZES(T), { concepts: wanted });
    listed = byIndex({ nodes: count(row && row.nodes), held: count(row && row.held) }, K.limitOf(page));
  }
  const { where, tail, params } = K.pageClauses('e.tapestryKey', page);
  const rows = await read((listed ? LISTED : ELEMENTS)(T, where, tail), { ...params, concepts: wanted });
  return rows.map((r) => r.key).filter((k) => typeof k === 'string' && k);
}

/**
 * A node's view, as the old word-types rule reads one (a copy of its viewOf) → { view } or { why, problem }. A store
 * that throws reading an LMDB reference is unreadable-json here, where the old rule's would throw.
 */
function viewOf(F, row) {
  const values = (Array.isArray(row.json) ? row.json : []).filter((v) => v !== null && v !== undefined);
  const hasOwn = row.own !== null && row.own !== undefined;
  if (!values.length && !hasOwn) return { why: 'no-json', problem: 'it has no json tag, and no sections kept beside it' };
  if (values.length > 1) return { why: 'unreadable-json', problem: `it has ${values.length} json tags that differ, and which one counts isn't guessed` };
  let base = {};
  if (values.length) {
    let got;
    try { got = F.readJson(values[0]); } catch (e) { return { why: 'unreadable-json', problem: `its json tag's store failed to read it (${String((e && e.message) || e).slice(0, 200)})` }; }
    if (got.problem) return { why: 'unreadable-json', problem: got.problem };
    if (!isObject(got.json)) return { why: 'unreadable-json', problem: "its JSON isn't an object" };
    base = got.json;
  }
  if (!hasOwn) return { view: base };
  const own = F.ownSectionsOf(row.own);
  if (own.problem) return { why: 'unreadable-json', problem: own.problem };
  return { view: own.sections ? F.overlaySections(base, own.sections) : base };
}

// ── the way on (Decision 5) ──
const WHY = "rules check-brain only reports. Which element a value means is the owner's to say.";
const BY_NODE = Object.freeze({
  firmware: "It is one of firmware's own nodes: its JSON is firmware's, and graph update-node refuses it (firmware-node). If it was edited since it was installed, lifecycle seed-firmware with --take naming it writes it again as its file says, where a plain run keeps it as it is; a value its file holds waits for a firmware release.",
  own: "It is this instance's own node: give the field a reference with graph update-node --fields.",
  beside: "This instance's section for the concept is kept beside the node, and the value is read from it: graph update-node --fields changes that section.",
  imported: "It is a person node or a placeholder the import made, whose JSON graph update-node refuses (person-node, placeholder-node): graph add-to-concept with --fields gives it this instance's section for the concept, kept beside it and read over its JSON, which graph update-node --fields then changes; or take the link out with graph unenumerate.",
  theirs: "Its JSON is in its author's letter, which graph update-node refuses to change: its author's next letter can mend it, or take the link out with graph unenumerate.",
});
/** A sentence for each reason, in the order a way on gives them. */
const BY_REASON = Object.freeze([
  ['not-a-reference', 'A value names an element as tapestry:<tapestryKey>, the key in lower case: graph resolve turns a name, slug or address into its key.'],
  ['names-no-node', 'A key that names no node on this instance: name one of the source\'s elements (graph list-elements on the source).'],
  ['not-in-source', 'A node the source doesn\'t hold: put it in the source with graph add-to-concept, or name one of its elements (graph list-elements on the source).'],
  ['not-counted', "A node that doesn't count from the owner's point of view: name an element of the source that does."],
  ['not-a-source-value', 'A value no element of the source gives, at the link\'s sourcePath, as its slug or as its name: give one an element gives (graph list-elements on the source), or add an element that gives it there with graph create-element or graph add-to-concept.'],
]);

/**
 * The node's sentence, by the first that fits: the concept's section kept beside the node, whatever the node (the view
 * reads the concept's section from there, and graph update-node changes it for another author's node, a person node,
 * a placeholder or one of firmware's own); firmware's own; a person node or a placeholder; the instance's own; another's
 * letter.
 */
function byNode(Kc, row, node, oKey) {
  if (oKey && row.own !== null && row.own !== undefined) {
    const kept = fieldsOfJson().ownSectionsOf(row.own);
    if (kept.sections && Object.prototype.hasOwnProperty.call(kept.sections, oKey)) return BY_NODE.beside;
  }
  if (Kc.isFirmwareNode(node.address)) return BY_NODE.firmware;
  const labels = Array.isArray(row.labels) ? row.labels : [];
  const person = labels.includes('NostrUser');
  const placeholder = scope().isBarePlaceholder({
    labels,
    created_at: row.createdAt,
    name: row.rawName,
    tapestryValue: row.tapestryValue,
    content: row.content,
    tagCount: row.tagCount,
  });
  if (person || placeholder) return BY_NODE.imported;
  if (node.own) return BY_NODE.own;
  return BY_NODE.theirs;
}

function wayOn(nodeSentence, reasons) {
  return [nodeSentence, ...BY_REASON.filter(([code]) => reasons.includes(code)).map(([, s]) => s)].join(' ');
}

// ── the rule ──
const self = {
  name: NAME,

  subjectOf(item) {
    return { kind: 'node', key: item.node };
  },

  async scan(read, scope, page) {
    if (isObject(scope) && scope.kind === 'node') return typeof scope.key === 'string' && scope.key ? K.pagedKeys([scope.key], page).map((node) => ({ node })) : [];
    const listed = await enumeratedConcepts(read);
    let keys = [];
    if (!isObject(scope) || scope.kind === 'graph') {
      keys = listed.length ? await elementsOf(read, listed, page, true) : [];
    } else if (scope.kind === 'concept' && listed.includes(scope.key)) {
      keys = await elementsOf(read, [scope.key], null, false);
    }
    return K.pagedKeys(keys, page).map((node) => ({ node }));
  },

  /** What the scan leaves out, over the graph: [{ why: 'no-key', count }]; nothing over another scope. */
  async countLeftOut(read, scope) {
    if (!scope || scope.kind !== 'graph') return [];
    const listed = await enumeratedConcepts(read);
    if (!listed.length) return [];
    const rows = await read(NO_KEY(concepts().rel()), { concepts: listed });
    return [{ why: 'no-key', count: rows.length ? Number(rows[0].count) || 0 : 0 }];
  },

  async violations(items, read) {
    const list = (Array.isArray(items) ? items : []).filter((i) => isObject(i) && typeof i.node === 'string' && i.node);
    const itemOf = new Map();
    for (const i of list) if (!itemOf.has(i.node)) itemOf.set(i.node, i);
    const keys = [...itemOf.keys()].sort(byText);
    if (!keys.length) return [];
    const E = enumerations();
    const F = fieldsOfJson();
    const Kc = concepts();
    const R = reads();
    const T = Kc.rel();
    // 1. The concepts with an enumerated field; none, nothing to judge.
    const listed = await enumeratedConcepts(read);
    if (!listed.length) return [];
    // 2. Keys more than one node holds: not judged.
    const out = [];
    const shared = await K.sharedKeys(read, keys);
    for (const key of keys) if (shared.has(key)) out.push({ item: itemOf.get(key), unjudged: true, code: 'key-shared' });
    const rest = keys.filter((k) => !shared.has(k));
    if (!rest.length) return out;
    // 3. The enumerated concepts that reach each node.
    const reaching = new Map();
    for (const r of await read(REACHING(T), { keys: rest, concepts: listed })) {
      if (typeof r.key !== 'string' || typeof r.concept !== 'string') continue;
      if (!reaching.has(r.key)) reaching.set(r.key, new Set());
      reaching.get(r.key).add(r.concept);
    }
    // 4. Their fields of both forms, the guard's own first reads, two a concept.
    const fields = new Map();
    const schemaFields = new Map();
    for (const c of [...new Set([...reaching.values()].flatMap((s) => [...s]))].sort(byText)) {
      fields.set(c, await E.enumeratedFieldsOf(read, c));
      schemaFields.set(c, await E.schemaFieldsOf(read, c));
    }
    const fieldsAt = (key) => [...(reaching.get(key) || [])].filter((c) => fields.get(c).length || schemaFields.get(c).length).sort(byText);
    const judged = rest.filter((k) => fieldsAt(k).length);
    if (!judged.length) return out;
    // 5. The owner's point of view; 6. the nodes' JSON.
    const pov = await R.resolvePov(read, 'owner');
    const rows = new Map((await read(NODES(R.nodeColumns('n')), { keys: judged })).filter((r) => typeof r.key === 'string').map((r) => [r.key, r]));
    const own = R.ownKeys();
    const nodes = new Map();
    const checks = [];
    for (const key of judged) {
      const row = rows.get(key);
      if (!row) continue;
      const item = itemOf.get(key);
      const node = R.nodeOf(row, own);
      nodes.set(key, { item, node, row });
      const v = viewOf(F, row);
      if (v.why) {
        out.push({ item, unjudged: true, code: v.why, message: `${node.name ? `"${node.name}" (${key})` : key} can't be judged: ${v.problem}` });
        continue;
      }
      for (const c of fieldsAt(key)) checks.push({ concept: c, json: v.view, node: key });
    }
    if (!checks.length) return out;
    // 7. The guard's check: the headers, then every reference, one read each.
    const headers = new Map();
    const found = await E.check(read, checks, { fields, schemaFields, pov, headers, codes: true });
    // One finding for each node, concept and field: a field judged at two supersets gives one, naming both, each source
    // once with its message.
    const merged = new Map();
    for (const f of found) {
      const id = `${f.item.node}\u0000${f.concept}\u0000${f.field}`;
      if (!merged.has(id)) merged.set(id, { node: f.item.node, concept: f.concept, field: f.field, values: [], reasons: [], sources: [] });
      const m = merged.get(id);
      (f.values || []).forEach((x, n) => {
        if (!m.values.some((y) => same(x, y))) m.values.push(x);
        const r = (f.reasons || [])[n];
        if (r && !m.reasons.includes(r)) m.reasons.push(r);
      });
      if (!m.sources.some((s) => s.source.superset === f.source.superset && s.source.concept === f.source.concept)) m.sources.push({ source: f.source, message: f.message });
    }
    const ta = Kc.assistant();
    const conceptOf = (key) => {
      const h = headers.get(key) || { key };
      return { tapestryKey: key, name: text(h.name), address: text(h.uuid), own: !!ta && text(h.author) === ta, firmware: Kc.isFirmware(h.uuid) };
    };
    for (const m of [...merged.values()].sort((a, b) => byText(a.node, b.node) || byText(a.concept, b.concept) || byText(a.field, b.field))) {
      const { item, node, row } = nodes.get(m.node);
      const sources = m.sources.sort((a, b) => byText(a.source.superset, b.source.superset));
      const h = headers.get(m.concept);
      out.push({
        item,
        code: 'value-not-allowed',
        message: sources.map((s) => s.message).join(' '),
        node,
        concepts: [conceptOf(m.concept)],
        key: m.field,
        values: m.values,
        reasons: m.reasons,
        fix: null,
        choice: { why: WHY, wayOn: wayOn(byNode(Kc, row, node, h && h.oKey), m.reasons) },
      });
    }
    return out;
  },

  /** Null over the graph, a concept or a node; else why not. */
  async canRun(read, scope) {
    if (scope && ['graph', 'concept', 'node'].includes(scope.kind)) return null;
    return 'it lists the whole graph, a concept or a node, so it runs only with one of those scopes';
  },
};

module.exports = self;
