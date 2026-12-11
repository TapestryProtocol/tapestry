'use strict';
/**
 * What graph adopt does with the graph (story dlist-watchlist #4; ADR dlist-watchlist/0004 Decisions 2, 3, 5 and 7).
 *
 *   setUp(read)                      the set-up check (Decision 2) → { ta, owner, watchlist, externalSource, sourceType,
 *                                    nostr, missing }: each concept as _fields.js's conceptOf gives it (with its plural),
 *                                    `nostr` the tapestryKey of source type's own element "nostr", and `missing` each
 *                                    piece that isn't there, in words
 *   watchlistOf(read, watchlist)     the instance's own Watchlist entries, by the header each watches → Map(zTag →
 *                                    [{ key, name, zTag, conceptTapestryKey }]) (Decision 3)
 *   externalSourcesByBTag(read, externalSource, { ref })
 *                                    the instance's own external sources by their bTag → Map(bTag → [{ key, name,
 *                                    linked }]), linked when something links to one by SOURCED_FROM. With ref, only those
 *                                    whose JSON text holds it, escaped as a JSON string, are read (Decision 7.2's
 *                                    narrowing; Amendment 3.4)
 *   conceptFor(read, key)            the watched concept an entry names, with its plural, or null (no-concept)
 *   adoptOne(inputs, ctx)            one item, in the write transaction ctx.tx (Decision 7) → { data, changes }
 *   Answer                           what adoptOne throws to roll its transaction back and still answer: the dry run's
 *                                    sentinel, and an item found adopted under the lock
 *
 * The concepts are found by handle, built from the assistant's key at the call (K.assistant()), never a literal. The
 * element writes' apply functions are required when called: create-element, add-to-concept and add-relationship.
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

const R = require('../../reads');
const { isRefusal } = require('../../refusal');
const K = require('./_concepts');
const F = require('./_fields');
const S = require('./_sets');
const { types, walkOf } = require('./_walk');

const SLUGS = Object.freeze({ watchlist: 'watchlist-for-dlists', externalSource: 'external-source', sourceType: 'source-type' });
const SOURCED_FROM = 'SOURCED_FROM';
/** create-element's refusals that tolerate can let through: the item path, tolerated (Decision 7.3). */
const TOLERABLE = Object.freeze(['invalid-fields', 'value-not-allowed', 'bad-fields']);

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const isText = (x) => typeof x === 'string' && x.length > 0;

/** What adoptOne throws to answer with its transaction rolled back. */
class Answer {
  constructor(data) { this.data = data; }
}

/** The tapestryKey of the concept header at `uuid`, or null. */
async function headerAt(read, uuid) {
  const rows = await read(
    `MATCH (h:TapestryNode {uuid: $uuid})
     WHERE (h:ConceptHeader OR h:ListHeader) AND NOT h:GraphChange
     RETURN h.tapestryKey AS key`,
    { uuid },
  );
  const hit = rows.find((r) => isText(r.key));
  return hit ? hit.key : null;
}

/** A concept by tapestryKey, as conceptOf gives it, with its plural from its header; null when it isn't a concept header. */
async function conceptFor(read, key) {
  const c = await F.conceptOf(read, key);
  if (!c) return null;
  const [h] = await K.headersByKey(read, [key]);
  const plural = h && h.names && isText(h.names.plural) ? h.names.plural : null;
  const singular = (h && h.names && isText(h.names.singular) && h.names.singular) || c.name || c.oKey || 'element';
  return { ...c, plural: plural || `${singular}s` };
}

/** The set-up check (Decision 2): every piece graph adopt needs, and each one missing, in words. */
async function setUp(read) {
  const missing = [];
  const owner = R.ownerKey();
  const ta = K.assistant();
  if (!owner) missing.push("the owner's pubkey isn't configured (BRAINSTORM_OWNER_PUBKEY)");
  if (!ta) missing.push("this instance's assistant key isn't known");
  const out = { ta, owner, watchlist: null, externalSource: null, sourceType: null, nostr: null, missing };
  if (!ta) return out;
  const find = async (slug, words) => {
    const handle = `39998:${ta}:${slug}`;
    const key = await headerAt(read, handle);
    const c = key ? await conceptFor(read, key) : null;
    if (!c || !c.oKey) missing.push(`the ${words} concept (${handle}) isn't in the graph`);
    return c && c.oKey ? c : null;
  };
  out.watchlist = await find(SLUGS.watchlist, 'Watchlist for DLists');
  out.externalSource = await find(SLUGS.externalSource, 'external source');
  out.sourceType = await find(SLUGS.sourceType, 'source type');
  if (out.sourceType) {
    const X = require('./_elements');
    const [nostr] = await X.repeatsOf(read, { concept: out.sourceType.key, name: 'nostr', authors: R.ownKeys(), address: null });
    if (nostr) out.nostr = nostr.key;
    else missing.push(`source type (${out.sourceType.uuid}) has no element of this instance's own named "nostr", which each external source names as its sourceType`);
  } else {
    missing.push('so source type\'s element "nostr" can\'t be found either');
  }
  // relationship-type-allowed, run as the write path runs a guard, with the item's ends left out (Decision 2).
  const { findRule } = require('../../rules');
  const rule = findRule('relationship-type-allowed');
  if (!rule) throw new Error("the rule relationship-type-allowed isn't loaded");
  const found = await rule.violations([{ type: SOURCED_FROM }], read);
  if (found && found.length) missing.push(`the relationship type ${SOURCED_FROM} (sourced from) can't be used: ${found[0].message}`);
  return out;
}

/** The instance's own elements of `concept`, each with its section under the concept's key, read as the graph holds it. */
async function ownElements(read, concept, { contains = null } = {}) {
  const T = types();
  const rows = await read(
    `${walkOf(T, { fromConcept: true, direct: false })}
     WITH DISTINCT e
     ${contains === null ? '' : "MATCH (e)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'}) WHERE t.value CONTAINS $contains"}
     RETURN DISTINCT e.tapestryKey AS key`,
    { key: concept.key, contains },
  );
  const keys = [...new Set(rows.map((r) => r.key).filter(isText))].sort();
  if (!keys.length) return [];
  const M = require('./_memberships');
  const nodes = await M.nodesWithJson(read, keys);
  const own = R.ownKeys();
  const out = [];
  for (const key of keys) {
    const got = nodes.get(key);
    if (!got) continue;
    // Only the instance's own: no author, or one of its own keys (Decision 3).
    if (got.facts.author && !own.includes(got.facts.author)) continue;
    let view;
    try { view = M.jsonFrom(got.facts, got.row, got.tags, M.keptIn(got.facts), { letter: true }).view; } catch { continue; }
    out.push({ key, name: got.facts.name, section: isObject(view[concept.oKey]) ? view[concept.oKey] : {} });
  }
  return out;
}

/** The instance's own Watchlist entries, by the header each watches (Decision 3). */
async function watchlistOf(read, watchlist) {
  const out = new Map();
  for (const e of await ownElements(read, watchlist)) {
    const zTag = isText(e.section.zTag) ? e.section.zTag : null;
    if (!zTag) continue;
    if (!out.has(zTag)) out.set(zTag, []);
    out.get(zTag).push({ key: e.key, name: e.name, zTag, conceptTapestryKey: isText(e.section.conceptTapestryKey) ? e.section.conceptTapestryKey : null });
  }
  return out;
}

/** The instance's own external sources by bTag, each with whether something links to it by SOURCED_FROM. */
async function externalSourcesByBTag(read, externalSource, { ref = null } = {}) {
  // The address as the stored JSON text writes it: a d tag holding ", \ or a control character is escaped there (Amendment 3.4).
  const contains = ref === null ? null : JSON.stringify(ref).slice(1, -1);
  const list = (await ownElements(read, externalSource, { contains })).filter((e) => isText(e.section.bTag) && (ref === null || e.section.bTag === ref));
  const out = new Map();
  if (!list.length) return out;
  const rows = await read(
    `MATCH (x:TapestryNode)-[:${SOURCED_FROM}]->(e:TapestryNode)
     WHERE e.tapestryKey IN $keys AND NOT x:GraphChange
     RETURN DISTINCT e.tapestryKey AS key`,
    { keys: list.map((e) => e.key) },
  );
  const linked = new Set(rows.map((r) => r.key));
  for (const e of list) {
    if (!out.has(e.section.bTag)) out.set(e.section.bTag, []);
    out.get(e.section.bTag).push({ key: e.key, name: e.name, linked: linked.has(e.key) });
  }
  return out;
}

/** An item's name: its name tag, else its section's name; null when it has neither. */
function nameOf(event, section) {
  const t = event.tags.find((x) => x[0] === 'name');
  if (t && isText(t[1]) && t[1].trim()) return t[1];
  return section && isText(section.name) && section.name.trim() ? section.name : null;
}

/** The item's section under the watched concept's key, from its json tag; {} when it has none. */
function sectionOf(event, oKey) {
  const t = event.tags.find((x) => x[0] === 'json');
  if (!t || !isText(t[1])) return {};
  try { const j = JSON.parse(t[1]); return isObject(j) && isObject(j[oKey]) ? j[oKey] : {}; } catch { return {}; }
}

/** What an item without a name, or a second external source of one name, is told apart by: its d tag, or its id's first 8. */
function shortOf(event) {
  const d = event.kind === 39999 ? event.tags.find((x) => x[0] === 'd') : null;
  return d && isText(d[1]) ? d[1] : event.id.slice(0, 8);
}

/** The external source's description (Decision 7.5). */
function sourceDescription(name, concept, path) {
  return path === 'own-element'
    ? `The ${name} in our ${concept.plural} is our own element, adopted from this author's item on a watched DList.`
    : `The ${name} in our ${concept.plural} is this author's item, adopted from a watched DList.`;
}

/**
 * One item (Decision 7), in ctx.tx. inputs: { event, ref, author, rank, concept (conceptFor's), set (setUp's), dryRun }.
 * → { data, changes } for the write path; throws Answer for an item found adopted under the lock, and for a dry run.
 */
async function adoptOne(inputs, ctx) {
  const { event, ref, author, rank, concept, set, dryRun } = inputs;
  const { tx } = ctx;
  const read = (cypher, params) => tx.read(cypher, params);
  const answer = { item: ref, author, outcome: 'adopted', reason: null, detail: null, path: null, tolerated: [], nameTaken: false, rank, element: null, externalSource: null, reused: false };
  const changes = [];

  // 1. The lock on the watched concept's header: two adopts into one concept go one at a time.
  await S.lockNode(tx, concept.key);

  // 2. Adopted already, under the lock: an own external source naming the item that something links to.
  const named = (await externalSourcesByBTag(read, set.externalSource, { ref })).get(ref) || [];
  const linked = named.find((s) => s.linked);
  if (linked) {
    throw new Answer({ ...answer, outcome: 'skipped', reason: 'already-adopted', detail: `The external source ${linked.key} names ${ref}, and something links to it by ${SOURCED_FROM}: the item is adopted already. Nothing changed.`, change: null });
  }
  const reuse = named[0] || null;

  // 3. The path: create-element's answer decides it (create-element runs its rules before it writes anything).
  const section = sectionOf(event, concept.oKey);
  const name = nameOf(event, section);
  const fields = Object.fromEntries(Object.entries(section).filter(([k]) => k !== 'name' && k !== 'slug'));
  let path = 'item';
  if (name) {
    try {
      const made = await require('./create-element').apply({ concept: concept.key, name, fields }, ctx);
      if (made.data.outcome === 'created') {
        path = 'own-element';
        answer.element = made.data.element.tapestryKey;
        changes.push(...made.changes);
      } else {
        // Decision 8: the owner's own element has the name; the item comes in as its author's node beside it.
        answer.nameTaken = true;
        answer.detail = `This instance's own element ${made.data.element.tapestryKey} of ${concept.uuid || concept.key} already has the name ${JSON.stringify(name)}, so the item came in as its author's node beside it, and that element is left as it is.`;
      }
    } catch (err) {
      if (!isRefusal(err) || !TOLERABLE.includes(err.code)) throw err;
    }
  }

  // 4. The item path: the event recorded in this transaction, then added to the concept with tolerate.
  if (path === 'item') {
    const L = require('../import/_letters');
    // Guarded as the write is: for a held caller, the recording is judged too, as import nostr's is (ADR
    // graph-operations-first-slice/0124 Decision 2), with no ruling, since graph adopt takes none (story
    // graph-operations-first-slice #126, review round 1, finding 1).
    const rec = await L.record(tx, event, { own: R.ownKeys(), caller: ctx.caller, guarded: require('../../protected').isGuarded(ctx.caller) });
    if (rec.outcome === 'own' || !isText(rec.node)) throw new Error(`the item ${ref} couldn't be recorded as its author's node (${rec.outcome})`);
    const added = await require('./add-to-concept').apply({ node: rec.node, concept: concept.key, tolerate: true }, ctx);
    answer.element = rec.node;
    answer.tolerated = added.data.tolerated;
    changes.push(...added.changes);
    if (answer.tolerated.length) {
      const M = require('./_memberships');
      const note = `${M.say.toleratedNote(concept)} Fill in what it lacks with graph update-node.`;
      answer.detail = answer.detail ? `${answer.detail} ${note}` : note;
    }
  }
  answer.path = path;

  // 5. The external source: an unlinked one naming the item reused, else a new one.
  const label = name || shortOf(event);
  if (reuse) {
    answer.externalSource = reuse.key;
    answer.reused = true;
  } else {
    const make = (sourceName) => require('./create-element').apply({
      concept: set.externalSource.key,
      name: sourceName,
      fields: { description: sourceDescription(label, concept, path), sourceType: `tapestry:${set.nostr}`, bTag: ref, bTagType: path === 'own-element' ? 'pointer' : 'inherit' },
    }, ctx);
    const base = `${label}, from ${author.slice(0, 8)}`;
    let made = await make(base);
    // The name taken: by one naming this item, it is that one; by one naming another, the name gains the item's d tag.
    const otherBTag = (m) => m.data.outcome === 'already-exists' && m.data.differs.some((d) => d.input === 'fields.bTag');
    if (otherBTag(made)) made = await make(`${base} (${shortOf(event)})`);
    if (otherBTag(made)) throw new Error(`the external source names ${JSON.stringify(base)} and ${JSON.stringify(`${base} (${shortOf(event)})`)} are both taken by external sources of other items`);
    answer.externalSource = made.data.element.tapestryKey;
    if (made.data.outcome === 'created') changes.push(...made.changes);
    else answer.reused = true;
  }

  // 6. The link.
  const link = await require('./add-relationship').apply({ from: answer.element, to: answer.externalSource, type: SOURCED_FROM }, ctx);
  changes.push(...link.changes);

  // 7. The change entry's own line.
  changes.push({ change: 'item-adopted', item: ref, author, concept: concept.key, path, tolerated: answer.tolerated, element: answer.element, externalSource: answer.externalSource, reused: answer.reused });
  if (dryRun) throw new Answer({ ...answer, change: null });
  return { data: answer, changes };
}

module.exports = { SLUGS, SOURCED_FROM, Answer, setUp, conceptFor, watchlistOf, externalSourcesByBTag, adoptOne };
