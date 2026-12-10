/**
 * The concept page's rules, as pure functions a node suite can drive (ADR tapestry-explorer-read/0003 Decisions 7, 8
 * and 10). Each function that shows words takes `WORDS`, explorerWords.js's, as its last argument, since this module
 * requires nothing.
 *
 *   countWords(which, n, WORDS)       a count's words on "Overview": X94, or W6 for one; thousands with a comma
 *   namesLine(names, WORDS)           the "Names" row: X93's second string, or the half of it the header holds; null
 *                                     with no form
 *   underLines(placement, name, WORDS)  the card "Under which concepts" as lines of parts [{ text, bold }]: one X96
 *                                     line a step, then X97 for outside and under-none; X88 for the word; none for
 *                                     no superset. A name the read could not give reads X84
 *   moreWords(names, WORDS)           a cell's list in words: the first two names, then X82 with the rest's number
 *   pageOutcome(status, body)         what the page read's answer means: concept, no-superset, not-found, other-kind,
 *                                     refused or failed (Decision 7)
 *   byName(rows)                      a new list by name A to Z without case, then as written, then by tapestryKey,
 *                                     a row with no name last
 *
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerConcept` alias in ui/vite.config.js.
 */

'use strict';

const COUNTED = ['sets', 'properties', 'elements'];

/** Each {slot} of `text` holding its value, a missing value left as the slot. */
function slots(text, values) {
  return Object.keys(values).reduce((t, slot) => t.split(`{${slot}}`).join(values[slot]), text);
}

/** A template as parts [{ text, bold }], the bold marks read first and each slot filled after, so a value stays plain. */
function partsOf(template, values) {
  return template.split('**').map((text, i) => ({ text: slots(text, values), bold: i % 2 === 1 }));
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

function underLines(placement, name, WORDS) {
  const reading = placement ? placement.reading : null;
  const named = (x) => (typeof x === 'string' && x !== '' ? x : WORDS.X84);
  if (reading === 'is-word') return [partsOf(WORDS.X88, {})];
  if (reading === 'under-none') return [partsOf(WORDS.X97, { concept: named(name) })];
  if (reading !== 'reaches-word' && reading !== 'outside') return [];
  const chain = placement.chain || [];
  const steps = placement.steps || [];
  const lines = chain.map((to, i) => {
    const step = steps[i] || {};
    return partsOf(WORDS.X96, {
      A: named(i === 0 ? name : chain[i - 1] && chain[i - 1].name),
      B: named(to && to.name),
      'superset of A': named(step.superset && step.superset.name),
      'set of B': named(step.set && step.set.name),
    });
  });
  if (reading === 'outside') lines.push(partsOf(WORDS.X97, { concept: named(name) }));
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

module.exports = { countWords, namesLine, underLines, moreWords, pageOutcome, byName };
