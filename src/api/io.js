/**
 * I/O API — import/export endpoints for tapestry word data.
 *
 * Export endpoints:
 *   GET  /api/io/exports           — list available export zip files
 *   POST /api/io/exports           — create a new export zip
 *   GET  /api/io/exports/:filename — download an export zip
 *
 * Import endpoints:
 *   POST /api/io/imports/upload         — upload a zip, parse manifest
 *   GET  /api/io/imports/:tempId/word/:slug — preview a single word JSON
 */

const fs = require('fs');
const path = require('path');
const { dataPath } = require('../lib/instance-paths');
const { exec } = require('child_process');
const archiver = require('archiver');
const { runCypher } = require('../lib/neo4j-driver');
const firmware = require('../lib/routeFirmware');
const firmwareLock = require('../lib/routeFirmwareLock');
const { importEventRefusal, graphLinkLock } = require('../lib/importEventLock');

/**
 * Scan strfry for events matching a filter.
 * Returns an array of parsed event objects.
 */
function strfryScan(filter) {
  return new Promise((resolve, reject) => {
    const safeFilter = JSON.stringify(filter).replace(/'/g, "'\\''");
    exec(`strfry scan '${safeFilter}'`, { maxBuffer: 10 * 1024 * 1024 }, (error, stdout) => {
      if (error) return reject(error);
      const events = [];
      for (const line of stdout.trim().split('\n')) {
        if (!line) continue;
        try { events.push(JSON.parse(line)); } catch {}
      }
      resolve(events);
    });
  });
}

/**
 * Find a single event in strfry by uuid.
 * Replaceable events (kind 30000+) use kind:pubkey:d-tag lookup;
 * non-replaceable use id lookup.
 */
async function findInStrfry(uuid) {
  if (uuid.match(/^(9998|39998|9999|39999):/)) {
    const parts = uuid.split(':');
    const kind = parseInt(parts[0], 10);
    const pubkey = parts[1];
    const dTag = parts.slice(2).join(':');
    const events = await strfryScan({ kinds: [kind], authors: [pubkey], '#d': [dTag] });
    return events[0] || null;
  }
  const events = await strfryScan({ ids: [uuid] });
  return events[0] || null;
}

/** Where exports are written: <data folder>/exports, read each time (ADR graph-operations-first-slice/0068 Decision 3). */
const exportsDir = () => dataPath('exports');

// In-memory store for uploaded import temp files
const importStore = new Map();

/**
 * GET /api/io/exports — list available export zip files
 */
async function handleListExports(req, res) {
  try {
    // Create directory if it doesn't exist
    if (!fs.existsSync(exportsDir())) {
      fs.mkdirSync(exportsDir(), { recursive: true });
    }

    const files = fs.readdirSync(exportsDir())
      .filter(f => f.endsWith('.zip'))
      .map(name => {
        const stat = fs.statSync(path.join(exportsDir(), name));
        return {
          name,
          size: stat.size,
          date: stat.mtime.toISOString(),
        };
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json({ success: true, files });
  } catch (err) {
    console.error('Error listing exports:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * POST /api/io/exports — create a new export zip
 * Body: { nodeUuids: string[], concepts: [{ uuid, name, graphs: { conceptGraph, propertyTree, coreNodes } }] }
 */
async function handleCreateExport(req, res) {
  try {
    const { nodeUuids = [], concepts = [] } = req.body;

    if (!nodeUuids.length && !concepts.length) {
      return res.status(400).json({ success: false, error: 'No nodes or concepts selected' });
    }

    // Create exports directory if needed
    if (!fs.existsSync(exportsDir())) {
      fs.mkdirSync(exportsDir(), { recursive: true });
    }

    // Dedupe all UUIDs
    const allUuids = new Set(nodeUuids);

    // Fetch JSON for all selected nodes
    const uuidList = [...allUuids];
    const wordData = [];

    // Batch fetch in chunks of 50
    for (let i = 0; i < uuidList.length; i += 50) {
      const batch = uuidList.slice(i, i + 50);
      const quotedUuids = batch.map(u => `'${u.replace(/'/g, "\\'")}'`).join(',');
      const rows = await runCypher(`
        MATCH (e:NostrEvent|TapestryNode)
        WHERE e.uuid IN [${quotedUuids}]
        OPTIONAL MATCH (e)-[:HAS_TAG]->(j:NostrEventTag {type: 'json'})
        RETURN e.uuid AS uuid, e.name AS name, head(collect(j.value)) AS json
      `);
      wordData.push(...rows);
    }

    // Parse JSON and build file entries
    const entries = [];
    for (const row of wordData) {
      let parsed = {};
      try {
        parsed = typeof row.json === 'string' ? JSON.parse(row.json) : (row.json || {});
      } catch { /* skip parse errors */ }

      const slug = parsed.slug || parsed.name || row.name || row.uuid;
      const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, '_');

      entries.push({
        uuid: row.uuid,
        name: row.name,
        slug: safeSlug,
        description: parsed.description || '',
        wordTypes: parsed.wordTypes || [],
        filename: `${safeSlug}.json`,
        json: parsed,
      });
    }

    // Fetch raw nostr events from strfry for each word
    const rawEvents = [];
    for (const entry of entries) {
      try {
        const event = await findInStrfry(entry.uuid);
        if (event) {
          rawEvents.push({
            uuid: entry.uuid,
            slug: entry.slug,
            filename: `raw/${entry.slug}.event.json`,
            event,
          });
        } else {
          console.warn(`Raw event not found in strfry for uuid: ${entry.uuid}`);
        }
      } catch (err) {
        console.warn(`Error fetching raw event for ${entry.uuid}:`, err.message);
      }
    }

    // Build manifest
    const manifest = {
      exportDate: new Date().toISOString(),
      exportVersion: 2,
      wordCount: entries.length,
      conceptCount: concepts.length,
      rawEventCount: rawEvents.length,
      concepts: concepts.map(c => ({
        uuid: c.uuid,
        name: c.name,
        graphs: c.graphs || {},
      })),
      words: entries.map(e => ({
        slug: e.slug,
        description: e.description,
        uuid: e.uuid,
        filename: e.filename,
        wordTypes: e.wordTypes,
      })),
      rawEvents: rawEvents.map(r => ({
        uuid: r.uuid,
        slug: r.slug,
        filename: r.filename,
      })),
    };

    // Create zip
    const now = new Date();
    const dateStr = now.toISOString().replace(/T/, '-').replace(/:/g, '').slice(0, 15);
    const zipName = `export-${entries.length}-words-${concepts.length}-concepts-${dateStr}.zip`;
    const zipPath = path.join(exportsDir(), zipName);

    await new Promise((resolve, reject) => {
      const output = fs.createWriteStream(zipPath);
      const archive = archiver('zip', { zlib: { level: 9 } });

      output.on('close', resolve);
      archive.on('error', reject);
      archive.pipe(output);

      // Add manifest
      archive.append(JSON.stringify(manifest, null, 2), { name: 'manifest.json' });

      // Add individual word files (JSON payload)
      for (const entry of entries) {
        archive.append(JSON.stringify(entry.json, null, 2), { name: entry.filename });
      }

      // Add raw nostr events
      for (const raw of rawEvents) {
        archive.append(JSON.stringify(raw.event, null, 2), { name: raw.filename });
      }

      archive.finalize();
    });

    const stat = fs.statSync(zipPath);
    res.json({
      success: true,
      filename: zipName,
      size: stat.size,
      wordCount: entries.length,
      conceptCount: concepts.length,
      rawEventCount: rawEvents.length,
    });
  } catch (err) {
    console.error('Error creating export:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * GET /api/io/exports/:filename — download an export zip
 */
function handleDownloadExport(req, res) {
  try {
    const { filename } = req.params;
    // Sanitize filename to prevent directory traversal
    const safeName = path.basename(filename);
    const filePath = path.join(exportsDir(), safeName);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: 'File not found' });
    }

    res.download(filePath, safeName);
  } catch (err) {
    console.error('Error downloading export:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * POST /api/io/imports/upload — upload a zip, parse manifest, return summary
 * Expects multipart form with a 'file' field
 */
async function handleImportUpload(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded' });
    }

    const AdmZip = require('adm-zip');
    const zip = new AdmZip(req.file.buffer);
    const entries = zip.getEntries();

    // Find manifest
    const manifestEntry = entries.find(e => e.entryName === 'manifest.json');
    if (!manifestEntry) {
      return res.status(400).json({ success: false, error: 'No manifest.json found in zip' });
    }

    const manifest = JSON.parse(manifestEntry.getData().toString('utf8'));

    // Store word files and raw event files in memory keyed by slug
    const tempId = `import-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const wordFiles = {};
    const rawEventFiles = {};
    for (const entry of entries) {
      if (entry.entryName === 'manifest.json') continue;
      if (!entry.entryName.endsWith('.json')) continue;

      if (entry.entryName.startsWith('raw/')) {
        // raw/<slug>.event.json → key by slug
        const basename = path.basename(entry.entryName, '.event.json');
        rawEventFiles[basename] = entry.getData().toString('utf8');
      } else {
        const slug = path.basename(entry.entryName, '.json');
        wordFiles[slug] = entry.getData().toString('utf8');
      }
    }

    importStore.set(tempId, { manifest, wordFiles, rawEventFiles, createdAt: Date.now() });

    // Clean up old imports (older than 1 hour)
    const ONE_HOUR = 60 * 60 * 1000;
    for (const [id, data] of importStore) {
      if (Date.now() - data.createdAt > ONE_HOUR) {
        importStore.delete(id);
      }
    }

    res.json({
      success: true,
      tempId,
      manifest,
    });
  } catch (err) {
    console.error('Error processing import upload:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * GET /api/io/imports/:tempId/word/:slug — preview a single word's JSON and raw event
 */
function handleImportWordPreview(req, res) {
  try {
    const { tempId, slug } = req.params;
    const data = importStore.get(tempId);

    if (!data) {
      return res.status(404).json({ success: false, error: 'Import session not found or expired' });
    }

    const wordJson = data.wordFiles[slug];
    const rawEventJson = data.rawEventFiles?.[slug];

    if (!wordJson && !rawEventJson) {
      return res.status(404).json({ success: false, error: `Word "${slug}" not found in import` });
    }

    res.json({
      success: true,
      slug,
      json: wordJson ? JSON.parse(wordJson) : null,
      rawEvent: rawEventJson ? JSON.parse(rawEventJson) : null,
      hasJson: !!wordJson,
      hasRawEvent: !!rawEventJson,
    });
  } catch (err) {
    console.error('Error previewing import word:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * Write a raw nostr event to strfry.
 * Pipes the JSON to `strfry import --no-verify`.
 */
function writeToStrfry(event) {
  return new Promise((resolve, reject) => {
    const child = exec(
      'strfry import --no-verify',
      { timeout: 15000 },
      (error, stdout, stderr) => {
        if (error) return reject(new Error(`strfry import: ${error.message}\n${stderr}`));
        resolve(stdout.trim());
      }
    );
    // A child that exits before it reads (strfry not installed) fails the write with EPIPE; its exit says
    // why, through exec's callback, so the stream's error is dropped rather than left to stop the process.
    child.stdin.on('error', () => {});
    child.stdin.write(JSON.stringify(event) + '\n');
    child.stdin.end();
  });
}

/**
 * Escape a string for safe use in Cypher single-quoted strings.
 */
function esc(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

/**
 * Build a concept lookup table from Neo4j.
 * Returns a Map keyed by oKeys.singular (camelCase wordType) with:
 *   { conceptName, supersetUuid, nodeLabelRequired, nodeLabel }
 */
async function buildConceptLookup() {
  const { executeCypher } = require('./neo4j/eventSync');
  const lookup = new Map();

  // Query all concept headers that have a superset wired up.
  // Get the concept header's JSON to read oKeys, oLabels, and x-tapestry.neo4j.nodeLabelRequired.
  const rows = await runCypher(`
    MATCH (h:ListHeader)-[:IS_THE_CONCEPT_FOR]->(s)
    MATCH (h)-[:HAS_TAG]->(jt:NostrEventTag {type: 'json'})
    RETURN h.uuid AS headerUuid, s.uuid AS supersetUuid, head(collect(jt.value)) AS json
  `);

  for (const row of rows) {
    if (!row.json) continue;
    let parsed;
    try {
      parsed = typeof row.json === 'string' ? JSON.parse(row.json) : row.json;
    } catch { continue; }

    const ch = parsed.conceptHeader || {};
    const key = ch.oKeys?.singular;
    if (!key) continue;

    const nodeLabelRequired = ch['x-tapestry']?.neo4j?.nodeLabelRequired === true;
    const nodeLabel = ch.oLabels?.singular || null;

    lookup.set(key, {
      conceptName: ch.oNames?.singular || key,
      headerUuid: row.headerUuid,
      supersetUuid: row.supersetUuid,
      nodeLabelRequired,
      nodeLabel,
    });
  }

  return lookup;
}

/** The word types of an item's word, those that are text. */
function wordTypesOf(item) {
  const types = item.wordData?.word?.wordTypes;
  return Array.isArray(types) ? types.filter((t) => typeof t === 'string') : [];
}

/**
 * POST /api/io/imports/:tempId/execute — import selected words into strfry + Neo4j
 * Body: { slugs: string[] }
 *
 * Three phases:
 *   Phase 1: Write raw events to strfry + create base Neo4j nodes (NostrEvent, tags, AUTHORS)
 *   Phase 2: Schema validation — match wordTypes to concepts, add HAS_ELEMENT + node labels
 *   Phase 3: Graph relationships — for graph-type words, wire up relationships from graph.relationships
 */
async function handleImportExecute(req, res) {
  try {
    const { tempId } = req.params;
    const { slugs = [] } = req.body;

    const data = importStore.get(tempId);
    if (!data) {
      return res.status(404).json({ success: false, error: 'Import session not found or expired' });
    }

    if (!slugs.length) {
      return res.status(400).json({ success: false, error: 'No words selected for import' });
    }

    const { buildImportCypher, executeCypher } = require('./neo4j/eventSync');
    if (!firmwareLock.isInstallRequest(req)) {
      await firmware.load();
    }
    const refused = [];

    // ── Prepare items ──
    const toImport = [];
    for (const slug of slugs) {
      const rawJson = data.rawEventFiles?.[slug];
      const wordJson = data.wordFiles?.[slug];
      if (!rawJson) {
        toImport.push({ slug, status: 'skipped', reason: 'No raw event data' });
        continue;
      }
      let event, wordData;
      try {
        event = JSON.parse(rawJson);
      } catch {
        toImport.push({ slug, status: 'skipped', reason: 'Invalid raw event JSON' });
        continue;
      }
      try {
        wordData = wordJson ? JSON.parse(wordJson) : null;
      } catch {
        wordData = null;
      }
      toImport.push({ slug, event, wordData, status: 'pending' });
    }

    // Sort: headers first (kind 9998/39998), then items (kind 9999/39999), then others
    const kindOrder = (kind) => {
      if (kind === 9998 || kind === 39998) return 0;
      if (kind === 9999 || kind === 39999) return 1;
      return 2;
    };
    const pending = toImport.filter(t => t.status === 'pending');
    pending.sort((a, b) => kindOrder(a.event.kind) - kindOrder(b.event.kind));

    const results = [];

    // Add skipped items to results
    for (const item of toImport) {
      if (item.status === 'skipped') {
        results.push({ slug: item.slug, status: 'skipped', reason: item.reason });
      }
    }

    // ── Phase 1: Write events to strfry + base Neo4j import ──
    const importedItems = []; // successfully imported items for phase 2 & 3
    // A letter one of the instance's own nodes already holds, one older than it, or one its sentIds lists as export
    // nostr's, even a newer one, is skipped: it never comes back over the node (ADR graph-operations-first-slice/0034
    // Decision 10, Amendment 3 item 2; src/operations/catalog/export/_own.js). strfry, written first, keeps the newest
    // anyway.
    const { holdsLetterOrNewer, TURNED_AWAY } = require('../operations/catalog/export/_own');
    const graph = require('../operations/graph');
    const lockContext = { req, read: async (cypher, params) => (await runCypher(cypher, params)) || [], scanIds: (ids) => strfryScan({ ids }), assistant: firmware.getTAPubkey() };
    for (const item of pending) {
      const target = firmwareLock.importEventTarget(item.event);
      if (!target.valid) {
        results.push({ slug: item.slug, status: 'failed', reason: target.error, error: target.error });
        continue;
      }
      item.target = target;
      // An item whose check can't be made fails here like one whose write fails, and the others go on.
      try {
        const refusal = await importEventRefusal(item.event, target, lockContext);
        if (refusal && refusal.status === 409) {
          results.push({ slug: item.slug, status: 'refused', code: refusal.code, reason: refusal.message });
          refused.push({ phase: 'node', slug: item.slug, code: refusal.code, reason: refusal.message });
          continue;
        }
        if (refusal) {
          results.push({ slug: item.slug, status: 'failed', reason: refusal.message, error: refusal.message });
          continue;
        }
        await writeToStrfry(item.event);
        if (await holdsLetterOrNewer((cypher, params) => graph.read(cypher, params), item.event)) {
          results.push({ slug: item.slug, status: 'skipped', reason: TURNED_AWAY });
          continue;
        }
        const statements = buildImportCypher(item.event);
        await executeCypher(statements);
        results.push({ slug: item.slug, status: 'imported', kind: target.kind });
        importedItems.push(item);
      } catch (err) {
        console.error(`Error importing ${item.slug}:`, err.message);
        results.push({ slug: item.slug, status: 'failed', error: err.message });
      }
    }

    // Every relationship the import leaves out for a reason other than a lock's refusal, each with its reason: { slug, from,
    // to, type, reason }, where slug is the word's. A step that fails leaves out only its own, and the others go on.
    const skippedRelationships = [];
    const NO_ANSWER = 'The graph did not answer, so the relationship was not made.';

    // ── Phase 2: Schema validation — HAS_ELEMENT + node labels ──
    let conceptsWired = 0;
    let labelsApplied = 0;
    const typedItems = importedItems.filter((item) => wordTypesOf(item).length);
    let conceptLookup = new Map();
    try {
      if (typedItems.length) conceptLookup = await buildConceptLookup();
    } catch (err) {
      console.error('Phase 2 (concept wiring) error:', err.message);
      for (const item of typedItems) {
        skippedRelationships.push({ slug: item.slug, to: item.target.uuid, type: 'HAS_ELEMENT', reason: 'The graph did not answer with its concepts, so the word was not made an element of any.' });
      }
    }
    for (const item of typedItems) {
      const uuid = item.target.uuid;
      for (const wt of wordTypesOf(item)) {
        const concept = conceptLookup.get(wt);
        if (!concept || !concept.supersetUuid) continue;

        try {
          const linkErr = firmwareLock.linkLockRefusal(concept.supersetUuid, uuid, 'HAS_ELEMENT', { req });
          if (linkErr) {
            refused.push({ phase: 'membership', slug: item.slug, from: concept.supersetUuid, to: uuid, type: 'HAS_ELEMENT', code: linkErr.code, reason: linkErr.message });
            continue;
          }
          // Add HAS_ELEMENT relationship from superset to this node
          await executeCypher([
            `MATCH (s:NostrEvent|TapestryNode {uuid: '${esc(concept.supersetUuid)}'}), (e:NostrEvent|TapestryNode {uuid: '${esc(uuid)}'}) ` +
            `MERGE (s)-[:HAS_ELEMENT]->(e)`
          ]);
          conceptsWired++;
        } catch (err) {
          console.warn(`Warning: failed to wire ${item.slug} to concept ${concept.conceptName}:`, err.message);
          skippedRelationships.push({ slug: item.slug, from: concept.supersetUuid, to: uuid, type: 'HAS_ELEMENT', reason: NO_ANSWER });
          continue;
        }

        // Apply node label if nodeLabelRequired is true
        if (!(concept.nodeLabelRequired && concept.nodeLabel && /^[A-Za-z_][A-Za-z0-9_]*$/.test(concept.nodeLabel))) continue;
        const labelErr = firmwareLock.writeLockRefusal(uuid, null, { req });
        if (labelErr) {
          refused.push({ phase: 'label', slug: item.slug, node: uuid, label: concept.nodeLabel, code: labelErr.code, reason: labelErr.message });
          continue;
        }
        try {
          await executeCypher([
            `MATCH (e:NostrEvent|TapestryNode {uuid: '${esc(uuid)}'}) SET e:${concept.nodeLabel}`
          ]);
          labelsApplied++;
        } catch (err) {
          console.warn(`Warning: failed to label ${item.slug} ${concept.nodeLabel}:`, err.message);
        }
      }
    }

    // ── Phase 3: Graph relationships ──
    let graphRelsCreated = 0;
    const isText = (value) => typeof value === 'string';
    // Build slug→uuid map from all imported items' graph.nodes arrays
    // Also include graph.nodes from any graph-type word in the import
    const slugToUuid = new Map();
    for (const item of importedItems) {
      const nodes = item.wordData?.graph?.nodes;
      for (const node of Array.isArray(nodes) ? nodes : []) {
        if (!node || !node.slug || !node.uuid) continue;
        if (!isText(node.slug) || !isText(node.uuid)) {
          skippedRelationships.push({ slug: item.slug, reason: `The slug and uuid of a node in graph.nodes must be text; the relationships of ${JSON.stringify(node.slug)} are skipped.` });
          continue;
        }
        slugToUuid.set(node.slug, node.uuid);
      }
    }

    // What each word's graph asks for: a relationship that can be made, or its reason under skippedRelationships.
    const wanted = [];
    for (const item of importedItems) {
      const relationships = item.wordData?.graph?.relationships;
      if (!relationships) continue;
      if (!Array.isArray(relationships)) {
        skippedRelationships.push({ slug: item.slug, reason: 'graph.relationships must be a list; the word\'s relationships are skipped.' });
        continue;
      }
      const isGraph = wordTypesOf(item).includes('graph');
      for (const rel of relationships) {
        const [from, to, type] = [rel?.nodeFrom?.slug, rel?.nodeTo?.slug, rel?.relationshipType?.slug];
        const named = Object.fromEntries(Object.entries({ from, to, type }).filter(([, value]) => isText(value)));
        const skip = (reason) => skippedRelationships.push({ slug: item.slug, ...named, reason });
        const missing = [from, to].filter((slug) => !slugToUuid.has(slug));
        if (!isGraph) skip('Only a word whose wordTypes hold "graph" has its relationships made; the relationship is skipped.');
        else if (!from || !to || !type) skip('A relationship needs the slugs of both nodes and of its type; the relationship is skipped.');
        else if (![from, to, type].every(isText)) skip('The slugs of a relationship\'s nodes and of its type must be text; the relationship is skipped.');
        else if (missing.length) skip(`No imported word's graph.nodes gives a uuid for ${missing.join(' or ')}; the relationship is skipped.`);
        // The type's name goes into the statement, so it must be safe for Cypher
        else if (!/^[A-Z_][A-Z0-9_]*$/.test(type)) skip('A relationship type is written in capitals, digits and underscores; the relationship is skipped.');
        else wanted.push({ item, named, type, fromUuid: slugToUuid.get(from), toUuid: slugToUuid.get(to), skip });
      }
    }

    let linkLock = null;
    let held = new Set();
    if (wanted.length) {
      const uuids = [...new Set(wanted.flatMap((w) => [w.fromUuid, w.toUuid]))];
      try {
        linkLock = await graphLinkLock(lockContext.read, uuids, { req });
        held = new Set((await lockContext.read('MATCH (n:NostrEvent|TapestryNode) WHERE n.uuid IN $uuids RETURN DISTINCT n.uuid AS uuid', { uuids })).map((r) => r.uuid));
      } catch (err) {
        console.error('Phase 3 (graph relationships) error:', err.message);
        linkLock = null;
        for (const w of wanted) w.skip(NO_ANSWER);
      }
    }
    for (const { item, named, type, fromUuid, toUuid, skip } of linkLock ? wanted : []) {
      try {
        const linkErr = linkLock(fromUuid, toUuid, type);
        if (linkErr) {
          refused.push({ phase: 'relationship', slug: item.slug, from: fromUuid, to: toUuid, type, code: linkErr.code, reason: linkErr.message });
          continue;
        }
        const absent = [[named.from, fromUuid], [named.to, toUuid]].filter(([, uuid]) => !held.has(uuid)).map(([slug]) => slug);
        if (absent.length) {
          skip(`The graph holds no node for ${absent.join(' or ')}; the relationship is skipped.`);
          continue;
        }
        await executeCypher([
          `MATCH (a:NostrEvent|TapestryNode {uuid: '${esc(fromUuid)}'}), (b:NostrEvent|TapestryNode {uuid: '${esc(toUuid)}'}) ` +
          `MERGE (a)-[:${type}]->(b)`
        ]);
        graphRelsCreated++;
      } catch (err) {
        console.warn(`Graph rel ${named.from} -[${type}]-> ${named.to} failed:`, err.message);
        skip(NO_ANSWER);
      }
    }

    const imported = results.filter(r => r.status === 'imported').length;
    const skipped = results.filter(r => r.status === 'skipped').length;
    const failed = results.filter(r => r.status === 'failed').length;

    res.json({
      success: true,
      imported,
      skipped,
      failed,
      refusedCount: refused.length,
      refused,
      skippedRelationships,
      total: results.length,
      conceptsWired,
      labelsApplied,
      graphRelsCreated,
      results,
    });
  } catch (err) {
    console.error('Error executing import:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * Register all I/O routes on the Express app.
 */
function registerIORoutes(app) {
  // Export endpoints
  app.get('/api/io/exports', handleListExports);
  app.post('/api/io/exports', handleCreateExport);
  app.get('/api/io/exports/:filename', handleDownloadExport);

  // Import endpoints (with multer for file upload)
  const multer = require('multer');
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });
  app.post('/api/io/imports/upload', upload.single('file'), handleImportUpload);
  app.get('/api/io/imports/:tempId/word/:slug', handleImportWordPreview);
  app.post('/api/io/imports/:tempId/execute', handleImportExecute);
}

module.exports = { registerIORoutes };
