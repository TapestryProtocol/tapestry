'use strict';
/**
 * System-written timestamp fields in node JSON tags and writer-generated dated names/slugs
 * (ADR graph-operations-first-slice/0008, Amendment 3).
 *
 * Shared by `graph search` (`src/operations/catalog/graph/_search.js`), the normalize writers and `restore-brain`
 * (`src/api/normalize/index.js`), and the trusted-dictionary / adoption reader (`src/api/adoption/index.js`).
 *
 * Inclusion criterion: a field belongs here when its date/time value was chosen by an instance when it wrote the
 * record, or carried verbatim from such a record by `POST /api/normalize/restore-brain` (`mintRestoredElement`).
 * A bare-number (all-digit) word in `graph search` skips a listed path ONLY when the node belongs to this instance's
 * own system concept for that kind of record (its `z` tag is `39998:<ta>:<conceptSlug>`). An author's own concept
 * that happens to share a section key and field name (for example `proposal.happenedOn` under `39998:<ta>:proposal`)
 * is untouched.
 *
 * For the three kinds whose writers also embed the system stamp in the node's own name and slug (`restoreDrill`,
 * `adoptionDisposition`, `trustedDictionarySnapshot`), the exact builder functions live here and `nameStampSpan`
 * derives the stamped character range strictly from the node's own stamp value and writer format — never by guessing
 * a date pattern on arbitrary node names.
 *
 * Explicitly left searchable:
 *   - `tapestryOwnerGoal.capturedOn`: callers supply it directly in `createChildGoal` (though `noteGoalIdea` stamps
 *     today's date and `updateGoal` backfills legacy goals from `created_at`, so those goals still match a year/date).
 *   - `restoreDrill.exportTakenOn`: caller-supplied export date.
 *
 * Scope note on readers and firmware:
 *   - `src/operations/catalog/lifecycle/_seed.js` writes `installedFirmware.at` under `39998:<ta>:graph` (protected
 *     firmware path kept untouched here; pinned against `SYSTEM_STAMPS.INSTALLED_FIRMWARE_AT` in `search.test.js` SR38).
 *   - `src/lib/brain/{resources,work-records,proposals,signals}.js`, `src/lib/adoptionQueue.js`, and
 *     `src/api/brain/index.js` keep literal section/field names under their own zero-require / pinned-import-surface
 *     ADRs; SR38 verifies dynamically that every one of those readers agrees with `SYSTEM_STAMPS`. Do not rename a
 *     section or field here without updating those pure cores as well.
 *
 * Pure and frozen; opens nothing at load (ADR graph-operations-foundation/0001 Decision 10).
 */

const entry = (section, field, conceptSlug, { nameHasDate = false } = {}) => Object.freeze({
  section,
  field,
  path: `${section}.${field}`,
  conceptSlug,
  nameHasDate,
});

const SYSTEM_STAMPS = Object.freeze({
  INSTALLED_FIRMWARE_AT: entry('installedFirmware', 'at', 'graph'),
  EXTERNAL_RESOURCE_NOTED_ON: entry('externalResource', 'notedOn', 'tapestry-external-resource'),
  EXTERNAL_RESOURCE_LAST_VERIFIED: entry('externalResource', 'lastVerified', 'tapestry-external-resource'),
  WORK_RECORD_HAPPENED_ON: entry('workRecord', 'happenedOn', 'tapestry-work-record'),
  PROPOSAL_HAPPENED_ON: entry('proposal', 'happenedOn', 'tapestry-proposal'),
  PRIORITY_SIGNAL_JUDGED_ON: entry('prioritySignal', 'judgedOn', 'tapestry-priority-signal'),
  RESTORE_DRILL_DRILLED_ON: entry('restoreDrill', 'drilledOn', 'tapestry-restore-drill', { nameHasDate: true }),
  ADOPTION_DISPOSITION_DECIDED_ON: entry('adoptionDisposition', 'decidedOn', 'adoption-disposition', { nameHasDate: true }),
  TRUSTED_DICTIONARY_SNAPSHOT_COMPUTED_AT: entry('trustedDictionarySnapshot', 'computedAt', 'trusted-dictionary-snapshot', { nameHasDate: true }),
});

const ENTRIES = Object.freeze(Object.values(SYSTEM_STAMPS));
const SYSTEM_STAMP_LIST = Object.freeze(ENTRIES.map((s) => s.path));
const SYSTEM_STAMP_PATHS = Object.freeze(new Set(SYSTEM_STAMP_LIST));
const BY_PATH = new Map(ENTRIES.map((s) => [s.path, s]));

/** The instance-local concept header address (`39998:<ta>:<conceptSlug>`) for a system stamp entry, or null without `ta`. */
function conceptHeaderOf(stamp, ta) {
  if (!stamp || typeof stamp.conceptSlug !== 'string' || typeof ta !== 'string' || !ta) return null;
  return `39998:${ta}:${stamp.conceptSlug}`;
}

/** Whether `field` (in `_search.js`'s `<section>.<field>` form) is an exact listed system-stamp path. */
function isSystemStampPath(field) {
  return typeof field === 'string' && SYSTEM_STAMP_PATHS.has(field);
}

/**
 * The matching system-stamp entry when `field` is an exact listed path AND the node carries this instance's own
 * concept header in `zTags`; null otherwise.
 */
function systemStampFor(field, zTags, ta) {
  if (typeof field !== 'string' || typeof ta !== 'string' || !ta || !Array.isArray(zTags) || !zTags.length) return null;
  const stamp = BY_PATH.get(field);
  if (!stamp) return null;
  return zTags.includes(conceptHeaderOf(stamp, ta)) ? stamp : null;
}

// ── Shared name & slug builders for the three dated-name system concepts ──

/** UTC display stamp (`YYYY-MM-DD HH:MM:SS`) embedded in adoption-disposition and dictionary-snapshot names. */
function formatDisplayStamp(date) {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

/** Restore drill display name (`restore drill <YYYY-MM-DD>`). */
function formatRestoreDrillName(drilledOn) {
  return `restore drill ${drilledOn}`;
}

/** Adoption disposition display name (`adoption: <targetDTag> — <disposition> <YYYY-MM-DD HH:MM:SS>`). */
function formatAdoptionDispositionName(targetDTag, disposition, now) {
  return `adoption: ${targetDTag} — ${disposition} ${formatDisplayStamp(now)}`;
}

/** Adoption disposition slug (`adoption-<targetDTag>-<disposition>-<epochMs>`, lowercased kebab). */
function formatAdoptionDispositionSlug(targetDTag, disposition, now) {
  return `adoption-${targetDTag}-${disposition}-${now.getTime()}`
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

/** Trusted dictionary snapshot display name (`dictionary <YYYY-MM-DD HH:MM:SS> — <n> concept(s)`). */
function formatTrustedDictionarySnapshotName(computedAt, memberCount) {
  const stamp = computedAt.slice(0, 19).replace('T', ' ');
  return `dictionary ${stamp} — ${memberCount} concept${memberCount === 1 ? '' : 's'}`;
}

/** Trusted dictionary snapshot slug (`trusted-dictionary-<epochMs>`). */
function formatTrustedDictionarySnapshotSlug(now) {
  return `trusted-dictionary-${now.getTime()}`;
}

const DISPLAY_TIME_TAIL = /^ \d{2}:\d{2}:\d{2}$/;

/**
 * Exact `[start, end)` character span of the system-written stamp inside `name`, `<section>.name`, or `<section>.slug`
 * for the three dated-name system concepts, derived strictly from the node's own stamp value and the writer format
 * above (never by guessing a pattern on arbitrary names). Returns null when the node does not belong to that system
 * concept (by `zTags` + `ta`) or `text` does not match the writer's exact structure for that stamp value.
 */
function nameStampSpan(json, field, text, zTags, ta) {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
  if (typeof field !== 'string' || typeof text !== 'string' || typeof ta !== 'string' || !ta) return null;
  if (!Array.isArray(zTags) || !zTags.length) return null;

  // 1. Restore drill (`tapestry-restore-drill`): `restore drill <drilledOn>` / `restore-drill-<drilledOn>-<nonce>`.
  const drill = SYSTEM_STAMPS.RESTORE_DRILL_DRILLED_ON;
  if (zTags.includes(conceptHeaderOf(drill, ta))) {
    const sec = json[drill.section];
    const d = sec && typeof sec === 'object' && typeof sec[drill.field] === 'string' ? sec[drill.field] : '';
    if (d) {
      if (field === 'name' || field === `${drill.section}.name`) {
        const expected = formatRestoreDrillName(d);
        if (text === expected) return { start: 'restore drill '.length, end: text.length };
      } else if (field === `${drill.section}.slug`) {
        const prefix = 'restore-drill-';
        const dl = d.toLowerCase();
        if (text.startsWith(`${prefix}${dl}-`)) return { start: prefix.length, end: prefix.length + dl.length };
      }
    }
  }

  // 2. Adoption disposition (`adoption-disposition`):
  //    `adoption: <targetDTag> — <disposition> <decidedOn>` (plus an optional UTC time of day) / `adoption-<slug>-<disposition>-<epochMs>`.
  const disp = SYSTEM_STAMPS.ADOPTION_DISPOSITION_DECIDED_ON;
  if (zTags.includes(conceptHeaderOf(disp, ta))) {
    const sec = json[disp.section];
    const d = sec && typeof sec === 'object' && typeof sec[disp.field] === 'string' ? sec[disp.field] : '';
    if (d && typeof sec.target === 'string' && typeof sec.disposition === 'string') {
      const targetDTag = sec.target.split(':').slice(2).join(':');
      if (field === 'name' || field === `${disp.section}.name`) {
        const prefix = `adoption: ${targetDTag} — ${sec.disposition} `;
        if (text.startsWith(prefix + d)) {
          const rest = text.slice(prefix.length + d.length);
          if (rest === '' || DISPLAY_TIME_TAIL.test(rest)) return { start: prefix.length, end: text.length };
        }
      } else if (field === `${disp.section}.slug`) {
        const slugPrefix = `adoption-${targetDTag}-${sec.disposition}-`
          .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-/, '');
        if (text.startsWith(slugPrefix)) {
          const tail = text.slice(slugPrefix.length);
          if (/^\d+$/.test(tail)) {
            const dt = new Date(Number(tail));
            if (!Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === d) {
              return { start: slugPrefix.length, end: text.length };
            }
          }
        }
      }
    }
  }

  // 3. Trusted dictionary snapshot (`trusted-dictionary-snapshot`):
  //    `dictionary <YYYY-MM-DD HH:MM:SS> — <n> concept(s)` / `trusted-dictionary-<epochMs>`.
  const snap = SYSTEM_STAMPS.TRUSTED_DICTIONARY_SNAPSHOT_COMPUTED_AT;
  if (zTags.includes(conceptHeaderOf(snap, ta))) {
    const sec = json[snap.section];
    const c = sec && typeof sec === 'object' && typeof sec[snap.field] === 'string' ? sec[snap.field] : '';
    if (c) {
      if (field === 'name' || field === `${snap.section}.name`) {
        const display = c.slice(0, 19).replace('T', ' ');
        const prefix = 'dictionary ';
        if (display.length === 19 && text.startsWith(`${prefix}${display} — `)) {
          return { start: prefix.length, end: prefix.length + display.length };
        }
      } else if (field === `${snap.section}.slug`) {
        const ms = Date.parse(c);
        const prefix = 'trusted-dictionary-';
        if (Number.isFinite(ms) && text === `${prefix}${ms}`) {
          return { start: prefix.length, end: text.length };
        }
      }
    }
  }

  return null;
}

module.exports = {
  SYSTEM_STAMPS,
  SYSTEM_STAMP_LIST,
  SYSTEM_STAMP_PATHS,
  conceptHeaderOf,
  isSystemStampPath,
  systemStampFor,
  formatDisplayStamp,
  formatRestoreDrillName,
  formatAdoptionDispositionName,
  formatAdoptionDispositionSlug,
  formatTrustedDictionarySnapshotName,
  formatTrustedDictionarySnapshotSlug,
  nameStampSpan,
};
