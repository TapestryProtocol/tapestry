'use strict';
/**
 * The install refusals name lifecycle seed-firmware: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/94-install-refusals-name-seed-firmware.md (AC3, AC4)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/94-install-refusals-name-seed-firmware.test-plan.md
 *
 * Stack-free. Each graph operation's sentence (S1 to S14) is held in its operation's suite, by running it; this suite
 * holds the sweep, and the class-thread refusal, run by the routes child (test/helpers/olderRoutesChild.js) over a graph
 * state whose installed firmware names the concept and its community reference (story graph-operations-first-slice
 * #112: the pull reads them from the graph, no longer from the firmware manifest).
 *
 *   IR1  no .js file under src/operations/catalog/graph/ names /api/firmware/install; a failure names each file and
 *        line. It read files, and the folder holds the nine files of the story's table
 *   IR2  the class-thread pull, with its community Superset missing and the community relay unreadable, answers 409
 *        anchor-unread with its own sentence, which names none of the route, TAPESTRY_LOCAL_TRUST or seed-firmware
 *
 * Story graph-operations-first-slice #98 (ADR graph-operations-first-slice/0098 Decision 6) rewrote IR2: the pull now
 * makes its own anchor, so story 94's AC4 sentence is never answered. It runs story 112's routes child over the graph
 * a seed-firmware install leaves, with a relay route that answers no relay read; story 98's own cases are in
 * class-thread-pull-anchor.test.js.
 *
 * And story 97's sweep (engineering-team/stories/graph-operations-first-slice/97-keyless-refusals-say-what-makes-the-key.md,
 * AC1, AC5; its sentences, K1 to K11, are held in their operations' suites, by running them):
 *   KR1  no string literal or template under src/operations/catalog/graph/ that names "no assistant key" also names
 *        seed-firmware or "Install it first"; a failure names each file and line. It read the folder's files, and
 *        found at least eight literals that name "no assistant key". And each file holds as many literals with the
 *        install advice (seed-firmware, with "Install it first" or "Install the firmware first", any case) as
 *        ADVICE_COUNTS says, every file it doesn't name none; a failure names the file, the count it found and the
 *        count the table gives. It reads one literal at a time, so it can't tell which refusal a literal ends up in: a
 *        keyless refusal built from two literals, its words in one and the advice in another (as _removal.js and
 *        create-set.js built theirs before story 97), passes the first check, and the second catches it only when it
 *        adds an advice literal to a file. A new keyless refusal that reuses a file's advice literal, through a builder
 *        such as _removal.js's notInstalled(what), is held by its operation's suite alone, by running it. A comment
 *        isn't a literal, so a comment that names the advice is counted nowhere
 *   KR2  the sentence that says what makes the key is written once in the folder's source, as the constant
 *        NO_ASSISTANT_KEY of _concepts.js, which exports it; _concepts.js and each file of the story's table use it
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const nt = require('nostr-tools');
const S = require('../../helpers/graphOpsSuite');
const H = require('../../helpers/installedFirmwareGraph');
const CG = require('../../helpers/cypherGraphFake');
const { emptyState } = require('../../helpers/graphFake');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph, the install refusals name lifecycle seed-firmware');

const GRAPH = path.join(ROOT, 'src/operations/catalog/graph');
const ROUTE = '/api/firmware/install';
const TABLE = ['_properties.js', '_elements.js', '_concepts.js', '_memberships.js', '_removal.js', '_fields.js', 'create-set.js', 'update-node.js', 'delete-node.js'];
/** Story 97's table: the files whose refusal fires for want of an assistant key. */
const KEYLESS = ['_properties.js', '_elements.js', '_memberships.js', '_removal.js', 'create-set.js', 'update-node.js', 'delete-node.js', '_fields.js'];
const CONSTANT = 'NO_ASSISTANT_KEY';
/**
 * How many literals of each file hold the install advice: every refusal of the folder that names lifecycle
 * seed-firmware as the way to install. A file it doesn't name holds none. A change here is read first: is the new
 * advice for a refusal made for want of an install, and not of an assistant key?
 */
const ADVICE_COUNTS = Object.freeze({ '_concepts.js': 2, '_fields.js': 1, '_properties.js': 1, '_removal.js': 1, 'create-set.js': 1 });
/** A literal that holds the install advice: seed-firmware, with "Install it first" or "Install the firmware first", any case. */
const holdsAdvice = (text) => {
  const lower = text.toLowerCase();
  return lower.includes('seed-firmware') && (lower.includes('install it first') || lower.includes('install the firmware first'));
};

/** Every .js file under dir, at any depth, as absolute paths, sorted. */
function jsFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...jsFiles(p));
    else if (e.isFile() && e.name.endsWith('.js')) out.push(p);
  }
  return out.sort();
}

/**
 * A JavaScript file's source, split: its string literals and templates, each with its line and its text between the
 * quotes (a template whole, its ${} parts and any literal inside them included; the literals inside are listed too),
 * and its code with comments and literals blanked, a template's ${} parts kept as code. `done` is false when the scan
 * ended inside a comment, literal or template, which means it misread the file. A / is a regular expression where an
 * operand would start.
 */
function scan(src) {
  const literals = [];
  let code = '';
  let i = 0;
  let line = 1;
  let ok = true;
  const step = () => { if (src[i] === '\n') line++; i++; };
  function quoted(q) { // at the opening quote; returns its text, the quotes left out
    const start = ++i;
    while (i < src.length && src[i] !== q && src[i] !== '\n') { if (src[i] === '\\') i++; i++; }
    if (src[i] !== q) ok = false;
    const text = src.slice(start, i);
    i++;
    return text;
  }
  function template() { // at the backtick
    const at = line;
    const start = ++i;
    while (i < src.length && src[i] !== '`') {
      if (src[i] === '\\') { i++; step(); continue; }
      if (src[i] === '$' && src[i + 1] === '{') { i += 2; codeUntil(true); continue; }
      step();
    }
    if (i >= src.length) ok = false;
    literals.push({ line: at, text: src.slice(start, i) });
    i++;
  }
  const operandNext = () => {
    const before = code.replace(/\s+$/, '');
    return !before || /[(,=:[!&|?{};+\-*%<>~^]$/.test(before) || /\b(return|typeof|case|in|of|void|delete|throw|new)$/.test(before);
  };
  function codeUntil(inTemplate) { // code, to the end of the file, or past the } that closes a template's ${
    let depth = 0;
    while (i < src.length) {
      const c = src[i];
      const n = src[i + 1];
      if (inTemplate && c === '}' && depth === 0) { i++; return; }
      if (c === '/' && n === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (c === '/' && n === '*') {
        const end = src.indexOf('*/', i + 2);
        if (end < 0) { ok = false; i = src.length; return; }
        while (i < end + 2) { if (src[i] === '\n') code += '\n'; step(); }
        code += ' ';
        continue;
      }
      if (c === "'" || c === '"') { const at = line; literals.push({ line: at, text: quoted(c) }); code += '""'; continue; }
      if (c === '`') { code += '"'; template(); code += '"'; continue; }
      if (c === '/' && operandNext()) { // a regular expression: up to its closing /, past any class, then its flags
        i++;
        let inClass = false;
        while (i < src.length && (inClass || src[i] !== '/')) {
          if (src[i] === '\n') { ok = false; break; }
          if (src[i] === '\\') i++;
          else if (src[i] === '[') inClass = true;
          else if (src[i] === ']') inClass = false;
          i++;
        }
        i++;
        while (/[a-z]/.test(src[i] || '')) i++;
        code += '/re/';
        continue;
      }
      if (c === '{') depth++;
      if (c === '}') depth--;
      code += c;
      step();
    }
    if (inTemplate) ok = false;
  }
  codeUntil(false);
  return { literals, code, done: ok };
}

test('IR1: no graph operation sends a caller to POST /api/firmware/install', () => {
  for (const f of TABLE) assert(fs.existsSync(path.join(GRAPH, f)), `src/operations/catalog/graph/${f}, one of the story's table, is there`);
  const files = jsFiles(GRAPH);
  assert(files.length >= TABLE.length, `the sweep read the graph operations' files; it found ${files.length}`);
  const hits = [];
  for (const f of files) {
    fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      if (line.includes(ROUTE)) hits.push(`${path.relative(ROOT, f)}:${i + 1}`);
    });
  }
  assert(hits.length === 0, `no file under src/operations/catalog/graph/ names ${ROUTE} (story 94 AC3); found it at ${hits.join(', ')}`);
});

test('IR2: the class-thread pull, its community Superset missing and the community relay unreadable, answers anchor-unread (story 98)', () => {
  // The pull reads the concept and its community reference from the graph (story graph-operations-first-slice #112,
  // ADR graph-operations-first-slice/0112 Decision 9): an installed list naming moth, moth's header pointing at the
  // curator's moth, and no community Superset. The routes child runs the real route over that state, and the relay
  // route answers that no relay could be read, so the anchor step (story 98, ADR 0098) refuses anchor-unread.
  const dir = tmp('install-refusals-class-thread-');
  const curator = 'c'.repeat(64);
  const superset = `39999:${curator}:moth-superset`;
  const relay = 'wss://dcosl.brainstorm.world';
  const ta = nt.getPublicKey(Uint8Array.from(Buffer.from('11'.repeat(32), 'hex'))); // the routes child's assistant
  const moth = `39998:${ta}:moth`;
  const state = emptyState();
  H.seedFirmware(state, { ta, list: { version: '1.0.0', at: '2026-12-01T00:00:00Z', nodes: [moth] } });
  const h = { eid: state.nextEid++, labels: ['ListHeader', 'ConceptHeader', 'TapestryNode'], props: { uuid: moth, pubkey: ta } };
  const b = { eid: state.nextEid++, labels: ['NostrEventTag'], props: { type: 'b', value: `39998:${curator}:moth`, value1: 'pointer' } };
  state.nodes.push(h, b);
  state.rels.push({ eid: state.nextEid++, type: 'HAS_TAG', from: h.eid, to: b.eid, props: {} });
  const stateFile = path.join(dir, 'graph.json');
  CG.writeState(stateFile, { ...state, failures: {}, log: [] });
  const specFile = path.join(dir, 'spec.json');
  const steps = [{ call: 'POST /api/concept/:handle/pull-community-class-thread', params: { handle: 'moth' } }];
  const fetch = [{ match: '/api/relay/external', json: { success: false, error: 'no relay answered', unreachable: [relay] } }];
  fs.writeFileSync(specFile, JSON.stringify({ stateFile, steps, fetch }));
  const env = S.childEnv(dir, { firmwareFolder: 'empty' });
  const r = spawnSync(process.execPath, [path.join(ROOT, 'test/helpers/olderRoutesChild.js'), specFile], { cwd: ROOT, encoding: 'utf8', env, timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
  const line = String(r.stdout || '').split('\n').find((l) => l.startsWith('RESULT:'));
  assert(line, `the child answered (exit ${r.status}): ${(r.stderr || r.stdout || '').slice(-600)}`);
  const out = JSON.parse(line.slice(7));
  assert(!out.error && out.loadErrors.length === 0, `the routes registered; got ${show(out.error || out.loadErrors).slice(0, 600)}`);
  const { status, body, reads, writes, fetched, published } = out.results[0];
  // The route's own reads, the installed firmware's two loads aside: moth's references, then the anchor.
  const anchorReads = reads.filter((q) => q.params && q.params.u === superset);
  assert(anchorReads.length === 1 && reads.length === 2 && reads[0].params.addresses, `it read moth's references, then looked for the community Superset, ${superset}, and nothing else; got ${show(reads)}`);
  assert(fetched.length === 1 && fetched[0].includes('/api/relay/external'), `it asked the relay route once, for the anchor; got ${show(fetched)}`);
  assert(writes.length === 0 && published.length === 0, `nothing writes or imports; got ${show({ writes, published })}`);
  assert(status === 409 && body && body.success === false && body.code === 'anchor-unread', `409 { success: false, code: anchor-unread }; got ${status} ${show(body)}`);
  const error = body.error;
  const sentence = `The community Superset ${superset} isn't in this instance's graph, and the community relay could not be read (${relay}). Nothing changed. Pull again when it answers, or record the letter with import nostr from a relay that holds it (addresses: ${superset}) and pull again.`;
  assert(error === sentence, `the sentence is its own text, character for character (story 98 AC6); got ${show(error)}`);
  for (const w of [ROUTE, 'TAPESTRY_LOCAL_TRUST', 'seed-firmware']) assert(!error.includes(w), `it names no ${w} (story 98 AC6); got ${show(error)}`);
});

test('KR1: no keyless refusal under src/operations/catalog/graph/ sends a caller to an install', () => {
  for (const f of KEYLESS) assert(fs.existsSync(path.join(GRAPH, f)), `src/operations/catalog/graph/${f}, one of story 97's table, is there`);
  const files = jsFiles(GRAPH);
  assert(files.length >= KEYLESS.length + 1, `the sweep read the graph operations' files; it found ${files.length}`);
  let keyless = 0;
  const hits = [];
  const advice = {};
  for (const f of files) {
    const { literals, done } = scan(fs.readFileSync(f, 'utf8'));
    assert(done, `the sweep read ${path.relative(ROOT, f)} to its end, outside any comment, literal or template`);
    advice[path.relative(GRAPH, f)] = literals.filter(({ text }) => holdsAdvice(text)).length;
    for (const { line, text } of literals) {
      if (!text.includes('no assistant key')) continue;
      keyless++;
      if (text.includes('seed-firmware') || text.includes('Install it first')) hits.push(`${path.relative(ROOT, f)}:${line}`);
    }
  }
  assert(keyless >= 8, `the sweep found the literals that name "no assistant key", at least eight; it found ${keyless}`);
  assert(hits.length === 0, `no literal that names "no assistant key" names seed-firmware or "Install it first" (story 97 AC5); found one at ${hits.join(', ')}`);
  const off = [...new Set([...Object.keys(advice), ...Object.keys(ADVICE_COUNTS)])].sort()
    .filter((f) => (advice[f] || 0) !== (ADVICE_COUNTS[f] || 0))
    .map((f) => `src/operations/catalog/graph/${f} holds ${advice[f] || 0}, the table ${ADVICE_COUNTS[f] || 0}`);
  assert(off.length === 0, `each file holds as many literals with the install advice as the table gives (story 97 AC5); ${off.join('; ')}`);
});

test('KR2: the sentence that says what makes the key is one constant of _concepts.js, which the keyless refusals use', () => {
  const unescape = (t) => t.replace(/\\(['"`\\])/g, '$1');
  const holding = [];
  const read = {};
  for (const f of jsFiles(GRAPH)) {
    const src = fs.readFileSync(f, 'utf8');
    const s = scan(src);
    assert(s.done, `the sweep read ${path.relative(ROOT, f)} to its end, outside any comment, literal or template`);
    read[path.relative(GRAPH, f)] = s;
    for (const { line, text } of s.literals) if (unescape(text).includes(S.MAKES_KEY)) holding.push({ file: path.relative(GRAPH, f), line, whole: unescape(text) === S.MAKES_KEY });
  }
  assert(holding.length === 1, `the sentence is written once in the folder's source (story 97 AC1); found it ${holding.length} times${holding.length ? `, at ${holding.map((h) => `${h.file}:${h.line}`).join(', ')}` : ''}`);
  const [h] = holding;
  assert(h.file === '_concepts.js' && h.whole, `it is a literal of _concepts.js that holds the sentence and nothing else; got ${show(h)}`);
  const concepts = read['_concepts.js'].code;
  assert(new RegExp(`\\bconst ${CONSTANT}\\s*=\\s*""\\s*;`).test(concepts), `_concepts.js keeps it as const ${CONSTANT}`);
  const kept = fs.readFileSync(path.join(GRAPH, '_concepts.js'), 'utf8').split('\n').findIndex((l) => new RegExp(`\\bconst ${CONSTANT}\\s*=`).test(l)) + 1;
  assert(kept === h.line, `the literal that holds the sentence is the one const ${CONSTANT} keeps; the const is at line ${kept}, the sentence at line ${h.line}`);
  assert(new RegExp(`module\\.exports\\s*=\\s*\\{[^}]*\\b${CONSTANT}\\b`).test(concepts), `_concepts.js exports ${CONSTANT}`);
  const uses = (code) => (code.match(new RegExp(`\\b${CONSTANT}\\b`, 'g')) || []).length;
  assert(uses(concepts) >= 3, `_concepts.js names ${CONSTANT} where it keeps it, where it exports it and where its own keyless refusal (lock) uses it; it names it ${uses(concepts)} times`);
  const without = KEYLESS.filter((f) => !uses(read[f].code));
  assert(without.length === 0, `each file of story 97's table uses ${CONSTANT}, in its code, not a comment; ${without.join(', ')} ${without.length === 1 ? 'does' : 'do'} not`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
