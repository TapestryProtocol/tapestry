/**
 * The concept page's rules, as pure functions a node suite can drive (ADR tapestry-explorer-read/0003 Decisions 7, 8
 * and 10; ADR tapestry-explorer-read/0004 Decisions 6 to 10; ADR tapestry-explorer-read/0007 Decision 5). Each function
 * that shows words takes `WORDS`, explorerWords.js's, as its last argument, since this module requires nothing.
 *
 *   countWords(which, n, WORDS)       a count's words on "Overview": X94, or W6 for one; thousands with a comma
 *   namesLine(names, WORDS)           the "Names" row: X93's second string, or the half of it the header holds; null
 *                                     with no form
 *   underLines(placement, name, WORDS, wordKey)
 *                                     the card "Under which concepts" as lines of parts [{ text, bold, key? }]: one
 *                                     X96 line a step, then X97 for outside and under-none; X88 for the word; none
 *                                     for no superset. A name the read could not give reads X84. Each bold name of
 *                                     another concept carries its tapestryKey as `key`, and each bold "word" of X97
 *                                     carries wordKey, the placement answer's `word`, so the card links them (the
 *                                     story's Q3; review round 1)
 *   moreWords(names, WORDS)           a cell's list in words: the first two names, then X82 with the rest's number
 *   pageOutcome(status, body)         what the page read's answer means: concept, no-superset, not-found, other-kind,
 *                                     refused or failed (Decision 7). A key that is no tapestryKey at all, refused
 *                                     400 invalid-input on concept, is not-found too (the criterion "Addresses")
 *   byName(rows)                      a new list by name A to Z without case, then as written, then by tapestryKey,
 *                                     a row with no name last
 *
 * Story 4's tables (ADR tapestry-explorer-read/0004). A cell and its sort read the same words:
 *
 *   typeCell(type, WORDS)             "JSON type": { text, plain, stored }. X117's string for its seven stored words,
 *                                     with its plain word and the stored word; another word as its own text and stored
 *                                     word with no plain word; '' for none
 *   requiredWords(required, WORDS)    "Required": X118's "Yes" or "No", '' for null
 *   valuesFromParts(valuesFrom, WORDS) "Takes its values from": { text, parts }. One part a source, in the answer's
 *                                     order: its concept's name with the concept's tapestryKey as `key`, or the start's
 *                                     own name with a null key when no concept gives the values (Decision 10, case 4);
 *                                     X84 for a name the read could not give. "No concept" (X118) with no source
 *   listedByWords(listedBy, WORDS)    "Listed by": X113's words for each role graph, a further graph by its own name,
 *                                     joined by a comma and a space; "the class thread" when no graph lists the row
 *   ROLE_WORDS, NOT_SET               B31's words for each core role, and X123's "Not set"
 *   coreRows(coreNodes, missing)      the Core nodes rows, { role, words, node }: each node in role order, then by
 *                                     tapestryKey; a role in `missing` once, with a null node
 *   propertyNotes(rows, schemaFields, concept, WORDS)
 *                                     the notes under the Properties table, each as parts [{ text, bold }]: X120 when
 *                                     the one row is a primary property, then X119 (X119one for one field) when the
 *                                     concept's section names fields with no property node
 *   openingTypes(rows)                the types the Relationships table opens with: each type the rows hold but
 *                                     HAS_ELEMENT, once, A to Z without case, then as written
 *
 * Story 7's marks in the Elements table (ADR tapestry-explorer-read/0007 Decisions 3 to 6). A check is graph
 * check-elements' (check-node's CHECK), a mark 'passes', 'fails' or 'unchecked':
 *
 *   cellCheck(checks, conceptKey)     the check a cell shows: among the checks of this concept, in the order given, the
 *                                     first that fails, else the first that could not be checked, else the first that
 *                                     passes; null with none. With two JSON Schema nodes it is the worst mark, from the
 *                                     first row of the word page that carries it (Decision 6)
 *   markRank(mark)                    the marks sort's value: 0 for fails, 1 for unchecked, 2 for passes, null otherwise
 *   markCounts(rows, marks)           { all, passes, fails, unchecked } over every row; `marks` maps a row's tapestryKey
 *                                     to its mark (a Map, or an object keyed the same way), and a row with no mark
 *                                     counts under all alone
 *   nextBatch(keys, shown, asked, size)
 *                                     the next check-elements request's keys: up to `size` keys not in the Set `asked`,
 *                                     first those of `shown` (the rows on screen) in their order, then the rest of
 *                                     `keys` (every row, in name order), each once
 *   stripLine(total, missing)         the strip's second line: { id: 'X37' } when no mark arrived, else
 *                                     { id: 'X38', fills: { m, n } }, `m` the rows with no mark and `n` every row
 *
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerConcept` alias in ui/vite.config.js.
 */

'use strict';

const COUNTED = ['sets', 'properties', 'elements'];
// _concepts.js' ROLES, the core roles in their order, and B31's words for each (ADR tapestry-explorer-read/0004
// Decisions 7 and 9).
const ROLES = ['conceptHeader', 'superset', 'jsonSchema', 'primaryProperty', 'properties', 'propertyTreeGraph', 'conceptGraph', 'coreNodesGraph'];
const ROLE_WORDS = {
  conceptHeader: 'concept header',
  superset: 'superset',
  jsonSchema: 'JSON Schema',
  primaryProperty: 'primary property',
  properties: 'set of properties',
  propertyTreeGraph: 'property tree graph',
  conceptGraph: 'concept graph',
  coreNodesGraph: 'core nodes graph',
};
// X123's half after the dot: the words of a role that holds no node.
const NOT_SET = 'Not set';
const HAS_ELEMENT = 'HAS_ELEMENT';
const LISTED_BY = { conceptGraph: 0, coreNodesGraph: 1, propertyTreeGraph: 2 };

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const byWords = (a, b) => byCode(a.toLowerCase(), b.toLowerCase()) || byCode(a, b);
const nameOr = (x, WORDS) => (typeof x === 'string' && x !== '' ? x : WORDS.X84);

/** Each {slot} of `text` holding its value, a missing value left as the slot. */
function slots(text, values) {
  return Object.keys(values).reduce((t, slot) => t.split(`{${slot}}`).join(values[slot]), text);
}

/**
 * A template as parts [{ text, bold }], the bold marks read first and each slot filled after, so a value stays plain.
 * `keys` maps a slot to the tapestryKey its bold part names, or `word` to the key of the bold "word" a template holds
 * as written; a bold part whose slot has a key carries it as `key`.
 */
function partsOf(template, values, keys = {}) {
  return template.split('**').map((text, i) => {
    const part = { text: slots(text, values), bold: i % 2 === 1 };
    if (part.bold) {
      const slot = /^\{([^}]+)\}$/.exec(text);
      const key = slot ? keys[slot[1]] : text === 'word' ? keys.word : null;
      if (typeof key === 'string' && key !== '') part.key = key;
    }
    return part;
  });
}

function countWords(which, n, WORDS) {
  const at = COUNTED.indexOf(which);
  if (at < 0) throw new Error(`explorerConcept.countWords: ${JSON.stringify(which)} is none of ${COUNTED.join(', ')}`);
  if (n === 1) return WORDS.W6[at];
  return slots(WORDS.X94[at], { n: Number(n).toLocaleString('en-US') });
}

function namesLine(names, WORDS) {
  const singular = names && typeof names.singular === 'string' && names.singular !== '' ? names.singular : null;
  const plural = names && typeof names.plural === 'string' && names.plural !== '' ? names.plural : null;
  if (singular === null && plural === null) return null;
  const both = WORDS.X93[1];
  const cut = both.indexOf(' · ');
  if (singular !== null && plural !== null) return slots(both, { singular, plural });
  return singular !== null ? slots(both.slice(0, cut), { singular }) : slots(both.slice(cut + ' · '.length), { plural });
}

function underLines(placement, name, WORDS, wordKey = null) {
  const reading = placement ? placement.reading : null;
  const named = (x) => (typeof x === 'string' && x !== '' ? x : WORDS.X84);
  // A concept of the chain opens its page when the read gave its name and its key.
  const linked = (x) => (x && typeof x.name === 'string' && x.name !== '' && typeof x.tapestryKey === 'string' ? x.tapestryKey : null);
  // X88's "word" is this page's own concept, so it carries no key.
  if (reading === 'is-word') return [partsOf(WORDS.X88, {})];
  if (reading === 'under-none') return [partsOf(WORDS.X97, { concept: named(name) }, { word: wordKey })];
  if (reading !== 'reaches-word' && reading !== 'outside') return [];
  const chain = placement.chain || [];
  const steps = placement.steps || [];
  const lines = chain.map((to, i) => {
    const step = steps[i] || {};
    const below = i === 0 ? null : chain[i - 1];
    const supKey = linked(step.superset);
    const setKey = linked(step.set);
    const supName = named(step.superset && step.superset.name);
    const setName = named(step.set && step.set.name);
    const raw = partsOf(WORDS.X96, {
      A: named(i === 0 ? name : below && below.name),
      B: named(to && to.name),
      'superset of A': '{superset of A}',
      'set of B': '{set of B}',
    }, { A: linked(below), B: linked(to) });
    const expanded = [];
    for (const part of raw) {
      if (part.bold) { expanded.push(part); continue; }
      for (const piece of part.text.split(/(\{superset of A\}|\{set of B\})/)) {
        if (!piece) continue;
        if (piece === '{superset of A}') expanded.push({ text: supName, bold: false, ...(supKey ? { node: supKey } : {}) });
        else if (piece === '{set of B}') expanded.push({ text: setName, bold: false, ...(setKey ? { node: setKey } : {}) });
        else expanded.push({ text: piece, bold: false });
      }
    }
    return expanded;
  });
  if (reading === 'outside') lines.push(partsOf(WORDS.X97, { concept: named(name) }, { word: wordKey }));
  return lines;
}

function moreWords(names, WORDS) {
  const list = (names || []).map((x) => (typeof x === 'string' && x !== '' ? x : WORDS.X84));
  if (list.length <= 2) return list.join(', ');
  return `${list.slice(0, 2).join(', ')} ${slots(WORDS.X82, { n: (list.length - 2).toLocaleString('en-US') })}`;
}

function pageOutcome(status, body) {
  if (status === 401 || status === 403) return 'refused';
  const code = body && typeof body.code === 'string' ? body.code : null;
  if (status === 404 && code === 'unknown-node') return 'not-found';
  if (status === 409 && code === 'not-a-concept') return 'other-kind';
  // A key that is no tapestryKey at all: the read refuses it before any lookup, and it names no node either.
  if (status === 400 && code === 'invalid-input' && body.input === 'concept') return 'not-found';
  if (status !== 200) return 'failed';
  const rows = body && body.data && Array.isArray(body.data.concepts) ? body.data.concepts : null;
  const row = rows && rows[0];
  if (!row || typeof row !== 'object') return 'failed';
  return row.hasSuperset === true ? 'concept' : 'no-superset';
}

function byName(rows) {
  const code = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const name = (r) => (r && typeof r.name === 'string' && r.name !== '' ? r.name : null);
  return [...(rows || [])].sort((a, b) => {
    const x = name(a);
    const y = name(b);
    if (x === null || y === null) return ((x === null) - (y === null)) || code(String(a.tapestryKey), String(b.tapestryKey));
    return code(x.toLowerCase(), y.toLowerCase()) || code(x, y) || code(String(a.tapestryKey), String(b.tapestryKey));
  });
}

function typeCell(type, WORDS) {
  if (type === null || type === undefined) return { text: '', plain: null, stored: null };
  const word = String(type);
  // Each X117 string reads its plain word, then its stored word in parentheses.
  for (const s of WORDS.X117) {
    const m = /^(.+) \(([^()]+)\)$/.exec(s);
    if (m && m[2] === word) return { text: s, plain: m[1], stored: word };
  }
  return { text: word, plain: null, stored: word };
}

function requiredWords(required, WORDS) {
  if (required === true) return WORDS.X118[0];
  if (required === false) return WORDS.X118[1];
  return '';
}

function valuesFromParts(valuesFrom, WORDS) {
  const list = Array.isArray(valuesFrom) ? valuesFrom : [];
  const parts = list.map((v) => {
    const concept = v && v.concept;
    if (concept) return { text: nameOr(concept.name, WORDS), key: typeof concept.tapestryKey === 'string' ? concept.tapestryKey : null };
    return { text: nameOr(v && v.start && v.start.name, WORDS), key: null };
  });
  if (!parts.length) parts.push({ text: WORDS.X118[2], key: null });
  return { text: parts.map((p) => p.text).join(', '), parts };
}

function listedByWords(listedBy, WORDS) {
  const list = Array.isArray(listedBy) ? listedBy : [];
  if (!list.length) return WORDS.X113[3];
  return list.map((g) => {
    const at = g && Object.prototype.hasOwnProperty.call(LISTED_BY, g.role) ? LISTED_BY[g.role] : null;
    return at === null ? nameOr(g && g.name, WORDS) : WORDS.X113[at];
  }).join(', ');
}

function coreRows(coreNodes, missing) {
  const nodes = Array.isArray(coreNodes) ? coreNodes : [];
  const absent = Array.isArray(missing) ? missing : [];
  return ROLES.flatMap((role) => {
    if (absent.includes(role)) return [{ role, words: ROLE_WORDS[role], node: null }];
    return nodes.filter((x) => x && x.role === role)
      .sort((a, b) => byCode(String(a.tapestryKey), String(b.tapestryKey)))
      .map((node) => ({ role, words: ROLE_WORDS[role], node }));
  });
}

function propertyNotes(rows, schemaFields, concept, WORDS) {
  const notes = [];
  const list = Array.isArray(rows) ? rows : [];
  if (list.length === 1 && list[0] && list[0].primary === true) notes.push(partsOf(WORDS.X120, { concept }));
  const fields = schemaFields && schemaFields.read !== false && Array.isArray(schemaFields.withNoNode) ? schemaFields.withNoNode : [];
  if (fields.length === 1) notes.push(partsOf(WORDS.X119one, { concept, names: fields[0] }));
  else if (fields.length > 1) notes.push(partsOf(WORDS.X119, { concept, n: fields.length.toLocaleString('en-US'), names: fields.join(', ') }));
  return notes;
}

function openingTypes(rows) {
  const types = new Set((rows || []).map((r) => r && r.type).filter((t) => typeof t === 'string' && t !== HAS_ELEMENT));
  return [...types].sort(byWords);
}

// The marks sort's order (PRD D56): Fails, then Could not be checked, then Passes.
const MARK_RANK = { fails: 0, unchecked: 1, passes: 2 };

function cellCheck(checks, conceptKey) {
  const own = (Array.isArray(checks) ? checks : []).filter((c) => c && c.concept && c.concept.tapestryKey === conceptKey);
  return own.find((c) => c.outcome === 'fails') || own.find((c) => c.outcome === 'unchecked') || own.find((c) => c.outcome === 'passes') || null;
}

function markRank(mark) {
  return typeof mark === 'string' && Object.prototype.hasOwnProperty.call(MARK_RANK, mark) ? MARK_RANK[mark] : null;
}

function markCounts(rows, marks) {
  const markOf = (k) => (marks instanceof Map ? marks.get(k) : marks ? marks[k] : undefined);
  const out = { all: 0, passes: 0, fails: 0, unchecked: 0 };
  for (const row of rows || []) {
    out.all += 1;
    const mark = markOf(row.tapestryKey);
    if (markRank(mark) !== null) out[mark] += 1;
  }
  return out;
}

function nextBatch(keys, shown, asked, size) {
  const out = [];
  const taken = new Set();
  for (const k of [...(shown || []), ...(keys || [])]) {
    if (out.length >= size) break;
    if (asked.has(k) || taken.has(k)) continue;
    taken.add(k);
    out.push(k);
  }
  return out;
}

function stripLine(total, missing) {
  return missing === total ? { id: 'X37' } : { id: 'X38', fills: { m: missing, n: total } };
}

module.exports = {
  COUNTED, countWords, namesLine, underLines, moreWords, pageOutcome, byName,
  typeCell, requiredWords, valuesFromParts, listedByWords, ROLE_WORDS, NOT_SET, coreRows, propertyNotes, openingTypes,
  cellCheck, markRank, markCounts, nextBatch, stripLine,
};
