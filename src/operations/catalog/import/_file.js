'use strict';
/**
 * import file's pure parts (story firmware-from-file #2; ADR firmware-from-file/0002 Decisions 2–8). Nothing here reads
 * the graph, opens anything or writes; file.js does, in its order of work.
 *
 *   parseFile(buffer)              the body as a document; throws bad-file or unknown-version (Decision 1)
 *   validate(doc)                  every way the file contradicts itself or the format → [problem in words] (Decision 3)
 *   substitutePubkey(doc, ta)      every {{ASSISTANT_PUBKEY}} as this instance's pubkey (Decision 2, step 3)
 *   recomputeAddresses(doc)        each derived d-tag under its parent's address here → Map(file address → address
 *                                  here), only the addresses that change (Decision 4)
 *   rewriteAddresses(doc, map)     each whole address in every string replaced by its new one, and each moved node's own
 *                                  d tag (Decision 2, step 5; Amendment 1, item 1)
 *   mintKeys(doc)                  a new tapestryKey for each node → Map(address → key) (Decision 2, step 6)
 *   substituteKeys(doc, keyOf)     each {{KEY:<address>}} as that node's key here
 *   plan(doc, here)                what the import does, given what the graph holds (file.js's look: the nodes at the
 *                                  file's addresses and its left-out links' far ends, the own ones' records, the
 *                                  relationships among them, the left-out links already here, and the nodes the
 *                                  tapestry here brings that the file no longer holds) → { reused, toCreate, toChange,
 *                                  unchanged, rels, relsRemoved, relsChanged, restores, dropped, reports } (Decisions 5,
 *                                  7 and 8; story #3's Approach: an own node already here is changed to the file's)
 *   findClashes(doc, context)      every own node of the file that clashes with a node belonging to another tapestry
 *                                  already in the graph — by address or by concept key (ADR firmware-from-file/0002
 *                                  Amendment 2); heldByAnotherTapestry(clashes) builds the refusal naming every clash
 *   recordHere(row)                an own node's labels, kept properties, integers and tags, as the graph holds them,
 *                                  in the file's terms; differences(node, record) → what differs: labels, properties, tags
 *   rebuildList(p, keyOf, { made, changed })  the nodes whose stored Tapestry JSON a real import rebuilds after its
 *                                  commit → [{ key, name }] (story firmware-from-file #4; ADR firmware-from-file/0003
 *                                  Decision 1)
 *   answerOf(doc, plan, extra)     the answer (Decision 8; ADR firmware-from-file/0003 Decision 4)
 *   tagRows(address, tags), nodeGroups, updateGroups, relGroups  what file.js's statements write (Decision 6)
 *
 * It reuses export's helpers (export/_file.js): mapStrings, sortKeys, KEEP_PROPERTIES and the report order.
 */

const crypto = require('crypto');
const { refusal } = require('../../refusal');
const X = require('../export/_file');

const NOTHING = 'Nothing was imported.';
const PUBKEY = X.PUBKEY_PLACEHOLDER;
const ADDRESS = /^(39998|39999):([0-9a-f]{64}|\{\{ASSISTANT_PUBKEY\}\}):(.+)$/;
const DERIVED = /^(.*)-([0-9a-f]{8})(~\d+)?$/;
const TYPE = /^[A-Z][A-Z0-9_]*$/;
/** {{KEY:<address>}}, the address possibly holding {{ASSISTANT_PUBKEY}} still. */
const KEY_PLACEHOLDER = /\{\{KEY:((?:[^{}]|\{\{ASSISTANT_PUBKEY\}\})*)\}\}/g;
/** A character that continues an address: a match followed by one is the front of a longer address. */
const ADDRESS_CHAR = '[A-Za-z0-9~_-]';
const MAX_PROBLEMS = 10;
const MAX_TAG = 6;

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const quote = (x) => { const s = JSON.stringify(String(x)); return s.length > 100 ? `${s.slice(0, 97)}…"` : s; };
const dOf = (address) => String(address).split(':').slice(2).join(':');
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const labels = () => require('../graph/_eventless').LABELS;

// ── reading the body (Decision 1) ──
function parseFile(buffer) {
  const bad = (why) => refusal('bad-file', `This isn't a tapestry file: ${why}. Send a file export file wrote, as it wrote it. ${NOTHING}`);
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(buffer); } catch { throw bad('it isn\'t UTF-8 text'); }
  if (!text.trim()) throw bad('it is empty');
  let doc;
  try { doc = JSON.parse(text.replace(/^﻿/, '')); } catch (e) { throw bad(`it isn't JSON (${e.message})`); }
  if (!isObject(doc)) throw bad(`it is a JSON ${Array.isArray(doc) ? 'list' : typeof doc}, not an object`);
  if (doc.format !== X.FORMAT) throw bad(`its format is ${doc.format === undefined ? 'missing' : quote(doc.format)}, not ${X.FORMAT}`);
  if (doc.formatVersion !== X.FORMAT_VERSION) {
    throw refusal('unknown-version', `This tapestry file is formatVersion ${JSON.stringify(doc.formatVersion)}; this instance reads formatVersion ${X.FORMAT_VERSION} (the number), alone. ${NOTHING}`);
  }
  return doc;
}

// ── validation (Decision 3) ──
function valueProblem(v) {
  const scalar = (x) => typeof x === 'string' || typeof x === 'boolean' || (typeof x === 'number' && Number.isFinite(x));
  if (scalar(v)) return null;
  if (Array.isArray(v)) return v.every(scalar) ? null : 'a list holding something other than text, numbers or true/false';
  return isObject(v) ? 'a map' : `${v === null ? 'null' : typeof v}`;
}

/** The problems with one record's properties and integers; `who` names the record, `keep` the keys it may have. */
function propertyProblems(rec, who, keep) {
  const out = [];
  if (!isObject(rec.properties)) return [`${who}: its properties aren't a map`];
  for (const [k, v] of Object.entries(rec.properties)) {
    if (keep && !keep.includes(k)) out.push(`${who}: the property ${quote(k)} isn't one a tapestry file keeps (${keep.join(', ')})`);
    const p = valueProblem(v);
    if (p) out.push(`${who}: the property ${quote(k)} holds ${p}`);
  }
  if (rec.integers !== undefined && !Array.isArray(rec.integers)) out.push(`${who}: its integers aren't a list`);
  for (const k of Array.isArray(rec.integers) ? rec.integers : []) {
    if (typeof k !== 'string' || !Object.prototype.hasOwnProperty.call(rec.properties, k)) out.push(`${who}: integers names ${quote(k)}, which isn't one of its properties`);
    else if (!Number.isSafeInteger(rec.properties[k])) out.push(`${who}: integers names ${quote(k)}, which holds ${JSON.stringify(rec.properties[k])}, not a whole number`);
  }
  return out;
}

/** The placeholders in a string that are neither {{ASSISTANT_PUBKEY}} nor {{KEY:<an address of the file>}}. */
function placeholderProblems(s, addresses) {
  const out = [];
  const rest = s.replace(KEY_PLACEHOLDER, (whole, address) => {
    if (!addresses.has(address)) out.push(`{{KEY:${address}}} names no node of the file`);
    return '';
  }).split(PUBKEY).join('');
  const other = rest.match(/\{\{[^]*?(\}\}|$)/g);
  if (other) for (const o of other) out.push(`${quote(o)} is no placeholder of the format`);
  return out;
}

function validate(doc) {
  const problems = [];
  const say = (p) => problems.push(p);
  if (!Array.isArray(doc.nodes)) return ['its nodes aren\'t a list'];
  if (!Array.isArray(doc.relationships)) return ['its relationships aren\'t a list'];
  if (doc.reports !== undefined && !Array.isArray(doc.reports)) say('its reports aren\'t a list');
  const addresses = new Set();
  const byAddress = new Map();
  doc.nodes.forEach((n, i) => {
    if (!isObject(n)) { say(`node ${i + 1} isn't a record`); return; }
    const who = typeof n.address === 'string' ? `The node ${n.address}` : `Node ${i + 1}`;
    const m = typeof n.address === 'string' ? ADDRESS.exec(n.address) : null;
    if (!m) say(`${who}: its address isn't <39998 or 39999>:<64 hex characters or {{ASSISTANT_PUBKEY}}>:<d-tag>`);
    else if (addresses.has(n.address)) say(`${who}: the file holds this address twice`);
    else if (n.kind !== Number(m[1])) say(`${who}: its kind is ${JSON.stringify(n.kind)}, and its address says ${m[1]}`);
    if (typeof n.address === 'string') { addresses.add(n.address); byAddress.set(n.address, n); }
    if (!Array.isArray(n.labels) || !n.labels.length) say(`${who}: it has no label`);
    else for (const l of n.labels) if (!labels().includes(l)) say(`${who}: the label ${quote(l)} isn't one the format allows (${labels().join(', ')})`);
    problems.push(...propertyProblems(n, who, X.KEEP_PROPERTIES));
    if (!Array.isArray(n.tags)) say(`${who}: its tags aren't a list`);
    else {
      for (const t of n.tags) {
        if (!Array.isArray(t) || !t.length || t.length > MAX_TAG || !t.every((x) => typeof x === 'string')) say(`${who}: the tag ${quote(JSON.stringify(t)).slice(0, 80)} isn't a list of one to ${MAX_TAG} strings`);
      }
    }
    if (n.dParent !== undefined && (typeof n.dParent !== 'string' || !ADDRESS.test(n.dParent))) say(`${who}: its dParent, ${quote(n.dParent)}, isn't an address`);
  });
  // Two concept headers by the same author in the same file with the same concept key contradict concept-slug-unique.
  problems.push(...duplicateConceptKeyProblems(doc));
  // A cycle among the parents.
  const inCycle = new Set();
  for (const start of byAddress.keys()) {
    const seen = [];
    let at = start;
    while (at && byAddress.has(at) && typeof byAddress.get(at).dParent === 'string' && !inCycle.has(at)) {
      if (seen.includes(at)) { for (const a of seen.slice(seen.indexOf(at))) inCycle.add(a); break; }
      seen.push(at);
      at = byAddress.get(at).dParent;
    }
  }
  if (inCycle.size) say(`The nodes ${[...inCycle].sort().join(', ')} name each other as dParent, a cycle`);
  doc.relationships.forEach((r, i) => {
    if (!isObject(r)) { say(`relationship ${i + 1} isn't a record`); return; }
    const who = `The relationship ${typeof r.type === 'string' ? r.type : '?'} from ${r.from} to ${r.to}`;
    if (typeof r.type !== 'string' || !TYPE.test(r.type)) say(`${who}: its type ${quote(r.type)} isn't upper-case letters, digits and _`);
    else if (r.type === 'HAS_TAG') say(`${who}: HAS_TAG isn't a relationship a file holds; tags travel in their node`);
    for (const end of ['from', 'to']) if (!addresses.has(r[end])) say(`${who}: its ${end}, ${quote(r[end])}, is no address of the file`);
    problems.push(...propertyProblems(r, who, null));
  });
  // The placeholders, in every string of the nodes and relationships.
  doc.nodes.forEach((n, i) => {
    if (!isObject(n)) return;
    const who = typeof n.address === 'string' ? `The node ${n.address}` : `Node ${i + 1}`;
    for (const s of X.stringsOf({ ...n, address: null })) for (const p of placeholderProblems(s, addresses)) say(`${who}: ${p}`);
  });
  doc.relationships.forEach((r) => {
    if (!isObject(r)) return;
    for (const s of X.stringsOf(r.properties)) for (const p of placeholderProblems(s, addresses)) say(`The relationship ${r.type} from ${r.from} to ${r.to}: ${p}`);
  });
  if (typeof doc.root !== 'string' || !addresses.has(doc.root)) say(`Its root, ${quote(doc.root)}, is no address of the file`);
  return problems;
}

/** The refusal bad-record, naming the first MAX_PROBLEMS problems. */
function badRecord(problems) {
  const shown = problems.slice(0, MAX_PROBLEMS);
  const more = problems.length - shown.length;
  return refusal('bad-record', `This tapestry file contradicts itself or the format, in ${problems.length} way${problems.length === 1 ? '' : 's'}: ${shown.join('; ')}${more ? `; and ${more} more` : ''}. ${NOTHING}`);
}

// ── the addresses (Decisions 2 and 4) ──
function substitutePubkey(doc, ta) {
  const { placeholders, ...rest } = doc;
  return { ...X.mapStrings(rest, (s) => s.split(PUBKEY).join(ta)), placeholders };
}

function recomputeAddresses(doc) {
  const { hash8 } = require('../../../lib/dtag');
  const byAddress = new Map(doc.nodes.map((n) => [n.address, n]));
  const memo = new Map();
  const here = (a) => {
    if (memo.has(a)) return memo.get(a);
    const n = byAddress.get(a);
    let out = a;
    const m = n && typeof n.dParent === 'string' ? DERIVED.exec(dOf(a)) : null;
    if (m) {
      const [kind, author] = a.split(':');
      out = `${kind}:${author}:${m[1]}-${hash8(here(n.dParent))}${m[3] || ''}`;
    }
    memo.set(a, out);
    return out;
  };
  const map = new Map();
  for (const n of doc.nodes) { const to = here(n.address); if (to !== n.address) map.set(n.address, to); }
  return map;
}

/** Each whole address of `map` in s replaced by its new one, never the front of a longer one. */
function rewriterOf(map) {
  if (!map.size) return (s) => s;
  const from = [...map.keys()].sort((a, b) => b.length - a.length).map(escape);
  const pattern = new RegExp(`(?:${from.join('|')})(?!${ADDRESS_CHAR})`, 'g');
  return (s) => s.replace(pattern, (whole) => map.get(whole));
}

function rewriteAddresses(doc, map) {
  const rewrite = rewriterOf(map);
  const { placeholders, ...rest } = doc;
  const out = { ...X.mapStrings(rest, rewrite), placeholders };
  // A node's d tag holds its bare d-tag, which follows its address (Amendment 1, item 1).
  const dMoved = new Map([...map].map(([a, b]) => [a, [dOf(a), dOf(b)]]));
  out.nodes = out.nodes.map((n, i) => {
    const moved = dMoved.get(doc.nodes[i].address);
    if (!moved) return n;
    return { ...n, tags: n.tags.map((t) => (t[0] === 'd' && t[1] === moved[0] ? ['d', moved[1], ...t.slice(2)] : t)) };
  });
  return out;
}

// ── the keys (Decision 2, step 6) ──
function mintKeys(doc) {
  return new Map(doc.nodes.map((n) => [n.address, crypto.randomUUID()]));
}

function substituteKeys(doc, keyOf) {
  const { placeholders, ...rest } = doc;
  return {
    ...X.mapStrings(rest, (s) => s.replace(KEY_PLACEHOLDER, (whole, address) => (keyOf.has(address) ? keyOf.get(address) : whole))),
    placeholders,
  };
}

// ── the plan (Decisions 5, 7 and 8) ──
const nameOf = (n) => {
  const p = n.properties || {};
  const tag = (n.tags || []).find((t) => t[0] === 'name');
  return (typeof p.name === 'string' && p.name) || (typeof p.tapestryValue === 'string' && p.tapestryValue) || (tag && tag[1]) || null;
};
const authorOf = (address) => String(address).split(':')[1];

const relId = (from, type, to) => `${from} ${type} ${to}`;

/** A file record's labels, properties, integers and tags in the terms recordHere gives: sorted, tags as written. */
function recordOfFile(n) {
  return {
    labels: [...n.labels].sort(),
    properties: X.sortKeys(n.properties || {}),
    integers: [...(Array.isArray(n.integers) ? n.integers : [])].sort(),
    tags: X.sortTags(X.withoutGraphContext(tagRows(n.address, n.tags).map(X.tagArray))),
  };
}

/**
 * An own node already here, from file.js's read of it ({ address, kind, labels, props: [{ k, v, int }], tags: [rows] }),
 * as export's nodeRecord reads one: its portable labels, kept properties and their integers, and its tags with a json
 * tag's graphContext set aside (local by definition, BIBLE §21; no file carries one).
 */
function recordHere(row) {
  const { record } = X.nodeRecord({ address: row.address, kind: row.kind, labels: row.labels || [], props: row.props || [], tags: (row.tags || []).map(X.tagArray) });
  return { labels: record.labels, properties: record.properties, integers: record.integers, tags: record.tags };
}

/** What differs between a file record and the node here: any of 'labels', 'properties' and 'tags'. */
function differences(n, here) {
  const want = recordOfFile(n);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const what = [];
  if (!here || !same(want.labels, here.labels)) what.push('labels');
  if (!here || !same(want.properties, here.properties) || !same(want.integers, here.integers)) what.push('properties');
  if (!here || !same(want.tags, here.tags)) what.push('tags');
  return what;
}

/**
 * Whether the file's node and the one here differ only in their `n` tags, which name the sets the node is an element of.
 * graph add-to-concept writes one on the element, and the HAS_ELEMENT link from the set says the same: so a file that
 * puts a node it doesn't own in a set of its own brings the link, and the node stays as it is here.
 */
function differsOnlyInSetTags(n, here) {
  if (!here) return false;
  const withoutSets = (rec) => ({ ...rec, tags: rec.tags.filter((t) => t[0] !== 'n') });
  const [want, have] = [withoutSets(recordOfFile(n)), withoutSets(here)];
  return ['labels', 'properties', 'integers', 'tags'].every((k) => JSON.stringify(want[k]) === JSON.stringify(have[k]));
}

/**
 * here: what file.js read of the graph —
 *   existing       Map(address → { key, name }) for the file's addresses and its left-out links' far ends held here
 *   records        Map(address → recordHere) for each own node of the file held here
 *   rels           [{ from, type, to, properties, integers }] by address, the relationships among the file's nodes here
 *   present        Set(relId) of the file's left-out links that are here already, by address
 *   dropped        [{ address, key, name }] the nodes the tapestry here brings that the file doesn't hold
 *   fileAddressOf  Map(address here → the node's address as the file writes it)
 */
function plan(doc, { ta, existing, records = new Map(), rels: relsHere = [], present = new Set(), dropped = [], fileAddressOf = new Map(), fileOwnNodes = null }) {
  const reused = [];
  const toCreate = [];
  const toChange = [];
  const unchanged = [];
  for (const n of doc.nodes) {
    const held = existing.get(n.address);
    if (!held) { toCreate.push(n); continue; }
    if (authorOf(n.address) !== ta) { reused.push({ node: n, key: held.key, name: held.name }); continue; }
    const what = differences(n, records.get(n.address));
    const setTagsOnly = what.length > 0 && differsOnlyInSetTags(n, records.get(n.address));
    if (what.length && !(setTagsOnly && fileOwnNodes && !fileOwnNodes.has(n.address))) toChange.push({ node: n, key: held.key, name: nameOf(n) || held.name, what, setTagsOnly });
    else unchanged.push({ node: n, key: held.key });
  }
  // The relationships (story #3's Approach): between two nodes held here, of which at least one is this instance's own,
  // exactly the file's — the missing added, those the file doesn't have removed, the rest given the file's properties.
  // Between two of another author's, a missing one is added and nothing else is touched; to a node made now, added.
  const held = new Set([...toChange, ...unchanged, ...reused].map((x) => x.node.address));
  const ownHeld = new Set([...toChange, ...unchanged].map((x) => x.node.address));
  const here = new Map();
  for (const r of relsHere) here.set(relId(r.from, r.type, r.to), r);
  const inFile = new Set();
  const rels = [];
  const relsChanged = [];
  for (const r of doc.relationships) {
    if (!held.has(r.from) || !held.has(r.to)) { rels.push(r); continue; }
    const id = relId(r.from, r.type, r.to);
    if (inFile.has(id)) continue;
    inFile.add(id);
    const h = here.get(id);
    if (!h) rels.push(r);
    else if (JSON.stringify(X.sortKeys(r.properties || {})) !== JSON.stringify(X.sortKeys(h.properties || {}))
      || JSON.stringify([...(r.integers || [])].sort()) !== JSON.stringify([...(h.integers || [])].sort())) relsChanged.push(r);
  }
  const relsRemoved = [...here.values()].filter((r) => !inFile.has(relId(r.from, r.type, r.to)) && (ownHeld.has(r.from) || ownHeld.has(r.to)));

  const made = new Set(toCreate.map((n) => n.address));
  const reports = [];
  const restores = [];
  const nameAt = new Map(doc.nodes.map((n) => [n.address, nameOf(n)]));
  for (const r of Array.isArray(doc.reports) ? doc.reports : []) {
    if (!isObject(r)) continue;
    const fileNode = fileAddressOf.get(r.node);
    const at = { node: r.node, name: r.name || nameAt.get(r.node) || null, ...(fileNode && fileNode !== r.node ? { fileNode } : {}) };
    if (r.report === 'unresolved-key-link') reports.push(r);
    else if (r.report === 'encoded-key') reports.push({ ...r, words: `${r.entity} encodes the exporting instance's assistant key, which the file doesn't rewrite: here it names that instance, not this one.` });
    else if (r.report === 'left-out-link') {
      const link = { ...at, direction: r.direction === 'in' ? 'in' : 'out', type: r.type, other: r.other, otherName: r.otherName || null };
      const otherHere = typeof r.other === 'string' && ADDRESS.test(r.other) ? existing.get(r.other) : null;
      let why = typeof r.other !== 'string' || !ADDRESS.test(r.other)
        ? 'its other end is named by a key of the exporting instance, not an address'
        : !otherHere || made.has(r.other) ? 'this instance holds no node at its other end'
          : typeof otherHere.key !== 'string' ? 'the node at its other end here has no tapestryKey (lifecycle migrate gives it one)' : null;
      const validType = typeof r.type === 'string' && TYPE.test(r.type) && r.type !== 'HAS_TAG';
      const [from, to] = link.direction === 'in' ? [r.other, r.node] : [r.node, r.other];
      if (!why && validType && present.has(relId(from, r.type, to))) continue; // here already: nothing to restore
      if (!why && fileOwnNodes && !fileOwnNodes.has(r.node) && !fileOwnNodes.has(r.other)) {
        why = 'both ends belong to something else here';
      }
      const ok = !why && validType;
      if (ok) {
        restores.push({ ...link, otherKey: otherHere.key });
        reports.push({ report: 'link-restored', ...link, words: `The link the file left out, ${describe(link)}, is restored: this instance holds its other end.` });
      } else {
        reports.push({ report: 'link-not-restored', ...link, reason: why || 'its type isn\'t one a relationship may have', words: `The link the file left out, ${describe(link)}, isn't restored: ${why || 'its type isn\'t one a relationship may have'}.` });
      }
    }
  }
  for (const x of reused) {
    reports.push({ report: 'already-here-reused', node: x.node.address, name: x.name || nameOf(x.node), key: x.key, words: 'Another author\'s node that this instance already holds: the import links to the copy here, and makes no second one.' });
  }
  for (const n of toCreate) {
    if (authorOf(n.address) !== ta) {
      reports.push({ report: 'other-author', node: n.address, name: nameOf(n), author: authorOf(n.address), words: 'This node is another author\'s, imported as it is in the file, with its author.' });
    }
  }
  for (const d of dropped) {
    reports.push({ report: 'no-longer-in-file', node: d.address, name: d.name || null, key: d.key, words: 'This tapestry, as this instance holds it, brings this node, and the file no longer does. The import keeps it as it is; delete it yourself if it should go.' });
  }
  const sorted = [...reports].sort((a, b) => {
    const c = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
    return c(a.report, b.report) || c(String(a.node || ''), String(b.node || '')) || c(JSON.stringify(a), JSON.stringify(b));
  });
  return { reused, toCreate, toChange, unchanged, rels, relsRemoved, relsChanged, restores, dropped, reports: sorted };
}

function describe(link) {
  const node = link.name ? `"${link.name}"` : link.node;
  const other = link.otherName ? `"${link.otherName}"` : link.other;
  return link.direction === 'in' ? `${other} ${link.type} ${node}` : `${node} ${link.type} ${other}`;
}

/** The refusal already-here: nodes that arrived at the file's addresses after the import read the graph (up to fifty). */
function alreadyHere(arrived) {
  const shown = arrived.slice(0, 50).map((o) => `${o.address} (key ${o.key}${o.name ? `, "${o.name}"` : ''})`);
  const more = arrived.length - shown.length;
  return refusal('already-here', `${arrived.length === 1 ? 'A node' : `${arrived.length} nodes`} arrived at ${arrived.length === 1 ? 'an address' : 'addresses'} of this file after the import read the graph and before it wrote: ${shown.join('; ')}${more ? `; and ${more} more` : ''}. Import the file again to see what it would change now. ${NOTHING}`);
}

// ── tapestry clash detection (ADR firmware-from-file/0002 Amendment 2) ──
const isConceptHeader = (n) => Array.isArray(n.labels) && (n.labels.includes('ConceptHeader') || n.labels.includes('ListHeader'));

/** A file ConceptHeader's concept key (oKeys.singular, else derived from singular name), matching _concepts.derivedOf. */
function conceptKeyOfNode(n) {
  if (!n || !isConceptHeader(n)) return null;
  const tags = Array.isArray(n.tags) ? n.tags : [];
  const jsonTag = tags.find((t) => t[0] === 'json');
  let json = null;
  if (jsonTag && typeof jsonTag[1] === 'string') {
    try { const parsed = JSON.parse(jsonTag[1]); if (isObject(parsed)) json = parsed; } catch { json = null; }
  }
  const namesTag = tags.find((t) => t[0] === 'names');
  const slugTag = tags.find((t) => t[0] === 'slug');
  const ch = json && isObject(json.conceptHeader) ? json.conceptHeader : {};
  const singular = (namesTag && namesTag[1]) || (isObject(ch.oNames) && ch.oNames.singular) || nameOf(n) || '';
  const { derivedOf } = require('../graph/_concepts');
  return derivedOf(json, singular, slugTag && slugTag[1]).oKey || null;
}

/**
 * Problems for concept headers in `doc` that share both author and concept key (distinct authors may share a concept
 * key in one file). Run during `validate(doc)` and again after pubkey substitution and address rewriting.
 */
function duplicateConceptKeyProblems(doc) {
  const byAuthorAndKey = new Map();
  for (const n of Array.isArray(doc.nodes) ? doc.nodes : []) {
    if (!isObject(n) || typeof n.address !== 'string') continue;
    const ck = conceptKeyOfNode(n);
    if (!ck) continue;
    const author = String(authorOf(n.address) || '').toLowerCase();
    const bucket = `${author}\u0000${ck}`;
    if (!byAuthorAndKey.has(bucket)) byAuthorAndKey.set(bucket, { ck, addrs: [] });
    byAuthorAndKey.get(bucket).addrs.push(n.address);
  }
  const out = [];
  for (const { ck, addrs } of byAuthorAndKey.values()) {
    const uniqueAddrs = [...new Set(addrs)].sort();
    if (uniqueAddrs.length > 1) {
      out.push(`Two or more concept headers by the same author in this file share the concept key ${quote(ck)}: ${uniqueAddrs.join(', ')}`);
    }
  }
  return out;
}

/**
 * Whether an incoming own ConceptHeader `n` (with concept key `ck`) would introduce a concept key here: true when
 * the file would create the node, fill a bare placeholder, or give an existing node a different concept key; false
 * when an existing live ConceptHeader at the same address already holds that exact concept key.
 */
function shouldCheckConceptKey(n, existing, conceptByAddr, ck) {
  if (!ck) return false;
  const held = existing.get(n.address);
  if (!held || held.placeholder) return true;
  const existingHeader = conceptByAddr.get(n.address);
  return !existingHeader || existingHeader.oKey !== ck;
}

/**
 * Every own node of `doc` that clashes with a node belonging to another tapestry, installed firmware, or no tapestry
 * already in the graph:
 *   1. An own node of `doc` at a seeded firmware address (`firmwareNodes.has(n.address)`) that is missing here or
 *      only a bare placeholder is refused (`firmware: true`, `existingTapestry: null`), as is any change to a live
 *      seeded firmware node.
 *   2. An own node of `doc` whose address is held in the graph, would actually change (`wouldChange.has(n.address)`),
 *      is not in `ownedByRoot`, and is not a bare placeholder (`held.placeholder`):
 *        - if one or more rival winning tapestries hold it (`rivalHoldersOf(n.address)`), each is listed
 *          (`existingTapestry`);
 *        - if no tapestry holds it (including hand-made nodes and seeded firmware nodes), it is protected as a
 *          standalone own node (`existingTapestry: null`, "belongs to no tapestry" or "part of the installed
 *          firmware").
 *      A node that would not change is never an address clash (so a layered tapestry carrying its base unchanged passes).
 *   3. An own ConceptHeader of `doc` whose concept key matches an existing own live ConceptHeader at a different
 *      address not in `ownedByRoot` (treatise 8.51, rule concept-slug-unique), whether that existing concept belongs
 *      to another own tapestry (`existingTapestry`) or to no tapestry (`existingTapestry: null`).
 *   4. Ownership-transfer claims computed by `import/_ownership.js` (`claims`).
 * Returns clashes sorted deterministically by address, reason, existingTapestry.address, incomingAddress.
 */
function findClashes(doc, {
  ta,
  existing,
  wouldChange = new Set(),
  ownedByRoot = new Set(),
  firmwareNodes = new Set(),
  rivalHoldersOf = () => [],
  claims = [],
  existingConcepts = [],
}) {
  const rootNode = doc.nodes.find((n) => n.address === doc.root);
  const incomingTapestry = { address: doc.root, name: rootNode ? nameOf(rootNode) : null };
  const conceptByAddr = new Map();
  const conceptsByKey = new Map();
  for (const c of existingConcepts) {
    if (c.uuid && !conceptByAddr.has(c.uuid)) conceptByAddr.set(c.uuid, c);
    if (c.oKey) {
      if (!conceptsByKey.has(c.oKey)) conceptsByKey.set(c.oKey, []);
      conceptsByKey.get(c.oKey).push(c);
    }
  }
  const claimByKey = new Map();
  for (const cl of claims) {
    const k = `${cl.address}\u0000${cl.holder.address}`;
    if (!claimByKey.has(k)) claimByKey.set(k, cl);
  }

  const clashes = [];
  const seen = new Set();
  const push = (c) => {
    const holderAddr = c.existingTapestry ? c.existingTapestry.address : '';
    const id = `${c.address}\u0000${c.reason}\u0000${holderAddr}\u0000${c.incomingAddress || ''}`;
    if (seen.has(id)) return;
    seen.add(id);
    clashes.push(c);
  };

  for (const n of doc.nodes) {
    if (authorOf(n.address) !== ta) continue;
    const held = existing.get(n.address);
    if (firmwareNodes.has(n.address) && (!held || held.placeholder)) {
      const ec = conceptByAddr.get(n.address);
      const ck = (ec && ec.oKey) || conceptKeyOfNode(n);
      push({
        address: n.address,
        key: (held && held.key) || null,
        name: (held && held.name) || nameOf(n) || null,
        ...(ck ? { conceptKey: ck } : {}),
        reason: 'address',
        firmware: true,
        existingTapestry: null,
        incomingTapestry,
      });
    }
    if (held && wouldChange.has(n.address) && !ownedByRoot.has(n.address) && !held.placeholder) {
      const ec = conceptByAddr.get(n.address);
      const ck = (ec && ec.oKey) || conceptKeyOfNode(n);
      if (firmwareNodes.has(n.address)) {
        push({
          address: n.address,
          key: held.key || null,
          name: held.name || nameOf(n) || null,
          ...(ck ? { conceptKey: ck } : {}),
          reason: 'address',
          firmware: true,
          existingTapestry: null,
          incomingTapestry,
        });
      } else {
        const holders = rivalHoldersOf(n.address);
        if (holders.length) {
          for (const t of holders) {
            const cl = claimByKey.get(`${n.address}\u0000${t.address}`);
            push({
              address: n.address,
              key: held.key || null,
              name: held.name || nameOf(n) || null,
              ...(ck ? { conceptKey: ck } : {}),
              reason: 'address',
              ...(cl ? { claim: true, why: cl.why, conceptOwner: cl.conceptOwner } : {}),
              existingTapestry: { address: t.address, key: t.key, name: t.name },
              incomingTapestry,
            });
          }
        } else {
          push({
            address: n.address,
            key: held.key || null,
            name: held.name || nameOf(n) || null,
            ...(ck ? { conceptKey: ck } : {}),
            reason: 'address',
            existingTapestry: null,
            incomingTapestry,
          });
        }
      }
    }
    if (isConceptHeader(n)) {
      const ck = conceptKeyOfNode(n);
      if (!shouldCheckConceptKey(n, existing, conceptByAddr, ck)) continue;
      for (const ec of conceptsByKey.get(ck) || []) {
        if (!ec.uuid || ec.uuid === n.address || ownedByRoot.has(ec.uuid)) continue;
        if (firmwareNodes.has(ec.uuid)) {
          push({
            address: ec.uuid,
            incomingAddress: n.address,
            key: ec.key || null,
            name: (ec.names && ec.names.singular) || ec.name || nameOf(n) || null,
            conceptKey: ck,
            reason: 'concept-key',
            firmware: true,
            existingTapestry: null,
            incomingTapestry,
          });
        } else {
          const holders = rivalHoldersOf(ec.uuid);
          if (holders.length) {
            for (const t of holders) {
              push({
                address: ec.uuid,
                incomingAddress: n.address,
                key: ec.key || null,
                name: (ec.names && ec.names.singular) || ec.name || nameOf(n) || null,
                conceptKey: ck,
                reason: 'concept-key',
                existingTapestry: { address: t.address, key: t.key, name: t.name },
                incomingTapestry,
              });
            }
          } else {
            push({
              address: ec.uuid,
              incomingAddress: n.address,
              key: ec.key || null,
              name: (ec.names && ec.names.singular) || ec.name || nameOf(n) || null,
              conceptKey: ck,
              reason: 'concept-key',
              existingTapestry: null,
              incomingTapestry,
            });
          }
        }
      }
    }
  }

  for (const cl of claims) {
    push({
      address: cl.address,
      key: cl.key || null,
      name: cl.name || null,
      ...(cl.conceptKey ? { conceptKey: cl.conceptKey } : {}),
      reason: 'address',
      claim: true,
      why: cl.why,
      conceptOwner: cl.conceptOwner,
      existingTapestry: { address: cl.holder.address, key: cl.holder.key, name: cl.holder.name },
      incomingTapestry: cl.tapestry || incomingTapestry,
    });
  }

  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  clashes.sort((a, b) => cmp(a.address, b.address)
    || cmp(a.reason, b.reason)
    || cmp(a.existingTapestry ? a.existingTapestry.address : '', b.existingTapestry ? b.existingTapestry.address : '')
    || cmp(a.incomingAddress || '', b.incomingAddress || ''));
  return clashes;
}

/** The refusal held-by-another-tapestry: every single clash listed (never truncated), naming key, name and holder. */
function heldByAnotherTapestry(clashes) {
  const tapLabel = (t) => (t && t.name ? `"${t.name}" (${t.address})` : (t && t.address) || 'unknown tapestry');
  const adviceFor = (c) => {
    const holder = tapLabel(c.existingTapestry);
    if (c.why === 'shared') return `neither tapestry imports the other, so neither could change the node later: name ${holder} in graph.imports, or leave the node to it`;
    if (c.why === 'base-first') return `import ${holder} from a file of its own first, so this instance can tell which of the two brought the node`;
    if (c.conceptOwner) return `it is part of a concept of ${tapLabel(c.conceptOwner)}, and ${holder} held it here first: import a version of ${holder} that no longer lists it or places it among its own, then this file again`;
    return `import ${holder} instead of listing its concept`;
  };
  const format = (c) => {
    const parts = [`key ${c.key || 'unknown'}`];
    if (c.name) parts.push(`"${c.name}"`);
    if (c.conceptKey) parts.push(`concept key ${c.conceptKey}`);
    const holder = c.firmware
      ? 'part of the installed firmware'
      : c.existingTapestry
        ? `${c.why === 'shared' || c.why === 'base-first' ? 'also held by' : 'held by'} ${tapLabel(c.existingTapestry)}`
        : 'belongs to no tapestry';
    const incoming = tapLabel(c.incomingTapestry);
    const claimAdvice = c.claim && c.existingTapestry ? `; ${adviceFor(c)}`
      : c.existingTapestry || c.firmware ? ''
        : `; import a version of ${incoming} that lists it in graph.nodes and leaves it and its links as they are here, then the version that changes it: one version that does both is refused`;
    const where = c.reason === 'concept-key'
      ? `${holder}; arriving at ${c.incomingAddress} in ${tapLabel(c.incomingTapestry)}`
      : `${holder}; arriving in ${tapLabel(c.incomingTapestry)}${claimAdvice}`;
    return `${c.address} (${parts.join(', ')}, ${where})`;
  };
  const allFirmware = clashes.every((c) => c.firmware === true);
  const allStandalone = clashes.every((c) => !c.existingTapestry && !c.firmware);
  const allOtherTap = clashes.every((c) => !!c.existingTapestry);
  const allTwoHolders = clashes.every((c) => c.why === 'shared' || c.why === 'base-first');
  const head = allFirmware
    ? (clashes.length === 1
      ? 'An own node of this file would change a node that is part of the installed firmware'
      : `${clashes.length} own nodes of this file would change nodes that are part of the installed firmware`)
    : allTwoHolders
      ? (clashes.length === 1
        ? 'An own node would be held by two tapestries at once'
        : `${clashes.length} own nodes would each be held by two tapestries at once`)
      : allOtherTap
        ? (clashes.length === 1
          ? 'An own node of this file clashes with another tapestry already here'
          : `${clashes.length} own nodes of this file clash with another tapestry already here`)
        : allStandalone
          ? (clashes.length === 1
            ? 'An own node of this file clashes with an existing own node here (belongs to no tapestry)'
            : `${clashes.length} own nodes of this file clash with existing own nodes here (belonging to no tapestry)`)
          : `${clashes.length} own nodes of this file clash with existing own nodes already here`;
  return refusal('held-by-another-tapestry', `${head}: ${clashes.map(format).join('; ')}. ${NOTHING}`, { clashes });
}

// ── what the statements write (Decision 6) ──
const tally = (xs) => Object.fromEntries([...xs.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map())].sort((a, b) => (a[0] < b[0] ? -1 : 1)));

/** A record's properties as the statement sends them: each named in integers as neo4j.int. */
function propsOf(rec) {
  const ints = new Set(Array.isArray(rec.integers) ? rec.integers : []);
  if (!ints.size) return { ...rec.properties };
  const { int } = require('neo4j-driver');
  return Object.fromEntries(Object.entries(rec.properties).map(([k, v]) => [k, ints.has(k) ? int(v) : v]));
}

/** The tag-node rows for a node's tags, as _eventless.tagRows makes them, with value3 and value4 too. */
function tagRows(address, tags) {
  const opt = (v) => (v ? String(v) : null);
  return tags.map((t, i) => ({
    uuid: crypto.createHash('sha256').update(`${address}:${t.join(',')}:${i}`).digest('hex'),
    type: String(t[0]),
    value: t[1] === undefined || t[1] === null ? '' : String(t[1]),
    value1: opt(t[2]), value2: opt(t[3]), value3: opt(t[4]), value4: opt(t[5]),
  }));
}

/** The nodes to make, grouped by their labels: Map(labels joined by ':' → [{ key, uuid, kind, props, tags }]). */
function nodeGroups(toCreate, keyOf, createdAt) {
  const out = new Map();
  for (const n of toCreate) {
    const ls = [...n.labels].sort().join(':');
    if (!out.has(ls)) out.set(ls, []);
    out.get(ls).push({ key: keyOf.get(n.address), uuid: n.address, kind: n.kind, createdAt, props: propsOf(n), tags: tagRows(n.address, n.tags) });
  }
  return out;
}

/** The own nodes to change, grouped by the file's labels: Map(labels joined by ':' → [{ key, uuid, createdAt, props, tags }]). */
function updateGroups(toChange, keyOf, createdAt = null) {
  const out = new Map();
  for (const { node: n } of toChange) {
    const ls = [...n.labels].sort().join(':');
    if (!out.has(ls)) out.set(ls, []);
    out.get(ls).push({ key: keyOf.get(n.address), uuid: n.address, createdAt, props: propsOf(n), tags: tagRows(n.address, n.tags) });
  }
  return out;
}

/** The relationships to make, grouped by type: Map(type → [{ from, to, props }]), from and to by key. */
function relGroups(rels, keyOf) {
  const out = new Map();
  for (const r of rels) {
    if (!out.has(r.type)) out.set(r.type, []);
    out.get(r.type).push({ from: keyOf.get(r.from), to: keyOf.get(r.to), props: propsOf(r) });
  }
  return out;
}

/**
 * The nodes whose stored Tapestry JSON a real import rebuilds after its commit (story firmware-from-file #4; ADR
 * firmware-from-file/0003 Decision 1), each key once at its first place: the keys made, in the order the writes returned
 * them; the keys changed; then each end held here of every relationship added, removed or restored (owner decision 1: a
 * membership change counts as a change). A relationship whose properties alone change (relsChanged) reaches no deriver,
 * and an unchanged node nothing reaches is left alone (AC2), so the same file twice gives an empty list (AC3). Names
 * come from the plan: a file node's nameOf, a reused node's name here, a restored link's far end its otherName, else
 * null. → [{ key, name }]
 */
function rebuildList(p, keyOf, { made = [], changed = [] } = {}) {
  const nameByKey = new Map();
  for (const n of p.toCreate) if (keyOf.get(n.address)) nameByKey.set(keyOf.get(n.address), nameOf(n));
  for (const x of [...p.toChange, ...p.unchanged]) nameByKey.set(keyOf.get(x.node.address) || x.key, nameOf(x.node));
  for (const x of p.reused) nameByKey.set(keyOf.get(x.node.address) || x.key, x.name || null);
  const out = [];
  const seen = new Set();
  const add = (key, name) => {
    if (typeof key !== 'string' || !key || seen.has(key)) return;
    seen.add(key);
    out.push({ key, name: nameByKey.has(key) ? nameByKey.get(key) : (name || null) });
  };
  for (const k of made) add(k);
  for (const k of changed) add(k);
  for (const r of [...p.rels, ...p.relsRemoved]) { add(keyOf.get(r.from)); add(keyOf.get(r.to)); }
  for (const r of p.restores) { add(keyOf.get(r.node)); add(r.otherKey, r.otherName); }
  return out;
}

/** The answer (Decision 8). A real import's also says whose stored Tapestry JSON it rebuilt (ADR firmware-from-file/0003 Decision 4). */
function answerOf(doc, p, { dryRun, keyOf, tapestries, takenOverConcepts, handedOver, notListed, change, landed, cacheOutOfDate, cacheRebuilt, cacheNotRebuilt }) {
  const root = doc.nodes.find((n) => n.address === doc.root);
  const out = {
    dryRun,
    root: { address: doc.root, key: keyOf.get(doc.root) || null, name: root ? nameOf(root) : null },
    tapestries: tapestries || { added: [], updated: [] },
    takenOverConcepts: takenOverConcepts || [],
    handedOver: (handedOver || []).map((h) => ({ ...h, key: h.key || keyOf.get(h.address) || null })),
    notListed: (notListed || []).map((n) => ({ ...n, key: n.key || keyOf.get(n.address) || null })),
    counts: {
      nodes: p.toCreate.length,
      changed: p.toChange.length,
      unchanged: p.unchanged.length,
      relationships: p.rels.length,
      relationshipsRemoved: p.relsRemoved.length,
      relationshipsChanged: p.relsChanged.length,
      nodesByLabel: tally(p.toCreate.flatMap((n) => n.labels)),
      relationshipsByType: tally(p.rels.map((r) => r.type)),
      linksRestored: p.restores.length,
      reused: p.reused.length,
    },
    // The own nodes already here that the file changes, by address, each with its key here and what changes.
    changed: p.toChange.map((x) => ({ address: x.node.address, key: x.key, name: x.name || null, what: x.what }))
      .sort((a, b) => (a.address < b.address ? -1 : a.address > b.address ? 1 : 0)),
    reports: p.reports,
  };
  if (!dryRun) Object.assign(out, { change, landed, cacheOutOfDate, cacheRebuilt, cacheNotRebuilt });
  return out;
}

module.exports = {
  NOTHING, ADDRESS, DERIVED, MAX_PROBLEMS,
  parseFile, validate, badRecord, substitutePubkey, recomputeAddresses, rewriteAddresses, rewriterOf, mintKeys, substituteKeys,
  plan, recordHere, differences, alreadyHere, nameOf, isConceptHeader, conceptKeyOfNode, duplicateConceptKeyProblems, shouldCheckConceptKey, findClashes, heldByAnotherTapestry,
  tagRows, nodeGroups, updateGroups, relGroups, rebuildList, answerOf, tally, relId, sortKeys: X.sortKeys,
};
