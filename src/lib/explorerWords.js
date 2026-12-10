/**
 * Every string the Explorer shows in stories tapestry-explorer-read/1 and /2, keyed by its id in
 * product-team/guides/tapestry-explorer-design-words.md (ADR tapestry-explorer-read/0001 Decision 8, ADR
 * tapestry-explorer-read/0002 Decision 7).
 *
 * Each value keeps the words file's string exactly, its {slots} and its **bold** marks included. `fill` puts the
 * values in. `parts` puts them in and gives the bold marks as parts, for a page that shows a name in bold.
 * test/tapestry-explorer-lib.test.js and test/tapestry-explorer-table-lib.test.js compare this module with the words
 * file, so a string cannot drift from it.
 *
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerWords` alias in ui/vite.config.js.
 */

'use strict';

const WORDS = {
  K1: { kind: 'Graph · everything this instance holds', title: 'Whole graph' },
  CP1: 'A concept is a category of words. Its elements are the words that belong to it.',
  X1: 'Explorer',
  X2: 'Your instance',
  X3: 'You are an admin here',
  X5: 'Account menu',
  X6: 'The Explorer shows everything this graph holds, whichever you choose.',
  X21: 'Checking who is signed in…',
  X212: 'The Explorer could not check who is signed in.',
  X22: 'Only the owner or an admin can open the Explorer on {host}.',
  X24: 'You are signed in as {account name}.',
  X25: "Sign in as the owner or an admin, or ask the instance's owner to add you as an admin. This address opens the same page afterwards.",
  X26: 'Sign in as the owner or an admin to open the Explorer on {host}.',
  X27: 'This address opens the same page after you sign in.',
  X28: 'Sign in',
  X29: 'You are signed out. Sign in again and you will come back to this page.',
  X33: 'Try again',
  X40: ['Not counted', 'Not read'],
  X43: 'The Explorer could not read {name}.',
  X70: ['Show all', 'Show less'],
  X71: ['Previous', 'Next'],
  X72: '{a} to {b} of {n}',
  X73: '{m} of {n} {things}',
  X74: '{a} to {b} of {m} that match, of {n}',
  X75: 'Row {n} of {n}',
  X76: 'Go to page',
  X77: 'Reading rows {a} to {b}…',
  X78: ['Sort', 'A to Z', 'Z to A', 'Low to high', 'High to low'],
  X79: 'Filter these concepts by name',
  X80: 'No {thing} here has “{text}” in its name.',
  X84: 'no name of its own',
  X85: 'Reading the concepts of this graph…',
  X86: ['Name', 'Sets', 'Properties', 'Elements', 'Sits under'],
  X87: ['All {n}', 'The concept **word** and what sits under it {n}', 'Outside the concept **word** {n}', 'No superset in this graph {n}'],
  X88: 'This is the concept **word**',
  X89: 'Under **{concept}**, then **{concept}**',
  X90: 'Under **{concept}**. Outside the concept **word**',
  X91: 'Under no other concept. Outside the concept **word**',
  X92: 'No superset in this graph',
  L20: ['{n} concepts', '1 concept'],
  AN2: ['Show the description of {name}', 'Hide the description of {name}'],
  AN3: ['Sort by {column}', 'Sort by {column}, {state}'],
  B34: 'Clear the filter',
  L16: {
    title: 'No concepts yet.',
    body: 'The concepts of {graph} will show here. You add concepts on the Dashboard, outside the Explorer, or an agent adds them.',
  },
};

// The values that fill the slots these stories fill: {name} in X43 for the table and for its counts (B34), {graph}
// in L16, {thing} in X80 and {things} in X73.
const FILLS = {
  concepts: 'the concepts of this graph',
  counts: 'the counts',
  graph: 'this graph',
  thing: 'concept',
  things: 'concepts',
};

// Puts each value in its {slot}. Throws when a slot has no value, so a page never shows a bare brace.
function fill(template, values = {}) {
  return template.replace(/\{([^{}]+)\}/g, (_, slot) => {
    const value = Object.prototype.hasOwnProperty.call(values, slot) ? values[slot] : null;
    if (value === null || value === undefined) throw new Error(`explorerWords.fill: no value for {${slot}}`);
    return String(value);
  });
}

// A string's words as parts, [{ text, bold }]: the text between two bold marks is bold. Each part is filled as `fill`
// fills, after the marks are read, so a value that holds "**" stays plain text. Throws when a slot has no value.
function parts(template, values = {}) {
  return template.split('**').map((text, i) => ({ text: fill(text, values), bold: i % 2 === 1 }));
}

module.exports = { WORDS, FILLS, fill, parts };
