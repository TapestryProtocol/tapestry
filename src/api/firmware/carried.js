'use strict';
/**
 * What the instance carries of the firmware's files, for the firmware routes (story graph-operations-first-slice #96,
 * ADR graph-operations-first-slice/0096 Decision 5): the one file those routes read the carried folder through. What
 * is installed comes from the graph, through src/lib/installedFirmware.js; this says only what files are here.
 *
 *   carried({ activeDir, versionsDir } = {}) → { version, versions, activeDir }
 *     version     the `version` of manifest.json in the active folder, or null when there is none to read
 *     versions    one entry per folder of the versions folder that holds a manifest.json, in name order:
 *                 { dir, version, date, description, conceptCount, relationshipTypeCount, elementCategories }, or
 *                 { dir, error } when that manifest doesn't parse; [] when there is no versions folder
 *     activeDir   the name of the version folder the active folder links to, or null when it is not a link
 *
 *   carriedEnumerations({ activeDir } = {}) → the `enumerations` object of the active folder's manifest.json, or {} when
 *     there is no manifest, it doesn't parse, or the section is absent or isn't an object (story
 *     graph-operations-first-slice #112, ADR graph-operations-first-slice/0112 Decision 5). It holds the
 *     enforce-wordType-conditionals switches apply-enumerations reads: an instruction to today's install, with no home in
 *     the graph yet.
 *
 * The active folder is TAPESTRY_FIRMWARE_DIR when it is set, read at each call, else the checkout's firmware/active,
 * and the versions folder is then the checkout's firmware/versions. With TAPESTRY_FIRMWARE_DIR set there is no versions
 * folder: the folder it names is one firmware, not a list of them. It reads with fs alone, never through the files
 * module (src/api/normalize/firmware.js), and never throws for a folder or file that isn't there. It goes when the
 * repository stops carrying firmware/.
 */

const fs = require('fs');
const path = require('path');

const ACTIVE = path.resolve(__dirname, '../../../firmware/active');
const VERSIONS = path.resolve(__dirname, '../../../firmware/versions');

/** The folders to read when the caller names none. */
function defaults() {
  const dir = process.env.TAPESTRY_FIRMWARE_DIR;
  return dir ? { activeDir: path.resolve(dir), versionsDir: null } : { activeDir: ACTIVE, versionsDir: VERSIONS };
}

/** A folder's manifest.json, parsed → { manifest } | { error } | null when there is none. */
function manifestIn(dir) {
  const file = path.join(dir, 'manifest.json');
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return null; }
  try { return { manifest: JSON.parse(text) }; } catch (e) { return { error: e.message }; }
}

function versionsIn(versionsDir) {
  if (!versionsDir) return [];
  let dirs;
  try {
    dirs = fs.readdirSync(versionsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  } catch {
    return [];
  }
  const out = [];
  for (const dir of dirs) {
    const m = manifestIn(path.join(versionsDir, dir));
    if (!m) continue;
    if (m.error || !m.manifest || typeof m.manifest !== 'object') {
      out.push({ dir, error: m.error || 'its manifest.json is not a JSON object' });
      continue;
    }
    const manifest = m.manifest;
    out.push({
      dir,
      version: manifest.version,
      date: manifest.date,
      description: manifest.description || '',
      conceptCount: (manifest.concepts || []).length,
      relationshipTypeCount: (manifest.relationshipTypes || []).length,
      elementCategories: Object.keys(manifest.elements || {}),
    });
  }
  return out;
}

function carried({ activeDir, versionsDir } = {}) {
  const d = defaults();
  const active = activeDir === undefined ? d.activeDir : activeDir;
  const versions = versionsDir === undefined ? d.versionsDir : versionsDir;
  const m = active ? manifestIn(active) : null;
  const version = m && m.manifest && typeof m.manifest.version === 'string' ? m.manifest.version : null;
  let linked = null;
  try { linked = active ? path.basename(fs.readlinkSync(active)) : null; } catch { linked = null; }
  return { version, versions: versionsIn(versions), activeDir: linked };
}

function carriedEnumerations({ activeDir } = {}) {
  const active = activeDir === undefined ? defaults().activeDir : activeDir;
  const m = active ? manifestIn(active) : null;
  const e = m && m.manifest && typeof m.manifest === 'object' ? m.manifest.enumerations : null;
  return e && typeof e === 'object' && !Array.isArray(e) ? e : {};
}

/**
 * The carried firmware's word JSON Schema (`concepts/word/json-schema.json`), parsed as JSON, or null when no
 * firmware folder is carried or the file is absent or invalid (story tapestry-explorer-read #8).
 */
function carriedWordSchema({ activeDir } = {}) {
  const active = activeDir === undefined ? defaults().activeDir : activeDir;
  if (!active) return null;
  const file = path.join(active, 'concepts', 'word', 'json-schema.json');
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

module.exports = { carried, carriedEnumerations, carriedWordSchema };
