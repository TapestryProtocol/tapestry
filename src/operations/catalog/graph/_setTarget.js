'use strict';
/**
 * Whether a node is one of this instance's own sets that graph delete-set may take: delete-set's check of its target,
 * after the node is read (ADR tapestry-explorer-change/0009 Decision 1). graph delete-set throws what targetRefusal
 * answers; graph list-set-links answers its code, so the page and the operation can't drift.
 *
 *   targetRefusal(read, key, facts, conceptUuids)  the refusal delete-set throws for the node, or null
 *   wiredAsCore(read, key)                         the type that wires it to a concept header as a core node, or null
 *   notASet(facts, hit)                            the not-a-set refusal, saying what the node is
 *   labelOf(name, at)                              "The set "name" (at)", or "The set at"
 *   NOT_A_SET, FIRMWARE_NODE                       the two refusals' declarations
 */

const { refusal } = require('../../refusal');
const K = require('./_concepts');
const S = require('./_sets');
const X = require('./_elements');
const N = require('./_nodes');
const FS = require('./_firmwareSafety');

const NOT_A_SET = Object.freeze({ code: 'not-a-set', status: 409, when: "A set that isn't one: an element, a concept header, a concept's superset or properties set (graph delete-concept), a node with no address, such as one of the trust pipeline's card sets, or any other node" });
const FIRMWARE_NODE = Object.freeze({ code: 'firmware-node', status: 409, when: `One of firmware's own sets, which the installed-firmware list names and a firmware reinstall would make again, the set of marked fields among them; the refusal names the list; ${FS.LOCK_WHEN}` });

const labelOf = (name, at) => (name ? `The set "${name}" (${at})` : `The set ${at}`);

/** Refuse not-a-set, saying what the node is and which operation deletes it. */
function notASet(facts, hit) {
  const label = N.labelOf(facts);
  let why = `${label} is neither a set nor a part of a concept: it is an element, or a node of another kind. graph delete-node deletes an element`;
  if (hit && hit.slug === 'concept-header') why = `${label} is a concept header. graph delete-concept deletes its concept, with its core nodes`;
  else if (hit && hit.slug === 'property') why = `${label} is ${hit.what}. graph remove-property takes it out of its concept`;
  else if (hit && hit.slug === 'graph-rule') why = `${label} is ${hit.what}, which firmware installs from the rulebook`;
  else if (hit && hit.slug !== 'set') why = `${label} is ${hit.what}, which goes with its concept: graph delete-concept deletes it with the rest`;
  else if (hit || !facts.uuid) why = `${label} has no address, so it isn't a set of the concept graph, as the trust pipeline's card sets aren't`;
  return refusal(NOT_A_SET.code, `${why}. Nothing changed.`, { input: 'set' });
}

/** The type by which a node is wired to a concept header as one of its core nodes, as an imported properties set or superset labelled Set is; or null. */
async function wiredAsCore(read, key) {
  const T = K.rel();
  const types = [T.INIT, T.SCHEMA, T.PRIMARY, T.PROPERTIES, T.TREE, T.CORE, T.GRAPH]; // whatever is at the other end
  const rows = await read(
    `MATCH (n:TapestryNode {tapestryKey: $key})-[r:${types.join('|')}]-(h) RETURN type(r) AS type LIMIT 1`,
    { key },
  );
  return rows.length ? rows[0].type : null;
}

/**
 * The refusal graph delete-set throws for the node keyed `key`, whose facts (_nodes.js factsOf) are `facts` and whose
 * concepts' addresses are `conceptUuids`: not-a-set, person-node, placeholder-node, not-own-node or firmware-node, in
 * that order; or null when the node is one of this instance's own sets. firmware-node only while firmware safety is on
 * (ADR firmware-safety-switch/0002 § 2): with it off, one of firmware's sets answers null too.
 */
async function targetRefusal(read, key, facts, conceptUuids) {
  const hit = X.changedElsewhere({ conceptUuids: conceptUuids || [], labels: facts.labels, uuid: facts.uuid });
  const isSet = !!hit && hit.slug === 'set' && S.kindOf({ uuid: facts.uuid, labels: facts.labels }) === 'set';
  const wired = isSet ? await wiredAsCore(read, key) : null;
  if (!isSet || wired) return notASet(facts, wired ? { slug: 'core', what: wired === K.rel().INIT ? "wired as a concept's superset" : `wired to a concept header by ${wired}, as a core node is` } : hit);
  try {
    N.refuseUnlessOwn(facts, { input: 'set' });
  } catch (err) {
    if (err && typeof err.code === 'string') return err;
    throw err;
  }
  const file = S.firmwareSetOf(facts.uuid);
  if (file && FS.firmwareLocked()) {
    return FS.lockRefusal(FIRMWARE_NODE.code, `${labelOf(facts.name, facts.uuid || key)} is one of firmware's own sets, which the installed-firmware list (${file}) names: a firmware reinstall would make it again, so it changes in firmware's definition, through lifecycle seed-firmware, never here. Nothing changed.`, { input: 'set' });
  }
  return null;
}

module.exports = { targetRefusal, wiredAsCore, notASet, labelOf, NOT_A_SET, FIRMWARE_NODE };
