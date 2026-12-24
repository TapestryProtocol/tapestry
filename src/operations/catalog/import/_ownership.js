'use strict';
/**
 * Tapestry ownership analysis for `import file`: tie-breaker stopgap, file tapestry discovery, post-import scope
 * simulation, and the ownership-preservation rule. Kept in one module so the tie-breaker and ownership rule can be
 * replaced alone without touching the rest of `import/file.js`.
 *
 * Loads nothing at require time that opens a store or database.
 */

const BATCH = 500;
const MAX_DEPTH = 4;
const MAX_GRAPHS = 50;
const CLASS_LEVELS = 6;
const PROPERTY_DEPTH = 32;
const HEX64 = /^[0-9a-f]{64}$/;

const chunks = (list, n) => {
  const out = [];
  for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n));
  return out;
};
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const relKey = (from, type, to) => `${from}\u0000${type}\u0000${to}`;

function coreTypeNames(R) {
  return [R.SCHEMA, R.PRIMARY, R.PROPERTIES, R.TREE, R.CORE, R.GRAPH];
}

function scopeRelTypeSet(R) {
  return new Set([R.GRAPH, R.SCHEMA, R.PRIMARY, R.PROPERTIES, R.TREE, R.CORE, R.INIT, R.PROP, R.TERM, R.MEMBER]);
}

/**
 * Stopgap tie-breaker resolving which tapestry holds a node from current graph structure:
 *   (a) collapse sub-tapestries listed directly in an outer tapestry's `graph.nodes` (`encloses`);
 *   (b) direct listing or own concept structure (strength 2) beats gathered as a set element (strength 1);
 *   (c) when level, a base tapestry beats a tapestry that imports it transitively via `graph.imports`;
 *   (d) when neither imports the other, all strongest holders remain winners (neither file may change the node).
 *
 * Stopgap: replaced by a record of which tapestry brought each node. Kept as its own helper so it can be replaced
 * alone.
 */
function createTieBreaker({ tapestries, scopeByAddr }) {
  const importsTransitively = new Map();
  for (const t of tapestries) {
    const visited = new Set();
    const stack = [...(scopeByAddr.get(t.address)?.importedTapestries || [])];
    while (stack.length) {
      const b = stack.pop();
      if (b === t.address || visited.has(b)) continue;
      visited.add(b);
      const bScope = scopeByAddr.get(b);
      if (bScope) for (const next of bScope.importedTapestries) if (!visited.has(next)) stack.push(next);
    }
    importsTransitively.set(t.address, visited);
  }

  // Only direct listing in graph.nodes encloses a sub-tapestry — never core wiring links or set membership.
  const encloses = (outerAddr, innerAddr) => {
    const o = scopeByAddr.get(outerAddr);
    const i = scopeByAddr.get(innerAddr);
    const oListed = o && o.listedNodes;
    const iListed = i && i.listedNodes;
    return !!(oListed && oListed.has(innerAddr) && !(iListed && iListed.has(outerAddr)));
  };

  const resolveCache = new Map();
  const resolveHolders = (addr) => {
    if (resolveCache.has(addr)) return resolveCache.get(addr);
    const allHolders = tapestries.filter((t) => {
      const sc = scopeByAddr.get(t.address);
      return !!(sc && sc.addresses.has(addr));
    });
    if (!allHolders.length) {
      const empty = { allHolders: [], topLevel: [], strongest: [], winners: [] };
      resolveCache.set(addr, empty);
      return empty;
    }
    const topLevel = allHolders.filter((t) => !allHolders.some((o) => o.address !== t.address && encloses(o.address, t.address)));
    const strengthOf = (t) => (scopeByAddr.get(t.address).direct.has(addr) ? 2 : 1);
    let maxS = 0;
    for (const t of topLevel) maxS = Math.max(maxS, strengthOf(t));
    const strongest = topLevel.filter((t) => strengthOf(t) === maxS);
    const winners = strongest.filter((l) => !strongest.some((b) => b.address !== l.address
      && importsTransitively.get(l.address)?.has(b.address)
      && !importsTransitively.get(b.address)?.has(l.address)));
    const res = { allHolders, topLevel, strongest, winners };
    resolveCache.set(addr, res);
    return res;
  };

  return { resolveHolders, encloses, importsTransitively };
}

/**
 * Every own-author tapestry node inside `doc.nodes` (plus any existing own-author node outside `doc.nodes` newly
 * linked into the `tapestry` class thread via `doc.relationships` or `restoredLinks`).
 */
function tapestriesInFile(doc, ta, {
  existingTapestryAddrs = new Set(),
  existingTapestrySets = new Set(),
  restoredLinks = [],
} = {}) {
  const F = require('./_file');
  const Sc = require('../export/_scope');
  const fwReader = require('../../../lib/installedFirmware');
  const tapHeader = fwReader.conceptAddress('tapestry');
  const R = fwReader.rel();

  const allLinks = [...doc.relationships];
  for (const r of restoredLinks) {
    const [from, to] = r.direction === 'in' ? [r.other, r.node] : [r.node, r.other];
    allLinks.push({ type: r.type, from, to });
  }

  const inThread = new Set();
  if (tapHeader) {
    const sets = new Set(existingTapestrySets);
    for (const r of allLinks) {
      if (r.type === R.INIT && r.from === tapHeader) sets.add(r.to);
    }
    const supAddr = `39999:${ta}:tapestry-superset`;
    if (doc.nodes.some((n) => n.address === supAddr)) sets.add(supAddr);
    let grew = true;
    while (grew) {
      grew = false;
      for (const r of allLinks) {
        if (r.type === R.PROP && sets.has(r.from) && !sets.has(r.to)) { sets.add(r.to); grew = true; }
      }
    }
    for (const r of allLinks) {
      if (r.type === R.TERM && sets.has(r.from)) inThread.add(r.to);
    }
  }

  const out = [];
  const seen = new Set();
  for (const n of doc.nodes) {
    if (n.address.split(':')[1] !== ta) continue;
    const jTag = (n.tags || []).find((t) => t[0] === 'json');
    const j = jTag ? Sc.inlineJson(jTag[1]) : null;
    const isTap = n.address === doc.root
      || existingTapestryAddrs.has(n.address)
      || Sc.isTapestryJson(j)
      || (tapHeader && (n.tags || []).some((t) => t[0] === 'z' && t[1] === tapHeader))
      || inThread.has(n.address);
    if (!isTap) continue;
    seen.add(n.address);
    const g = j && j.graph && typeof j.graph === 'object' && !Array.isArray(j.graph) ? j.graph : null;
    out.push({
      node: n,
      address: n.address,
      name: F.nameOf(n),
      listedNodes: g ? Sc.listed(g.nodes) : [],
      listedImports: g ? Sc.listed(g.imports) : [],
    });
  }
  // Catch an existing node outside doc.nodes newly wired into the tapestry class thread.
  for (const addr of inThread) {
    if (seen.has(addr) || addr.split(':')[1] !== ta) continue;
    seen.add(addr);
    out.push({
      node: null,
      address: addr,
      name: null,
      listedNodes: [],
      listedImports: [],
    });
  }
  return out.sort((a, b) => cmp(a.address, b.address));
}

function emptyScope() {
  return {
    all: [],
    facts: new Map(),
    addresses: new Set(),
    direct: new Set(),
    gathered: new Set(),
    listedNodes: new Set(),
    importedTapestries: new Set(),
    notFoundAddresses: new Set(),
    factByAddress: new Map(),
  };
}

function docNodeJson(n) {
  if (!n) return null;
  const Sc = require('../export/_scope');
  const jTag = (n.tags || []).find((t) => t[0] === 'json');
  return jTag ? Sc.inlineJson(jTag[1]) : null;
}

/**
 * Simulate each affected tapestry's ownership scope over the virtual post-import graph
 * (existing graph overlaid with `prePlan.toCreate`, `prePlan.toChange`, `prePlan.rels`, `restoredLinks`, minus
 * `prePlan.relsRemoved`). Unaffected existing tapestries reuse their `before` scope without running any query.
 */
async function simulateAfterScopes(read, {
  doc,
  ta,
  existing,
  prePlan,
  restoredLinks = [],
  allTapestries,
  fileTapestries,
  scopeByAddr,
  firmwareNodes = new Set(),
  firmwareConcepts = new Set(),
}) {
  const F = require('./_file');
  const Sc = require('../export/_scope');
  const fwReader = require('../../../lib/installedFirmware');
  const R = fwReader.rel();
  const CORE = coreTypeNames(R);
  const SCOPE_TYPES = scopeRelTypeSet(R);

  const afterTapMap = new Map();
  for (const t of allTapestries) afterTapMap.set(t.address, t);
  for (const ft of fileTapestries) {
    if (!afterTapMap.has(ft.address)) {
      afterTapMap.set(ft.address, {
        key: existing.get(ft.address)?.key || null,
        address: ft.address,
        name: ft.name || existing.get(ft.address)?.name || null,
      });
    }
  }
  const afterTapestries = [...afterTapMap.values()].sort((a, b) => cmp(a.address, b.address));
  const afterTapAddrSet = new Set(afterTapestries.map((t) => t.address));

  // Overlay of nodes changed or created by this file (doc.nodes takes precedence for these addresses).
  const writtenNodeByAddr = new Map();
  for (const n of prePlan.toCreate) writtenNodeByAddr.set(n.address, n);
  for (const x of prePlan.toChange) writtenNodeByAddr.set(x.node.address, x.node);

  // Delta edges for scope-relevant relationship types.
  const addedOut = new Map();
  const addedIn = new Map();
  const removedEdges = new Set();
  const addEdge = (map, k, entry) => {
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(entry);
  };
  const scopeEdgesAdded = [];
  for (const r of prePlan.rels) {
    if (!SCOPE_TYPES.has(r.type)) continue;
    scopeEdgesAdded.push({ from: r.from, type: r.type, to: r.to });
    addEdge(addedOut, r.from, { type: r.type, to: r.to });
    addEdge(addedIn, r.to, { type: r.type, from: r.from });
  }
  for (const r of restoredLinks) {
    if (!SCOPE_TYPES.has(r.type)) continue;
    const [from, to] = r.direction === 'in' ? [r.other, r.node] : [r.node, r.other];
    scopeEdgesAdded.push({ from, type: r.type, to });
    addEdge(addedOut, from, { type: r.type, to });
    addEdge(addedIn, to, { type: r.type, from });
  }
  const scopeEdgesRemoved = [];
  for (const r of prePlan.relsRemoved) {
    if (!SCOPE_TYPES.has(r.type)) continue;
    scopeEdgesRemoved.push(r);
    removedEdges.add(relKey(r.from, r.type, r.to));
  }

  // Addresses whose scope participation may change during this import.
  const touchedScopeAddrs = new Set();
  for (const a of writtenNodeByAddr.keys()) touchedScopeAddrs.add(a);
  for (const r of scopeEdgesAdded) { touchedScopeAddrs.add(r.from); touchedScopeAddrs.add(r.to); }
  for (const r of scopeEdgesRemoved) { touchedScopeAddrs.add(r.from); touchedScopeAddrs.add(r.to); }

  const intersectsTouched = (set) => {
    if (!set || !set.size || !touchedScopeAddrs.size) return false;
    const [small, big] = set.size <= touchedScopeAddrs.size ? [set, touchedScopeAddrs] : [touchedScopeAddrs, set];
    for (const x of small) if (big.has(x)) return true;
    return false;
  };

  // Identify which tapestries actually need simulation. An existing tapestry carried unchanged whose
  // scope and unresolved references do not intersect any written node or changed scope edge keeps its before scope.
  const affectedAddrs = new Set();
  for (const t of afterTapestries) {
    if (!scopeByAddr.has(t.address)) {
      affectedAddrs.add(t.address);
      continue;
    }
    const bs = scopeByAddr.get(t.address);
    if (intersectsTouched(bs.addresses) || intersectsTouched(bs.notFoundAddresses)) {
      affectedAddrs.add(t.address);
    }
  }

  const afterScopeByAddr = new Map();
  for (const t of afterTapestries) {
    if (!affectedAddrs.has(t.address) && scopeByAddr.has(t.address)) {
      afterScopeByAddr.set(t.address, scopeByAddr.get(t.address));
    }
  }
  if (!affectedAddrs.size) {
    return { afterTapestries, afterScopeByAddr, affectedAddrs };
  }

  // Single-hop cached graph readers for the virtual graph G_after.
  const metaCache = new Map(); // addr → { exists, key, author, name, labels, person, tag, change, placeholder } | null
  const jsonCache = new Map(); // addr → object | null
  const idToAddrCache = new Map(); // eventId → addr | null
  const outCache = new Map(); // `${addr}\0${type}` → [toAddr]
  const inCache = new Map(); // `${addr}\0${type}` → [fromAddr]

  const metaOfWritten = (n) => ({
    exists: true,
    key: existing.get(n.address)?.key || null,
    author: n.address.split(':')[1] || null,
    name: F.nameOf(n) || null,
    labels: Array.isArray(n.labels) ? n.labels : [],
    person: false,
    tag: false,
    change: false,
    placeholder: false,
  });

  const loadMeta = async (addrs) => {
    const need = [];
    for (const a of new Set(addrs)) {
      if (metaCache.has(a)) continue;
      if (writtenNodeByAddr.has(a)) {
        metaCache.set(a, metaOfWritten(writtenNodeByAddr.get(a)));
      } else {
        need.push(a);
      }
    }
    for (const part of chunks(need, BATCH)) {
      const found = new Set();
      const rows = await read(
        `UNWIND $uuids AS u
         MATCH (n:TapestryNode {uuid: u})
         WHERE NOT n:NostrEventTag AND NOT n:GraphChange
         OPTIONAL MATCH (n)-[:HAS_TAG]->(t:NostrEventTag)
         RETURN u AS uuid, n.tapestryKey AS key, n.pubkey AS pubkey,
                coalesce(n.tapestryValue, n.name) AS name, n.name AS rawName,
                n.tapestryValue AS tapestryValue, n.content AS content,
                labels(n) AS labels, n.created_at AS created_at, count(t) AS tagCount`,
        { uuids: part },
      );
      for (const r of rows) {
        if (found.has(r.uuid)) continue;
        found.add(r.uuid);
        const ls = Array.isArray(r.labels) ? r.labels : [];
        metaCache.set(r.uuid, {
          exists: true,
          key: r.key || null,
          author: typeof r.pubkey === 'string' && r.pubkey ? r.pubkey : null,
          name: r.name || null,
          labels: ls,
          person: ls.includes('NostrUser'),
          tag: ls.includes('NostrEventTag'),
          change: ls.includes('GraphChange'),
          placeholder: Sc.isBarePlaceholder(r),
        });
      }
      for (const u of part) if (!found.has(u)) metaCache.set(u, null);
    }
  };

  const resolveRefs = async (refs) => {
    const unique = [...new Set(refs.filter((x) => typeof x === 'string' && x))];
    await loadMeta(unique);
    const out = new Map();
    const idCandidates = [];
    for (const ref of unique) {
      const m = metaCache.get(ref);
      if (m && !m.placeholder && !m.tag && !m.change) {
        out.set(ref, ref);
      } else if (HEX64.test(ref)) {
        if (idToAddrCache.has(ref)) {
          if (idToAddrCache.get(ref)) out.set(ref, idToAddrCache.get(ref));
        } else {
          idCandidates.push(ref);
        }
      }
    }
    for (const part of chunks(idCandidates, BATCH)) {
      const found = new Set();
      const rows = await read(
        `UNWIND $ids AS i
         MATCH (n:NostrEvent|TapestryNode {id: i})
         WHERE NOT n:NostrEventTag AND NOT n:GraphChange AND n.uuid IS NOT NULL
         OPTIONAL MATCH (n)-[:HAS_TAG]->(t:NostrEventTag)
         RETURN i AS id, n.uuid AS uuid, labels(n) AS labels, n.created_at AS created_at,
                n.name AS name, n.tapestryValue AS tapestryValue, n.content AS content, count(t) AS tagCount`,
        { ids: part },
      );
      for (const r of rows) {
        if (found.has(r.id) || Sc.isBarePlaceholder(r)) continue;
        found.add(r.id);
        idToAddrCache.set(r.id, r.uuid);
        out.set(r.id, r.uuid);
      }
      for (const i of part) if (!found.has(i)) idToAddrCache.set(i, null);
    }
    return out;
  };

  const loadJson = async (addrs) => {
    const need = [];
    for (const a of new Set(addrs)) {
      if (jsonCache.has(a)) continue;
      if (writtenNodeByAddr.has(a)) {
        jsonCache.set(a, docNodeJson(writtenNodeByAddr.get(a)));
      } else {
        need.push(a);
      }
    }
    for (const part of chunks(need, BATCH)) {
      const found = new Set();
      const rows = await read(
        `UNWIND $uuids AS u
         MATCH (n:TapestryNode {uuid: u})-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
         RETURN u AS uuid, t.value AS value`,
        { uuids: part },
      );
      for (const r of rows) {
        if (found.has(r.uuid)) continue;
        found.add(r.uuid);
        jsonCache.set(r.uuid, Sc.storedJson(r.value));
      }
      for (const u of part) if (!found.has(u)) jsonCache.set(u, null);
    }
  };

  const loadNeighbors = async (dir, addrs, types) => {
    const cache = dir === 'out' ? outCache : inCache;
    const addedMap = dir === 'out' ? addedOut : addedIn;
    const needByType = new Map();
    for (const type of types) {
      const miss = [];
      for (const a of new Set(addrs)) {
        const ck = `${a}\u0000${type}`;
        if (!cache.has(ck)) miss.push(a);
      }
      if (miss.length) needByType.set(type, miss);
    }
    for (const [type, miss] of needByType) {
      for (const part of chunks(miss, BATCH)) {
        const pattern = dir === 'out'
          ? `(a:TapestryNode {uuid: u})-[:\`${type}\`]->(b:TapestryNode)`
          : `(b:TapestryNode)-[:\`${type}\`]->(a:TapestryNode {uuid: u})`;
        const rows = await read(
          `UNWIND $uuids AS u
           MATCH ${pattern}
           WHERE b.uuid IS NOT NULL AND NOT b:NostrEventTag AND NOT b:GraphChange
           RETURN u AS a, b.uuid AS b`,
          { uuids: part },
        );
        const byA = new Map(part.map((u) => [u, new Set()]));
        for (const r of rows) {
          const from = dir === 'out' ? r.a : r.b;
          const to = dir === 'out' ? r.b : r.a;
          if (removedEdges.has(relKey(from, type, to))) continue;
          byA.get(r.a)?.add(r.b);
        }
        for (const u of part) {
          const set = byA.get(u);
          for (const e of addedMap.get(u) || []) {
            if (e.type === type) set.add(dir === 'out' ? e.to : e.from);
          }
          cache.set(`${u}\u0000${type}`, [...set]);
        }
      }
    }
  };

  const getNeighbors = async (dir, addrs, types) => {
    await loadNeighbors(dir, addrs, types);
    const cache = dir === 'out' ? outCache : inCache;
    const out = new Set();
    for (const a of addrs) {
      for (const type of types) {
        for (const b of cache.get(`${a}\u0000${type}`) || []) out.add(b);
      }
    }
    return [...out];
  };

  const canBeOwn = (a) => {
    const m = metaCache.get(a);
    return !!(m && !m.person && !m.tag && !m.change && !m.placeholder && (m.author === null || m.author === ta));
  };

  const simulateOne = async (rootAddr) => {
    const direct = new Set([rootAddr]);
    const gathered = new Set();
    const listedNodes = new Set();
    const importedTapestries = new Set();
    const notFoundAddresses = new Set();
    const followed = new Set();
    const queue = [{ addr: rootAddr, depth: 0 }];
    const structural = [];
    const elements = [];

    while (queue.length && followed.size < MAX_GRAPHS) {
      const { addr: g, depth } = queue.shift();
      if (followed.has(g)) continue;
      followed.add(g);
      await loadJson([g]);
      const j = jsonCache.get(g);
      const graph = j && typeof j.graph === 'object' && !Array.isArray(j.graph) ? j.graph : null;
      if (graph) {
        const nodes = Sc.listed(graph.nodes);
        const imports = Sc.listed(graph.imports);
        const named = await resolveRefs([...nodes, ...imports]);
        for (const [where, list] of [['graph.nodes', nodes], ['graph.imports', imports]]) {
          for (const ref of list) {
            const target = named.get(ref);
            if (!target) {
              notFoundAddresses.add(ref);
              continue;
            }
            if (where === 'graph.imports' && afterTapAddrSet.has(target)) {
              importedTapestries.add(target);
              continue;
            }
            if (firmwareNodes.has(target)) continue;
            direct.add(target);
            if (depth === 0 && where === 'graph.nodes') listedNodes.add(target);
            if (where === 'graph.imports' && !followed.has(target) && depth + 1 <= MAX_DEPTH) {
              queue.push({ addr: target, depth: depth + 1 });
            }
          }
        }
      }
      // conceptPartsOf(g) in G_after.
      const hCandidates = await getNeighbors('out', [g], [R.GRAPH]);
      const headers = hCandidates.filter((h) => !firmwareConcepts.has(h));
      if (headers.length) {
        structural.push(...headers);
        const core = await getNeighbors('in', headers, CORE);
        structural.push(...core);
        const supersets = await getNeighbors('out', headers, [R.INIT]);
        structural.push(...supersets);
        const sets = new Set(supersets);
        let frontier = supersets;
        for (let d = 1; d <= CLASS_LEVELS && frontier.length; d += 1) {
          const next = [];
          for (const s of await getNeighbors('out', frontier, [R.PROP])) {
            if (!sets.has(s)) { sets.add(s); next.push(s); }
          }
          frontier = next;
        }
        for (const s of sets) structural.push(s);
        if (sets.size) {
          elements.push(...await getNeighbors('out', [...sets], [R.TERM]));
        }
      }
    }

    await loadMeta([...direct, ...structural, ...elements]);
    for (const a of structural) {
      if (canBeOwn(a) && !firmwareNodes.has(a)) direct.add(a);
    }
    for (const a of elements) {
      if (canBeOwn(a) && !firmwareNodes.has(a)) gathered.add(a);
    }

    // Property trees keep the holding strength of their ConceptHeader (direct stays direct, gathered stays gathered).
    const collectTreeProps = async (headerAddrs) => {
      if (!headerAddrs.length) return [];
      const primaries = await getNeighbors('in', headerAddrs, [R.PRIMARY]);
      let frontier = primaries;
      const seenProps = new Set(primaries);
      const treeProps = new Set();
      for (let d = 1; d <= PROPERTY_DEPTH && frontier.length; d += 1) {
        const next = [];
        for (const p of await getNeighbors('in', frontier, [R.MEMBER])) {
          if (!seenProps.has(p)) { seenProps.add(p); next.push(p); }
          treeProps.add(p);
        }
        frontier = next;
      }
      if (!treeProps.size) return [];
      await loadMeta([...treeProps]);
      return [...treeProps].filter((p) => {
        const m = metaCache.get(p);
        return m && m.labels.includes('Property') && canBeOwn(p) && !firmwareNodes.has(p);
      });
    };
    const directHeaderAddrs = [];
    const gatheredHeaderAddrs = [];
    for (const a of new Set([...direct, ...gathered])) {
      const m = metaCache.get(a);
      if (!m || !m.labels.includes('ConceptHeader')) continue;
      if (direct.has(a)) directHeaderAddrs.push(a);
      else gatheredHeaderAddrs.push(a);
    }
    for (const p of await collectTreeProps(directHeaderAddrs)) direct.add(p);
    for (const p of await collectTreeProps(gatheredHeaderAddrs)) if (!direct.has(p)) gathered.add(p);

    const addresses = new Set();
    const factByAddress = new Map();
    const finalDirect = new Set();
    const finalGathered = new Set();
    for (const a of new Set([...direct, ...gathered])) {
      const m = metaCache.get(a);
      if (firmwareNodes.has(a)) continue;
      if (m && (m.person || m.tag || m.change || m.placeholder)) continue;
      if (!m && !writtenNodeByAddr.has(a)) continue;
      addresses.add(a);
      if (m) factByAddress.set(a, { key: m.key, name: m.name });
      if (direct.has(a)) finalDirect.add(a);
      else if (gathered.has(a)) finalGathered.add(a);
    }
    return {
      all: [],
      facts: new Map(),
      addresses,
      direct: finalDirect,
      gathered: finalGathered,
      listedNodes,
      importedTapestries,
      notFoundAddresses,
      factByAddress,
    };
  };

  for (const addr of affectedAddrs) {
    afterScopeByAddr.set(addr, await simulateOne(addr));
  }
  return { afterTapestries, afterScopeByAddr, affectedAddrs };
}

/**
 * Narrower ownership-preservation rule (needs no per-node provenance record):
 *   1. No tapestry (existing or brought by this file) may gain a new direct hold on an own-author node that another
 *      tapestry already holds here — gathering never counts as holding a node already.
 *   2. No node held before by another tapestry (other than solely the incoming root) may change winning owner(s)
 *      through this file.
 *
 * Returns claim entries for `F.findClashes`.
 */
function findOwnershipTransfers({
  doc,
  ta,
  rootExists,
  existing,
  nodeByAddr,
  conceptByAddr,
  firmwareNodes = new Set(),
  fileTapestries,
  scopeByAddr,
  before,
  afterTapestries,
  afterScopeByAddr,
  after,
  affectedAddrs,
}) {
  const F = require('./_file');
  const rootNode = doc.nodes.find((n) => n.address === doc.root);
  const incomingTapestry = { address: doc.root, name: rootNode ? F.nameOf(rootNode) : null };
  const fileTapByAddr = new Map(fileTapestries.map((ft) => [ft.address, ft]));

  const claims = [];
  const seen = new Set();
  const pushClaim = (u, holder, tapestry) => {
    const k = `${u}\u0000${holder.address}\u0000${tapestry.address}`;
    if (seen.has(k)) return;
    seen.add(k);
    const held = existing.get(u);
    const fileNode = nodeByAddr.get(u);
    const ec = conceptByAddr.get(u);
    const ck = (ec && ec.oKey) || (fileNode ? F.conceptKeyOfNode(fileNode) : null);
    const hFact = scopeByAddr.get(holder.address)?.factByAddress.get(u);
    claims.push({
      address: u,
      key: (held && held.key) || (hFact && hFact.key) || null,
      name: (held && held.name) || (hFact && hFact.name) || (fileNode ? F.nameOf(fileNode) : null) || null,
      conceptKey: ck || null,
      holder,
      tapestry,
    });
  };

  // Part I: no tapestry may gain a new direct hold on a node another tapestry already holds here.
  for (const T of afterTapestries) {
    const afterSc = afterScopeByAddr.get(T.address);
    if (!afterSc) continue;
    const beforeDirect = scopeByAddr.get(T.address)?.direct || new Set();
    const ft = fileTapByAddr.get(T.address);
    const tapInfo = { address: T.address, name: (ft && ft.name) || T.name || null };
    for (const u of afterSc.direct) {
      if (u.split(':')[1] !== ta || firmwareNodes.has(u)) continue;
      if (beforeDirect.has(u)) continue; // direct-only: gathering does NOT count as holding
      const beforeRes = before.resolveHolders(u);
      const ownedSolelyByRoot = rootExists && beforeRes.winners.length === 1 && beforeRes.winners[0].address === doc.root;
      const rivals = beforeRes.winners.filter(
        (h) => h.address !== T.address && !(ownedSolelyByRoot && h.address === doc.root),
      );
      if (rivals.length) {
        for (const h of rivals) pushClaim(u, h, tapInfo);
        continue;
      }
      // Same-file direct-vs-direct overlap between two new non-enclosing tapestries.
      if (!beforeRes.allHolders.length) {
        for (const O of afterTapestries) {
          if (O.address === T.address) continue;
          const oAfter = afterScopeByAddr.get(O.address);
          if (!oAfter || !oAfter.direct.has(u)) continue;
          if (after.encloses(O.address, T.address) || after.encloses(T.address, O.address)) continue;
          const tImportsO = after.importsTransitively.get(T.address)?.has(O.address);
          const oImportsT = after.importsTransitively.get(O.address)?.has(T.address);
          if (tImportsO || (!oImportsT && T.address > O.address)) {
            pushClaim(u, O, tapInfo);
          }
        }
      }
    }
  }

  // Part II: existing winners never change through an arriving file (for any node not solely owned by doc.root).
  const candidateAddrs = new Set();
  for (const tAddr of affectedAddrs) {
    const bs = scopeByAddr.get(tAddr);
    const as = afterScopeByAddr.get(tAddr);
    if (bs) for (const u of bs.addresses) candidateAddrs.add(u);
    if (as) for (const u of as.addresses) candidateAddrs.add(u);
  }
  const sameWinners = (a, b) => {
    if (a.length !== b.length) return false;
    const sa = a.map((x) => x.address).sort();
    const sb = b.map((x) => x.address).sort();
    return sa.every((v, i) => v === sb[i]);
  };
  for (const u of candidateAddrs) {
    if (u.split(':')[1] !== ta || firmwareNodes.has(u)) continue;
    const beforeRes = before.resolveHolders(u);
    if (!beforeRes.winners.length) continue;
    if (rootExists && beforeRes.winners.length === 1 && beforeRes.winners[0].address === doc.root) continue;
    const afterRes = after.resolveHolders(u);
    if (!sameWinners(beforeRes.winners, afterRes.winners)) {
      const holders = beforeRes.winners.filter((h) => h.address !== doc.root);
      for (const h of holders) pushClaim(u, h, incomingTapestry);
    }
  }

  return claims;
}

module.exports = {
  createTieBreaker,
  tapestriesInFile,
  simulateAfterScopes,
  findOwnershipTransfers,
  emptyScope,
};
