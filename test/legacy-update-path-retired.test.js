'use strict';
/**
 * Story security-auth-exposure #17: retire the legacy update path, and the docs stop teaching a password on a
 * command line.
 *   Story: engineering-team/stories/security-auth-exposure/17-retire-the-legacy-update-path.md
 *   Plan:  engineering-team/stories/security-auth-exposure/17-retire-the-legacy-update-path.test-plan.md
 *
 * Stack-free: it reads the tree with `git ls-files` and fs, and runs nothing it reads.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SELF = path.relative(ROOT, __filename);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const tracked = () => spawnSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).stdout.split('\0').filter(Boolean);

// History keeps its record of the old path: stories, reviews, audits and decisions under engineering-team/, the open
// items register (OPEN.md, whose row 329 lists the file among a sweep's findings and now says it was deleted), and the
// legacy instructions, which now say the path is retired.
const HISTORY = (rel) => rel.startsWith('engineering-team/') || rel === 'OPEN.md' || rel === 'docs/legacy/UPDATE_INSTRUCTIONS.md';
const LEGACY_DOC = 'docs/legacy/UPDATE_INSTRUCTIONS.md';

// A line that runs cypher-shell with a password flag: -p or --password, joined to its value or not.
const CYPHER_PASSWORD = /cypher-shell\b[^\n`|]*?\s(-p(\s|'|"|<|[A-Za-z0-9$])|--password\b)/;

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }

test('AC-1 bin/update.js is gone', () => {
  assert(!fs.existsSync(path.join(ROOT, 'bin/update.js')), 'bin/update.js still exists');
  assert(!tracked().includes('bin/update.js'), 'bin/update.js is still tracked');
});

test('AC-2 package.json has no script that runs bin/update.js, and no "update" script', () => {
  const { scripts = {} } = JSON.parse(read('package.json'));
  const runs = Object.entries(scripts).filter(([, cmd]) => /bin\/update\.js/.test(cmd)).map(([k]) => k);
  assert(runs.length === 0, `scripts that run bin/update.js: ${runs.join(', ')}`);
  assert(!('update' in scripts), `package.json still has an "update" script: ${scripts.update}`);
});

test('AC-3 no tracked file outside the history names bin/update.js or tells an operator to npm run update', () => {
  const hits = [];
  for (const rel of tracked()) {
    if (rel === SELF || HISTORY(rel) || rel.startsWith('public/')) continue;
    let text;
    try { text = read(rel); } catch { continue; }
    if (text.includes('\0')) continue;
    text.split('\n').forEach((line, i) => {
      if (/bin\/update\.js|npm run update\b/.test(line)) hits.push(`${rel}:${i + 1}`);
    });
  }
  assert(hits.length === 0, `still named: ${hits.join(', ')}`);
});

test('AC-3 the files under bin/ name no update.js', () => {
  const hits = tracked().filter((rel) => rel.startsWith('bin/') && /(^|[^\w/-])update\.js\b/.test(read(rel)));
  assert(hits.length === 0, `bin/ files naming update.js: ${hits.join(', ')}`);
});

test('AC-4 the legacy update instructions say the path is retired and no longer show it run', () => {
  const doc = read(LEGACY_DOC);
  assert(/bin\/update\.js`?,? is retired/i.test(doc), `${LEGACY_DOC} does not say bin/update.js is retired`);
  assert(!/npm run update\b/.test(doc), `${LEGACY_DOC} still shows npm run update`);
  assert(/\]\(\.\.\/QUICKSTART\.md\)/.test(doc) && fs.existsSync(path.join(ROOT, 'docs/QUICKSTART.md')),
    `${LEGACY_DOC} does not point to the current quickstart`);
});

test("AC-5 story 13's scan allows no line of bin/update.js", () => {
  const src = read('test/one-helper-runs-cypher-shell.test.js');
  assert(!/'bin\/update\.js'\s*:/.test(src), 'test/one-helper-runs-cypher-shell.test.js still allows a line of bin/update.js');
});

test('AC-6 no Markdown file outside engineering-team/ shows cypher-shell given a password flag', () => {
  const hits = [];
  for (const rel of tracked()) {
    if (!rel.endsWith('.md') || rel.startsWith('engineering-team/')) continue;
    read(rel).split('\n').forEach((line, i) => { if (CYPHER_PASSWORD.test(line)) hits.push(`${rel}:${i + 1}`); });
  }
  assert(hits.length === 0, `Markdown that shows cypher-shell with a password flag: ${hits.join(', ')}`);
});

test('AC-6 the doc scan catches the forms it is for', () => {
  const caught = [
    "docker compose exec tapestry bash -c \"echo 'MATCH (n) RETURN count(n)' | cypher-shell -u neo4j -p <password>\"",
    "docker exec tapestry cypher-shell -u neo4j -p '<OLD>' \\",
    'docker exec -it brain-<slug>-tapestry cypher-shell -u neo4j -p <password>`. |',
    'cypher-shell -a bolt://localhost:7687 --password secret "RETURN 1"',
    'cypher-shell -u neo4j -p"$NEO4J_PASSWORD"',
    'cypher-shell -u neo4j -psecret',
  ];
  const passed = [
    'docker exec -it brain-<slug>-tapestry cypher-shell -u neo4j',
    "bash -c 'source /etc/brainstorm.conf; export NEO4J_USERNAME=\"$NEO4J_USER\"; echo \"RETURN 1\" | cypher-shell'",
    'cypher-shell --format plain "RETURN 1"',
    'the cypher-shell process list',
  ];
  for (const line of caught) assert(CYPHER_PASSWORD.test(line), `the scan misses: ${line}`);
  for (const line of passed) assert(!CYPHER_PASSWORD.test(line), `the scan flags a line with no password flag: ${line}`);
});

function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nStory security-auth-exposure #17: retire the legacy update path\n');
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
  console.log(`\nlegacy-update-path-retired: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  const { fail } = run();
  process.exitCode = fail === 0 ? 0 : 1;
}

module.exports = { run };
