/**
 * Every string the Explorer shows in stories tapestry-explorer-read/1, /2 and /3, keyed by its id in
 * product-team/guides/tapestry-explorer-design-words.md (ADR tapestry-explorer-read/0001 Decision 8, ADR
 * tapestry-explorer-read/0002 Decision 7, ADR tapestry-explorer-read/0003 Decision 10). A row with several strings is
 * a list, in the words file's order.
 *
 * Each value keeps the words file's string exactly, its {slots} and its **bold** marks included. `fill` puts the
 * values in. `parts` puts them in and gives the bold marks as parts, for a page that shows a name in bold. `within`
 * puts one template inside another's slot, for a fill that holds bold and a slot of its own.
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
  X79: ["Filter these concepts by name", "Filter these nodes by name", "Filter these elements by name", "Filter these sets by name", "Filter these properties by field name", "Filter these relationships by the name at either end"],
  X80: 'No {thing} here has “{text}” in its name.',
  X84: 'no name of its own',
  X85: ["Reading the concepts of this graph…", "Reading the nodes of this graph…", "Reading the elements of the concept **{concept}**…", "Reading {name}…"],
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
  // Story tapestry-explorer-read/3 (ADR tapestry-explorer-read/0003 Decision 10): the concept page.
  K3: { kind: "Concept · a category of words", sentence: "Its elements are the words that belong to it. Its sets are named groups of those elements. Its properties are the fields those elements have." },
  L4: "Tabs of {name}",
  W6: ["1 set", "1 property", "1 element"],
  X49: "No node in this graph has this tapestryKey.",
  X50: "The key {tapestryKey} names nothing here. A tapestryKey names a node on one instance only.",
  X51: ["Check the key, or search by name.", "Search the whole graph", "Go to Concepts"],
  X82: "and {n} more",
  X93: ["Names", "{singular} (singular) · {plural} (plural)", "Description"],
  X94: ["{n} sets", "{n} properties", "{n} elements"],
  X95: "Under which concepts",
  X96: "The concept **{A}** sits under the concept **{B}**: {superset of A} sits inside {set of B}.",
  X97: "The concept **{concept}** is outside the concept **word**. The JSON Schema of the concept **word** does not check its elements. The Explorer cannot change this.",
  X98: ["Tapestries that list this concept", "No tapestry lists this concept."],
  X100: "This concept header has no superset in this graph, so it has no sets, properties or elements here.",
  X102: ["Name", "Directly in these sets", "Checked against the JSON Schema of **{concept}**"],
  X107: "No elements yet.",
  X108: "The words that belong to the concept **{concept}** will show here. You add elements on the Dashboard, outside the Explorer, or an agent adds them.",
  X121: ["Name", "Sits inside", "Elements directly in it"],
  X148: "No set",
  X177: ["Overview", "Elements", "Sets", "Properties", "Core nodes", "Relationships", "Pictures"],
  X183: ["concept header", "superset", "JSON Schema", "property", "set", "JSON Schema · validation node"],
  CP4: "Named groups of the elements of the concept **{concept}**. The superset holds them all.",
  L16: {
    title: 'No concepts yet.',
    body: 'The concepts of {graph} will show here. You add concepts on the Dashboard, outside the Explorer, or an agent adds them.',
  },
};

// The values that fill the slots these stories fill: {name} in X43 for the table and for its counts (B34), {graph}
// in L16, {thing} in X80 and {things} in X73. Story 3 adds {name} for the concept page's reads, in X43 and X85's
// fourth form, and the nouns of its two tables. elementsOf and setsOf hold a {concept} slot of their own, for `within`.
const FILLS = {
  concepts: 'the concepts of this graph',
  counts: 'the counts',
  graph: 'this graph',
  thing: 'concept',
  things: 'concepts',
  thisConcept: 'this concept',
  under: 'the concepts this concept sits under',
  tapestries: 'the tapestries that list this concept',
  elementsOf: 'the elements of the concept **{concept}**',
  setsOf: 'the sets of the concept **{concept}**',
  elementThing: 'element',
  elementThings: 'elements',
  setThing: 'set',
  setThings: 'sets',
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

// `template` with its {slot} holding `inner` as written: inner's bold marks and its own slots are kept, for `parts` to
// fill. Split and join, so a "$&" in inner stays as typed.
function within(template, slot, inner) {
  return String(template).split(`{${slot}}`).join(String(inner));
}

module.exports = { WORDS, FILLS, fill, parts, within };
