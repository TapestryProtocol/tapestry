/**
 * The firmware's files (story graph-operations-first-slice #120, ADR graph-operations-first-slice/0120 Decision 3).
 *
 * Reads the firmware folder, firmware/active/ or TAPESTRY_FIRMWARE_DIR, for today's install (src/firmware/install.js
 * and src/firmware/element-sync.js), the rules generator (src/firmware/graph-rules.js) and seed-firmware's source
 * (src/operations/catalog/lifecycle/seed-firmware.js). Every other reader takes the installed firmware from the graph,
 * through src/lib/installedFirmware.js. test/operations/firmware-files-readers.test.js holds the list of files that may
 * require this module, and holds each of its six exports to a caller on that list.
 */

const fs = require('fs');
const path = require('path');

// ── Locate firmware directory ────────────────────────────────
// TAPESTRY_FIRMWARE_DIR, read once when the module loads, names another folder; no deployment sets it, and a suite
// does, so that the whole control panel reads the firmware it is given (story graph-operations-first-slice #37, ADR
// graph-operations-first-slice/0037 Decision 3).

const FIRMWARE_DIR = process.env.TAPESTRY_FIRMWARE_DIR
  ? path.resolve(process.env.TAPESTRY_FIRMWARE_DIR)
  : path.resolve(__dirname, '../../../firmware/active');

let _manifest = null;
let _relationshipTypes = null;
let _aliasToCanonical = null;
let _canonicalToAlias = null;

function firmwareDir() {
  return FIRMWARE_DIR;
}

function getManifest() {
  if (!_manifest) {
    const manifestPath = path.join(FIRMWARE_DIR, 'manifest.json');
    if (!fs.existsSync(manifestPath)) {
      throw new Error(`Firmware manifest not found at ${manifestPath}. Is firmware/active symlinked?`);
    }
    _manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  }
  return _manifest;
}

// ── Relationship Types ───────────────────────────────────────

function loadRelationshipTypes() {
  if (_relationshipTypes) return _relationshipTypes;

  const manifest = getManifest();
  _relationshipTypes = {};
  _aliasToCanonical = {};
  _canonicalToAlias = {};

  for (const entry of manifest.relationshipTypes) {
    const filePath = path.join(FIRMWARE_DIR, entry.file);
    if (!fs.existsSync(filePath)) {
      console.warn(`[firmware] Missing relationship type file: ${entry.file}`);
      continue;
    }
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const rt = data.relationshipType;
    _relationshipTypes[rt.slug] = data;
    _canonicalToAlias[rt.slug] = rt.alias;
    _aliasToCanonical[rt.alias] = rt.slug;
  }

  return _relationshipTypes;
}

/**
 * Get the Neo4j alias for a canonical relationship type slug.
 * e.g., 'CLASS_THREAD_INITIATION' → 'IS_THE_CONCEPT_FOR'
 */
function relAlias(canonicalSlug) {
  loadRelationshipTypes();
  const alias = _canonicalToAlias[canonicalSlug];
  if (!alias) {
    // Fallback: maybe they passed an alias directly (backward compat)
    if (_aliasToCanonical[canonicalSlug]) return canonicalSlug;
    throw new Error(`[firmware] Unknown relationship type: ${canonicalSlug}`);
  }
  return alias;
}

// ── Elements ─────────────────────────────────────────────────

/**
 * Convert a manifest category key (plural) to a firmware concept slug (singular).
 * Handles irregular plurals like "properties" → "property". The install (src/firmware/install.js) and remove-from-concept's
 * firmware check (ADR graph-operations-first-slice/0049 Decision 4) both read the manifest's categories through it.
 */
function categoryToSlug(category) {
  // Exact overrides for irregular plurals
  const overrides = {
    'properties': 'property',
    'sets': 'set',
  };
  if (overrides[category]) return overrides[category];
  // Default: strip trailing 's'
  return category.replace(/s$/, '');
}

// ── TA Pubkey ────────────────────────────────────────────────
// The Tapestry Assistant pubkey is needed to compute deterministic concept UUIDs.
// Read from environment, brainstorm.conf, or secure storage.

let _taPubkey = null;

function getTAPubkey() {
  if (_taPubkey) return _taPubkey;
  const { getOwnerAssistantPubkey } = require('../../utils/assistantKeys');
  _taPubkey = getOwnerAssistantPubkey();
  if (!_taPubkey) {
    console.warn('[firmware] Could not determine TA pubkey — conceptUuid() will return null');
  }
  return _taPubkey;
}

// ── Concept UUIDs (computed from TA pubkey + slug) ───────────
// With deterministic d-tags, concept UUIDs are: 39998:<pubkey>:<slug>
// No need for defaults.json concept UUID mapping.

/**
 * Get the a-tag UUID for a firmware concept by slug.
 * e.g., conceptUuid('superset') → '39998:11f23fe4...:superset'
 */
function conceptUuid(slug) {
  const pubkey = getTAPubkey();
  if (!pubkey) return null;

  // Verify slug is a known firmware concept
  const manifest = getManifest();
  const entry = manifest.concepts.find(c => c.slug === slug);
  if (!entry) return null;

  return `39998:${pubkey}:${slug}`;
}

module.exports = {
  firmwareDir,
  getManifest,
  getTAPubkey,
  relAlias,
  categoryToSlug,
  conceptUuid,
};
