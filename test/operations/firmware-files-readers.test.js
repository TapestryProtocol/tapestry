'use strict';
/**
 * The files that may still read the firmware's files: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/80-read-installed-firmware-from-the-graph.md (AC7)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0080-read-installed-firmware-from-the-graph.md (Decision 10)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/80-read-installed-firmware-from-the-graph.test-plan.md
 *
 * A file requires the files module, src/api/normalize/firmware.js, when its text matches normalize/firmware['"], or it is
 * under src/api/normalize/ and requires ./firmware (ADR graph-operations-first-slice/0043's implementation notes). The
 * files that do are exactly LISTED. Each story that moves a reader onto src/lib/installedFirmware.js takes its file off
 * the list in the same pull request; the list ends at the install, the rules generator and seed-firmware's source.
 *
 *   FL1  the requirers under src/ are exactly LISTED, both ways, each difference named
 *   FL2  the rule itself, over throwaway folders: a listed file with its require taken out fails, naming it; a new file
 *        that requires the module fails, naming it
 *   FL3  (review round 1, finding 14) a file that reads the firmware's folder itself, through TAPESTRY_FIRMWARE_DIR or a
 *        path to firmware/active or firmware/versions, is the files module or on the list; a new one fails, naming it
 *
 * Story graph-operations-first-slice #93 (ADR graph-operations-first-slice/0093 Decision 4) takes five graph files off
 * the list, which then holds 19, and keeps four for what firmware made:
 *   FL1  as above, at 19
 *   FL4  in the four graph files that stay, the files module is named only inside the functions Decision 4 lists
 *
 * Story graph-operations-first-slice #96 (ADR graph-operations-first-slice/0096 Decision 11) takes src/api/firmware/index.js
 * off the list and puts src/api/firmware/carried.js on it, the one file that reads the carried folder for the firmware
 * routes; it reads the folder itself and doesn't require the files module, so a listed file passes FL1 when it does
 * either. The list still holds 19:
 *   FL1  as above, at 19, a listed file either requiring the files module or reading the folder
 *   FL5  carried.js doesn't require the files module; index.js neither requires it nor reads the folder
 *
 * Story graph-operations-first-slice #111 (ADR graph-operations-first-slice/0111 Decision 8, and the owner's ruling of
 * 2026-12-11 on Decision 7) takes the rules group's _rules.js and list-rules.js off the list, and
 * src/operations/rules/relationship-type-allowed.js, which then holds 16:
 *   FL1  as above, at 16
 *   FL2  takes src/api/property/index.js as its example of a listed file
 *   FL6  nothing under src/operations/catalog/rules/ or src/operations/rules/ requires the files module or
 *        src/firmware/
 *
 * Story graph-operations-first-slice #110 (ADR graph-operations-first-slice/0110 Decisions 2 and 3) reads what firmware
 * made from the installed-firmware list, which takes _elements.js, _memberships.js and _sets.js off the list:
 *   FL1  as above, at 13, over story 111's 16
 *   FL4  _concepts.js names the files module only in conceptNodes
 *   FL7  no file under the graph catalog requires src/firmware/target.js
 *
 * Story graph-operations-first-slice #112 (ADR graph-operations-first-slice/0112 Decision 13) takes the seven older
 * route files off the list, which then holds 6 over story 110's 13, and adds two files that give routes the installed
 * firmware:
 *   FL1  as above, at 6
 *   FL2  takes src/operations/catalog/lifecycle/seed-firmware.js as its example of a listed file, since
 *        src/api/property/index.js leaves the list
 *   FL8  the seven files, src/lib/routeFirmware.js and src/lib/jsonSchemaWordTypes.js neither require the files module
 *        nor read the folder, and none is listed; the files module requires src/lib/jsonSchemaWordTypes.js
 *
 * Story graph-operations-first-slice #120 (ADR graph-operations-first-slice/0120 Decisions 1, 3, 4 and 9) takes
 * _concepts.js off the list, which then holds 5. The list is at its end state; a file joins it only by an ADR. Each file
 * is on it for one reason:
 *   src/firmware/install.js                            today's install: it signs firmware from the files
 *   src/firmware/element-sync.js                       part of today's install, required by install.js alone
 *   src/firmware/graph-rules.js                        the rules generator: it writes graph-rule's element files there
 *   src/operations/catalog/lifecycle/seed-firmware.js  seed-firmware's source: the folder it hands to buildTarget
 *   src/api/firmware/carried.js                        the carried files, read for today's install, the migration that
 *                                                      runs seed-firmware, and the versions route; it reads the folder
 *                                                      itself and leaves with firmware/ (ADR 0096 Decision 5)
 * Story firmware-safety-switch #1 (ADR firmware-safety-switch/0001 Amendment 1) adds a sixth, by that ADR:
 *   src/operations/catalog/lifecycle/_edits.js         the edits a reinstall would undo: seed-firmware's plan, built
 *                                                      from the folder it hands to buildTarget, as seed-firmware's is;
 *                                                      it goes with today's install
 *   FL1  as above, at 6
 *
 * The files module exports six names, each called by a listed file:
 *   FL1  as above, at 5
 *   FL4  no file under src/operations/catalog/graph/ requires the files module or reads the folder
 *   FL8  _concepts.js joins the nine as a tenth; the files module no longer requires src/lib/jsonSchemaWordTypes.js
 *   FL9  the files module exports the six and names none of the nine that went; the listed files name none of the nine
 *   FL10 each of the six is named by a listed file that requires the module; a seventh export, or one whose last caller
 *        goes, fails, naming it
 * The suite exports LISTED, which test/operations/firmware-reading-docs.test.js holds docs/STACK.md's list to.
 *
 * Review round 1 of story 120 (engineering-team/reviews/graph-operations-first-slice/120-list-end-state-and-docs.md,
 * finding 2) widens the two patterns: a require of the files module is found with the .js suffix and in the
 * path.join(..., 'normalize', 'firmware') form, and a read of the folder in the path.join(..., 'firmware', 'active')
 * form too. A path the code computes in any other way, such as a name built from parts, is not found: the patterns
 * read text, and the suite names that limit here rather than load every file under src/.
 *   FL2  also fails a new file that requires the module with the .js suffix, or through path.join
 *   FL3  also fails a new file that reads the folder through path.join
 *   FL8  src/lib/jsonSchemaWordTypes.js no longer says the files module exports its array (finding 4)
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the files that may read the firmware\'s files');

const G = 'src/operations/catalog/graph';
const LISTED = Object.freeze([
  'src/api/firmware/carried.js',
  'src/firmware/element-sync.js',
  'src/firmware/graph-rules.js',
  'src/firmware/install.js',
  'src/operations/catalog/lifecycle/_edits.js',
  'src/operations/catalog/lifecycle/seed-firmware.js',
]);

/** Every *.js under `dir`, as paths relative to `root`, with '/' between parts. */
function jsUnder(root, dir) {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); } else if (e.name.endsWith('.js')) out.push(path.relative(root, p).split(path.sep).join('/'));
    }
  };
  walk(path.join(root, dir));
  return out.sort();
}

/** The files under <root>/src that require the files module, by the two patterns. */
function requirers(root) {
  return jsUnder(root, 'src').filter((rel) => {
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    if (/normalize\/firmware(?:\.js)?['"]/.test(text)) return true;
    if (/['"]normalize['"]\s*,\s*['"]firmware(?:\.js)?['"]/.test(text)) return true;
    return rel.startsWith('src/api/normalize/') && /require\(\s*['"]\.\/firmware(?:\.js)?['"]\s*\)/.test(text);
  });
}

const FILES_MODULE = 'src/api/normalize/firmware.js';
/** The files under <root>/src that read the firmware's folder themselves. */
function folderReaders(root) {
  return jsUnder(root, 'src').filter((rel) => /TAPESTRY_FIRMWARE_DIR|\.\.\/firmware\/(active|versions)\b|['"]firmware['"]\s*,\s*['"](?:active|versions)['"]/.test(fs.readFileSync(path.join(root, rel), 'utf8')));
}
/** Each folder reader that is neither the files module nor on the list: → problems, each naming a file. */
function compareFolderReaders(root, listed = LISTED) {
  const ok = new Set([FILES_MODULE, ...listed]);
  return folderReaders(root).filter((f) => !ok.has(f)).map((f) => `${f} reads the firmware's folder itself and isn't on the list: read the installed firmware through src/lib/installedFirmware.js`);
}

/**
 * The comparison: → the problems, each naming a file. A file is found when it requires the files module, or when it
 * reads the firmware's folder itself (story graph-operations-first-slice #96: carried.js does that alone).
 */
function compare(root, listed = LISTED) {
  const found = new Set([...requirers(root), ...folderReaders(root).filter((f) => f !== FILES_MODULE)]);
  const want = new Set(listed);
  const problems = [];
  for (const f of [...found].sort()) if (!want.has(f)) problems.push(`${f} requires the files module or reads the firmware's folder, and isn't on the list: read the installed firmware through src/lib/installedFirmware.js`);
  for (const f of [...want].sort()) if (!found.has(f)) problems.push(`${f} is on the list and no longer requires the files module or reads the firmware's folder: take it off the list`);
  return problems;
}

test('FL1 [AC7; Decision 10; story 93 AC8; story 96 AC10; story 111 AC9; story 110; story 112 AC11; story 120 AC1]: the files under src/ that require the files module or read its folder are exactly the 6 listed', () => {
  assert(LISTED.length === 6, `the list holds 6 files; got ${LISTED.length}`);
  const want = ['src/api/firmware/carried.js', 'src/firmware/element-sync.js', 'src/firmware/graph-rules.js', 'src/firmware/install.js', 'src/operations/catalog/lifecycle/_edits.js', 'src/operations/catalog/lifecycle/seed-firmware.js'];
  assert(show(LISTED) === show(want), `the list is the five of ADR 0120 Decision 1 and the sixth of ADR firmware-safety-switch/0001 Amendment 1, in order; got ${show(LISTED)}`);
  const problems = compare(ROOT);
  assert(problems.length === 0, `the requirers match the list:\n        ${problems.join('\n        ')}`);
});

test('FL2 [AC7; Decision 10]: the rule names a listed file that stopped requiring the module, and a new file that requires it', () => {
  const root = tmp('firmware-files-readers-');
  const copyFile = (rel, text) => {
    const to = path.join(root, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, text === undefined ? fs.readFileSync(path.join(ROOT, rel), 'utf8') : text);
  };
  for (const rel of LISTED) copyFile(rel);
  assert(compare(root).length === 0, `the copy matches the list; got ${show(compare(root))}`);
  const target = 'src/operations/catalog/lifecycle/seed-firmware.js';
  const text = fs.readFileSync(path.join(ROOT, target), 'utf8');
  copyFile(target, text.split('\n').filter((l) => !/normalize\/firmware['"]/.test(l)).join('\n'));
  const p1 = compare(root);
  assert(p1.length === 1 && p1[0].startsWith(target), `a listed file with its require taken out fails, naming it; got ${show(p1)}`);
  copyFile(target);
  const stray = 'src/operations/catalog/graph/a-new-reader.js';
  copyFile(stray, "'use strict';\nconst firmware = require('../../../api/normalize/firmware');\nmodule.exports = { firmware };\n");
  const local = 'src/api/normalize/another.js';
  copyFile(local, "'use strict';\nconst firmware = require('./firmware');\nmodule.exports = { firmware };\n");
  // Review round 1, finding 2 (L7, L8): the .js suffix, and the path.join form.
  const suffixed = 'src/lib/zz-ext.js';
  copyFile(suffixed, "'use strict';\nmodule.exports = require('../api/normalize/firmware.js');\n");
  const joined = 'src/lib/zz-joined.js';
  copyFile(joined, "'use strict';\nconst path = require('path');\nmodule.exports = require(path.join(__dirname, '..', 'api', 'normalize', 'firmware'));\n");
  const p2 = compare(root);
  const named = [stray, local, suffixed, joined];
  assert(p2.length === 4 && named.every((f) => p2.some((p) => p.startsWith(f))), `a new requirer fails, naming it, however the require is spelled; got ${show(p2)}`);
});

test('FL3 [AC7; Decision 10; review round 1, finding 14]: a file that reads the firmware\'s folder itself is the files module or on the list', () => {
  const now = compareFolderReaders(ROOT);
  assert(now.length === 0, `every reader of the folder is allowed:\n        ${now.join('\n        ')}`);
  assert(folderReaders(ROOT).includes(FILES_MODULE), `the files module is found by the pattern; got ${show(folderReaders(ROOT))}`);
  const root = tmp('firmware-folder-readers-');
  const write = (rel, text) => { const to = path.join(root, rel); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, text); };
  write('src/operations/catalog/graph/reads-the-folder.js', "'use strict';\nmodule.exports = () => process.env.TAPESTRY_FIRMWARE_DIR;\n");
  write('src/operations/catalog/graph/reads-active.js', "'use strict';\nmodule.exports = require('path').resolve(__dirname, '../../../../firmware/active');\n");
  // Review round 1, finding 2 (L9): the path.join form.
  write('src/lib/reads-joined.js', "'use strict';\nconst path = require('path');\nmodule.exports = path.join(__dirname, '..', '..', 'firmware', 'active', 'manifest.json');\n");
  const p = compareFolderReaders(root);
  const named = ['src/operations/catalog/graph/reads-the-folder.js', 'src/operations/catalog/graph/reads-active.js', 'src/lib/reads-joined.js'];
  assert(p.length === 3 && named.every((f) => p.some((x) => x.startsWith(f))), `a new reader of the folder fails, naming it; got ${show(p)}`);
});

test('FL4 [story 120 AC2; ADR 0120 Decision 9]: no file under src/operations/catalog/graph/ requires the files module or reads the firmware\'s folder', () => {
  const files = jsUnder(ROOT, G);
  assert(files.includes(`${G}/_concepts.js`), `the folder is read: ${G}/_concepts.js is among its files; got ${show(files)}`);
  const req = new Set(requirers(ROOT));
  const reads = new Set(folderReaders(ROOT));
  const reaching = files.filter((f) => req.has(f) || reads.has(f));
  assert(reaching.length === 0, `no graph file reaches the firmware's files; these do: ${show(reaching)}`);
});

test('FL5 [story 96 AC10; ADR 0096 Decision 11]: carried.js reads the folder without the files module; the firmware routes\' index.js neither requires it nor reads the folder', () => {
  const CARRIED = 'src/api/firmware/carried.js';
  const INDEX = 'src/api/firmware/index.js';
  assert(fs.existsSync(path.join(ROOT, CARRIED)), `${CARRIED} exists (ADR 0096 Decision 5)`);
  assert(!requirers(ROOT).includes(CARRIED), `${CARRIED} doesn't require the files module`);
  assert(folderReaders(ROOT).includes(CARRIED), `${CARRIED} reads the carried folder itself`);
  assert(!requirers(ROOT).includes(INDEX) && !folderReaders(ROOT).includes(INDEX), `${INDEX} neither requires the files module nor reads the firmware's folder`);
  assert(!LISTED.includes(INDEX) && LISTED.includes(CARRIED), `the list holds ${CARRIED} and not ${INDEX}`);
});

test('FL6 [story 111 AC9; ADR 0111 Decisions 7 and 8]: nothing under src/operations/catalog/rules/ or src/operations/rules/ requires the files module or src/firmware/', () => {
  const code = (rel) => S.stripComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  const files = [...jsUnder(ROOT, 'src/operations/catalog/rules'), ...jsUnder(ROOT, 'src/operations/rules')];
  assert(files.includes('src/operations/rules/relationship-type-allowed.js') && files.includes('src/operations/catalog/rules/_rules.js'), 'both folders are read');
  const reaching = files.filter((rel) => /normalize\/firmware|\/firmware\/(element-sync|target|install|graph-rules)\b/.test(code(rel)));
  assert(reaching.length === 0, `no file there requires the files module or src/firmware/; got ${show(reaching)}`);
});

test('FL7 [story 110 AC2; ADR 0110 Decision 2]: no file under the graph catalog requires the install target', () => {
  const dir = path.join(ROOT, G);
  const found = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).filter((f) => /firmware\/target['"]/.test(fs.readFileSync(path.join(dir, f), 'utf8')));
  assert(found.length === 0, `no graph file requires src/firmware/target.js; got ${show(found)}`);
});

test('FL8 [story 112 AC9, AC11; ADR 0112 Decisions 11 and 13; story 120 AC2, AC3]: the seven older route files, the two new ones and _concepts.js neither require the files module nor read the folder; the files module doesn\'t require jsonSchemaWordTypes.js', () => {
  const TEN = [
    'src/api/adoption/index.js', 'src/api/audit/index.js', 'src/api/concept/pullClassThread.js', 'src/api/normalize/index.js',
    'src/api/normalize/nodes.js', 'src/api/normalize/relationships.js', 'src/api/property/index.js',
    'src/lib/routeFirmware.js', 'src/lib/jsonSchemaWordTypes.js', `${G}/_concepts.js`,
  ];
  for (const f of TEN) assert(fs.existsSync(path.join(ROOT, f)), `${f} exists`);
  const req = requirers(ROOT);
  const reads = folderReaders(ROOT);
  const wrong = TEN.filter((f) => req.includes(f) || reads.includes(f) || LISTED.includes(f));
  assert(wrong.length === 0, `none requires the files module, reads the folder or is listed; these do: ${show(wrong)}`);
  const text = fs.readFileSync(path.join(ROOT, FILES_MODULE), 'utf8');
  assert(!/jsonSchemaWordTypes/.test(text), `${FILES_MODULE} doesn't require or name src/lib/jsonSchemaWordTypes.js (ADR 0120 Decision 3)`);
  // Review round 1, finding 4: the list's own file no longer says the files module exports it.
  const own = fs.readFileSync(path.join(ROOT, 'src/lib/jsonSchemaWordTypes.js'), 'utf8');
  assert(!/normalize\/firmware/.test(own), 'src/lib/jsonSchemaWordTypes.js no longer names the files module');
});

// ── the files module's exports (story graph-operations-first-slice #120, ADR graph-operations-first-slice/0120
//    Decisions 3 and 4) ──
/** The six names the files module exports, each with a caller on the list. */
const SIX = Object.freeze(['categoryToSlug', 'conceptUuid', 'firmwareDir', 'getManifest', 'getTAPubkey', 'relAlias']);
/** The nine exports story 120 removed, and loadConcepts, the reader only two of them used. */
const GONE = Object.freeze(['relCanonical', 'allRelationshipTypes', 'getConcept', 'allConcepts', 'getConceptSchema', 'loadElements', 'conceptSlugFromUuid', 'clearCache', 'JSON_SCHEMA_WORD_TYPES']);
const GONE_TEXT = Object.freeze([...GONE, 'loadConcepts']);

/** The names a module's `module.exports = { a, b: c, ... }` block exports, sorted; [] when it has none. */
function exportsIn(text) {
  const m = S.stripComments(text).match(/module\.exports\s*=\s*\{([\s\S]*?)\}\s*;/);
  if (!m) return [];
  return m[1].split(',').map((x) => x.trim().split(':')[0].trim()).filter(Boolean).sort();
}

/**
 * The names of the files module a file's code names (comments stripped): each `<binding>.<name>` where `<binding>` is
 * a name the file binds the module's require to, each name in a destructuring of that binding, and each name in a
 * destructuring of the require itself.
 */
function namedThroughModule(text) {
  const code = S.stripComments(text);
  const names = new Set();
  const req = String.raw`require\(\s*['"][^'"]*normalize\/firmware(?:\.js)?['"]\s*\)`;
  for (const m of code.matchAll(new RegExp(String.raw`(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*${req}`, 'g'))) {
    for (const u of code.matchAll(new RegExp(String.raw`\b${m[1]}\.([A-Za-z_$][\w$]*)`, 'g'))) names.add(u[1]);
    for (const d of code.matchAll(new RegExp(String.raw`(?:const|let|var)\s*\{([^}]*)\}\s*=\s*${m[1]}\s*;`, 'g'))) {
      for (const part of d[1].split(',')) { const n = part.trim().split(':')[0].trim(); if (n) names.add(n); }
    }
  }
  for (const m of code.matchAll(new RegExp(String.raw`(?:const|let|var)\s*\{([^}]*)\}\s*=\s*${req}`, 'g'))) {
    for (const part of m[1].split(',')) { const n = part.trim().split(':')[0].trim(); if (n) names.add(n); }
  }
  return names;
}

/** Each listed file that requires the files module → the names of the module it names. */
function callersOf(root, listed = LISTED) {
  const req = new Set(requirers(root));
  const out = {};
  for (const f of listed) if (req.has(f)) out[f] = namedThroughModule(fs.readFileSync(path.join(root, f), 'utf8'));
  return out;
}

/**
 * Decision 4's rule: the files module exports the six and no other, and each export is named by a listed file that
 * requires the module. Test files don't count. → the problems, each naming an export.
 */
function exportProblems(root, listed = LISTED) {
  const exported = exportsIn(fs.readFileSync(path.join(root, FILES_MODULE), 'utf8'));
  const callers = callersOf(root, listed);
  const problems = [];
  for (const n of exported) if (!SIX.includes(n)) problems.push(`${n} is exported by ${FILES_MODULE} and isn't one of its six (ADR 0120 Decision 3): remove it, or read the installed firmware through src/lib/installedFirmware.js`);
  for (const n of SIX) if (!exported.includes(n)) problems.push(`${n} is one of the six and ${FILES_MODULE} doesn't export it`);
  for (const n of exported) if (!Object.values(callers).some((names) => names.has(n))) problems.push(`${n} is exported by ${FILES_MODULE} and no listed file calls it: remove the export`);
  return problems;
}

test('FL9 [story 120 AC3, AC6; ADR 0120 Decision 3]: the files module exports the six and names none of the nine that went; the listed files name none of the nine', () => {
  const dir = tmp('files-module-exports-');
  const env = S.childEnv(dir, { firmwareFolder: 'empty' });
  const script = `process.stdout.write(JSON.stringify(Object.keys(require(${JSON.stringify(path.join(ROOT, FILES_MODULE))})).sort()))`;
  const r = spawnSync(process.execPath, ['-e', script], { cwd: dir, env, encoding: 'utf8', timeout: 60000 });
  assert(r.status === 0, `requiring the module with an empty firmware folder throws nothing; got ${r.status}: ${r.stderr}`);
  const keys = JSON.parse(r.stdout);
  assert(show(keys) === show([...SIX]), `the files module exports ${show(SIX)}; got ${show(keys)}`);
  const code = S.stripComments(fs.readFileSync(path.join(ROOT, FILES_MODULE), 'utf8'));
  const named = GONE_TEXT.filter((n) => new RegExp(`\\b${n}\\b`).test(code));
  assert(named.length === 0, `the module's code names none of ${show(GONE_TEXT)}; it names ${show(named)}`);
  const callers = callersOf(ROOT);
  const through = Object.entries(callers).flatMap(([f, names]) => GONE.filter((n) => names.has(n)).map((n) => `${f}: ${n}`));
  assert(through.length === 0, `no listed file names one of the nine through the module; got ${show(through)}`);
});

test('FL10 [story 120 AC4, AC5; ADR 0120 Decision 4]: each of the six is named by a listed file that requires the module; a seventh export, or one whose last caller goes, fails, naming it', () => {
  assert(show(exportsIn(fs.readFileSync(path.join(ROOT, FILES_MODULE), 'utf8'))) === show([...SIX]), `the module's exports block holds the six; got ${show(exportsIn(fs.readFileSync(path.join(ROOT, FILES_MODULE), 'utf8')))}`);
  const now = exportProblems(ROOT);
  assert(now.length === 0, `every export has a caller on the list:\n        ${now.join('\n        ')}`);
  const callers = callersOf(ROOT);
  const WANT = {
    firmwareDir: ['src/firmware/install.js', 'src/firmware/graph-rules.js', 'src/operations/catalog/lifecycle/seed-firmware.js'],
    getManifest: ['src/firmware/install.js'],
    getTAPubkey: ['src/firmware/install.js'],
    categoryToSlug: ['src/firmware/install.js'],
    conceptUuid: ['src/firmware/install.js'],
    relAlias: ['src/firmware/install.js', 'src/firmware/element-sync.js'],
  };
  for (const [n, files] of Object.entries(WANT)) {
    const missing = files.filter((f) => !(callers[f] && callers[f].has(n)));
    assert(missing.length === 0, `${n} is named by ${files.join(', ')}; not by ${show(missing)}`);
  }
  const root = tmp('files-module-callers-');
  const copy = (rel, text) => {
    const to = path.join(root, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, text === undefined ? fs.readFileSync(path.join(ROOT, rel), 'utf8') : text);
  };
  for (const rel of [...LISTED, FILES_MODULE]) copy(rel);
  assert(exportProblems(root).length === 0, `the copy passes; got ${show(exportProblems(root))}`);
  const moduleText = fs.readFileSync(path.join(ROOT, FILES_MODULE), 'utf8');
  copy(FILES_MODULE, moduleText.replace(/module\.exports\s*=\s*\{/, 'function extra() { return null; }\n\nmodule.exports = {\n  extra,'));
  const p1 = exportProblems(root);
  assert(p1.length > 0 && p1.every((p) => p.startsWith('extra ')), `a seventh export fails, naming it; got ${show(p1)}`);
  copy(FILES_MODULE);
  const install = 'src/firmware/install.js';
  copy(install, fs.readFileSync(path.join(ROOT, install), 'utf8').split('\n').filter((l) => !/conceptUuid/.test(l)).join('\n'));
  const p2 = exportProblems(root);
  assert(p2.length === 1 && p2[0].startsWith('conceptUuid ') && /remove the export/.test(p2[0]), `an export whose last caller goes fails, naming it and saying to remove the export; got ${show(p2)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run, LISTED };
