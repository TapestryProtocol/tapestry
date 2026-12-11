'use strict';
/**
 * Story security-auth-exposure #15: delete the unused copies of scripts that pass a password.
 *   Story: engineering-team/stories/security-auth-exposure/15-delete-unused-script-copies.md
 *   Plan:  engineering-team/stories/security-auth-exposure/15-delete-unused-script-copies.test-plan.md
 *
 * Stack-free: it reads the tree with `git ls-files` and fs, and runs no script. This file holds the 13 deleted paths,
 * so the search for them leaves this file out.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SELF = path.relative(ROOT, __filename);

/** The 13 copies, each with the tail of its path that a caller would write after a directory variable. */
const DELETED = [
  { path: 'setup/neo4jConstraintsAndIndexes_backup_tooManyIndexes.sh', tail: 'setup/neo4jConstraintsAndIndexes_backup_tooManyIndexes' },
  { path: 'src/algos/customers/calculateVerifiedFollowerCounts.sh', tail: 'customers/calculateVerifiedFollowerCounts', sharedName: true },
  { path: 'src/algos/customers/calculateVerifiedMuterCounts.sh', tail: 'customers/calculateVerifiedMuterCounts', sharedName: true },
  { path: 'src/algos/customers/calculateVerifiedReporterCounts.sh', tail: 'customers/calculateVerifiedReporterCounts', sharedName: true },
  { path: 'src/algos/customers/personalizedGrapeRank/initializeRawDataCsv.sh', tail: 'customers/personalizedGrapeRank/initializeRawDataCsv' },
  { path: 'src/algos/reports/calculateGrapeRankReportScores-deprecated.sh', tail: 'reports/calculateGrapeRankReportScores-deprecated' },
  { path: 'src/algos/reports/calculateReportScores-deprecated.sh', tail: 'reports/calculateReportScores-deprecated' },
  { path: 'src/algos/reports/calculateVerifiedReportCounts-deprecated.sh', tail: 'reports/calculateVerifiedReportCounts-deprecated' },
  { path: 'src/algos/reports/updateReportTypes-backup.sh', tail: 'reports/updateReportTypes-backup' },
  { path: 'src/cns/addMetricsCards_backup_maybeWorksButSlow.sh', tail: 'cns/addMetricsCards_backup_maybeWorksButSlow' },
  { path: 'src/manage/healthMonitor/neo4jCrashPatternDetector_broken.sh', tail: 'healthMonitor/neo4jCrashPatternDetector_broken' },
  { path: 'src/pipeline/stream/wot/updateNostrRelationships-backup.sh', tail: 'stream/wot/updateNostrRelationships-backup' },
  { path: 'src/pipeline/stream/wot/updateSingleNostrUser-deprecated.sh', tail: 'stream/wot/updateSingleNostrUser-deprecated' },
];
const nameOf = (p) => path.basename(p, '.sh');

/** The live file each copy stood in for. */
const COUNTERPARTS = [
  'src/algos/customers/follows-mutes-reports/calculateVerifiedFollowerCounts.sh',
  'src/algos/customers/follows-mutes-reports/calculateVerifiedMuterCounts.sh',
  'src/algos/customers/follows-mutes-reports/calculateVerifiedReporterCounts.sh',
  'src/algos/personalizedGrapeRank/ensureRawDataCsv.sh',
  'setup/neo4jConstraintsAndIndexes.sh',
  'src/algos/reports/calculateReportScores.sh',
  'src/algos/reports/updateReportTypes.sh',
  'src/cns/addMetricsCards.sh',
  'src/manage/healthMonitor/neo4jCrashPatternDetector.sh',
  'src/pipeline/stream/wot/updateNostrRelationships.sh',
];

const AUDIT = 'docs/PREFERENCES_AUDIT.md';
// Links in the audit that point at files gone before this story, each with its reason. They are not this story's to
// repair; each stays allowed while its link is there, and an allowance whose link is gone fails the suite.
const BROKEN_BEFORE = {
  '../src/algos/personalizedGrapeRank/personalizedGrapeRank.sh': 'the script was renamed before this story; the audit was not updated',
  '../src/concept-graph/deprecated-parameters/defaults.json': 'the audit itself records deleting this file (its item 4); the link was left',
};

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

const SKIP_DIRS = /^(node_modules|public\/kg\/assets|engineering-team|ledger)\//;
/** The tracked text files the search reads: no history directories, no vendored files, no binaries, not this suite. */
function searchedFiles() {
  return trackedFiles()
    .filter((rel) => !SKIP_DIRS.test(rel) && !rel.includes('/node_modules/') && rel !== SELF)
    .filter((rel) => fs.existsSync(path.join(ROOT, rel)) && fs.statSync(path.join(ROOT, rel)).isFile())
    .map((rel) => ({ rel, buf: fs.readFileSync(path.join(ROOT, rel)) }))
    .filter(({ buf }) => !buf.subarray(0, 8000).includes(0))
    .map(({ rel, buf }) => ({ rel, text: buf.toString('utf8') }));
}

/**
 * Where each deleted file is still mentioned: by the tail of its path, and, for a name no live file shares, by its
 * name. A file is not counted as naming itself.
 */
function mentions(files) {
  const found = [];
  for (const d of DELETED) {
    const needles = [d.tail, ...(d.sharedName ? [] : [nameOf(d.path)])];
    for (const f of files) {
      if (f.rel === d.path) continue;
      for (const n of needles) if (f.text.includes(n)) found.push(`${f.rel} holds ${n}`);
    }
  }
  return found;
}

let FILES;
const files = () => (FILES = FILES || searchedFiles());

test('AC-1 none of the 13 copies is in the tree or in git\'s list of files', () => {
  const listed = new Set(trackedFiles());
  const left = DELETED.filter((d) => fs.existsSync(path.join(ROOT, d.path)) || listed.has(d.path)).map((d) => d.path);
  assert(left.length === 0, `still there:\n        - ${left.join('\n        - ')}`);
});

test('AC-2 no tracked file outside engineering-team/ and ledger/ holds a deleted file\'s path (this suite left out)', () => {
  const found = mentions(files()).filter((m) => DELETED.some((d) => m.endsWith(` holds ${d.tail}`)));
  assert(found.length === 0, `\n        - ${found.join('\n        - ')}`);
});

test('AC-2 no such file holds the name of a deleted file whose name no live file shares (ten names)', () => {
  const names = DELETED.filter((d) => !d.sharedName).map((d) => nameOf(d.path));
  assert(names.length === 10, `${names.length} names, expected 10`);
  const found = mentions(files()).filter((m) => names.some((n) => m.endsWith(` holds ${n}`)));
  assert(found.length === 0, `\n        - ${found.join('\n        - ')}`);
});

test('AC-2 the search finds a planted mention, and passes a live path that shares a name', () => {
  const planted = [
    { rel: 'src/x.sh', text: 'bash "$BRAINSTORM_MODULE_ALGOS_DIR/customers/calculateVerifiedMuterCounts.sh"\n' },
    { rel: 'src/y.js', text: "execSync('bash updateReportTypes-backup.sh');\n" },
    { rel: 'src/z.sh', text: 'source "$BRAINSTORM_MODULE_SRC_DIR/algos/customers/personalizedGrapeRank/initializeRawDataCsv.sh"\n' },
  ];
  const found = mentions(planted);
  for (const rel of ['src/x.sh', 'src/y.js', 'src/z.sh']) assert(found.some((m) => m.startsWith(`${rel} `)), `the planted mention in ${rel} was not found: ${JSON.stringify(found)}`);
  const live = mentions([{ rel: 'src/w.sh', text: 'bash "$BRAINSTORM_MODULE_SRC_DIR/algos/customers/follows-mutes-reports/calculateVerifiedFollowerCounts.sh"\n' }]);
  assert(live.length === 0, `a live path was taken for a deleted one: ${JSON.stringify(live)}`);
});

test('AC-3 each live counterpart exists (ten paths)', () => {
  const missing = COUNTERPARTS.filter((p) => !fs.existsSync(path.join(ROOT, p)));
  assert(COUNTERPARTS.length === 10, `${COUNTERPARTS.length} counterparts listed, expected 10`);
  assert(missing.length === 0, `missing: ${missing.join(', ')}`);
});

test("AC-3 the task registry's three verified-count tasks name scripts that exist", () => {
  const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/manage/taskQueue/taskRegistry.json'), 'utf8'));
  const tasks = reg.tasks || reg;
  for (const name of ['calculateVerifiedFollowerCounts', 'calculateVerifiedMuterCounts', 'calculateVerifiedReporterCounts']) {
    const t = tasks[name];
    assert(t && typeof t.script === 'string', `the registry has no script for ${name}`);
    const rel = t.script.replace(/^\$\{?BRAINSTORM_MODULE_SRC_DIR\}?\//, 'src/');
    assert(rel !== t.script, `${name}: the script path does not start with $BRAINSTORM_MODULE_SRC_DIR: ${t.script}`);
    assert(fs.existsSync(path.join(ROOT, rel)), `${name}: ${rel} does not exist`);
    assert(!DELETED.some((d) => d.path === rel), `${name}: names a deleted copy, ${rel}`);
  }
});

test(`AC-4 ${AUDIT} names no deleted file, and its links under src/ point at files that exist`, () => {
  const text = fs.readFileSync(path.join(ROOT, AUDIT), 'utf8');
  assert(!text.includes('src/algos/customers/calculateVerifiedFollowerCounts.sh'), 'it names src/algos/customers/calculateVerifiedFollowerCounts.sh');
  const deprecated = text.match(/[\w.]-deprecated\b/g) || [];
  assert(deprecated.length === 0, `it names a file ending in -deprecated: ${deprecated.join(', ')}`);
  const links = [...new Set([...text.matchAll(/\]\((\.\.\/src\/[^)#\s]*)/g)].map((m) => m[1]))];
  assert(links.length > 10, `${links.length} links under src/ found; the link pattern reads nothing`);
  const broken = links.filter((l) => !fs.existsSync(path.resolve(ROOT, 'docs', l)));
  const unexplained = broken.filter((l) => !BROKEN_BEFORE[l]);
  assert(unexplained.length === 0, `links to files that don't exist:\n        - ${unexplained.join('\n        - ')}`);
  const stale = Object.keys(BROKEN_BEFORE).filter((l) => !broken.includes(l));
  assert(stale.length === 0, `allowed broken links that are no longer broken or no longer there (drop the allowance): ${stale.join(', ')}`);
});

function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nStory security-auth-exposure #15: delete the unused copies of scripts that pass a password\n');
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
  console.log(`\nunused-script-copies-deleted: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  const { fail } = run();
  process.exitCode = fail === 0 ? 0 : 1;
}

module.exports = { run };
