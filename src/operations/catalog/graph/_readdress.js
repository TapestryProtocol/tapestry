'use strict';
/**
 * Text that names a node by its address, when the address changes (story graph-operations-first-slice #135, ADR
 * graph-operations-first-slice/0135 Decision 5). A node's address had never changed before graph promote-to-concept, and
 * a node's JSON and tags can name another node by it (`uuid` in a coreNodesGraph section, a z or n tag).
 *
 *   follow(text, was, now)             the JSON text with each string that is exactly `was` made `now`, the rest of the
 *                                      text untouched → { text, stuck }: stuck is whether it still names `was`, inside a
 *                                      longer text
 *   names(text, address)               whether a text names the address, itself or inside it; a longer address that only
 *                                      starts with it doesn't
 *   change(text, { was, now, json })   what one text of a node becomes → { now }, { why } when this can't safely change it,
 *                                      or null when it doesn't name the address
 *   planOf(read, { key, was, now })    every place that names `was`, but for the node keyed `key`, which the caller
 *                                      writes → { rows, changed, stuck }: `rows`, what F.writeCopies writes; `changed`,
 *                                      [{ facts, was, now, letterOutOfDate }], a node each; `stuck`, [{ facts, why }],
 *                                      the nodes whose text this can't safely change
 *
 * It scans json tags, every other tag's values and tapestryOwnSections. The installed-firmware record is left out: it
 * lists firmware's own nodes alone, and it is firmware's. A change entry is history, so it keeps the address it was
 * written with. It writes nothing and locks nothing, so a caller that writes `rows` locks the nodes in `changed` and asks
 * again. Its name starts with `_`, so the loader skips it.
 */

const N = require('./_nodes');
const K = require('./_concepts');

const VALUES = Object.freeze(['value', 'value1', 'value2', 'value3', 'value4']);
const LMDB = 'lmdb:';
const isText = (v) => typeof v === 'string';
const escaped = (s) => s.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');

/**
 * What may stand right before an address: no letter or number, unless it ends an escape. In JSON text a line break is
 * the two characters \n, and its n is no part of a word.
 */
const BEFORE = '(?:(?<![\\p{L}\\p{N}])|(?<=\\\\(?:[bfnrt]|u[0-9a-fA-F]{4})))';

/** Whether the text names the address: what comes right after it isn't more of a longer address, such as a nonce. */
function names(text, address) {
  if (!isText(text) || !text.includes(address)) return false;
  return new RegExp(`${BEFORE}${escaped(address)}(?!-*[\\p{L}\\p{N}_~])`, 'u').test(text);
}

function follow(text, was, now) {
  const quoted = new RegExp(`(?<!\\\\)${escaped(JSON.stringify(was))}`, 'g');
  const out = text.replace(quoted, () => JSON.stringify(now));
  return { text: out, stuck: names(out, was) };
}

const parses = (text) => { try { JSON.parse(text); return true; } catch { return false; } };

/** Each tag whose value holds the address, or is kept in the LMDB, with the node that has it. */
const TAGS = `MATCH (n:TapestryNode)-[:HAS_TAG]->(t:NostrEventTag)
  WHERE NOT n:GraphChange AND (t.value CONTAINS $address OR t.value STARTS WITH $lmdb OR t.value1 CONTAINS $address
    OR t.value2 CONTAINS $address OR t.value3 CONTAINS $address OR t.value4 CONTAINS $address)
  RETURN n.tapestryKey AS node, t.tapestryKey AS tag, t.type AS type, t.value AS value, t.value1 AS value1, t.value2 AS value2,
         t.value3 AS value3, t.value4 AS value4
  ORDER BY node, tag`;
const SECTIONS = `MATCH (n:TapestryNode)
  WHERE NOT n:GraphChange AND n.tapestryOwnSections CONTAINS $address
  RETURN n.tapestryKey AS node, n.tapestryOwnSections AS own
  ORDER BY node`;

function change(text, { was, now, json }) {
  if (!isText(text)) return null;
  if (text.startsWith(LMDB)) {
    const { resolveValue } = require('../../../lib/tapestry-resolve');
    const held = resolveValue(text);
    if (held === null || held === undefined || !names(isText(held) ? held : JSON.stringify(held), was)) return null;
    return { why: 'its JSON is kept in the Tapestry LMDB, which a graph write never changes' };
  }
  if (!names(text, was)) return null;
  if (!json) return text === was ? { now } : { why: 'a tag of it names the address inside a longer text' };
  if (!parses(text)) return { why: "its JSON doesn't parse" };
  const got = follow(text, was, now);
  return got.stuck ? { why: 'its JSON names the address inside a longer text' } : { now: got.text };
}

async function planOf(read, { key, was, now }) {
  const found = new Map();
  const at = (node) => {
    if (!found.has(node)) found.set(node, { tags: [], own: null, why: null });
    return found.get(node);
  };
  for (const r of await read(TAGS, { address: was, lmdb: LMDB })) {
    if (r.node === key || !isText(r.node)) continue;
    const old = {};
    const next = {};
    let why = null;
    for (const f of VALUES) {
      const c = change(r[f], { was, now, json: r.type === 'json' && f === 'value' });
      if (!c) continue;
      if (c.why) { why = c.why; continue; }
      old[f] = r[f];
      next[f] = c.now;
    }
    if (!why && !Object.keys(next).length) continue;
    const node = at(r.node);
    node.why = node.why || why;
    if (Object.keys(next).length) node.tags.push({ key: r.tag, type: r.type, was: old, now: next });
  }
  for (const r of await read(SECTIONS, { address: was })) {
    if (r.node === key || !isText(r.node)) continue;
    const c = change(r.own, { was, now, json: true });
    if (!c) continue;
    const node = at(r.node);
    if (c.why) node.why = node.why || c.why;
    else node.own = { was: r.own, now: c.now };
  }

  const out = { rows: [], changed: [], stuck: [] };
  for (const [node, { tags, own, why }] of [...found].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const facts = await N.whoseNode(read, node);
    if (!facts || K.isInstalledRecord(facts.uuid)) continue;
    // Whose it is comes first: another author's text is never changed, whatever it holds.
    const reason = !facts.own ? 'it is not one of this instance\'s own nodes, so its text is never changed'
      : K.isFirmwareOwn({ address: facts.uuid }) ? "it is firmware's own, which a firmware reinstall would write again" : why;
    if (reason) { out.stuck.push({ facts, why: reason }); continue; }
    const side = (s) => ({
      ...(tags.length ? { tags: tags.map((t) => ({ type: t.type, ...t[s] })) } : {}),
      ...(own ? { tapestryOwnSections: own[s] } : {}),
    });
    for (const t of tags) {
      if (!isText(t.key)) throw new Error(`the ${t.type} tag of ${N.labelOf(facts)} has no tapestryKey, so it can't be changed; run lifecycle migrate first`);
      if (!out.rows.some((x) => x.key === t.key)) out.rows.push({ key: t.key, props: t.now });
    }
    if (own) out.rows.push({ key: node, props: { tapestryOwnSections: own.now } });
    // Sections kept beside a letter are no part of it, so only a tag's change makes the node differ from its letter.
    out.changed.push({ facts, was: side('was'), now: side('now'), letterOutOfDate: facts.hasLetter && tags.length > 0 });
  }
  return out;
}

module.exports = { follow, names, change, planOf };
