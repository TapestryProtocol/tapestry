'use strict';
/**
 * rules list-rules — the rulebook's rules and what the operations do with each (catalog §4; story
 * graph-operations-first-slice #51, ADR graph-operations-first-slice/0051).
 *
 * A read. The rules and their words are the graph's: the graph-rule concept's elements, as the installed-firmware reader
 * answers them (story graph-operations-first-slice #111, ADR graph-operations-first-slice/0111 Decision 4), which
 * callOperation has loaded. What a rule refuses, and whether it is checked and repaired, are its rule file's, less what
 * the `retired` list takes away (story graph-operations-first-slice #106, ADR graph-operations-first-slice/0106
 * Decision 8). It makes no read of its own, changes nothing and records nothing. When the reader's last load failed it
 * fails, as its own read did before.
 *
 *   listed({ book, loaded, retired })  the rules, as answered (pure)
 */

const { loadRules } = require('../../rules');
const R = require('../../../lib/installedFirmware');
const X = require('./_rules');

const WORDS = Object.freeze(['says', 'kind', 'refusesOrReports', 'enforcedBy', 'status', 'source']);

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const words = (description) => ({ type: 'string', nullable: true, description });

const RULE = Object.freeze({
  type: 'object',
  required: ['number', 'name', ...WORDS, 'refuses', 'refusals', 'retired', 'checked', 'repaired'],
  properties: {
    number: { type: 'integer', nullable: true, description: "Its number in the rulebook; null when its element in the graph can't be read, or the graph's rulebook lacks it" },
    name: { type: 'string', description: 'Its name' },
    says: words('What it asks for'),
    kind: words('What kind of rule it is, and what it is about'),
    refusesOrReports: words('Whether it refuses a write or only reports, in words'),
    enforcedBy: words('What enforces it'),
    status: words('enforced, proposed or retired'),
    source: words('The decision it comes from'),
    refuses: { type: 'boolean', nullable: true, description: "Whether its rule file refuses a write; null when no rule file for it is loaded, though something else may enforce it, as the database does tapestry-key-unique" },
    refusals: {
      type: 'array',
      description: 'What a write that breaks it is refused with',
      items: { type: 'object', required: ['code', 'status', 'when'], properties: { code: { type: 'string' }, status: { type: 'integer' }, when: { type: 'string' } } },
    },
    retired: { type: 'boolean', description: "Whether the rule was dropped from the firmware's rules and is no longer checked here: neither rules check nor rules repair runs it, whatever its rule file holds, and rules check-brain judges the firmware's rules. It isn't the rulebook's `status`, which can call a rule retired on its own" },
    checked: { type: 'boolean', description: 'Whether rules check can run it: false for a rule with no scan, and for a retired one' },
    repaired: { type: 'boolean', description: 'Whether rules repair makes a fix for some of its violations: false for a retired one, whatever its rule file plans' },
  },
});

function listed({ book, loaded, retired = X.RETIRED }) {
  const inBook = new Map(book.map((r) => [r.name, r]));
  const code = new Map(loaded.map((r) => [r.name, r]));
  const rank = (n) => (inBook.has(n) && inBook.get(n).number !== null ? inBook.get(n).number : Infinity);
  const names = [...new Set([...inBook.keys(), ...code.keys()])].sort((a, b) => (rank(a) === rank(b) ? byKey(a, b) : rank(a) - rank(b)));
  return names.map((name) => {
    const entry = inBook.get(name) || { number: null, json: null };
    const item = entry.json && isObject(entry.json.graphRule) ? entry.json.graphRule : {};
    const rule = code.get(name) || null;
    return {
      number: entry.number,
      name,
      ...Object.fromEntries(WORDS.map((w) => [w, typeof item[w] === 'string' && item[w] ? item[w] : null])),
      refuses: rule ? rule.refuses : null,
      refusals: rule ? rule.refusals.map(({ code: c, status, when }) => ({ code: c, status, when })) : [],
      // A retired rule isn't checked, scan or not (ADR graph-operations-first-slice/0101 Decision 16), nor repaired,
      // whatever its file plans (ADR graph-operations-first-slice/0106 Decision 8).
      retired: retired.includes(name),
      checked: !!rule && typeof rule.scan === 'function' && !retired.includes(name),
      repaired: !!rule && rule.fixes === true && !retired.includes(name),
    };
  });
}

module.exports = {
  group: 'rules',
  name: 'list-rules',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "List the rulebook's rules: what each asks for, whether it refuses a write or only reports, and whether the check runs it",
  description: [
    "Answers each rule of the rulebook the graph holds, which firmware makes from `docs/GRAPH_RULES.md`, by number, those whose `status` is retired too: what it says, its kind, whether it refuses a write or only reports, what enforces it, its status and its source, in the rulebook's words.",
    'Then what this instance does with it. `refuses` and `refusals` are its rule file\'s; `refuses` is null for a rule with none loaded, though something else may enforce it. `retired` is whether the rule was dropped from the firmware\'s rules and is no longer checked here: neither `rules check` nor `rules repair` runs it, and `rules check-brain` judges the firmware\'s rules. It isn\'t the rulebook\'s `status`: a rule the rulebook marks retired answers `status` retired, and `retired` false while this instance still runs it. A retired rule\'s other fields are the rulebook\'s and its file\'s words from before, so an operation they name as its guard may no longer run it. `checked` is whether `rules check` can run it, and `repaired` whether `rules repair` makes a fix for some of its violations. Go by these where a rule\'s own words say something is still to come.',
    "The rules come from this instance's graph: each is an element of the graph-rule concept, which firmware installs, so they are as new as the firmware the graph holds. With the list lifecycle seed-firmware writes, the elements it names count; with none, the instance's own. `bookRead` is false when no rule can be read from the graph, as when it holds none or the instance has no SBA key: the answer then has no numbers and no words, and holds the rules the code holds. An element that can't be read is listed by its name, with no number and no words. When the graph can't be read, it fails, and it fails too when the last read of the graph failed, rather than answer an older rulebook as the graph's. It changes nothing and records nothing.",
  ].join('\n\n'),
  inputs: {},
  result: {
    description: "Whether any of the graph's rules could be read, and the rules by number (`rules`)",
    schema: {
      type: 'object',
      required: ['bookRead', 'rules'],
      properties: {
        bookRead: { type: 'boolean', description: "Whether any rule could be read from the graph-rule concept's elements" },
        rules: { type: 'array', items: RULE },
      },
    },
  },
  refusals: [],

  async run() {
    // A failed load leaves the last snapshot, or none (ADR graph-operations-first-slice/0111 Decision 4, review round 1).
    const failed = R.problems().find((p) => p.code === 'load-failed');
    if (failed) throw new Error(`the rulebook can't be read from the graph. ${failed.message}`);
    const book = R.graphRules();
    return { bookRead: book.some((r) => r.json), rules: listed({ book, loaded: loadRules().rules }) };
  },

  listed,
};
