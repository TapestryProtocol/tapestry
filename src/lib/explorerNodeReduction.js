'use strict';
/**
 * The whole graph's Health Audit sub-tab "Node Reduction" as rows and words (story graph-node-reduction #1; ADR
 * graph-node-reduction/0001 Decisions 4 to 6). graph list-node-status lists the words, graph check-reduction-states says
 * where each stands; this module turns both answers into what the tab draws.
 *
 *   reductionOf(answer, checked, state, WORDS)  answer, list-node-status'; checked, a Map from tapestryKey to
 *                     check-reduction-states' entry, what has arrived; state, 'checking', 'in' or 'failed'
 *                     → { headline, outOfDate, progress, states, way, choices, concepts, reasons, rows }
 *     headline   the line under the title. A graph with no words, or with too many to list, has this alone: the rest is null
 *                or empty
 *     outOfDate  { line, show } when a reduced word's Atoms are out of date, else null
 *     progress   { line, done, total } until every word is in, else null
 *     states     the four states, { key, count, words, note }
 *     way        what is in the way, null with nothing: { lines, reasons }, each reason { key, words, note, count, only,
 *                show, showOnly }, the one that stops the most words first; only, how many have no other reason
 *     choices    the table's buttons, { key, template, count }; one with no rows is left out, "All" apart. While the words
 *                are checked, all but "All" have a null count and `off`, and "Out of date" is left out
 *     concepts   { key, words } for each concept, A to Z, one with no name last
 *     reasons    the panel's reasons after "Any or none": { key, words }, each reason there is and then that reason alone
 *     rows       by name, one with no name last: id, the row's own; node, its tapestryKey or null; name; under, its concepts;
 *                state, { key, words }; line, a sentence, or null for a word that is not ready; why, for one that is not,
 *                { key, words, names }; picture, whether the row links to its Graphical View; places, its concepts' keys;
 *                and rank and reasonCount, what the table sorts by
 *   reasonWords(key, WORDS)  the panel's words for a reason, or for that reason alone, `only-` before it
 *   tableOf(reduction)  the table's spec, as explorerTable.js reads one: `which` is the concept, `also` the reason
 *
 * Until every word is in, no sort and no filter reads a state or a reason, so no row moves as they arrive.
 *
 * Pure CJS; WORDS comes in. It changes nothing in the answers. Imported by the browser through the
 * `@tapestry/explorerNodeReduction` alias in ui/vite.config.js.
 */

/** Every reason, in the order of HA64 to HA66: check-reduction-states', then this page's own. */
const REASONS = ['list', 'schema-fails', 'no-json', 'too-long', 'not-text', 'fails', 'no-property-node', 'tree-differs', 'schema-unusable',
  'schema-unchecked', 'no-schema', 'shared-property-node', 'tree-unreadable', 'no-data', 'taken-value', 'not-checked'];
const PARTS = ['conceptGraph', 'conceptHeader', 'primaryProperty', 'coreNodesGraph', 'propertyTreeGraph', 'properties', 'jsonSchema', 'superset', 'set', 'property'];
const STATES = ['reduced', 'ready', 'not-ready', 'part'];
/** The order at first: out of date, ready, reduced, not ready, then a concept's parts. */
const RANK = { old: 0, ready: 1, reduced: 2, 'not-ready': 3, part: 4 };
const ONLY = 'only-';

const number = (n) => n.toLocaleString('en-US');
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (whole, k) => (k in values ? (typeof values[k] === 'number' ? number(values[k]) : values[k]) : whole));
const counted = ([many, one], n, values = {}) => fill(n === 1 ? one : many, { n, a: n, ...values });
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const byName = (a, b) => (a === null || b === null ? (a === null) - (b === null) : byCode(a.toLowerCase(), b.toLowerCase()) || byCode(a, b));

/** A key longer than this could fail its whole request, so explorerNodeStatus.js's wordKeys doesn't send it. */
const LONGEST = 100;
const asked = (row) => row.tapestryKey !== null && row.tapestryKey.length <= LONGEST;
const NOT_CHECKED = { state: 'not-ready', part: null, atoms: null, reasons: [{ reason: 'not-checked', names: [], more: 0 }] };

function lineOf({ state, part, atoms }, WORDS) {
  const [, , , , , , nothing, isPart] = WORDS.HA70;
  if (state === 'ready') return nothing;
  if (state === 'part') return fill(isPart, { part: WORDS.HA71[PARTS.indexOf(part)] || part });
  if (state === 'reduced') return counted(WORDS.HA70.slice(atoms.current ? 0 : atoms.current === false ? 2 : 4), atoms.count);
  return null;
}

function rowsOf(answer, checked, state, WORDS) {
  const nameOf = (name) => name || WORDS.HA51[4];
  const [reduced, outOfDate, ready, notReady, part, notYet] = WORDS.HA69;
  const words = { reduced, ready, 'not-ready': notReady, part };
  return answer.rows.filter((r) => r.kind === 'word').map((r, i) => {
    const given = asked(r) ? checked.get(r.tapestryKey) : NOT_CHECKED;
    const entry = given && given.state === null ? NOT_CHECKED : given;
    const old = !!entry && entry.state === 'reduced' && entry.atoms.current === false;
    const row = {
      id: `r${i}`,
      node: r.tapestryKey,
      name: r.name,
      places: r.concepts.map((c) => answer.concepts[c].tapestryKey),
      under: r.concepts.map((c) => nameOf(answer.concepts[c].name)).join(' · '),
      state: entry ? { key: entry.state, words: old ? outOfDate : words[entry.state] } : { key: null, words: notYet },
      old,
      line: entry ? lineOf(entry, WORDS) : null,
      why: entry ? entry.reasons.map(({ reason, names, more }) => {
        const listed = names.map(nameOf).join(', ');
        return { key: reason, words: WORDS.HA66[REASONS.indexOf(reason)], names: names.length ? (more ? fill(WORDS.HA70[8], { names: listed, n: more }) : listed) : null };
      }) : [],
      picture: !!entry && (entry.state === 'ready' || entry.state === 'reduced'),
    };
    row.rank = state === 'in' && entry ? RANK[old ? 'old' : entry.state] : null;
    row.reasonCount = state === 'in' && row.why.length ? row.why.length : null;
    return row;
  }).sort((a, b) => byName(a.name, b.name) || byCode(a.node || '', b.node || ''));
}

const has = (row, reason) => row.why.some((w) => w.key === reason);
const alone = (row, reason) => row.why.length === 1 && row.why[0].key === reason;

function wayOf(rows, WORDS) {
  const not = rows.filter((r) => r.why.length);
  if (!not.length) return null;
  const reasons = REASONS.map((key, i) => {
    const count = not.filter((r) => has(r, key)).length;
    const only = not.filter((r) => alone(r, key)).length;
    return { key, words: WORDS.HA64[i], note: WORDS.HA65[i], count, only, show: counted(WORDS.HA63, count), showOnly: counted(WORDS.HA63.slice(2), only) };
  }).filter((r) => r.count).sort((a, b) => b.count - a.count);
  const [, more, fixing] = WORDS.HA62;
  return { lines: [...(not.some((r) => r.why.length > 1) ? [fill(more, { n: not.length })] : []), fixing], reasons };
}

function reasonWords(key, WORDS) {
  const reason = key.startsWith(ONLY) ? key.slice(ONLY.length) : key;
  const words = WORDS.HA64[REASONS.indexOf(reason)];
  return reason === key ? words : fill(WORDS.HA73[3], { reason: words });
}

const KEEPS = {
  all: () => true,
  ready: (r) => r.state.key === 'ready',
  'not-ready': (r) => r.state.key === 'not-ready',
  reduced: (r) => r.state.key === 'reduced',
  old: (r) => r.old,
  part: (r) => r.state.key === 'part',
};

function reductionOf(answer, checked, state, WORDS) {
  const bare = (headline) => ({ headline, outOfDate: null, progress: null, states: [], way: null, choices: [], concepts: [], reasons: [], rows: [] });
  const [, , , , none, tooMany] = WORDS.HA57;
  if (!answer.listed) return bare(tooMany);
  if (!answer.words) return bare(none);

  const rows = rowsOf(answer, checked, state, WORDS);
  const m = rows.length;
  const count = (key) => rows.filter(KEEPS[key]).length;
  const old = count('old');
  const done = rows.filter((r) => r.state.key !== null).length;
  const way = wayOf(rows, WORDS);
  const checking = state === 'checking';
  return {
    headline: counted(WORDS.HA57.slice(state === 'in' ? 0 : 2), count('reduced'), { m, r: count('ready') }),
    outOfDate: old ? { line: counted(WORDS.HA58, old), show: WORDS.HA58[old === 1 ? 3 : 2] } : null,
    progress: state === 'in' ? null : { line: fill(WORDS.HA59[0], { c: done, m }), done, total: m },
    states: STATES.map((key, i) => ({ key, count: count(key), words: WORDS.HA60[i], note: WORDS.HA61[i] })),
    way,
    choices: Object.keys(KEEPS)
      .map((key, i) => ({ key, template: WORDS.HA67[i], ...(checking && key !== 'all' ? { count: null, off: true } : { count: count(key) }) }))
      .filter((c) => c.key === 'all' || (c.off ? c.key !== 'old' : c.count)),
    concepts: answer.concepts.filter((c) => c.tapestryKey !== '').sort((a, b) => byName(a.name, b.name) || byCode(a.tapestryKey, b.tapestryKey)).map((c) => ({ key: c.tapestryKey, words: c.name || WORDS.HA51[4] })),
    reasons: checking || !way ? [] : way.reasons.flatMap((r) => [r.key, ...(r.only ? [`${ONLY}${r.key}`] : [])]).map((key) => ({ key, words: reasonWords(key, WORDS) })),
    rows,
  };
}

const ranked = (value) => ({ kind: 'number', value });
function tableOf(reduction) {
  const checking = reduction.choices.some((c) => c.off);
  return {
    choices: Object.keys(KEEPS),
    sorts: ['state', 'name', 'reasons'],
    sizes: [25, 50, 100],
    which: { values: ['all', ...reduction.concepts.map((c) => c.key)], keeps: (row, concept) => row.places.includes(concept) },
    also: {
      values: ['all', ...REASONS.flatMap((r) => [r, `${ONLY}${r}`])],
      keeps: (row, value) => checking || (value.startsWith(ONLY) ? alone(row, value.slice(ONLY.length)) : has(row, value)),
    },
    keeps: (row, choice) => KEEPS[choice](row),
    name: (row) => row.name,
    columns: { state: ranked((r) => r.rank), name: { kind: 'text', value: (r) => r.name }, reasons: ranked((r) => r.reasonCount) },
  };
}

module.exports = { reductionOf, reasonWords, tableOf };
