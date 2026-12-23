'use strict';
/**
 * A word's Atoms, arranged by the concepts it belongs to: what graph describe-atoms answers (story node-reduction-verdict
 * #3; ADR node-reduction-verdict/0003 Decisions 1 to 3). It works on readinessOf's `plan`, so the rules for a field's
 * place, its property node and its value are the ones graph create-atoms goes by, and are written once.
 *
 *   placesFor(plan, match)     { concepts, unplaced }: for each concept, in the plan's order, { tapestryKey, name, tree,
 *                              atoms, places }; and how many of the word's Atoms are in none of them. `match` is
 *                              readinessOf's atoms.match
 *   setsAbove(read, key)       of(concept) → the sets on the way from that concept's superset down to the word, each once
 *   WHY                        the reasons a place has no Atom, in the order they are tried
 *
 * Like the other _*.js modules, it opens nothing when it loads.
 */

const { planOf } = require('./_atoms');
const { isRebuilt, canBeValue } = require('./_reduction');
const { nameOrder } = require('./_conceptParts');
const S = require('./_sets');

const WHY = Object.freeze(['no-property', 'rebuilt', 'not-filled', 'list', 'no-value', 'no-atom']);
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const keyed = (k) => typeof k === 'string' && k !== '' && k !== '{}';
const idOf = (at) => JSON.stringify(at);
const dotted = (at) => (at ? at.join('.') : null);

// ── the places ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** What the word's own data holds at `at`: { value }, or { why } when it holds nothing there or a list on the way. */
function heldAt(own, at) {
  if (!own) return { why: 'no-atom' }; // its Tapestry JSON is missing or can't be read, so nothing says what it holds
  let value = own;
  for (const k of at) {
    if (Array.isArray(value)) return { why: 'list' };
    if (!isObject(value) || !Object.prototype.hasOwnProperty.call(value, k)) return { why: 'not-filled' };
    value = value[k];
  }
  return Array.isArray(value) ? { why: 'list' } : { value };
}

function placesFor(plan, match) {
  const { ownData, treesOf, taken, said, trees, under } = plan;
  const asked = ownData ? planOf(ownData, treesOf) : [];
  const askedAt = new Map(asked.map((r) => [idOf(r.at), r]));
  const madeAt = new Map((said ? said.places : []).map((p) => [idOf(p.at), p]));
  const differs = new Set((match ? match.differences : []).filter((d) => d.only !== 'word').map((d) => d.path));
  const inOne = new Set();

  /** The row of one property node: its Atom, the Atom it would get, or why it has neither. */
  const rowOf = (property, at) => {
    const row = { path: dotted(at), property, up: at && at.length > 2 ? dotted(at.slice(0, -1)) : null, object: false, atom: null, proposed: false, value: null, differs: false, why: null };
    if (!at) return { ...row, why: 'no-atom' };
    const made = madeAt.get(idOf(at));
    if (made && made.property === property) {
      inOne.add(made.atom);
      return { ...row, object: made.object, atom: made.atom, value: made.value, differs: differs.has(row.path) };
    }
    if (isRebuilt(at)) return { ...row, why: 'rebuilt' };
    const held = heldAt(ownData, at);
    if (held.why) return { ...row, why: held.why };
    const object = isObject(held.value);
    if (object ? !Object.keys(held.value).length : !canBeValue(held.value, taken)) return { ...row, object, why: 'no-value' };
    const mine = askedAt.get(idOf(at));
    if (said || !mine || mine.property !== property) return { ...row, object, why: 'no-atom' };
    return { ...row, object, proposed: true, value: mine.value };
  };

  /** The fields in `section` with no property node, those at none of the places in `there`. What is inside one of them isn't named. */
  const without = (section, there) => asked
    .filter((r) => r.at[0] === section && r.property === null && !there.has(idOf(r.at)) && (!r.up || askedAt.get(idOf(r.up)).property !== null))
    .map((r) => ({ path: dotted(r.at), property: null, up: dotted(r.up), object: isObject(heldAt(ownData, r.at).value), atom: null, proposed: false, value: null, differs: false, why: 'no-property' }));

  const concepts = trees.map((c) => {
    const { rows, tooLarge } = under(c.primaries);
    const tree = !c.primaries.length ? 'none' : tooLarge ? 'too-large' : 'whole';
    // A property node under two nodes for one field stands at one place of the word's data, so it has one row.
    const stands = [...new Map(rows.map((n) => ({ key: n.tapestryKey, at: c.key && n.names ? [c.key, ...n.names] : null })).map((n) => [idOf([n.key, n.at]), n])).values()];
    const places = stands.map((n) => rowOf(n.key, n.at));
    if (!tooLarge && c.key) places.push(...without(c.key, new Set(stands.map((n) => idOf(n.at)))));
    return { tapestryKey: c.tapestryKey, name: c.name, tree, atoms: places.filter((p) => p.atom).length, places };
  });
  // A tree that isn't followed has no places. The Atoms of its section say their field all the same, so they are its own.
  trees.forEach((c, i) => {
    if (concepts[i].tree !== 'too-large') return;
    const its = (said ? said.places : []).filter((p) => p.at[0] === c.key && !inOne.has(p.atom));
    for (const p of its) inOne.add(p.atom);
    concepts[i].atoms = its.length;
  });
  return { concepts, unplaced: said ? said.places.length + said.unplaced - inOne.size : 0 };
}

// ── the sets on the way ─────────────────────────────────────────────────────────────────────────────────────────────

/** Each set above the node keyed $key, once: the sets it is in, the concepts whose superset it is, and whether it holds the node. */
const aboveStatement = ({ INIT, PROP, TERM }) => `MATCH (e:TapestryNode {tapestryKey: $key})<-[:${TERM}]-()<-[:${PROP}*0..]-(s:TapestryNode)
     WITH DISTINCT e, s
     OPTIONAL MATCH (s)<-[:${PROP}]-(up:TapestryNode)
     OPTIONAL MATCH (s)<-[:${INIT}]-(h:TapestryNode) WHERE h:ConceptHeader OR h:ListHeader
     RETURN s.tapestryKey AS tapestryKey, coalesce(s.tapestryValue, s.name) AS name, EXISTS { MATCH (s)-[:${TERM}]->(e) } AS holds,
            collect(DISTINCT up.tapestryKey) AS ups, collect(DISTINCT h.tapestryKey) AS headers`;

async function setsAbove(read, key) {
  const rows = (await read(aboveStatement(S.aliases()), { key })).filter((r) => keyed(r.tapestryKey));
  const below = new Map();
  for (const r of rows) for (const up of r.ups) below.set(up, (below.get(up) || []).concat(r));
  return (concept) => {
    const met = new Map(rows.filter((r) => r.headers.includes(concept)).map((r) => [r.tapestryKey, r]));
    // A Map gives what is added while it is gone through, so this ends when nothing below is new.
    for (const k of met.keys()) for (const r of below.get(k) || []) if (!met.has(r.tapestryKey)) met.set(r.tapestryKey, r);
    const own = (s) => (rows.some((r) => r.tapestryKey === s.tapestryKey && r.headers.includes(concept)) ? 0 : 1);
    return [...met.values()]
      .map((r) => ({ tapestryKey: r.tapestryKey, name: typeof r.name === 'string' && r.name !== '' ? r.name : null, superset: r.headers.length > 0, inside: r.ups.filter((k) => met.has(k)).sort(), holds: r.holds }))
      .sort((a, b) => own(a) - own(b) || nameOrder(a, b));
  };
}

module.exports = { WHY, placesFor, setsAbove };
