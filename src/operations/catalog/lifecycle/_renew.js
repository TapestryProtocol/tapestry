'use strict';
/**
 * What a newer version of a weft says of nodes the graph holds already: a new name, a new description.
 *
 *   changesOf(read, { before, after })   before and after, buildTarget's nodes for the same keys from the version loaded
 *                                        and from the new one → { changes, kept }. changes holds, for each node here to
 *                                        change, { key, uuid, set: [{ key, props }], add: [tags], remove: [tag keys], tags:
 *                                        how many tags it has, named, described }, for _warp.js's refresh; kept is how many
 *                                        nodes keep something a person changed here where the new version says otherwise
 *
 * Three texts are compared, value by value: what the old version wrote, what the new one would write, and what the graph
 * holds. Where the graph still holds the old version's value nobody edited it, and it takes the new one. Anything else is
 * a person's, and stays: a field they made is kept whole where the new version brings one of the same name. A link type's alias is never changed, since the links of that type are named by it.
 */

const { CONTENTS, nameOf } = require('../../../firmware/v2/target');

const TAGS = ['name', 'names', 'description', 'type'];
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (o, k) => (isObject(o) && Object.hasOwn(o, k) ? o[k] : undefined);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** `now` with each value the versions differ in, where it still is the old one's. note.kept is set when one isn't. */
function merge(old, next, now, note, fields = false, at = null) {
  if (same(old, next)) return now;
  if (fields && old === undefined && now !== undefined) { if (!same(now, next)) note.kept = true; return now; }
  if (isObject(now) && (isObject(old) || isObject(next)) && (old === undefined || isObject(old)) && (next === undefined || isObject(next))) {
    const out = { ...now };
    for (const k of new Set([...Object.keys(old || {}), ...Object.keys(next || {})])) {
      const v = merge(own(old, k), own(next, k), own(now, k), note, at === 'properties', k);
      if (v === undefined) delete out[k]; else Object.defineProperty(out, k, { value: v, enumerable: true, configurable: true, writable: true });
    }
    return next === undefined && !Object.keys(out).length ? undefined : out;
  }
  if (same(now, old)) return next;
  if (!same(now, next)) note.kept = true;
  return now;
}

async function changesOf(read, { before, after }) {
  const { readJson } = require('../graph/_fields');
  const old = new Map(before.map((n) => [n.key, n]));
  const wordsOf = (n) => JSON.stringify([n.contents, n.json, n.tags.filter((t) => TAGS.includes(t[0]))]);
  const differ = after.filter((n) => old.has(n.key) && wordsOf(n) !== wordsOf(old.get(n.key)));
  if (!differ.length) return { changes: [], kept: 0 };
  const keys = differ.map((n) => n.key);
  const here = new Map((await read('MATCH (n:TapestryNode) WHERE n.tapestryKey IN $keys RETURN n.tapestryKey AS key, properties(n) AS p', { keys })).map((r) => [r.key, r.p]));
  const tags = new Map();
  for (const t of await read(`MATCH (n:TapestryNode)-[:HAS_TAG]->(t:NostrEventTag) WHERE n.tapestryKey IN $keys
     RETURN n.tapestryKey AS node, t.tapestryKey AS key, t.type AS type, t.value AS value, t.value1 AS value1`, { keys })) tags.set(t.node, [...(tags.get(t.node) || []), t]);
  const changes = [];
  let kept = 0;
  for (const n of differ) {
    const p = here.get(n.key);
    if (!p) continue; // deleted here since
    const was = old.get(n.key);
    const held = tags.get(n.key) || [];
    const note = { kept: false };
    const c = { key: n.key, uuid: n.uuid, set: [], add: [], remove: [], tags: held.length, named: false, described: false };
    const props = {};
    const labels = (x) => ({ ...Object.fromEntries(CONTENTS.filter((k) => k !== 'alias').map((k) => [k, x.contents[k]])), tapestryValue: nameOf(x.contents) });
    const [a, b] = [labels(was), labels(n)];
    for (const k of Object.keys(a)) {
      const now = p[k] === null ? undefined : p[k];
      const v = merge(a[k], b[k], now, note);
      if (!same(v, now)) props[k] = v === undefined ? null : v;
    }
    if (Object.keys(props).length) { c.set.push({ key: n.key, props }); c.named = true; }
    for (const type of TAGS) {
      const valueOf = (list) => { const t = list.find((x) => x[0] === type); return t && [t[1], t[2] || null]; };
      const rows = held.filter((t) => t.type === type);
      if (rows.length > 1) continue;
      const now = rows.length ? [rows[0].value, rows[0].value1 || null] : undefined;
      const v = merge(valueOf(was.tags), valueOf(n.tags), now, note);
      if (same(v, now)) continue;
      if (type === 'description') c.described = true;
      if (!v) c.remove.push(rows[0].key);
      else if (rows.length) c.set.push({ key: rows[0].key, props: { value: v[0], value1: v[1] } });
      else c.add.push([type, v[0], ...(v[1] ? [v[1]] : [])]);
    }
    const letters = held.filter((t) => t.type === 'json');
    const { json } = letters.length === 1 ? readJson(letters[0].value) : {};
    if (isObject(json)) {
      const v = merge(was.json, n.json, json, note);
      if (!same(v, json)) {
        c.set.push({ key: letters[0].key, props: { value: JSON.stringify(v) } });
        if (n.says !== was.says) c.described = true;
      }
    }
    if (note.kept) kept += 1;
    if (c.set.length || c.add.length || c.remove.length) changes.push(c);
  }
  return { changes, kept };
}

module.exports = { changesOf, merge };
