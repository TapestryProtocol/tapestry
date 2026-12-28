'use strict';
/**
 * A person's values under a field a newer version of a weft retires, moved to the field that replaces it (ADR
 * fibercode-v2/0011). The weft's text file says so on the retired node: {"retired":{"why":"…","replacedBy":[{"node":n}]}}.
 *
 *   replacements({ now, before, marks, file, older, keyOf })
 *                      each field this version is first to give one replacement: [{ from, to, concept, was, is }], from and
 *                      to being keys, concept the concept's key, and was and is each field's path in its section, as names.
 *                      now and before are the text files' retired entries, this version's and the last one's, each a Map
 *                      from a key to the keys of its replacements; marks holds the key of every node a weft retires; file
 *                      and older are the two versions as read, and keyOf(n) the key of a number they use
 *   movesOf(read, { pairs, changes, filed })
 *                      { moves, stay, changes }: moves and stay are [{ tapestryKey, name, concept, from, to, value, beside }],
 *                      from and to the paths joined by dots. A value stays where the thing has one in the new field.
 *                      changes are _renew.js's with the moves in them. filed(key, name) gives the values the text files
 *                      say a thing has, before and now: a weft's own value is its weft's to move
 *
 * Only a field of the same place moves: both under one concept, and under the same field where they are inside one. The
 * value moves as it is. Whether the new field's schema takes it is for graph list-misfits to say, as for anything here.
 */

const { NUMBERS: N, nameOf } = require('../../../firmware/v2/target');

const OWN = 'tapestryOwnSections';
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const has = (o, k) => isObject(o) && Object.hasOwn(o, k);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const put = (o, k, value) => Object.defineProperty(o, k, { value, enumerable: true, configurable: true, writable: true });

/** Where a field is: [{ concept, under: the key right above it, path: names }], one for each way up to a concept's schema. */
function placesOf(file, keyOf) {
  const up = new Map();
  const validates = new Map();
  for (const [a, b, c] of file.triples) {
    if (keyOf(b) === N.MEMBER) up.set(a, [...(up.get(a) || []), c]);
    if (keyOf(b) === N.VALIDATES) validates.set(a, c);
  }
  const walk = (n, names, seen) => (up.get(n) || []).filter((p) => !seen.includes(p)).flatMap((p) => {
    if (validates.has(p)) return [{ concept: keyOf(validates.get(p)), path: names }];
    const above = file.nodes.get(p);
    return above ? walk(p, [nameOf(above), ...names], [...seen, p]) : [];
  });
  return (n) => walk(n, [nameOf(file.nodes.get(n))], [n]).map((x) => ({ ...x, under: JSON.stringify([x.concept, x.path.slice(0, -1)]) }));
}

function replacements({ now, before, marks, file, older, keyOf }) {
  const numberOf = new Map([...file.nodes.keys()].map((n) => [keyOf(n), n]));
  const then = placesOf(older, keyOf);
  const next = placesOf(file, keyOf);
  const out = [];
  for (const [from, by] of now) {
    if (by.length !== 1 || (before.get(from) || []).length || !older.nodes.has(numberOf.get(from))) continue;
    // One replaced again since is followed on, so a version skipped changes nothing.
    let [to] = by;
    const seen = new Set([from]);
    while (to && marks.has(to) && !seen.has(to)) { seen.add(to); to = (now.get(to) || []).length === 1 ? now.get(to)[0] : null; }
    if (!to || marks.has(to) || !numberOf.has(to)) continue;
    const there = new Map(next(numberOf.get(to)).map((p) => [p.under, p]));
    for (const p of then(numberOf.get(from))) if (there.has(p.under)) out.push({ from, to, concept: p.concept, was: p.path, is: there.get(p.under).path });
  }
  return out;
}

const ALL = 1e9; // every element: the change entry names only those with a value to move

async function movesOf(read, { pairs, changes, filed }) {
  const F = require('../graph/_fields');
  const M = require('../graph/_memberships');
  const moves = [];
  const stay = [];
  const all = new Map(changes.map((c) => [c.key, { ...c, set: [...c.set] }]));
  const byConcept = new Map();
  for (const p of pairs) byConcept.set(p.concept, [...(byConcept.get(p.concept) || []), p]);
  for (const [concept, list] of byConcept) {
    const { oKey } = (await F.conceptOf(read, concept)) || {};
    if (!oKey) continue;
    const uses = (json) => has(json, oKey) && list.some((p) => has(json[oKey], p.was[0]));
    const using = (await F.elementsOf(read, { key: concept, oKey }, ALL)).filter((e) => uses(e.json)).map((e) => e.key).sort();
    for (const [key, { facts, row, tags }] of await M.nodesWithJson(read, using)) {
      const sections = F.ownSectionsOf(row.own).sections;
      const beside = has(sections, oKey);
      const letters = tags.filter((t) => t.type === 'json');
      const change = all.get(key) || { key, uuid: facts.uuid, set: [], add: [], remove: [], tags: tags.length, named: false, described: false };
      const at = beside ? { key, prop: OWN } : letters.length === 1 ? { key: letters[0].key, prop: 'value' } : null;
      if (!at) continue; // JSON the app itself won't read or change
      const set = change.set.find((s) => s.key === at.key && Object.hasOwn(s.props, at.prop));
      const json = set ? JSON.parse(set.props[at.prop]) : beside ? JSON.parse(JSON.stringify(sections)) : F.readJson(letters[0].value).json;
      if (!has(json, oKey)) continue;
      let moved = false;
      for (const p of list) {
        const inside = p.was.slice(0, -1).reduce((o, k) => (has(o, k) ? o[k] : null), json[oKey]);
        const [from, to] = [p.was.at(-1), p.is.at(-1)];
        if (!has(inside, from) || from === to) continue;
        const value = inside[from];
        if (!beside && filed(key, p.was[0]).some((v) => same(v, json[oKey][p.was[0]]))) continue;
        const said = { tapestryKey: key, name: facts.name || null, concept, from: p.was.join('.'), to: p.is.join('.'), value, beside };
        if (has(inside, to)) { stay.push(said); continue; }
        put(inside, to, value);
        delete inside[from];
        moves.push(said);
        moved = true;
      }
      if (!moved) continue;
      const text = JSON.stringify(json);
      if (set) change.set[change.set.indexOf(set)] = { ...set, props: { ...set.props, [at.prop]: text } };
      else change.set.push({ key: at.key, props: { [at.prop]: text } });
      all.set(key, change);
    }
  }
  return { moves, stay, changes: [...all.values()] };
}

module.exports = { replacements, movesOf };
