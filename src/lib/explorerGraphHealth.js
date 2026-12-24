'use strict';
/**
 * The whole graph's Health Audit "Overview" as rows and words (story graph-health-overview #1; ADR
 * graph-health-overview/0001 Decision 3). Each check's own module judges and counts; this one says what the Overview
 * shows of it.
 *
 *   overviewOf(audit, WORDS)  the five checks in order, each { id, label, mark, line, links }. audit is
 *                             explorerJsonSchemas.js's auditOf answer, or null while there is none, when the row
 *                             jsonSchemas has no mark, line or links. A check not built has no mark, "Not built yet" and
 *                             no links. A link is { words, choice }: a choice of the sub-tab's table, or null for the
 *                             whole table.
 *
 * Pure CJS; WORDS comes in. It changes nothing in the audit. Imported by the browser through the
 * `@tapestry/explorerGraphHealth` alias in ui/vite.config.js.
 */

/** The choices that name no problem. */
const FINE = ['all', 'match'];

function jsonSchemasOf(audit, WORDS) {
  if (!audit) return { mark: null, line: null, links: [] };
  const problems = audit.choices.filter((c) => !FINE.includes(c.key));
  return {
    mark: audit.mark,
    line: audit.rows.length ? audit.summary : WORDS.HA37,
    links: [...problems.map((c) => ({ words: c.template.replace('{n}', c.count.toLocaleString('en-US')), choice: c.key })), { words: WORDS.HA38, choice: null }],
  };
}

function overviewOf(audit, WORDS) {
  const [, orphans, , validation, uniqueness, reduction] = WORDS.HA14;
  const later = (id, label) => ({ id, label, mark: null, line: WORDS.HA15, links: [] });
  return [
    later('orphans', orphans),
    later('validation', validation),
    later('uniqueness', uniqueness),
    { id: 'jsonSchemas', label: WORDS.HA2[2], ...jsonSchemasOf(audit, WORDS) },
    later('reduction', reduction),
  ];
}

module.exports = { overviewOf };
