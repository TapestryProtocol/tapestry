'use strict';
/**
 * property-has-one-parent: every property node that hangs under anything hangs, by IS_A_PROPERTY_OF, under exactly one
 * node — a concept's primary property under its own concept's JSON schema node, by that link or by
 * IS_THE_PRIMARY_PROPERTY_FOR (ADR graph-operations-first-slice/0139 Decision 4), every other property under a Property:
 * its concept's primary property at the top level, or its parent property when nested (BIBLE §6; story
 * graph-operations-first-slice #45, ADR graph-operations-first-slice/0045 Decision 1 and Amendment 1). Its entry in the
 * rules document is docs/GRAPH_RULES.md, entry 11.
 *
 * It only reports. Its items are { node }, a tapestryKey; an item that isn't a Property, or that hangs under nothing,
 * gives no finding (the story's open question 3). scan(read, scope) lists the items a check over a scope judges
 * (Decision 2); it never judges.
 *
 * Each finding is { item, code, message } plus what rules check answers (Decision 3): node, primary, concepts, parents,
 * and either fix (the links rules repair takes off) or choice ({ why, wayOn }). A fix is planned only for a property
 * under one parent in its one concept's tree that also hangs on that concept's own JSON schema node, and only when that
 * concept is the instance's own (its header's author is the instance's assistant), firmware's marked so (Amendment 1).
 *
 * Its reads go through `read` and nothing else, and it requires what it reads with only when violations() or scan() runs.
 */

const L = require('../../lib/primaryPropertyLink');

const NAME = 'property-has-one-parent';
const MAX_DEPTH = 33;

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = (x) => (typeof x === 'string' && x.length > 0 ? x : null);
const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const uniq = (xs) => [...new Set(xs)];

function rels() {
  const K = require('../catalog/graph/_concepts');
  return K.rel();
}

// ── the reads, each over every item at once ──
const NODES = `UNWIND $keys AS key
  MATCH (p:TapestryNode {tapestryKey: key})
  WHERE p:Property AND NOT p:GraphChange
  RETURN key, coalesce(p.tapestryValue, p.name) AS name, p.uuid AS address, p.pubkey AS author`;
// What each node's IS_THE_PRIMARY_PROPERTY_FOR runs to: its header, its JSON schema node, or both (ADR 0139 Decision 4).
const PRIMARY_TO = (T) => `UNWIND $keys AS key
  MATCH ${L.direct('p:TapestryNode {tapestryKey: key}', 'x:TapestryNode', T)}
  RETURN key, x.tapestryKey AS tapestryKey, coalesce(x.tapestryValue, x.name) AS name, x.uuid AS address, x.pubkey AS author, labels(x) AS labels`;
// The header each is the primary property of, in either shape.
const PRIMARY_OF = (T) => `UNWIND $keys AS key
  MATCH ${L.up('p:TapestryNode {tapestryKey: key}', 'h:TapestryNode', T)}
  WHERE h:ConceptHeader OR h:ListHeader
  RETURN DISTINCT key, h.tapestryKey AS header`;
const JSONS = `UNWIND $keys AS key
  MATCH (p:TapestryNode {tapestryKey: key})-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
  RETURN key, t.value AS json`;
const PARENTS = (MEMBER) => `UNWIND $keys AS key
  MATCH (p:TapestryNode {tapestryKey: key})-[:${MEMBER}]->(up:TapestryNode)
  WHERE p:Property
  RETURN key, up.tapestryKey AS tapestryKey, coalesce(up.tapestryValue, up.name) AS name, up.uuid AS address, up.pubkey AS author, labels(up) AS labels`;
const SCHEMA_OF = (SCHEMA) => `UNWIND $keys AS key
  MATCH (s:TapestryNode {tapestryKey: key})-[:${SCHEMA}]->(h:TapestryNode)
  RETURN key, h.tapestryKey AS header`;
const TREES_OF = (T) => `UNWIND $keys AS key
  MATCH (p:TapestryNode {tapestryKey: key})-[:${T.MEMBER}*1..${MAX_DEPTH}]->${L.up('pp:Property', 'h:TapestryNode', T)}
  WHERE p:Property AND (h:ConceptHeader OR h:ListHeader)
  RETURN DISTINCT key, h.tapestryKey AS header`;
const HEADERS = `UNWIND $keys AS key
  MATCH (h:TapestryNode {tapestryKey: key})
  RETURN key, coalesce(h.tapestryValue, h.name) AS name, h.uuid AS address, h.pubkey AS author`;

/** rows → Map<key, [value]> of one column. */
function grouped(rows, col) {
  const out = new Map();
  for (const r of rows) {
    if (typeof r.key !== 'string' || typeof r[col] !== 'string') continue;
    if (!out.has(r.key)) out.set(r.key, []);
    if (!out.get(r.key).includes(r[col])) out.get(r.key).push(r[col]);
  }
  for (const v of out.values()) v.sort(byKey);
  return out;
}

// ── scan (Decision 2; its page, ADR graph-operations-first-slice/0053 Decision 3) ──
async function scan(read, scope, page) {
  const T = rels();
  const { MEMBER, SCHEMA } = T;
  const { pagedKeys, pageClauses } = require('./index');
  const keysOf = (rows) => rows.map((r) => r.key).filter((k) => typeof k === 'string' && k);
  let keys = [];
  if (!isObject(scope) || scope.kind === 'graph') {
    // The whole graph is read a page at a time, in key order; a concept's or a node's items are listed whole, and cut
    // below. Each read lists a property only when it has the label TapestryNode, as the judging reads find it (ADR
    // graph-operations-first-slice/0053 Decision 8).
    const { where, tail, params } = pageClauses('p.tapestryKey', page);
    // A primary property that points to its JSON schema node hangs by that link alone (ADR 0139 Decision 4).
    keys = keysOf(await read(`MATCH ${L.toSchema('p:Property', 'x:TapestryNode', 1, T)} WHERE p:TapestryNode AND (x:JSONSchema OR EXISTS { MATCH (p)-[:${MEMBER}]->(x) }) AND ${where} RETURN DISTINCT p.tapestryKey AS key${tail}`, params));
  } else if (scope.kind === 'concept') {
    const params = { key: scope.key };
    keys = [
      ...keysOf(await read(`MATCH ${L.up('pp:Property', 'h:TapestryNode {tapestryKey: $key}', T)} WHERE pp:TapestryNode RETURN DISTINCT pp.tapestryKey AS key`, params)),
      ...keysOf(await read(`MATCH (p:Property)-[:${MEMBER}*1..${MAX_DEPTH}]->${L.up('pp:Property', 'h:TapestryNode {tapestryKey: $key}', T)} WHERE p:TapestryNode RETURN DISTINCT p.tapestryKey AS key`, params)),
      ...keysOf(await read(`MATCH (p:Property)-[:${MEMBER}]->(js:JSONSchema)-[:${SCHEMA}]->(h:TapestryNode {tapestryKey: $key}) WHERE p:TapestryNode RETURN DISTINCT p.tapestryKey AS key`, params)),
    ];
  } else if (scope.kind === 'node') {
    keys = keysOf(await read('MATCH (p:TapestryNode {tapestryKey: $key}) WHERE p:Property AND NOT p:GraphChange RETURN p.tapestryKey AS key', { key: scope.key }));
  }
  return pagedKeys(keys, page).map((node) => ({ node }));
}

// ── violations (Decision 1) ──
async function violations(items, read) {
  const keys = uniq((items || []).map((it) => (isObject(it) && typeof it.node === 'string' ? it.node : null)).filter(Boolean));
  if (!keys.length) return [];
  const T = rels();
  const { MEMBER, SCHEMA } = T;
  const R = require('../reads');
  const K = require('../catalog/graph/_concepts');
  const own = R.ownKeys();

  // V1: the nodes, whether each is a primary property, and its parents.
  const nodes = new Map((await read(NODES, { keys })).filter((r) => typeof r.key === 'string').map((r) => [r.key, r]));
  const listed = (rows) => {
    const of = new Map();
    for (const r of rows) {
      if (typeof r.key !== 'string' || typeof r.tapestryKey !== 'string') continue;
      if (!of.has(r.key)) of.set(r.key, []);
      const list = of.get(r.key);
      if (!list.some((p) => p.tapestryKey === r.tapestryKey)) list.push({ ...r, labels: Array.isArray(r.labels) ? r.labels : [] });
    }
    return of;
  };
  const primaryTo = listed(await read(PRIMARY_TO(T), { keys: [...nodes.keys()] }));
  const parentsOf = listed(await read(PARENTS(MEMBER), { keys: [...nodes.keys()] }));

  // Judge each node's shape.
  const judged = [];
  for (const key of keys) {
    const n = nodes.get(key);
    if (!n) continue;
    const members = parentsOf.get(key) || [];
    const to = primaryTo.get(key) || [];
    const schemas = to.filter((x) => x.labels.includes('JSONSchema'));
    // What it hangs under: a primary property also under each JSON schema node it is the primary property for.
    const ups = [...members, ...schemas.filter((x) => !members.some((m) => m.tapestryKey === x.tapestryKey))].sort((a, b) => byKey(a.tapestryKey, b.tapestryKey));
    if (!ups.length) continue;
    judged.push({ key, n, ups, primary: to.length > 0, schemas, headers: to.filter((x) => !schemas.includes(x)).map((x) => x.tapestryKey).sort(byKey) });
  }
  if (!judged.length) return [];

  // The shape, from V1 alone, with one more read for what the primary properties hang under.
  const primaryParents = uniq(judged.filter((j) => j.primary).flatMap((j) => j.ups.map((u) => u.tapestryKey)));
  const schemaOfPrimaryParents = primaryParents.length ? grouped(await read(SCHEMA_OF(SCHEMA), { keys: primaryParents }), 'header') : new Map();
  // What a primary property that points to a JSON schema node says of itself: the headers its JSON names, by address.
  const pointing = judged.filter((j) => j.schemas.length);
  const saysOf = new Map();
  const addressOf = new Map();
  if (pointing.length) {
    for (const r of await read(JSONS, { keys: pointing.map((j) => j.key) })) {
      const json = K.readJson(r.json);
      const of = isObject(json) && isObject(json.word) && Array.isArray(json.word.coreMemberOf) ? json.word.coreMemberOf : [];
      saysOf.set(r.key, of.map((m) => (isObject(m) ? text(m.uuid) : null)).filter(Boolean));
    }
    const over = uniq(pointing.flatMap((j) => j.schemas.flatMap((x) => schemaOfPrimaryParents.get(x.tapestryKey) || [])));
    for (const r of await read(HEADERS, { keys: over })) addressOf.set(r.key, text(r.address));
  }
  /** Whether a primary property that points to a JSON schema node is in place: that node alone, of its own concept. */
  const inPlace = ({ key, ups, schemas, headers }) => {
    const of = schemaOfPrimaryParents.get(schemas[0].tapestryKey) || [];
    const says = saysOf.get(key) || [];
    return ups.length === 1 && of.length > 0 && headers.every((h) => of.includes(h)) && (!says.length || of.some((h) => says.includes(addressOf.get(h))));
  };
  const shaped = [];
  for (const j of judged) {
    const { ups, primary } = j;
    const primaryFor = uniq([...j.headers, ...j.schemas.flatMap((x) => schemaOfPrimaryParents.get(x.tapestryKey) || [])]).sort(byKey);
    let code = null;
    if (primary) {
      const ownSchema = j.schemas.length ? inPlace(j) : ups.length === 1 && ups[0].labels.includes('JSONSchema') && (schemaOfPrimaryParents.get(ups[0].tapestryKey) || []).some((h) => primaryFor.includes(h));
      if (!ownSchema) code = 'primary-property-misplaced';
    } else if (ups.length > 1) code = 'more-than-one-parent';
    else if (!ups[0].labels.includes('Property')) code = 'parent-not-a-property';
    if (code) shaped.push({ ...j, primaryFor, code });
  }
  if (!shaped.length) return [];

  // V2, for the findings alone: what each parent is, and whose trees hold the node and its property parents.
  const parentKeys = uniq(shaped.flatMap((f) => f.ups.map((u) => u.tapestryKey)));
  const parentPrimary = grouped(await read(PRIMARY_OF(T), { keys: parentKeys }), 'header');
  const parentSchema = grouped(await read(SCHEMA_OF(SCHEMA), { keys: parentKeys }), 'header');
  const propertyParents = parentKeys.filter((k) => shaped.some((f) => f.ups.some((u) => u.tapestryKey === k && u.labels.includes('Property'))));
  const trees = grouped(await read(TREES_OF(T), { keys: uniq([...shaped.filter((f) => !f.primary).map((f) => f.key), ...propertyParents]) }), 'header');
  const findings0 = shaped.map((f) => ({ ...f, concepts: f.primary ? f.primaryFor : (trees.get(f.key) || []) }));

  // The headers the findings name, read once.
  const headerKeys = uniq(findings0.flatMap((f) => [...f.concepts, ...f.ups.flatMap((u) => [...(parentPrimary.get(u.tapestryKey) || []), ...(parentSchema.get(u.tapestryKey) || []), ...(trees.get(u.tapestryKey) || [])])]));
  const headers = new Map((await read(HEADERS, { keys: headerKeys })).filter((r) => typeof r.key === 'string').map((r) => [r.key, r]));
  const ta = K.assistant();
  const conceptOf = (h) => {
    const r = headers.get(h) || {};
    const address = text(r.address);
    return { tapestryKey: h, name: text(r.name), address, author: text(r.author), own: !!ta && text(r.author) === ta, firmware: K.isFirmware(address) };
  };
  const nameOfConcept = (h) => (conceptOf(h).name ? `"${conceptOf(h).name}"` : h);

  const out = [];
  for (const f of findings0) {
    const concepts = f.concepts.map(conceptOf);
    const mine = new Set(f.concepts);
    const parents = f.ups.map((u) => {
      const base = R.nodeOf({ tapestryKey: u.tapestryKey, name: u.name, address: u.address, author: u.author }, own);
      const pp = parentPrimary.get(u.tapestryKey) || [];
      const sc = parentSchema.get(u.tapestryKey) || [];
      let kind;
      let of;
      if (pp.length && u.labels.includes('Property')) { kind = 'primary-property'; of = pp; } else if (u.labels.includes('Property')) { kind = 'property'; of = trees.get(u.tapestryKey) || []; } else if (u.labels.includes('JSONSchema')) { kind = 'json-schema'; of = sc; } else { kind = 'other'; of = []; }
      const inMine = of.filter((h) => mine.has(h));
      return { ...base, kind, concept: inMine[0] || of[0] || null, ofItsConcept: inMine.length > 0, _of: of };
    });
    const node = R.nodeOf({ tapestryKey: f.key, name: f.n.name, address: f.n.address, author: f.n.author }, own);
    const label = `${concepts.length === 1 ? `${nameOfConcept(concepts[0].tapestryKey)}'s ` : ''}${f.primary ? 'primary property' : 'property'} ${node.name || f.key} (${f.key})`;
    const names = parents.map((p) => p.name || p.tapestryKey);
    const message = f.primary
      ? `${label} hangs under ${parents.length === 1 ? `${names[0]}, which isn't its own concept's JSON schema node` : `${parents.length} nodes, ${names.join(' and ')}`}, where a primary property hangs under its own concept's JSON schema node alone`
      : `${label} hangs under ${parents.length === 1 ? `${names[0]}, which isn't a property` : `${parents.length} nodes, ${names.join(' and ')}`}, where a property hangs under one: its concept's primary property, or its parent property`;

    let fix = null;
    let choice = null;
    if (f.code === 'more-than-one-parent' && f.concepts.length === 1) {
      const H = f.concepts[0];
      const tree = parents.filter((p) => p.kind === 'primary-property' || p.kind === 'property');
      const rest = parents.filter((p) => !tree.includes(p));
      const shapeFixable = tree.length === 1 && tree[0]._of.includes(H) && rest.length > 0 && rest.every((p) => p.kind === 'json-schema' && p._of.includes(H));
      if (shapeFixable) {
        const c = conceptOf(H);
        if (c.own) {
          fix = { concept: H, removes: rest.map((p) => ({ type: MEMBER, from: f.key, to: p.tapestryKey })), firmware: c.firmware };
        } else {
          choice = {
            why: `${nameOfConcept(H)}'s property tree is its author's claim (${c.author || 'unknown'}), not this instance's own: its header's author isn't the instance's assistant (design D4)`,
            wayOn: "rules repair changes only the instance's own concepts, and firmware's with firmwareOverride. The concept's author changes it, in their own letters.",
          };
        }
      }
    }
    if (!fix && !choice) choice = choiceFor(f, parents, concepts, nameOfConcept);
    out.push({
      item: { node: f.key }, code: f.code, message,
      node, primary: f.primary, concepts: concepts.map(({ tapestryKey, name, address, own: o, firmware }) => ({ tapestryKey, name, address, own: o, firmware })),
      parents: parents.map(({ _of, ...p }) => p), fix, choice,
    });
  }
  return out.sort((a, b) => byKey(a.node.tapestryKey, b.node.tapestryKey));
}

const NO_OPERATION_YET = "No operation takes one of its links out yet: the property writes, graph remove-property among them, refuse its concept (tangled-tree). A later repair, or the owner, decides which link stays.";

/** Why a finding has no fix, and how to go on (Decision 3). */
function choiceFor(f, parents, concepts, nameOfConcept) {
  if (f.code === 'primary-property-misplaced') {
    return {
      why: `a primary property hangs under its own concept's JSON schema node alone, and this one hangs under ${parents.map((p) => p.name || p.tapestryKey).join(' and ')}`,
      wayOn: "POST /api/normalize/skeleton rebuilds a concept's missing core nodes; otherwise the owner decides. No operation takes out one of its links yet.",
    };
  }
  if (f.code === 'parent-not-a-property') {
    const p = parents[0];
    if (p.kind === 'json-schema') {
      return {
        why: `its only parent is ${p.name || p.tapestryKey}, a JSON schema node, so it is in no concept's property tree, as today's create-property hung a top-level property`,
        wayOn: "The concept's property writes give its field a node in its tree: graph add-property, or graph set-schema. Nothing takes this node out yet.",
      };
    }
    return {
      why: `its only parent is ${p.name || p.tapestryKey}, which is neither a property nor a JSON schema node`,
      wayOn: "No operation moves it yet: a later repair, or the owner, decides.",
    };
  }
  if (concepts.length > 1) {
    return { why: `it hangs in the property trees of ${concepts.length} concepts (${concepts.map((c) => nameOfConcept(c.tapestryKey)).join(', ')}), where a property node is one concept's`, wayOn: NO_OPERATION_YET };
  }
  const tree = parents.filter((p) => p.kind === 'primary-property' || p.kind === 'property');
  const others = parents.filter((p) => p.kind === 'json-schema' && !p.ofItsConcept);
  if (others.length) {
    return {
      why: `besides its place in its tree, it hangs on ${others.map((p) => p.name || p.tapestryKey).join(' and ')}, another concept's JSON schema node, so which concept it is a field of isn't for the repair to guess`,
      wayOn: NO_OPERATION_YET,
    };
  }
  if (tree.length > 1) return { why: `it hangs under ${tree.length} properties of its concept's tree, where a property hangs under one`, wayOn: NO_OPERATION_YET };
  return { why: `it hangs under ${parents.length} nodes, and no one of them is plainly the extra one`, wayOn: NO_OPERATION_YET };
}

module.exports = {
  name: NAME,
  summary: 'Every property node that hangs under anything hangs under exactly one node: a primary property under its own concept\'s JSON schema node, every other property under a property.',
  refuses: false,
  refusals: [],
  violations,
  scan,
  fixes: true,
};
