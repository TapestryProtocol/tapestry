'use strict';
/**
 * rules list-rules — the rulebook's rules, what the operations do with each, and whether the graph's copy is up to date
 * (catalog §4; story graph-operations-first-slice #51, ADR graph-operations-first-slice/0051).
 *
 * A read. The words are the firmware's graph-rule element files', which are made from docs/GRAPH_RULES.md; what a rule
 * refuses, and whether it is checked and repaired, are its rule file's; `installed` is firmware install's own comparison
 * (src/firmware/element-sync.js) of the element in the graph with the file. It changes nothing and records nothing.
 *
 *   listed({ book, loaded, installed })  the rules, as answered (pure)
 */

const graph = require('../../graph');
const { loadRules } = require('../../rules');
const K = require('../graph/_concepts');
const E = require('../graph/_elements');
const X = require('./_rules');

const INSTALLED = Object.freeze({ unchanged: 'same', update: 'differs', create: 'missing', blocked: 'blocked' });
const WORDS = Object.freeze(['says', 'kind', 'refusesOrReports', 'enforcedBy', 'status', 'source']);

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const words = (description) => ({ type: 'string', nullable: true, description });

const RULE = Object.freeze({
  type: 'object',
  required: ['number', 'name', ...WORDS, 'refuses', 'refusals', 'checked', 'repaired', 'installed'],
  properties: {
    number: { type: 'integer', nullable: true, description: "Its number in the rulebook; null when its file can't be read, or the rulebook lacks it" },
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
    checked: { type: 'boolean', description: 'Whether rules check can run it' },
    repaired: { type: 'boolean', description: 'Whether rules repair makes a fix for some of its findings' },
    installed: { type: 'string', nullable: true, enum: ['same', 'differs', 'missing', 'blocked', null], description: "The graph's element for it, as the next firmware install would find it; null when there is nothing to compare" },
  },
});

/** The elements firmware install would look at for each name, by the pattern of its own elementsNamed (src/firmware/install.js): those named so in the class thread of the instance's own graph rule concept → Map<name, [{ uuid, json }]>. */
async function elementsNamed(read, header, names) {
  const { INIT, PROP, TERM } = K.rel();
  const rows = await read(
    `MATCH (h:NostrEvent|TapestryNode {uuid: $header})-[:${INIT}]->(:Superset)-[:${PROP}*0..5]->()-[:${TERM}]->(e:NostrEvent|ListItem)
     WHERE e.name IN $names
     WITH DISTINCT e
     OPTIONAL MATCH (e)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
     RETURN e.name AS name, e.uuid AS uuid, head(collect(t.value)) AS json`,
    { header, names },
  );
  const out = new Map();
  for (const r of rows) out.set(r.name, [...(out.get(r.name) || []), { uuid: r.uuid, json: r.json }]);
  return out;
}

/** What the next firmware install would find for each rule of the book → Map<name, same | differs | missing | blocked>; empty with nothing to compare. */
async function installedOf(read, book) {
  const firmware = require('../../../api/normalize/firmware');
  const { planElement } = require('../../../firmware/element-sync');
  const files = book.filter((r) => r.json);
  const header = files.length ? firmware.conceptUuid('graph-rule') : null;
  if (!header) return new Map();
  const nameOf = (r) => E.installName(r.json) || r.name; // the name install gives the element
  const found = await elementsNamed(read, header, files.map(nameOf));
  const ta = firmware.getTAPubkey();
  return new Map(files.map((r) => [r.name, INSTALLED[planElement({ json: r.json, found: found.get(nameOf(r)) || [], ta }).action]]));
}

function listed({ book, loaded, installed }) {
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
      checked: !!rule && typeof rule.scan === 'function',
      repaired: !!rule && rule.fixes === true,
      installed: installed.get(name) || null,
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
    "Answers each rule of the rulebook, `docs/GRAPH_RULES.md`, by number, retired ones too: what it says, its kind, whether it refuses a write or only reports, what enforces it, its status and its source, in the rulebook's words.",
    'Then what this instance does with it. `refuses` and `refusals` are its rule file\'s; `refuses` is null for a rule with none loaded, though something else may enforce it. `checked` is whether `rules check` can run it, and `repaired` whether `rules repair` makes a fix for some of its findings. Go by these two where a rule\'s own words say something is still to come.',
    "Then the graph's own copy, the element firmware installs for each rule. `installed` is what the next firmware install would find: `same`, it holds what the rule's file does; `differs`, the instance's own element holds other JSON, or JSON that can't be read, so install would sign it again; `missing`, there is none, so install would make it; `blocked`, only another author's element has the name, so install would leave it; or null, when there is nothing to compare: the rule's file can't be read, the rulebook lacks the rule, or the instance has no assistant key.",
    "The rules come from the files of the firmware this instance runs, so they are as new as its code, whatever the graph holds. `bookRead` is false when none of those files can be read: the answer then has no numbers and no words, and holds the rules the code holds, with any named by a file that couldn't be read. With some unreadable, only theirs are missing. It changes nothing and records nothing.",
  ].join('\n\n'),
  inputs: {},
  result: {
    description: "Whether any of the rulebook's files could be read, and the rules by number",
    schema: {
      type: 'object',
      required: ['bookRead', 'rules'],
      properties: {
        bookRead: { type: 'boolean', description: "Whether any of the rulebook's files could be read" },
        rules: { type: 'array', items: RULE },
      },
    },
  },
  refusals: [],

  async run() {
    const book = X.bookItems(X.bookDir());
    const installed = await installedOf((cypher, params) => graph.read(cypher, params), book);
    return { bookRead: book.some((r) => r.json), rules: listed({ book, loaded: loadRules().rules, installed }) };
  },

  listed,
};
