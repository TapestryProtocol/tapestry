'use strict';
/**
 * Story security-auth-exposure #27: remove the scripts nothing runs.
 *   Story: engineering-team/stories/security-auth-exposure/27-remove-the-scripts-nothing-runs.md
 *   Plan:  engineering-team/stories/security-auth-exposure/27-remove-the-scripts-nothing-runs.test-plan.md
 *
 * Stack-free: it reads the tree with `git ls-files` and fs, and runs no script. This file holds every deleted path and
 * every search term, so the search leaves this file out.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SELF = path.relative(ROOT, __filename);

/** The 12 files, and the three folders they leave empty. */
const DELETED = [
  'src/pipeline/reconcile/createReconciliationQueue.js',
  'src/pipeline/reconcile/createReconciliationQueue.js.backup',
  'src/pipeline/reconcile/createReconciliationQueue.js.bak',
  'src/pipeline/reconcile/note.md',
  'src/pipeline/reconcile/processReconciliationQueue.js',
  'src/pipeline/reconcile/runFullReconciliation.sh',
  'src/neo4jDbHealth/logNeo4jMetrics.js',
  'src/neo4jDbHealth/logNeo4jMetrics.sh',
  'src/neo4jDbHealth/neo4jMaintenance.js',
  'src/neo4jDbHealth/neo4jMaintenance.sh',
  'src/manage/deleteRels/deleteFollows/deleteFollows.js',
  'src/manage/deleteRels/deleteFollows/deleteFollows.sh',
];
const FOLDERS = ['src/pipeline/reconcile', 'src/neo4jDbHealth', 'src/manage/deleteRels/deleteFollows'];

/**
 * What a caller or a doc would write. The six names without their extension, which no live file shares; the folders;
 * and the reconcile folder by two patterns, so that src/api/pipeline/reconcile/ (the live route handler) and
 * src/pipeline/reconciliation/ (the live reconciliation) do not match, while a path held in $..._PIPELINE_DIR does.
 */
const TERMS = [
  { name: 'createReconciliationQueue', re: /createReconciliationQueue/ },
  { name: 'processReconciliationQueue', re: /processReconciliationQueue/ },
  { name: 'runFullReconciliation', re: /runFullReconciliation/ },
  { name: 'logNeo4jMetrics', re: /logNeo4jMetrics/ },
  { name: 'neo4jMaintenance', re: /neo4jMaintenance/ },
  { name: 'deleteFollows', re: /deleteFollows/ },
  { name: 'neo4jDbHealth', re: /neo4jDbHealth/ },
  { name: 'the reconcile folder', re: /(?<!api\/)pipeline\/reconcile(?![A-Za-z])/ },
  { name: 'the reconcile folder after PIPELINE_DIR', re: /PIPELINE_DIR\}?\/reconcile(?![A-Za-z])/ },
];

/**
 * Records of the past, which name these files as they were and are not edited. Each must exist, so the list holds no
 * stale entry, and the list must equal PINNED_EXCLUSIONS, so widening it means changing the test's own assertion. The
 * living files under engineering-team/ (the workflows, roles, templates, epics, designs, README.md, follow-ups.md) are
 * searched.
 */
const EXCLUDED = [
  { prefix: 'engineering-team/stories/', why: 'the stories and the intake log record what was true when written' },
  { prefix: 'engineering-team/reviews/', why: 'reviews record what the reviewer read at the time' },
  { prefix: 'engineering-team/decisions/', why: 'ADRs record the code their decision was made against' },
  { prefix: 'engineering-team/audits/', why: 'audits record the tree as it stood on their date' },
  { prefix: 'ledger/', why: 'dated open-item notes; an open one that names a deleted file must say it is gone (below)' },
  { prefix: 'docs/loom/', why: 'the breakdowns that planned this work, this story included' },
  { prefix: 'docs/legacy/', why: "the prototype's docs, marked deprecated by their README" },
  { prefix: 'docs/TAGGING_EDGES_HANDOFF.md', why: 'a closed handoff that listed the reconcile folder as dead' },
  { prefix: 'CODEBASE_ANALYSIS.md', why: 'a snapshot generated on 2026-02-27' },
];
const PINNED_EXCLUSIONS = [
  'CODEBASE_ANALYSIS.md',
  'docs/TAGGING_EDGES_HANDOFF.md',
  'docs/legacy/',
  'docs/loom/',
  'engineering-team/audits/',
  'engineering-team/decisions/',
  'engineering-team/reviews/',
  'engineering-team/stories/',
  'ledger/',
];
const excluded = (rel) => EXCLUDED.some((e) => rel === e.prefix || (e.prefix.endsWith('/') && rel.startsWith(e.prefix)));

/**
 * The registry's four reconcile tasks, the live reconciliation (OPERATIONS.md section 12.7). systemd/reconcile.service
 * is deprecated there, with its removal tracked, so it is not pinned here.
 */
const RECONCILE_TASKS = ['reconcileRecent', 'reconcileNetwork', 'reconcileAll', 'reconcileAuthor'];
const REGISTRY = 'src/manage/taskQueue/taskRegistry.json';

/** The metrics collector unit, the delete-all route and the files they start, which stay. */
const COUNTERPARTS = [
  { file: 'systemd/neo4j-metrics-collector.service', holds: 'src/manage/healthMonitor/neo4jMetricsCollector.sh' },
  { file: 'src/api/pipeline/batch/commands/deleteAllRelationships.js', holds: 'src/manage/deleteRels/deleteAllRelationships/deleteAllRelationships.sh' },
];

const STORY13_FIXTURE = 'test/fixtures/one-helper-runs-cypher-shell/before.json';

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }

/** Every git-tracked file, relative to the root. Fails rather than reading nothing. */
function trackedFiles() {
  const r = spawnSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
  if (r.error || r.status !== 0) throw new Error(`git ls-files did not run (${r.error ? r.error.message : r.stderr}); this suite needs git`);
  const files = r.stdout.split('\0').filter(Boolean);
  assert(files.length > 1000, `git ls-files listed ${files.length} files; expected the whole tree`);
  return files;
}

/** The tracked text files the search reads: no history records, no vendored files, no binaries, not this suite. */
function searchedFiles() {
  return trackedFiles()
    .filter((rel) => !excluded(rel) && !rel.startsWith('node_modules/') && !rel.includes('/node_modules/') && rel !== SELF)
    .filter((rel) => fs.existsSync(path.join(ROOT, rel)) && fs.statSync(path.join(ROOT, rel)).isFile())
    .map((rel) => ({ rel, buf: fs.readFileSync(path.join(ROOT, rel)) }))
    .filter(({ buf }) => !buf.subarray(0, 8000).includes(0))
    .map(({ rel, buf }) => ({ rel, text: buf.toString('utf8') }));
}

/** Each line of the files that holds a term, as `<file>:<line> holds <term>`. A deleted file is not counted. */
function mentions(files) {
  const found = [];
  for (const f of files) {
    if (DELETED.includes(f.rel)) continue;
    const lines = f.text.split('\n');
    lines.forEach((line, i) => {
      for (const t of TERMS) if (t.re.test(line)) found.push(`${f.rel}:${i + 1} holds ${t.name}`);
    });
  }
  return found;
}

/** JavaScript files under the folders, for the require check. */
function jsFiles(dirs) {
  const out = [];
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(js|mjs|cjs)$/.test(e.name)) out.push({ rel: path.relative(ROOT, p), text: fs.readFileSync(p, 'utf8') });
    }
  };
  for (const d of dirs) walk(path.join(ROOT, d));
  return out;
}
const REQUIRES_HELPER = /require\(\s*(['"`])[./]*(?:[\w-]+\/)*lib\/cypher-shell(?:\.js)?\1\s*\)/;

test("AC-1 none of the 12 files is in the tree or in git's list of files", () => {
  assert(DELETED.length === 12, `${DELETED.length} files listed, expected 12`);
  const listed = new Set(trackedFiles());
  const left = DELETED.filter((p) => fs.existsSync(path.join(ROOT, p)) || listed.has(p));
  assert(left.length === 0, `still there:\n        - ${left.join('\n        - ')}`);
});

test('AC-1 the three folders are gone', () => {
  const left = FOLDERS.filter((d) => fs.existsSync(path.join(ROOT, d)));
  assert(left.length === 0, `still there: ${left.join(', ')}`);
  assert(fs.existsSync(path.join(ROOT, 'src/manage/deleteRels/deleteAllRelationships')), 'src/manage/deleteRels/deleteAllRelationships/ went with them');
});

test(`AC-2 no tracked file outside the history records names a deleted file or its folder (${SELF} left out)`, () => {
  const files = searchedFiles();
  assert(files.length > 1000, `the search read only ${files.length} files`);
  const found = mentions(files);
  assert(found.length === 0, `\n        - ${found.join('\n        - ')}`);
});

test('AC-2 the search finds a planted mention of each term, and passes the live paths that look like them', () => {
  const planted = [
    { rel: 'src/a.sh', text: 'node ${BRAINSTORM_MODULE_PIPELINE_DIR}/reconcile/x.js\n', term: 'the reconcile folder after PIPELINE_DIR' },
    { rel: 'src/b.sh', text: '$BRAINSTORM_MODULE_PIPELINE_DIR/reconcile/run.sh\n', term: 'the reconcile folder after PIPELINE_DIR' },
    { rel: 'src/c.js', text: "const q = '/var/lib/brainstorm/pipeline/reconcile/queue';\n", term: 'the reconcile folder' },
    { rel: 'docs/d.md', text: 'See `src/pipeline/reconcile`.\n', term: 'the reconcile folder' },
    { rel: 'src/e.sh', text: 'bash "$DIR/neo4jDbHealth/x.sh"\n', term: 'neo4jDbHealth' },
    ...['createReconciliationQueue', 'processReconciliationQueue', 'runFullReconciliation', 'logNeo4jMetrics', 'neo4jMaintenance', 'deleteFollows']
      .map((n, i) => ({ rel: `src/n${i}.js`, text: `exec('${n}.sh');\n`, term: n })),
  ];
  for (const p of planted) {
    const found = mentions([p]);
    assert(found.some((m) => m === `${p.rel}:1 holds ${p.term}`), `the planted mention in ${p.rel} was not found as ${p.term}: ${JSON.stringify(found)}`);
  }
  assert(new Set(planted.map((p) => p.term)).size === TERMS.length, 'a term has no planted mention');
  const live = mentions([
    { rel: 'test/fixtures/x.json', text: '"src/api/pipeline/reconcile/commands/execute.js": 1\n' },
    { rel: 'systemd/x.service', text: 'ExecStart=sudo /usr/local/lib/node_modules/brainstorm/src/pipeline/reconciliation/reconciliation.sh\n' },
    { rel: 'src/x.sh', text: '$BRAINSTORM_MODULE_PIPELINE_DIR/reconciliation/reconcileAll.sh\n' },
    { rel: 'src/y.js', text: "exec('/usr/local/lib/node_modules/brainstorm/src/manage/deleteRels/deleteAllRelationships/deleteAllRelationships.sh');\n" },
  ]);
  assert(live.length === 0, `a live path was taken for a deleted one: ${JSON.stringify(live)}`);
});

test('AC-2 each excluded path is there, so the list holds no stale entry, and the list is the pinned one', () => {
  const missing = EXCLUDED.filter((e) => !fs.existsSync(path.join(ROOT, e.prefix))).map((e) => e.prefix);
  assert(missing.length === 0, `excluded but not in the tree (drop the entry): ${missing.join(', ')}`);
  for (const e of EXCLUDED) assert(e.why && e.why.length > 10, `${e.prefix} is excluded with no reason`);
  const listed = EXCLUDED.map((e) => e.prefix).sort();
  assert(JSON.stringify(listed) === JSON.stringify([...PINNED_EXCLUSIONS].sort()),
    `the exclusions changed: ${JSON.stringify(listed)}; a new or wider one must be argued for and pinned here`);
  for (const living of ['engineering-team/README.md', 'engineering-team/follow-ups.md', 'engineering-team/workflows/', 'engineering-team/roles/', 'engineering-team/templates/']) {
    assert(!excluded(living) && !excluded(`${living}x.md`), `${living} is excluded, though it is read as current`);
  }
});

test('AC-2 an open ledger note that names a deleted file says the file is gone', () => {
  const notes = trackedFiles().filter((rel) => rel.startsWith('ledger/') && rel.endsWith('.md'));
  assert(notes.length > 10, `read only ${notes.length} ledger notes`);
  const unmarked = [];
  for (const rel of notes) {
    const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    if (!/^\*\*Status:\*\*\s*OPEN\b/m.test(text)) continue;
    const named = mentions([{ rel, text }]);
    if (named.length > 0 && !/security-auth-exposure #27/.test(text)) unmarked.push(named[0]);
  }
  assert(unmarked.length === 0, `open notes name a deleted file with no line saying it is gone:\n        - ${unmarked.join('\n        - ')}`);
});

test("AC-3 the registry's reconcile tasks, the metrics collector unit and the delete-all route start files that exist", () => {
  const tasks = JSON.parse(fs.readFileSync(path.join(ROOT, REGISTRY), 'utf8')).tasks || {};
  for (const name of RECONCILE_TASKS) {
    const t = tasks[name];
    assert(t, `${REGISTRY} has no ${name} task`);
    assert(/^\$BRAINSTORM_MODULE_SRC_DIR\/pipeline\/reconciliation\/[\w.-]+\.sh$/.test(t.script || ''), `${name} runs ${t.script}, not a script under pipeline/reconciliation/`);
    const file = t.script.replace('$BRAINSTORM_MODULE_SRC_DIR/', 'src/');
    assert(fs.existsSync(path.join(ROOT, file)), `${file}, which ${name} runs, does not exist`);
  }
  for (const c of COUNTERPARTS) {
    const text = fs.readFileSync(path.join(ROOT, c.file), 'utf8');
    assert(text.includes(c.holds), `${c.file} does not start ${c.holds}`);
    assert(fs.existsSync(path.join(ROOT, c.holds)), `${c.holds}, which ${c.file} starts, does not exist`);
  }
});

test("AC-4 story 13's fixture lists no site, and no JavaScript under src/, lib/ or bin/ requires the helper", () => {
  const fixture = path.join(ROOT, STORY13_FIXTURE);
  // Story 28 retires the helper and this fixture; with the fixture gone there is no list left to hold a site.
  if (fs.existsSync(fixture)) {
    const sites = Object.keys(JSON.parse(fs.readFileSync(fixture, 'utf8')).sites || {});
    assert(sites.length === 0, `${STORY13_FIXTURE} still lists ${sites.length} site(s): ${sites.join(', ')}`);
  }
  const files = jsFiles(['src', 'lib', 'bin']);
  assert(files.length > 100, `the require check read only ${files.length} files`);
  const requiring = files.filter((f) => REQUIRES_HELPER.test(f.text)).map((f) => f.rel);
  assert(requiring.length === 0, `these files still require the helper:\n        - ${requiring.join('\n        - ')}`);
  assert(REQUIRES_HELPER.test("const { runCypherShellSync } = require('../../../lib/cypher-shell');"), 'the require pattern misses a require of the helper');
});

function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nStory security-auth-exposure #27: remove the scripts nothing runs\n');
  for (const [name, fn] of tests) {
    try {
      fn();
      console.log(`  PASS  ${name}`);
      pass++;
    } catch (err) {
      console.log(`  FAIL  ${name}\n        ${err.message}`);
      failures.push({ name, message: err.message });
      fail++;
    }
  }
  console.log(`\nscripts-nothing-runs-are-gone: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  const { fail } = run();
  process.exitCode = fail === 0 ? 0 : 1;
}

module.exports = { run };
