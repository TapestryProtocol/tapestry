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
 */

const { CHANGE_ENTRY } = require('../../changes');
const { refusal } = require('../../refusal');
const N = require('./_nodes');
const K = require('./_concepts');
const E = require('./_eventless');
const S = require('./_sets');
const FS = require('./_firmwareSafety');
const P = require('./_properties');

const SLUG_PATTERN = '^[a-z0-9]+(-[a-z0-9]+)*$';
const FIELDS = Object.freeze(['name', 'plural', 'slug', 'description']);
/** The nodes still behind, in the property writes' shape, with what a repeat of this call does. */
const CACHE_NOT_REBUILT = Object.freeze({
  ...P.CACHE_NOT_REBUILT,
  description: "Each node this call refreshes whose JSON in the Tapestry LMDB could not be brought in line with the graph after the commit; empty when all were. The same call again, or any call that gives only values the concept holds, tries its core nodes and its property nodes again",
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

module.exports = {
  group: 'graph',
  name: 'update-concept',
  kind: 'write',
  access: 'owner-and-admins',
  summary: "Change a concept's names, slug or description",
  description: [
    "Changes the concept whose header's tapestryKey is `concept`: its `name` and `plural` (trimmed, each run of white space one space), its `slug` (kebab-case), and its `description` (an empty one removes it). Give any of them; one already held changes nothing.",
    "A rename changes the names, and the titles and core-node names made from them, wherever each still holds the value the old names made: one edited by hand stays. The concept's slugs, key, labels, address and tapestryKeys never change, so its elements, its schema and its field marks go on working. A header whose JSON holds no key has its singular name's key, and its slug too when it has no slug tag, so a rename moves them; such a rename is refused (`key-in-use`) when another of this instance's concepts holds the key the new name gives, and that refusal carries `holder`: the tapestryKey of the concept that holds the key, its singular name and its key. The answer gives the key and slug the concept holds after the write. A slug is checked for its shape, and one the firmware names one of its concepts by is refused (`firmware-slug`); a concept that already holds such a slug keeps it. Another of this instance's concepts may hold the same slug: `graph resolve` then lists both, and a read that takes one ref, such as graph describe-concept, refuses the slug as `ambiguous-ref` and takes either concept by its tapestryKey. create-concept doesn't find a concept by its slug.",
    "A rename changes the concept's property nodes by the same rule: a description the old name made, such as `The name of the lamp`, follows wherever the node still holds it, and one written by hand stays, so the property tree stays in line with the JSON schema. Another author's property node stays as it is. After the commit, the JSON the Tapestry LMDB holds for each node this call changed is built again from the graph; `cacheNotRebuilt` names each one still behind, and why. A call that gives only values the concept holds changes nothing and builds it again for all the concept's core nodes and property nodes.",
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
    description: 'The concept as it now is, the fields this call changed (`changed`), whether its letter no longer matches it, whether the Tapestry LMDB does, and the change entry this call recorded (null when it changed nothing)',
    schema: {
      type: 'object',
      required: ['outcome', 'concept', 'changed', 'letterOutOfDate', 'cacheOutOfDate', 'cacheNotRebuilt', 'change'],
      properties: {
        outcome: { type: 'string', enum: ['updated', 'unchanged'], description: 'updated, or unchanged when it held every value given' },
        concept: K.CONCEPT,
        changed: { type: 'array', items: { type: 'string', enum: FIELDS }, description: 'The fields this call changed' },
        letterOutOfDate: { type: 'boolean', description: 'Whether this call changed a node that has a letter, which now differs from it until export nostr sends a new one' },
        cacheOutOfDate: P.CACHE,
        cacheNotRebuilt: CACHE_NOT_REBUILT,
        change: CHANGE_ENTRY,
      },
    },
  },
  refusals: [K.NOTHING_TO_CHANGE, K.BAD_NAME, K.BAD_DESCRIPTION, K.UNKNOWN_CONCEPT, K.NOT_OWN_CONCEPT, K.FIRMWARE_CONCEPT, FS.LOAD_BEARING, K.FIRMWARE_SLUG, K.NAME_KEYED, K.RENAME_KEY_IN_USE, K.NOT_INSTALLED],
  guards: [],
  repeatKey: ['concept', 'name', 'plural', 'slug', 'description'],

  // After the commit: the Tapestry LMDB brought in line for each node this call changed, or, when it changed nothing, for
  // all the concept's core nodes and property nodes (ADR graph-operations-first-slice/0133 Decisions 5 and 6).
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
      return { data: { outcome: 'unchanged', concept: K.answerOf(h, facts.roles), changed: [], letterOutOfDate: false, ...toRefresh(facts, K.ROLES, properties) }, changes: [] };
    }
    let json = facts.nodes.conceptHeader.json || {};

    const d = String(h.uuid).split(':').slice(2).join(':');
    const props = [];
    const tagProps = [];
    const jsonByRole = {};
    let renamed = [];
    let properties = [];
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
    const F = require('./_fields');
    const rows = [...props, ...tagProps];
    const written = await F.writeCopies(tx, rows);
    if (written !== rows.length) throw new Error(`the update wrote ${written} of its ${rows.length} nodes and tags: one went missing while it was written`);
    if (added.length) await E.addTags(tx, h.key, E.tagRows(h.uuid, added, headerTags.length));
    for (const key of removed) await tx.run('MATCH (t:NostrEventTag:TapestryNode {tapestryKey: $key}) DETACH DELETE t', { key });

    const touched = new Set([...renamed, ...(changed.some((f) => f === 'slug' || f === 'description') ? ['conceptHeader'] : [])]);
    const letterOutOfDate = [...touched].some((role) => facts.nodes[role] && facts.nodes[role].hasLetter) || properties.some((p) => p.hasLetter);
    const changes = [];
    const was = { name: oldNames.singular, plural: oldNames.plural, slug: h.slug, description: oldDescription };
    const now = { name: newNames.singular, plural: newNames.plural, slug: newSlug, description: newDescription };
    for (const f of changed) changes.push({ change: 'concept-updated', concept: h.key, field: f, was: was[f] === undefined ? null : was[f], now: now[f] === undefined ? null : now[f] });
    const cores = renamed.filter((r) => r !== 'conceptHeader').map((r) => facts.nodes[r].key);
    if (cores.length) changes.push({ change: 'core-nodes-renamed', concept: h.key, nodes: cores, count: cores.length });
    for (const p of properties) changes.push({ change: 'property-changed', concept: h.key, node: p.key, field: p.field, path: p.path, was: p.was, now: p.now });
    const description = newDescription || (json && json.conceptHeader && typeof json.conceptHeader.description === 'string' ? json.conceptHeader.description : null);
    // The key and slug as the header gives them after the write: for one whose JSON holds no oKeys or oSlugs, the new
    // name's (ADR 0103 Decision 6).
    const slugTagged = headerTags.some((x) => x.type === 'slug') || changed.includes('slug');
    const after = K.derivedOf(json, newNames.singular, slugTagged ? newSlug : null);
    const concept = K.answerOf({ ...h, names: { ...newNames }, slug: after.slug, oKey: after.oKey, description }, facts.roles);
    return { data: { outcome: 'updated', concept, changed, letterOutOfDate, ...toRefresh(facts, [...touched], properties.map((p) => ({ key: p.key, name: p.name }))) }, changes };
  },
};
