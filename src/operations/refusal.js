'use strict';
/**
 * How an operation refuses: `throw refusal(code, message)`, with a code its declaration lists under `refusals`. The
 * route answers at that refusal's declared status; a code the declaration doesn't list is a failure (500), so a
 * declaration never under-documents what it refuses (ADR graph-operations-foundation/0001 Decisions 2 and 4).
 *
 * `extra` adds fields to the refusal's answer beside `error` and `code`: the rule a guard's refusal comes from
 * (`rule`), or the input it is about (`input`) (ADR graph-operations-foundation/0004 Decision 3); and, for a ref that
 * names more than one node, the `candidates` it names, a list, and whether there are `more` of them, true or false
 * (ADR graph-operations-first-slice/0009 Decision 5 and Amendment 1); and, for a node that is not the kind asked for,
 * the `concepts` to ask for instead, a list of tapestryKeys (ADR graph-operations-first-slice/0065 Decision 5), or,
 * for protected-concept, the protected concepts the write would have changed, by their headers' tapestryKeys (ADR
 * graph-operations-first-slice/0100 Decision 4); and, for invalid-fields and value-not-allowed from an element write, the
 * `problems`, each with its field, JSON Schema keyword and values (ADR tapestry-explorer-change/0004 Decision 7); and,
 * for a refusal of graph batch about one of its steps, the `step`: { index, op, as }, with index a whole number from
 * 0, op the step's kind as text, or null when it gave none as text, and as its label, or null (ADR
 * graph-operations-first-slice/0079 Decision 6 and Amendment 2). A step of any other shape is left out. And, for
 * create-concept's key-in-use, the `holder`: { tapestryKey, name, key } of the concept that holds the key, copied when it
 * is a plain object with a string tapestryKey, with those three fields only (ADR tapestry-explorer-change/0015 Decision 4);
 * add-to-concept's name-in-use passes a `holder` too, the other element with the name. And, for remove-from-concept's
 * author-claim, the `author` of the letter that claims the membership, a hex public key, copied when a string; for its
 * other-concept, the `other` concept it would also leave and the set the link runs from, `via`, each
 * { tapestryKey, name }, copied when a plain object with a string tapestryKey, keeping name only when a string or null
 * (ADR tapestry-explorer-change/0019 Decision 4).
 * And, for a property write's not-own-node and marked-field, the `node` it found: { tapestryKey, name, author }, copied
 * when it is a plain object with a string tapestryKey, name and author each a string or null (ADR
 * tapestry-explorer-change/0018 Decision 3), and for enumerated-elsewhere and enumerated-field the source a property's
 * values come from. And, for graph enumerate's not-enumerable, what the property `holds`, a
 * string, and for its refuses-references the `keywords` that refuse, a list kept to its strings (ADR
 * tapestry-explorer-change/0016 Decision 5). And, for load-bearing, the case it names, `loadBearing`, a string, and for
 * update-node's the `fields` the save would change, a list kept to its strings (story firmware-safety-switch #4, ADR
 * firmware-safety-switch/0004 §§ 1a and 2a). And, for graph create-atoms' not-ready, what the instance lacks, `missing`, a
 * list kept to its strings (ADR node-reduction-verdict/0002 Decision 1). And, for import file's held-by-another-tapestry,
 * the `clashes` list naming every clashing own node with its key, name, the tapestry already there and the tapestry
 * arriving (ADR firmware-from-file/0002 Amendment 2). And, for graph promote-to-concept's named-by-address, the `nodes`
 * whose text names the old address, each { tapestryKey, name, author }, copied as `node` is (ADR
 * graph-operations-first-slice/0135 Decision 5).
 * And, for broken-end, the `brokenEnds` the write would make: a list, each { rule, says, tapestryKey, name, inGraph }:
 * what the rule asks in words, the node's key and name, each a string or null, and whether the node is in the graph once
 * the write is refused (ADR check-wire/0001, ADR fibercode-v2/0001).
 * And, for format-in-use, value-missing, value-taken and value-in-use, the `property` whose values the write would break,
 * a tapestryKey, and the `nodes` concerned; for value-in-use, those that hold the value, and `holders`, how many there are
 * (ADR graph-operations-first-slice/0136 Decision 6 and Amendment 1).
 */

const EXTRA_FIELDS = Object.freeze(['rule', 'input', 'holds', 'author', 'loadBearing', 'property']);

/** The step a batch's refusal is about, of its shape, or null. */
function stepOf(step) {
  if (!step || typeof step !== 'object' || Array.isArray(step)) return null;
  const { index, op, as } = step;
  if (!Number.isInteger(index) || index < 0) return null;
  if (op !== null && typeof op !== 'string') return null;
  if (as !== null && typeof as !== 'string') return null;
  return { index, op, as };
}

/** The concept that holds a key, of its shape, or null. */
function holderOf(h) {
  if (!h || typeof h !== 'object' || Array.isArray(h) || typeof h.tapestryKey !== 'string') return null;
  return { tapestryKey: h.tapestryKey, name: h.name, key: h.key };
}

/** The node a refusal names, of its shape, or null. */
function nodeOf(n) {
  if (!n || typeof n !== 'object' || Array.isArray(n) || typeof n.tapestryKey !== 'string') return null;
  const text = (x) => (typeof x === 'string' ? x : null);
  return { tapestryKey: n.tapestryKey, name: text(n.name), author: text(n.author) };
}

/** A node a refusal names, { tapestryKey, name }, of its shape, or null; name only when a string or null. */
function refOf(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r) || typeof r.tapestryKey !== 'string') return null;
  const out = { tapestryKey: r.tapestryKey };
  if (typeof r.name === 'string' || r.name === null) out.name = r.name;
  return out;
}

/** A tapestry named in an import clash: { address, key?, name? }, or null. */
function tapestryRefOf(t) {
  if (!t || typeof t !== 'object' || Array.isArray(t) || typeof t.address !== 'string') return null;
  const out = { address: t.address };
  if (typeof t.key === 'string') out.key = t.key;
  if (typeof t.name === 'string' || t.name === null) out.name = t.name;
  return out;
}

/** Why import file refuses a claim (src/operations/catalog/import/_ownership.js, findOwnershipTransfers). */
const CLAIM_WHYS = Object.freeze(['held', 'shared', 'base-first']);

/** One import file clash entry, of its shape, or null (ADR firmware-from-file/0002 Amendment 2). */
function clashOf(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c) || typeof c.address !== 'string') return null;
  const existingTapestry = c.existingTapestry === null ? null : tapestryRefOf(c.existingTapestry);
  const incomingTapestry = tapestryRefOf(c.incomingTapestry);
  if ((c.existingTapestry !== null && !existingTapestry) || !incomingTapestry) return null;
  const out = {
    address: c.address,
    key: typeof c.key === 'string' ? c.key : null,
    name: typeof c.name === 'string' ? c.name : null,
    reason: c.reason === 'concept-key' ? 'concept-key' : 'address',
    existingTapestry,
    incomingTapestry,
  };
  if (typeof c.conceptKey === 'string') out.conceptKey = c.conceptKey;
  if (typeof c.incomingAddress === 'string' && c.incomingAddress !== c.address) out.incomingAddress = c.incomingAddress;
  if (c.firmware === true) out.firmware = true;
  if (c.claim === true) out.claim = true;
  if (CLAIM_WHYS.includes(c.why)) out.why = c.why;
  return out;
}

class Refusal extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.name = 'Refusal';
    this.code = code;
    this.isRefusal = true;
    this.extra = {};
    for (const k of EXTRA_FIELDS) if (extra && typeof extra[k] === 'string') this.extra[k] = extra[k];
    if (extra && Array.isArray(extra.candidates)) this.extra.candidates = extra.candidates;
    if (extra && typeof extra.more === 'boolean') this.extra.more = extra.more;
    if (extra && Number.isInteger(extra.holders)) this.extra.holders = extra.holders;
    if (extra && Array.isArray(extra.concepts)) this.extra.concepts = extra.concepts;
    if (extra && Array.isArray(extra.problems)) this.extra.problems = extra.problems;
    if (extra && Array.isArray(extra.keywords)) this.extra.keywords = extra.keywords.filter((k) => typeof k === 'string');
    if (extra && Array.isArray(extra.brokenEnds)) this.extra.brokenEnds = extra.brokenEnds.map((b) => ({ rule: b.rule, says: typeof b.says === 'string' ? b.says : null, tapestryKey: typeof b.tapestryKey === 'string' ? b.tapestryKey : null, name: typeof b.name === 'string' ? b.name : null, inGraph: b.inGraph === true }));
    if (extra && Array.isArray(extra.missing)) this.extra.missing = extra.missing.filter((m) => typeof m === 'string');
    if (extra && Array.isArray(extra.fields)) this.extra.fields = extra.fields.filter((f) => typeof f === 'string');
    const step = extra ? stepOf(extra.step) : null;
    if (step) this.extra.step = step;
    const holder = extra ? holderOf(extra.holder) : null;
    if (holder) this.extra.holder = holder;
    const node = extra ? nodeOf(extra.node) : null;
    if (node) this.extra.node = node;
    if (extra && Array.isArray(extra.nodes)) this.extra.nodes = extra.nodes.map(nodeOf).filter(Boolean);
    for (const k of ['other', 'via']) {
      const r = extra ? refOf(extra[k]) : null;
      if (r) this.extra[k] = r;
    }
    if (extra && Array.isArray(extra.clashes)) {
      const list = extra.clashes.map(clashOf).filter(Boolean);
      if (list.length) this.extra.clashes = list;
    }
  }
}

/** A refusal to throw from an operation's run() or apply(). */
function refusal(code, message, extra) {
  return new Refusal(code, message, extra);
}

function isRefusal(err) {
  return !!(err && err.isRefusal === true && typeof err.code === 'string');
}

module.exports = { refusal, isRefusal, Refusal };
