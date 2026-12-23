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
 *   T4 the MCP public-text patterns catch private labels in titles, comments, and records while allowing public test-plan labels
 *   T5 no file under clients/mcp/src/, test/mcp-server*.test.js, or MCP stories/decisions holds a private label (including comments)
 *   T6 every MCP exception file still exists and still matches its exact excepted count
 */

const fs = require('fs');
const path = require('path');
const S = require('../helpers/graphOpsSuite');

const { ROOT, assert, stripComments } = S;
const { test, run } = S.makeSuite('operations: no task-board ids in the operations\' texts');

const ROOTS = ['src/operations', 'clients/cli/src'];
const PATTERNS = [/\b[A-Z]\d{1,2}\.\d+(\.[a-z])?\b/g, /\bP-\d+\b/g];

// Files that keep an id because the line is copied into the graph-rule firmware files by src/firmware/graph-rules.js,
// and changing it would change firmware. Each names the ids it keeps; it stays here until firmware changes with it.
const FEEDS_FIRMWARE = {
};

const MCP_CODE_ROOTS = ['clients/mcp/src', 'clients/mcp/bin'];
const MCP_TEST_FILES = ['test/mcp-server.test.js', 'test/mcp-server-http.test.js', 'clients/mcp/README.md'];
const MCP_DOC_ROOTS = ['engineering-team/stories/mcp-server', 'engineering-team/decisions/mcp-server'];
const MCP_PRIVATE_LABEL_PATTERNS = [
  ...PATTERNS,
  /\b[XY]\d{1,2}(?:[_-]\d+)?\b/gi,
  /\bFindings?(?:\s+(?:No\.?\s*|#))?\s*\d+\b/gi,
  /\bRequirements?(?:\s+(?:No\.?\s*|#))?\s*\d+\b/gi,
  /\([HSMXY]\d+(?:\s*,\s*[HSMXY]\d+)*\)/g,
  /\([HSMXY]\d+[;,]/g,
  /\(ruling\s+\d+(?:\s*[;,][^)]*)?\)/gi,
  /(?:\/Users\/|\/home\/)[A-Za-z0-9._-]+/g,
  /\bAntigravity\b/gi,
];

// Fair public uses in MCP docs and older tests that match a pattern above, each with its exact count and reason.
const MCP_PUBLIC_EXCEPTIONS = {
  'engineering-team/decisions/mcp-server/0003-streamable-http-and-oauth-signin.md': [
    { id: '(S1)', count: 1, reason: 'Names public test S1 defined in engineering-team/stories/mcp-server/3-mcp-server-http-oauth.test-plan.md.' },
  ],
  'engineering-team/stories/mcp-server/6-oversized-body-413-arrives.md': [
    { id: 'finding 4', count: 1, reason: 'Refers to public review engineering-team/reviews/mcp-server/6-oversized-body-413-arrives.md (round 1).' },
    { id: 'Finding 4', count: 1, reason: 'Refers to public review engineering-team/reviews/mcp-server/6-oversized-body-413-arrives.md (round 1).' },
    { id: 'Findings 1', count: 1, reason: 'Refers to public review engineering-team/reviews/mcp-server/6-oversized-body-413-arrives.md (round 1).' },
  ],
  'engineering-team/stories/mcp-server/6-oversized-body-413-arrives.test-plan.md': [
    { id: 'finding 4', count: 4, reason: 'Refers to public review engineering-team/reviews/mcp-server/6-oversized-body-413-arrives.md (round 1).' },
  ],
  'test/mcp-server-http.test.js': [
    { id: 'finding 4', count: 1, reason: 'Existing title of L7 referring to public review engineering-team/reviews/mcp-server/6-oversized-body-413-arrives.md (round 1).' },
  ],
};

function filesUnderWithExt(rel, ext) {
  const dir = path.join(ROOT, rel);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const r = path.posix.join(rel, e.name);
    if (e.isDirectory()) return filesUnderWithExt(r, ext);
    return e.isFile() && e.name.endsWith(ext) ? [r] : [];
  });
}

function mcpPublicFiles() {
  return [
    ...MCP_CODE_ROOTS.flatMap((r) => filesUnderWithExt(r, '.js')),
    ...MCP_TEST_FILES,
    ...MCP_DOC_ROOTS.flatMap((r) => filesUnderWithExt(r, '.md')),
  ];
}

/** Each private label in full MCP text (including comments): { line, id, text }. */
function mcpLabelsIn(src) {
  const found = [];
  src.split('\n').forEach((text, i) => {
    for (const p of MCP_PRIVATE_LABEL_PATTERNS) {
      for (const m of text.matchAll(p)) found.push({ line: i + 1, id: m[0], text: text.trim() });
    }
  });
  return found;
}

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
    const keeps = FEEDS_FIRMWARE[rel] || [];
    for (const f of idsIn(fs.readFileSync(path.join(ROOT, rel), 'utf8'))) {
      if (!keeps.includes(f.id)) problems.push(`${rel}:${f.line}: ${f.id}: ${f.text.slice(0, 120)}`);
    }
  }
  assert(!problems.length, `${problems.length} task-board id(s) in operation code; name the operation instead:\n        ${problems.join('\n        ')}`);
});

test('T3 every file listed still exists, and a FEEDS_FIRMWARE file holds no id but the ones it keeps', () => {
  const listed = Object.keys(FEEDS_FIRMWARE);
  const missing = listed.filter((rel) => !fs.existsSync(path.join(ROOT, rel)));
  assert(!missing.length, `listed but gone, take them off the list: ${missing.join(', ')}`);
  const stale = [];
  for (const [rel, keeps] of Object.entries(FEEDS_FIRMWARE)) {
    const ids = new Set(idsIn(fs.readFileSync(path.join(ROOT, rel), 'utf8')).map((f) => f.id));
    for (const id of keeps) if (!ids.has(id)) stale.push(`${rel} keeps ${id}, which it no longer holds`);
  }
  assert(!stale.length, stale.join('; '));
});

test('T4 the MCP public-text patterns catch private labels in titles, comments, and records while allowing public test-plan labels', () => {
  const caught = mcpLabelsIn([
    "test('X99_9: sample title (M9) and (H9) and (H8; RFC 7591)', () => {});",
    '// Finding 99, Findings 98, finding #97, Finding No. 96, (S9), (M9, S8), (ruling 9)',
    '/* Requirement 95, requirements 94, Y98, X97-2, x96_1, /Users/example, /home/example */',
    'Record line naming A99.99 and P-999.',
  ].join('\n')).map((f) => f.id);
  for (const id of [
    'X99_9', '(M9)', '(H9)', '(H8;', 'Finding 99', 'Findings 98', 'finding #97', 'Finding No. 96',
    '(S9)', '(M9, S8)', '(ruling 9)', 'Requirement 95', 'requirements 94', 'Y98', 'X97-2', 'x96_1',
    '/Users/example', '/home/example', 'A99.99', 'P-999',
  ]) {
    assert(caught.includes(id), `missed ${id}; caught ${caught.join(', ')}`);
  }
  const allowed = mcpLabelsIn([
    "test('HW7: plain wording and GATE5 and WP6 and OP3 and FG4 and P2_OFF', () => {});",
    '// Public plans define HW8, HW18, D1, F1, K6, R7, A4, C4, L7, W3, G1, S1, T3, O1, M3, U1, P6, E10, SF3',
    'PKCE S256, RFC 7591, -x509, ADR mcp-server/0007, version 2.1.3.',
  ].join('\n'));
  assert(!allowed.length, `caught public label: ${allowed.map((f) => `${f.line}: ${f.id}`).join('; ')}`);
});

test('T5 no file under clients/mcp/src/, test/mcp-server*.test.js, or MCP stories/decisions holds a private label (including comments)', () => {
  const files = mcpPublicFiles();
  assert(files.length >= 25, `expected at least 25 MCP public files; found ${files.length}`);
  const problems = [];
  for (const rel of files) {
    const hits = mcpLabelsIn(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    const budget = new Map((MCP_PUBLIC_EXCEPTIONS[rel] || []).map((e) => [e.id, e.count]));
    for (const f of hits) {
      const rem = budget.get(f.id) || 0;
      if (rem > 0) {
        budget.set(f.id, rem - 1);
      } else {
        problems.push(`${rel}:${f.line}: ${f.id}: ${f.text.slice(0, 120)}`);
      }
    }
  }
  assert(!problems.length, `${problems.length} private label(s) in MCP public files:\n        ${problems.join('\n        ')}`);
});

test('T6 every MCP exception file still exists and still matches its exact excepted count', () => {
  const listed = Object.keys(MCP_PUBLIC_EXCEPTIONS);
  const missing = listed.filter((rel) => !fs.existsSync(path.join(ROOT, rel)));
  assert(!missing.length, `listed but gone, take them off the list: ${missing.join(', ')}`);
  const stale = [];
  for (const [rel, entries] of Object.entries(MCP_PUBLIC_EXCEPTIONS)) {
    const counts = new Map();
    for (const f of mcpLabelsIn(fs.readFileSync(path.join(ROOT, rel), 'utf8'))) {
      counts.set(f.id, (counts.get(f.id) || 0) + 1);
    }
    for (const e of entries) {
      const got = counts.get(e.id) || 0;
      if (got !== e.count) stale.push(`${rel} expects ${e.count} of ${e.id} (${e.reason}), found ${got}`);
    }
  }
  assert(!stale.length, stale.join('; '));
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
