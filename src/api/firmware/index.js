/**
 * Firmware API — endpoints for the Firmware Explorer UI.
 *
 * GET  /api/firmware/manifest            — the installed firmware's version, concepts and relationship types
 * GET  /api/firmware/concept/:slug       — core nodes + raw JSON for a concept
 * GET  /api/firmware/versions            — the firmware versions the instance carries, and what is installed
 * GET  /api/firmware/install-status      — how much of the installed firmware is in Neo4j
 * POST /api/firmware/install             — install firmware (pass1 + pass2)
 *
 * What is installed comes from the graph, through the installed-firmware reader (src/lib/installedFirmware.js); what
 * the instance carries of the firmware's files comes from ./carried.js alone (story graph-operations-first-slice #96,
 * ADR graph-operations-first-slice/0096). Each GET loads the reader before it reads it: these are routes, so
 * callOperation does not load it for them (Decision 3). None of them reads the firmware's files through the files
 * module. POST /api/firmware/install is the install route's (./installRoute.js) when the instance carries firmware files,
 * and a refusal when it carries none (Decision 12).
 */

const { runCypher } = require('../../lib/neo4j-driver');
const { getConceptCoreNodes, coerceJson } = require('../../lib/conceptCoreNodes');
const installedFirmware = require('../../lib/installedFirmware');
const { FIRMWARE_HEADER_LABELS } = require('../../operations/catalog/graph/_concepts');
const { carried } = require('./carried');
const { createReadyHandler } = require('./ready');

/** A read in the form the reader's ensure takes: (cypher, params) → rows. */
const graphRead = (cypher, params) => runCypher(cypher, params);

// The 8 core-node roles + their Neo4j relationships live in the shared read helper (src/lib/conceptCoreNodes.js) —
// the single source of that query, per ADR tapestries/0004.

/** A node's JSON tag value as an object: an lmdb: reference resolved through the store, as conceptCoreNodes does. */
function jsonOf(raw) {
  try {
    return coerceJson(require('../../lib/tapestry-resolve').resolveValue(raw));
  } catch {
    return null;
  }
}

/**
 * GET /api/firmware/manifest: the installed firmware, from the graph (ADR 0096 Decision 8). The version and date are the
 * installed-firmware list's; each concept is named from its header's JSON; the relationship types are the reader's.
 * The graph holds no categories, and the elements, enumerations and sets sections are instructions to an install, so
 * they answer empty; their keys stay so the page reads them without a guard.
 */
async function handleManifest(req, res) {
  try {
    await installedFirmware.ensure(graphRead);
    const list = installedFirmware.concepts();
    const installed = installedFirmware.installed();
    const basis = installedFirmware.basis();
    const problems = installedFirmware.problems();
    const types = installedFirmware.relationshipTypes();
    const HAS_TAG = installedFirmware.relName('HAS_TAG');
    const addresses = list.map((c) => c.address).filter(Boolean);
    const rows = addresses.length ? await graphRead(
      `MATCH (h:${FIRMWARE_HEADER_LABELS}) WHERE h.uuid IN $uuids
       OPTIONAL MATCH (h)-[:${HAS_TAG}]->(t:NostrEventTag {type: 'json'})
       RETURN h.uuid AS uuid, t.value AS json`,
      { uuids: addresses },
    ) : [];
    const headers = new Map();
    for (const r of rows) {
      if (!r || typeof r.uuid !== 'string') continue;
      const json = r.json == null ? null : jsonOf(r.json);
      if (!headers.has(r.uuid) || (!headers.get(r.uuid) && json)) headers.set(r.uuid, json);
    }
    const concepts = list.map((c) => {
      const ch = (headers.get(c.address) || {}).conceptHeader;
      if (ch && typeof ch === 'object') {
        return {
          slug: c.slug,
          categories: [],
          name: ch.oNames?.singular || c.slug,
          plural: ch.oNames?.plural || c.slug + 's',
          pluralSlug: ch.oSlugs?.plural || c.slug + 's',
          description: ch.description || '',
        };
      }
      return { slug: c.slug, categories: [], name: c.slug, plural: c.slug + 's', pluralSlug: c.slug + 's', description: '' };
    });
    const relationshipTypes = Object.entries(types).map(([slug, data]) => {
      const rt = (data && data.relationshipType) || {};
      return {
        slug,
        name: rt.name || slug,
        alias: rt.alias || slug,
        description: data?.word?.description || '',
      };
    });

    res.json({
      success: true,
      version: installed.version || null,
      date: installed.at || null,
      description: '',
      basis,
      problems,
      categories: [],
      concepts,
      relationshipTypes,
      elements: {},
      enumerations: {},
      sets: {},
    });
  } catch (err) {
    res.json({ success: false, error: err.message });
  }
}

/**
 * GET /api/firmware/versions: the firmware versions the instance carries, from ./carried.js (none, and no active
 * folder, when it carries no files), and `installed`, what the installed-firmware list says was installed:
 * { version, at, source }, or null with no list (ADR 0096 Decision 6).
 */
async function handleVersions(req, res) {
  try {
    const { versions, activeDir } = carried();
    await installedFirmware.ensure(graphRead);
    const i = installedFirmware.installed();
    const installed = i.source ? { version: i.version, at: i.at, source: i.source } : null;
    res.json({ success: true, versions, activeDir, installed });
  } catch (err) {
    res.json({ success: false, error: err.message });
  }
}

/**
 * The installed firmware's concepts and how many have a header in the graph (ADR 0096 Decision 2), labelled NostrEvent;
 * with an installed-firmware list (basis 'list'), labelled NostrEvent or TapestryNode, since seed-firmware writes its
 * headers as TapestryNodes (the owner's ruling of 2026-12-10, Decision 4). With no list the count is today's, unchanged.
 * GET /api/ready, GET /api/firmware/install-status and lifecycle status's firmware part stand on it. It loads the
 * reader through `read` (a read over runCypher unless given), and a failed load throws, so no route answers from an
 * older snapshot. A concept with no address (no assistant key) counts as missing.
 *   → { installedCount, totalCount, missing, installed (slugs), activeVersion, concepts ([{ slug, address }]),
 *       installedVersion (the list's, or null), carriedVersion (the carried manifest's, or null), basis }
 * activeVersion is the carried version when files are carried, else the installed version, else null: the value
 * tools/firmware-on-boot.sh reads before it installs, which the ready handler compares with its marker after.
 */
async function readInstallState({ read = graphRead } = {}) {
  await installedFirmware.ensure(read);
  const concepts = installedFirmware.concepts();
  const basis = installedFirmware.basis();
  const installedVersion = installedFirmware.installed().version || null;
  const carriedVersion = carried().version;

  const labels = basis === 'list' ? FIRMWARE_HEADER_LABELS : 'NostrEvent';
  let installedCount = 0;
  const missing = [];
  const installed = [];
  for (const c of concepts) {
    const rows = c.address ? await read(
      `MATCH (h:${labels} {uuid: $uuid}) RETURN h.uuid AS uuid LIMIT 1`,
      { uuid: c.address },
    ) : [];
    if (rows.length > 0) {
      installedCount++;
      installed.push(c.slug);
    } else {
      missing.push(c.slug);
    }
  }

  return {
    installedCount,
    totalCount: concepts.length,
    missing,
    installed,
    activeVersion: carriedVersion || installedVersion || null,
    concepts,
    installedVersion,
    carriedVersion,
    basis,
  };
}

/** GET /api/firmware/install-status: readInstallState's counts, as before, and what was installed and is carried. */
async function handleInstallStatus(req, res) {
  try {
    const { installedCount, totalCount, missing, installed, activeVersion, installedVersion, carriedVersion, basis } = await readInstallState();

    res.json({
      success: true,
      installed: installedCount === totalCount,
      partial: installedCount > 0 && installedCount < totalCount,
      installedCount,
      totalCount,
      missing,
      installedSlugs: installed,
      activeVersion,
      installedVersion,
      carriedVersion,
      basis,
    });
  } catch (err) {
    res.json({ success: false, error: err.message });
  }
}

/**
 * GET /api/firmware/concept/:slug: the concept's header is the node at the address the reader gives it, and its names
 * come from that header's JSON in the graph (ADR 0096 Decision 9).
 */
async function handleConcept(req, res) {
  try {
    const slug = req.params.slug;
    if (!slug) return res.status(400).json({ success: false, error: 'Missing slug' });

    await installedFirmware.ensure(graphRead);
    const address = installedFirmware.conceptAddress(slug);
    if (!address) return res.json({ success: false, error: `"${slug}" is not a firmware concept` });

    // Core nodes + JSON via the shared Neo4j+LMDB read helper (ADR tapestries/0004).
    const { found, nodes } = await getConceptCoreNodes(address);
    if (!found) {
      return res.json({ success: true, slug, name: slug, description: '', installed: false, nodes: {} });
    }

    const ch = (nodes.header && nodes.header.json && nodes.header.json.conceptHeader) || {};
    res.json({
      success: true,
      slug,
      name: ch.oNames?.singular || slug,
      title: ch.oTitles?.singular || slug,
      plural: ch.oNames?.plural || '',
      description: ch.description || '',
      installed: true,
      nodes,
    });
  } catch (err) {
    res.json({ success: false, error: err.message });
  }
}

/** POST /api/firmware/install on an instance that carries no firmware files: nothing to install, and no path named. */
function refuseInstall(req, res) {
  res.status(503).json({ success: false, error: 'This instance carries no firmware files, so there is nothing for POST /api/firmware/install to install.' });
}

function registerFirmwareApiRoutes(app) {
  app.get('/api/firmware/manifest', handleManifest);
  app.get('/api/firmware/versions', handleVersions);
  app.get('/api/firmware/install-status', handleInstallStatus);
  app.get('/api/ready', createReadyHandler(readInstallState));
  app.get('/api/firmware/concept/:slug', handleConcept);
  // The install (src/firmware/install.js, through ./installRoute) reads the firmware's files when it loads, so it is
  // required only when files are carried; with none, the POST refuses and the GETs above still answer (ADR 0096
  // Decision 12). Required here, not when this file loads, so lifecycle status can require readInstallState anywhere.
  const firmwareInstallRoute = carried().version ? require('./installRoute').firmwareInstallRoute : refuseInstall;
  app.post('/api/firmware/install', firmwareInstallRoute);
}

// readInstallState is also lifecycle status's firmware part (ADR graph-operations-foundation/0001 Decision 11).
module.exports = { registerFirmwareApiRoutes, readInstallState };
