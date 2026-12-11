'use strict';
/**
 * A seed with its installed-firmware list already in it (story graph-operations-first-slice #110, ADR
 * graph-operations-first-slice/0110 Decision 2), for the suites whose cases compare the graph before and after a run:
 * the harness's own list (test/helpers/operationsHarness.js, spec.firmwareList) is added to the state file when a run
 * starts, so a seed without one reads as changed. With the list in the seed, the harness adds none.
 *
 *   addSeedList(state, { ta, nodes, relationships }) → the list's address. The list names the kernel concepts' headers
 *     the state holds and their supersets, as the harness's does, then `nodes` and `relationships` (each
 *     { nodeFrom: { slug: <address> }, relationshipType: { slug: <type> }, nodeTo: { slug: <address> } }): what the
 *     suite's cases treat as firmware's. `state` is changed in place.
 */

const IG = require('./installedFirmwareGraph');

function addSeedList(state, { ta = IG.TA, nodes = [], relationships = [] } = {}) {
  const at = (uuid) => state.nodes.find((n) => n.props && n.props.uuid === uuid && !n.labels.includes('NostrEventTag')) || null;
  const byEid = new Map(state.nodes.map((n) => [n.eid, n]));
  const named = [];
  const links = [];
  for (const slug of IG.SLUGS) {
    const h = at(`39998:${ta}:${slug}`);
    if (!h) continue;
    named.push(h.props.uuid);
    for (const r of state.rels) {
      if (r.from !== h.eid || r.type !== 'IS_THE_CONCEPT_FOR') continue;
      const s = byEid.get(r.to);
      if (!s || typeof s.props.uuid !== 'string') continue;
      named.push(s.props.uuid);
      links.push({ nodeFrom: { slug: h.props.uuid }, relationshipType: { slug: 'IS_THE_CONCEPT_FOR' }, nodeTo: { slug: s.props.uuid } });
    }
  }
  return IG.addList(state, { ta, version: '1.0.0', nodes: [...named, ...nodes], relationships: [...links, ...relationships] });
}

module.exports = { addSeedList };
