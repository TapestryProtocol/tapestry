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
 */

const fs = require('fs');
const path = require('path');
const S = require('../helpers/graphOpsSuite');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the files that may read the firmware\'s files');

const G = 'src/operations/catalog/graph';
const LISTED = Object.freeze([
  'src/api/firmware/carried.js',
  'src/firmware/element-sync.js',
  'src/firmware/graph-rules.js',
  'src/firmware/install.js',
  `${G}/_concepts.js`,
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
    if (/normalize\/firmware['"]/.test(text)) return true;
    return rel.startsWith('src/api/normalize/') && /require\(['"]\.\/firmware['"]\)/.test(text);
  });
}

const FILES_MODULE = 'src/api/normalize/firmware.js';
/** The files under <root>/src that read the firmware's folder themselves. */
function folderReaders(root) {
  return jsUnder(root, 'src').filter((rel) => /TAPESTRY_FIRMWARE_DIR|\.\.\/firmware\/(active|versions)\b/.test(fs.readFileSync(path.join(root, rel), 'utf8')));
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

test('FL1 [AC7; Decision 10; story 93 AC8; story 96 AC10; story 111 AC9; story 110; story 112 AC11]: the files under src/ that require the files module or read its folder are exactly the 6 listed', () => {
  assert(LISTED.length === 6, `the list holds 6 files; got ${LISTED.length}`);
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
  const p2 = compare(root);
  assert(p2.length === 2 && p2.some((p) => p.startsWith(stray)) && p2.some((p) => p.startsWith(local)), `a new requirer fails, naming it; got ${show(p2)}`);
});

test('FL3 [AC7; Decision 10; review round 1, finding 14]: a file that reads the firmware\'s folder itself is the files module or on the list', () => {
  const now = compareFolderReaders(ROOT);
  assert(now.length === 0, `every reader of the folder is allowed:\n        ${now.join('\n        ')}`);
  assert(folderReaders(ROOT).includes(FILES_MODULE), `the files module is found by the pattern; got ${show(folderReaders(ROOT))}`);
  const root = tmp('firmware-folder-readers-');
  const write = (rel, text) => { const to = path.join(root, rel); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, text); };
  write('src/operations/catalog/graph/reads-the-folder.js', "'use strict';\nmodule.exports = () => process.env.TAPESTRY_FIRMWARE_DIR;\n");
  write('src/operations/catalog/graph/reads-active.js', "'use strict';\nmodule.exports = require('path').resolve(__dirname, '../../../../firmware/active');\n");
  const p = compareFolderReaders(root);
  assert(p.length === 2 && p.some((x) => x.startsWith('src/operations/catalog/graph/reads-the-folder.js')) && p.some((x) => x.startsWith('src/operations/catalog/graph/reads-active.js')), `a new reader of the folder fails, naming it; got ${show(p)}`);
});

/**
 * The graph file that stays on the list, and the functions it names the files module in: story 93's four less what
 * story 110 moved onto the installed-firmware list (ADR 0110 Decisions 2 and 3), which leaves conceptNodes' word types.
 */
const STAYING = Object.freeze({
  [`${G}/_concepts.js`]: ['conceptNodes'],
});

test('FL4 [story 93 AC8; ADR 0093 Decision 4; story 110 AC2]: in the graph file that stays, the files module is named only inside conceptNodes', () => {
  for (const [rel, want] of Object.entries(STAYING)) {
    assert(LISTED.includes(rel), `${rel} stays on the list`);
    const text = S.stripComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    const got = S.functionsHolding(text, /normalize\/firmware/);
    assert(JSON.stringify(got.slice().sort()) === JSON.stringify(want.slice().sort()), `${rel} names the files module only inside ${want.join(', ')}, once each; got ${show(got)}`);
  }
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

test('FL8 [story 112 AC9, AC11; ADR 0112 Decisions 11 and 13]: the seven older route files and the two new ones neither require the files module nor read the folder; the files module requires jsonSchemaWordTypes.js', () => {
  const NINE = [
    'src/api/adoption/index.js', 'src/api/audit/index.js', 'src/api/concept/pullClassThread.js', 'src/api/normalize/index.js',
    'src/api/normalize/nodes.js', 'src/api/normalize/relationships.js', 'src/api/property/index.js',
    'src/lib/routeFirmware.js', 'src/lib/jsonSchemaWordTypes.js',
  ];
  for (const f of NINE) assert(fs.existsSync(path.join(ROOT, f)), `${f} exists`);
  const req = requirers(ROOT);
  const reads = folderReaders(ROOT);
  const wrong = NINE.filter((f) => req.includes(f) || reads.includes(f) || LISTED.includes(f));
  assert(wrong.length === 0, `none requires the files module, reads the folder or is listed; these do: ${show(wrong)}`);
  const text = fs.readFileSync(path.join(ROOT, FILES_MODULE), 'utf8');
  assert(/require\(\s*['"](\.\.\/\.\.\/lib\/jsonSchemaWordTypes)(\.js)?['"]\s*\)/.test(text), `${FILES_MODULE} requires src/lib/jsonSchemaWordTypes.js`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
