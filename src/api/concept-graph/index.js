/**
 * Tapestry Concept Graph — context-window-efficient API for AI agents.
 *
 * Provides a two-tier access pattern:
 *   1. Shallow summaries — compact fingerprints of every node so an AI agent
 *      can orient itself within a small token budget.
 *   2. Targeted expansion — full node content retrieved via stable `uuid` handles.
 *
 * Endpoints:
 *   GET /api/concept-graph/summaries
 *     All ConceptHeaders as compact summaries (name, description snippet, counts).
 *
 *   GET /api/concept-graph/concept-headers
 *     Every ConceptHeader with its JSON, { handle, name, json, own } (ADR tapestries/0008). `own` is the
 *     installed-firmware reader's ownsHeader (ADR graph-operations-first-slice/0113 Decision 3).
 *
 *   GET /api/concept-graph/node-json?uuid=<address>&uuid=…
 *     The JSON of up to 50 nodes by their own addresses, [{ uuid, json }] (ADR graph-operations-first-slice/0113
 *     Decision 4).
 *
 *   GET /api/concept-graph/firmware-concept/:slug
 *     Where a concept of the kernel table sits on this instance, from the installed-firmware reader:
 *     { slug, installed, address, basis } (ADR graph-operations-first-slice/0113 Decision 12).
 *
 *   GET /api/concept-graph/node/:handle
 *     Full content for a single node identified by its uuid handle.
 *
 *   GET /api/concept-graph/node/:handle/neighbors
 *     One-hop neighbors of a node, returned as summaries grouped by relationship type.
 *
 *   GET /api/concept-graph/subgraph/:handle
 *     BFS tree of summaries rooted at the node (query param: depth, default 1, max 3).
 */

const { runCypher } = require('../../lib/neo4j-driver');
const primaryLink = require('../../lib/primaryPropertyLink');
const { getConceptCoreNodes } = require('../../lib/conceptCoreNodes');
const { listConceptHeaders } = require('../../lib/conceptHeaders');
const { readNodeJson } = require('../../lib/nodeJson');
const installedFirmware = require('../../lib/installedFirmware');
const { answerFailure } = require('../../lib/answer-failure');

/** The read the installed-firmware reader loads through (ADR 0096 Decision 3). */
const read = (cypher, params) => runCypher(cypher, params);

// ─── Summaries ────────────────────────────────────────────────────────────────

async function handleSummaries(req, res) {
  try {
    const rows = await runCypher(`
      MATCH (n:ConceptHeader)
      // Both counts walk IS_A_SUPERSET_OF *forward* (parent-first, per ADR
      // relationship-primitives/0001) so elements and sets nested under the
      // superset are seen. Counting only direct members reported "word" — 582
      // elements under 47 sets — as EMPTY from the endpoint AGENTS.md makes the
      // first call of the orientation ladder. (ADR graph-curation-ui/0004 + A1.)
      //
      // This rule is duplicated in ui/src/utils/conceptCounts.js, deliberately:
      // ADR 0004 rejected a cross-tree CJS/ESM import and pinned the two together
      // with an equality test instead. If you change one, test/summaries-element-count.test.js
      // L2 will tell you the other no longer matches. Change both.
      OPTIONAL MATCH (n)-[:IS_THE_CONCEPT_FOR]->(:Superset)-[:IS_A_SUPERSET_OF*0..5]->(ss)-[:HAS_ELEMENT]->(e:NostrEvent|ListItem)
      OPTIONAL MATCH (n)-[:IS_THE_CONCEPT_FOR]->(:Superset)-[:IS_A_SUPERSET_OF*0..5]->(s)
      WITH n, count(distinct e) AS elementCount, count(distinct s) AS setCount
      OPTIONAL MATCH ${primaryLink.up('p:Property', 'n')}
      WITH n, elementCount, setCount, count(distinct p) AS propertyCount
      OPTIONAL MATCH (n)-[:HAS_TAG]->(jt:NostrEventTag {type: 'json'})
      WITH n, elementCount, setCount, propertyCount, jt
      RETURN
        n.uuid        AS handle,
        n.name        AS name,
        left(coalesce(n.content, ''), 200) AS description,
        jt.value      AS jsonTag,
        labels(n)     AS labels,
        elementCount,
        setCount,
        propertyCount
      ORDER BY n.name
    `);

    const summaries = rows.map(row => {
      let description = row.description || '';
      if (!description && row.jsonTag) {
        try {
          const parsed = JSON.parse(row.jsonTag);
          description = parsed.conceptHeader?.description || parsed.word?.name || '';
          description = description.slice(0, 200);
        } catch (_) {}
      }
      const { jsonTag, ...rest } = row;
      return { ...rest, description };
    });

    res.json({ success: true, count: summaries.length, summaries });
  } catch (err) {
    console.error('[concept-graph] summaries error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

// ─── Full node ────────────────────────────────────────────────────────────────

async function handleNode(req, res) {
  const handle = decodeURIComponent(req.params.handle);
  try {
    const rows = await runCypher(`
      MATCH (n {uuid: $handle})
      OPTIONAL MATCH (n)-[:HAS_TAG]->(t:NostrEventTag)
      WITH n, collect({ type: t.type, value: t.value }) AS tags
      RETURN n, labels(n) AS labels, tags
    `, { handle });

    if (!rows.length) {
      return res.status(404).json({ success: false, error: `No node found with uuid: ${handle}` });
    }

    const row = rows[0];
    res.json({ success: true, node: { ...row.n, labels: row.labels, tags: row.tags } });
  } catch (err) {
    console.error('[concept-graph] node error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

// ─── Neighbors ───────────────────────────────────────────────────────────────

async function handleNeighbors(req, res) {
  const handle = decodeURIComponent(req.params.handle);
  try {
    const rows = await runCypher(`
      MATCH (n {uuid: $handle})-[r]-(neighbor)
      WHERE NOT neighbor:NostrEventTag
      RETURN
        type(r)                       AS relationship,
        neighbor.uuid                 AS handle,
        neighbor.name                 AS name,
        labels(neighbor)              AS labels,
        left(neighbor.content, 150)   AS description
      ORDER BY relationship, neighbor.name
    `, { handle });

    // Group by relationship type
    const grouped = {};
    for (const row of rows) {
      const rel = row.relationship;
      if (!grouped[rel]) grouped[rel] = [];
      grouped[rel].push({
        handle: row.handle,
        name: row.name,
        labels: row.labels,
        description: row.description,
      });
    }

    res.json({ success: true, sourceHandle: handle, neighbors: grouped });
  } catch (err) {
    console.error('[concept-graph] neighbors error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

// ─── Core nodes ──────────────────────────────────────────────────────────────
// A concept's 8 core nodes + JSON, keyed by header handle. Relationships from Neo4j;
// JSON resolved through Tapestry LMDB (ADR tapestries/0004). Powers the tapestry
// per-concept detail views (and shares the read helper with the Firmware Explorer).

async function handleCoreNodes(req, res) {
  const handle = decodeURIComponent(req.params.handle);
  try {
    const { found, nodes } = await getConceptCoreNodes(handle);
    res.json({ success: true, handle, found, nodes });
  } catch (err) {
    console.error('[concept-graph] core-nodes error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

// ─── Concept headers ─────────────────────────────────────────────────────────
// Every concept header the graph holds, with its JSON (resolved through Tapestry LMDB), whether
// or not an event stands behind it. Powers the Tapestries concept picker (ADR tapestries/0008).
// `own` comes from the assistant's key and the kernel rule, not from the reader's snapshot, so this
// read loads none (ADR graph-operations-first-slice/0113 Decision 3, Amendment 2).

async function handleConceptHeaders(req, res) {
  try {
    const headers = (await listConceptHeaders()).map((h) => ({ ...h, own: installedFirmware.ownsHeader(h.handle) }));
    res.json({ success: true, count: headers.length, headers });
  } catch (err) {
    console.error('[concept-graph] concept-headers error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

// ─── Node JSON ───────────────────────────────────────────────────────────────
// The JSON of nodes by their own addresses: how a Tapestry's page resolves its imports from the graph
// (ADR graph-operations-first-slice/0113 Decisions 4 and 5).

const NODE_JSON_MAX = 50;
const ADDRESS_MAX_LENGTH = 512;

async function handleNodeJson(req, res) {
  const raw = req.query.uuid;
  const given = raw === undefined ? [] : Array.isArray(raw) ? raw : [raw];
  if (given.length === 0) {
    return res.status(400).json({ success: false, error: 'Give at least one uuid.' });
  }
  if (!given.every((u) => typeof u === 'string' && u.length > 0 && u.length <= ADDRESS_MAX_LENGTH)) {
    return res.status(400).json({ success: false, error: `Each uuid must be a string of 1 to ${ADDRESS_MAX_LENGTH} characters.` });
  }
  const uuids = [...new Set(given)];
  if (uuids.length > NODE_JSON_MAX) {
    return res.status(400).json({ success: false, error: `At most ${NODE_JSON_MAX} distinct uuids at a time.` });
  }
  try {
    await installedFirmware.ensure(read);
    const nodes = await readNodeJson(uuids);
    res.json({ success: true, count: nodes.length, nodes });
  } catch (err) {
    answerFailure(res, err, {
      label: 'concept-graph node-json',
      body: (reason) => ({ success: false, error: `Could not read the nodes from the graph (${reason}).` }),
    });
  }
}

// ─── A kernel concept's address ──────────────────────────────────────────────
// The pages ask here for the tapestry concept's address and build none (ADR graph-operations-first-slice/0113
// Decision 12). The address is the reader's conceptAddress; it is given only when the graph holds a concept header
// there. When the graph can't be read the answer is a 500 that still gives that address, which for a slug of the kernel
// table needs no read, so the directory can list the instance's own Tapestries from the relay (Amendment 2).

const HEADER_AT_CYPHER = `MATCH (h:NostrEvent|TapestryNode {uuid: $uuid}) WHERE h:ConceptHeader
RETURN h.uuid AS uuid LIMIT 1`;

async function handleFirmwareConcept(req, res) {
  const slug = req.params.slug;
  if (!installedFirmware.KERNEL.slugs.includes(slug)) {
    return res.status(404).json({ success: false, error: `The kernel table names no concept ${JSON.stringify(slug)}.` });
  }
  try {
    await installedFirmware.ensure(read);
    const basis = installedFirmware.basis();
    const address = installedFirmware.conceptAddress(slug);
    const rows = address ? await runCypher(HEADER_AT_CYPHER, { uuid: address }) : [];
    const installed = rows.length > 0;
    res.json({ success: true, slug, installed, address: installed ? address : null, basis });
  } catch (err) {
    let address = null;
    try { address = installedFirmware.conceptAddress(slug); } catch { /* no address to give */ }
    answerFailure(res, err, {
      label: 'concept-graph firmware-concept',
      body: (reason) => ({ success: false, slug, error: `Could not read the concept from the graph (${reason}).`, address }),
    });
  }
}

// ─── Subgraph (BFS) ──────────────────────────────────────────────────────────

async function handleSubgraph(req, res) {
  const handle = decodeURIComponent(req.params.handle);
  const depth = Math.min(parseInt(req.query.depth, 10) || 1, 3);

  try {
    // Fetch root node summary
    const rootRows = await runCypher(`
      MATCH (n {uuid: $handle})
      RETURN n.uuid AS handle, n.name AS name, labels(n) AS labels,
             left(n.content, 200) AS description
    `, { handle });

    if (!rootRows.length) {
      return res.status(404).json({ success: false, error: `No node found with uuid: ${handle}` });
    }

    const root = { ...rootRows[0], children: {} };

    // BFS — each level fetches neighbors of all nodes collected in the prior level
    async function expand(node, remainingDepth) {
      if (remainingDepth <= 0) return;

      const neighborRows = await runCypher(`
        MATCH (n {uuid: $handle})-[r]-(neighbor)
        WHERE NOT neighbor:NostrEventTag
        RETURN
          type(r)                     AS relationship,
          neighbor.uuid               AS handle,
          neighbor.name               AS name,
          labels(neighbor)            AS labels,
          left(neighbor.content, 150) AS description
        ORDER BY relationship, neighbor.name
      `, { handle: node.handle });

      for (const row of neighborRows) {
        const rel = row.relationship;
        if (!node.children[rel]) node.children[rel] = [];
        const child = {
          handle: row.handle,
          name: row.name,
          labels: row.labels,
          description: row.description,
          children: {},
        };
        node.children[rel].push(child);
        await expand(child, remainingDepth - 1);
      }
    }

    await expand(root, depth);

    res.json({ success: true, depth, subgraph: root });
  } catch (err) {
    console.error('[concept-graph] subgraph error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

// ─── Router registration ─────────────────────────────────────────────────────

function registerConceptGraphRoutes(app) {
  app.get('/api/concept-graph/summaries',             handleSummaries);
  app.get('/api/concept-graph/concept-headers',       handleConceptHeaders);
  app.get('/api/concept-graph/node-json',             handleNodeJson);
  app.get('/api/concept-graph/firmware-concept/:slug', handleFirmwareConcept);
  app.get('/api/concept-graph/node/:handle/neighbors', handleNeighbors);
  app.get('/api/concept-graph/node/:handle/core-nodes', handleCoreNodes);
  app.get('/api/concept-graph/node/:handle',           handleNode);
  app.get('/api/concept-graph/subgraph/:handle',       handleSubgraph);
}

module.exports = { registerConceptGraphRoutes };
