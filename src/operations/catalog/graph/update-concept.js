'use strict';
/**
 * graph update-concept — change a concept's names, slug or description (catalog §2; story graph-operations-first-slice
 * #16, AC5–AC8; ADR graph-operations-first-slice/0016 Decisions 2, 4–6, 9–11).
 *
 * A write through the write path, with no guard: a slug is checked for its shape, and refused when the firmware names
 * one of its concepts by it (story graph-operations-first-slice #103, ADR graph-operations-first-slice/0103 Decision 6;
 * another own concept may hold it). It is safe to repeat by the concept and its fields, it records a change entry for
 * each field it changes, and it signs nothing. A rename follows the Dictionary's rule (src/lib/conceptHeaderEdit.js):
 * the names, and the titles and core-node names made from them, change; the concept's slugs, key, labels, address and
 * tapestryKeys don't, so its elements, schema and field marks go on working. A header whose JSON holds no oKeys has its
 * singular name's key, which a rename moves: such a rename is refused key-in-use when another own concept holds the new
 * key, and the answer gives the key and slug as the write leaves them (ADR 0103 Decision 6). Only this instance's own
 * concepts change: not firmware's, and not another author's.
 *
 * It takes two locks before it reads: C1, which every concept write takes first, then the concept's own header, which
 * the property writes take (ADR graph-operations-first-slice/0018 Decision 11 and Amendment 4, item 1; story #43). So it
 * goes one at a time with create-concept and other updates, and with every write that takes the concept's header: the
 * property writes, mark-field, create-element, update-node and delete-node.
 *
 * A new slug for one of the concepts firmware's code looks up by name, with firmware safety off, is refused
 * load-bearing, naming its case, `loadBearing: 'concept-slug'` (story firmware-safety-switch #4, ADR
 * firmware-safety-switch/0004, Implementation notes "Server").
 *
 * A rename changes the concept's property tree by the same rule as its core nodes: what it changed in the JSON schema
 * changes on the property node at that place, where the node still holds the old value (_properties.js's renamedTree).
 * After the commit, each node changed has its JSON in the Tapestry LMDB built again; a call that changes nothing builds
 * it for every core node and property node, so a repeat retries one that failed (story graph-operations-first-slice
 * #133, ADR graph-operations-first-slice/0133).
 *
 * A new singular name reaches the concept's elements too: create-element wrote the old one into each element's word block,
 * as "gadget: spoon", and it follows in the same transaction wherever an element of the instance's own still holds it, or
 * holds a name the change entries say the concept had before. A call that changes nothing mends those as well, and refreshes
 * the elements whose stored name is behind the graph's (story graph-operations-first-slice #134, ADR
 * graph-operations-first-slice/0134).
 */

const { CHANGE_ENTRY } = require('../../changes');
const { refusal } = require('../../refusal');
const N = require('./_nodes');
const K = require('./_concepts');
const E = require('./_eventless');
const S = require('./_sets');
const FS = require('./_firmwareSafety');
const P = require('./_properties');
const X = require('./_elements');
const F = require('./_fields');
const R = require('../../reads');
const { REFUSALS: FORMATS } = require('../../formats');
const { types } = require('./_walk');

const SLUG_PATTERN = '^[a-z0-9]+(-[a-z0-9]+)*$';
const FIELDS = Object.freeze(['name', 'plural', 'slug', 'description']);
/** The nodes still behind, in the property writes' shape, with what a repeat of this call does. */
const CACHE_NOT_REBUILT = Object.freeze({
  ...P.CACHE_NOT_REBUILT,
  description: "Each node this call refreshes whose JSON in the Tapestry LMDB could not be brought in line with the graph after the commit; empty when all were. The same call again, or any call that gives only values the concept holds, tries its core nodes, its property nodes and the elements still behind again",
});
/** The order the work after the commit takes a concept's nodes in: its property nodes go where `null` stands, its two sets last. */
const REFRESH_ORDER = Object.freeze(['conceptHeader', 'jsonSchema', 'primaryProperty', null, 'propertyTreeGraph', 'conceptGraph', 'coreNodesGraph', 'properties', 'superset']);
/** The answer's cacheOutOfDate and cacheNotRebuilt before the work after the commit: the nodes of `roles`, and `properties` ({ key, name }). */
function toRefresh(facts, roles, properties) {
  const list = REFRESH_ORDER.flatMap((role) => {
    if (role === null) return properties;
    const n = roles.includes(role) ? facts.nodes[role] : null;
    return n ? [{ key: n.key, name: n.name }] : [];
  });
  return { cacheOutOfDate: list.length > 0, cacheNotRebuilt: P.notYetRebuilt(list) };
}
/** The concept's section of its JSON schema, from the schema node's JSON; null when it holds none. */
const sectionOf = (json, oKey) => {
  const doc = json && json.jsonSchema;
  return doc && P.isObject(doc.properties) && P.isObject(doc.properties[oKey]) ? doc.properties[oKey] : null;
};

// ── the elements a rename reaches (ADR graph-operations-first-slice/0134) ──
/** How many elements one statement locks, reads or writes (Decision 5). */
const BATCH = 1000;
const inBatches = (list) => Array.from({ length: Math.ceil(list.length / BATCH) }, (_, i) => list.slice(i * BATCH, (i + 1) * BATCH));
const titleOf = (singular) => require('../../../lib/conceptNames').toTitleName(singular);
/** The title a header gives its elements, as elementJson takes it: its JSON's singular title, else its name's. */
function headerTitle(json, singular) {
  const t = json && P.isObject(json.conceptHeader) && P.isObject(json.conceptHeader.oTitles) ? json.conceptHeader.oTitles.singular : null;
  return typeof t === 'string' && t ? t : titleOf(singular);
}

/**
 * The names and slugs the concept has held: `h`'s own, and those its concept-updated change entries give (Decision 3); and
 * its key, null when its header's JSON holds none, since the key its name gives then moves with a rename.
 */
async function heldBy(read, h, singular) {
  const names = new Set([singular]);
  const slugs = new Set([h.slug, h.madeSlug]);
  for (const r of await read('MATCH (c:GraphChange) WHERE $key IN c.keys RETURN c.changes AS changes', { key: h.key })) {
    let changes;
    try { changes = JSON.parse(r.changes); } catch { continue; }
    for (const c of Array.isArray(changes) ? changes : []) {
      if (!c || c.change !== 'concept-updated' || c.concept !== h.key) continue;
      const to = c.field === 'name' ? names : c.field === 'slug' ? slugs : null;
      if (to) { to.add(c.was); to.add(c.now); }
    }
  }
  const text = (set) => [...set].filter((v) => typeof v === 'string' && v);
  // The header's own title first: one its owner wrote by hand is what its elements were made with.
  return { held: [{ name: singular, title: headerTitle(h.json, singular) }, ...text(names).map((name) => ({ name, title: titleOf(name) }))], slugs: text(slugs), oKey: K.followsOf(h.json).keyFollowsName ? null : h.oKey };
}

/**
 * The instance's own elements, anywhere in the concept's class thread, once each is locked (Decisions 1 and 4) →
 * [{ key, uuid, name, hasLetter, tags, json }]: tags its json tags' keys. One whose JSON can't be read, whose json tags differ, or
 * whose json tag has no tapestryKey is left out: it stays as it is. So does one of firmware's own nodes while firmware
 * safety is on, and the installed-firmware record always, as in graph update-node (Amendment 1).
 */
async function ownElements(tx, read, concept) {
  const T = types();
  const found = await read(
    `MATCH (h:TapestryNode {tapestryKey: $key})
     WHERE h:ConceptHeader OR h:ListHeader
     MATCH (h)-[:${T.INIT}]->(:Superset)-[:${T.PROP}*0..]->()-[:${T.TERM}]->(e:TapestryNode)
     WITH DISTINCT e
     WHERE e.pubkey IN $own
     RETURN e.tapestryKey AS key, e.uuid AS uuid`,
    { key: concept, own: R.ownKeys() },
  );
  const locked = FS.firmwareLocked();
  const firmwares = (uuid) => K.isFirmware(uuid) || Boolean(X.firmwareElementOf(uuid));
  const out = [];
  for (const keys of inBatches(found.filter((r) => !K.isInstalledRecord(r.uuid) && !(locked && firmwares(r.uuid))).map((r) => r.key).filter((k) => typeof k === 'string').sort())) {
    await S.lockNodes(tx, keys);
    const rows = await read(
      `MATCH (e:TapestryNode)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
       WHERE e.tapestryKey IN $keys
       RETURN e.tapestryKey AS key, e.uuid AS uuid, coalesce(e.tapestryValue, e.name) AS name, e.id IS NOT NULL AS hasLetter, t.tapestryKey AS tag, t.value AS value`,
      { keys },
    );
    const byKey = new Map();
    for (const r of rows) byKey.set(r.key, [...(byKey.get(r.key) || []), r]);
    for (const [key, tags] of byKey) {
      if (tags.some((t) => typeof t.tag !== 'string' || t.value !== tags[0].value)) continue;
      const { json } = F.readJson(tags[0].value);
      if (P.isObject(json)) out.push({ key, uuid: tags[0].uuid, name: tags[0].name, hasLetter: tags[0].hasLetter === true, tags: tags.map((t) => t.tag), json });
    }
  }
  return out;
}

/** The elements that follow the concept to the names `now`: [{ key, name, hasLetter, rows, was }], rows their json tags'. */
function followers(elements, h, headers, { held, slugs, oKey }, now) {
  return elements.flatMap((e) => {
    const f = X.followConcept(e.json, { name: e.name, made: X.madeIn(e.uuid, h.uuid, headers), held, slugs, oKey, now });
    return f ? [{ key: e.key, name: e.name, hasLetter: e.hasLetter, was: f.was, rows: e.tags.map((key) => ({ key, props: { value: JSON.stringify(f.json) } })) }] : [];
  });
}

/** The elements whose stored name or title isn't the graph's (Decision 7). One with no stored entry isn't behind. */
function behind(elements) {
  const { tapestryJsonOf } = require('./_schemas');
  return elements.filter((e) => {
    const word = P.isObject(e.json.word) ? e.json.word : {};
    let stored;
    try { stored = tapestryJsonOf(e.key); } catch { return true; }
    if (!stored.json) return false;
    const held = P.isObject(stored.json.word) ? stored.json.word : {};
    return ['name', 'title'].some((k) => typeof word[k] === 'string' && word[k] !== held[k]);
  });
}

/** Writes the followers' JSON, and word's marked name and title on them (Decisions 5 and 9) → the entry's changes. */
async function writeFollowers(tx, read, concept, list, now) {
  for (const rows of inBatches(list.flatMap((e) => e.rows))) {
    const written = await F.writeCopies(tx, rows);
    if (written !== rows.length) throw new Error(`the update wrote ${written} of ${rows.length} elements' JSON: one went missing while it was written`);
  }
  const byName = new Map();
  for (const e of list) byName.set(e.was, [...(byName.get(e.was) || []), e.key]);
  const changes = [...byName.keys()].sort().map((was) => ({ change: 'elements-renamed', concept, nodes: byName.get(was).sort(), count: byName.get(was).length, was, now }));
  if (!list.length) return changes;
  const uuid = K.firmwareUuid('word');
  const [word] = uuid ? await read('MATCH (h:TapestryNode {uuid: $uuid}) WHERE h:ConceptHeader OR h:ListHeader RETURN h.tapestryKey AS key LIMIT 1', { uuid }) : [];
  const fields = ['name', 'title'];
  if (!word || !(await F.marksOf(read, { concept: word.key })).some((m) => fields.includes(m.field))) return changes;
  const header = await F.conceptOf(read, word.key);
  const mapped = { set: {}, removed: {} };
  for (const only of inBatches(list.map((e) => e.key))) {
    const r = await F.mapConcept(tx, header, { only, fields });
    for (const kind of ['set', 'removed']) for (const [p, keys] of Object.entries(r[kind])) mapped[kind][p] = [...(mapped[kind][p] || []), ...keys];
  }
  return [...changes, ...F.copyChanges(mapped)];
}
const named = (list) => list.map(({ key, name }) => ({ key, name }));

/**
 * The concept's elements brought to the names `now` → { following, changes, late }: those written, the entry's changes, and
 * those left alone whose stored name is behind the graph's, which a call that gives the name the concept holds tries again.
 */
async function reachElements(tx, read, h, singular, now) {
  const elements = await ownElements(tx, read, h.key);
  const rows = elements.length ? await read('MATCH (n:TapestryNode) WHERE n:ConceptHeader OR n:ListHeader RETURN n.uuid AS uuid') : [];
  const headers = new Set(rows.filter((r) => typeof r.uuid === 'string').map((r) => require('../../../lib/dtag').hash8(r.uuid)));
  const following = followers(elements, h, headers, await heldBy(read, h, singular), now);
  const changes = await writeFollowers(tx, read, h.key, following, now.name);
  const moved = new Set(following.map((e) => e.key));
  return { following, changes, late: behind(elements.filter((e) => !moved.has(e.key))) };
}

module.exports = {
  group: 'graph',
  name: 'update-concept',
  kind: 'write',
  access: 'owner-and-admins',
  summary: "Change a concept's names, slug or description",
  description: [
    "Changes the concept whose header's tapestryKey is `concept`: its `name` and `plural` (trimmed, each run of white space one space), its `slug` (kebab-case), and its `description` (an empty one removes it). Give any of them; one already held changes nothing.",
    "A rename changes the names, and the titles and core-node names made from them, wherever each still holds the value the old names made: one edited by hand stays. The concept's slugs, key, labels, address and tapestryKeys never change, so its elements, its schema and its field marks go on working. A header whose JSON holds no key has its singular name's key, and its slug too when it has no slug tag, so a rename moves them; such a rename is refused (`key-in-use`) when another of this instance's concepts holds the key the new name gives, and that refusal carries `holder`: the tapestryKey of the concept that holds the key, its singular name and its key. The answer gives the key and slug the concept holds after the write. A slug is checked for its shape, and one the firmware names one of its concepts by is refused (`firmware-slug`); a concept that already holds such a slug keeps it. Another of this instance's concepts may hold the same slug: `graph resolve` then lists both, and a read that takes one ref, such as graph describe-concept, refuses the slug as `ambiguous-ref` and takes either concept by its tapestryKey. create-concept doesn't find a concept by its slug.",
    "A rename changes the concept's property nodes by the same rule: a description the old name made, such as `The name of the lamp`, follows wherever the node still holds it, and one written by hand stays, so the property tree stays in line with the JSON schema, and so do the definitions the primary property and each property with properties under it hold of them. Another author's property node stays as it is. After the commit, the JSON the Tapestry LMDB holds for each node this call changed is built again from the graph; `cacheNotRebuilt` names each one still behind, and why. A call that gives only values the concept holds changes none of these nodes, and builds it again for all of them.",
    "A new singular name reaches the concept's elements, in its sets too: an element made in the concept holds its name in its JSON's word block, such as `gadget: spoon`, and that name and title follow in the same transaction; `elementsRenamed` counts them. Only what the concept's name made changes: a name written another way, another author's element and an element made in another concept stay, and so do every element's own name, slug and address. An element that still holds a name the concept had before, by the change entries, follows too, also in a call that gives the name the concept holds; one that changes nothing else then answers `updated` with nothing in `changed`. The call answers once each element's stored JSON is built again, so a rename of a concept with many elements takes longer.",
    "Only this instance's own concepts change: its header's author is the instance's assistant, with or without a letter. A firmware concept, another author's, and a new singular name for a concept the server finds by its name, or onto such a name, are refused. For a concept with a letter, the graph then differs from it: `letterOutOfDate` says so, and export nostr is what sends a new one. Nothing is signed.",
  ].join('\n\n'),
  inputs: {
    concept: N.keyInput("The tapestryKey of the concept's header"),
    name: { schema: { type: 'string', maxLength: 1000 }, description: 'Its new singular name (up to 200 characters once trimmed)' },
    plural: { schema: { type: 'string', maxLength: 1000 }, description: 'Its new plural name' },
    slug: { schema: { type: 'string', pattern: SLUG_PATTERN, maxLength: 200 }, description: 'Its new slug: lowercase letters and digits, joined by hyphens, such as coffee-house' },
    description: { schema: { type: 'string', maxLength: 10000 }, description: 'Its new description; an empty one removes it' },
    acceptBreaking: FS.ACCEPT_BREAKING,
  },
  result: {
    description: 'The concept as it now is, the fields this call changed (`changed`), whether its letter no longer matches it, how many elements followed a new name, whether the Tapestry LMDB matches, and the change entry this call recorded (null when it changed nothing)',
    schema: {
      type: 'object',
      required: ['outcome', 'concept', 'changed', 'elementsRenamed', 'letterOutOfDate', 'cacheOutOfDate', 'cacheNotRebuilt', 'change'],
      properties: {
        outcome: { type: 'string', enum: ['updated', 'unchanged'], description: 'updated, or unchanged when it held every value given and no element held an earlier name' },
        concept: K.CONCEPT,
        changed: { type: 'array', items: { type: 'string', enum: FIELDS }, description: 'The fields this call changed' },
        elementsRenamed: { type: 'integer', minimum: 0, description: "How many of the concept's elements this call gave its new name, in their JSON's word block" },
        letterOutOfDate: { type: 'boolean', description: 'Whether this call changed a node that has a letter, which now differs from it until export nostr sends a new one' },
        cacheOutOfDate: P.CACHE,
        cacheNotRebuilt: CACHE_NOT_REBUILT,
        change: CHANGE_ENTRY,
      },
    },
  },
  refusals: [K.NOTHING_TO_CHANGE, K.BAD_NAME, K.BAD_DESCRIPTION, K.UNKNOWN_CONCEPT, K.NOT_OWN_CONCEPT, K.FIRMWARE_CONCEPT, FS.LOAD_BEARING, K.FIRMWARE_SLUG, K.NAME_KEYED, K.RENAME_KEY_IN_USE, K.NOT_INSTALLED, ...FORMATS],
  guards: [],
  repeatKey: ['concept', 'name', 'plural', 'slug', 'description'],

  // After the commit: the Tapestry LMDB brought in line for each node this call changed, or, when it changed nothing, for
  // all the concept's core nodes and property nodes (ADR graph-operations-first-slice/0133 Decisions 5 and 6) and the
  // elements still behind (ADR graph-operations-first-slice/0134 Decisions 6 and 7).
  async afterCommit(data) {
    return require('./_refresh').refreshedList(data);
  },

  async apply(inputs, ctx) {
    const { tx } = ctx;
    const read = (cypher, params) => tx.read(cypher, params);
    if (!FIELDS.some((f) => typeof inputs[f] === 'string')) {
      throw refusal(K.NOTHING_TO_CHANGE.code, `Name a field to change: ${FIELDS.join(', ')}. Nothing changed.`);
    }
    const given = K.cleanInputs(inputs);
    await K.lock(tx);
    // The concept's own header next, before anything is read: a property write on the concept that holds it commits
    // first, and a rename then reads, and writes back, what that write left (ADR 0018 Amendment 4, item 1).
    await S.lockNode(tx, inputs.concept);

    const facts = await K.conceptFacts(read, inputs.concept);
    if (!facts) throw refusal(K.UNKNOWN_CONCEPT.code, `No concept header has the tapestryKey ${inputs.concept}. Name a concept by its header's tapestryKey.`, { input: 'concept' });
    const h = facts.header;
    const ta = K.assistant();
    if (!ta || h.author !== ta) throw refusal(K.NOT_OWN_CONCEPT.code, `${h.names.singular || 'That concept'} (${h.uuid}) isn't this instance's own: its author is ${h.author || 'unknown'}, not the instance's assistant, so this write can't sign a new version of it. Nothing changed.`, { input: 'concept' });
    // Firmware's lock follows the owner's firmware safety switch; with it off, a new slug for a concept firmware's code
    // looks up by name is load-bearing (ADR firmware-safety-switch/0002 §§ 2 and 3).
    const firmware = K.isFirmware(h.uuid);
    if (firmware && FS.firmwareLocked()) throw FS.lockRefusal(K.FIRMWARE_CONCEPT.code, `${h.names.singular} (${h.uuid}) is a firmware concept, which a firmware reinstall rebuilds from its definition. Nothing changed.`, { input: 'concept' });
    const newSlug = typeof inputs.slug === 'string' ? inputs.slug : h.slug;
    if (firmware && newSlug !== h.slug && inputs.acceptBreaking !== true && FS.kernelConcept(h.uuid)) {
      throw FS.loadBearing(`${h.names.singular} (${h.uuid}) is one of the concepts firmware's code looks up by name, and refs, agents and the firmware-slug rule name it by its slug, ${h.slug}: with another, they would name no concept, and no other concept could take ${h.slug} either.`, { loadBearing: FS.CASES.conceptSlug });
    }
    // A firmware concept's slug, by the firmware's own list, with no read; only when the slug would change, so a
    // concept that already holds one keeps it (ADR 0103 Decision 6).
    const firmwareAt = `39998:${ta}:${newSlug}`;
    if (newSlug !== h.slug && K.isFirmware(firmwareAt)) {
      throw refusal(K.FIRMWARE_SLUG.code, `The slug ${newSlug} is the one the firmware names its concept at ${firmwareAt} by, and a ref by it should name that concept alone, so none of this instance's own concepts can take it. Nothing changed. Choose another slug.`, { input: 'slug' });
    }

    const { deriveAllNames, toTitleName } = require('../../../lib/conceptNames');
    const oldNames = { singular: String(h.names.singular || ''), plural: String(h.names.plural || `${h.names.singular}s`) };
    const newNames = { ...oldNames };
    if (given.name) newNames.singular = deriveAllNames(given.name, given.name).oNames.singular;
    if (given.plural) newNames.plural = deriveAllNames(given.plural, given.plural).oNames.singular;
    const { nameKeyed } = require('../../../lib/conceptHeaderEdit');
    if (newNames.singular !== oldNames.singular && nameKeyed(oldNames.singular)) {
      throw refusal(K.NAME_KEYED.code, `The server finds ${oldNames.singular} (${h.uuid}) by its singular name, so a rename would break what looks it up; its plural may change. Nothing changed.`, { input: 'name' });
    }
    // Nor onto such a name, which the server would then take for its own concept (the owner's ruling, Amendment 3.6).
    if (newNames.singular !== oldNames.singular && nameKeyed(newNames.singular)) {
      throw refusal(K.NAME_KEYED.code, `The server finds a concept named ${newNames.singular} by that name for its own features, so no other concept can take it. Nothing changed.`, { input: 'name' });
    }
    // A header whose JSON holds no oKeys has its singular name's key, which a rename moves: the new key stays with one
    // own concept, as create-concept keeps it (ADR 0103 Decision 6). A header that holds oKeys reads nothing here.
    if (newNames.singular !== oldNames.singular) {
      const newKey = K.derivedOf(h.json, newNames.singular, null).oKey;
      if (newKey !== h.oKey) {
        const held = K.keyHolder(await K.ownConcepts(read), newKey, {
          except: h.key,
          ending: `and ${oldNames.singular} (${h.uuid}) has no key in its JSON, so its key would be the new name's. Nothing changed. Choose another name.`,
        });
        if (held) throw refusal(K.RENAME_KEY_IN_USE.code, held.message, { input: 'name', holder: K.holderOf(held) });
      }
    }
    const descTag = facts.nodes.conceptHeader.tags.find((t) => t.type === 'description');
    const oldDescription = descTag ? descTag.value : null;
    const newDescription = typeof inputs.description === 'string' ? (given.description || null) : oldDescription;

    const changed = [];
    if (newNames.singular !== oldNames.singular) changed.push('name');
    if (newNames.plural !== oldNames.plural) changed.push('plural');
    if (newSlug !== h.slug) changed.push('slug');
    if (newDescription !== oldDescription) changed.push('description');
    const renames = changed.includes('name') || changed.includes('plural');
    // The property tree, read only for a rename and for a call that changes nothing, which refreshes all its nodes.
    const primary = facts.nodes.primaryProperty;
    const tree = primary && h.oKey && (renames || !changed.length) ? await P.treeOf(read, { pp: primary.key, oKey: h.oKey }) : null;
    if (!changed.length) {
      const properties = tree ? [...tree.recs.values()].filter((r) => r.ref !== tree.root).map((r) => ({ key: r.key, name: r.field })) : [];
      const { following, changes, late } = await reachElements(tx, read, h, oldNames.singular, { name: oldNames.singular, title: headerTitle(h.json, oldNames.singular) });
      const list = [...properties, ...named(following), ...named(late)];
      return { data: { outcome: following.length ? 'updated' : 'unchanged', concept: K.answerOf(h, facts.roles), changed: [], elementsRenamed: following.length, letterOutOfDate: following.some((e) => e.hasLetter), ...toRefresh(facts, K.ROLES, list) }, changes };
    }
    let json = facts.nodes.conceptHeader.json || {};

    const d = String(h.uuid).split(':').slice(2).join(':');
    const props = [];
    const tagProps = [];
    const jsonByRole = {};
    let renamed = [];
    let properties = [];
    let copied = [];
    let aligned = [];
    if (renames) {
      const r = K.renameRows(facts, d, ta, oldNames, newNames);
      props.push(...r.props);
      tagProps.push(...r.tags);
      Object.assign(jsonByRole, r.json);
      renamed = r.renamed;
      // What the rename changed in the JSON schema changes on the property tree too (ADR 0133 Decisions 1 to 3).
      const [was, now] = [sectionOf(facts.nodes.jsonSchema && facts.nodes.jsonSchema.json, h.oKey), sectionOf(r.json.jsonSchema, h.oKey)];
      if (tree && was && now) {
        const t = P.renamedTree(tree, { was, now, rootJson: r.json.primaryProperty || primary.json });
        tagProps.push(...t.tags);
        properties = t.nodes;
        copied = t.copied;
        aligned = t.aligned;
        if (t.rootJson) {
          jsonByRole.primaryProperty = t.rootJson;
          if (!renamed.includes('primaryProperty')) renamed = K.ROLES.filter((role) => role === 'primaryProperty' || renamed.includes(role));
        }
      }
    }
    json = jsonByRole.conceptHeader || json;
    const headerTags = facts.nodes.conceptHeader.tags;
    const added = [];
    const removed = [];
    if (changed.includes('slug')) {
      const t = headerTags.find((x) => x.type === 'slug');
      if (t) tagProps.push({ key: t.key, props: { value: newSlug } });
      else added.push(['slug', newSlug]);
    }
    if (changed.includes('description')) {
      if (newDescription && descTag) tagProps.push({ key: descTag.key, props: { value: newDescription } });
      else if (newDescription) added.push(['description', newDescription]);
      else removed.push(descTag.key);
      if (json && json.conceptHeader && typeof json.conceptHeader === 'object') {
        json = JSON.parse(JSON.stringify(json));
        json.conceptHeader.description = newDescription || `${toTitleName(newNames.singular)} is a concept.`;
        jsonByRole.conceptHeader = json;
      }
    }
    for (const [role, j] of Object.entries(jsonByRole)) {
      const t = facts.nodes[role].tags.find((x) => x.type === 'json');
      if (t) tagProps.push({ key: t.key, props: { value: JSON.stringify(j) } });
    }
    const missing = [...props, ...tagProps].find((r) => typeof r.key !== 'string');
    if (missing) throw new Error('a node or tag this update writes has no tapestryKey, so it can\'t be changed; run lifecycle migrate first');
    const rows = [...props, ...tagProps];
    const written = await F.writeCopies(tx, rows);
    if (written !== rows.length) throw new Error(`the update wrote ${written} of its ${rows.length} nodes and tags: one went missing while it was written`);
    if (added.length) await E.addTags(tx, h.key, E.tagRows(h.uuid, added, headerTags.length));
    for (const key of removed) await tx.run('MATCH (t:NostrEventTag:TapestryNode {tapestryKey: $key}) DETACH DELETE t', { key });

    // The elements, once the concept's own nodes are written (ADR 0134): for a new singular name, and for the one the
    // concept holds given beside another change, as the Explorer's form gives it (Amendment 1).
    const { following, changes: followed, late } = given.name
      ? await reachElements(tx, read, h, oldNames.singular, { name: newNames.singular, title: headerTitle(json, newNames.singular) })
      : { following: [], changes: [], late: [] };

    const touched = new Set([...renamed, ...(changed.some((f) => f === 'slug' || f === 'description') ? ['conceptHeader'] : [])]);
    const letterOutOfDate = [...touched].some((role) => facts.nodes[role] && facts.nodes[role].hasLetter) || [...properties, ...copied].some((p) => p.hasLetter) || following.some((e) => e.hasLetter);
    const changes = [];
    const was = { name: oldNames.singular, plural: oldNames.plural, slug: h.slug, description: oldDescription };
    const now = { name: newNames.singular, plural: newNames.plural, slug: newSlug, description: newDescription };
    for (const f of changed) changes.push({ change: 'concept-updated', concept: h.key, field: f, was: was[f] === undefined ? null : was[f], now: now[f] === undefined ? null : now[f] });
    const cores = renamed.filter((r) => r !== 'conceptHeader').map((r) => facts.nodes[r].key);
    if (cores.length) changes.push({ change: 'core-nodes-renamed', concept: h.key, nodes: cores, count: cores.length });
    if (aligned.length) changes.push({ change: 'definitions-aligned', concept: h.key, nodes: aligned });
    for (const p of properties) changes.push({ change: 'property-changed', concept: h.key, node: p.key, field: p.field, path: p.path, was: p.was, now: p.now });
    changes.push(...followed);
    const description = newDescription || (json && json.conceptHeader && typeof json.conceptHeader.description === 'string' ? json.conceptHeader.description : null);
    // The key and slug as the header gives them after the write: for one whose JSON holds no oKeys or oSlugs, the new
    // name's (ADR 0103 Decision 6).
    const slugTagged = headerTags.some((x) => x.type === 'slug') || changed.includes('slug');
    const after = K.derivedOf(json, newNames.singular, slugTagged ? newSlug : null);
    const concept = K.answerOf({ ...h, names: { ...newNames }, slug: after.slug, oKey: after.oKey, description }, facts.roles);
    return { data: { outcome: 'updated', concept, changed, elementsRenamed: following.length, letterOutOfDate, ...toRefresh(facts, [...touched], [...named(properties), ...named(copied), ...named(following), ...named(late)]) }, changes };
  },
};
