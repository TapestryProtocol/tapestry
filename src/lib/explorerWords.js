/**
 * Every string the Explorer shows in story tapestry-explorer-read/1, keyed by its id in
 * product-team/guides/tapestry-explorer-design-words.md (ADR tapestry-explorer-read/0001 Decision 8).
 *
 * Each value keeps the words file's string exactly, its {slots} included, and `fill` puts the values in.
 * test/tapestry-explorer-lib.test.js compares this module with the words file, so a string cannot drift from it.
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
  X40: 'Not counted',
  X43: 'The Explorer could not read {name}.',
  X84: 'no name of its own',
  X85: 'Reading the concepts of this graph…',
  X86: ['Name', 'Sets', 'Properties', 'Elements'],
  L16: {
    title: 'No concepts yet.',
    body: 'The concepts of {graph} will show here. You add concepts on the Dashboard, outside the Explorer, or an agent adds them.',
  },
};

// The values that fill the slots this story fills: {name} in X43 for the table and for its counts (B34), and {graph}
// in L16.
const FILLS = {
  concepts: 'the concepts of this graph',
  counts: 'the counts',
  graph: 'this graph',
};

// Puts each value in its {slot}. Throws when a slot has no value, so a page never shows a bare brace.
function fill(template, values = {}) {
  return template.replace(/\{([^{}]+)\}/g, (_, slot) => {
    const value = Object.prototype.hasOwnProperty.call(values, slot) ? values[slot] : null;
    if (value === null || value === undefined) throw new Error(`explorerWords.fill: no value for {${slot}}`);
    return String(value);
  });
}

module.exports = { WORDS, FILLS, fill };
