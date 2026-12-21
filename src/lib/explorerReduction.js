'use strict';
/**
 * Advanced, "Node reduction": a word's readiness checklist as marks and words (story node-reduction #1; ADR
 * node-reduction/0001 Decisions 5 to 8). graph check-reduction-readiness answers the checklist; this module turns its
 * answer into what each row draws.
 *
 *   rowsOf(answer, WORDS)  { word, schemas }: word, the first row, { mark, label, line }; schemas, one entry for each
 *                          JSON Schema node in the answer's order, { tapestryKey, name, concept, rows }, rows its six
 *                          rows in AC4's order, each { id, mark, label, line }, row 3 with its `checks` and row 4 with
 *                          its `check`, for their folds. A mark is the row's outcome: passes, fails or unchecked. A line
 *                          is the reason's words as parts { text, mono }, the slot {problem} in mono, or null on a pass.
 *                          Rows 5 and 6, the property tree's, are words only: always unchecked with X279 (Decision 5)
 *
 * Pure CJS, with no dependencies: WORDS comes in. It changes nothing in the answer. Imported by the browser through the
 * `@tapestry/explorerReduction` alias in ui/vite.config.js.
 */

/** The ids of the six rows, the same in every entry (Amendment 1, point 6). */
const ROW_IDS = ['tapestryJson', 'usable', 'ownSchemas', 'nodeFits', 'propertyTree', 'propertyTreeMatch'];

/** A template's words as parts { text, mono }, each slot filled from `fills` and in mono when `mono` names it. */
function lineOf(template, fills = {}, mono = []) {
  return String(template).split(/(\{[^{}]+\})/).filter((piece) => piece !== '').map((piece) => {
    const slot = /^\{([^{}]+)\}$/.exec(piece);
    return slot ? { text: String(fills[slot[1]]), mono: mono.includes(slot[1]) } : { text: piece, mono: false };
  });
}

/** X272 for a roll-up that fails or could not be checked: n of m. */
const rollUp = (row, WORDS) => (row.outcome === 'fails'
  ? lineOf(WORDS.X272[0], { n: row.failing, m: row.total })
  : lineOf(WORDS.X272[1], { n: row.unchecked, m: row.total }));

function wordLine(w, WORDS) {
  if (w.outcome === 'passes') return null;
  if (w.cause === 'no-json') return lineOf(WORDS.X271[0]);
  if (w.cause === 'unreadable-json') return lineOf(WORDS.X271[1]);
  if (w.cause === 'no-document') return lineOf(WORDS.RS9);
  if (w.cause === 'no-schemas') return lineOf(WORDS.X274);
  return rollUp(w, WORDS);
}

/** The line of a row an earlier row stops: X278 naming the row that blocks it. */
const blocked = (row, WORDS) => lineOf(WORDS.X278, { row });

function entryRows(e, WORDS) {
  const L = WORDS.X275;
  const row = (i, r, line, extra = {}) => ({ id: ROW_IDS[i], mark: r.outcome, label: L[i], line: r.outcome === 'passes' ? null : line, ...extra });
  const tj = e.tapestryJson;
  const usable = e.usable;
  const own = e.ownSchemas;
  const fits = e.nodeFits;
  const BLOCKED_BY = { tapestryJson: L[0], usable: L[1], word: WORDS.X270 };
  let usableLine = null;
  if (usable.cause === 'blocked') usableLine = blocked(L[0], WORDS);
  else if (usable.cause === 'no-section') usableLine = lineOf(WORDS.X277[0]);
  else if (usable.cause === 'no-compile') usableLine = lineOf(WORDS.X277[1], { problem: usable.problem }, ['problem']);
  let ownLine = null;
  if (own.cause === 'blocked') ownLine = blocked(L[0], WORDS);
  else if (own.cause === 'no-schemas') ownLine = lineOf(WORDS.X281);
  else if (own.cause === 'checks') ownLine = rollUp(own, WORDS);
  let fitsLine = null;
  if (fits.cause === 'blocked') fitsLine = blocked(BLOCKED_BY[fits.blockedBy], WORDS);
  else if (fits.outcome === 'fails') fitsLine = lineOf(WORDS.X282);
  const placeholder = (i) => ({ id: ROW_IDS[i], mark: 'unchecked', label: L[i], line: lineOf(WORDS.X279) });
  return [
    row(0, tj, lineOf(WORDS.X276[tj.cause === 'unreadable' ? 1 : 0])),
    row(1, usable, usableLine),
    row(2, own, ownLine, { checks: own.checks }),
    row(3, fits, fitsLine, { check: fits.check }),
    placeholder(4),
    placeholder(5),
  ];
}

function rowsOf(answer, WORDS) {
  const schemas = Array.isArray(answer.schemas) ? answer.schemas : [];
  return {
    word: { mark: answer.word.outcome, label: WORDS.X270, line: wordLine(answer.word, WORDS) },
    schemas: schemas.map((e) => ({ tapestryKey: e.tapestryKey, name: e.name, concept: e.concept, rows: entryRows(e, WORDS) })),
  };
}

module.exports = { rowsOf };
