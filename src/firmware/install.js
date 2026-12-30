/**
 * Firmware Install Script
 *
 * Two-pass installation of tapestry firmware into a running tapestry instance.
 *
 * Pass 1 — Bootstrap: Create all canonical concepts (skeleton + elements)
 *   Uses POST /api/normalize/create-concept and /api/normalize/create-element
 *   After this pass, every concept exists with a generic starter JSON Schema.
 *
 * Pass 2 — Enrich: Replace each starter JSON Schema with the real one from firmware
 *   Uses POST /api/normalize/save-schema
 *   After this pass, each concept has its detailed, validated JSON Schema.
 *
 * Usage:
 *   Called via POST /api/firmware/install
 *   Or directly: node src/firmware/install.js [--pass1] [--pass2] [--dry-run]
 *   (without --dry-run, running directly requires firmware safety turned off; otherwise
 *   it stops before its first write and points to POST /api/firmware/install or lifecycle seed-firmware.
 *   When run directly, reads go to TAPESTRY_API_BASE and graph writes go to the Neo4j configured
 *   in the server's settings, so both must point to the same instance)
 *
 * Prerequisites:
 *   - Tapestry server running (for API calls)
 *   - firmware/active symlink pointing to a valid firmware version
 *   - TA key available for signing
 */

const fs = require('fs');
const path = require('path');
const { AsyncLocalStorage } = require('async_hooks');
const firmware = require('../api/normalize/firmware');
const firmwareLock = require('../lib/routeFirmwareLock');
const { logFailure } = require('../lib/answer-failure');
// Materialize a fetched foreign event into Neo4j as a node (the real
// strfry→Neo4j import primitive; Pass-3 derive does NOT do this — see
// ADR 0005 Rev 2). Precedent: src/api/io.js single-event import. Each import
// is followed by a prune of what earlier letters left on the node
// (buildPruneCypher, ADR community-reference/0035).
const { buildImportCypher, buildPruneCypher, executeCypher } = require('../api/neo4j/eventSync');
// TA signer for the b-tag emitter (ADR 0034): re-sign the local TA header
// through the existing runtime TA key path — never a hardcoded key.
// regenerateJson re-signs an updateElements concept's element in place, as Pass 2's save-schema re-signs each schema
// (story graph-operations-first-slice #41, ADR 0041 Decision 6).
const { loadTAKey, signAndFinalize, regenerateJson } = require('../api/normalize/helpers');
// What Pass 1b does with an element file of a concept whose manifest entry sets updateElements (ADR 0041 Decision 6).
// Its rows are read with runCypher: /api/neo4j/query's CSV answer can't carry a json tag's value.
const { planElement, elementsNamed } = require('./element-sync');
const { runCypher } = require('../lib/neo4j-driver');
// The form of a tapestryKey (ADR graph-operations-foundation/0004 Decision 7): Pass 2 names a header by one only when it has one.
const TAPESTRY_KEY = new RegExp(require('../operations/catalog/graph/_nodes').KEY_PATTERN);
// The in-memory count of the installs running in this process. Its reader is the deploy-safety answer
// (src/api/deploy-safety), which is unsafe while an install is counted (story deploy-safety-gate #4, ADR 0004).
const installsInFlight = require('./inFlight');
// Relationship type aliases used by concept manifests
const REL = {
  CLASS_THREAD_INITIATION: firmware.relAlias('CLASS_THREAD_INITIATION') || 'IS_THE_CONCEPT_FOR',
  CLASS_THREAD_TERMINATION: firmware.relAlias('CLASS_THREAD_TERMINATION') || 'HAS_ELEMENT',
  CLASS_THREAD_PROPAGATION: firmware.relAlias('CLASS_THREAD_PROPAGATION') || 'IS_A_SUPERSET_OF',
};

// ── Config ───────────────────────────────────────────────────

// ── Internal vs HTTP API ─────────────────────────────────────
// When called from within Express (handleFirmwareInstall), we use direct
// function calls to avoid self-referencing HTTP deadlocks.
// When called from CLI, we use HTTP calls.

const API_BASE = process.env.TAPESTRY_API_BASE || 'http://localhost:80';

const bridgeStore = new AsyncLocalStorage();

function activeBridge() {
  return bridgeStore.getStore() || null;
}

async function apiPost(endpoint, body) {
  const bridge = activeBridge();
  if (bridge?.post) {
    return bridge.post(endpoint, body);
  }
  const url = `${API_BASE}${endpoint}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await resp.json();
  if (!resp.ok && !json.success) {
    throw new Error(json.error || `API ${endpoint} failed: ${resp.status}`);
  }
  return json;
}

async function apiGet(endpoint, params = {}) {
  const bridge = activeBridge();
  if (bridge?.get) {
    return bridge.get(endpoint, params);
  }
  const qs = new URLSearchParams(params).toString();
  const url = qs ? `${API_BASE}${endpoint}?${qs}` : `${API_BASE}${endpoint}`;
  const resp = await fetch(url);
  return resp.json();
}

/**
 * Run a Cypher query via the POST endpoint (avoids URL length limits).
 * Returns the `cypherResults` CSV shape (parsed by parseCsvRows below).
 */
async function runCypherApi(cypher, params = {}) {
  return apiPost('/api/neo4j/query', { cypher, params });
}

const INSTALL_OUTCOME_UNKNOWN_MESSAGE =
  'The database commit could not be confirmed, so this write may or may not have been saved. Running the firmware install again is safe.';

const INSTALL_WRITE_FAILED_MESSAGE =
  'This step failed, so its change was not saved. The server log says why. Running the firmware install again is safe.';

const ELEMENT_NOT_CONFIRMED_MESSAGE =
  'This node may not have been made an element. The server log says why. Running the firmware install again is safe.';

const SUPERSET_LINK_LEFT_OUT_MESSAGE =
  'This link was not written, because the label it needs on the community superset was not confirmed. Running the firmware install again is safe.';

async function writeCypherTx(cypher, params = {}) {
  const graph = require('../operations/graph');
  return graph.writeTransaction(async (tx) => tx.run(cypher, params));
}

/**
 * Record a graph write that threw, by its step's name and what it was writing: in `unconfirmed` when its commit can't be
 * confirmed, in `errors` otherwise. The answer holds a fixed sentence; the reason goes to the log (src/lib/answer-failure.js).
 */
function recordWriteOutcome(errors, unconfirmed, step, slug, err) {
  const graph = require('../operations/graph');
  if (graph.isCommitOutcomeUnknown(err)) {
    console.log(`       ⚠️  ${step} (${slug}): ${INSTALL_OUTCOME_UNKNOWN_MESSAGE}`);
    unconfirmed.push({
      step,
      slug,
      code: graph.OUTCOME_UNKNOWN_CODE,
      error: INSTALL_OUTCOME_UNKNOWN_MESSAGE,
    });
    return 'unknown';
  }
  console.log(`       ❌ ${step} (${slug}): ${INSTALL_WRITE_FAILED_MESSAGE}`);
  logFailure('firmware install write', err);
  errors.push({ step, slug, error: INSTALL_WRITE_FAILED_MESSAGE });
  return 'failed';
}

/**
 * How many steps of an install failed and how many can't be confirmed, or null when it has neither. The answer carries it
 * as `incomplete`, which is what a caller reads to tell a whole install from one to run again. A concept create-concept
 * refused counts as failed: its error is in pass 1's results.
 */
function countIncomplete(pass1, pass2, community) {
  const refusedConcepts = Object.values((pass1 && pass1.results) || {}).filter((r) => r && r.error);
  const count = (lists) => lists.reduce((n, list) => n + ((list && list.length) || 0), 0);
  const failed = count([refusedConcepts, pass1 && pass1.errors, pass2 && pass2.errors, community.errors]);
  const unconfirmed = count([pass1 && pass1.unconfirmed, community.unconfirmed]);
  return failed || unconfirmed ? { failed, unconfirmed } : null;
}

/**
 * Remove what earlier installs made from an instance's own concept to itself, where the concept's community reference
 * names the instance's own header (ADR community-reference/0035 Decision 3): a REFERENCES from the header to itself,
 * derived from a b naming its own address, and an IS_A_SUPERSET_OF from the concept's superset to itself, from the
 * edge wiring.
 */
async function removeSelfLoops(headerUuid, supersetUuid, { errors = [], unconfirmed = [], slug = headerUuid } = {}) {
  let ok = true;
  try {
    await writeCypherTx('MATCH (h:NostrEvent|TapestryNode {uuid: $header})-[r:REFERENCES]->(h) DELETE r', { header: headerUuid });
  } catch (err) {
    recordWriteOutcome(errors, unconfirmed, 'remove-self-loop-references', slug, err);
    ok = false;
  }
  try {
    await writeCypherTx('MATCH (s:NostrEvent|TapestryNode {uuid: $superset})-[r:IS_A_SUPERSET_OF]->(s) DELETE r', { superset: supersetUuid });
  } catch (err) {
    recordWriteOutcome(errors, unconfirmed, 'remove-self-loop-superset', slug, err);
    ok = false;
  }
  return ok;
}

/**
 * Parse CSV-style results from the Neo4j query API (the `cypherResults` field).
 * First line is headers, subsequent lines are values (quoted strings stripped).
 */
function parseCsvRows(csvText) {
  if (!csvText || !csvText.trim()) return [];
  const lines = csvText.trim().split('\n');
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.trim());
  return lines.slice(1).map(line => {
    const values = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
    const row = {};
    headers.forEach((h, i) => { row[h] = values[i]; });
    return row;
  });
}

// ── Pass 1: Bootstrap ────────────────────────────────────────

/**
 * Create all canonical concept skeletons from firmware.
 * Each concept gets: ConceptHeader + Superset + JSON Schema (starter) +
 * Primary Property + Properties set + 3 Graphs + 7 Relationships = 11 events.
 *
 * Returns a map of slug → { headerUuid, supersetUuid, schemaUuid, ... }
 */
/** A manifest category key (plural) to a firmware concept slug (singular): firmware.categoryToSlug, shared with
 *  remove-from-concept's firmware check (ADR graph-operations-first-slice/0049 Decision 4). */
const { categoryToSlug } = firmware;

/**
 * Why the manifest's node needn't be made an element of the concept, or null when it must be: it is one already, or the
 * manifest's entry names a concept the manifest doesn't define and the graph holds no such header. Pass 1c asks this
 * before it calls add-node-as-element, so whatever that route then refuses is a failure, however the install reaches it.
 */
async function elementNotNeeded({ manifest, parentConceptSlug, conceptUuid, targetConcept, nodeUuid }) {
  const link = await runCypherApi(
    `MATCH (h:NostrEvent|TapestryNode {uuid: $conceptUuid})-[:${REL.CLASS_THREAD_INITIATION}]->(sup:Superset)-[:${REL.CLASS_THREAD_TERMINATION}]->(n:NostrEvent|TapestryNode {uuid: $nodeUuid})
     RETURN n.uuid AS uuid LIMIT 1`,
    { conceptUuid, nodeUuid }
  );
  if (link.data && link.data.length > 0) return `"${targetConcept}" is already an element of "${parentConceptSlug}"`;
  if (manifest.concepts.some((c) => c.slug === targetConcept)) return null;
  const node = await runCypherApi('MATCH (n:NostrEvent|TapestryNode {uuid: $nodeUuid}) RETURN n.uuid AS uuid LIMIT 1', { nodeUuid });
  return node.success && node.data && node.data.length === 0
    ? `Skipped: the manifest defines no concept "${targetConcept}"`
    : null;
}

async function pass1_bootstrap(opts = {}) {
  const { dryRun = false } = opts;
  const manifest = firmware.getManifest();
  const results = {};
  const errors = [];
  const unconfirmed = [];

  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║          FIRMWARE INSTALL — Pass 1: Bootstrap           ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');
  console.log(`  Firmware version: ${manifest.version}`);
  console.log(`  Concepts to create: ${manifest.concepts.length}`);
  console.log(`  Dry run: ${dryRun}\n`);

  // ── 1a. Create all concept skeletons ─────────────────────

  for (const entry of manifest.concepts) {
    const slug = entry.slug;
    const conceptDir = path.join(firmware.firmwareDir(), entry.dir);
    const headerPath = path.join(conceptDir, entry.conceptHeader);

    if (!fs.existsSync(headerPath)) {
      console.log(`  ❌ ${slug}: concept-header.json not found at ${headerPath}`);
      errors.push({ slug, error: 'concept-header.json not found' });
      continue;
    }

    const header = JSON.parse(fs.readFileSync(headerPath, 'utf8'));
    const ch = header.conceptHeader;

    console.log(`  📝 ${slug}: "${ch.oNames.singular}" / "${ch.oNames.plural}"`);

    if (dryRun) {
      results[slug] = { dryRun: true };
      continue;
    }

    try {
      const result = await apiPost('/api/normalize/create-concept', {
        name: ch.oNames.singular,
        plural: ch.oNames.plural,
        description: ch.description,
        dTag: slug,  // deterministic d-tag for firmware concepts
        conceptHeaderOverrides: ch,  // pass full firmware conceptHeader for extra fields (e.g., x-tapestry)
        overwrite: true,  // a reinstall rebuilds the header from the built-in definition
        // The header's word types, as its file says them: a header the manifest makes an element of another concept holds
        // that concept's key (graph-operations-first-slice #47, ADR graph-operations-first-slice/0047 Decision 9).
        ...(header.word && Array.isArray(header.word.wordTypes) ? { wordTypes: header.word.wordTypes } : {}),
      });

      if (result.success) {
        results[slug] = result.concept;
        console.log(`     ✅ Created (header: ${result.concept.uuid})`);
      } else {
        // Refused: say why, and carry on with the other concepts
        console.log(`     ⚠️  ${result.error}`);
        results[slug] = { existing: true, error: result.error };
      }
    } catch (err) {
      console.log(`     ❌ ${err.message}`);
      errors.push({ slug, error: err.message });
    }
  }

  // ── 1b. Auto-discover and create elements ─────────────────
  //
  // Scans concepts/<slug>/elements/*.json for each concept in the manifest.
  // Each JSON file is a full word-wrapper element passed to create-element.
  // This replaces both the old manifest.elements new-nodes and the
  // separate relationshipTypes element creation.
  //
  // Collects filename → uuid mapping per concept for manifest wiring later.

  // nodeMap[conceptSlug][filename] = uuid  (for elements and sets)
  const nodeMap = {};

  {
    console.log('\n── Creating elements (auto-discovered) ──\n');

    for (const entry of manifest.concepts) {
      const slug = entry.slug;
      const conceptDir = path.join(firmware.firmwareDir(), entry.dir);
      const elemDir = path.join(conceptDir, 'elements');

      if (!fs.existsSync(elemDir)) continue;

      const files = fs.readdirSync(elemDir).filter(f => f.endsWith('.json')).sort();
      if (files.length === 0) continue;

      if (!nodeMap[slug]) nodeMap[slug] = {};

      // Derive the concept's human name from its concept-header
      // Neo4j stores names lowercase, so we must match that
      const headerPath = path.join(conceptDir, entry.conceptHeader);
      const header = JSON.parse(fs.readFileSync(headerPath, 'utf8'));
      const conceptName = header.conceptHeader.oNames.singular.toLowerCase();

      console.log(`  ${slug}/ (${files.length} elements) → "${conceptName}"`);

      // updateElements (graph-rule only): what happened to each of the concept's element files.
      const synced = entry.updateElements ? { create: 0, update: 0, unchanged: 0, blocked: 0 } : null;

      for (const file of files) {
        const filePath = path.join(elemDir, file);
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

        // Derive element name from word-wrapper JSON
        const sectionKeys = Object.keys(data).filter(k => k !== 'word');
        const conceptKey = sectionKeys[0];
        const elementName = data.word.name.includes(':')
          ? data.word.name.split(':').pop().trim()
          : data[conceptKey]?.name || data.word.slug;

        const elemSlug = file.replace(/\.json$/, '');
        console.log(`    📝 ${elemSlug} → "${conceptName}"`);

        if (dryRun) continue;

        // A concept whose manifest entry sets updateElements keeps its elements in line with their files: one already
        // there is left as it is, or re-signed in place at its address, never made twice; another author's is never
        // signed over (story graph-operations-first-slice #41, ADR 0041 Decision 6). Any other concept goes straight on
        // to create-element, as before.
        if (synced) {
          try {
            const found = (await elementsNamed(runCypher, { header: firmware.conceptUuid(slug), names: [elementName] })).get(elementName) || [];
            const plan = planElement({ json: data, found, ta: firmware.getTAPubkey() });
            synced[plan.action]++;
            if (plan.action === 'unchanged') {
              console.log(`       ✓ Already in line (${plan.uuid})`);
              nodeMap[slug][elemSlug] = plan.uuid;
              continue;
            }
            if (plan.action === 'update') {
              await loadTAKey();
              await regenerateJson(plan.uuid, data);
              console.log(`       🔄 Re-signed in place, as its file now says (${plan.uuid})`);
              nodeMap[slug][elemSlug] = plan.uuid;
              continue;
            }
            if (plan.action === 'blocked') {
              console.log(`       ⚠️  Not made: another author's element has the name (${plan.others.join(', ')}), and install never signs over it`);
              continue;
            }
          } catch (err) {
            console.log(`       ❌ ${err.message}`);
            errors.push({ slug: elemSlug, error: err.message });
            continue;
          }
        }

        try {
          const result = await apiPost('/api/normalize/create-element', {
            concept: conceptName,
            name: elementName,
            json: data,
          });
          if (result.success) {
            console.log(`       ✅ Created`);
            if (result.element?.uuid) {
              nodeMap[slug][elemSlug] = result.element.uuid;
            }
          } else {
            console.log(`       ⚠️  ${result.error}`);
          }
        } catch (err) {
          console.log(`       ❌ ${err.message}`);
          errors.push({ slug: elemSlug, error: err.message });
        }
      }

      if (synced && !dryRun) {
        console.log(`    ${slug}: ${synced.create} to create, ${synced.update} re-signed in place, ${synced.unchanged} already in line, ${synced.blocked} not made (another author's has the name)`);
      }
    }
  }

  // ── 1c. Wire existing nodes as elements ───────────────────
  //
  // manifest.elements existing-nodes: wire a concept's core node as an
  // element of another concept (e.g., word's concept-header as a node-type).

  // Map core-node-type to the Neo4j relationship used to find it from the ConceptHeader
  const coreNodeTypeToRel = {
    'concept-header': null,  // the header itself — no relationship needed
    'superset': 'IS_THE_CONCEPT_FOR',
    'json-schema': 'IS_THE_JSON_SCHEMA_FOR',
    'primary-property': 'IS_THE_PRIMARY_PROPERTY_FOR',
    'properties-set': 'IS_THE_PROPERTIES_SET_FOR',
    'property-tree-graph': 'IS_THE_PROPERTY_TREE_GRAPH_FOR',
    'core-nodes-graph': 'IS_THE_CORE_GRAPH_FOR',
    'concept-graph': 'IS_THE_CONCEPT_GRAPH_FOR',
  };

  if (manifest.elements) {
    console.log('\n── Wiring existing nodes as elements ──\n');

    for (const [category, categoryData] of Object.entries(manifest.elements)) {
      if (Array.isArray(categoryData)) continue; // legacy flat array — skip
      const existingNodes = categoryData['existing-nodes'] || [];
      if (existingNodes.length === 0) continue;

      const parentConceptSlug = categoryToSlug(category);
      console.log(`  Category: ${category} → concept "${parentConceptSlug}"`);

      for (const entry of existingNodes) {
        const targetConcept = entry.concept;
        const coreNodeType = entry['core-node-type'];

        console.log(`    🔗 existing-node: ${targetConcept} (${coreNodeType})`);

        if (dryRun) continue;

        try {
          const taPubkey = firmware.getTAPubkey();
          const targetHeaderUuid = `39998:${taPubkey}:${targetConcept}`;

          let targetNodeUuid;
          const rel = coreNodeTypeToRel[coreNodeType];

          if (rel === null) {
            targetNodeUuid = targetHeaderUuid;
          } else if (rel) {
            let cypher;
            if (coreNodeType === 'superset') {
              cypher = `MATCH (h:NostrEvent|TapestryNode {uuid: $headerUuid})-[:${rel}]->(n) RETURN n.uuid AS uuid LIMIT 1`;
            } else if (coreNodeType === 'primary-property') {
              cypher = `MATCH ${require('../lib/primaryPropertyLink').up('n', 'h:NostrEvent|TapestryNode {uuid: $headerUuid}')} RETURN n.uuid AS uuid LIMIT 1`;
            } else {
              cypher = `MATCH (n)-[:${rel}]->(h:NostrEvent|TapestryNode {uuid: $headerUuid}) RETURN n.uuid AS uuid LIMIT 1`;
            }
            const rows = await runCypherApi(cypher, { headerUuid: targetHeaderUuid });
            const dataRows = rows.data || [];
            if (dataRows.length === 0) {
              console.log(`       ⚠️  Core node "${coreNodeType}" not found for "${targetConcept}"`);
              continue;
            }
            targetNodeUuid = dataRows[0].uuid;
          } else {
            console.log(`       ⚠️  Unknown core-node-type: "${coreNodeType}"`);
            continue;
          }

          const conceptUuid = `39998:${taPubkey}:${parentConceptSlug}`;
          const notNeeded = await elementNotNeeded({ manifest, parentConceptSlug, conceptUuid, targetConcept, nodeUuid: targetNodeUuid });
          if (notNeeded) {
            console.log(`       ⚠️  ${notNeeded}`);
            continue;
          }

          const result = await apiPost('/api/normalize/add-node-as-element', { conceptUuid, nodeUuid: targetNodeUuid });
          // In the server a refusal comes back as an answer; over HTTP apiPost throws it. Both are the same failure.
          if (!result.success) throw new Error(result.error);
          console.log(`       ✅ Wired as element`);
        } catch (err) {
          console.log(`       ❌ ${err.message}`);
          errors.push({ slug: `${targetConcept}:${coreNodeType}`, error: ELEMENT_NOT_CONFIRMED_MESSAGE });
        }
      }
    }
  }

  // ── 1c½. Create sets ──────────────────────────────────────
  //
  // Auto-discovers concepts/<slug>/sets/*.json for new sets.
  // manifest.sets existing-sets still wire existing Supersets as subsets.

  {
    console.log('\n── Creating sets (auto-discovered) ──\n');

    for (const conceptEntry of manifest.concepts) {
      const slug = conceptEntry.slug;
      const conceptDir = path.join(firmware.firmwareDir(), conceptEntry.dir);
      const setsDir = path.join(conceptDir, 'sets');

      if (!fs.existsSync(setsDir)) continue;

      const files = fs.readdirSync(setsDir).filter(f => f.endsWith('.json')).sort();
      if (files.length === 0) continue;

      const taPubkey = firmware.getTAPubkey();
      const conceptHeaderUuid = `39998:${taPubkey}:${slug}`;

      if (!nodeMap[slug]) nodeMap[slug] = {};

      console.log(`  ${slug}/ (${files.length} sets)`);

      for (const file of files) {
        const filePath = path.join(setsDir, file);
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        const setName = data.set?.name || data.word?.name || file.replace(/\.json$/, '');
        const setDescription = data.set?.description || '';
        const dTag = data.word?.slug || file.replace(/\.json$/, '');
        const fileSlug = file.replace(/\.json$/, '');

        console.log(`    📝 ${fileSlug} (d-tag: ${dTag}) → "${slug}"`);

        if (dryRun) continue;

        try {
          const supersetRows = await runCypherApi(
            `MATCH (h:NostrEvent|TapestryNode {uuid: $headerUuid})-[:IS_THE_CONCEPT_FOR]->(sup:Superset)
             RETURN sup.uuid AS uuid LIMIT 1`,
            { headerUuid: conceptHeaderUuid }
          );
          const supersetData = supersetRows.data || [];
          if (supersetData.length === 0) {
            console.log(`       ⚠️  Superset not found for concept "${slug}"`);
            continue;
          }
          const parentSupersetUuid = supersetData[0].uuid;

          const result = await apiPost('/api/normalize/create-set', {
            name: setName,
            description: setDescription || undefined,
            parentUuid: parentSupersetUuid,
            dTag: dTag,
          });

          if (result.success) {
            if (result.set?.uuid) {
              nodeMap[slug][fileSlug] = result.set.uuid;
            }
            if (result.set?.alreadyExisted) {
              console.log(`       ✅ Already exists`);
            } else {
              console.log(`       ✅ Created`);
            }
          } else {
            console.log(`       ⚠️  ${result.error}`);
          }
        } catch (err) {
          console.log(`       ❌ ${err.message}`);
          errors.push({ slug: dTag, error: err.message });
        }
      }
    }
  }

  // ── Wire existing-sets from manifest ──────────────────────

  if (manifest.sets) {
    console.log('\n── Wiring existing sets ──\n');

    for (const [category, categoryData] of Object.entries(manifest.sets)) {
      const conceptSlug = categoryToSlug(category);
      const existingSets = categoryData['existing-sets'] || [];
      if (existingSets.length === 0) continue;

      console.log(`  Category: ${category} → concept "${conceptSlug}"`);

      for (const entry of existingSets) {
        const childConceptSlug = entry.concept;

        console.log(`    🔗 existing-set: ${childConceptSlug} superset → under "${conceptSlug}"`);

        if (dryRun) continue;

        try {
          const taPk = firmware.getTAPubkey();

          // Find the parent concept's Superset
          const parentHeaderUuid = `39998:${taPk}:${conceptSlug}`;
          const parentRows = await runCypherApi(
            `MATCH (h:NostrEvent|TapestryNode {uuid: $headerUuid})-[:IS_THE_CONCEPT_FOR]->(sup:Superset)
             RETURN sup.uuid AS uuid LIMIT 1`,
            { headerUuid: parentHeaderUuid }
          );
          const parentData = parentRows.data || [];
          if (parentData.length === 0) {
            console.log(`       ⚠️  Parent superset not found for concept "${conceptSlug}"`);
            continue;
          }
          const parentSupersetUuid = parentData[0].uuid;

          // Find the child concept's Superset
          const childHeaderUuid = `39998:${taPk}:${childConceptSlug}`;
          const childRows = await runCypherApi(
            `MATCH (h:NostrEvent|TapestryNode {uuid: $headerUuid})-[:IS_THE_CONCEPT_FOR]->(sup:Superset)
             RETURN sup.uuid AS uuid LIMIT 1`,
            { headerUuid: childHeaderUuid }
          );
          const childData = childRows.data || [];
          if (childData.length === 0) {
            console.log(`       ⚠️  Child superset not found for concept "${childConceptSlug}"`);
            continue;
          }
          const childSupersetUuid = childData[0].uuid;

          // Create IS_A_SUPERSET_OF: parent superset → child superset
          await writeCypherTx(
            `MATCH (a:NostrEvent|TapestryNode {uuid: $from}), (b:NostrEvent|TapestryNode {uuid: $to})
             MERGE (a)-[:IS_A_SUPERSET_OF]->(b)`,
            { from: parentSupersetUuid, to: childSupersetUuid }
          );

          console.log(`       ✅ Wired IS_A_SUPERSET_OF`);
        } catch (err) {
          recordWriteOutcome(errors, unconfirmed, '1c½-existing-set', `existing-set:${childConceptSlug}`, err);
        }
      }
    }
  }

  // ── 1c¾. Wire relationships from concept manifests ─────────────
  //
  // Each concept dir may have a manifest.json defining internal graph structure:
  //   HAS_ELEMENT:       [ { nodeFrom: "<filename>", nodeTo: "<filename>" }, ... ]
  //   IS_A_SUPERSET_OF:  [ { nodeFrom: "<filename>", nodeTo: "<filename>" }, ... ]
  //
  // Filenames reference elements/ or sets/ files (without .json).
  // Resolution: filename → word.slug from the file → uuid from nodeMap.

  {
    console.log('\n── Wiring concept manifest relationships ──\n');

    for (const entry of manifest.concepts) {
      const slug = entry.slug;
      const conceptDir = path.join(firmware.firmwareDir(), entry.dir);
      const manifestPath = path.join(conceptDir, 'manifest.json');

      if (!fs.existsSync(manifestPath)) {
        continue;
      }

      console.log(`  Found concept manifest for ${slug}`);
      const conceptManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const map = nodeMap[slug] || {};
      console.log(`    map keys: [${Object.keys(map).join(', ')}]`);

      const relTypes = {
        'HAS_ELEMENT': REL.CLASS_THREAD_TERMINATION,
        'IS_A_SUPERSET_OF': REL.CLASS_THREAD_PROPAGATION,
      };

      for (const [relName, edges] of Object.entries(conceptManifest)) {
        const neoRel = relTypes[relName];
        if (!neoRel) {
          console.log(`  ⚠️  ${slug}: unknown relationship type "${relName}", skipping`);
          continue;
        }
        if (!Array.isArray(edges) || edges.length === 0) continue;

        console.log(`  ${slug}: ${relName} (${edges.length} edges)`);

        for (const edge of edges) {
          let fromUuid = map[edge.nodeFrom];
          let toUuid = map[edge.nodeTo];

          // Fall back to Neo4j lookup for cross-concept references.
          // Try slug first, then derive a name from the slug (kebab-case → spaces).
          if (!fromUuid) {
            const result = await runCypherApi(
              `MATCH (n:NostrEvent) WHERE n.slug = $slug OR n.name = $name RETURN n.uuid AS uuid LIMIT 1`,
              { slug: edge.nodeFrom, name: edge.nodeFrom.replace(/-/g, ' ') }
            );
            fromUuid = result?.data?.[0]?.uuid;
            if (fromUuid) console.log(`    📎 Resolved "${edge.nodeFrom}" via Neo4j lookup`);
          }
          if (!toUuid) {
            const result = await runCypherApi(
              `MATCH (n:NostrEvent) WHERE n.slug = $slug OR n.name = $name RETURN n.uuid AS uuid LIMIT 1`,
              { slug: edge.nodeTo, name: edge.nodeTo.replace(/-/g, ' ') }
            );
            toUuid = result?.data?.[0]?.uuid;
            if (toUuid) console.log(`    📎 Resolved "${edge.nodeTo}" via Neo4j lookup`);
          }

          if (!fromUuid) {
            console.log(`    ⚠️  nodeFrom "${edge.nodeFrom}" not found in nodeMap or Neo4j for ${slug}`);
            continue;
          }
          if (!toUuid) {
            console.log(`    ⚠️  nodeTo "${edge.nodeTo}" not found in nodeMap or Neo4j for ${slug}`);
            continue;
          }

          console.log(`    🔗 ${edge.nodeFrom} → ${edge.nodeTo} (${relName})`);

          if (dryRun) continue;

          try {
            await writeCypherTx(
              `MATCH (a:NostrEvent|TapestryNode {uuid: $from}), (b:NostrEvent|TapestryNode {uuid: $to})
               MERGE (a)-[:${neoRel}]->(b)`,
              { from: fromUuid, to: toUuid }
            );
            console.log(`       ✅ Wired`);
          } catch (err) {
            recordWriteOutcome(errors, unconfirmed, '1c¾-manifest-relationships', `${slug}:${relName}:${edge.nodeFrom}->${edge.nodeTo}`, err);
          }
        }
      }
    }
  }

  // ── 1d. Wire HAS_ELEMENT for core nodes via z-tag matching ─────────
  // Each core node has z-tags for its type hierarchy (e.g., superset → superset, set, word).
  // We add HAS_ELEMENT edges from each concept's superset to all nodes with matching z-tags.
  // Exception: skip "word" — would add 168+ edges with minimal benefit.

  console.log('\n── Wiring HAS_ELEMENT for core node elements ──\n');

  const SKIP_CONCEPTS = ['word'];

  const conceptsRes = await runCypherApi(
    `MATCH (h:ListHeader:ConceptHeader)-[:IS_THE_CONCEPT_FOR]->(sup:Superset)
     RETURN h.name AS name, h.uuid AS headerUuid, sup.uuid AS supersetUuid`
  );

  const conceptRows = conceptsRes.data || parseCsvRows(conceptsRes.cypherResults || '');

  let hasElementCount = 0;

  for (const row of conceptRows) {
    const name = row.name;
    const headerUuid = row.headerUuid;
    const supersetUuid = row.supersetUuid;

    if (SKIP_CONCEPTS.includes(name)) {
      console.log(`    ⏭️  ${name} (skipped — too many elements)`);
      continue;
    }

    // Find all nodes with a z-tag pointing to this concept (excluding the concept's own superset)
    const elemRes = await runCypherApi(
      `MATCH (n:NostrEvent|ListItem)-[:HAS_TAG]->(z:NostrEventTag {type: 'z'})
       WHERE z.value = $headerUuid
         AND n.uuid <> $supersetUuid
       RETURN n.uuid AS uuid`,
      { headerUuid, supersetUuid }
    );

    const elemRows = elemRes.data || parseCsvRows(elemRes.cypherResults || '');

    if (elemRows.length === 0) continue;

    // Add HAS_ELEMENT edges (unwrapped — Neo4j only, no nostr events)
    if (dryRun) {
      console.log(`    (dry-run) ${name}: ${elemRows.length} elements`);
      continue;
    }

    let wiredCount = 0;
    for (const elem of elemRows) {
      try {
        await writeCypherTx(
          `MATCH (sup:NostrEvent|TapestryNode {uuid: $supersetUuid}), (elem:NostrEvent|TapestryNode {uuid: $elemUuid})
           MERGE (sup)-[:HAS_ELEMENT]->(elem)`,
          { supersetUuid, elemUuid: elem.uuid }
        );
        hasElementCount++;
        wiredCount++;
      } catch (err) {
        recordWriteOutcome(errors, unconfirmed, '1d-core-has-element', `${name}:${elem.uuid}`, err);
      }
    }

    console.log(`    📎 ${name}: ${wiredCount} elements wired`);
  }

  console.log(`\n  Total HAS_ELEMENT edges added: ${hasElementCount}`);

  // ── 1d½. Wire ConceptHeaders as elements of the "concept-header" concept ──
  // ConceptHeaders are ListHeaders (kind 39998) and don't carry z-tags,
  // so the z-tag wiring in step 1d doesn't pick them up. We wire them
  // explicitly as elements of the "concept-header" concept.
  {
    console.log('\n── Wiring ConceptHeaders as elements ──\n');

    const chSupRes = await runCypherApi(
      `MATCH (h:ConceptHeader {name: 'concept header'})-[:IS_THE_CONCEPT_FOR]->(sup:Superset)
       RETURN sup.uuid AS supersetUuid`,
    );
    const chSupersetUuid = (chSupRes.data || [])[0]?.supersetUuid;

    if (chSupersetUuid) {
      const allHeaders = await runCypherApi(
        `MATCH (ch:ConceptHeader)
         WHERE ch.uuid <> $supersetUuid
         RETURN ch.uuid AS uuid, ch.name AS name`,
        { supersetUuid: chSupersetUuid }
      );
      const headers = allHeaders.data || [];
      if (dryRun) {
        console.log(`    (dry-run) concept header: ${headers.length} elements`);
      } else {
        let wiredHeaders = 0;
        for (const h of headers) {
          try {
            await writeCypherTx(
              `MATCH (sup:NostrEvent|TapestryNode {uuid: $supersetUuid}), (ch:NostrEvent|TapestryNode {uuid: $chUuid})
               MERGE (sup)-[:HAS_ELEMENT]->(ch)`,
              { supersetUuid: chSupersetUuid, chUuid: h.uuid }
            );
            wiredHeaders++;
          } catch (err) {
            recordWriteOutcome(errors, unconfirmed, '1d½-concept-header-has-element', `concept-header:${h.uuid}`, err);
          }
        }
        console.log(`    📎 concept header: ${wiredHeaders} elements wired`);
      }
    } else {
      console.log(`    ⚠️  "concept header" concept not found or has no Superset`);
    }
  }

  // ── 1d¾. Wire ENUMERATES relationships from manifest ──────────
  // Each entry in manifest.enumerations declares that the elements of one concept
  // enumerate the allowed values at a given path in another concept's JSON Schema.
  // Creates: (enumerating concept's Superset)-[:ENUMERATES {path}]->(target concept's JSONSchema)

  if (manifest.enumerations) {
    console.log('\n── Wiring ENUMERATES relationships ──\n');

    let enumCount = 0;

    for (const [enumeratingPlural, data] of Object.entries(manifest.enumerations)) {
      const entries = data['existing-nodes'] || [];
      if (entries.length === 0) continue;

      // Find the enumerating concept's superset (key is plural, derive singular)
      const enumeratingSlug = categoryToSlug(enumeratingPlural);
      const enumeratingName = enumeratingSlug.replace(/-/g, ' ');
      const enumeratingRes = await runCypherApi(
        `MATCH (h:ConceptHeader)-[:IS_THE_CONCEPT_FOR]->(sup:Superset)
         WHERE h.name = $name
         RETURN sup.uuid AS supersetUuid, h.name AS conceptName`,
        { name: enumeratingName }
      );
      const enumeratingRow = (enumeratingRes.data || [])[0];
      if (!enumeratingRow) {
        console.log(`    ⚠️  Enumerating concept "${enumeratingName}" (from "${enumeratingPlural}") not found — skipping`);
        continue;
      }

      for (const entry of entries) {
        const targetConceptName = entry.concept;
        // Support both old format (path) and new format (source-path + destination-path)
        const sourcePath = entry['source-path'] || null;
        const destinationPath = entry['destination-path'] || entry.path;

        // Find the target concept's JSON Schema
        const targetRes = await runCypherApi(
          `MATCH (h:ConceptHeader {name: $name})
           OPTIONAL MATCH (js:JSONSchema)-[:IS_THE_JSON_SCHEMA_FOR]->(h)
           RETURN js.uuid AS schemaUuid, h.name AS conceptName`,
          { name: targetConceptName }
        );
        const targetRow = (targetRes.data || [])[0];
        if (!targetRow?.schemaUuid) {
          console.log(`    ⚠️  Target concept "${targetConceptName}" or its JSON Schema not found — skipping`);
          continue;
        }

        if (dryRun) {
          console.log(`    🔗 ${enumeratingRow.conceptName} superset → ENUMERATES → ${targetConceptName} schema`);
          console.log(`        source: ${sourcePath || '(slug fallback)'}, dest: ${destinationPath}`);
          continue;
        }

        // Create the ENUMERATES relationship with sourcePath and destinationPath
        try {
          await writeCypherTx(
            `MATCH (sup:NostrEvent|TapestryNode {uuid: $fromUuid}), (js:NostrEvent|TapestryNode {uuid: $toUuid})
             MERGE (sup)-[r:ENUMERATES]->(js)
             SET r.sourcePath = $sourcePath, r.destinationPath = $destinationPath`,
            { fromUuid: enumeratingRow.supersetUuid, toUuid: targetRow.schemaUuid, sourcePath, destinationPath }
          );
          console.log(`    🔗 ${enumeratingRow.conceptName} → ENUMERATES → ${targetConceptName} schema`);
          console.log(`        source: ${sourcePath || '(slug fallback)'}, dest: ${destinationPath}`);
          enumCount++;
        } catch (err) {
          recordWriteOutcome(errors, unconfirmed, '1d¾-enumerates', `${enumeratingRow.conceptName}->${targetConceptName}`, err);
        }
      }
    }

    console.log(`\n  Total ENUMERATES edges added: ${enumCount}`);
  }

  // ── 1e. Prune redundant Superset edges ─────────────────────
  //
  // Now that ALL edges are created (manifest + z-tag wiring), prune direct
  // edges from each concept's Superset that are redundant — i.e., the target
  // node is reachable via a longer class-thread path.
  //
  // Two passes per concept:
  //   1. Prune HAS_ELEMENT: remove Superset→element if reachable via sets
  //   2. Prune IS_A_SUPERSET_OF: remove Superset→set if reachable via other sets

  {
    console.log('\n── Pruning redundant Superset edges ──\n');

    for (const entry of manifest.concepts) {
      const slug = entry.slug;
      const conceptDir = path.join(firmware.firmwareDir(), entry.dir);
      const manifestPath = path.join(conceptDir, 'manifest.json');

      // Only prune concepts that have a manifest (explicit graph structure)
      if (!fs.existsSync(manifestPath)) continue;
      if (dryRun) continue;

      const taPubkey = firmware.getTAPubkey();
      const headerUuid = `39998:${taPubkey}:${slug}`;

      // Find the concept's Superset
      const supRows = await runCypherApi(
        `MATCH (h:NostrEvent|TapestryNode {uuid: $headerUuid})-[:${REL.CLASS_THREAD_INITIATION}]->(sup:Superset)
         RETURN sup.uuid AS uuid LIMIT 1`,
        { headerUuid }
      );
      const supData = supRows.data || [];
      if (supData.length === 0) continue;
      const supersetUuid = supData[0].uuid;

      // ── Pass 1: Prune HAS_ELEMENT from Superset ──
      const directElements = await runCypherApi(
        `MATCH (sup:NostrEvent|TapestryNode {uuid: $supersetUuid})-[:${REL.CLASS_THREAD_TERMINATION}]->(elem)
         RETURN elem.uuid AS uuid, elem.name AS name`,
        { supersetUuid }
      );
      const elemRows = directElements.data || [];

      let prunedHE = 0;
      for (const elem of elemRows) {
        const altPath = await runCypherApi(
          `MATCH p = (sup:NostrEvent|TapestryNode {uuid: $supersetUuid})-[:${REL.CLASS_THREAD_PROPAGATION}|${REL.CLASS_THREAD_TERMINATION}*2..12]->(elem:NostrEvent|TapestryNode {uuid: $elemUuid})
           RETURN count(p) AS cnt`,
          { supersetUuid, elemUuid: elem.uuid }
        );
        const cnt = (altPath.data || [])[0]?.cnt || 0;
        if (cnt > 0) {
          try {
            await writeCypherTx(
              `MATCH (sup:NostrEvent|TapestryNode {uuid: $supersetUuid})-[r:${REL.CLASS_THREAD_TERMINATION}]->(elem:NostrEvent|TapestryNode {uuid: $elemUuid})
               DELETE r`,
              { supersetUuid, elemUuid: elem.uuid }
            );
            prunedHE++;
          } catch (err) {
            recordWriteOutcome(errors, unconfirmed, '1e-prune-has-element', `${slug}:${elem.uuid}`, err);
          }
        }
      }

      // ── Pass 2: Prune IS_A_SUPERSET_OF from Superset ──
      const directSets = await runCypherApi(
        `MATCH (sup:NostrEvent|TapestryNode {uuid: $supersetUuid})-[:${REL.CLASS_THREAD_PROPAGATION}]->(s)
         RETURN s.uuid AS uuid, s.name AS name`,
        { supersetUuid }
      );
      const setRows = directSets.data || [];

      let prunedSO = 0;
      for (const set of setRows) {
        const altPath = await runCypherApi(
          `MATCH (sup:NostrEvent|TapestryNode {uuid: $supersetUuid})-[:${REL.CLASS_THREAD_PROPAGATION}]->(mid)
                -[:${REL.CLASS_THREAD_PROPAGATION}*1..10]->(s:NostrEvent|TapestryNode {uuid: $setUuid})
           WHERE mid.uuid <> $setUuid
           RETURN count(*) AS cnt`,
          { supersetUuid, setUuid: set.uuid }
        );
        const cnt = (altPath.data || [])[0]?.cnt || 0;
        if (cnt > 0) {
          try {
            await writeCypherTx(
              `MATCH (sup:NostrEvent|TapestryNode {uuid: $supersetUuid})-[r:${REL.CLASS_THREAD_PROPAGATION}]->(s:NostrEvent|TapestryNode {uuid: $setUuid})
               DELETE r`,
              { supersetUuid, setUuid: set.uuid }
            );
            prunedSO++;
          } catch (err) {
            recordWriteOutcome(errors, unconfirmed, '1e-prune-superset-of', `${slug}:${set.uuid}`, err);
          }
        }
      }

      if (prunedHE > 0 || prunedSO > 0) {
        console.log(`  ${slug}: pruned ${prunedHE} HAS_ELEMENT + ${prunedSO} IS_A_SUPERSET_OF from Superset`);
      }
    }
  }

  // ── 1f. Assign tapestryKeys to all nodes ─────────────────────
  if (!dryRun) {
    console.log('\n── Assigning tapestryKeys ──\n');
    try {
      const initRes = await apiPost('/api/tapestry-key/initialize', {});
      const count = initRes?.data?.initialized || 0;
      console.log(`  📎 ${count} nodes initialized with tapestryKeys`);
    } catch (err) {
      console.log(`  ⚠️  tapestryKey initialization failed: ${err.message}`);
    }
  }

  console.log(`\n  Pass 1 complete: ${Object.keys(results).length} concepts, ${errors.length} errors\n`);
  return unconfirmed.length ? { results, errors, unconfirmed } : { results, errors };
}

// ── Pass 2: Enrich ───────────────────────────────────────────

/**
 * Replace each concept's starter JSON Schema with the real one from firmware.
 *
 * For each concept that has a json-schema.json in firmware:
 *   1. Load the firmware schema (word + jsonSchema sections)
 *   2. Look up the concept's schema node UUID from Neo4j
 *   3. Inject the correct coreMemberOf UUID
 *   4. Call save-schema to overwrite the starter
 */
async function pass2_enrich(opts = {}) {
  const { dryRun = false } = opts;
  const manifest = firmware.getManifest();
  const updated = [];
  const skipped = [];
  const errors = [];

  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║          FIRMWARE INSTALL — Pass 2: Enrich              ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');
  console.log(`  Firmware version: ${manifest.version}`);
  console.log(`  Dry run: ${dryRun}\n`);

  for (const entry of manifest.concepts) {
    const slug = entry.slug;
    const conceptDir = path.join(firmware.firmwareDir(), entry.dir);
    const schemaPath = path.join(conceptDir, entry.jsonSchema);

    if (!fs.existsSync(schemaPath)) {
      console.log(`  ⏭️  ${slug}: no json-schema.json in firmware`);
      skipped.push(slug);
      continue;
    }

    // Load the firmware schema template
    const firmwareSchema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));

    // Look up the concept's header UUID and schema UUID from Neo4j
    // We need the concept header's naming forms to find it
    const headerPath = path.join(conceptDir, entry.conceptHeader);
    const header = JSON.parse(fs.readFileSync(headerPath, 'utf8'));
    const conceptName = header.conceptHeader.oNames.singular;

    console.log(`  🔧 ${slug}: enriching JSON Schema for "${conceptName}"`);

    if (dryRun) {
      updated.push(slug);
      continue;
    }

    try {
      // Find the concept's own header by its address, 39998:<TA>:<slug>, as readInstallState does, and its schema node
      // (the relationship alias comes from firmware). Never by name: another author's header with the same name must not
      // take its place (graph-operations-foundation #10).
      const schemaRel = firmware.relAlias('CORE_NODE_JSON_SCHEMA');
      const conceptNameLower = conceptName.toLowerCase();

      const queryResult = await runCypherApi(
        `MATCH (s:JSONSchema)-[:${schemaRel}]->(h:NostrEvent|TapestryNode {uuid: $uuid})
         RETURN h.uuid AS headerUuid, s.uuid AS schemaUuid, h.tapestryKey AS headerKey
         ORDER BY schemaUuid
         LIMIT 1`,
        { uuid: `39998:${firmware.getTAPubkey()}:${slug}` }
      );

      // Use data array from POST endpoint, fall back to CSV parsing
      const dataRows = queryResult.data || [];

      if (dataRows.length === 0) {
        // Try CSV fallback
        const csvText = (queryResult.cypherResults) || '';
        const csvLines = csvText.trim().split('\n').filter(l => l.trim());
        if (csvLines.length >= 2) {
          const dataLine = csvLines[1];
          const values = dataLine.match(/"([^"]*)"/g)?.map(v => v.replace(/"/g, '')) || [];
          if (values[0] && values[1]) {
            dataRows.push({ headerUuid: values[0], schemaUuid: values[1], headerKey: values[2] });
          }
        }
      }

      if (dataRows.length === 0) {
        console.log(`     ⚠️  Concept "${conceptName}" not found in graph — run Pass 1 first`);
        skipped.push(slug);
        continue;
      }

      const headerUuid = dataRows[0].headerUuid;
      const schemaUuid = dataRows[0].schemaUuid;
      const headerKey = dataRows[0].headerKey;

      if (!headerUuid || !schemaUuid) {
        console.log(`     ⚠️  Could not parse UUIDs for "${conceptName}"`);
        skipped.push(slug);
        continue;
      }

      // Inject coreMemberOf with the real UUID
      if (firmwareSchema.word && firmwareSchema.word.coreMemberOf) {
        for (const ref of firmwareSchema.word.coreMemberOf) {
          if (ref.uuid === '<uuid>') {
            ref.uuid = headerUuid;
          }
        }
      }

      // Call save-schema to overwrite the starter
      // save-schema expects { concept: name, tapestryKey?: the header's, schema: jsonSchema section }. The key names this
      // header; a header with no key yet (an instance before tapestry-keys) is found by name, the instance's own first.
      const saveResult = await apiPost('/api/normalize/save-schema', {
        concept: conceptNameLower,
        ...(typeof headerKey === 'string' && TAPESTRY_KEY.test(headerKey) ? { tapestryKey: headerKey } : {}),
        schema: firmwareSchema.jsonSchema,
      });

      if (saveResult.success) {
        console.log(`     ✅ Schema enriched (${schemaUuid})`);
        updated.push(slug);
      } else {
        console.log(`     ⚠️  ${saveResult.error}`);
        errors.push({ slug, error: saveResult.error });
      }
    } catch (err) {
      console.log(`     ❌ ${err.message}`);
      errors.push({ slug, error: err.message });
    }
  }

  console.log(`\n  Pass 2 complete: ${updated.length} enriched, ${skipped.length} skipped, ${errors.length} errors\n`);
  return { updated, skipped, errors };
}

// ── Community references (Story #8 / ADR 0005) ───────────────
//
// For each firmware concept carrying a `communityReference`, fetch the
// community-curated kind-39998 Concept Header from the relay hints,
// publish it to local strfry WITHOUT re-signing (it is the curator's
// already-signed event), AND explicitly materialize it as a Neo4j node
// via buildImportCypher/executeCypher. ADR 0005 Rev 2: Pass-3 derive
// does NOT ingest strfry events into Neo4j (it only computes
// tapestryJSON for nodes already present) — the original "let derive
// turn it into a node" assumption was the M1 defect. The REFERENCES
// edge is then wired post-derive (returned as pending) once the node
// is guaranteed present.
//
// Graceful by contract: a relay miss, id mismatch, or any error logs and
// continues — it never throws out of install (AC-3). The local firmware
// concept is created exactly as before.
//
// ADR community-reference/0035: each import here is followed, once it has
// resolved, by a prune of what earlier letters left on the node, so a header
// and each copy hold their current letter's tags once. A reference whose
// curator is this instance's own assistant names its own header, and is
// skipped.

async function pass_communityReferences(opts = {}) {
  const { dryRun = false } = opts;
  const manifest = firmware.getManifest();
  const taPubkey = firmware.getTAPubkey();
  const pending = [];
  const crErrors = [];
  const crUnconfirmed = [];

  console.log('\n── Community references ──\n');

  for (const entry of manifest.concepts) {
    const cr = entry.communityReference;
    if (!cr || !cr.headerATag) continue;
    const slug = entry.slug;

    try {
      const parts = String(cr.headerATag).split(':'); // 39998:<curatorPk>:<dTag>
      if (parts.length < 3 || parts[0] !== '39998') {
        console.log(`  ⚠️  ${slug}: malformed communityReference.headerATag "${cr.headerATag}" — skipped`);
        continue;
      }
      const curatorPk = parts[1];
      const dTag = parts.slice(2).join(':');

      // ADR community-reference/0035 Decision 3: this instance curates the
      // reference itself, as production does nostr-relay's. A seed would point
      // the header at itself, and the fetch would bring in the instance's own
      // letters a second time. So no seed, no fetch, no pending entry for the
      // wiring; and, unless it's a dry run, the loops earlier installs made go.
      if (curatorPk === taPubkey) {
        if (dryRun) {
          console.log(`  (dry-run) ${slug}: this instance curates its own reference — skipped`);
        } else {
          const removed = await removeSelfLoops(
            `39998:${taPubkey}:${slug}`,
            `39999:${taPubkey}:${slug}-superset`,
            { errors: crErrors, unconfirmed: crUnconfirmed, slug },
          );
          if (removed) {
            console.log(`  ⏭️  ${slug}: this instance curates its own reference — skipped, its loops to itself removed`);
          } else {
            console.log(`  ⚠️  ${slug}: this instance curates its own reference — skipped, not all loops could be confirmed removed`);
          }
        }
        continue;
      }

      const filter = cr.knownGoodEventId
        ? { ids: [cr.knownGoodEventId] }
        : { kinds: [39998], authors: [curatorPk], '#d': [dTag] };
      const relays = (cr.relayHints || []).join(',');

      if (dryRun) {
        console.log(`  (dry-run) ${slug} → ${cr.headerATag} via ${relays}`);
        continue;
      }

      // ── b-tag emitter (Story 38 / ADR 0034) ────────────────────
      // Seed a pointer-`b` on the TA's own local header so the affiliation is
      // published on-wire and the graph derives the edge from it (replacing the
      // Neo4j-only firmware-community stub). OQ-1: this seed is INDEPENDENT of
      // the community-header fetch below — it runs even when that fetch misses
      // or pin-mismatches, because it needs only the manifest `headerATag`
      // literal + the local TA header. It therefore sits BEFORE the fetch and
      // its `continue`s. Pointer ONLY — never `inherit` (ADR key-constraint 1).
      let seededB = false;
      try {
        const localScan = await apiGet('/api/strfry/scan', {
          filter: JSON.stringify({ kinds: [39998], authors: [taPubkey], '#d': [slug] }),
        });
        const localHeader = localScan && Array.isArray(localScan.events) ? localScan.events[0] : null;
        if (!localHeader) {
          console.log(`  ⚠️  ${slug}: local TA header not found — b seed skipped (graceful)`);
        } else {
          // Never-clobber: ANY existing `b` (any type, any target) suppresses the
          // seed — the published live state outranks the static firmware default
          // (AC-6). This is ALSO the idempotency mechanism (AC-5): a second
          // install sees the `b` it wrote on the first and suppresses.
          const hasB = Array.isArray(localHeader.tags) && localHeader.tags.some(t => t[0] === 'b');
          // seededB says whether the header's letter carries the b, whatever
          // its import or prune then does (ADR community-reference/0035
          // Amendment 1 item 2), so the wiring never makes it a stub.
          if (hasB) {
            seededB = true;
            // ADR community-reference/0035 Decision 2: no re-sign and no
            // publish, but the letter it holds is imported again and the
            // tags earlier letters left are pruned (an install that signs no
            // header again, as feat/tags' Pass 1, heals this way).
            await executeCypher(buildImportCypher(localHeader));
            await executeCypher(buildPruneCypher(localHeader));
            console.log(`  ⏭️  ${slug}: b already present — seed suppressed (never-clobber); its tags reconciled`);
          } else {
            const newTags = [...localHeader.tags, ['b', cr.headerATag, 'pointer']];
            await loadTAKey();
            const signed = signAndFinalize({ kind: 39998, content: localHeader.content || '', tags: newTags });
            const published = await apiPost('/api/strfry/publish', { event: signed });
            // The route answers a failed strfry import with 200 and success
            // false, which apiPost passes through: only a stored letter
            // carries the b (ADR community-reference/0035 Amendment 1 item 2).
            if (!published || published.success !== true) throw new Error(`publish failed: ${(published && published.error) || 'no answer'}`);
            seededB = true;
            await executeCypher(buildImportCypher(signed));
            // Pass 1's import left its letter's tags beside the seeded letter's.
            await executeCypher(buildPruneCypher(signed));
            console.log(`  ✅ ${slug}: pointer-b seeded on local header → REFERENCES{source:'b-tag'} derived`);
          }
        }
      } catch (seedErr) {
        const what = seededB ? 'its letter carries the b, but its import or prune failed' : 'b seed failed';
        console.log(`  ⚠️  ${slug}: ${what} — ${seedErr.message} (graceful — continuing)`);
      }

      const fetched = await apiGet('/api/relay/external', {
        filter: JSON.stringify(filter),
        relays,
      });
      const ev = fetched && Array.isArray(fetched.events) ? fetched.events[0] : null;

      if (!ev) {
        console.log(`  ⚠️  ${slug}: community Header not found on relay hints — skipped (graceful)`);
        continue;
      }
      if (cr.knownGoodEventId && ev.id !== cr.knownGoodEventId) {
        console.log(`  ⚠️  ${slug}: fetched id ${ev.id} ≠ knownGoodEventId — skipped (graceful)`);
        continue;
      }

      // Pass the already-signed foreign event through unchanged (no re-sign —
      // you cannot sign someone else's event), then explicitly materialize
      // it as a Neo4j node. buildImportCypher MERGEs (:NostrEvent:ListHeader
      // {uuid:'<a-tag>'}) for kind 39998 — uuid = its own a-tag, distinct
      // from the local TA header. ADR 0005 Rev 2: this is required because
      // Pass-3 derive does not import strfry events into Neo4j.
      await apiPost('/api/strfry/publish', { event: ev });
      await executeCypher(buildImportCypher(ev));
      // The copy holds only what this version's import makes: earlier
      // versions' tags, and relationships their b tags derived, are pruned.
      await executeCypher(buildPruneCypher(ev, { derivedEdges: true }));

      // ── Phase A (story #11 / ADR 0008): community Superset link ─────
      // Also fetch + materialize the community Superset (deterministic
      // 39999:<curatorPk>:<dTag>-superset), and explicitly SET :Superset
      // on the foreign node (buildImportCypher gives :ListItem only for
      // kind 39999; class-thread queries match `(:Superset)`). The
      // canonical IS_A_SUPERSET_OF edge is wired post-derive.
      // Independent inner graceful: a Superset miss does NOT block the
      // already-succeeded Header → REFERENCES wiring above. Element/set
      // *data* pull remains deferred (Option B; the link is a bookmark).
      let supersetTo = null;
      try {
        const supersetDTag = `${dTag}-superset`;
        const supersetUuid = `39999:${curatorPk}:${supersetDTag}`;
        // Inline `${dTag}-superset` here (also assigned to `supersetDTag`
        // above) so the deterministic `-superset` resolution is self-evident
        // in the filter literal (also: TI sentinel anchors on this pattern).
        const supFilter = { kinds: [39999], authors: [curatorPk], '#d': [`${dTag}-superset`] };
        const supFetched = await apiGet('/api/relay/external', {
          filter: JSON.stringify(supFilter),
          relays,
        });
        const supEv = supFetched && Array.isArray(supFetched.events) ? supFetched.events[0] : null;
        if (!supEv) {
          console.log(`  ⚠️  ${slug}: community Superset (${supersetDTag}) not found on relay hints — skipped (graceful; REFERENCES still wired)`);
        } else {
          await apiPost('/api/strfry/publish', { event: supEv });
          await executeCypher(buildImportCypher(supEv));
          await executeCypher(buildPruneCypher(supEv, { derivedEdges: true }));
          let labelled = false;
          try {
            await writeCypherTx(
              'MATCH (n:NostrEvent|TapestryNode {uuid:$uuid}) SET n:Superset',
              { uuid: supersetUuid }
            );
            labelled = true;
          } catch (labelErr) {
            recordWriteOutcome(crErrors, crUnconfirmed, 'community-superset-label', slug, labelErr);
            // IS_A_SUPERSET_OF runs between two :Superset nodes, so without the label the link is left out, and named.
            // The next install sets the label and writes the link.
            console.log(`       ⏭️  community-superset-edge (${slug}): ${SUPERSET_LINK_LEFT_OUT_MESSAGE}`);
            crErrors.push({ step: 'community-superset-edge', slug, error: SUPERSET_LINK_LEFT_OUT_MESSAGE });
          }
          if (labelled) {
            supersetTo = supersetUuid;
            console.log(`  ✅ ${slug}: community Superset published + materialized + labelled :Superset`);
          }
        }
      } catch (supErr) {
        console.log(`  ⚠️  ${slug}: community Superset step failed — ${supErr.message} (graceful; REFERENCES still wired)`);
      }

      pending.push({
        slug,
        from: `39998:${taPubkey}:${slug}`,
        to: cr.headerATag,
        supersetFrom: `39999:${taPubkey}:${slug}-superset`,
        supersetTo, // null if Superset materialization skipped/failed (graceful)
        seededB, // true if the header now carries a `b` — gates the legacy stub MERGE (AC-4)
      });
      console.log(`  ✅ ${slug}: community Header published + materialized → REFERENCES pending`);
    } catch (err) {
      console.log(`  ❌ ${slug}: ${err.message} (graceful — continuing)`);
    }
  }

  const out = { pending };
  if (crErrors.length) out.errors = crErrors;
  if (crUnconfirmed.length) out.unconfirmed = crUnconfirmed;
  return out;
}

// ── Full install ─────────────────────────────────────────────

/** Firmware v2 is written from its own files; this install's concepts beside it would be a second firmware in one graph. */
const NOT_ON_V2 = 'This instance runs firmware v2 (TAPESTRY_FIRMWARE=v2), and this installs firmware v1. Use the Set up page, or lifecycle install-setup. Nothing changed.';

/**
 * The install, counted for its whole run in src/firmware/inFlight.js, whether it returns or throws, so the
 * deploy-safety answer is unsafe until it ends and a merge can't redeploy the instance mid-install (story
 * deploy-safety-gate #4, ADR deploy-safety-gate/0004 sub-decision 3). Every caller in this process is counted: the
 * route, so the Dashboard's button, the loopback call and the install at first start, and a dry run too.
 */
async function install(opts = {}) {
  if (require('../lib/installedFirmware').isV2()) throw new Error(NOT_ON_V2);
  const leave = installsInFlight.enter('firmware-install');
  try {
    return await runInstall(opts);
  } finally {
    leave();
  }
}

async function runInstall(opts = {}) {
  const { pass1 = true, pass2 = true, dryRun = false } = opts;

  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║              TAPESTRY FIRMWARE INSTALL                  ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');

  const manifest = firmware.getManifest();
  console.log(`  Version:  ${manifest.version}`);
  console.log(`  Date:     ${manifest.date}`);
  console.log(`  Concepts: ${manifest.concepts.length}`);
  console.log(`  Rel types: ${manifest.relationshipTypes.length}`);
  console.log(`  Pass 1:   ${pass1 ? 'yes' : 'skip'}`);
  console.log(`  Pass 2:   ${pass2 ? 'yes' : 'skip'}`);
  console.log(`  Dry run:  ${dryRun}`);

  let p1Result = null;
  let p2Result = null;

  if (pass1) {
    p1Result = await pass1_bootstrap({ dryRun });
  }

  if (pass2) {
    p2Result = await pass2_enrich({ dryRun });
  }

  // Community references: fetch + publish + materialize the community
  // Header as a Neo4j node before Pass-3 derive; the REFERENCES edge is
  // wired post-derive once the node's presence is confirmed.
  const crResult = await pass_communityReferences({ dryRun });

  // ── Pass 3: Derive + Apply Enumerations + Wire Implicit Elements ──
  let p3Result = null;
  if (!dryRun) {
    console.log('\n── Pass 3: Derive, Apply Enumerations, Wire Implicit Elements ──\n');
    p3Result = { derived: 0, enumerationsApplied: 0, implicitWired: 0 };

    // 3a. Derive all — ListItem first so Set/Superset can resolve slugs
    const deriveLabels = ['ListItem', 'ListHeader', 'ConceptHeader', 'JSONSchema', 'Property', 'Set', 'Superset'];
    for (const label of deriveLabels) {
      try {
        const res = await apiPost(`/api/tapestry-key/derive-all/${label}`, {});
        console.log(`  🔄 Derived ${label}: ${res.success ? 'OK' : res.error}`);
      } catch (err) {
        console.log(`  ⚠️  Derive ${label} failed: ${err.message}`);
      }
    }
    // Get total derived count
    try {
      const statusRes = await apiGet('/api/tapestry-key/derive-status');
      if (statusRes.success) {
        p3Result.derived = statusRes.data.reduce((sum, l) => sum + l.derived, 0);
      }
    } catch {}
    console.log(`  📊 Total derived: ${p3Result.derived}`);

    // 3b. Apply enumerations (needs derived Superset data in LMDB for slug resolution)
    try {
      const enumRes = await apiPost('/api/normalize/apply-enumerations', {});
      p3Result.enumerationsApplied = enumRes.updated || 0;
      console.log(`  🔗 Enumerations applied: ${p3Result.enumerationsApplied}`);
    } catch (err) {
      console.log(`  ⚠️  Apply enumerations failed: ${err.message}`);
    }

    // 3c. Wire implicit elements (so schema lookups via HAS_ELEMENT work)
    try {
      const wireRes = await apiPost('/api/normalize/wire-implicit-elements', {});
      p3Result.implicitWired = wireRes.wired || 0;
      console.log(`  📎 Implicit elements wired: ${p3Result.implicitWired}`);
    } catch (err) {
      console.log(`  ⚠️  Wire implicit elements failed: ${err.message}`);
    }

    console.log('');
  }

  // ── Community-reference edges (post-derive) ────────────────
  //
  // Two edges per concept, each independently wired:
  //
  //   (1) (localHeader)-[:REFERENCES {source:'firmware-community'}]->(communityHeader)
  //       Neo4j-only placeholder (ADR 0005 Rev 2). `source` disambiguates from
  //       the high-volume eventSync (:NostrEventTag)-[:REFERENCES]->(:NostrEvent)
  //       edges (accepted-collision mitigation): concept-level REFERENCES is
  //       ListHeader→ListHeader AND carries source; tag-level never sets it.
  //
  //   (2) (localSuperset:Superset)-[:IS_A_SUPERSET_OF]->(communitySuperset:Superset)
  //       Canonical class-thread propagation relationship (story #11 / ADR 0008
  //       Phase A) — wired only if pass_communityReferences successfully
  //       materialized the foreign Superset (link.supersetTo set) and SET the
  //       :Superset label on it. No `source` property — this is the canonical
  //       relationship class-thread queries already understand.
  //
  // Both use the same presence-check + graceful try/catch pattern (a missing
  // node just wires no edge — never throws). Independent: a Header miss
  // does NOT skip the Superset wiring, and vice versa. MERGEs are idempotent.
  const postErrors = [...((crResult && crResult.errors) || [])];
  const postUnconfirmed = [...((crResult && crResult.unconfirmed) || [])];

  if (!dryRun && crResult && crResult.pending && crResult.pending.length) {
    console.log('\n── Community-reference edges (REFERENCES + IS_A_SUPERSET_OF) ──\n');
    for (const link of crResult.pending) {
      // (1) Header → REFERENCES
      try {
        const found = await runCypherApi(
          `MATCH (b:NostrEvent|TapestryNode {uuid:$to}) RETURN count(b) AS cnt`,
          { to: link.to }
        );
        const present = ((found && found.data) || [])[0]?.cnt || 0;
        if (link.seededB) {
          // AC-4 / ADR 0034 §3: the header now carries a `b`, so the REFERENCES
          // edge derives from the published event as source:'b-tag' (via
          // buildImportCypher). Skip the legacy firmware-community stub MERGE.
          // Pre-existing firmware-community edges are NOT removed (AC-7).
          console.log(`  ⏭️  ${link.slug}: REFERENCES derives from published b-tag — firmware-community stub skipped`);
        } else if (!present) {
          console.log(`  ⏭️  ${link.slug}: community Header ${link.to} not present yet — REFERENCES deferred (graceful)`);
        } else {
          await writeCypherTx(
            `MATCH (a:NostrEvent|TapestryNode {uuid:$from}), (b:NostrEvent|TapestryNode {uuid:$to})
             MERGE (a)-[r:REFERENCES]->(b)
             SET r.source = 'firmware-community'`,
            { from: link.from, to: link.to }
          );
          console.log(`  ✅ ${link.slug}: REFERENCES {source:firmware-community} → ${link.to}`);
        }
      } catch (err) {
        recordWriteOutcome(postErrors, postUnconfirmed, 'community-references-edge', link.slug, err);
      }

      // (2) Superset → IS_A_SUPERSET_OF (story #11 / ADR 0008)
      if (!link.supersetTo) continue;
      try {
        const foundS = await runCypherApi(
          `MATCH (b:NostrEvent|TapestryNode {uuid:$to}) RETURN count(b) AS cnt`,
          { to: link.supersetTo }
        );
        const presentS = ((foundS && foundS.data) || [])[0]?.cnt || 0;
        if (!presentS) {
          console.log(`  ⏭️  ${link.slug}: community Superset ${link.supersetTo} not present yet — IS_A_SUPERSET_OF deferred (graceful)`);
          continue;
        }
        await writeCypherTx(
          `MATCH (a:NostrEvent|TapestryNode {uuid:$from}), (b:NostrEvent|TapestryNode {uuid:$to})
           MERGE (a)-[:IS_A_SUPERSET_OF]->(b)`,
          { from: link.supersetFrom, to: link.supersetTo }
        );
        console.log(`  ✅ ${link.slug}: IS_A_SUPERSET_OF → ${link.supersetTo}`);
      } catch (err) {
        recordWriteOutcome(postErrors, postUnconfirmed, 'community-superset-edge', link.slug, err);
      }
    }
  }

  const incomplete = countIncomplete(p1Result, p2Result, { errors: postErrors, unconfirmed: postUnconfirmed });

  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log(incomplete
    ? '║              FIRMWARE INSTALL NOT COMPLETE               ║'
    : '║              FIRMWARE INSTALL COMPLETE ✨               ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');

  if (p1Result) {
    console.log(`  Pass 1: ${Object.keys(p1Result.results).length} concepts, ${p1Result.errors.length} errors${p1Result.unconfirmed ? `, ${p1Result.unconfirmed.length} unconfirmed` : ''}`);
  }
  if (p2Result) {
    console.log(`  Pass 2: ${p2Result.updated.length} enriched, ${p2Result.skipped.length} skipped, ${p2Result.errors.length} errors`);
  }
  if (p3Result) {
    console.log(`  Pass 3: ${p3Result.derived} derived, ${p3Result.enumerationsApplied} enumerations, ${p3Result.implicitWired} implicit elements`);
  }
  if (postErrors.length || postUnconfirmed.length) {
    console.log(`  Community references: ${postErrors.length} errors, ${postUnconfirmed.length} unconfirmed`);
  }
  if (incomplete) {
    console.log(`  ${incomplete.failed} failed, ${incomplete.unconfirmed} not confirmed: each step is named above. Running the firmware install again is safe.`);
  }

  console.log('');

  const out = { pass1: p1Result, pass2: p2Result, pass3: p3Result };
  if (postErrors.length || postUnconfirmed.length) {
    out.communityReferences = {
      ...(postErrors.length ? { errors: postErrors } : {}),
      ...(postUnconfirmed.length ? { unconfirmed: postUnconfirmed } : {}),
    };
  }
  if (incomplete) out.incomplete = incomplete;
  return out;
}

// ── Express handler ──────────────────────────────────────────

/**
 * Create an internal API bridge that calls Express route handlers directly,
 * avoiding self-referencing HTTP calls that deadlock the single-threaded server.
 */
function createInternalBridge(app) {
  // One install calls these routes for each thing it makes: they share one read of the current installed-firmware list
  // (src/lib/routeFirmware.js's loadFirst).
  const firmwareLoad = {};
  function callRoute(method, endpoint, bodyOrParams) {
    return new Promise((resolve, reject) => {
      const url = new URL(endpoint, 'http://localhost');
      if (method === 'GET' && bodyOrParams) {
        for (const [k, v] of Object.entries(bodyOrParams)) {
          url.searchParams.set(k, v);
        }
      }

      const req = {
        method: method.toUpperCase(),
        url: url.pathname + url.search,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        params: {},
        body: method === 'POST' ? bodyOrParams : {},
        // No proxy-forwarding header here: this is an in-process trusted call,
        // not a proxied request. Its absence makes it honestly direct-local so
        // the auth middleware stamps req.localTrusted. (ADR security-auth-exposure/0001.)
        headers: { 'content-type': 'application/json' },
        get: (h) => {
          const key = h.toLowerCase();
          if (key === 'content-type') return 'application/json';
          return undefined;
        },
        connection: { remoteAddress: '127.0.0.1' },
        socket: { remoteAddress: '127.0.0.1' },
        ip: '127.0.0.1',
        session: {},
        firmwareLoad,
      };

      const unmark = firmwareLock.markInstallRequest(req);
      let settled = false;
      const doneResolve = (data) => {
        if (settled) return;
        settled = true;
        unmark();
        resolve(data);
      };
      const doneReject = (err) => {
        if (settled) return;
        settled = true;
        unmark();
        reject(err);
      };

      const res = {
        statusCode: 200,
        _headers: {},
        status(code) { this.statusCode = code; return this; },
        json(data) { doneResolve(data); return this; },
        send(data) { doneResolve(data); return this; },
        set(k, v) { this._headers[k] = v; return this; },
        setHeader(k, v) { this._headers[k] = v; },
        getHeader(k) { return this._headers[k]; },
      };

      try {
        app.handle(req, res, (err) => {
          if (err) doneReject(err);
          else doneReject(new Error(`No handler found for ${method} ${endpoint}`));
        });
      } catch (syncErr) {
        doneReject(syncErr);
      }
    });
  }

  return {
    get: (endpoint, params) => callRoute('GET', endpoint, params),
    post: (endpoint, body) => callRoute('POST', endpoint, body),
  };
}

async function handleFirmwareInstall(req, res) {
  try {
    const { pass1 = true, pass2 = true, dryRun = false } = req.body || {};

    // Scope the internal bridge to this install's async context so concurrent installs stay isolated
    const result = req.app
      ? await bridgeStore.run(createInternalBridge(req.app), () => install({ pass1, pass2, dryRun }))
      : await install({ pass1, pass2, dryRun });

    res.json({ success: true, ...result });
  } catch (err) {
    console.error('[firmware-install]', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

// ── CLI entry point ──────────────────────────────────────────

if (require.main === module) {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const pass1Only = args.includes('--pass1');
  const pass2Only = args.includes('--pass2');

  if (!dryRun && require('../api/firmware-safety').isFirmwareSafetyOn()) {
    console.error(
      'Cannot run src/firmware/install.js directly while firmware safety is on: calls from another process cannot carry the server\'s internal install mark. Use POST /api/firmware/install or lifecycle seed-firmware instead, or turn firmware safety off as the owner.',
    );
    process.exit(1);
  }

  const opts = {
    dryRun,
    pass1: pass2Only ? false : true,
    pass2: pass1Only ? false : true,
  };

  install(opts).then(({ incomplete }) => {
    if (incomplete) {
      console.error(`The firmware install is not complete: ${incomplete.failed} failed, ${incomplete.unconfirmed} not confirmed. Running the firmware install again is safe.`);
    }
    process.exit(incomplete ? 1 : 0);
  }).catch(err => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { install, pass1_bootstrap, pass2_enrich, pass_communityReferences, handleFirmwareInstall };
module.exports.NOT_ON_V2 = NOT_ON_V2;
