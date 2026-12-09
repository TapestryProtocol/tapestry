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
 *   plan(doc, { ta, existing, keyOf })  what the import does, given what the graph holds at the file's addresses and the
 *                                  far ends of its left-out links → { overlap, reused, toCreate, rels, restores, reports }
 *                                  (Decisions 5, 7 and 8)
 *   answerOf(doc, plan, extra)     the answer (Decision 8)
 *   nodeRows(nodes, at), tagRows(address, tags), relRows(rels)  what file.js's statements write (Decision 6)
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

/**
 * existing: Map(address → { key, name }) for what the graph holds at the file's addresses and its left-out links' far
 * ends. fileAddressOf: Map(address here → the node's address as the file writes it).
 */
function plan(doc, { ta, existing, fileAddressOf = new Map() }) {
  const overlap = [];
  const reused = [];
  const toCreate = [];
  for (const n of doc.nodes) {
    const held = existing.get(n.address);
    if (!held) { toCreate.push(n); continue; }
    if (authorOf(n.address) === ta) overlap.push({ address: n.address, key: held.key, name: held.name });
    else reused.push({ node: n, key: held.key, name: held.name });
  }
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
      const why = typeof r.other !== 'string' || !ADDRESS.test(r.other)
        ? 'its other end is named by a key of the exporting instance, not an address'
        : !otherHere || made.has(r.other) ? 'this instance holds no node at its other end'
          : typeof otherHere.key !== 'string' ? 'the node at its other end here has no tapestryKey (lifecycle migrate gives it one)' : null;
      const ok = !why && typeof r.type === 'string' && TYPE.test(r.type) && r.type !== 'HAS_TAG';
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
  const sorted = [...reports].sort((a, b) => {
    const c = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
    return c(a.report, b.report) || c(String(a.node || ''), String(b.node || '')) || c(JSON.stringify(a), JSON.stringify(b));
  });
  return { overlap, reused, toCreate, rels: doc.relationships, restores, reports: sorted };
}

function describe(link) {
  const node = link.name ? `"${link.name}"` : link.node;
  const other = link.otherName ? `"${link.otherName}"` : link.other;
  return link.direction === 'in' ? `${other} ${link.type} ${node}` : `${node} ${link.type} ${other}`;
}

/** The refusal already-here, naming up to fifty of the instance's own nodes the file would overlap. */
function alreadyHere(overlap, { meanwhile = false } = {}) {
  const shown = overlap.slice(0, 50).map((o) => `${o.address} (key ${o.key}${o.name ? `, "${o.name}"` : ''})`);
  const more = overlap.length - shown.length;
  return refusal('already-here', `${overlap.length === 1 ? 'One of this file\'s nodes is' : `${overlap.length} of this file's nodes are`} already here${meanwhile ? ', arrived since the import read the graph' : ''}, as this instance's own: ${shown.join('; ')}${more ? `; and ${more} more` : ''}. An import adds only what isn't here. ${NOTHING}`);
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

/** The relationships to make, grouped by type: Map(type → [{ from, to, props }]), from and to by key. */
function relGroups(rels, keyOf) {
  const out = new Map();
  for (const r of rels) {
    if (!out.has(r.type)) out.set(r.type, []);
    out.get(r.type).push({ from: keyOf.get(r.from), to: keyOf.get(r.to), props: propsOf(r) });
  }
  return out;
}

/** The answer (Decision 8). */
function answerOf(doc, p, { dryRun, keyOf, change, landed, cacheOutOfDate }) {
  const root = doc.nodes.find((n) => n.address === doc.root);
  const out = {
    dryRun,
    root: { address: doc.root, key: keyOf.get(doc.root) || null, name: root ? nameOf(root) : null },
    counts: {
      nodes: p.toCreate.length,
      relationships: p.rels.length,
      nodesByLabel: tally(p.toCreate.flatMap((n) => n.labels)),
      relationshipsByType: tally(p.rels.map((r) => r.type)),
      linksRestored: p.restores.length,
      reused: p.reused.length,
    },
    reports: p.reports,
  };
  if (!dryRun) Object.assign(out, { change, landed, cacheOutOfDate });
  return out;
}

module.exports = {
  NOTHING, ADDRESS, DERIVED, MAX_PROBLEMS,
  parseFile, validate, badRecord, substitutePubkey, recomputeAddresses, rewriteAddresses, rewriterOf, mintKeys, substituteKeys,
  plan, alreadyHere, tagRows, nodeGroups, relGroups, answerOf, tally, sortKeys: X.sortKeys,
};
