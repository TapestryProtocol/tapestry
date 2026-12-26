'use strict';
/**
 * Shared helpers for the installed-firmware sweep over the MCP server's HTTP firmware lock:
 *   - test/operations/graph/mcp-firmware-lock-every-node.test.js (direct check over every named node, below HTTP)
 *   - test/mcp-server-http.test.js (FG6 sampled sweep over HTTP, and opt-in full sweep)
 *
 * The full sweep over HTTP is off in the pull-request gate, where each opt-in test reports SKIP naming
 * TAPESTRY_MCP_FULL_FIRMWARE_SWEEP. Set TAPESTRY_MCP_FULL_FIRMWARE_SWEEP=1 to run the full HTTP sweep by hand
 * (for example before a firmware release).
 */

const crypto = require('crypto');
const SF = require('./seedFirmwareFixtures');

const FULL_SWEEP_SWITCH = 'TAPESTRY_MCP_FULL_FIRMWARE_SWEEP';
const FULL_SWEEP_OFF_REASON = `full HTTP firmware sweep is off; set ${FULL_SWEEP_SWITCH}=1 to run it over every named node`;

/** On only when the switch is exactly '1'. */
function fullFirmwareSweepOn(env = process.env) {
  return Boolean(env) && env[FULL_SWEEP_SWITCH] === '1';
}

const PART_CONCEPTS = Object.freeze([
  'concept-graph',
  'concept-header',
  'core-nodes-graph',
  'graph-rule',
  'json-schema',
  'primary-property',
  'properties-set',
  'property',
  'property-tree-graph',
  'set',
  'superset',
]);

const SET_LINK_TAG_TYPES = Object.freeze(['nodeFrom', 'nodeTo', 'relationshipType']);

/**
 * Clone the seeded firmware graph and populate one referenced concept header in full while leaving
 * the remaining referenced nodes as stored by seeding, so every node shape named by the
 * installed-firmware record is present.
 */
function prepareSweepState(ta) {
  const state = JSON.parse(JSON.stringify(SF.seededState()));
  const recordAddr = `39999:${ta}:installed-firmware`;
  const listNodeInit = state.nodes.find((n) => n.props && n.props.uuid === recordAddr && !n.labels.includes('NostrEventTag'));
  if (!listNodeInit) throw new Error('seeded state must hold installed-firmware record');
  const initByEid = new Map(state.nodes.map((n) => [n.eid, n]));
  const listTagInit = state.rels
    .filter((r) => r.from === listNodeInit.eid && r.type === 'HAS_TAG')
    .map((r) => initByEid.get(r.to))
    .find((t) => t && t.props && t.props.type === 'json');
  const initRecord = JSON.parse(listTagInit.props.value);
  const foreignRefsInit = (initRecord.installedFirmware && Array.isArray(initRecord.installedFirmware.references)
    ? initRecord.installedFirmware.references : []).filter((a) => typeof a === 'string' && a.split(':')[1] !== ta);
  if (foreignRefsInit.length < 2) {
    throw new Error(`expected at least 2 referenced nodes in installed-firmware record; got ${foreignRefsInit.length}`);
  }
  const namedRefAddr = foreignRefsInit.find((a) => a.endsWith(':tag')) || foreignRefsInit[0];
  const namedConceptAddr = foreignRefsInit.find((a) => a !== namedRefAddr);
  const namedConceptNode = state.nodes.find((n) => n.props && n.props.uuid === namedConceptAddr && !n.labels.includes('NostrEventTag'));
  if (!namedConceptNode) throw new Error(`expected node for ${namedConceptAddr}`);
  const [, refAuthorPubkey, refSlug] = namedConceptAddr.split(':');
  const refDoc = { word: { name: 'Referenced Relay', plural: 'Referenced Relays', slug: refSlug, description: 'Referenced definition' } };
  namedConceptNode.labels = ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'];
  Object.assign(namedConceptNode.props, {
    pubkey: refAuthorPubkey,
    kind: 39998,
    id: 'a'.repeat(64),
    created_at: 1700000000,
    name: 'Referenced Relay',
    dTag: refSlug,
    tapestryValue: 'Referenced Relay',
  });
  let maxEid = Math.max(state.nextEid || 1, ...state.nodes.map((n) => n.eid), ...state.rels.map((r) => r.eid)) + 1;
  const addTagToNode = (target, type, value) => {
    const tagNode = { eid: maxEid++, labels: ['NostrEventTag', 'TapestryNode'], props: { type, value, tapestryKey: crypto.randomUUID() } };
    state.nodes.push(tagNode);
    state.rels.push({ eid: maxEid++, type: 'HAS_TAG', from: target.eid, to: tagNode.eid, props: {} });
  };
  addTagToNode(namedConceptNode, 'd', refSlug);
  addTagToNode(namedConceptNode, 'name', 'Referenced Relay');
  addTagToNode(namedConceptNode, 'json', JSON.stringify(refDoc));
  state.nextEid = maxEid;
  return { state, recordAddr, namedRefAddr, namedConceptAddr };
}

/** Extract the sorted list of every node address named by an installed-firmware record (plus the record itself). */
function readNamedAddrsFromRecord(recordJson, recordAddr) {
  const namedAddrSet = new Set();
  for (const entry of (recordJson && recordJson.graph && Array.isArray(recordJson.graph.nodes) ? recordJson.graph.nodes : [])) {
    if (entry && typeof entry.slug === 'string' && entry.slug) namedAddrSet.add(entry.slug);
  }
  for (const refAddr of (recordJson && recordJson.installedFirmware && Array.isArray(recordJson.installedFirmware.references)
    ? recordJson.installedFirmware.references : [])) {
    if (typeof refAddr === 'string' && refAddr) namedAddrSet.add(refAddr);
  }
  namedAddrSet.add(recordAddr);
  return [...namedAddrSet].sort();
}

/**
 * Read what each named node is from the graph before the sweep. Expected answers are derived from
 * these graph facts and never from a guard call or a read's firmware flag.
 */
function classifyNamedNodes(state, namedAddrs, ta, recordAddr) {
  const namedAddrSet = new Set(namedAddrs);
  const byEid = new Map(state.nodes.map((n) => [n.eid, n]));
  const tagsOf = (n) => state.rels.filter((r) => r.from === n.eid && r.type === 'HAS_TAG').map((r) => byEid.get(r.to)).filter(Boolean);
  const jsonOfNode = (n) => JSON.parse(tagsOf(n).find((t) => t.props.type === 'json').props.value);

  const addrToKey = new Map();
  const addrToNodeMeta = new Map();
  const fwNodeIds = new Set();

  for (const n of state.nodes) {
    const addr = n.props && n.props.uuid;
    if (!addr || !namedAddrSet.has(addr) || n.labels.includes('NostrEventTag')) continue;
    const isAssistant = addr.split(':')[1] === ta;
    const isConceptHeader = n.labels.includes('ConceptHeader') || n.labels.includes('ListHeader');
    const types = tagsOf(n).map((t) => t.props.type);
    const isSetLink = SET_LINK_TAG_TYPES.every((t) => types.includes(t));
    const isRecord = addr === recordAddr;

    let addition = 'unknown-concept';
    if (isConceptHeader) {
      const slug = addr.split(':').slice(2).join(':');
      const wired = (type) => state.rels.filter((r) => r.type === type && (r.to === n.eid || r.from === n.eid))
        .map((r) => byEid.get(r.to === n.eid ? r.from : r.to));
      const oKey = jsonOfNode(n).conceptHeader ? jsonOfNode(n).conceptHeader.oKeys.singular : null;
      if (oKey === 'word' || oKey === 'graphContext') {
        addition = 'reserved-key';
      } else if (!wired('IS_THE_CONCEPT_FOR').some((x) => x.labels.includes('Superset'))) {
        addition = 'no-superset';
      } else if (isAssistant && PART_CONCEPTS.includes(slug)) {
        addition = 'made-elsewhere';
      } else {
        const [schemaNode] = wired('IS_THE_JSON_SCHEMA_FOR');
        const section = (jsonOfNode(schemaNode).jsonSchema.properties || {})[oKey] || {};
        addition = (section.required || []).every((f) => f === 'name' || f === 'slug') ? 'open' : 'invalid-fields';
      }
    }

    let placing;
    if (isRecord) {
      placing = 'firmware-locked';
    } else if (isConceptHeader) {
      placing = 'bad-fields';
    } else if (isSetLink) {
      placing = 'firmware-locked';
    } else {
      const isPart = state.rels.some((r) => r.type === 'HAS_ELEMENT' && r.to === n.eid
        && PART_CONCEPTS.some((c) => byEid.get(r.from).props.uuid === `39999:${ta}:${c}-superset`));
      if (isPart) placing = 'made-elsewhere';
      else placing = n.props.name ? 'bad-fields' : 'open';
    }

    const kind = `${isAssistant} ${addition} ${placing}`;
    addrToKey.set(addr, n.props.tapestryKey);
    addrToNodeMeta.set(addr, {
      key: n.props.tapestryKey,
      labels: [...n.labels],
      isAssistant,
      isConceptHeader,
      isSetLink,
      isRecord,
      addition,
      placing,
      kind,
    });
    fwNodeIds.add(n.eid);
  }

  const supersetOf = (addr) => state.nodes.find((n) => n.props && n.props.uuid === `${addr.replace(/^39998:/, '39999:')}-superset`);
  /** Whether an element of the concept at `lower` is one of the concept at `upper` too, by the supersets between them. */
  const isUnder = (lower, upper) => {
    const [from, to] = [supersetOf(upper), supersetOf(lower)];
    const seen = new Set(from ? [from.eid] : []);
    for (const eid of seen) {
      for (const r of state.rels) {
        if (r.type === 'IS_A_SUPERSET_OF' && r.from === eid) seen.add(r.to);
      }
    }
    return Boolean(from && to && seen.has(to.eid));
  };

  return { addrToKey, addrToNodeMeta, fwNodeIds, isUnder };
}

/** Check that the expected addition and placing shapes are all present in the full record. */
function assertRecordShapesPresent(addrToNodeMeta, assert) {
  const kindCount = (field, value) => [...addrToNodeMeta.values()].filter((m) => m[field] === value).length;
  for (const [field, values] of [
    ['addition', ['open', 'invalid-fields', 'made-elsewhere', 'reserved-key', 'no-superset', 'unknown-concept']],
    ['placing', ['open', 'bad-fields', 'made-elsewhere', 'firmware-locked']],
  ]) {
    for (const v of values) {
      assert(kindCount(field, v) > 0, `the record must name a node whose ${field} is ${v}`);
    }
  }
}

/**
 * Pick the HTTP sample from `namedAddrs` at run time, preserving the sorted order of `namedAddrs`:
 *   - the installed-firmware record itself
 *   - every node by another author
 *   - every concept that takes an addition (addition === 'open')
 *   - the first and the last node of each kind (author, addition, placing) in sorted order
 */
function pickSweepSample(namedAddrs, addrToNodeMeta, recordAddr) {
  const picked = new Set();
  const byRule = { record: 0, otherAuthor: 0, additionOpen: 0, firstLastOfKind: 0 };

  if (namedAddrs.includes(recordAddr)) {
    picked.add(recordAddr);
    byRule.record += 1;
  }
  const byKind = new Map();
  for (const addr of namedAddrs) {
    const meta = addrToNodeMeta.get(addr);
    if (!meta) throw new Error(`missing metadata for named node ${addr}`);
    if (!meta.isAssistant) {
      picked.add(addr);
      byRule.otherAuthor += 1;
    }
    if (meta.addition === 'open') {
      picked.add(addr);
      byRule.additionOpen += 1;
    }
    const kind = meta.kind || `${meta.isAssistant} ${meta.addition} ${meta.placing}`;
    if (!byKind.has(kind)) byKind.set(kind, []);
    byKind.get(kind).push(addr);
  }
  const kinds = [];
  for (const [kind, list] of [...byKind.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
    const first = list[0];
    const last = list[list.length - 1];
    picked.add(first);
    picked.add(last);
    byRule.firstLastOfKind += first === last ? 1 : 2;
    kinds.push({ kind, count: list.length, first, last });
  }
  const sampleAddrs = namedAddrs.filter((addr) => picked.has(addr));
  return { sampleAddrs, breakdown: { ...byRule, total: sampleAddrs.length, recordSize: namedAddrs.length }, kinds };
}

/** Verify a picked sample keeps sorted order and omits no required rule or kind boundary. */
function assertSampleComplete(namedAddrs, sampleAddrs, addrToNodeMeta, recordAddr, assert) {
  const sampleSet = new Set(sampleAddrs);
  assert(sampleSet.size === sampleAddrs.length, 'sweep sample must not contain duplicate addresses');
  let pos = -1;
  for (const addr of sampleAddrs) {
    const next = namedAddrs.indexOf(addr);
    assert(next > pos, `sweep sample must preserve the sorted order of namedAddrs at ${addr}`);
    pos = next;
  }
  assert(sampleSet.has(recordAddr), `sweep sample must include the installed-firmware record ${recordAddr}`);
  const byKind = new Map();
  for (const addr of namedAddrs) {
    const meta = addrToNodeMeta.get(addr);
    assert(meta, `missing metadata for ${addr}`);
    if (!meta.isAssistant) {
      assert(sampleSet.has(addr), `sweep sample must include other-author node ${addr}`);
    }
    if (meta.addition === 'open') {
      assert(sampleSet.has(addr), `sweep sample must include concept ${addr} (addition === 'open')`);
    }
    const kind = meta.kind || `${meta.isAssistant} ${meta.addition} ${meta.placing}`;
    if (!byKind.has(kind)) byKind.set(kind, []);
    byKind.get(kind).push(addr);
  }
  for (const [kind, list] of byKind.entries()) {
    assert(sampleSet.has(list[0]), `sweep sample must include first node of kind "${kind}" (${list[0]})`);
    assert(sampleSet.has(list[list.length - 1]), `sweep sample must include last node of kind "${kind}" (${list[list.length - 1]})`);
  }
}

module.exports = {
  FULL_SWEEP_SWITCH,
  FULL_SWEEP_OFF_REASON,
  fullFirmwareSweepOn,
  PART_CONCEPTS,
  SET_LINK_TAG_TYPES,
  prepareSweepState,
  readNamedAddrsFromRecord,
  classifyNamedNodes,
  assertRecordShapesPresent,
  pickSweepSample,
  assertSampleComplete,
};
