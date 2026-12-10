/**
 * The Explorer's Concepts table: its states, the merge of counts onto its rows, and a count's text (story
 * tapestry-explorer-read/1, ADR tapestry-explorer-read/0001 Decision 2 and Implementation notes).
 *
 * The table reads in two parts. The names read is reading, failed, empty or in. The counts read starts once the names
 * are in, and is pending, failed or in. Each counts page merges onto the rows by tapestryKey.
 *
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerConcepts` alias in ui/vite.config.js.
 */

'use strict';

const NAMES = { reading: 'reading', failed: 'failed', empty: 'empty', in: 'in' };
const COUNTS = { pending: 'pending', failed: 'failed', in: 'in' };

// The state the names read ends in once its last page answers.
function namesDone(rows) {
  return rows.length ? NAMES.in : NAMES.empty;
}

// What a row's count cells show. A row that holds its counts shows them. Otherwise each cell holds a still bar while
// the counts read is pending, and reads X40 once that read failed or ended without the row.
function cellState(row, counts) {
  if (row.counts) return COUNTS.in;
  return counts === COUNTS.pending ? COUNTS.pending : COUNTS.failed;
}

// Whether the strip X43 "the counts" stands over the table: some row reads X40.
function stripShows(rows, counts) {
  return rows.some((row) => cellState(row, counts) === COUNTS.failed);
}

// A count as the table shows it: thousands take a comma, and 0 is "0".
function countText(n) {
  return n.toLocaleString('en-US');
}

// A new array in the order and length of `rows`. A row whose tapestryKey an answer row holds gets that row's counts.
// Every other row comes back as it was, so merging page after page keeps every page's counts.
function mergeCounts(rows, answerRows) {
  const byKey = new Map(answerRows.map((a) => [a.tapestryKey, a.counts]));
  return rows.map((row) => (byKey.has(row.tapestryKey) ? { ...row, counts: byKey.get(row.tapestryKey) } : row));
}

module.exports = { NAMES, COUNTS, namesDone, cellState, stripShows, countText, mergeCounts };
