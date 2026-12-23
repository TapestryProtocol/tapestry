/**
 * One word's page: the rules that turn a check of graph check-node into a mark, its reasons and their lines, and the
 * head's and the cards' small rules (ADR tapestry-explorer-read/0005 Decision 5). Each function returns ids and fills,
 * never markup; the page renders them with explorerWords.js's WORDS. A function that shows words takes `WORDS` as its
 * last argument, since this module requires nothing.
 *
 *   markOf(check)                     'passes', 'fails' or 'unchecked' from the check's outcome; null for anything else
 *   reasonsOf(check, answer, WORDS)   the check's reasons, [{ id, form, fills, mono, details }], by D59's rules in
 *                                     order: the cause first (RS11, RS10, RS5 or RS4), then RS1 for a pass, then one
 *                                     sentence a finding for a fail. An "if" finding gives none, and a finding under a
 *                                     "contains" folds into it. A fail left with no sentence gives RS8. `answer` is the
 *                                     whole check-node answer, for its build date and for RS7's second form. `mono`
 *                                     names the path, the name, and each value slot whose value is a list or an object
 *   lineOf(reason)                    the reason's line id: RL1, RL4, RL5, RL6, or null for RS1
 *   linesOf(reasons)                  each reason's line where it shows: a line shared by several reasons of one row
 *                                     shows once, under the last of them; null elsewhere
 *   sentenceOf(reason, WORDS)         the reason's words as parts [{ text, bold, mono }]: the template's bold marks give
 *                                     bold, each slot the reason names in `mono` is a part of its own in mono
 *   valueText(v)                      a string in curly quotes; any other value as JSON
 *   listText(values)                  each value's valueText, joined by ", " with " and " before the last
 *   joinNames(names)                  the names as written, joined the same way
 *   oneOfText(values, WORDS)          "one of " and the values with " or " before the last; past five, the first five,
 *                                     then X82 with how many more (a words gap ADR 0005 names)
 *   kindText(constant)                the constant in lower-case words, a capital starting a new word
 *   dateText(iso)                     day, short month and year, in UTC, as "16 Nov 2026"; null for no date
 *   kindLine(concepts)                K5 with the one concept's name, K6 with the count, null for none
 *   seenFrom(concepts, from)          `from` when it names a concept of the word, else the first concept's key
 *   orderChecks(validationNodes, checks)
 *                                     for each row of the page read, the check of its JSON Schema node for its concept,
 *                                     or null
 *   titleFail(rows, seen, answer, WORDS)
 *                                     the first row of the concept seen from whose check fails, rows as [{ node, check }],
 *                                     with its first reason and that reason's line; null otherwise
 *   typesNote(wordTypes, keys)        X137 for the word types that equal no concept's key, each once, in stored order
 *   wordOutcome(status, body)         what the page read's answer means: word, not-word, not-found, refused or failed
 *
 * Story 6 adds a word's tier and its fields card's rows (ADR tapestry-explorer-read/0006 Decisions 4 and 5):
 *
 *   tierOf(nodes, seen, check)        { id, concept }: the tier line's id for the concept seen from, from the page read's
 *                                     rows and `check`, { answer, failed } or null. TL4 when no row names `seen`; else
 *                                     TL7 when the check failed, TL6 while it has not answered, TL7 for a row of `seen`
 *                                     with no mark; then TL1 when every check of `seen` passes, TL2 when any fails, else
 *                                     TL3
 *   valueOf(v)                        a field's value as the card shows it: null for absent or the empty string ("Not
 *                                     set"); { text } for text as stored, and for a number, true, false or null as JSON;
 *                                     { json } for an object or the empty list; { items } for a list, one item each
 *   fieldsOf(answer, seen, tier, nodes)
 *                                     the card's rows from graph list-node-fields' answer: at TL1 one { field, value }
 *                                     for each field the seen concept's JSON Schemas name, in the rows' order; at every
 *                                     other id Name and Description (X127), or Names and Description (X93) for a
 *                                     concept header. With noSection (the section the JSON lacks), none (no field
 *                                     named, X247), advanced (X128 under the card) and pending (TL6)
 *
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerWord` alias in ui/vite.config.js.
 */

'use strict';

const MARKS = ['passes', 'fails', 'unchecked'];
const WORD_TYPES = 'word.wordTypes';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LINES = { RS2: 'RL6', RS3: 'RL6', RS4: 'RL1', RS5: 'RL1', RS6: 'RL6', RS7: 'RL6', RS8: 'RL6', RS9: 'RL3', RS10: 'RL4', RS11: 'RL5' };
const LEFT_QUOTE = '“';
const RIGHT_QUOTE = '”';
// Past this many values, oneOfText names the first ones and counts the rest.
const SHOWN = 5;

/** Each {slot} of `text` holding its value. */
function slots(text, values) {
  return Object.keys(values).reduce((t, slot) => t.split(`{${slot}}`).join(String(values[slot])), String(text));
}

function reason(id, fills = {}, { form = 0, mono = [], details = null, olderWordSchema = false } = {}) {
  const out = { id, form, fills, mono, details };
  if (olderWordSchema) out.olderWordSchema = true;
  return out;
}

const isWordTypesPath = (at) => at === WORD_TYPES || at.startsWith(`${WORD_TYPES}.`);

/** `mono` with each slot of `values` whose value is a list or an object, shown as JSON in mono (ADR 0005 Decision 5). */
function monoWith(mono, values) {
  return [...mono, ...Object.keys(values).filter((slot) => values[slot] !== null && typeof values[slot] === 'object')];
}

function markOf(check) {
  return check && MARKS.includes(check.outcome) ? check.outcome : null;
}

function valueText(v) {
  if (typeof v === 'string') return `${LEFT_QUOTE}${v}${RIGHT_QUOTE}`;
  return JSON.stringify(v === undefined ? null : v);
}

function joinNames(names) {
  const list = (names || []).map(String);
  if (list.length <= 1) return list.join('');
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

function listText(values) {
  return joinNames((values || []).map(valueText));
}

function oneOfText(values, WORDS) {
  const list = (values || []).map(valueText);
  if (list.length > SHOWN) {
    return `one of ${list.slice(0, SHOWN).join(', ')} ${slots(WORDS.X82, { n: (list.length - SHOWN).toLocaleString('en-US') })}`;
  }
  if (list.length <= 1) return `one of ${list.join('')}`;
  return `one of ${list.slice(0, -1).join(', ')} or ${list[list.length - 1]}`;
}

function kindText(constant) {
  return String(constant).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
}

function dateText(iso) {
  if (typeof iso !== 'string' || iso === '') return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** The sentence of one finding of a fail. */
function findingReason(f, check, answer, WORDS) {
  const at = typeof f.path === 'string' ? f.path : '';
  const params = f.params || {};
  if (f.keyword === 'required') {
    return at === ''
      ? reason('RS3', { name: params.missingProperty }, { mono: ['name'] })
      : reason('RS2', { path: `${at}.${params.missingProperty}` }, { mono: ['path'] });
  }
  if (f.keyword === 'const') {
    const wanted = params.allowedValue;
    const olderWordSchema = Boolean(check && check.olderWordSchema === true && check.concept && check.concept.key === 'word' && isWordTypesPath(at));
    if (Array.isArray(f.holds) && f.holds.length > 0) {
      return reason('RS6', { path: at, value: valueText(wanted), items: listText(f.holds) }, { form: 1, mono: monoWith(['path'], { value: wanted }), olderWordSchema });
    }
    return reason('RS6', { path: at, value: valueText(wanted), 'what it holds': valueText(f.holds) }, { mono: monoWith(['path'], { value: wanted, 'what it holds': f.holds }), olderWordSchema });
  }
  if (f.keyword === 'enum') {
    const olderWordSchema = Boolean(check && check.olderWordSchema === true && check.concept && check.concept.key === 'word' && isWordTypesPath(at));
    // {value} joins the allowed values in words, so it is no one JSON value and stays plain.
    return reason('RS6', { path: at, value: oneOfText(params.allowedValues, WORDS), 'what it holds': valueText(f.holds) }, { mono: monoWith(['path'], { 'what it holds': f.holds }), olderWordSchema });
  }
  if (f.keyword === 'contains' && at === WORD_TYPES && typeof f.wants === 'string' && f.wants !== '') {
    // The second form, when the word passes every JSON Schema of the concept whose key the constant is.
    const theirs = ((answer && answer.checks) || []).filter((c) => c && c.concept && c.concept.key === f.wants);
    if (theirs.length && theirs.every((c) => markOf(c) === 'passes')) {
      const name = check.concept && typeof check.concept.name === 'string' && check.concept.name !== '' ? check.concept.name : WORDS.X84;
      const held = Array.isArray(f.holds) ? listText(f.holds) : valueText(f.holds);
      return reason('RS7', { concept: name, constant: f.wants, 'what they hold': held }, { form: 1 });
    }
    return reason('RS7', { kind: kindText(f.wants) });
  }
  return reason('RS8', {}, { details: typeof f.words === 'string' ? f.words : null });
}

function reasonsOf(check, answer, WORDS) {
  if (!check) return [];
  if (check.cause === 'schema') return [reason('RS11')];
  if (check.cause === 'no-document') return [reason('RS9')];
  if (check.cause === 'unreadable-json') return [reason('RS10')];
  if (check.cause === 'no-json') {
    const date = answer ? dateText(answer.builtAt) : null;
    return [date ? reason('RS5', { date }) : reason('RS4')];
  }
  if (check.outcome === 'passes') return [reason('RS1')];
  if (check.outcome !== 'fails') return [];
  const findings = (Array.isArray(check.findings) ? check.findings : []).filter((f) => f && f.keyword !== 'if');
  const containers = findings.filter((f) => f.keyword === 'contains' && typeof f.schemaPath === 'string').map((f) => `${f.schemaPath}/`);
  const own = findings.filter((f) => !(typeof f.schemaPath === 'string' && containers.some((p) => f.schemaPath.startsWith(p))));
  const out = own.map((f) => findingReason(f, check, answer, WORDS));
  return out.length ? out : [reason('RS8')];
}

function lineOf(r) {
  if (r && r.olderWordSchema === true) return 'RL2';
  return (r && LINES[r.id]) || null;
}

function linesOf(reasons) {
  const lines = (reasons || []).map(lineOf);
  return lines.map((l, i) => (l && lines.lastIndexOf(l) === i ? l : null));
}

function sentenceOf(r, WORDS) {
  const entry = WORDS[r.id];
  const template = Array.isArray(entry) ? entry[r.form || 0] : entry;
  const fills = r.fills || {};
  const mono = r.mono || [];
  const out = [];
  String(template).split('**').forEach((segment, i) => {
    const bold = i % 2 === 1;
    for (const piece of segment.split(/(\{[^{}]+\})/)) {
      const slot = /^\{([^{}]+)\}$/.exec(piece);
      if (!slot) {
        if (piece) out.push({ text: piece, bold, mono: false });
        continue;
      }
      const value = fills[slot[1]];
      if (value === null || value === undefined) throw new Error(`explorerWord.sentenceOf: no value for {${slot[1]}} in ${r.id}`);
      out.push({ text: String(value), bold, mono: mono.includes(slot[1]) });
    }
  });
  return out;
}

function kindLine(concepts, opts) {
  if (opts && opts.relationshipRecord === true) return { id: 'K19', fills: {} };
  if (!Array.isArray(concepts) || concepts.length === 0) return null;
  if (concepts.length === 1) return { id: 'K5', fills: { concept: concepts[0].name } };
  return { id: 'K6', fills: { n: concepts.length.toLocaleString('en-US') } };
}

function seenFrom(concepts, from, routeFrom = null) {
  if (!Array.isArray(concepts) || concepts.length === 0) return null;
  if (typeof from === 'string' && from !== '' && concepts.some((c) => c.tapestryKey === from)) return from;
  if (typeof routeFrom === 'string' && routeFrom !== '' && concepts.some((c) => c.tapestryKey === routeFrom)) return routeFrom;
  return concepts[0].tapestryKey;
}

function orderChecks(validationNodes, checks) {
  const list = Array.isArray(checks) ? checks : [];
  return (validationNodes || []).map((row) => list.find((c) => c && c.schema && c.concept
    && c.schema.tapestryKey === row.tapestryKey && c.concept.tapestryKey === row.concept) || null);
}

function titleFail(rows, seen, answer, WORDS) {
  const row = (rows || []).find((r) => r && r.node && r.node.concept === seen && markOf(r.check) === 'fails');
  if (!row) return null;
  const first = reasonsOf(row.check, answer, WORDS)[0];
  return { row, reason: first, line: lineOf(first) };
}

function typesNote(wordTypes, keys) {
  if (!Array.isArray(wordTypes)) return null;
  const known = new Set((keys || []).filter((k) => typeof k === 'string'));
  const names = [];
  for (const t of wordTypes) {
    if (typeof t === 'string' && known.has(t)) continue;
    const name = typeof t === 'string' ? t : JSON.stringify(t);
    if (!names.includes(name)) names.push(name);
  }
  if (names.length === 0) return null;
  if (names.length === 1) return { id: 'X137', form: 1, fills: { name: names[0] } };
  return { id: 'X137', form: 0, fills: { names: joinNames(names) } };
}

function wordOutcome(status, body) {
  if (status === 401 || status === 403) return 'refused';
  // As explorerConcept.js's pageOutcome reads them: a key that names no node, a change entry's, or a key that is no
  // tapestryKey at all. Any other 404 or 400, such as a route that never loaded, says nothing of the word.
  const code = body && typeof body.code === 'string' ? body.code : null;
  if (status === 404 && code === 'unknown-node') return 'not-found';
  if (status === 400 && code === 'invalid-input' && body.input === 'node') return 'not-found';
  if (status !== 200) return 'failed';
  const concepts = body && body.data ? body.data.concepts : null;
  if (!Array.isArray(concepts)) return 'failed';
  // An Atom has concepts and is no word: the answer's isWord says so (ADR node-reduction-verdict/0002 Decision 6).
  return concepts.length && body.data.isWord !== false ? 'word' : 'not-word';
}

function tierOf(nodes, seen, check) {
  const tier = (id) => ({ id, concept: seen });
  const rows = (nodes || []).filter((r) => r && r.concept === seen);
  if (rows.length === 0) return tier('TL4');
  const answer = check && check.answer ? check.answer : null;
  if (check && check.failed) return tier('TL7');
  if (!answer) return tier('TL6');
  const marks = orderChecks(rows, answer.checks).map(markOf);
  if (marks.includes(null)) return tier('TL7');
  if (marks.every((m) => m === 'passes')) return tier('TL1');
  return tier(marks.includes('fails') ? 'TL2' : 'TL3');
}

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function valueOf(v) {
  if (v === undefined || v === '') return null;
  if (typeof v === 'string') return { text: v };
  if (Array.isArray(v)) {
    if (v.length === 0) return { json: '[]' };
    return { items: v.map((item) => (typeof item === 'string' ? { text: item } : item !== null && typeof item === 'object' ? { json: JSON.stringify(item) } : { text: JSON.stringify(item) })) };
  }
  if (isObject(v)) return { json: JSON.stringify(v) };
  return { text: JSON.stringify(v) };
}

function fieldsOf(answer, seen, tier, nodes) {
  const a = answer || {};
  const S = isObject(a.sections) ? a.sections : {};
  const concept = (Array.isArray(a.concepts) ? a.concepts : []).find((c) => c && c.tapestryKey === seen);
  const k = concept && typeof concept.key === 'string' && concept.key !== '' ? concept.key : null;
  const section = (name) => (name !== null && own(S, name) && isObject(S[name]) ? S[name] : null);
  // The first section of `names` whose `field` gives a value: neither absent, null nor the empty string.
  const first = (field, names) => {
    for (const name of names) {
      const s = section(name);
      if (s && own(s, field) && s[field] !== null && s[field] !== '') return valueOf(s[field]);
    }
    return null;
  };
  const noSection = a.json === 'held' && k !== null && !own(S, k) ? k : null;
  let rows;
  let none = false;
  if (tier === 'TL1') {
    const fields = [];
    const schemas = Array.isArray(a.schemas) ? a.schemas : [];
    for (const row of nodes || []) {
      if (!row || row.concept !== seen) continue;
      const s = schemas.find((x) => x && x.schema && x.concept && x.schema.tapestryKey === row.tapestryKey && x.concept.tapestryKey === seen);
      for (const f of s && Array.isArray(s.fields) ? s.fields : []) if (!fields.includes(f)) fields.push(f);
    }
    const values = section(k);
    rows = noSection ? [] : fields.map((field) => ({ field, value: values && own(values, field) ? valueOf(values[field]) : null }));
    none = noSection === null && fields.length === 0;
  } else if (a.header) {
    const header = section('conceptHeader');
    rows = [
      { words: 'X93', form: 0, names: header && isObject(header.oNames) ? header.oNames : null },
      { words: 'X93', form: 2, value: first('description', [k, 'conceptHeader', 'word']) },
    ];
  } else {
    rows = [
      { words: 'X127', form: 0, value: first('name', [k, 'word']) },
      { words: 'X127', form: 1, value: first('description', [k, 'word']) },
    ];
  }
  return { rows, noSection, none, advanced: tier !== 'TL1' && tier !== 'TL6', pending: tier === 'TL6' };
}

module.exports = {
  markOf, reasonsOf, lineOf, linesOf, sentenceOf,
  valueText, listText, joinNames, oneOfText, kindText, dateText,
  kindLine, seenFrom, orderChecks, titleFail, typesNote, wordOutcome,
  tierOf, valueOf, fieldsOf,
};
