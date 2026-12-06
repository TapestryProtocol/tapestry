'use strict';
/**
 * The fix rules repair makes for word-types-hold-concept-keys: the concept keys a node's word.wordTypes lack, added to
 * its JSON (story graph-operations-first-slice #54, ADR graph-operations-first-slice/0054 Decisions 2 and 3).
 *
 *   nextWordTypes({ json, keys, name })  pure: the node's next JSON → { json, field, was, now }, or { why } when it can't
 *                                         be given its keys. The keys go at the end, sorted, as F.overlaySections adds
 *                                         them:
 *     - a non-empty wordTypes list: each key it lacks after its entries, every entry kept;   field word.wordTypes
 *     - an empty list, none, or one that isn't a list: ['word', ...keys];                      field word.wordTypes
 *     - no word block, or one that isn't an object: a word block first in the JSON, made from the node's name as
 *       _properties.js makes one, { slug, name, wordTypes: ['word', ...keys] };              field word
 *     - no word block and no name, or JSON that would be longer than X.MAX_JSON: { why }.
 *   writeWordTypes(tx, read, key, keys)   the node read again, its JSON given the keys it still lacks among `keys`, and
 *                                         written inline in each of its json tags, as graph add-to-concept writes one
 *                                         (even over an LMDB reference, so the graph holds the change, BIBLE §30) →
 *                                         { facts, field, was, now, added, letterOutOfDate, cacheOutOfDate }, { why,
 *                                         facts } when nextWordTypes gives one, or null when nothing is left to add.
 *
 * Nothing is signed or sent. Like the rules, it opens nothing when it loads.
 */

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const own = (o, k) => isObject(o) && Object.prototype.hasOwnProperty.call(o, k);
const text = (x) => (typeof x === 'string' && x.trim() ? x.trim() : null);

function nextWordTypes({ json, keys, name }) {
  const { MAX_JSON } = require('../graph/_elements');
  const base = isObject(json) ? json : {};
  const add = [...new Set((Array.isArray(keys) ? keys : []).filter((k) => typeof k === 'string' && k))].sort();
  let next;
  let field;
  let was;
  let now;
  if (isObject(base.word)) {
    const list = base.word.wordTypes;
    field = 'word.wordTypes';
    was = own(base.word, 'wordTypes') ? list : null;
    now = Array.isArray(list) && list.length ? [...list, ...add.filter((k) => !list.includes(k))] : ['word', ...add];
    // In its place in the word block, and the word block in its place in the JSON.
    const word = own(base.word, 'wordTypes')
      ? Object.fromEntries(Object.entries(base.word).map(([k, v]) => (k === 'wordTypes' ? [k, now] : [k, v])))
      : { ...base.word, wordTypes: now };
    next = Object.fromEntries(Object.entries(base).map(([k, v]) => (k === 'word' ? [k, word] : [k, v])));
  } else {
    const named = text(name);
    if (!named) return { why: "it has no word block, and no name to give one its slug" };
    const dtag = require('../../../lib/dtag');
    field = 'word';
    was = own(base, 'word') ? base.word : null;
    now = { slug: dtag.slug(named), name: named, wordTypes: ['word', ...add] };
    next = Object.fromEntries([['word', now], ...Object.entries(base).filter(([k]) => k !== 'word')]);
  }
  const length = JSON.stringify(next).length;
  if (length > MAX_JSON) return { why: `its JSON would be ${length.toLocaleString('en-US')} characters, longer than the ${MAX_JSON.toLocaleString('en-US')} a node's JSON may hold` };
  return { json: next, field, was, now };
}

/** The string entries of a JSON's word.wordTypes when it is a list, else none: what rule 12 judges. */
function heldKeys(json) {
  const w = isObject(json) && isObject(json.word) ? json.word : null;
  return w && Array.isArray(w.wordTypes) ? w.wordTypes.filter((x) => typeof x === 'string') : [];
}

async function writeWordTypes(tx, read, key, keys) {
  const N = require('../graph/_nodes');
  const M = require('../graph/_memberships');
  const F = require('../graph/_fields');
  const facts = await N.whoseNode(read, key);
  if (!facts) return null;
  const json = await M.jsonOf(read, facts, 'json-tag');
  const held = heldKeys(json.base);
  const missing = [...new Set(keys)].filter((k) => !held.includes(k)).sort();
  if (!missing.length) return null;
  const next = nextWordTypes({ json: json.base, keys: missing, name: facts.name });
  if (next.why) return { why: next.why, facts };
  if (!json.jsonTags.length) return { why: 'it has no json tag to write its keys in', facts };
  if (json.jsonTags.some((t) => typeof t.key !== 'string')) throw new Error("a json tag of the node has no tapestryKey, so it can't be rewritten; run lifecycle migrate first");
  const value = JSON.stringify(next.json);
  const writes = json.jsonTags.map((t) => ({ key: t.key, props: { value } }));
  const written = await F.writeCopies(tx, writes);
  if (written !== writes.length) throw new Error(`the repair wrote ${written} of the node's ${writes.length} json tags: one went missing while it was written`);
  return {
    facts,
    field: next.field,
    was: next.was,
    now: next.now,
    added: missing,
    letterOutOfDate: facts.hasLetter === true,
    cacheOutOfDate: json.cached === true,
  };
}

module.exports = { nextWordTypes, writeWordTypes, heldKeys };
