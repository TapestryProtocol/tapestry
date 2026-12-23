/**
 * Tapestry Key API — manage tapestryKey, tapestryJSON, and tapestryJsonUpdatedAt
 * on Neo4j nodes, backed by the LMDB tapestry-store.
 *
 * Endpoints:
 *   GET  /api/tapestry-key/status         — count of initialized vs uninitialized nodes
 *   POST /api/tapestry-key/initialize     — assign tapestryKey to all nodes that lack one
 *   GET  /api/tapestry-key/:key           — fetch tapestryJSON from LMDB by tapestryKey
 *   POST /api/tapestry-key/:key           — write tapestryJSON to LMDB and update Neo4j timestamp
 */

const crypto = require('crypto');
const { runCypher, writeCypher } = require('../../lib/neo4j-driver');
const firmware = require('../../lib/routeFirmware');
const store = require('../../lib/tapestry-store');
const { deriveByKey, deriveAll, registeredLabels } = require('../../lib/tapestry-derive');
const { registerAll } = require('../../lib/derivers');

// Register all derivers on first load
registerAll();

/**
 * Generate a v4 UUID.
 */
function uuidv4() {
  return crypto.randomUUID();
}

// ── Status ──

/**
 * Counts of the nodes with an address (a uuid or an id), with and without a tapestryKey, and of what the LMDB holds for
 * each of those keyed nodes: derived (a Tapestry JSON with data), empty, or missing. The answer of
 * GET /api/tapestry-key/status, and lifecycle status's cache part (ADR graph-operations-foundation/0001 Decision 11).
 * Only the addressed nodes' keys are read and looked up, so the LMDB figures add up to `initialized`; since
 * tapestry-keys, every NostrUser and tag node has a key too (story graph-operations-foundation #7).
 * @returns {Promise<{ initialized: number, uninitialized: number, total: number, lmdb: { derived: number, empty: number, missing: number } }>}
 */
async function readTapestryKeyCounts() {
  const rows = await runCypher(`
    MATCH (n)
    WHERE n.uuid IS NOT NULL OR n.id IS NOT NULL
    WITH n,
         CASE WHEN n.tapestryKey IS NOT NULL AND n.tapestryKey <> '{}' THEN true ELSE false END AS initialized
    RETURN initialized, count(n) AS count
  `);

  const result = { initialized: 0, uninitialized: 0, total: 0 };
  for (const row of rows) {
    if (row.initialized) {
      result.initialized = Number(row.count);
    } else {
      result.uninitialized = Number(row.count);
    }
  }
  result.total = result.initialized + result.uninitialized;

  // For each initialized node counted above (the same address filter), check its LMDB status
  let lmdbDerived = 0, lmdbEmpty = 0, lmdbMissing = 0;
  if (result.initialized > 0) {
    const keyRows = await runCypher(`
      MATCH (n)
      WHERE (n.uuid IS NOT NULL OR n.id IS NOT NULL)
        AND n.tapestryKey IS NOT NULL AND n.tapestryKey <> '{}'
      RETURN n.tapestryKey AS tk
    `);
    for (const row of keyRows) {
      const entry = store.get(row.tk);
      if (!entry) {
        lmdbMissing++;
      } else {
        const data = entry.data;
        if (!data || (typeof data === 'object' && Object.keys(data).length === 0)) {
          lmdbEmpty++;
        } else {
          lmdbDerived++;
        }
      }
    }
  }
  result.lmdb = {
    derived: lmdbDerived,
    empty: lmdbEmpty,
    missing: lmdbMissing,
  };

  return result;
}

/**
 * GET /api/tapestry-key/status
 * Returns counts of nodes with/without tapestryKey.
 */
async function handleStatus(req, res) {
  try {
    res.json({ success: true, data: await readTapestryKeyCounts() });
  } catch (err) {
    console.error('[tapestry-key] status error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
}

// ── Initialize ──

/**
 * POST /api/tapestry-key/initialize
 * Assigns a tapestryKey (v4 UUID) and tapestryJSON='{}' to every node
 * that doesn't already have a tapestryKey (or has tapestryKey='{}').
 * Returns the count of nodes initialized.
 */
async function handleInitialize(req, res) {
  try {
    // Find all nodes without a real tapestryKey
    const nodes = await runCypher(`
      MATCH (n)
      WHERE (n.uuid IS NOT NULL OR n.id IS NOT NULL)
        AND (n.tapestryKey IS NULL OR n.tapestryKey = '{}')
      RETURN elementId(n) AS elementId
    `);

    if (nodes.length === 0) {
      return res.json({ success: true, data: { initialized: 0, message: 'All nodes already have a tapestryKey.' } });
    }

    // Assign keys in batches of 500
    const BATCH_SIZE = 500;
    let total = 0;

    for (let i = 0; i < nodes.length; i += BATCH_SIZE) {
      const batch = nodes.slice(i, i + BATCH_SIZE);
      const assignments = batch.map(n => ({
        elementId: n.elementId,
        tapestryKey: uuidv4(),
      }));

      await writeCypher(`
        UNWIND $assignments AS a
        MATCH (n) WHERE elementId(n) = a.elementId
        SET n.tapestryKey = a.tapestryKey,
            n.tapestryJsonUpdatedAt = null
      `, { assignments });

      total += batch.length;
    }

    res.json({ success: true, data: { initialized: total } });
  } catch (err) {
    console.error('[tapestry-key] initialize error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
}

// ── Get tapestryJSON ──

/**
 * GET /api/tapestry-key/:key
 * Fetch a tapestryJSON entry from LMDB.
 */
function handleGet(req, res) {
  try {
    const { key } = req.params;
    const entry = store.get(key);
    if (!entry) {
      return res.status(404).json({ success: false, error: 'Not found in LMDB' });
    }
    res.json({ success: true, data: entry });
  } catch (err) {
    console.error('[tapestry-key] get error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
}

// ── Put tapestryJSON ──

/**
 * POST /api/tapestry-key/:key
 * Write tapestryJSON to LMDB and update tapestryJsonUpdatedAt in Neo4j.
 * Body: { data: { ... }, rebuiltFrom?: string }
 */
async function handlePut(req, res) {
  try {
    const { key } = req.params;
    const { data, rebuiltFrom } = req.body;

    if (!data || typeof data !== 'object') {
      return res.status(400).json({ success: false, error: 'Request body must include a "data" object.' });
    }

    await firmware.load();
    const targetRows = await runCypher(`
      MATCH (n { tapestryKey: $key })
      RETURN n.uuid AS uuid, coalesce(n.tapestryValue, n.name) AS name
      LIMIT 1
    `, { key });
    const targetUuid = targetRows.length > 0 && targetRows[0].uuid ? targetRows[0].uuid : null;
    if (targetUuid && firmware.refuseLockedNode(res, targetUuid, { name: targetRows[0].name })) return;

    // Write to LMDB
    const meta = rebuiltFrom ? { rebuiltFrom } : {};
    const envelope = await store.put(key, data, meta);

    // Update Neo4j timestamp
    await writeCypher(`
      MATCH (n { tapestryKey: $key })
      SET n.tapestryJsonUpdatedAt = $ts
    `, { key, ts: envelope.updatedAt });

    res.json({ success: true, data: envelope });
  } catch (err) {
    console.error('[tapestry-key] put error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
}

// ── Offload: closed ──

/**
 * POST /api/tapestry-key/offload
 * POST /api/tapestry-key/offload-all
 *
 * Closed to every caller: the owner, an admin and a direct-local caller alike
 * (story tapestry-lmdb-protocol #4). Both routes moved a `json` tag's content
 * out of Neo4j into the Tapestry LMDB and left an `lmdb:` pointer in the tag.
 * That can lose the content: the node's next derive writes over the entry,
 * under the same key. ADR tapestry-lmdb-protocol/0001
 * holds the rule (Decision 9, as Amendment 2 reads it). What the offload
 * becomes is still the owner's to decide (Decision 13, e).
 *
 * Both stay registered, ahead of POST /api/tapestry-key/:key, which would
 * otherwise store a request's `data` under the key "offload" or "offload-all".
 * They read nothing and write nothing, whatever the body holds. The route
 * table still turns away anyone who is not the owner, an admin or direct-local.
 */
const OFFLOAD_CLOSED = 'The offload is closed. It moved a json tag\'s content out of Neo4j into the Tapestry LMDB, '
  + 'where it can be lost: the node\'s next derive writes over the entry, under the same key. See BIBLE §29.';

function handleOffloadClosed(req, res) {
  res.status(410).json({ success: false, error: OFFLOAD_CLOSED });
}

// ── Resolve ──

/**
 * GET /api/tapestry-key/resolve/:key
 * Resolve a tapestryKey: if LMDB has an entry, return it.
 * If not, check if the node has a json tag and return that inline value.
 * This provides a unified read path regardless of storage location.
 */
async function handleResolve(req, res) {
  try {
    const { key } = req.params;

    // Try LMDB first
    const entry = store.get(key);
    if (entry) {
      return res.json({ success: true, source: 'lmdb', data: entry });
    }

    // Fall back to inline json tag
    const rows = await runCypher(`
      MATCH (n { tapestryKey: $key })-[:HAS_TAG]->(tag { type: 'json' })
      RETURN tag.value AS value
      LIMIT 1
    `, { key });

    if (rows.length > 0 && rows[0].value) {
      try {
        const parsed = JSON.parse(rows[0].value);
        return res.json({ success: true, source: 'inline', data: { data: parsed } });
      } catch {
        return res.json({ success: true, source: 'inline-raw', data: { data: rows[0].value } });
      }
    }

    res.status(404).json({ success: false, error: 'No tapestryJSON found (LMDB or inline).' });
  } catch (err) {
    console.error('[tapestry-key] resolve error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * GET /api/tapestry-key/offload-status
 * Return counts of inline vs offloaded json tags.
 */
async function handleOffloadStatus(req, res) {
  try {
    const rows = await runCypher(`
      MATCH (ev)-[:HAS_TAG]->(tag {type: 'json'})
      WITH tag,
           CASE WHEN tag.value STARTS WITH 'lmdb:' THEN true ELSE false END AS offloaded
      RETURN offloaded, count(tag) AS count
    `);

    const result = { inline: 0, offloaded: 0, total: 0 };
    for (const row of rows) {
      if (row.offloaded) {
        result.offloaded = Number(row.count);
      } else {
        result.inline = Number(row.count);
      }
    }
    result.total = result.inline + result.offloaded;

    res.json({ success: true, data: result });
  } catch (err) {
    console.error('[tapestry-key] offload-status error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
}

// ── Derive ──

/**
 * POST /api/tapestry-key/derive/:key
 * Derive tapestryJSON for a single node by its tapestryKey.
 */
async function handleDerive(req, res) {
  try {
    const { key } = req.params;
    const result = await deriveByKey(key);
    if (!result) {
      return res.status(404).json({ success: false, error: 'Node not found or no deriver for its type.' });
    }
    res.json({ success: true, data: result });
  } catch (err) {
    console.error('[tapestry-key] derive error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * POST /api/tapestry-key/derive-all/:label
 * Derive tapestryJSON for all nodes with the given label.
 */
async function handleDeriveAll(req, res) {
  try {
    const { label } = req.params;
    const result = await deriveAll(label);
    res.json({ success: true, data: result });
  } catch (err) {
    console.error('[tapestry-key] derive-all error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * GET /api/tapestry-key/derive-status
 * List registered derivers and counts of derived vs underived nodes per label.
 */
async function handleDeriveStatus(req, res) {
  try {
    const labels = registeredLabels();
    const status = [];

    for (const label of labels) {
      // The nodes derive-all rebuilds: a key and an address (graph-operations-foundation #8), so a label's derived
      // count can reach its total. Since `tapestry-keys`, the trust pipeline's card sets are keyed Sets with no address.
      const rows = await runCypher(`
        MATCH (n:${label})
        WHERE n.tapestryKey IS NOT NULL AND (n.uuid IS NOT NULL OR n.id IS NOT NULL)
        WITH n,
             CASE WHEN n.tapestryJsonUpdatedAt IS NOT NULL THEN true ELSE false END AS derived
        RETURN derived, count(n) AS count
      `);

      const entry = { label, derived: 0, underived: 0, total: 0 };
      for (const row of rows) {
        if (row.derived) entry.derived = Number(row.count);
        else entry.underived = Number(row.count);
      }
      entry.total = entry.derived + entry.underived;
      status.push(entry);
    }

    res.json({ success: true, data: status });
  } catch (err) {
    console.error('[tapestry-key] derive-status error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
}

// ── Route Registration ──

function registerTapestryKeyRoutes(app) {
  app.get('/api/tapestry-key/status', handleStatus);
  app.post('/api/tapestry-key/initialize', handleInitialize);
  app.get('/api/tapestry-key/offload-status', handleOffloadStatus);
  app.post('/api/tapestry-key/offload', handleOffloadClosed);
  app.post('/api/tapestry-key/offload-all', handleOffloadClosed);
  app.get('/api/tapestry-key/derive-status', handleDeriveStatus);
  app.post('/api/tapestry-key/derive-all/:label', handleDeriveAll);
  app.post('/api/tapestry-key/derive/:key', handleDerive);
  app.get('/api/tapestry-key/resolve/:key', handleResolve);
  app.get('/api/tapestry-key/:key', handleGet);
  app.post('/api/tapestry-key/:key', handlePut);
}

module.exports = {
  registerTapestryKeyRoutes,
  readTapestryKeyCounts,
  handleStatus, handleInitialize, handleGet, handlePut,
  handleOffloadClosed, handleOffloadStatus, handleResolve,
};
