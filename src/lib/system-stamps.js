'use strict';
/**
 * System-written timestamp fields in node JSON tags (ADR graph-operations-first-slice/0008, Amendment 3).
 *
 * One list shared by the writers that stamp dates/times into a node's `json` tag and by `graph search`
 * (`src/operations/catalog/graph/_search.js`), which skips bare-number matches on these exact `<section>.<field>` paths
 * so system stamps do not bury real matches. Leaf key names alone are never matched: author-written date fields under
 * any key name (`created`, `updated`, `timestamp`, `at`, `happenedOn` in another section, etc.) stay findable.
 *
 * Only fields that the instance always stamps automatically (never caller-supplied) belong here:
 *   - `tapestryOwnerGoal.capturedOn` is left out because `createChildGoal` stores a caller-supplied capture date there.
 *   - `restoreDrill.exportTakenOn` is left out because callers supply the export date.
 *   - `installedFirmware.at` is written by `src/operations/catalog/lifecycle/_seed.js` (a protected firmware path kept
 *     untouched here; verified in `test/operations/graph/search.test.js` against `SYSTEM_STAMPS.INSTALLED_FIRMWARE_AT`).
 *
 * Pure and frozen; opens nothing at load (ADR graph-operations-foundation/0001 Decision 10).
 */

const entry = (section, field) => Object.freeze({ section, field, path: `${section}.${field}` });

const SYSTEM_STAMPS = Object.freeze({
  INSTALLED_FIRMWARE_AT: entry('installedFirmware', 'at'),
  EXTERNAL_RESOURCE_NOTED_ON: entry('externalResource', 'notedOn'),
  EXTERNAL_RESOURCE_LAST_VERIFIED: entry('externalResource', 'lastVerified'),
  WORK_RECORD_HAPPENED_ON: entry('workRecord', 'happenedOn'),
  PROPOSAL_HAPPENED_ON: entry('proposal', 'happenedOn'),
  PRIORITY_SIGNAL_JUDGED_ON: entry('prioritySignal', 'judgedOn'),
  RESTORE_DRILL_DRILLED_ON: entry('restoreDrill', 'drilledOn'),
  ADOPTION_DISPOSITION_DECIDED_ON: entry('adoptionDisposition', 'decidedOn'),
  TRUSTED_DICTIONARY_SNAPSHOT_COMPUTED_AT: entry('trustedDictionarySnapshot', 'computedAt'),
});

const SYSTEM_STAMP_LIST = Object.freeze(Object.values(SYSTEM_STAMPS).map((s) => s.path));
const SYSTEM_STAMP_PATHS = Object.freeze(new Set(SYSTEM_STAMP_LIST));

/** Whether `field` (in `_search.js`'s `<section>.<field>` form) is an exact system-written timestamp path. */
function isSystemStampPath(field) {
  return typeof field === 'string' && SYSTEM_STAMP_PATHS.has(field);
}

module.exports = {
  SYSTEM_STAMPS,
  SYSTEM_STAMP_LIST,
  SYSTEM_STAMP_PATHS,
  isSystemStampPath,
};
