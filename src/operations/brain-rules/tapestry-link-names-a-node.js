'use strict';
/**
 * tapestry-link-names-a-node, the kept entry "Every tapestry: link in a node's text names a node in this graph" (story
 * graph-operations-first-slice #63, ADR graph-operations-first-slice/0063; the rule is docs/GRAPH_RULES.md section 9,
 * ADR graph-rules/0002). It only reports. Nothing here requires the old rulebook or catalog/rules/.
 *
 * Its items are { node }, by tapestryKey. scan(read, scope, page): over the graph, every keyed TapestryNode, tags and
 * change entries aside, a page at a time from the key's index (LISTED); over a concept, its header and the nodes its
 * class thread reaches by HAS_ELEMENT, at most 12 sets down (IN_CONCEPT); over a node, that node, with no read.
 *
 * violations(items, read) reads each node (NODES); a key two nodes share is key-shared. What is read (Decision 2): for
 * a node of the instance's own by _nodes.js's factsOf, its JSON as the writes keep it (its json tag, TAGS, with the
 * sections kept beside it laid over); for any other node, the sections kept beside it alone. Every string at any
 * depth is markdown; a string that is lmdb:<key> whole is read from the store. Only a string that holds tapestry: is
 * parsed, with src/lib/markdownLinks.js's findLinks. A link whose destination, as written, starts with tapestry: is
 * judged: dead when the rest isn't a key in the graph's form, or when no TapestryNode but a tag or a change entry has
 * it (FOUND, 1,000 keys a read). One dead-link finding a node, naming each field and its dead keys; the way on reads
 * the node's concepts as graph update-node reads them, for the nodes with a finding only. A node whose markdown can't
 * be read is unreadable-json. countLeftOut counts no-key over the graph, once a check. Opens nothing at load.
 */

const NAME = 'tapestry-link-names-a-node';
const { KEY_BODY_LOWER } = require('../../lib/tapestry-key-shape');
const K = require('./_keys');
const { DEPTH } = require('./_rho');
const { barePlaceholderCypher } = require('../catalog/export/_scope');

const TAPESTRY = 'tapestry:';
const LMDB = 'lmdb:';
/** A key in the graph's form, as export nostr's rewrite and the enumeration guard read one. */
const KEY_FORM = new RegExp(`^${KEY_BODY_LOWER}$`);
/** The keys looked up in one read. */
const LOOKUP = 1000;
/** The links a finding's message names; the rest are counted. */
const NAMED = 20;

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

const concepts = () => require('../catalog/graph/_concepts');
const elements = () => require('../catalog/graph/_elements');
const nodes = () => require('../catalog/graph/_nodes');
const fieldsOfJson = () => require('../catalog/graph/_fields');
const reads = () => require('../reads');
const links = () => require('../../lib/markdownLinks');
const resolve = () => require('../../lib/tapestry-resolve');

const EXEMPT = (v) => `NOT ${v}:GraphChange AND NOT ${v}:NostrEventTag`;
/** A key the scan lists, as R1 reads one (ADR 0059 Decision 2): text other than '' and '{}'. */
const KEYED = "coalesce(n.tapestryKey > '' AND n.tapestryKey <> '{}', false)";

// ── reads ──
/** Over the graph, a page of keyed TapestryNodes, from the key's index: the filter comes before the LIMIT. */
const LISTED = (where, tail) => `MATCH (n:TapestryNode)
  WHERE ${where} AND n.tapestryKey <> '{}' AND ${EXEMPT('n')}
  RETURN DISTINCT n.tapestryKey AS key${tail}`;
/**
 * Over a concept, its header, and the nodes its class thread reaches by HAS_ELEMENT, the sets read down from its
 * superset, each once, at most DEPTH below it.
 */
const IN_CONCEPT = (T) => `MATCH (h:TapestryNode {tapestryKey: $concept})
  WHERE ${EXEMPT('h')}
  OPTIONAL MATCH (h)-[:${T.INIT}]->(:Superset)-[:${T.PROP}*0..${DEPTH}]->(s)
  WITH h, collect(DISTINCT s) AS sets
  UNWIND (CASE WHEN size(sets) = 0 THEN [null] ELSE sets END) AS s
  OPTIONAL MATCH (s)-[:${T.TERM}]->(e:TapestryNode)
  WHERE ${EXEMPT('e')}
  RETURN h.tapestryKey AS header, collect(DISTINCT e.tapestryKey) AS keys`;
/** The nodes of a page: who they are, and the sections kept beside them. A key two nodes hold answers two rows. */
const NODES = (columns) => `UNWIND $keys AS key
  MATCH (n:TapestryNode {tapestryKey: key})
  WHERE ${EXEMPT('n')}
  RETURN key, ${columns}, labels(n) AS labels, n.created_at AS createdAt, n.tapestryOwnSections AS own,
         n.tapestryValue AS tapestryValue, n.content AS content, COUNT { MATCH (n)-[:HAS_TAG]->(:NostrEventTag) } AS tagCount`;
/** The json tags of the instance's own nodes of a page. */
const TAGS = `UNWIND $keys AS key
  MATCH (n:TapestryNode {tapestryKey: key})-[:HAS_TAG]->(t:NostrEventTag)
  WHERE ${EXEMPT('n')} AND t.type = 'json'
  RETURN key, collect(DISTINCT t.value) AS json`;
/** Of the keys the links name, those a node holds: a TapestryNode, not a tag or a change entry. */
const FOUND = `UNWIND $keys AS key
  MATCH (n:TapestryNode {tapestryKey: key})
  WHERE ${EXEMPT('n')}
  RETURN DISTINCT key`;
/**
 * The nodes the scan can't list that hold something it would read: the instance's own by factsOf's test (no person
 * node, no placeholder, its author none or one of $own) with a json tag, or any node with sections kept beside it.
 */
const NO_KEY = `MATCH (n)
  WHERE ${EXEMPT('n')} AND NOT (n:TapestryNode AND ${KEYED})
    AND (n.tapestryOwnSections IS NOT NULL
      OR (NOT n:NostrUser AND NOT ${barePlaceholderCypher('n')}
        AND (n.pubkey IS NULL OR n.pubkey = '' OR n.pubkey IN $own)
        AND EXISTS { MATCH (n)-[:HAS_TAG]->(t:NostrEventTag) WHERE t.type = 'json' }))
  RETURN count(n) AS count`;

// ── reading a node's markdown (Decision 2) ──
class Unreadable extends Error {}

/** What the store holds for an lmdb: string; a store that throws, or holds nothing, makes the node unreadable. */
function stored(value, where) {
  let got;
  try { got = resolve().resolveValue(value); } catch (e) { throw new Unreadable(`${where} is an LMDB reference (${value}) the store failed to read (${String((e && e.message) || e).slice(0, 200)})`); }
  if (got === null || got === undefined) throw new Unreadable(`${where} is an LMDB reference (${value}) whose entry is missing`);
  return got;
}

/**
 * Each string of `value` that holds tapestry:, with its place → [{ path, text }], in the order they stand. A string
 * that is an lmdb: reference whole, lmdb: and a key in the store's form (a tapestryKey), is read from the store, once:
 * what it holds is text. Any other string, one that starts "lmdb: " among them, is text.
 */
function stringsOf(value, path, out, resolveRefs = true) {
  if (typeof value === 'string') {
    if (resolveRefs && value.startsWith(LMDB) && KEY_FORM.test(value.slice(LMDB.length))) {
      stringsOf(stored(value, path.length ? `its field ${path.join('.')}` : 'a field'), path, out, false);
    } else if (value.includes(TAPESTRY)) out.push({ path, text: value });
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => stringsOf(v, [...path, String(i)], out, resolveRefs));
  } else if (isObject(value)) {
    for (const k of Object.keys(value)) stringsOf(value[k], [...path, k], out, resolveRefs);
  }
  return out;
}

/**
 * What of a node is read → { base, sections } (either null), or throws Unreadable. `own`: its json tags, read as the
 * writes read one; any node: the sections kept beside it.
 */
function partsOf(F, row, tags, own) {
  let base = null;
  if (own) {
    const values = (Array.isArray(tags) ? tags : []).filter((v) => v !== null && v !== undefined);
    if (values.length > 1) throw new Unreadable(`it has ${values.length} json tags that differ, and which one counts isn't guessed`);
    if (values.length) {
      let got;
      try { got = F.readJson(values[0]); } catch (e) { throw new Unreadable(`its json tag's store failed to read it (${String((e && e.message) || e).slice(0, 200)})`); }
      if (got.problem) throw new Unreadable(got.problem);
      if (!isObject(got.json)) throw new Unreadable("its JSON isn't an object");
      base = got.json;
    }
  }
  let sections = null;
  if (row.own !== null && row.own !== undefined) {
    const kept = F.ownSectionsOf(row.own);
    if (kept.problem) throw new Unreadable(kept.problem);
    sections = kept.sections;
  }
  return { base, sections };
}

/** The strings of a node that hold tapestry:, each with its field and whether it is in a section kept beside it. */
function textsOf(F, { base, sections }) {
  const view = base ? (sections ? F.overlaySections(base, sections) : base) : (sections || {});
  return stringsOf(view, [], []).map((s) => ({ field: s.path.join('.'), beside: !!sections && s.path.length > 0 && has(sections, s.path[0]), text: s.text }));
}

/** Each tapestry: link of a text, by its key, each once, in order → [{ key, form }], form false for a key not in the graph's form. */
async function keysOf(text) {
  const out = [];
  for (const l of await links().findLinks(text)) {
    if (typeof l.destination !== 'string' || !l.destination.startsWith(TAPESTRY)) continue;
    const key = l.destination.slice(TAPESTRY.length);
    if (!out.some((k) => k.key === key)) out.push({ key, form: KEY_FORM.test(key) });
  }
  return out;
}

// ── the finding (Decisions 4 and 5) ──
const WHY = "rules check-brain only reports. Which node a link means, or whether it stays a link, is the owner's to say.";
const LAST = 'Point each link at a node that exists (graph resolve gives a node\'s key from its name), or make it plain text.';
const ELSEWHERE = Object.freeze({
  'concept-header': "It is a concept header, which graph update-node refuses (made-elsewhere): graph update-concept --description changes its description, in its JSON and its description tag, for a concept this instance's assistant wrote that isn't firmware's (not-own-concept, firmware-concept otherwise), and no graph operation changes its other text.",
  core: "It is one of a concept's core nodes, which graph update-node refuses (made-elsewhere): graph update-concept changes only the names it takes from its concept, and no graph operation changes its other text.",
  'json-schema': "It is a concept's JSON schema, which graph update-node refuses (made-elsewhere): graph update-property --description changes a property's description in it, and graph set-schema gives the concept a schema whole.",
  property: 'It is a property, which graph update-node refuses (made-elsewhere): graph update-property --description changes its description.',
  set: "It is a set, which graph update-node refuses (made-elsewhere), and no graph operation changes a set's text yet.",
  'graph-rule': 'It is a graph rule, which graph update-node refuses (made-elsewhere): its text is the rulebook\'s, and no graph operation changes it.',
});
const FIRMWARE = "It is one of firmware's own nodes, whose JSON no graph operation changes (graph update-node refuses it: firmware-node for an element, made-elsewhere for a concept header or another part of a concept): if it was edited since it was installed, lifecycle seed-firmware with --take naming it writes it again as its file says, where a plain run keeps it as it is; a link its file holds waits for a firmware release.";
const FIRMWARE_RULE = "It is one of firmware's graph rules, whose text the rulebook holds: graph update-node refuses it (made-elsewhere), and any run of lifecycle seed-firmware puts it back as the rulebook says; a link the rulebook holds waits for the rulebook to change.";
const NOT_AN_ELEMENT = "It is this instance's own node, but no concept's class thread reaches it but word's, so graph update-node refuses it (not-an-element): graph add-to-concept makes it an element first.";
const OWN = "It is this instance's own element: graph update-node --fields changes a field of the section of one of its concepts, with --concept when it has more than one; its word block changes only with its name.";
const BESIDE = "The links in a section marked kept beside are in this instance's own section for a concept, kept beside the node: graph update-node --fields, with --concept that section's concept, changes it while that concept's class thread reaches the node (not-its-concept otherwise: graph add-to-concept puts the node in it again).";
const BESIDE_NOT_AN_ELEMENT = "The links in a section marked kept beside are in this instance's own section for a concept, kept beside the node, but no concept's class thread reaches the node now but word's, so graph update-node refuses it (not-an-element): graph add-to-concept makes it an element of that concept again first.";

/** The way on: one sentence for the links in its JSON, one for those kept beside, then the last. */
function wayOf(node, labels, { json, beside }, its) {
  const sentences = [];
  const elsewhere = elements().changedElsewhere({ conceptUuids: its.uuids, labels, uuid: node.address });
  const elsewhereSay = elsewhere ? ELSEWHERE[elsewhere.slug] || ELSEWHERE.core : null;
  if (json) {
    if (concepts().isFirmwareNode(node.address)) sentences.push(elsewhere && elsewhere.slug === 'graph-rule' ? FIRMWARE_RULE : FIRMWARE);
    else if (elsewhereSay) sentences.push(elsewhereSay);
    else if (!its.judged) sentences.push(NOT_AN_ELEMENT);
    else sentences.push(OWN);
  }
  if (beside) {
    if (elsewhereSay && !sentences.includes(elsewhereSay)) sentences.push(elsewhereSay);
    else if (!elsewhereSay) sentences.push(its.judged ? BESIDE : BESIDE_NOT_AN_ELEMENT);
  }
  sentences.push(LAST);
  return sentences.join(' ');
}

function messageOf(label, dead) {
  const total = dead.reduce((n, f) => n + f.keys.length, 0);
  let left = NAMED;
  const parts = [];
  for (const f of dead) {
    if (left <= 0) break;
    const named = f.keys.slice(0, left);
    left -= named.length;
    const says = named.map((k) => `${TAPESTRY}${k.key}${k.form ? '' : ", which isn't a tapestryKey"}`);
    const list = says.length > 1 ? `${says.slice(0, -1).join(', ')} and ${says[says.length - 1]}` : says[0];
    parts.push(`${f.field || '(its JSON)'}${f.beside ? " (this instance's section kept beside it)" : ''} links to ${list}`);
  }
  const more = total > NAMED ? `; and ${total - NAMED} more` : '';
  return `The node ${label} has ${total === 1 ? 'a tapestry: link that names' : `${total} tapestry: links that name`} no node of this graph: ${parts.join('; ')}${more}.`;
}

// ── the rule ──
const self = {
  name: NAME,

  subjectOf(item) {
    return { kind: 'node', key: item.node };
  },

  async scan(read, scope, page) {
    if (isObject(scope) && scope.kind === 'node') return typeof scope.key === 'string' && scope.key ? K.pagedKeys([scope.key], page).map((node) => ({ node })) : [];
    if (isObject(scope) && scope.kind === 'concept') {
      if (typeof scope.key !== 'string' || !scope.key) return [];
      const rows = await read(IN_CONCEPT(concepts().rel()), { concept: scope.key });
      const keys = rows.flatMap((r) => [r.header, ...(Array.isArray(r.keys) ? r.keys : [])]).filter((k) => typeof k === 'string' && k && k !== '{}');
      return K.pagedKeys(keys, page).map((node) => ({ node }));
    }
    const { where, tail, params } = K.pageClauses('n.tapestryKey', page);
    const rows = await read(LISTED(where, tail), params);
    return K.pagedKeys(rows.map((r) => r.key), page).map((node) => ({ node }));
  },

  /** What the scan leaves out, over the graph: [{ why: 'no-key', count }]; nothing over another scope. */
  async countLeftOut(read, scope) {
    if (!scope || scope.kind !== 'graph') return [];
    const rows = await read(NO_KEY, { own: reads().ownKeys() });
    return [{ why: 'no-key', count: rows.length ? Number(rows[0].count) || 0 : 0 }];
  },

  async violations(items, read) {
    const list = (Array.isArray(items) ? items : []).filter((i) => isObject(i) && typeof i.node === 'string' && i.node);
    const itemOf = new Map();
    for (const i of list) if (!itemOf.has(i.node)) itemOf.set(i.node, i);
    const keys = [...itemOf.keys()].sort(byText);
    if (!keys.length) return [];
    const R = reads();
    const F = fieldsOfJson();
    const N = nodes();
    const out = [];
    // 1. The nodes; a key two nodes hold is key-shared.
    const rowsOf = new Map();
    for (const r of await read(NODES(R.nodeColumns('n')), { keys })) {
      if (typeof r.key !== 'string') continue;
      if (!rowsOf.has(r.key)) rowsOf.set(r.key, []);
      rowsOf.get(r.key).push(r);
    }
    const ownKeys = R.ownKeys();
    const judged = [];
    for (const key of keys) {
      const rows = rowsOf.get(key) || [];
      if (rows.length > 1) { out.push({ item: itemOf.get(key), unjudged: true, code: 'key-shared' }); continue; }
      if (!rows.length) continue;
      const row = rows[0];
      const facts = N.factsOf(key, {
        _labels: row.labels,
        uuid: row.address,
        name: row.name,
        tapestryValue: row.tapestryValue,
        content: row.content,
        pubkey: row.author,
        created_at: row.createdAt,
      }, Number(row.tagCount || 0));
      judged.push({ key, row, own: facts.own, node: R.nodeOf(row, ownKeys) });
    }
    // 2. The json tags of the instance's own.
    const ownOnes = judged.filter((j) => j.own).map((j) => j.key);
    const tagsOf = new Map();
    if (ownOnes.length) for (const r of await read(TAGS, { keys: ownOnes })) if (typeof r.key === 'string') tagsOf.set(r.key, r.json);
    // 3. Each node's links.
    const linked = [];
    for (const j of judged) {
      let texts;
      try {
        texts = textsOf(F, partsOf(F, j.row, tagsOf.get(j.key), j.own));
      } catch (e) {
        if (!(e instanceof Unreadable)) throw e;
        out.push({ item: itemOf.get(j.key), unjudged: true, code: 'unreadable-json', message: `${j.node.name ? `"${j.node.name}" (${j.key})` : j.key} can't be judged: ${e.message}` });
        continue;
      }
      const fields = [];
      for (const t of texts) {
        const ks = await keysOf(t.text);
        if (ks.length) fields.push({ field: t.field, beside: t.beside, keys: ks });
      }
      if (fields.length) linked.push({ ...j, fields });
    }
    if (!linked.length) return out;
    // 4. The keys in the graph's form, looked up LOOKUP at a time.
    const wanted = [...new Set(linked.flatMap((l) => l.fields.flatMap((f) => f.keys.filter((k) => k.form).map((k) => k.key))))].sort(byText);
    const found = new Set();
    for (let i = 0; i < wanted.length; i += LOOKUP) {
      for (const r of await read(FOUND, { keys: wanted.slice(i, i + LOOKUP) })) if (typeof r.key === 'string') found.add(r.key);
    }
    const deadOf = new Map();
    for (const l of linked) {
      const dead = l.fields.map((f) => ({ ...f, keys: f.keys.filter((k) => !k.form || !found.has(k.key)) })).filter((f) => f.keys.length);
      if (dead.length) deadOf.set(l.key, { ...l, dead });
    }
    if (!deadOf.size) return out;
    // 5. For the nodes with a finding, their concepts, as graph update-node reads them.
    const withFinding = [...deadOf.keys()];
    const conceptRows = await F.conceptsOfNodes(read, withFinding);
    const conceptKeys = [...new Set(conceptRows.map((r) => r.concept).filter((c) => typeof c === 'string'))].sort(byText);
    const headers = new Map((conceptKeys.length ? await concepts().headersByKey(read, conceptKeys) : []).map((h) => [h.key, h]));
    const reserved = elements().RESERVED_KEYS;
    for (const key of withFinding.sort(byText)) {
      const d = deadOf.get(key);
      const mine = [...new Set(conceptRows.filter((r) => r.key === key).map((r) => r.concept))].map((c) => headers.get(c)).filter(Boolean);
      const its = { uuids: mine.map((h) => h.uuid), judged: mine.some((h) => !reserved.includes(h.oKey)) };
      const labels = Array.isArray(d.row.labels) ? d.row.labels : [];
      const where = { json: d.dead.some((f) => !f.beside), beside: d.dead.some((f) => f.beside) };
      const label = d.node.name ? `"${d.node.name}" (${key})` : key;
      out.push({
        item: itemOf.get(key),
        code: 'dead-link',
        message: messageOf(label, d.dead),
        node: d.node,
        key: null,
        fix: null,
        choice: { why: WHY, wayOn: wayOf(d.node, labels, where, its) },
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
