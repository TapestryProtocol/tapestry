'use strict';
/**
 * Story security-auth-exposure #13: one helper runs cypher-shell.
 *   Story: engineering-team/stories/security-auth-exposure/13-one-helper-runs-cypher-shell.md
 *   Plan:  engineering-team/stories/security-auth-exposure/13-one-helper-runs-cypher-shell.test-plan.md
 *   ADR:   engineering-team/decisions/security-auth-exposure/0007-no-secret-on-a-command-line.md
 *
 * Stack-free: it reads the source under src/, lib/ and bin/, and runs nothing.
 *
 * Story 13 put every JavaScript start of cypher-shell behind one helper, src/lib/cypher-shell.js. Stories 22 to 26
 * moved its callers onto the Bolt driver and story 27 deleted the scripts nothing ran, so story 28 deleted the helper
 * (engineering-team/stories/security-auth-exposure/28-retire-the-cypher-shell-helper.md). The helper's own tests went
 * with it, and so did the stand-in they ran on. What stays is the scan (AC-7), which now allows no file to start
 * cypher-shell, and the check that no site is left on the fixture. test/cypher-shell-helper-retired.test.js reads the
 * scan's exports.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FIXTURE = path.join(ROOT, 'test/fixtures/one-helper-runs-cypher-shell/before.json');

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (x) => JSON.stringify(x);

/* ─────────────── AC-5: scripts ─────────────── */

// No script runs cypher-shell now (see the header): the last twelve sites went with their scripts in story 27.
test('no script is left on the helper: the fixture lists no site, and nothing requires the helper', () => {
  const sites = Object.keys(JSON.parse(fs.readFileSync(FIXTURE, 'utf8')).sites || {});
  assert(sites.length === 0, `the fixture still lists ${sites.length} site(s): ${sites.join(', ')}`);
  const requiring = sourceFiles().filter((f) => HELPER_REQUIRE_ONE.test(f.src)).map((f) => f.rel);
  assert(requiring.length === 0, `these files still require the helper:\n        - ${requiring.join('\n        - ')}`);
});

/* ─────────────── AC-7: the pattern can't come back ─────────────── */

// No file may start cypher-shell: the helper that could was deleted in story 28.
const ALLOWED_TO_NAME = new Set();
// process-label.js gives a running process a label, the program's name among them, and starts nothing: its two lines
// are allowed by content, and any other line there that names the program is read like any other file's.
const ALLOWED_LINES = {
  'src/lib/process-label.js': [
    /^const LABELS = Object\.freeze\(\['cypher-shell', 'neo4j', 'strfry', 'brainstorm script', 'other'\]\);$/,
    /^if \(program === 'cypher-shell'\) return 'cypher-shell';$/,
  ],
};
// Lines the wider rule allows, by content, each with its reason.
const ALLOWED_ARGV = {
  // Logs whether a key is present ('Yes' or 'No'), never the key.
  'src/algos/customers/nip85/publish_kind30382_backup_nsecFromConfig.js': [/Relay private key available: \$\{relayNsec \? 'Yes' : 'No'\}/],
};
const allowedBy = (table, rel, text) => (table[rel] || []).some((re) => re.test(text.trim()));

/**
 * The source with every comment blanked to spaces, newlines kept. Strings, template literals (with their ${} code)
 * and regex literals are read as such, so a /* or // inside one is not taken for a comment. A / starts a regex where
 * an operand is expected: at the start, after an operator or punctuation, or after a keyword such as return.
 */
function stripComments(src) {
  const out = src.split('');
  const n = src.length;
  const blank = (a, b) => { for (let k = a; k < b; k++) if (out[k] !== '\n') out[k] = ' '; };
  const KEYWORD = /(?:^|[^\w$])(?:return|typeof|instanceof|in|of|new|delete|void|throw|case|do|else|yield|await)$/;
  const regexAllowed = (i) => {
    let k = i - 1;
    while (k >= 0 && /\s/.test(out[k])) k--;
    if (k < 0) return true;
    const c = out[k];
    if (/[\w$]/.test(c)) return KEYWORD.test(out.slice(Math.max(0, k - 12), k + 1).join(''));
    return !/[)\]}'"`]/.test(c);
  };
  const quoted = (i, q) => {
    for (i++; i < n; i++) {
      if (src[i] === '\\') { i++; continue; }
      if (src[i] === q) return i + 1;
      if (src[i] === '\n') return i; // unterminated: stop at the line's end
    }
    return n;
  };
  const regex = (i) => {
    let cls = false;
    for (let k = i + 1; k < n; k++) {
      const c = src[k];
      if (c === '\n') return -1;
      if (c === '\\') { k++; continue; }
      if (cls) { if (c === ']') cls = false; } else if (c === '[') cls = true; else if (c === '/') {
        k++;
        while (k < n && /[a-z]/i.test(src[k])) k++;
        return k;
      }
    }
    return -1;
  };
  let template;
  const code = (i, inExpr) => {
    let depth = 0;
    while (i < n) {
      const c = src[i];
      const d = src[i + 1];
      if (c === '/' && d === '/') { const s0 = i; while (i < n && src[i] !== '\n') i++; blank(s0, i); continue; }
      if (c === '/' && d === '*') { const s0 = i; const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; blank(s0, i); continue; }
      if (c === "'" || c === '"') { i = quoted(i, c); continue; }
      if (c === '`') { i = template(i + 1); continue; }
      if (c === '/' && regexAllowed(i)) { const e = regex(i); if (e > 0) { i = e; continue; } }
      if (c === '{') depth++;
      else if (c === '}') { if (inExpr && depth === 0) return i + 1; depth--; }
      i++;
    }
    return n;
  };
  template = (i) => {
    while (i < n) {
      if (src[i] === '\\') { i += 2; continue; }
      if (src[i] === '`') return i + 1;
      if (src[i] === '$' && src[i + 1] === '{') { i = code(i + 2, true); continue; }
      i++;
    }
    return n;
  };
  code(src.startsWith('#!') ? src.indexOf('\n') + 1 || n : 0, false);
  return out.join('');
}

/** Lines of code: comments blanked, then the lines left empty dropped. */
function codeLines(src) {
  return stripComments(src).split('\n')
    .map((text, i) => ({ n: i + 1, text }))
    .filter((l) => l.text.trim() !== '');
}
// A require of the helper names its module, not the program, so it is taken out before a line is matched.
const HELPER_REQUIRE = /require\(\s*(['"`])[./]*(?:[\w-]+\/)*lib\/cypher-shell(?:\.js)?\1\s*\)/g;
const HELPER_REQUIRE_ONE = new RegExp(HELPER_REQUIRE.source);
const named = (line) => /cypher-shell/.test(line.replace(HELPER_REQUIRE, ''));
const STARTS = (line) => named(line);
const SECRET_NAME = /password|secret|nsec/i;
// -p or --password at the start of an argument, with its value joined (`-p${pw}`, '-p' + pw, --password=) or not.
// --param and -P are other flags.
const PASSWORD_FLAG = /(^|[\s'"`(\[,{+=])(-p|--password)/;
const PASSES_PASSWORD = (line) => named(line) && (PASSWORD_FLAG.test(line) || SECRET_NAME.test(line));
// The wider rule, for any program: a password flag followed by an interpolated value in any string; a secret's flag as
// its own argument with its value next; or a password, secret or nsec interpolated into an exec, execFile or spawn call.
const EXEC_CALL = /\b(exec|execSync|execFile|execFileSync|spawn|spawnSync|execAsync|execFileAsync|execPromise)\s*\(/;
const ARGV_SECRET = (line) => /[\w-]*password[\w-]*[= ]\$\{/i.test(line)
  || /['"`]--?[\w-]*(password|secret|nsec)[\w-]*['"`]\s*,/i.test(line)
  || (EXEC_CALL.test(line) && /\$\{[^}]*(password|secret|nsec)[^}]*\}/i.test(line));

function sweep(files) {
  const starts = [];
  const passes = [];
  const argv = [];
  for (const { rel, src } of files) {
    for (const l of codeLines(src)) {
      if (STARTS(l.text) && !ALLOWED_TO_NAME.has(rel) && !allowedBy(ALLOWED_LINES, rel, l.text)) starts.push(`${rel}:${l.n}`);
      if (PASSES_PASSWORD(l.text)) passes.push(`${rel}:${l.n}`);
      if (ARGV_SECRET(l.text) && !allowedBy(ALLOWED_ARGV, rel, l.text)) argv.push(`${rel}:${l.n}`);
    }
  }
  return { starts, passes, argv };
}

function sourceFiles() {
  const out = [];
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(js|mjs|cjs|ts)$/.test(e.name) && !/\.(bak|backup)$/.test(e.name)) out.push({ rel: path.relative(ROOT, p), src: fs.readFileSync(p, 'utf8') });
    }
  };
  for (const d of ['src', 'lib', 'bin']) walk(path.join(ROOT, d));
  return out;
}

test('AC-7 no file starts cypher-shell', () => {
  const files = sourceFiles();
  assert(files.length > 100, `the scan read only ${files.length} files`);
  assert(!files.some((f) => f.rel === 'src/lib/cypher-shell.js'), 'the scan read src/lib/cypher-shell.js, which story 28 deleted');
  const { starts } = sweep(files);
  assert(starts.length === 0, `these lines start cypher-shell:\n        - ${starts.join('\n        - ')}`);
  // The helper's old path is read like any other file's.
  const planted = sweep([{ rel: 'src/lib/cypher-shell.js', src: "execFileSync('cypher-shell', [q], { env });" }]);
  assert(planted.starts.length === 1, `a start at the helper's old path: ${show(planted.starts)}`);
});

test('AC-7 no line puts -p, --password or a password variable on a cypher-shell command line', () => {
  const { passes } = sweep(sourceFiles());
  assert(passes.length === 0, `these lines put a password on a cypher-shell command line:\n        - ${passes.join('\n        - ')}`);
});

test("AC-7 the scan's patterns catch the three spellings the old code used, and pass a comment", () => {
  const spellings = [
    'const command = `cypher-shell -u ${neo4jUser} -p ${neo4jPassword} "${query}"`;',
    'const r = execSync(`cypher-shell -a "${config.neo4jUri}" -u "${config.neo4jUser}" -p "${config.neo4jPassword}" "${query}" --format plain`).toString();',
    '    const cmd = `echo \'${escaped}\' | cypher-shell -u ${NEO4J_USER} -p ${NEO4J_PASSWORD} --format plain 2>/dev/null`;',
  ];
  for (const s of spellings) {
    const { starts, passes } = sweep([{ rel: 'src/x.js', src: s }]);
    assert(starts.length === 1 && passes.length === 1, `the scan misses ${show(s)}`);
  }
  const comment = sweep([{ rel: 'src/x.js', src: '        // Execute the query using cypher-shell\n/* cypher-shell -p x */\nconst a = 1;' }]);
  assert(comment.starts.length === 0 && comment.passes.length === 0, 'the scan flags a comment');
  const helperRequire = sweep([{ rel: 'src/x.js', src: "const { runCypherShell } = require('../../lib/cypher-shell');" }]);
  assert(helperRequire.starts.length === 0 && helperRequire.passes.length === 0, 'the scan flags a require of the helper');
  const notTheHelper = sweep([{ rel: 'src/x.js', src: "const run = require('cypher-shell'); execFile('cypher-shell', ['-p', password]);" }]);
  assert(notTheHelper.starts.length === 1 && notTheHelper.passes.length === 1, 'the scan passes a line that starts cypher-shell after a require');
});

test("AC-7 the scan reads code after a string, template or regex literal that holds /* or //", () => {
  const caught = (name, src, line) => {
    const { passes } = sweep([{ rel: 'src/x.js', src }]);
    assert(passes.includes(`src/x.js:${line}`), `${name}: the scan misses line ${line} (it flagged ${show(passes)})`);
  };
  caught('strings holding /* and */ around the call', "const open = '/*';\nconst c = execSync(`cypher-shell -u neo4j -p ${pw} \"${q}\"`);\nconst close = '*/';\n", 2);
  caught('a route string ending in /*', "app.get('/api/settings/*', h);\n\nconst c = `cypher-shell -u neo4j -p ${pw}`;\n", 3);
  caught('a regex literal holding /*', "const re = /a\\/*b/;\nconst c = `cypher-shell -u neo4j -p ${pw}`;\n", 2);
  caught('a regex class holding /*', "const re = /[/*]+/g;\nconst c = `cypher-shell -u neo4j -p ${pw}`;\n", 2);
  caught('a template holding // before the call on the same line', "const u = `http://${host}/x`; execSync(`cypher-shell -u neo4j -p ${pw}`);\n", 1);
  caught('a template whose expression holds a string with /*', "const t = `a ${'/*'} b`;\nconst c = `cypher-shell -u neo4j -p ${pw}`;\n", 2);
  caught('a template whose expression holds a template with /*', "const t = `${ok ? `/*` : ''}`;\nconst c = `cypher-shell -u neo4j -p ${pw}`;\n", 2);
  caught('a string holding a backslash-escaped quote and /*', "const s = 'it\\'s /*';\nconst c = `cypher-shell -u neo4j -p ${pw}`;\n", 2);
  // The old template put back at line 400 of a copy of src/api/index.js, after its '/api/settings/*' route string.
  const index = fs.readFileSync(path.join(ROOT, 'src/api/index.js'), 'utf8').split('\n');
  assert(index.slice(0, 399).some((l) => l.includes("'/api/settings/*'")), "src/api/index.js has no '/api/settings/*' before line 400 any more: move this control");
  index.splice(399, 0, '    const cmd = `cypher-shell -u ${neo4jUser} -p ${neo4jPassword} "${query}"`;');
  const { starts, passes } = sweep([{ rel: 'src/api/index.js', src: index.join('\n') }]);
  assert(starts.includes('src/api/index.js:400') && passes.includes('src/api/index.js:400'), `a copy of src/api/index.js with the old template at line 400: the scan flagged ${show({ starts, passes })}`);
});

test('AC-7 the scan still passes comments, whole-line, trailing and block', () => {
  const src = [
    '// cypher-shell -u neo4j -p secret',
    'const a = 1; // runs cypher-shell -p ${pw}',
    '/* cypher-shell -p x',
    ' * cypher-shell --password y',
    ' */',
    '/** The helper starts cypher-shell -p? Never. */',
    'const b = 2; /* cypher-shell -p z */ const c = 3;',
  ].join('\n');
  const { starts, passes } = sweep([{ rel: 'src/x.js', src }]);
  assert(starts.length === 0 && passes.length === 0, `the scan flags a comment: ${show({ starts, passes })}`);
});

test('AC-7 the scan reads every line of code in src/api/index.js, to its end', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/api/index.js'), 'utf8');
  const lines = codeLines(src);
  const last = src.split('\n').length;
  assert(lines.some((l) => l.n > last - 10 && /handleGetInstanceStatus/.test(l.text)), 'the scan did not see the module.exports at the end of src/api/index.js');
  assert(lines.some((l) => l.n > 400 && l.n < 420 && l.text.trim() !== ''), 'the scan did not see code at lines 400 to 420 of src/api/index.js');
});

test('AC-7 the scan catches -p joined to its value, --password, a secret variable, and a cypher-shell start in the file allowed to name it', () => {
  const ORPHANS = 'src/lib/process-label.js';
  const flagged = (name, rel, src, which) => {
    const r = sweep([{ rel, src }]);
    assert(r[which].length === 1, `${name}: ${which} ${show(r[which])}`);
  };
  flagged('-p joined to an interpolation', 'src/x.js', "execFileSync('cypher-shell', ['-u', 'neo4j', `-p${pw}`, q]);", 'passes');
  flagged("-p joined by '+'", 'src/x.js', "execFileSync('cypher-shell', ['-p' + pw, q]);", 'passes');
  flagged('--password=', 'src/x.js', "execFileSync('cypher-shell', [`--password=${pw}`, q]);", 'passes');
  flagged('a variable named for a secret', 'src/x.js', "execFileSync('cypher-shell', ['-u', user, nsecValue]);", 'passes');
  flagged('-p joined, in the file allowed to name the program', ORPHANS, "function zz(s, q) { return require('child_process').execFileSync('cypher-shell', ['-u', 'neo4j', `-p${s}`, q]); }", 'passes');
  flagged('a start, in the file allowed to name the program', ORPHANS, "function zz(q) { return require('child_process').execFileSync('cypher-shell', [q]); }", 'starts');
  // The file's own two lines, which compare a program's name with it, pass.
  const own = fs.readFileSync(path.join(ROOT, ORPHANS), 'utf8');
  const r = sweep([{ rel: ORPHANS, src: own }]);
  assert(r.starts.length === 0 && r.passes.length === 0, `${ORPHANS} as it is: ${show(r)}`);
  // --param and -P are not the password flag.
  const p = sweep([{ rel: 'src/lib/cypher-shell.js', src: "args.push('--param', `${name}=${value}`); const x = ['cypher-shell', '-P', 'a=1'];" }]);
  assert(p.passes.length === 0, `--param or -P flagged as a password: ${show(p.passes)}`);
});

test('AC-7 the wider rule: no other program is given a password, secret or nsec on its command line', () => {
  const flagged = (name, src) => {
    const { argv } = sweep([{ rel: 'src/x.js', src }]);
    assert(argv.length === 1, `${name}: ${show(argv)}`);
  };
  flagged('another program given a password flag', 'execSync(`neo4j-admin dbms set-initial-password ${pw}`);');
  flagged('an installer given --neo4jPassword=', 'installCommand += ` --neo4jPassword=${configArgs.neo4jPassword}`;');
  flagged('a secret interpolated into an exec call', 'execSync(`publish --key ${relaySecret}`);');
  flagged('a password flag in an argument array', "execFile('mysql', ['--password', pw]);");
  const notFlagged = sweep([{ rel: 'src/x.js', src: 'const pw = execSync(`source ${conf} && echo $NEO4J_PASSWORD`, { shell: "/bin/bash" });' }]);
  assert(notFlagged.argv.length === 0, `reading the password from the conf is flagged: ${show(notFlagged.argv)}`);
  const { argv } = sweep(sourceFiles());
  assert(argv.length === 0, `these lines put a secret on a command line:\n        - ${argv.join('\n        - ')}`);
});

/* ─────────────── Run ─────────────── */

async function run() {
  console.log('\n--- one helper runs cypher-shell (epic security-auth-exposure, Story 13) ---');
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
  console.log(`\none-helper-runs-cypher-shell: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  process.exitCode = 1; // cleared only by a summary with no failures
  run().then(({ fail }) => { process.exitCode = fail === 0 ? 0 : 1; }).catch((e) => { console.error(e); process.exitCode = 1; });
}

module.exports = { run, sweep, sourceFiles, codeLines, ALLOWED_TO_NAME };
