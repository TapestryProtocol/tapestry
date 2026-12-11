'use strict';
/**
 * Story security-auth-exposure #28: retire the cypher-shell helper.
 *   Story: engineering-team/stories/security-auth-exposure/28-retire-the-cypher-shell-helper.md
 *   Plan:  engineering-team/stories/security-auth-exposure/28-retire-the-cypher-shell-helper.test-plan.md
 *
 * Stack-free: it reads the tree with `git ls-files` and fs, loads answer-failure.js, process-label.js and the
 * child_process stand-in, and runs no script. This file names the helper and its old stand-in to check they are gone,
 * so the searches leave it out.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SELF = path.relative(ROOT, __filename);

const HELPER = 'src/lib/cypher-shell.js';
const OLD_STANDIN = 'test/helpers/cypherShellStandIn.js';
const STANDIN = 'test/helpers/childProcessStandIn.js';
const STORY13_SUITE = 'test/one-helper-runs-cypher-shell.test.js';
const LATER_SUITES = ['test/customer-graperank-on-the-driver.test.js', 'test/delete-all-relationships-on-the-driver.test.js'];
const REGISTRY = 'src/manage/taskQueue/taskRegistry.json';
const AMENDED = [
  'engineering-team/decisions/security-auth-exposure/0007-no-secret-on-a-command-line.md',
  'engineering-team/decisions/security-auth-exposure/0008-failure-answers-are-fixed-sentences.md',
];

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (x) => JSON.stringify(x);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/** Every git-tracked file, relative to the root. Fails rather than reading nothing. */
function trackedFiles() {
  const r = spawnSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
  if (r.error || r.status !== 0) throw new Error(`git ls-files did not run (${r.error ? r.error.message : r.stderr}); this suite needs git`);
  const files = r.stdout.split('\0').filter(Boolean);
  assert(files.length > 1000, `git ls-files listed ${files.length} files; expected the whole tree`);
  return files;
}

/** The tracked text files that exist, as { rel, text }: no vendored files, no binaries. */
function textFiles(filter) {
  return trackedFiles()
    .filter((rel) => !rel.startsWith('node_modules/') && !rel.includes('/node_modules/') && filter(rel))
    .filter((rel) => fs.existsSync(path.join(ROOT, rel)) && fs.statSync(path.join(ROOT, rel)).isFile())
    .map((rel) => ({ rel, buf: fs.readFileSync(path.join(ROOT, rel)) }))
    .filter(({ buf }) => !buf.subarray(0, 8000).includes(0))
    .map(({ rel, buf }) => ({ rel, text: buf.toString('utf8') }));
}

/** Story 13's scan, which this story keeps: its sweep, its file walk, its code-line reader and its allow-list. */
const scan = () => require(path.join(ROOT, STORY13_SUITE));

/* ─────────────── AC-1: the helper is gone ─────────────── */

test('AC-1 the helper and its stand-in are not in the tree or in git\'s list of files', () => {
  const tracked = new Set(trackedFiles());
  const problems = [];
  for (const rel of [HELPER, OLD_STANDIN]) {
    if (fs.existsSync(path.join(ROOT, rel))) problems.push(`${rel} is in the tree`);
    if (tracked.has(rel)) problems.push(`${rel} is in git's list of files`);
  }
  assert(problems.length === 0, problems.join('; '));
});

// A require of either file: a string ending in its path, given to require or require.resolve, directly, through
// path.join, or through a constant that holds it.
const TARGETS = [
  { name: 'the helper', re: /lib\/cypher-shell(?:\.js)?(?![\w-])/ },
  { name: 'the old stand-in', re: /helpers\/cypherShellStandIn(?:\.js)?(?![\w-])/ },
];
const { codeOnly } = require('./helpers/failureAnswersScan');

/**
 * Each require of either file in a source, as `<rel>:<line> requires <target>`. The calls and constants are found in
 * the source with its comments and the text inside its literals blanked (codeOnly, which keeps every offset), so a
 * require written inside a string, as a test's control, is not one; what a call or a constant holds is then read from
 * the source at the same offsets.
 */
function requiresOf(rel, src) {
  const code = codeOnly(src);
  const lineAt = (i) => src.slice(0, i).split('\n').length;
  // The text from an opening parenthesis at `open` to its match, balanced on the blanked code.
  const argAt = (open) => {
    let depth = 0;
    for (let k = open; k < code.length; k++) {
      if (code[k] === '(') depth++;
      else if (code[k] === ')' && --depth === 0) return src.slice(open + 1, k);
    }
    return src.slice(open + 1);
  };
  // Constants that hold either path: `const X = '…lib/cypher-shell…'` or `= path.join(…, '…')`, to the statement's end.
  const holders = [];
  for (const m of code.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g)) {
    const from = m.index + m[0].length;
    const end = code.slice(from).search(/[;\n]/);
    const value = src.slice(from, end < 0 ? src.length : from + end);
    for (const t of TARGETS) if (t.re.test(value)) holders.push({ name: m[1], target: t.name });
  }
  const found = [];
  for (const m of code.matchAll(/\brequire(?:\.resolve)?\s*\(/g)) {
    const arg = argAt(m.index + m[0].length - 1);
    const at = `${rel}:${lineAt(m.index)}`;
    for (const t of TARGETS) if (t.re.test(arg)) found.push(`${at} requires ${t.name}`);
    for (const h of holders) if (new RegExp(`(^|[^\\w$])${h.name.replace(/\$/g, '\\$')}([^\\w$]|$)`).test(codeOnly(arg))) found.push(`${at} requires ${h.target}`);
  }
  return found;
}

test('AC-1 no JavaScript under src/, lib/, bin/ or test/ requires the helper or its stand-in', () => {
  const files = textFiles((rel) => /^(src|lib|bin|test)\//.test(rel) && /\.(js|mjs|cjs|ts)$/.test(rel) && rel !== SELF);
  assert(files.length > 500, `the search read only ${files.length} files`);
  const found = files.flatMap((f) => requiresOf(f.rel, f.text));
  assert(found.length === 0, `these lines require a retired file:\n        - ${found.join('\n        - ')}`);
});

test('AC-1 the require patterns catch each spelling of a require of the two files', () => {
  const spellings = [
    ["const { runCypherShell } = require('../../lib/cypher-shell');", 'the helper'],
    ['const h = require("../lib/cypher-shell.js");', 'the helper'],
    ['const h = require(`../../../lib/cypher-shell`);', 'the helper'],
    ["const p = require.resolve(path.join(ROOT, 'src/lib/cypher-shell.js'));", 'the helper'],
    ["const HELPER = path.join(ROOT, 'src/lib/cypher-shell.js');\nconst h = require(HELPER);", 'the helper'],
    ["const CSI_FILE = path.join(ROOT, 'test/helpers/cypherShellStandIn.js');\nconst s = require(CSI_FILE).install([]);", 'the old stand-in'],
    ["const s = require('./helpers/cypherShellStandIn');", 'the old stand-in'],
  ];
  for (const [src, target] of spellings) {
    const found = requiresOf('src/x.js', src);
    assert(found.length === 1 && found[0].endsWith(target), `${show(src)}: ${show(found)}`);
  }
  const passed = [
    "// require('../lib/cypher-shell') was the old way",
    "const SHELL_HELPER = path.join(ROOT, 'src/lib/cypher-shell.js');\nconst loaded = !!require.cache[SHELL_HELPER];",
    "const s = require('./helpers/childProcessStandIn');",
    "const x = require('../lib/cypher-shell-tools');",
    // A control that holds a require as text, as story 13's and story 27's suites do.
    'const helperRequire = sweep([{ rel: \'src/x.js\', src: "const { runCypherShell } = require(\'../../lib/cypher-shell\');" }]);',
  ];
  for (const src of passed) {
    const found = requiresOf('src/x.js', src);
    assert(found.length === 0, `${show(src)} is flagged: ${show(found)}`);
  }
});

/* ─────────────── AC-2: the scan stays, with no exception ─────────────── */

test("AC-2 story 13's scan allows no file to start cypher-shell", () => {
  const { ALLOWED_TO_NAME } = scan();
  assert(ALLOWED_TO_NAME instanceof Set, "story 13's suite does not export its allow-list");
  assert(ALLOWED_TO_NAME.size === 0, `the scan still allows ${show([...ALLOWED_TO_NAME])} to start cypher-shell`);
});

test("AC-2 the scan reads more than 100 files, finds no start, and flags a start planted at the helper's old path and in process-label.js", () => {
  const { sweep, sourceFiles } = scan();
  const files = sourceFiles();
  assert(files.length > 100, `the scan read only ${files.length} files`);
  const { starts } = sweep(files);
  assert(starts.length === 0, `these lines start cypher-shell:\n        - ${starts.join('\n        - ')}`);
  const start = "function run(q) { return require('child_process').execFileSync('cypher-shell', [q], { env: process.env }); }";
  for (const rel of [HELPER, 'src/lib/process-label.js']) {
    const r = sweep([{ rel, src: start }]);
    assert(r.starts.length === 1, `a start planted in ${rel}: ${show(r.starts)}`);
  }
});

/* ─────────────── AC-3: a failure's reason comes from the error's kind ─────────────── */

test('AC-3 answer-failure.js does not name CypherShellError or the helper', () => {
  const src = read('src/lib/answer-failure.js');
  const named = src.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /CypherShellError|lib\/cypher-shell/.test(l)).map(([n]) => n);
  assert(named.length === 0, `src/lib/answer-failure.js names them at line(s) ${named.join(', ')}`);
});

/** reasonOf from a copy of answer-failure.js, loaded fresh from a temp folder so the real module is not touched. */
function reasonOfFrom(src) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'csr-'));
  try {
    const file = path.join(dir, 'answer-failure.js');
    fs.writeFileSync(file, src);
    for (const dep of (src.match(/require\(\s*['"]\.\/([\w-]+)['"]\s*\)/g) || [])) {
      const name = dep.match(/\.\/([\w-]+)/)[1];
      fs.copyFileSync(path.join(ROOT, 'src/lib', `${name}.js`), path.join(dir, `${name}.js`));
    }
    return require(file).reasonOf;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const named = (name, reason) => Object.assign(new Error('fa'), { name, reason });

test('AC-3 an error named CypherShellError with a listed reason gets unexpected, and a FixedFailure keeps its reason', () => {
  const { reasonOf } = require(path.join(ROOT, 'src/lib/answer-failure.js'));
  for (const reason of ['timed out', 'not installed', 'sign-in refused', 'Neo4j unreachable']) {
    const got = reasonOf(named('CypherShellError', reason));
    assert(got === 'unexpected', `an error named CypherShellError with reason ${show(reason)}: ${show(got)}`);
    const kept = reasonOf(named('FixedFailure', reason));
    assert(kept === reason, `a FixedFailure with reason ${show(reason)}: ${show(kept)}`);
  }
  // Control: the old line put back in a copy reads the CypherShellError's reason, so this test tells the two apart.
  const src = read('src/lib/answer-failure.js');
  const line = /if \(e\.name === 'FixedFailure'\) return typeof e\.reason === 'string' \? e\.reason : 'unexpected';/;
  assert(line.test(src), "answer-failure.js has no line reading a FixedFailure's reason in the form this control rewrites");
  const old = src.replace(line, "if (e.name === 'CypherShellError' || e.name === 'FixedFailure') return typeof e.reason === 'string' ? e.reason : 'unexpected';");
  assert(reasonOfFrom(old)(named('CypherShellError', 'timed out')) === 'timed out', 'the control: the old line does not read the reason');
});

/* ─────────────── AC-4: the label stays while a script runs the program ─────────────── */

test('AC-4 the cypher-shell label stays, and a registry task runs a shell script that starts the program', () => {
  const { processLabel, LABELS } = require(path.join(ROOT, 'src/lib/process-label.js'));
  assert(LABELS.includes('cypher-shell'), `LABELS: ${show(LABELS)}`);
  assert(processLabel(['/usr/bin/cypher-shell', '-a', 'neo4j://x']) === 'cypher-shell', 'cypher-shell is not labelled cypher-shell');
  assert(processLabel('cypher-shell --format plain') === 'cypher-shell', 'a cypher-shell command line is not labelled cypher-shell');
  const reg = JSON.parse(read(REGISTRY));
  const tasks = reg.tasks || reg;
  const starts = /^(?!\s*#).*\bcypher-shell\b/m;
  const running = Object.entries(tasks)
    .filter(([, t]) => t && typeof t.script_relative_path === 'string' && t.script_relative_path.endsWith('.sh'))
    .filter(([, t]) => { const p = path.join(ROOT, 'src', t.script_relative_path); return fs.existsSync(p) && starts.test(fs.readFileSync(p, 'utf8')); })
    .map(([id]) => id);
  assert(running.length > 0, 'no registry task runs a shell script that starts cypher-shell: the label can go (story 28, "The label stays")');
});

/* ─────────────── AC-5: the later suites stand without the helper ─────────────── */

/** What only cypher-shell needed, in a stand-in's code (comments not read). */
const CYPHER_BEHAVIOURS = [
  { name: 'a cypher flag', re: /\.cypher\b|\bcypher\s*:/ },
  { name: 'a default count answer', re: /count\\n0/ },
  { name: 'the address refusal', re: /NEO4J_ADDRESS|NEO4J_URI/ },
  { name: 'the cypher-shell not-found text', re: /cypher-shell: not found/ },
  { name: 'a test for the program by name', re: /cypher-shell/ },
];
function behavioursIn(src) {
  const { codeLines } = scan();
  const found = [];
  for (const l of codeLines(src)) for (const b of CYPHER_BEHAVIOURS) if (b.re.test(l.text)) found.push(`${l.n}: ${b.name}`);
  return found;
}

test('AC-5 the child_process stand-in has no cypher-shell behaviour', () => {
  assert(fs.existsSync(path.join(ROOT, STANDIN)), `${STANDIN} is missing`);
  const found = behavioursIn(read(STANDIN));
  assert(found.length === 0, `${STANDIN} still has:\n        - ${found.join('\n        - ')}`);
  // Control: each behaviour put back is found.
  const planted = [
    "call.cypher = isCypher(call);",
    "return { stdout: call.cypher ? 'count\\n0\\n' : '' };",
    "if (env.NEO4J_ADDRESS !== undefined && env.NEO4J_URI !== undefined) return { fail: 'exit' };",
    "return failed(127, null, `/bin/sh: 1: cypher-shell: not found\\n${stderr}`);",
    "const isCypher = (call) => path.basename(call.file) === 'cypher-shell';",
    "if (rule.cypher === true && !x) continue;",
  ];
  for (const p of planted) assert(behavioursIn(p).length > 0, `the control misses ${show(p)}`);
  assert(behavioursIn('// records every call, so a suite can see a cypher-shell start\nconst a = 1;').length === 0, 'a comment is flagged');
  // On the stand-in itself: a cypher-shell call answers like any other, with no refusal, and is recorded without a flag.
  const standIn = require(path.join(ROOT, STANDIN));
  const cp = require('child_process');
  const s = standIn.install([]);
  try {
    const out = cp.execSync('cypher-shell -u neo4j "RETURN 1"', { encoding: 'utf8' });
    assert(out === '', `an unmatched cypher-shell call answers ${show(out)}`);
    cp.execFileSync('cypher-shell', ['RETURN 1'], { env: { NEO4J_ADDRESS: 'a', NEO4J_URI: 'b' }, encoding: 'utf8' });
    const calls = s.takeCalls();
    assert(calls.length === 2 && calls.every((c) => !('cypher' in c)), `the recorded calls: ${show(calls)}`);
    // A missing program, started through a shell, is named by the command's own first word.
    s.setRules([{ match: '^neo4j-admin', fail: 'missing' }]);
    let err = null;
    try { cp.execSync('neo4j-admin dbms info', { encoding: 'utf8' }); } catch (e) { err = e; }
    assert(err && err.status === 127 && /\/bin\/sh: 1: neo4j-admin: not found/.test(err.stderr), `a missing program: ${show(err && { status: err.status, stderr: err.stderr })}`);
  } finally {
    standIn.uninstall();
  }
});

test('AC-5 the suites of stories 25 and 26 have no record-before mode and no run of the old code', () => {
  const problems = [];
  for (const rel of LATER_SUITES) {
    const src = read(rel);
    for (const [what, re] of [['--record-before', /--record-before/], ['recordBefore', /\brecordBefore\b/], ['a run of the old code', /\bold\s*:\s*true\b|[{,]\s*old\s*=\s*false\b/], ["story 13's fixture", /one-helper-runs-cypher-shell\/before\.json/], ['the old stand-in', /cypherShellStandIn|CSI_SCENARIO/]]) {
      if (re.test(src)) problems.push(`${rel} holds ${what}`);
    }
    if (!/childProcessStandIn/.test(src)) problems.push(`${rel} does not use ${STANDIN}`);
  }
  assert(problems.length === 0, problems.join('; '));
});

/* ─────────────── AC-6: the records say so ─────────────── */

test('AC-6 ADR 0007 and ADR 0008 each have an amendment for this story', () => {
  const problems = [];
  for (const rel of AMENDED) {
    const src = read(rel);
    const at = src.search(/^## Amendment 2026-12-11: the helper is gone/m);
    if (at < 0) { problems.push(`${rel} has no "## Amendment 2026-12-11: the helper is gone"`); continue; }
    const body = src.slice(at).split(/\n## /)[0];
    if (!body.includes('stories/security-auth-exposure/28-retire-the-cypher-shell-helper.md')) problems.push(`${rel}'s amendment does not name story 28's file`);
  }
  assert(problems.length === 0, problems.join('; '));
});

/**
 * Records of the past, and the test files that name a retired term to check it is gone or to recall what a fixture
 * was recorded with. Each entry must exist, so the list holds no stale entry, and the list must equal PINNED_NOT_LIVING,
 * so widening it changes the test's own assertion. Every other file under test/ is searched.
 */
const NOT_LIVING = [
  'engineering-team/stories/', 'engineering-team/reviews/', 'engineering-team/decisions/', 'engineering-team/audits/',
  'ledger/', 'docs/loom/',
  'test/answer-failure.test.js', 'test/count-routes-on-the-driver.test.js', 'test/customer-graperank-on-the-driver.test.js',
  'test/delete-all-relationships-on-the-driver.test.js', 'test/event-sync-on-the-driver.test.js',
  'test/instance-status-reads-on-the-driver.test.js', 'test/one-helper-runs-cypher-shell.test.js',
  'test/scripts-nothing-runs-are-gone.test.js',
];
const PINNED_NOT_LIVING = [
  'docs/loom/', 'engineering-team/audits/', 'engineering-team/decisions/', 'engineering-team/reviews/',
  'engineering-team/stories/', 'ledger/', 'test/answer-failure.test.js', 'test/count-routes-on-the-driver.test.js',
  'test/customer-graperank-on-the-driver.test.js', 'test/delete-all-relationships-on-the-driver.test.js',
  'test/event-sync-on-the-driver.test.js', 'test/instance-status-reads-on-the-driver.test.js',
  'test/one-helper-runs-cypher-shell.test.js', 'test/scripts-nothing-runs-are-gone.test.js',
];
const notLiving = (rel) => NOT_LIVING.some((p) => rel === p || (p.endsWith('/') && rel.startsWith(p)));
const RETIRED_TERMS = /lib\/cypher-shell(?![\w-])|\brunCypherShell(?:Sync)?\b|\bCypherShellError\b|\bcypherShellStandIn\b/;
const SAYS_GONE = /\b(gone|deleted|retired|removed)\b/i;

function livingMentions(files) {
  const found = [];
  for (const f of files) {
    f.text.split('\n').forEach((line, i) => {
      if (RETIRED_TERMS.test(line) && !SAYS_GONE.test(line)) found.push(`${f.rel}:${i + 1}`);
    });
  }
  return found;
}

test("AC-6 no living doc or source names the helper's file or exports as present", () => {
  const files = textFiles((rel) => rel !== SELF && !notLiving(rel));
  assert(files.length > 500, `the search read only ${files.length} files`);
  const found = livingMentions(files);
  assert(found.length === 0, `these lines name the helper as present:\n        - ${found.join('\n        - ')}`);
  // Control: a planted line is found, and the same line saying the helper is gone passes.
  assert(livingMentions([{ rel: 'docs/DEVELOPMENT.md', text: 'Queries run through `src/lib/cypher-shell.js`.' }]).length === 1, 'the control misses a planted line');
  assert(livingMentions([{ rel: 'docs/DEVELOPMENT.md', text: '`src/lib/cypher-shell.js` is gone (story 28).' }]).length === 0, 'a line saying the helper is gone is flagged');
});

test('AC-6 each path left out of the search is there, the list is the pinned one, and test/ and src/ are searched', () => {
  const missing = NOT_LIVING.filter((p) => !fs.existsSync(path.join(ROOT, p)));
  assert(missing.length === 0, `stale entries: ${missing.join(', ')}`);
  assert(show([...NOT_LIVING].sort()) === show([...PINNED_NOT_LIVING].sort()), `the list is ${show([...NOT_LIVING].sort())}`);
  for (const rel of ['test/registry.js', 'test/helpers/childProcessStandIn.js', 'src/lib/answer-failure.js', 'docs/DEVELOPMENT.md']) {
    assert(!notLiving(rel), `${rel} is left out of the search`);
  }
});

/* ─────────────── Run ─────────────── */

async function run() {
  console.log('\n--- cypher-shell helper retired (epic security-auth-exposure, Story 28) ---');
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      pass++;
    } catch (err) {
      console.log(`  FAIL  ${name}\n        ${err.message}`);
      failures.push({ name, message: err.message });
      fail++;
    }
  }
  console.log(`\ncypher-shell-helper-retired: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  process.exitCode = 1; // cleared only by a summary with no failures
  run().then(({ fail }) => { process.exitCode = fail === 0 ? 0 : 1; }).catch((e) => { console.error(e); process.exitCode = 1; });
}

module.exports = { run };
