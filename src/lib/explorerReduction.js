'use strict';
/**
 * Advanced, "Node reduction": a word's readiness checklist as marks and words (story node-reduction #1; ADR
 * node-reduction/0001 Decisions 5 to 8), and whether the word can be reduced (story node-reduction-verdict #1; ADR
 * node-reduction-verdict/0001 Decisions 6 and 7, Amendments 1 and 2). graph check-reduction-readiness answers the checklist;
 * this module turns its answer into what each row draws.
 *
 *   rowsOf(answer, WORDS)  { verdict, word, data, schemas }: verdict, the answer at the top, { mark, line }; word, the
 *                          first row, { mark, label, line }; data, the six rows about the word's own data, each
 *                          { id, mark, label, line, details }; schemas, one entry for each JSON Schema node in the
 *                          answer's order, { tapestryKey, name, concept, rows }, rows its six rows in AC4's order, each
 *                          { id, mark, label, line }, row 3 with its `checks`, row 4 with its `check` and row 6 with its
 *                          `details`, for their folds. A mark is the row's outcome: passes, fails or unchecked. A line
 *                          is the reason's words as parts { text, mono }, the slot {problem} in mono, or null on a pass.
 *                          `details` holds the lines "Show details" lists, one for each field, the field in mono.
 *                          `atoms`, the section "Its Atoms" (story node-reduction-verdict #2; ADR
 *                          node-reduction-verdict/0002 Decisions 4, 8 and 9), is { heading, rows }: rows its two results,
 *                          each { id, mark, label, line, details }, none for a word with no Atoms, and null for one that
 *                          has none and can't be reduced. The answer at the top doesn't count them
 *   lineOf(template, fills, mono)  a template's words as such parts
 *   treeReasons(entry, WORDS)  the reasons of the rows about a JSON Schema and its property tree, for a concept's Health
 *                          Audit too (explorerConceptHealth.js; ADR concept-health-audit/0001 Decision 6)
 *
 * Pure CJS; WORDS comes in, and explorerConcept.js gives the words of a concept's parts. It changes nothing in the answer. Imported by the browser through the
 * `@tapestry/explorerReduction` alias in ui/vite.config.js.
 */

const { ROLE_WORDS } = require('./explorerConcept');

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

/** A pair of strings, one for {n} and one for 1. */
const howMany = ([many, one], n) => (n === 1 ? lineOf(one) : lineOf(many, { n }));

/** X283: whether the word can be reduced, and how many of its checks don't pass. */
function verdictLine({ outcome, notPassing: n, total: m }, WORDS) {
  if (outcome === 'passes') return lineOf(WORDS.X283[0]);
  return n === 1 ? lineOf(WORDS.X283[2], { m }) : lineOf(WORDS.X283[1], { n, m });
}

/** The words of a part that no concept holds (Amendment 2, point 1). */
const STRAY_WORDS = { ...ROLE_WORDS, set: 'set', property: 'property' };

/** X286: which part of which concept the word is, or what it is when no concept holds it. */
function partLine({ as, concept }, WORDS) {
  if (!concept) return lineOf(WORDS.X286[3], { role: STRAY_WORDS[as] });
  const fills = { concept: concept.name === null ? WORDS.X84 : concept.name };
  if (as === 'set') return lineOf(WORDS.X286[1], fills);
  if (as === 'property') return lineOf(WORDS.X286[2], fills);
  return lineOf(WORDS.X286[0], { role: ROLE_WORDS[as], ...fills });
}

/** The reason of "Every value can be a value node": X278 when blocked, X303 with no data, else X295 for each cause, in the answer's order. */
function textValuesLine(causes, WORDS) {
  if (causes.some((c) => c.cause === 'blocked')) return blocked(WORDS.X270, WORDS);
  if (causes.some((c) => c.cause === 'no-data')) return lineOf(WORDS.X303);
  const said = causes.map((c) => howMany(c.cause === 'taken-key' ? WORDS.X295.slice(2) : WORDS.X295, c.fields.length));
  return said.length ? said.flatMap((line, i) => (i ? [{ text: ' ', mono: false }, ...line] : line)) : null;
}

/** The six rows about the word's own data. */
function dataRows(data, WORDS) {
  const L = WORDS.X285;
  const { structure, textValues: values } = data;
  const naming = (id, i, words) => {
    const r = data[id];
    let line = null;
    if (r.cause === 'blocked') line = blocked(WORDS.X270, WORDS);
    else if (r.cause === 'unreadable') line = howMany(WORDS.X294, r.unreadable);
    else if (r.cause === 'too-large') line = lineOf(WORDS.X294[2]);
    else if (r.cause === 'shared') line = lineOf(WORDS.X302, { n: r.fields.length });
    else if (r.outcome !== 'passes') line = howMany(words, r.fields.length);
    return { id, mark: r.outcome, label: L[i], line, details: r.fields.map((text) => [{ text, mono: true }]) };
  };
  return [
    { id: 'structure', mark: structure.outcome, label: L[0], line: structure.outcome === 'passes' ? null : partLine(structure, WORDS), details: [] },
    naming('propertyNodes', 1, WORDS.X287),
    naming('noLists', 2, WORDS.X288),
    naming('keyLengths', 3, WORDS.X289),
    {
      id: 'textValues', mark: values.outcome, label: L[4], line: textValuesLine(values.causes, WORDS),
      details: values.causes.flatMap((c) => c.fields).map((text) => [{ text, mono: true }]),
    },
    { id: 'nostrFacts', mark: data.nostrFacts.outcome, label: L[5], line: lineOf(WORDS.X290), details: [] },
  ];
}

/** X299: one field the word and its Atoms don't share, or whose value differs. */
const atomLine = (d, WORDS) => lineOf(WORDS.X299[d.only === 'word' ? 0 : d.only === 'atoms' ? 1 : 2], { field: d.path }, ['field']);

/**
 * The reason of "The JSON rebuilt from its Atoms matches this node's data": X278 when blocked; else X292 for the fields
 * that differ, then X300 for the Atoms that don't say their field, each when there are any.
 */
function atomsMatchLine(match, WORDS) {
  if (match.cause === 'blocked') return blocked(WORDS.X270, WORDS);
  const differ = match.differences.length ? howMany(WORDS.X292, match.differences.length) : [];
  const unplaced = match.unplaced ? howMany(WORDS.X300, match.unplaced) : [];
  return differ.length && unplaced.length ? [...differ, { text: ' ', mono: false }, ...unplaced] : [...differ, ...unplaced];
}

/** The section "Its Atoms", or null when it doesn't show (ADR node-reduction-verdict/0002 Decision 8). */
function atomsOf({ atoms, reducible }, WORDS) {
  if (!atoms || (!atoms.count && reducible.outcome !== 'passes')) return null;
  if (!atoms.count) return { heading: lineOf(WORDS.X296[0]), rows: [] };
  const { match, fits } = atoms;
  return {
    heading: lineOf(WORDS.X296[1], { n: atoms.count }),
    rows: [
      {
        id: 'atomsMatch', mark: match.outcome, label: WORDS.X298[0], line: match.outcome === 'passes' ? null : atomsMatchLine(match, WORDS),
        details: match.differences.map((d) => atomLine(d, WORDS)),
      },
      {
        id: 'atomsFit', mark: fits.outcome, label: WORDS.X298[1], details: [],
        line: fits.outcome === 'passes' ? null : fits.cause === 'blocked' ? blocked(WORDS.X270, WORDS) : fits.cause === 'no-schemas' ? lineOf(WORDS.X274) : rollUp(fits, WORDS),
      },
    ],
  };
}

/** A field's type as X293 writes it: its name, several joined with "or", or "no type". */
function typeWords(type, WORDS) {
  const types = type === null ? [] : [].concat(type);
  return types.length ? types.join(WORDS.X293[4].split('{type}')[1]) : WORDS.X293[3];
}

/** X293: one field the JSON Schema and the property tree don't share, or give another type. */
function differenceLine(d, WORDS) {
  if (d.only) return lineOf(WORDS.X293[d.only === 'schema' ? 0 : 1], { field: d.path }, ['field']);
  // The string holds {type} twice, the JSON Schema's first.
  const plain = (text) => ({ text, mono: false });
  const [field, schema, tree] = WORDS.X293[2].split('{type}');
  return [
    ...lineOf(field, { field: d.path }, ['field']), plain(typeWords(d.schemaType, WORDS)),
    plain(schema), plain(typeWords(d.treeType, WORDS)), plain(tree),
  ];
}

/**
 * The reasons of an entry's four rows about the JSON Schema and its property tree, null for one that passes, and
 * `differences`, a line for each field that differs. A concept's Health Audit words its faults with them too.
 */
function treeReasons({ tapestryJson, usable, propertyTree, propertyTreeMatch: match }, WORDS) {
  const L = WORDS.X275;
  let usableLine = null;
  if (usable.cause === 'blocked') usableLine = blocked(L[0], WORDS);
  else if (usable.cause === 'no-section') usableLine = lineOf(WORDS.X277[0]);
  else if (usable.cause === 'no-compile') usableLine = lineOf(WORDS.X277[1], { problem: usable.problem }, ['problem']);
  let matchLine = null;
  if (match.cause === 'blocked') matchLine = blocked({ tapestryJson: L[0], usable: L[1], propertyTree: L[4] }[match.blockedBy], WORDS);
  else if (match.cause === 'unreadable') matchLine = howMany(WORDS.X294, match.unreadable);
  else if (match.cause === 'too-large') matchLine = lineOf(WORDS.X294[2]);
  else if (match.cause === 'no-section') matchLine = lineOf(WORDS.X292[2]);
  else if (match.cause === 'differs') matchLine = howMany(WORDS.X292, match.differences.length);
  return {
    tapestryJson: tapestryJson.outcome === 'passes' ? null : lineOf(WORDS.X276[tapestryJson.cause === 'unreadable' ? 1 : 0]),
    usable: usableLine,
    propertyTree: propertyTree.outcome === 'passes' ? null : lineOf(WORDS.X291[propertyTree.cause === 'several' ? 1 : 0]),
    propertyTreeMatch: matchLine,
    differences: match.differences.map((d) => differenceLine(d, WORDS)),
  };
}

function entryRows(e, WORDS) {
  const L = WORDS.X275;
  const row = (i, r, line, extra = {}) => ({ id: ROW_IDS[i], mark: r.outcome, label: L[i], line: r.outcome === 'passes' ? null : line, ...extra });
  const why = treeReasons(e, WORDS);
  const own = e.ownSchemas;
  const fits = e.nodeFits;
  const BLOCKED_BY = { tapestryJson: L[0], usable: L[1], word: WORDS.X270 };
  let ownLine = null;
  if (own.cause === 'blocked') ownLine = blocked(L[0], WORDS);
  else if (own.cause === 'no-schemas') ownLine = lineOf(WORDS.X281);
  else if (own.cause === 'checks') ownLine = rollUp(own, WORDS);
  let fitsLine = null;
  if (fits.cause === 'blocked') fitsLine = blocked(BLOCKED_BY[fits.blockedBy], WORDS);
  else if (fits.outcome === 'fails') fitsLine = lineOf(WORDS.X282);
  return [
    row(0, e.tapestryJson, why.tapestryJson),
    row(1, e.usable, why.usable),
    row(2, own, ownLine, { checks: own.checks }),
    row(3, fits, fitsLine, { check: fits.check }),
    row(4, e.propertyTree, why.propertyTree),
    row(5, e.propertyTreeMatch, why.propertyTreeMatch, { details: why.differences }),
  ];
}

function rowsOf(answer, WORDS) {
  const schemas = Array.isArray(answer.schemas) ? answer.schemas : [];
  return {
    verdict: { mark: answer.reducible.outcome, line: verdictLine(answer.reducible, WORDS) },
    data: dataRows(answer.data, WORDS),
    word: { mark: answer.word.outcome, label: WORDS.X270, line: wordLine(answer.word, WORDS) },
    atoms: atomsOf(answer, WORDS),
    schemas: schemas.map((e) => ({ tapestryKey: e.tapestryKey, name: e.name, concept: e.concept, rows: entryRows(e, WORDS) })),
  };
}

module.exports = { rowsOf, lineOf, treeReasons };
