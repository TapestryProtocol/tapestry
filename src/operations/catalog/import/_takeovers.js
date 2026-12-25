'use strict';
/**
 * What an accepted `import file` moves between holders, for its answer (dry run and real run alike): the hand-made
 * concepts a tapestry comes to hold, whole or in part, and the nodes of the file's tapestries that another tapestry
 * holds after it. It reads which tapestry holds what from import/_ownership.js and refuses nothing, so it can be
 * replaced alone.
 *
 * Loads nothing at require time that opens a store or database.
 */

const BATCH = 500;
const CLASS_LEVELS = 6;
const PROPERTY_DEPTH = 32;

const chunks = (list, n) => {
  const out = [];
  for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n));
  return out;
};
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const labelOf = (x) => (x.name ? `"${x.name}" (${x.address})` : x.address);

/** The live nodes among `addresses` here (placeholders left out) → Map address → { address, key, name, labels }. */
async function liveNodes(read, addresses) {
  const { isBarePlaceholder } = require('../export/_scope');
  const out = new Map();
  for (const part of chunks([...new Set(addresses)], BATCH)) {
    const rows = await read(
      `UNWIND $uuids AS u
       MATCH (h:TapestryNode {uuid: u})
       OPTIONAL MATCH (h)-[:HAS_TAG]->(t:NostrEventTag)
       RETURN u AS uuid, h.tapestryKey AS key, coalesce(h.tapestryValue, h.name) AS label,
              h.name AS name, h.tapestryValue AS tapestryValue, h.content AS content,
              labels(h) AS labels, h.created_at AS created_at, count(t) AS tagCount`,
      { uuids: part },
    );
    for (const r of rows) {
      if (out.has(r.uuid) || isBarePlaceholder(r)) continue;
      out.set(r.uuid, { address: r.uuid, key: r.key || null, name: r.label || null, labels: Array.isArray(r.labels) ? r.labels : [] });
    }
  }
  return out;
}

const isHeader = (n) => !!n && (n.labels.includes('ConceptHeader') || n.labels.includes('ListHeader'));

/** Each address's neighbours here over `types`, in one direction → Map address → [address]. */
async function neighbours(read, addresses, types, dir) {
  const out = new Map();
  const pattern = dir === 'out' ? '(a)-[r]->(b:TapestryNode)' : '(a)<-[r]-(b:TapestryNode)';
  for (const part of chunks([...new Set(addresses)], BATCH)) {
    const rows = await read(
      `UNWIND $uuids AS u
       MATCH (a:TapestryNode {uuid: u})
       MATCH ${pattern}
       WHERE type(r) IN $types AND b.uuid IS NOT NULL
       RETURN DISTINCT u AS a, b.uuid AS b`,
      { uuids: part, types },
    );
    for (const r of rows) {
      if (!out.has(r.a)) out.set(r.a, []);
      out.get(r.a).push(r.b);
    }
  }
  return out;
}

/**
 * The concept headers each of `nodes` is part of here: as a core node, as a superset or a set under one, or as a
 * property in its tree → Map address → Map header address → part ('core node' | 'superset' | 'set' | 'property').
 */
async function conceptsOfParts(read, nodes) {
  const R = require('../../../lib/installedFirmware').rel();
  const found = new Map(nodes.map((n) => [n, new Map()]));
  const note = (n, header, part) => { if (!found.get(n).has(header)) found.get(n).set(header, part); };
  const core = await neighbours(read, nodes, [R.SCHEMA, R.PRIMARY, R.PROPERTIES, R.TREE, R.CORE, R.GRAPH], 'out');
  for (const [n, headers] of core) for (const h of headers) note(n, h, 'core node');

  /** Walk from each node by `step`, and at each level note the headers `land` finds. */
  const walk = async (step, land, levels, partAt) => {
    let frontier = new Map(nodes.map((n) => [n, new Set([n])])); // where the walk is → the nodes it came from
    const seen = new Map(nodes.map((n) => [n, new Set([n])]));
    for (let level = 0; level <= levels && frontier.size; level += 1) {
      for (const [at, headers] of await neighbours(read, [...frontier.keys()], land.types, land.dir)) {
        for (const n of frontier.get(at)) for (const h of headers) note(n, h, partAt(level));
      }
      const next = new Map();
      for (const [at, tos] of await neighbours(read, [...frontier.keys()], step.types, step.dir)) {
        for (const to of tos) {
          for (const n of frontier.get(at)) {
            if (seen.get(n).has(to)) continue;
            seen.get(n).add(to);
            if (!next.has(to)) next.set(to, new Set());
            next.get(to).add(n);
          }
        }
      }
      frontier = next;
    }
  };
  await walk({ types: [R.PROP], dir: 'in' }, { types: [R.INIT], dir: 'in' }, CLASS_LEVELS, (level) => (level ? 'set' : 'superset'));
  await walk({ types: [R.MEMBER], dir: 'out' }, { types: [R.PRIMARY], dir: 'out' }, PROPERTY_DEPTH, () => 'property');
  return found;
}

/**
 * Every hand-made concept, belonging to no tapestry here, that a tapestry comes to hold through this import: whole, when
 * it comes to hold the concept's header, or in part (`parts`), when it comes to hold a core node, superset, set or
 * property of a concept whose header still belongs to no tapestry.
 */
async function takenOverConceptsOf(read, { ta, firmwareNodes, before, after, sim, conceptKeyAt }) {
  const { KERNEL } = require('../../../lib/installedFirmware');
  const ownHere = (u) => u.split(':')[1] === ta && !firmwareNodes.has(u);
  const heldBefore = (u) => before.resolveHolders(u).allHolders.length > 0;
  const taken = new Map(); // address → the tapestry that holds it after
  for (const tAddr of sim.affectedAddrs) {
    for (const u of sim.afterScopeByAddr.get(tAddr)?.addresses || []) {
      if (taken.has(u) || !ownHere(u) || heldBefore(u)) continue;
      const { winners } = after.resolveHolders(u);
      if (winners.length === 1) taken.set(u, winners[0]);
    }
  }
  if (!taken.size) return [];
  const live = await liveNodes(read, taken.keys());
  const out = [];
  const infoOf = (t) => ({ address: t.address, name: t.name || null });
  for (const [u, node] of live) {
    if (!isHeader(node)) continue;
    const tapestry = infoOf(taken.get(u));
    out.push({
      address: u, key: node.key, name: node.name, conceptKey: conceptKeyAt(u), tapestry,
      words: `The hand-made concept ${labelOf(node)} belonged to no tapestry here; ${labelOf(tapestry)} now holds it, and a later version of this file can change it.`,
    });
  }

  const others = [...live.values()].filter((n) => !isHeader(n)).map((n) => n.address);
  const partsAt = others.length ? await conceptsOfParts(read, others) : new Map();
  const headerAddrs = new Set();
  for (const byHeader of partsAt.values()) {
    for (const h of byHeader.keys()) {
      if (h.startsWith(`${KERNEL.headerKind}:`) && ownHere(h) && !heldBefore(h) && !after.resolveHolders(h).allHolders.length) headerAddrs.add(h);
    }
  }
  const headers = headerAddrs.size ? await liveNodes(read, headerAddrs) : new Map();
  const partly = new Map(); // header and tapestry → the entry
  for (const [u, byHeader] of partsAt) {
    for (const [h, part] of byHeader) {
      const header = headers.get(h);
      if (!isHeader(header)) continue;
      const tapestry = infoOf(taken.get(u));
      const id = `${h}\u0000${tapestry.address}`;
      if (!partly.has(id)) partly.set(id, { address: h, key: header.key, name: header.name, conceptKey: conceptKeyAt(h), tapestry, parts: [] });
      const node = live.get(u);
      partly.get(id).parts.push({ address: u, key: node.key, name: node.name, part });
    }
  }
  for (const entry of partly.values()) {
    entry.parts.sort((a, b) => cmp(a.address, b.address));
    const n = entry.parts.length;
    entry.words = `The hand-made concept ${labelOf(entry)} belongs to no tapestry here; ${labelOf(entry.tapestry)} now holds ${n === 1 ? `its ${entry.parts[0].part} ${labelOf(entry.parts[0])}` : `${n} of its nodes (${entry.parts.map((p) => `${p.part} ${labelOf(p)}`).join(', ')})`}, and a later version of this file can change ${n === 1 ? 'it' : 'them'}.`;
    out.push(entry);
  }
  return out.sort((a, b) => cmp(a.address, b.address) || cmp(a.tapestry.address, b.tapestry.address));
}

/**
 * Every own node a tapestry of the file holds after the import while another tapestry's hold stands above it: from then
 * on only the other tapestry's file can change the node. Such a pair is named by the import that makes it so. When the
 * other tapestry is neither in the file nor one the file's tapestry imports, it is named by every import as long as it is
 * so, since the file's next change to the node will be refused.
 */
function handedOverOf({ ta, firmwareNodes, existing, nodeByAddr, before, after, sim, fileTapestries }) {
  const { nameOf } = require('./_file');
  const infoOf = (t) => ({ address: t.address, name: t.name || null });
  const inFile = new Set(fileTapestries.map((t) => t.address));
  const isAmong = (list, address) => list.some((t) => t.address === address);
  const out = [];
  for (const ft of fileTapestries) {
    for (const u of sim.afterScopeByAddr.get(ft.address)?.addresses || []) {
      if (u.split(':')[1] !== ta || firmwareNodes.has(u)) continue;
      const { winners } = after.resolveHolders(u);
      if (winners.length !== 1 || winners[0].address === ft.address) continue;
      const [to] = winners;
      const was = before.resolveHolders(u);
      const soBefore = isAmong(was.allHolders, ft.address) && isAmong(was.winners, to.address);
      const expected = inFile.has(to.address) || !!after.importsTransitively.get(ft.address)?.has(to.address);
      if (soBefore && expected) continue;
      const held = existing.get(u);
      const node = nodeByAddr.get(u);
      const entry = {
        address: u,
        key: (held && held.key) || null, // a node made by this import gets its key in answerOf
        name: (node && nameOf(node)) || (held && held.name) || null,
        from: infoOf(ft),
        to: infoOf(to),
      };
      entry.words = `${labelOf(entry.from)} and ${labelOf(entry.to)} both hold ${labelOf(entry)}; it belongs to ${labelOf(entry.to)}, so only that tapestry's file can change it later.`;
      out.push(entry);
    }
  }
  return out.sort((a, b) => cmp(a.address, b.address) || cmp(a.from.address, b.from.address));
}

module.exports = { takenOverConceptsOf, handedOverOf };
