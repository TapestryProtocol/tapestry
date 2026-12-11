'use strict';
/**
 * Story security-auth-exposure #19: the container start stops giving the Neo4j password to `node` on a command line.
 *   Story: engineering-team/stories/security-auth-exposure/19-container-start-password-off-node-command-line.md
 *   Plan:  engineering-team/stories/security-auth-exposure/19-container-start-password-off-node-command-line.test-plan.md
 *
 * Stack-free. Each `node -e` program in docker/entrypoint.sh is taken out of the source, expanded by bash exactly as
 * the entrypoint's bash would expand it, and run with node against a stand-in `neo4j-driver` that records what it is
 * given. No Neo4j, no container.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const ENTRYPOINT = 'docker/entrypoint.sh';
const SWEEP = 'test/no-password-on-a-shell-command-line.test.js';
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// Passwords the conf accepts (AC-4), and one with the characters it refuses, which the programs must still pass
// through untouched.
const PASSWORDS = [
  "s19-plain-pass",
  "s19'quote'pass",
  'with a space',
  '#%&;!|<>(){}[]*?~',
  'Grüße-密码-ñ',
  'a"b$c`d\\e',
];

/**
 * The `node -e "…"` programs in the entrypoint: { raw, line } with raw the text between the double quotes as it sits
 * in the source. The program ends at the first unescaped double quote.
 */
function nodePrograms(src) {
  const out = [];
  const re = /node -e "/g;
  let m;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length;
    let raw = '';
    for (; i < src.length; i++) {
      const c = src[i];
      if (c === '\\') { raw += c + src[i + 1]; i++; continue; }
      if (c === '"') break;
      raw += c;
    }
    out.push({ raw, line: src.slice(0, m.index).split('\n').length });
  }
  return out;
}

/** The program text bash hands to node: the raw text expanded inside double quotes, with NEO4J_PASSWORD set. */
function expand(raw, password) {
  const r = spawnSync('bash', ['-c', `printf '%s' "${raw}"`], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH, NEO4J_PASSWORD: password },
  });
  if (r.status !== 0) throw new Error(`bash could not expand the program: ${r.stderr}`);
  return r.stdout;
}

/** A folder holding node_modules/neo4j-driver, a stand-in that logs each call as a line of JSON. */
function standIn() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 's19-driver-'));
  const mod = path.join(dir, 'node_modules', 'neo4j-driver');
  fs.mkdirSync(mod, { recursive: true });
  fs.writeFileSync(path.join(mod, 'index.js'), `
const fs = require('fs');
const log = (e) => fs.appendFileSync(process.env.STUB_LOG, JSON.stringify(e) + '\\n');
const fail = () => process.env.STUB_FAIL === '1';
module.exports = {
  auth: { basic: (user, password) => ({ user, password }) },
  driver: (url, auth) => {
    log({ ev: 'driver', url, auth });
    return {
      getServerInfo: () => { log({ ev: 'info' }); return fail() ? Promise.reject(new Error('refused')) : Promise.resolve({}); },
      session: (opts) => {
        log({ ev: 'session', opts });
        return {
          run: (query, params) => { log({ ev: 'run', query, params }); return fail() ? Promise.reject(new Error('refused')) : Promise.resolve({}); },
          close: () => log({ ev: 'session-close' }),
        };
      },
      close: () => log({ ev: 'close' }),
    };
  },
};
`);
  return dir;
}

/** Runs one program (its expanded text) against the stand-in; returns { status, stdout, argv, calls }. */
function runProgram(text, password, { fail = false } = {}) {
  const dir = standIn();
  const logFile = path.join(dir, 'calls.jsonl');
  fs.writeFileSync(logFile, '');
  const r = spawnSync('node', ['-e', text], {
    cwd: dir,
    encoding: 'utf8',
    timeout: 20000,
    env: { PATH: process.env.PATH, NEO4J_PASSWORD: password, STUB_LOG: logFile, STUB_FAIL: fail ? '1' : '0' },
  });
  const calls = fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  fs.rmSync(dir, { recursive: true, force: true });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, argv: text, calls };
}

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// The two programs that talk to Neo4j: the ones that load neo4j-driver. Another node -e in the entrypoint converts
// the owner's pubkey and holds no password; AC-1 reads every node -e program all the same.
const programs = () => {
  const found = nodePrograms(read(ENTRYPOINT)).filter((p) => /require\('neo4j-driver'\)/.test(p.raw));
  assert(found.length === 2, `expected the entrypoint's two node -e programs that load neo4j-driver, found ${found.length}`);
  return { check: found[0], change: found[1] };
};

test('the programs are found: the first signs in, the second changes the password', () => {
  const { check, change } = programs();
  assert(/getServerInfo/.test(check.raw), `the first node -e program (line ${check.line}) does not sign in`);
  assert(/ALTER CURRENT USER SET PASSWORD/.test(change.raw), `the second node -e program (line ${change.line}) does not change the password`);
});

test('AC-1 no node -e program, as bash hands it to node, holds the password', () => {
  const all = nodePrograms(read(ENTRYPOINT));
  assert(all.length >= 2, `found ${all.length} node -e programs`);
  for (const { raw, line } of all) {
    assert(!/\$\{?NEO4J_PASSWORD\b/.test(raw), `the node -e program at line ${line} expands NEO4J_PASSWORD into its text`);
    for (const pw of PASSWORDS) {
      assert(!expand(raw, pw).includes(pw), `the node -e program at line ${line} holds the password ${JSON.stringify(pw)} in node's argument`);
    }
  }
});

test('AC-2 the sign-in check signs in with the password from its environment, exits 0 on an answer, and closes', () => {
  const { check } = programs();
  for (const pw of PASSWORDS) {
    const r = runProgram(expand(check.raw, pw), pw);
    assert(r.status === 0, `exit ${r.status} for ${JSON.stringify(pw)}: ${r.stderr}`);
    const d = r.calls.find((c) => c.ev === 'driver');
    assert(d && d.url === 'bolt://localhost:7687', `driver url: ${JSON.stringify(d)}`);
    assert(same(d.auth, { user: 'neo4j', password: pw }), `signs in with ${JSON.stringify(d.auth)}, not neo4j and ${JSON.stringify(pw)}`);
    assert(r.calls.some((c) => c.ev === 'info'), 'never asks the server');
    assert(r.calls.some((c) => c.ev === 'close'), 'never closes the driver');
  }
});

test('AC-2 the sign-in check exits 1 when the server refuses, and closes', () => {
  const { check } = programs();
  const pw = PASSWORDS[1];
  const r = runProgram(expand(check.raw, pw), pw, { fail: true });
  assert(r.status === 1, `exit ${r.status}, expected 1: ${r.stderr}`);
  assert(r.calls.some((c) => c.ev === 'close'), 'never closes the driver');
});

test('AC-3 the change signs in with the default, and passes both passwords as parameters to an ALTER on system', () => {
  const { change } = programs();
  for (const pw of PASSWORDS) {
    const r = runProgram(expand(change.raw, pw), pw);
    assert(r.status === 0, `exit ${r.status} for ${JSON.stringify(pw)}: ${r.stderr}`);
    const d = r.calls.find((c) => c.ev === 'driver');
    assert(d && d.url === 'bolt://localhost:7687' && same(d.auth, { user: 'neo4j', password: 'neo4j' }), `signs in with ${JSON.stringify(d && d.auth)}`);
    const s = r.calls.find((c) => c.ev === 'session');
    assert(s && s.opts && s.opts.database === 'system', `session on ${JSON.stringify(s && s.opts)}, not system`);
    const run = r.calls.find((c) => c.ev === 'run');
    assert(run, 'runs no statement');
    assert(/^ALTER CURRENT USER SET PASSWORD FROM \$old TO \$new$/.test(run.query), `statement: ${run.query}`);
    assert(!run.query.includes(pw), 'the statement text holds the password');
    assert(same(run.params, { old: 'neo4j', new: pw }), `parameters ${JSON.stringify(run.params)}`);
    assert(/^Neo4j password changed!$/m.test(r.stdout), `prints ${JSON.stringify(r.stdout)}`);
    assert(r.calls.some((c) => c.ev === 'session-close') && r.calls.some((c) => c.ev === 'close'), 'does not close the session and the driver');
  }
});

test('AC-3 the change exits 1 when the statement fails, and closes', () => {
  const { change } = programs();
  const pw = PASSWORDS[1];
  const r = runProgram(expand(change.raw, pw), pw, { fail: true });
  assert(r.status === 1, `exit ${r.status}, expected 1: ${r.stderr}`);
  assert(!/password changed/.test(r.stdout), 'claims a change that failed');
  assert(r.calls.some((c) => c.ev === 'session-close') && r.calls.some((c) => c.ev === 'close'), 'does not close the session and the driver');
});

test('AC-5 the loop is otherwise as it was', () => {
  const src = read(ENTRYPOINT);
  const { check, change } = programs();
  const start = src.lastIndexOf('\n(', src.indexOf("require('neo4j-driver')"));
  const end = src.indexOf('\n) &', start);
  assert(start > 0 && end > start, 'the loop is no longer a background subshell');
  const loop = src.slice(start, end);
  assert(/for i in \$\(seq 1 30\); do/.test(loop), 'not 30 tries');
  assert(/\n\s*sleep 2\n\s*done/.test(loop), 'not a two-second pause');
  assert(/echo "Neo4j ready with configured password"/.test(loop), 'the ready message is gone');
  assert(/console\.log\('Neo4j password changed!'\)/.test(change.raw), 'the change message is gone');
  assert(loop.includes(check.raw) && loop.includes(change.raw), 'a program is outside the loop');
  const initial = src.indexOf('neo4j-admin dbms set-initial-password "$NEO4J_PASSWORD"');
  assert(initial > 0 && initial < start, 'set-initial-password is gone or after the loop');
  assert(/^export [^\n]*\bNEO4J_PASSWORD\b/m.test(src.slice(0, start)), 'NEO4J_PASSWORD is not exported before the loop, so node would not see it');
});

/**
 * The loop's shell text with each program's body cut out. Pinned whole, so nothing is added to a node command line
 * (an argument after the closing quote is as visible as one inside it), and the breaks, the cd that lets node find
 * neo4j-driver, and the 2>/dev/null stay as they were.
 */
const LOOP_SKELETON = [
  '(',
  '  # Wait for neo4j to be ready',
  '  for i in $(seq 1 30); do',
  '    if cd /usr/local/lib/node_modules/brainstorm && node -e "<PROGRAM>" 2>/dev/null; then',
  '      echo "Neo4j ready with configured password"',
  '      break',
  '    fi',
  '    # Try changing from default password',
  '    if cd /usr/local/lib/node_modules/brainstorm && node -e "<PROGRAM>" 2>/dev/null; then',
  '      break',
  '    fi',
  '    sleep 2',
  '  done',
  ') &',
].join('\n');

/** The loop's text from its opening ( to its closing ) &, each node -e program's body replaced with <PROGRAM>. */
function loopSkeleton(src) {
  const start = src.lastIndexOf('\n(', src.indexOf("require('neo4j-driver')")) + 1;
  const end = src.indexOf('\n) &', start) + '\n) &'.length;
  let loop = src.slice(start, end);
  for (const { raw } of nodePrograms(loop)) loop = loop.replace(`node -e "${raw}"`, 'node -e "<PROGRAM>"');
  return loop;
}

test('AC-1 AC-5 the loop around the programs is exactly as pinned: no extra node argument, breaks, cd and 2>/dev/null kept', () => {
  const got = loopSkeleton(read(ENTRYPOINT));
  assert(got === LOOP_SKELETON, `the loop's shell text changed:\n${got}`);
});

test('AC-5 nothing between the export and the loop unsets, un-exports or reassigns NEO4J_PASSWORD', () => {
  const src = read(ENTRYPOINT);
  const exp = src.search(/^export [^\n]*\bNEO4J_PASSWORD\b/m);
  const loopEnd = src.indexOf('\n) &', src.indexOf("require('neo4j-driver')"));
  assert(exp > 0 && loopEnd > exp, 'the export or the loop is missing');
  const between = src.slice(src.indexOf('\n', exp), loopEnd)
    .split('\n').filter((l) => !/^\s*#/.test(l) && !/node -e|require\(|process\.env\.NEO4J_PASSWORD/.test(l));
  const bad = between.filter((l) => /\bunset\b[^\n]*\bNEO4J_PASSWORD\b|export\s+-n[^\n]*\bNEO4J_PASSWORD\b|(^|[\s;&|(])NEO4J_PASSWORD\+?=|\b(declare|typeset|local|readonly)\b[^\n]*\bNEO4J_PASSWORD\b/.test(l));
  assert(bad.length === 0, `NEO4J_PASSWORD changed before the loop:\n${bad.join('\n')}`);
});

test("AC-6 story 16's sweep has no node -e allowance for the entrypoint, and keeps the set-initial-password one", () => {
  const src = read(SWEEP);
  const block = /'docker\/entrypoint\.sh': \[([\s\S]*?)\n  \],/.exec(src);
  assert(block, `${SWEEP} has no allowance block for the entrypoint`);
  assert(!/rule: 4\b/.test(block[1]), 'the rule 4 (node -e text) allowance for the entrypoint is still there');
  assert(/rule: 5, text: \/neo4j-admin dbms set-initial-password/.test(block[1]), 'the set-initial-password allowance is gone');
});

test('the program finder and the expansion catch the forms they are for', () => {
  const src = 'x\n  if node -e "\n  const a = \\"q\\";\n  f(\'${NEO4J_PASSWORD}\');\n" 2>/dev/null; then\n  node -e "g()"\n';
  const found = nodePrograms(src);
  assert(found.length === 2, `found ${found.length} programs in the control`);
  assert(same({ a: 1 }, { a: 1 }) && !same({ a: 1 }, { a: 2 }), 'same() does not tell values apart');
  const loop = '(\n  if cd x && node -e "\n f();\n" 2>/dev/null "$NEO4J_PASSWORD"; then\n) &';
  assert(loopSkeleton("require('neo4j-driver')\n" + loop).includes('node -e "<PROGRAM>" 2>/dev/null "$NEO4J_PASSWORD"'), 'the skeleton hides an argument after the program');
  assert(found[0].raw.includes('\\"q\\"') && found[0].line === 2, `first program: ${JSON.stringify(found[0])}`);
  assert(expand(found[0].raw, "p'w").includes("f('p'w')"), 'the expansion does not put the password where bash would');
  assert(/\$\{?NEO4J_PASSWORD\b/.test(found[0].raw), 'the AC-1 source check misses the old form');
});

function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nStory security-auth-exposure #19: the container start stops giving the Neo4j password to node on a command line\n');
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
  console.log(`\nentrypoint-password-off-node-command-line: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  const { fail } = run();
  process.exitCode = fail === 0 ? 0 : 1;
}

module.exports = { run };
