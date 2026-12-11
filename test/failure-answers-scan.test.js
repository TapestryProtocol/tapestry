'use strict';
/**
 * Story security-auth-exposure #14: a failure answer is a fixed sentence. The scan and its shrink-only list (AC-4, AC-9).
 *   Story: engineering-team/stories/security-auth-exposure/14-failure-answers-are-fixed-sentences.md
 *   Plan:  engineering-team/stories/security-auth-exposure/14-failure-answers-are-fixed-sentences.test-plan.md
 *   ADR:   engineering-team/decisions/security-auth-exposure/0008-failure-answers-are-fixed-sentences.md (Decision 8)
 *
 * The scan (test/helpers/failureAnswersScan.js) reads .js, .mjs and .cjs files under src/api/, src/middleware/ and
 * src/operations/, and src/firmware/install.js. It flags a response call whose arguments name an error binding, stderr,
 * or stdout outside answerOutput. test/fixtures/failure-answers/known.json holds each file's count; the scan fails
 * when a count differs from its entry in either direction, or when a flagged file has no entry. No count is allowed
 * for `.stack` in an answer or an error object answered whole.
 *
 * Stack-free: it reads files and runs nothing from them.
 */

const fs = require('fs');
const path = require('path');
const { scanSource, scanFiles, sourceFiles, codeOnly, closing } = require('./helpers/failureAnswersScan');

const ROOT = path.resolve(__dirname, '..');
const KNOWN_FILE = path.join(ROOT, 'test/fixtures/failure-answers/known.json');
const NL = '\n';

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }

const known = () => JSON.parse(fs.readFileSync(KNOWN_FILE, 'utf8')).files;

/** Where the scan and the list disagree: [] when they agree. */
function differences(list, byFile) {
  const out = [];
  for (const [rel, n] of Object.entries(byFile)) {
    if (!(rel in list)) out.push(`${rel}: ${n} flagged site(s), no entry in known.json`);
    else if (list[rel] !== n) out.push(`${rel}: ${n} flagged site(s), known.json says ${list[rel]}`);
  }
  for (const [rel, n] of Object.entries(list)) {
    if (!(rel in byFile)) out.push(`${rel}: no flagged site, known.json says ${n} (remove the entry)`);
  }
  return out;
}

let SCAN = null;
function scan() {
  if (!SCAN) SCAN = scanFiles(sourceFiles());
  return SCAN;
}

const sites = (src) => scanSource('src/api/x.js', src);

/* ─────────────── the list ─────────────── */

test('AC-9 known.json matches the scan, file by file, in both directions', () => {
  const diff = differences(known(), scan().byFile);
  assert(diff.length === 0, `${diff.length} file(s):${NL}        - ${diff.join(`${NL}        - `)}`);
});

test('AC-9 known.json holds only scanned files, each with a count above zero', () => {
  const scanned = new Set(sourceFiles().map((f) => f.rel));
  for (const [rel, n] of Object.entries(known())) {
    assert(scanned.has(rel), `${rel} is in known.json but is not a scanned file`);
    assert(Number.isInteger(n) && n > 0, `${rel}: count ${n}`);
  }
});

test('AC-4 no scanned file puts .stack or an error object whole into a response', () => {
  const bad = scan().sites.filter((s) => s.stack || s.whole).map((s) => `${s.rel}:${s.line} (${s.stack ? '.stack' : 'the error object whole'})`);
  assert(bad.length === 0, `${bad.length} site(s):${NL}        - ${bad.join(`${NL}        - `)}`);
});

/* ─────────────── AC-9 shown two ways ─────────────── */

test('AC-9 adding `error: err.message` to a clean handler fails the scan, naming the file', () => {
  const files = sourceFiles();
  const list = known();
  const clean = files.find((f) => f.rel.startsWith('src/api/') && !(f.rel in list) && /async function \w+\(req, res\) \{/.test(f.src));
  assert(clean, 'no clean handler file with an `async function x(req, res) {` to edit');
  const edited = clean.src.replace(/async function (\w+)\(req, res\) \{/, (m) => `${m}\n  try { await Promise.resolve(); } catch (err) { return res.status(500).json({ success: false, error: err.message }); }`);
  const byFile = scanFiles(files.map((f) => (f === clean ? { rel: f.rel, src: edited } : f))).byFile;
  const diff = differences(list, byFile).filter((d) => d.startsWith(`${clean.rel}:`));
  assert(diff.length === 1 && /no entry in known\.json/.test(diff[0]), `the edited file was not named: ${JSON.stringify(diff)}`);
});

test('AC-9 fixing a listed site without lowering its entry fails the scan, naming the file', () => {
  const files = sourceFiles();
  const list = known();
  const byFileNow = scan().byFile;
  const rel = Object.keys(list).find((r) => byFileNow[r] === list[r] && list[r] >= 1);
  assert(rel, 'no listed file whose count matches known.json today');
  const f = files.find((x) => x.rel === rel);
  const site = scanSource(rel, f.src)[0];
  const lines = f.src.split(NL);
  lines[site.line - 1] = lines[site.line - 1].replace(/\bres(?:ponse)?\b[\s\S]*$/, "res.status(500).json({ success: false, error: 'Could not do it.' });");
  const byFile = scanFiles(files.map((x) => (x === f ? { rel, src: lines.join(NL) } : x))).byFile;
  const diff = differences(list, byFile).filter((d) => d.startsWith(`${rel}:`));
  assert(diff.length === 1, `fixing ${rel}:${site.line} left no difference for the file: ${JSON.stringify(diff)}`);
});

/* ─────────────── controls: what the scan flags and what it doesn't ─────────────── */

test('control: a catch parameter in an answer is flagged', () => {
  const s = sites(`try { x(); } catch (err) {\n  res.status(500).json({ success: false, error: err.message });\n}`);
  assert(s.length === 1 && s[0].line === 2 && s[0].names.includes('err'), JSON.stringify(s));
});

test('control: a .catch parameter is flagged, arrow and function forms', () => {
  const a = sites(`p().catch((e) => res.json({ error: e.message }));`);
  const b = sites(`p().catch(function (error) {\n  res.status(500).send(error.message);\n});`);
  assert(a.length === 1 && a[0].names.includes('e'), `arrow: ${JSON.stringify(a)}`);
  assert(b.length === 1 && b[0].names.includes('error'), `function: ${JSON.stringify(b)}`);
});

test('control: the error, stdout and stderr of an error-first callback are flagged', () => {
  const s = sites([
    "exec('x', (error, stdout, stderr) => {",
    '  if (error) return res.status(500).json({ error: error.message });',
    '  if (stderr) return res.json({ warn: stderr });',
    '  res.json({ out: stdout });',
    '});',
  ].join(NL));
  assert(s.length === 3, JSON.stringify(s));
  assert(s[0].names.includes('error') && s[1].names.includes('stderr') && s[2].names.includes('stdout'), JSON.stringify(s));
});

test('control: a callback whose first parameter is not an error name is not an error binding', () => {
  const s = sites(`items.forEach((item) => res.write(item.name));`);
  assert(s.length === 0, JSON.stringify(s));
});

test('control: .stack in an answer is flagged as a stack', () => {
  const s = sites(`try { x(); } catch (e) { res.status(500).json({ error: e.message, stack: e.stack }); }`);
  assert(s.length === 1 && s[0].stack, JSON.stringify(s));
});

test('control: a whole error object or its string form is flagged as whole', () => {
  for (const body of ['{ error: err }', '{ error: `${err}` }', '{ error: String(err) }', '{ error: err.toString() }', 'err']) {
    const s = sites(`try { x(); } catch (err) { res.status(500).json(${body}); }`);
    assert(s.length === 1 && s[0].whole, `${body}: ${JSON.stringify(s)}`);
  }
});

test('control: a property, a test or a helper of the error is not whole', () => {
  for (const body of ['{ error: err.message }', '{ code: err && err.code }', '{ failed: !err }', '{ t: err ? 1 : 0 }', '{ error: answerFor(err, "x") }']) {
    const s = sites(`try { x(); } catch (err) { res.status(500).json(${body}); }`);
    assert(s.every((x) => !x.whole), `${body}: ${JSON.stringify(s)}`);
  }
});

test('control: comments and strings that spell a binding are not flagged', () => {
  const s = sites([
    'try { x(); } catch (err) {',
    '  // res.json({ error: err.message })',
    "  res.status(500).json({ error: 'err.message stderr stdout' });",
    '  /* res.send(stderr) */',
    '  res.json({ note: `no ${"err"} here` });',
    '}',
  ].join(NL));
  assert(s.length === 0, JSON.stringify(s));
});

test('control: an object key spelled like a binding does not name it', () => {
  const s = sites(`try { x(); } catch (error) { res.status(500).json({ success: false, error: 'Could not read.' }); }`);
  assert(s.length === 0, JSON.stringify(s));
});

test('control: a binding is in scope only inside its block', () => {
  const s = sites(`try { x(); } catch (err) { log(err); }\nres.json({ error: err });`);
  assert(s.length === 0, JSON.stringify(s));
});

test('control: the body given to answerFailure is read; answerOutput is not a response call', () => {
  const a = sites(`try { x(); } catch (err) { answerFailure(res, err, { label: 'x', body: { error: err.message } }); }`);
  const b = sites(`try { x(); } catch (err) { answerFailure(res, err, { label: 'x', body: { error: 'Could not.' } }); }`);
  const c = sites(`exec('x', (error, stdout) => { answerOutput(res, stdout, { success: true }); });`);
  assert(a.length === 1, `answerFailure with err.message: ${JSON.stringify(a)}`);
  assert(b.length === 0, `answerFailure with a fixed body: ${JSON.stringify(b)}`);
  assert(c.length === 0, `answerOutput: ${JSON.stringify(c)}`);
});

test('control: res.status(…).set(…).send(…) and response.end(…) are response calls', () => {
  const s = sites(`try { x(); } catch (err) {\n  res.status(500).set('x', 'y').send(err.message);\n  response.end(err.message);\n}`);
  assert(s.length === 2, JSON.stringify(s));
});

test('control: codeOnly keeps lines and offsets', () => {
  const src = "a('x\\n'); // c\n/* d\n e */ b(`y ${z}`);";
  const out = codeOnly(src);
  assert(out.length === src.length && out.split(NL).length === src.split(NL).length, 'length or lines changed');
  assert(out.includes('${z}') && !out.includes(' c') && !out.includes('y '), JSON.stringify(out));
});

test('control: src/api/index.js is read to its end', () => {
  const f = sourceFiles().find((x) => x.rel === 'src/api/index.js');
  assert(f, 'src/api/index.js is not among the scanned files');
  const n = f.src.split(NL).length;
  const appended = `${f.src}\nfunction lastOne(req, res) { try { x(); } catch (err) { res.json({ error: err.message }); } }\n`;
  const s = scanSource(f.rel, appended);
  assert(s.some((x) => x.line === n + 1), `a site on the file's last line (${n + 1}) was not flagged`);
});

test('control: the scanned files are the ones Decision 8 names, and only those', () => {
  const rels = sourceFiles().map((f) => f.rel);
  assert(rels.includes('src/firmware/install.js'), 'src/firmware/install.js is not scanned');
  assert(rels.some((r) => r.startsWith('src/middleware/')) && rels.some((r) => r.startsWith('src/operations/')), 'a scanned folder is missing');
  const stray = rels.filter((r) => !/^src\/(api|middleware|operations)\//.test(r) && r !== 'src/firmware/install.js');
  assert(stray.length === 0, `outside the scanned paths: ${stray.join(', ')}`);
  assert(rels.every((r) => /\.(js|mjs|cjs)$/.test(r) && !/node_modules|\/\./.test(r)), 'a file that is not .js, .mjs or .cjs, or under node_modules or a dot folder');
});

/* ─────────────── Review round 1: the list only shrinks (finding 10) ─────────────── */

// The most the list may hold. Lower these with each fix that takes sites off the list; never raise them. A commit
// that adds a site and raises its file's entry still fails here.
const CEILING = { sites: 287, files: 137 };

test('R10 known.json holds at most the ceiling, and the scan finds no more', () => {
  const list = known();
  const listed = Object.values(list).reduce((a, b) => a + b, 0);
  const files = Object.keys(list).length;
  assert(listed <= CEILING.sites && files <= CEILING.files, `known.json holds ${listed} sites in ${files} files; the ceiling is ${CEILING.sites} in ${CEILING.files}`);
  const found = scan().sites.length;
  assert(found <= CEILING.sites, `the scan finds ${found} sites; the ceiling is ${CEILING.sites}`);
});

test('R10 adding a site and raising its entry to match fails the ceiling', () => {
  const list = { ...known(), 'src/api/fa-new.js': 1 };
  const listed = Object.values(list).reduce((a, b) => a + b, 0);
  assert(listed > CEILING.sites || Object.keys(list).length > CEILING.files, 'a raised list stays under the ceiling: the ceiling is not tight');
});

/* ─────────────── Review round 1: more forms the scan flags (finding 17) ─────────────── */

test('control: a spread of the error is flagged as whole', () => {
  const s = sites(`try { x(); } catch (err) { res.status(500).json({ success: false, ...err }); }`);
  assert(s.length === 1 && s[0].whole && s[0].names.includes('err'), JSON.stringify(s));
});

test('control: a child\'s stderr or stdout read as a property is flagged', () => {
  const a = sites(`const result = run();\nres.json({ error: result.stderr });`);
  const b = sites(`exec('x', (e, r) => { res.json({ out: r.stdout }); });`);
  assert(a.length === 1 && a[0].names.includes('stderr'), `result.stderr: ${JSON.stringify(a)}`);
  assert(b.length === 1 && b[0].names.includes('stdout'), `r.stdout: ${JSON.stringify(b)}`);
});

/* ─────────────── Review round 1: every label is a fixed string (findings 1 and 16) ─────────────── */

/** Every .js file under src/, outside node_modules. */
function allSourceFiles() {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(js|mjs|cjs)$/.test(e.name)) out.push({ rel: path.relative(ROOT, p), src: fs.readFileSync(p, 'utf8') });
    }
  };
  walk(path.join(ROOT, 'src'));
  return out;
}

/** The top-level arguments of a call, as text from the original source: ['a', ' { b }']. */
function argumentsOf(src, code, open) {
  const end = closing(code, open) - 1;
  const out = [];
  let depth = 0;
  let from = open + 1;
  for (let i = open + 1; i < end; i++) {
    const c = code[i];
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') depth--;
    else if (c === ',' && depth === 0) { out.push(src.slice(from, i)); from = i + 1; }
  }
  out.push(src.slice(from, end));
  return out;
}

/** Each label given to logFailure, answerFailure or startChild: [{ rel, line, text }]. */
function labelsGiven() {
  const out = [];
  // the helpers pass their own parameter through; their callers are the ones read
  const definitions = new Set(['src/lib/answer-failure.js', 'src/lib/start-child.js']);
  for (const f of allSourceFiles()) {
    if (definitions.has(f.rel) || !/\b(?:logFailure|answerFailure|startChild)\s*\(/.test(f.src)) continue;
    const code = codeOnly(f.src);
    const lineAt = (i) => code.slice(0, i).split(NL).length;
    for (const m of code.matchAll(/\b(logFailure|answerFailure|startChild)\s*\(/g)) {
      if (/function\s*$/.test(code.slice(0, m.index)) || code[m.index - 1] === '.') continue;
      const open = m.index + m[0].length - 1;
      const args = argumentsOf(f.src, code, open);
      let text = null;
      if (m[1] === 'logFailure') text = args[0];
      else if (m[1] === 'startChild') text = args[3];
      else {
        const opts = args[2] || '';
        const lm = /(?:^|[{,\s])label\s*:\s*/.exec(opts);
        text = lm ? opts.slice(lm.index + lm[0].length).split(/,\s*(?:status|body)\s*:|\s*}\s*$/)[0] : '';
      }
      out.push({ rel: f.rel, line: lineAt(m.index), fn: m[1], text: (text || '').trim() });
    }
  }
  return out;
}

/**
 * A lookup of fixed labels: `NAME[key]`, `NAME[key][n]` or `NAME[key].name`, NAME being a const object literal in the
 * same file that holds only quoted strings LABEL accepts (no template, no concatenation). Its strings, or null.
 */
function lookupLabels(rel, text) {
  const m = /^([A-Z][A-Z0-9_]*)\[[\w.]+\](?:\[\d+\]|\.\w+)?$/.exec(text);
  if (!m) return null;
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const code = codeOnly(src);
  const decl = new RegExp(`\\bconst\\s+${m[1]}\\s*=\\s*\\{`).exec(code);
  if (!decl) return null;
  const open = decl.index + decl[0].length - 1;
  const body = src.slice(open + 1, closing(code, open) - 1);
  if (/[`+]/.test(body.replace(/'[^'\\\n]*'/g, "''"))) return null;
  return [...body.matchAll(/'([^'\\\n]*)'/g)].map((x) => x[1]);
}

test('R1 every label given to logFailure, answerFailure or startChild is a quoted string that LABEL accepts, or a lookup of such strings', () => {
  const { LABEL } = require(path.join(ROOT, 'src/lib/answer-failure.js'));
  const given = labelsGiven();
  assert(given.length > 100, `only ${given.length} labels found: the reader is broken`);
  const bad = given.filter((g) => {
    const lit = /^'([^'\\]*)'$/.exec(g.text);
    if (lit) return !LABEL.test(lit[1]);
    const table = lookupLabels(g.rel, g.text);
    return !table || table.length === 0 || !table.every((l) => LABEL.test(l));
  }).map((g) => `${g.rel}:${g.line} ${g.fn}: ${g.text.slice(0, 60) || '(none)'}`);
  assert(bad.length === 0, `${bad.length} label(s):${NL}        - ${bad.join(`${NL}        - `)}`);
});

test('control: a lookup of fixed labels passes R1\'s reader, and one holding a template does not', () => {
  const dir = fs.mkdtempSync(path.join(ROOT, 'test', '.fa-lookup-'));
  try {
    const good = path.join(dir, 'good.js');
    const bad = path.join(dir, 'bad.js');
    fs.writeFileSync(good, "const LABELS = {\n  a: ['fa one', 'fa two'],\n};\nlogFailure(LABELS[k][0], e);\n");
    fs.writeFileSync(bad, "const LABELS = {\n  a: [`fa ${x}`, 'fa two'],\n};\nlogFailure(LABELS[k][0], e);\n");
    const rel = (f) => path.relative(ROOT, f);
    assert(JSON.stringify(lookupLabels(rel(good), 'LABELS[k][0]')) === '["fa one","fa two"]', `good: ${JSON.stringify(lookupLabels(rel(good), 'LABELS[k][0]'))}`);
    assert(lookupLabels(rel(bad), 'LABELS[k][0]') === null, 'a lookup holding a template passed');
    assert(lookupLabels(rel(good), 'labels[k]') === null && lookupLabels(rel(good), 'LABELS[k] + x') === null, 'a non-lookup passed');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('control: the label reader finds a template label and a label with a comma', () => {
  const src = "logFailure(`fa ${kind}`, e);\nanswerFailure(res, e, { label: 'fa, x', body: {} });\nstartChild('x', [], undefined, 'fa ok');";
  const code = codeOnly(src);
  const found = [];
  for (const m of code.matchAll(/\b(logFailure|answerFailure|startChild)\s*\(/g)) found.push(argumentsOf(src, code, m.index + m[0].length - 1));
  assert(found[0][0].trim() === '`fa ${kind}`' && /'fa, x'/.test(found[1][2]) && found[2][3].trim() === "'fa ok'", JSON.stringify(found));
});

/* ─────────────── Run ─────────────── */

async function run() {
  console.log(`${NL}--- failure answers: the scan and its shrink-only list (epic security-auth-exposure, Story 14) ---`);
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      pass++;
    } catch (err) {
      console.log(`  FAIL  ${name}${NL}        ${err.message}`);
      failures.push({ name, message: err.message });
      fail++;
    }
  }
  console.log(`${NL}failure-answers-scan: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  process.exitCode = 1;
  run().then(({ fail }) => { process.exitCode = fail === 0 ? 0 : 1; }).catch((e) => { console.error(e); process.exitCode = 1; });
}

module.exports = { run, differences };
