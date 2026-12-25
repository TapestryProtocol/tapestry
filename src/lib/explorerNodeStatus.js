'use strict';
/**
 * The whole graph's Health Audit sub-tab "Node Status" as rows and words (story graph-health-overview #2; ADR
 * graph-health-overview/0002 Decision 5). graph list-node-status lists and counts the nodes, graph check-validation checks
 * the words; this module turns both answers into what the tab draws.
 *
 *   wordKeys(answer)  the tapestryKeys to send to check-validation: each word's, once, none for a word without one, or with
 *                     one longer than LONGEST, which could fail its whole request
 *   statusOf(answer, checked, state, WORDS)  answer, list-node-status'; checked, a Map from tapestryKey to
 *                     check-validation's entry, what has arrived; state, 'checking', 'in' or 'failed'
 *                     → { checks, lines, choices, concepts, rows }
 *     checks    the four checks, each { id, label, mark, line }: mark null for none. Validation has short: true as well when
 *               the graph has too many words to list, so none was checked
 *     lines     the text over the table: what it leaves out
 *     choices   the table's buttons, each { key, template, count }; one with no rows is left out, "All" apart.
 *               While the words are checked, the two that read validation have a null count and `off`
 *     concepts  { key, words } for each concept, A to Z, one with no name last. A concept with an empty tapestryKey is
 *               left out: an address without `which` would name it
 *     rows      by name without case, one with no name last: id, the row's own; node, its tapestryKey or null; name;
 *               under, its concepts, or null for a node in one that is no word; orphan, validation and unique, a cell each, { mark, words, line }; reduced,
 *               { is, words }; places, its concepts' keys; and problem and result, what the table sorts by
 *   tableOf(status)   the table's spec, as explorerTable.js reads one; its `which` is the concept
 *
 * Until every word is in, validation has no mark, and neither sort reads its results, so no row moves as they arrive.
 *
 * Pure CJS; WORDS comes in. It changes nothing in the answers. Imported by the browser through the
 * `@tapestry/explorerNodeStatus` alias in ui/vite.config.js.
 */

const number = (n) => n.toLocaleString('en-US');
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (whole, k) => (k in values ? (typeof values[k] === 'number' ? number(values[k]) : values[k]) : whole));
/** A pair of forms, for many and for one, by how many. */
const counted = ([many, one], n, values = {}) => fill(n === 1 ? one : many, { n, ...values });
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const byName = (a, b) => (a === null || b === null ? (a === null) - (b === null) : byCode(a.toLowerCase(), b.toLowerCase()) || byCode(a, b));
const listOf = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

const isWord = (row) => row.kind === 'word';
const LONGEST = 100;
/** Whether check-validation is asked about a word. */
const asked = (row) => isWord(row) && row.tapestryKey !== null && row.tapestryKey.length <= LONGEST;

function wordKeys(answer) {
  return [...new Set(answer.rows.filter(asked).map((r) => r.tapestryKey))];
}

function orphansCheck({ total, tags, changes, people, cards, others }, WORDS) {
  if (!total) return { mark: 'passes', line: WORDS.HA40[0] };
  const kinds = [tags, changes, people, cards, others].flatMap((n, i) => (n ? [counted(WORDS.HA41.slice(2 * i), n)] : []));
  return { mark: 'fails', line: counted(WORDS.HA40.slice(others === total ? 3 : 1), total, { kinds: listOf(kinds) }) };
}

function validationCheck(answer, rows, state, WORDS) {
  const m = answer.words;
  if (!answer.listed) return { mark: null, line: WORDS.HA46[5], short: true };
  if (!m) return { mark: null, line: WORDS.HA42[4] };
  const words = rows.filter((r) => r.isWord);
  const fails = words.filter((r) => r.validation.mark === 'fails').length;
  const cant = words.filter((r) => r.validation.mark === 'unchecked').length;
  if (state !== 'in') return { mark: null, line: counted(WORDS.HA43, fails, { c: words.filter((r) => r.checked).length, m }) };
  return {
    mark: fails ? 'fails' : cant ? 'unchecked' : 'passes',
    line: [fails ? counted(WORDS.HA42, fails, { m }) : WORDS.HA42[2], ...(cant ? [fill(WORDS.HA42[3], { n: cant })] : [])].join(' '),
  };
}

function uniquenessCheck({ total, keys }, WORDS) {
  const [all, holds, , , , , tooLarge] = WORDS.HA44;
  if (keys.outcome === 'passes') return { mark: 'passes', line: fill(all, { n: total }) };
  const said = [fill(holds, { n: total })];
  if (keys.missing) said.push(counted(WORDS.HA44.slice(2), keys.missing));
  if (keys.shared) said.push(counted(WORDS.HA44.slice(4), keys.shared));
  if (keys.shared === null) said.push(tooLarge);
  return { mark: keys.outcome, line: said.join(' ') };
}

function linesOf(answer, WORDS) {
  const { total, keys, rows, listed } = answer;
  if (!listed) return [WORDS.HA46[4]];
  const out = [];
  if (total > rows.length) out.push(counted(WORDS.HA46, total - rows.length));
  const cut = (key, n, template) => {
    const m = rows.filter((r) => r.key === key).length;
    if (n > m) out.push(fill(template, { m, n }));
  };
  cut('missing', keys.missing, WORDS.HA46[2]);
  cut('shared', keys.sharers, WORDS.HA46[3]);
  return out;
}

/** Why a word fails, or could not be checked, in words. */
function whyOf({ causes, concepts }, nameOf, WORDS) {
  const names = listOf(concepts.map((c) => nameOf(c.name)));
  const said = {
    'no-json': WORDS.HA50[1],
    'does-not-fit': fill(WORDS.HA50[2], { names }),
    schema: fill(WORDS.HA50[concepts.length === 1 ? 3 : 4], { names }),
    'unreadable-json': WORDS.HA50[5],
    'no-document': WORDS.HA50[6],
  };
  return causes.map((c) => said[c]).join(' ');
}

function validationCell(row, entry, nameOf, WORDS) {
  const [, , notYet, nothing, cant] = WORDS.HA49;
  const none = { mark: null, words: nothing, line: null };
  if (!isWord(row)) return none;
  if (row.tapestryKey === null) return { mark: 'unchecked', words: cant, line: WORDS.HA50[7] };
  if (!asked(row)) return { mark: 'unchecked', words: cant, line: WORDS.HA50[9] };
  if (!entry) return { mark: null, words: notYet, line: null };
  if (entry.causes.includes('no-word')) return { mark: 'unchecked', words: cant, line: WORDS.HA50[10] };
  if (entry.outcome === null) return none;
  if (entry.outcome === 'passes') return { mark: 'passes', words: WORDS.W3[0], line: null };
  return { mark: entry.outcome, words: entry.outcome === 'fails' ? WORDS.W3[1] : cant, line: whyOf(entry, nameOf, WORDS) };
}

function uniqueCell({ key, holders }, WORDS) {
  const [, , , , cant, missing, shared, unique] = WORDS.HA49;
  if (key === 'missing') return { mark: 'fails', words: missing, line: null };
  if (key === 'shared') return { mark: 'fails', words: shared, line: fill(WORDS.HA50[8], { n: holders }) };
  return key === 'unchecked' ? { mark: 'unchecked', words: cant, line: null } : { mark: 'passes', words: unique, line: null };
}

const RESULT = { fails: 0, unchecked: 1, passes: 2 };
const KEEPS = {
  all: () => true,
  orphan: (r) => r.orphan.mark === 'fails',
  fails: (r) => r.validation.mark === 'fails',
  unchecked: (r) => r.validation.mark === 'unchecked',
  key: (r) => r.unique.mark === 'fails',
  reduced: (r) => r.reduced.is,
};

function rowsOf(answer, checked, state, WORDS) {
  const nameOf = (name) => name || WORDS.HA51[4];
  return answer.rows
    .map((r, i) => {
      const entry = checked.get(r.tapestryKey);
      const row = {
        id: `r${i}`,
        node: r.tapestryKey,
        name: r.name,
        isWord: isWord(r),
        checked: isWord(r) && (!asked(r) || !!entry),
        places: r.concepts.map((c) => answer.concepts[c].tapestryKey),
        under: r.concepts.length ? r.concepts.map((c) => nameOf(answer.concepts[c].name)).join(' · ') : r.orphan ? WORDS.HA50[0] : null,
        orphan: r.orphan ? { mark: 'fails', words: WORDS.HA49[0], line: null } : { mark: 'passes', words: WORDS.HA49[1], line: null },
        validation: validationCell(r, entry, nameOf, WORDS),
        unique: uniqueCell(r, WORDS),
        reduced: { is: r.reduced, words: WORDS.HA49[r.reduced ? 8 : 9] },
      };
      row.result = state === 'in' && row.validation.mark ? RESULT[row.validation.mark] : null;
      row.problem = KEEPS.orphan(row) ? 0 : KEEPS.key(row) ? 1 : row.result === 0 ? 2 : row.result === 1 ? 3 : 4;
      return row;
    })
    .sort((a, b) => byName(a.name, b.name) || byCode(a.node || '', b.node || ''));
}

function statusOf(answer, checked, state, WORDS) {
  const [, orphans, , validation, uniqueness, reduction] = WORDS.HA14;
  const rows = rowsOf(answer, checked, state, WORDS);
  return {
    checks: [
      { id: 'orphans', label: orphans, ...orphansCheck(answer.orphans, WORDS) },
      { id: 'validation', label: validation, ...validationCheck(answer, rows, state, WORDS) },
      { id: 'uniqueness', label: uniqueness, ...uniquenessCheck(answer, WORDS) },
      { id: 'reduction', label: reduction, mark: null, line: counted(WORDS.HA45, answer.reduced, { m: answer.words }) },
    ],
    lines: linesOf(answer, WORDS),
    choices: answer.listed ? Object.keys(KEEPS)
      .map((key, i) => (state === 'checking' && (key === 'fails' || key === 'unchecked')
        ? { key, template: WORDS.HA47[i], count: null, off: true }
        : { key, template: WORDS.HA47[i], count: rows.filter(KEEPS[key]).length }))
      .filter((c) => c.key === 'all' || c.off || c.count) : [],
    concepts: answer.concepts.filter((c) => c.tapestryKey !== '').sort((a, b) => byName(a.name, b.name) || byCode(a.tapestryKey, b.tapestryKey)).map((c) => ({ key: c.tapestryKey, words: c.name || WORDS.HA51[4] })),
    rows,
  };
}

const ranked = (value) => ({ kind: 'number', value });
function tableOf(status) {
  return {
    choices: Object.keys(KEEPS),
    sorts: ['problem', 'name', 'orphan', 'validation', 'key', 'reduced'],
    sizes: [25, 50, 100],
    which: { values: ['all', ...status.concepts.map((c) => c.key)], keeps: (row, concept) => row.places.includes(concept) },
    keeps: (row, choice) => KEEPS[choice](row),
    name: (row) => row.name,
    columns: {
      problem: ranked((r) => r.problem),
      name: { kind: 'text', value: (r) => r.name },
      orphan: ranked((r) => RESULT[r.orphan.mark]),
      validation: ranked((r) => r.result),
      key: ranked((r) => RESULT[r.unique.mark]),
      reduced: ranked((r) => (r.reduced.is ? 0 : 1)),
    },
  };
}

module.exports = { wordKeys, statusOf, tableOf };
