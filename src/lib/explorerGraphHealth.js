'use strict';
/**
 * The whole graph's Health Audit "Overview" as rows and words (stories graph-health-overview #1 and #3; ADRs
 * graph-health-overview/0001 Decision 3 and graph-health-overview/0003 Decisions 2 and 3). Each check's own module judges
 * and counts; this one says what the Overview shows of it.
 *
 *   overviewOf({ schemas, nodes }, WORDS) → { line, rows }
 *     schemas  { state, audit }: the read's state, 'reading', 'in' or 'failed', and explorerJsonSchemas.js's auditOf answer,
 *              or null while there is none
 *     nodes    { state, status, words }: the first read's state, explorerNodeStatus.js's statusOf answer or null, and how
 *              far validation is, 'checking', 'in' or 'failed'
 *     line     how many checks don't pass or couldn't be checked, or "Checking…" until each has ended. Reduction, and a
 *              check with nothing to check, are not counted
 *     rows     the five checks in order, each { id, label, state, mark, line, links }. state: 'reading' or 'failed', with
 *              nothing to show yet; 'checking' or 'stopped', for validation; or 'in'. A link is { words, part, choice }: the
 *              sub-tab, and a choice of its table, or null for the whole table
 *
 * Pure CJS; WORDS comes in. It changes nothing it is given. Imported by the browser through the
 * `@tapestry/explorerGraphHealth` alias in ui/vite.config.js.
 */

const { fill } = require('./explorerWords');

/** The choices of the JSON Schemas' table that name no problem. */
const FINE = ['all', 'match'];
/** The choices of Node Status's table that each of its checks links. */
const CHOICES = { orphans: ['orphan'], validation: ['fails', 'unchecked'], uniqueness: ['key'], reduction: ['reduced'] };
const VALIDATION = { checking: 'checking', failed: 'stopped', in: 'in' };

const number = (n) => n.toLocaleString('en-US');
const linksTo = (part, choices) => choices.map((c) => ({ words: c.template.replace('{n}', number(c.count)), part, choice: c.key }));

function schemasRow({ state, audit }, WORDS) {
  const row = { id: 'jsonSchemas', label: WORDS.HA2[2], state, mark: null, line: null, links: [] };
  if (state !== 'in') return row;
  return {
    ...row,
    mark: audit.mark,
    line: audit.rows.length ? audit.summary : WORDS.HA37,
    links: [...linksTo('json-schemas', audit.choices.filter((c) => !FINE.includes(c.key))), { words: WORDS.HA38, part: 'json-schemas', choice: null }],
  };
}

function nodeRow(id, label, { state, status, words }) {
  if (state !== 'in') return { id, label, state, mark: null, line: null, links: [] };
  const { mark, line } = status.checks.find((c) => c.id === id);
  const at = id === 'validation' ? VALIDATION[words] : 'in';
  return { id, label, state: at, mark, line, links: at === 'in' ? linksTo('node-status', status.choices.filter((c) => CHOICES[id].includes(c.key))) : [] };
}

/** What a row that has ended counts as: its mark, 'unchecked' when it has none for want of an answer, or null for not at all. */
function countsAs(row, nodes) {
  if (row.id === 'reduction') return null;
  if (row.state !== 'in') return 'unchecked';
  if (row.id === 'validation' && nodes.status.checks.some((c) => c.short)) return 'unchecked';
  return row.mark;
}

function lineOf(rows, nodes, WORDS) {
  if (rows.some((r) => r.state === 'reading' || r.state === 'checking')) return WORDS.X104[0];
  const counted = rows.map((r) => countsAs(r, nodes)).filter(Boolean);
  const [m, n, cant] = [counted.length, counted.filter((x) => x === 'fails').length, counted.filter((x) => x === 'unchecked').length];
  const [all, several, one, short] = WORDS.HA56;
  if (!n && !cant) return fill(all, { m });
  return [...(n ? [fill(n === 1 ? one : several, { n, m })] : []), ...(cant ? [fill(short, { n: cant })] : [])].join(' ');
}

function overviewOf({ schemas, nodes }, WORDS) {
  const [, orphans, , validation, uniqueness, reduction] = WORDS.HA14;
  const rows = [
    nodeRow('orphans', orphans, nodes),
    nodeRow('validation', validation, nodes),
    nodeRow('uniqueness', uniqueness, nodes),
    schemasRow(schemas, WORDS),
    nodeRow('reduction', reduction, nodes),
  ];
  return { line: lineOf(rows, nodes, WORDS), rows };
}

module.exports = { overviewOf };
