'use strict';
/**
 * A light concept filled out: the five core nodes and the property nodes it was made without, in the transaction of the
 * write that needs them (story graph-operations-first-slice #141, ADR graph-operations-first-slice/0141 Decision 3).
 * graph add-property, set-schema and align-properties call it once they hold the lock on the concept's header, and then
 * go on as for any concept.
 *
 *   fillOut(tx, read, key, inst)   → { changes, toRefresh }, the entry's changes and the nodes whose stored JSON is owed, or
 *                                  null when the concept isn't a light one this instance may change: load then answers or
 *                                  refuses as it always did. Refuses no-free-address when another node holds an address one
 *                                  of the five would take
 *   answered(filled, done)         { filledOut, cacheOutOfDate, cacheNotRebuilt, changes }: a commit's, with a fill's
 *   refreshFilled(data)            the three writes' afterCommit
 *   FILLED_OUT                     the answer's field
 *
 * The nodes are the ones graph create-concept makes (_makeConcept.js), named as the concept is named now.
 */

const { refusal } = require('../../refusal');
const K = require('./_concepts');
const P = require('./_properties');
const FS = require('./_firmwareSafety');
const { makeConcept, refreshMade } = require('./_makeConcept');
const { LIGHT_ROLES, OTHER_ROLES, lightOf } = require('./_light');
const { refreshedList } = require('./_refresh');

const FILLED_OUT = Object.freeze({ type: 'boolean', description: "Whether the concept was light (graph create-concept's `light`) and this call first made the five core nodes and the property nodes it was made without; it is an ordinary concept from then on" });
const HELD = 'MATCH (n:NostrEvent|TapestryNode) WHERE n.uuid IN $uuids RETURN n.uuid AS uuid, n.tapestryKey AS key, n.name AS name, n.pubkey AS author ORDER BY uuid';
const text = (x) => (typeof x === 'string' ? x : null);
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** The concept's names as conceptNodes takes them: its header's own, else worked out from its singular and plural. */
function namesOf({ header, nodes }) {
  const json = nodes.conceptHeader.json;
  const own = isObject(json) && isObject(json.conceptHeader) ? json.conceptHeader : {};
  const names = require('../../../lib/conceptNames').deriveAllNames(header.names.singular, header.names.plural || undefined);
  for (const k of ['oNames', 'oSlugs', 'oKeys', 'oTitles', 'oLabels']) if (isObject(own[k])) names[k] = { ...names[k], ...own[k] };
  names.oKeys = { ...names.oKeys, singular: header.oKey };
  return names;
}

async function fillOut(tx, read, key, inst) {
  const facts = await K.conceptFacts(read, key);
  if (!facts || facts.header.author !== inst.ta || !facts.header.oKey || !facts.header.names.singular) return null;
  if (K.isFirmware(facts.header.uuid) && FS.firmwareLocked()) return null;
  if (!(await lightOf(read, facts.roles, key))) return null;

  const supersets = await K.supersetsOf(read, K.firmwareSlugs());
  const names = namesOf(facts);
  const built = K.conceptNodes({ names, d: facts.header.uuid.split(':').slice(2).join(':'), ta: inst.ta, requires: K.NEW_CONCEPT_REQUIRES });
  const uuids = OTHER_ROLES.map((r) => built.nodes[r].uuid);
  const [taken] = await read(HELD, { uuids });
  if (taken) throw refusal(P.NO_FREE_ADDRESS.code, `${P.conceptLabel(facts.header)} is a light concept, and ${taken.uuid}, the address one of the core nodes it lacks would take, is held by ${taken.name || 'another node'}${taken.key ? ` (tapestryKey ${taken.key})` : ''}. Nothing changed. Read that node with graph describe-node. If nobody needs it, delete it with graph delete-node and try again. If it is needed, leave both: ask your person, or make a concept under another name and move the elements to it.`, { input: 'concept', ...(taken.key ? { node: { tapestryKey: taken.key, name: text(taken.name), author: text(taken.author) } } : {}) });

  // The property nodes come from the schema the concept holds, when it can be read; else from the one it was made with,
  // and load then refuses it, or set-schema replaces it.
  const json = facts.nodes.jsonSchema.json;
  const doc = isObject(json) && isObject(json.jsonSchema) ? json.jsonSchema : null;
  const oKey = facts.header.oKey;
  const nodes = doc && !P.schemaProblem(doc, oKey) ? { ...built.nodes, jsonSchema: { ...built.nodes.jsonSchema, json } } : built.nodes;
  const tree = await P.planNewTree(read, { nodes, oKey, inst });
  const have = Object.fromEntries(LIGHT_ROLES.map((r) => [r, facts.roles[r]]));
  const made = await makeConcept(tx, read, { built, tree, supersets, inst, createdAt: Math.floor(Date.now() / 1000), names, have });
  return { changes: made.changes, toRefresh: made.toRefresh };
}

/** Each node once, in the last place it is listed: the two sets go last, after the nodes their entries name. */
function lastOf(list) {
  const last = new Map(list.map((n, i) => [n.key, i]));
  return list.filter((n, i) => last.get(n.key) === i);
}

function answered(filled, done) {
  if (!filled) return { filledOut: false, cacheOutOfDate: done.cacheOutOfDate, cacheNotRebuilt: done.cacheNotRebuilt, changes: done.changes };
  const cacheNotRebuilt = lastOf([...P.notYetRebuilt(filled.toRefresh), ...done.cacheNotRebuilt]);
  return { filledOut: true, cacheOutOfDate: true, cacheNotRebuilt, changes: [...filled.changes, ...done.changes] };
}

async function refreshFilled(data) {
  if (!data || data.filledOut !== true || !data.propertiesSet) return refreshedList(data);
  return refreshMade(data, data.propertiesSet.key);
}

module.exports = { FILLED_OUT, fillOut, answered, refreshFilled };
