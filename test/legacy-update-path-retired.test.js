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
/** Git's list of tracked files. A failed or empty list would let every scan pass on nothing, so it is checked. */
function tracked() {
  const r = spawnSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ls-files failed: ${r.stderr}`);
  const files = r.stdout.split('\0').filter(Boolean);
  if (!files.includes('package.json') || !files.includes(SELF)) throw new Error('git ls-files did not list package.json and this suite');
  return files;
}

// History keeps its record of the old path: stories, reviews, audits and decisions under engineering-team/, the notes
// under ledger/, the open items register (OPEN.md, whose row 329 lists the file among a sweep's findings and now says it
// was deleted), and the legacy instructions, which now say the path is retired (AC-4 holds that doc to one mention).
const HISTORY = (rel) => rel.startsWith('engineering-team/') || rel.startsWith('ledger/') || rel === 'OPEN.md' || rel === 'docs/legacy/UPDATE_INSTRUCTIONS.md';
// Docs the AC-6 scan reads.
const IS_DOC = (rel) => /\.(md|markdown|txt)$/i.test(rel);

// AC-3: a mention of the script's path, or an instruction to run it through npm.
const NAMES_UPDATE = /bin\/update(\.js)?(?![\w.-])|npm\s+(run|run-script)\s+update(?![\w-])/;
// AC-3, files under bin/: update.js by any relative spelling, or a require of ./update. The other update.js in the
// tree, src/api/dlist-curation/update.js, is not under bin/; the lookbehind keeps a mention of it from counting.
const BIN_NAMES_UPDATE = /(^|[^\w-])(?<!dlist-curation\/)update\.js\b|require\(\s*['"]\.\/update['"]\s*\)/;
const LEGACY_DOC = 'docs/legacy/UPDATE_INSTRUCTIONS.md';

// AC-6: a line that gives cypher-shell a password on a command line. Three forms: the -p or --password flag (joined
// to its value or not; any -p after cypher-shell on the line counts), NEO4J_PASSWORD=<value> set on the same command
// line, and a SET PASSWORD statement passed as cypher-shell's argument.
const CYPHER_PASSWORD = [
  /cypher-shell\b[^\n`|]*?\s(-p|--password\b)/,
  /NEO4J_PASSWORD=\S[^\n]*cypher-shell/,
  /cypher-shell\b[^\n]*\bSET PASSWORD\b/i,
];
const givesPassword = (line) => CYPHER_PASSWORD.some((re) => re.test(line));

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
      if (NAMES_UPDATE.test(line)) hits.push(`${rel}:${i + 1}`);
    });
  }
  assert(hits.length === 0, `still named: ${hits.join(', ')}`);
});

test('AC-3 the files under bin/ name no update.js', () => {
  const hits = tracked().filter((rel) => rel.startsWith('bin/') && BIN_NAMES_UPDATE.test(read(rel)));
  assert(hits.length === 0, `bin/ files naming update.js: ${hits.join(', ')}`);
});

test('AC-3 the searches catch the forms they are for', () => {
  const named = ['sudo npm run update', 'npm  run update -- --domainName=x', 'npm run-script update', 'node bin/update.js',
    'node ./bin/update', '"update": "node bin/update.js",'];
  const notNamed = ['npm run update-assistant', 'src/api/dlist-curation/update.js', 'bin/update-notes.md', 'npm run backup'];
  for (const line of named) assert(NAMES_UPDATE.test(line), `the search misses: ${line}`);
  for (const line of notNamed) assert(!NAMES_UPDATE.test(line), `the search flags: ${line}`);
  const binNamed = ['# (also added step in update.js to cp this file from brainstorm)', "exec('node ./update.js')",
    "const u = require('./update');"];
  const binNotNamed = ['// see src/api/dlist-curation/update.js', 'updates.json', 'auto-update.js'];
  for (const line of binNamed) assert(BIN_NAMES_UPDATE.test(line), `the bin/ search misses: ${line}`);
  for (const line of binNotNamed) assert(!BIN_NAMES_UPDATE.test(line), `the bin/ search flags: ${line}`);
});

test('AC-4 the legacy update instructions say the path is retired and no longer show it run', () => {
  const doc = read(LEGACY_DOC);
  assert(/bin\/update\.js`?,? is retired/i.test(doc), `${LEGACY_DOC} does not say bin/update.js is retired`);
  assert(!NAMES_UPDATE.test(doc.replace('`bin/update.js`, is retired', '')), `${LEGACY_DOC} still shows the script run`);
  const mentions = doc.split('\n').filter((line) => /update\.js/.test(line));
  assert(mentions.length === 1, `${LEGACY_DOC} names update.js on ${mentions.length} lines; only the retirement line may`);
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
    if (!IS_DOC(rel) || HISTORY(rel)) continue;
    read(rel).split('\n').forEach((line, i) => { if (givesPassword(line)) hits.push(`${rel}:${i + 1}`); });
  }
  assert(hits.length === 0, `Markdown that shows cypher-shell with a password flag: ${hits.join(', ')}`);
});

test('AC-7 a doc that has a password typed at the cypher-shell prompt says to delete its history file', () => {
  // cypher-shell keeps what was typed in /root/.neo4j/.cypher_shell_history, so a SET PASSWORD typed at its prompt
  // leaves both passwords there (seen in a container of the current image, story 17's live check).
  const typed = /neo4j@\w*>\s*ALTER\b[^\n]*\bSET PASSWORD\b/i;
  const hits = [];
  for (const rel of tracked()) {
    if (!IS_DOC(rel) || HISTORY(rel)) continue;
    const text = read(rel);
    if (typed.test(text) && !/rm -f \/root\/\.neo4j\/\.cypher_shell_history/.test(text)) hits.push(rel);
  }
  assert(hits.length === 0, `docs with a password typed at the prompt and no history delete: ${hits.join(', ')}`);
  assert(typed.test(read('OPERATIONS.md')), 'OPERATIONS.md no longer has the rotation typed at the prompt; recheck this test');
});

test('AC-6 the doc scan catches the forms it is for', () => {
  const caught = [
    "docker compose exec tapestry bash -c \"echo 'MATCH (n) RETURN count(n)' | cypher-shell -u neo4j -p <password>\"",
    "docker exec tapestry cypher-shell -u neo4j -p '<OLD>' \\",
    'docker exec -it brain-<slug>-tapestry cypher-shell -u neo4j -p <password>`. |',
    'cypher-shell -a bolt://localhost:7687 --password secret "RETURN 1"',
    'cypher-shell -u neo4j -p"$NEO4J_PASSWORD"',
    'cypher-shell -u neo4j -psecret',
    'cypher-shell -u neo4j -p=secret',
    'cypher-shell -u neo4j -p{{password}}',
    'cypher-shell -u neo4j -p*****',
    "docker exec -e NEO4J_PASSWORD=<password> tapestry cypher-shell -u neo4j",
    "bash -c 'NEO4J_PASSWORD=<password> cypher-shell'",
    "docker exec tapestry cypher-shell -u neo4j \"ALTER CURRENT USER SET PASSWORD FROM '<OLD>' TO '<NEW>';\"",
  ];
  const passed = [
    'docker exec -it brain-<slug>-tapestry cypher-shell -u neo4j',
    "bash -c 'source /etc/brainstorm.conf; export NEO4J_USERNAME=\"$NEO4J_USER\"; echo \"RETURN 1\" | cypher-shell'",
    'cypher-shell --format plain "RETURN 1"',
    'the cypher-shell process list',
    'docker exec -it -e NEO4J_USERNAME=neo4j tapestry cypher-shell',
    "NEO4J_PASSWORD=\"${NEO4J_PASSWORD:-x}\" docker run -e NEO4J_PASSWORD image",
    '#   neo4j@neo4j> ALTER CURRENT USER SET PASSWORD FROM \'<OLD>\' TO \'<NEW>\';',
  ];
  for (const line of caught) assert(givesPassword(line), `the scan misses: ${line}`);
  for (const line of passed) assert(!givesPassword(line), `the scan flags a line that gives no password: ${line}`);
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
