/**
 * The Explorer's Concepts table: its states, the merge of counts and placements onto its rows, a count's text, and the
 * words of "Sits under" (story tapestry-explorer-read/1, ADR tapestry-explorer-read/0001 Decision 2 and Implementation
 * notes; story tapestry-explorer-read/2, ADR tapestry-explorer-read/0002 Decisions 3 and 7).
 *
 * The table reads in three parts. The names read is reading, failed, empty or in. The placement read and the counts
 * read start once the names are in, side by side, and each is pending, failed or in. Each page of either merges onto
 * the rows by tapestryKey.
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

// What a row's "Sits under" cell shows, as cellState for the counts: the row's placement, a still bar while the
// placement read is pending, or X40's "Not read" once it failed or ended without the row. The placement read's states
// are the counts read's: pending, failed and in.
function sitsState(row, placement) {
  if (row.placement) return COUNTS.in;
  return placement === COUNTS.pending ? COUNTS.pending : COUNTS.failed;
}

// Whether the strip X43 "the counts" stands over the table: some row reads X40, a count cell "Not counted" or, when
// the placement read's state is given, a "Sits under" cell "Not read".
function stripShows(rows, counts, placement) {
  return rows.some((row) => cellState(row, counts) === COUNTS.failed
    || (placement !== undefined && sitsState(row, placement) === COUNTS.failed));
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

// As mergeCounts, for the placement read: a row whose tapestryKey an answer row holds gets that row's placement.
function mergePlacement(rows, answerRows) {
  const byKey = new Map(answerRows.map((a) => [a.tapestryKey, a.placement]));
  return rows.map((row) => (byKey.has(row.tapestryKey) ? { ...row, placement: byKey.get(row.tapestryKey) } : row));
}

// The filter choice a row falls in, by its reading: the concept word and what sits under it, outside the concept word,
// or no superset in this graph. null for a row whose placement is not in.
const CHOICE = { 'is-word': 'word', 'reaches-word': 'word', outside: 'outside', 'under-none': 'outside', 'no-superset': 'no-superset' };
function choiceOf(row) {
  const reading = row && row.placement ? row.placement.reading : null;
  return Object.prototype.hasOwnProperty.call(CHOICE, reading) ? CHOICE[reading] : null;
}

// How many rows each choice holds, over the whole table. "all" counts every row, its placement in or not.
function choiceCounts(rows) {
  const out = { all: rows.length, word: 0, outside: 0, 'no-superset': 0 };
  for (const row of rows) {
    const choice = choiceOf(row);
    if (choice) out[choice] += 1;
  }
  return out;
}

// A piece of a words string as parts, [{ text, bold }], with each {concept} slot holding `name`. The name goes in after
// the bold marks are read, so a name that holds "**" stays plain text. A bold part carries `key` when one is given:
// the tapestryKey of the concept it names, for a link (ADR tapestry-explorer-read/0003 Decision 9).
function piecesOf(template, name, key) {
  return template.split('**').map((text, i) => {
    const bold = i % 2 === 1;
    const part = { text: text.split('{concept}').join(name), bold };
    if (bold && typeof key === 'string' && key !== '') part.key = key;
    return part;
  });
}

// The words of a row's "Sits under" cell as parts, each concept's name bold (the words file's X88 to X92). A chain
// reads X89's first piece for its first step and X89's ", then" piece for each further step. A chain that stops short
// of the word ends with X90's words after its slot. A concept with no name reads X84, plain. `WORDS` is
// explorerWords.js's, passed in since this module requires nothing. Each bold concept name carries its step's
// tapestryKey as `key`, and the bold "word" of X88, X90 and X91 carries `wordKey`, the answer's word (story 3).
function sitsUnderParts(placement, WORDS, wordKey) {
  const reading = placement ? placement.reading : null;
  if (reading === 'is-word') return piecesOf(WORDS.X88, '', wordKey);
  if (reading === 'under-none') return piecesOf(WORDS.X91, '', wordKey);
  if (reading === 'no-superset') return piecesOf(WORDS.X92, '');
  if (reading !== 'reaches-word' && reading !== 'outside') return [];
  const then = WORDS.X89.indexOf(', then ');
  const first = WORDS.X89.slice(0, then);
  const further = WORDS.X89.slice(then);
  const SLOT = '**{concept}**';
  const out = [];
  placement.chain.forEach((step, i) => {
    const piece = i === 0 ? first : further;
    if (typeof step.name === 'string' && step.name !== '') { out.push(...piecesOf(piece, step.name, step.tapestryKey)); return; }
    const at = piece.indexOf(SLOT);
    out.push({ text: piece.slice(0, at), bold: false }, { text: WORDS.X84, bold: false }, ...piecesOf(piece.slice(at + SLOT.length), ''));
  });
  if (reading === 'outside') out.push(...piecesOf(WORDS.X90.slice(WORDS.X90.indexOf(SLOT) + SLOT.length), '', wordKey));
  return out.filter((p) => p.text !== '');
}

// The same words, plain: what the cell reads, and what "Sits under" sorts by.
function sitsUnderText(placement, WORDS) {
  return sitsUnderParts(placement, WORDS).map((p) => p.text).join('');
}

module.exports = {
  NAMES, COUNTS, namesDone, cellState, sitsState, stripShows, countText, mergeCounts,
  mergePlacement, choiceOf, choiceCounts, sitsUnderParts, sitsUnderText,
};
