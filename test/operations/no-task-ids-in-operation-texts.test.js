'use strict';
/**
 * No task-board ids in the code under src/operations/ and clients/cli/src/, above all in the texts agents read.
 *
 * The repo keeps task-board ids (shapes like A10.34, A10.21.a, G6.9, P-210) to docs/loom/. An operation's summary,
 * description, refusals, notes and the CLI's words are read by agents, who cannot look such an id up, so an id there
 * is noise; an operation is named by its name ("export nostr", "graph copy-node (to come)").
 *
 * Stack-free: it reads files as text and opens nothing. Comments are taken out first with the suites' shared
 * stripComments (test/helpers/graphOpsSuite.js), which keeps every line where it was and keeps strings, template
 * literals and regular expressions whole, so a // inside a string is not taken for a comment. Only code is checked:
 * an id in a comment is out of this guard's reach.
 *
 *   T1 the patterns catch each shape of id, in a string and a template, and leave a comment, a version and a word alone
 *   T2 no .js file under src/operations/ or clients/cli/src/ holds an id outside a comment, but those listed below
 *   T3 every file listed below still exists, and a FEEDS_FIRMWARE file holds no id but the ones it keeps
 */

const fs = require('fs');
const path = require('path');
const S = require('../helpers/graphOpsSuite');

const { ROOT, assert, stripComments } = S;
const { test, run } = S.makeSuite('operations: no task-board ids in the operations\' texts');

const ROOTS = ['src/operations', 'clients/cli/src'];
const PATTERNS = [/\b[A-Z]\d{1,2}\.\d+(\.[a-z])?\b/g, /\bP-\d+\b/g];

// Files not cleaned yet: other work is changing them now. A later change cleans each and takes it off this list.
const EXEMPT = [
  'src/operations/catalog/graph/delete-node.js',
  'src/operations/catalog/graph/_removal.js',
];

// Files that keep an id because the line is copied into the graph-rule firmware files by src/firmware/graph-rules.js,
// and changing it would change firmware. Each names the ids it keeps; it stays here until firmware changes with it.
const FEEDS_FIRMWARE = {
};

function jsFilesUnder(rel) {
  const dir = path.join(ROOT, rel);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const r = path.posix.join(rel, e.name);
    if (e.isDirectory()) return jsFilesUnder(r);
    return e.isFile() && e.name.endsWith('.js') ? [r] : [];
  });
}

/** Each id in the code of `src` (comments taken out): { line, id, text }. */
function idsIn(src) {
  const found = [];
  stripComments(src).split('\n').forEach((text, i) => {
    for (const p of PATTERNS) for (const m of text.matchAll(p)) found.push({ line: i + 1, id: m[0], text: text.trim() });
  });
  return found;
}

test('T1 the patterns catch each shape of id, in a string and a template, and leave a comment, a version and a word alone', () => {
  const caught = idsIn([
    "const a = 'export nostr (A10.34) sends one';",
    'const b = `update-node (A10.21.a) and ${x} (A11.4)`;',
    'const c = "see G6.9 and P-210";',
  ].join('\n')).map((f) => f.id);
  for (const id of ['A10.34', 'A10.21.a', 'A11.4', 'G6.9', 'P-210']) assert(caught.includes(id), `missed ${id}; caught ${caught.join(', ')}`);
  const left = idsIn([
    '// A10.34 in a line comment',
    '/* A10.21.a in a block comment',
    '   and G6.9 on its second line */',
    "const s = 'v1.0.0, section 5.43, ES2022, utf-8, PIPE-1';",
  ].join('\n'));
  assert(!left.length, `caught what is no id: ${left.map((f) => `${f.line}: ${f.id}`).join('; ')}`);
  // A // inside a string is kept as the string, so an id after it is still caught.
  const url = idsIn("const u = 'http://host/A10.34';").map((f) => f.id);
  assert(url.includes('A10.34'), 'an id after a // inside a string was taken for a comment');
});

test('T2 no .js file under src/operations/ or clients/cli/src/ holds an id outside a comment, but those listed', () => {
  const files = ROOTS.flatMap(jsFilesUnder);
  assert(files.length > 50, `found only ${files.length} files under ${ROOTS.join(' and ')}`);
  const problems = [];
  for (const rel of files) {
    if (EXEMPT.includes(rel)) continue;
    const keeps = FEEDS_FIRMWARE[rel] || [];
    for (const f of idsIn(fs.readFileSync(path.join(ROOT, rel), 'utf8'))) {
      if (!keeps.includes(f.id)) problems.push(`${rel}:${f.line}: ${f.id}: ${f.text.slice(0, 120)}`);
    }
  }
  assert(!problems.length, `${problems.length} task-board id(s) in operation code; name the operation instead:\n        ${problems.join('\n        ')}`);
});

test('T3 every file listed still exists, and a FEEDS_FIRMWARE file holds no id but the ones it keeps', () => {
  const listed = [...EXEMPT, ...Object.keys(FEEDS_FIRMWARE)];
  const missing = listed.filter((rel) => !fs.existsSync(path.join(ROOT, rel)));
  assert(!missing.length, `listed but gone, take them off the list: ${missing.join(', ')}`);
  const stale = [];
  for (const [rel, keeps] of Object.entries(FEEDS_FIRMWARE)) {
    const ids = new Set(idsIn(fs.readFileSync(path.join(ROOT, rel), 'utf8')).map((f) => f.id));
    for (const id of keeps) if (!ids.has(id)) stale.push(`${rel} keeps ${id}, which it no longer holds`);
  }
  assert(!stale.length, stale.join('; '));
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
