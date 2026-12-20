'use strict';
/**
 * The docs say how code reads firmware: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/120-list-end-state-and-docs.md (AC7 to AC10)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0120-list-end-state-and-docs.md (Decisions 5 to 8)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/120-list-end-state-and-docs.test-plan.md
 *
 * Stack-free: it reads docs/STACK.md's Firmware section, AGENTS.md whole and BIBLE.md's §7 as text. It pins names and
 * absences, not sentences, so a wording fix passes and a doc that again says code reads firmware from the files fails.
 * The list of files that may read the firmware's files is test/operations/firmware-files-readers.test.js's LISTED.
 *
 *   DR1  STACK's Firmware section names the reader, KERNEL, src/lib/routeFirmware.js and "from the graph"
 *   DR2  that section holds neither old claim, and names src/api/firmware/installRoute.js and the installed-firmware list
 *   DR3  STACK's open question on slugs and addresses names KERNEL and the reader, and not the old cell
 *   DR4  AGENTS.md names the reader and KERNEL, keeps firmware/*.json, and doesn't say to construct handles from slugs
 *   DR5  BIBLE §7 names the reader, KERNEL and conceptAddress(slug), and holds neither old sentence
 *   DR6  BIBLE §7's install-status bullet counts TapestryNode headers, and doesn't say seed-firmware's install reads as
 *        not installed
 *   DR7  STACK's six-files bullet names the six of LISTED and the files module, no other path under src/; BIBLE §7
 *        names the six in one paragraph that says "Six files" (story firmware-safety-switch #1, ADR
 *        firmware-safety-switch/0001 Amendment 1, made it six)
 *   DR8  the rule itself, over text the case builds: an old claim put back, a listed file left out and a seventh path
 *        each fail, naming the phrase or the path
 *   DR9  KERNEL is where the docs say: src/lib/installedFirmware.js exports it, with headerKind 39998 and a slugs list
 *
 * Review round 1 (engineering-team/reviews/graph-operations-first-slice/120-list-end-state-and-docs.md, findings 1, 3,
 * 6 and 7; ADR 0120 Amendment 1): KERNEL is where the reader holds the slug-and-address assumption, not the one place,
 * since other files still build a firmware address; the docs point to their list, and six sentences that could be
 * turned around are pinned:
 *   OLD  gains "the one place", "No other code builds a firmware address", "Code does not:" and "reads the firmware
 *        files"
 *   DR3  the open question's row also points to the builders' list
 *   DR4  AGENTS.md §2's card on its own names the reader, firmware/*.json and "from the graph"
 *   DR6  the bullet that names tools/firmware-on-boot.sh says it "runs today's signing install"
 *   DR7  STACK's bullet keeps "except `carried.js`, which reads the folder itself"; BIBLE's paragraph names
 *        src/firmware/target.js, which reads seed-firmware's folder
 *   DR10 each doc names test/operations/firmware-address-builders.test.js, the list of files that build a firmware
 *        address themselves; BIBLE §7 says the reader answers "from `KERNEL` otherwise"
 *   DR11 BIBLE's "Last updated" line names ADR graph-operations-first-slice/0120 and §7
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');
const { LISTED } = require('./firmware-files-readers.test');
const BUILDERS_SUITE = 'test/operations/firmware-address-builders.test.js';

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the docs say how code reads firmware');

const READER = 'src/lib/installedFirmware.js';
const FILES_MODULE = 'src/api/normalize/firmware.js';
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/** The text from the heading line `heading` to the next heading of the same or a higher level; '' when absent. */
function section(text, heading) {
  const lines = text.split('\n');
  const at = lines.findIndex((l) => l.trim() === heading);
  if (at < 0) return '';
  const level = heading.match(/^#+/)[0].length;
  let end = lines.length;
  for (let i = at + 1; i < lines.length; i++) {
    const m = lines[i].match(/^(#+)\s/);
    if (m && m[1].length <= level) { end = i; break; }
  }
  return lines.slice(at, end).join('\n');
}
const stackFirmware = () => section(read('docs/STACK.md'), '### Firmware');
const bible7 = () => section(read('BIBLE.md'), '## 7. Firmware');

/** The old claims, each a phrase that said code reads firmware from the files or builds an address from a slug. */
const OLD = Object.freeze([
  'read firmware from the files',
  'reads from `firmware/active/` at runtime',
  '`firmware.conceptUuid(slug)` computes',
  'Nothing calls it on its own yet',
  'construct handles deterministically',
  // Review round 1, findings 1 and 3: KERNEL isn't the one place, other code does build firmware addresses, and only
  // the five files read the firmware files.
  'the one place',
  'No other code builds a firmware address',
  'Code does not:',
  'reads the firmware files',
]);
/** Each old claim a text holds → problems, each naming the phrase. */
function oldClaims(text, where) {
  return OLD.filter((p) => text.includes(p)).map((p) => `${where} still holds the old claim ${show(p)}`);
}
/** Each of `names` a text doesn't hold → problems, each naming it. */
function missingNames(text, names, where) {
  return names.filter((n) => !text.includes(n)).map((n) => `${where} doesn't name ${show(n)}`);
}

/** The bullet of STACK's Firmware section that begins "Six files", or ''. */
function fiveFilesBullet(sectionText) {
  return sectionText.split('\n').find((l) => /^\s*-\s+Six files\b/.test(l)) || '';
}
/** Every path under src/ ending .js that a text names, as a sorted set. */
function srcPaths(text) {
  return [...new Set(text.match(/src\/[\w./-]+?\.js\b/g) || [])].sort();
}
/** STACK's six-files bullet against the list: → problems, each naming a path. */
function listProblems(sectionText, listed = LISTED) {
  const bullet = fiveFilesBullet(sectionText);
  if (!bullet) return ['docs/STACK.md\'s Firmware section has no bullet that begins "Six files"'];
  const named = srcPaths(bullet);
  const want = [...listed, FILES_MODULE].sort();
  const problems = [];
  for (const p of want) if (!named.includes(p)) problems.push(`${p} is on the list and docs/STACK.md's six-files bullet doesn't name it`);
  for (const p of named) if (!want.includes(p)) problems.push(`${p} is named in docs/STACK.md's six-files bullet and isn't on the list`);
  return problems;
}

const expectNone = (problems, what) => assert(problems.length === 0, `${what}:\n        ${problems.join('\n        ')}`);

test('DR1 [AC7; Decision 5]: docs/STACK.md\'s Firmware section names the reader, KERNEL, src/lib/routeFirmware.js and "from the graph"', () => {
  const s = stackFirmware();
  assert(s, 'docs/STACK.md has a ### Firmware section');
  expectNone(missingNames(s, [READER, '`KERNEL`', 'src/lib/routeFirmware.js', 'from the graph'], 'docs/STACK.md\'s Firmware section'), 'the section names each');
});

test('DR2 [AC7; Decision 5]: the same section holds neither old claim, and names the install route\'s file and the installed-firmware list', () => {
  const s = stackFirmware();
  expectNone(oldClaims(s, 'docs/STACK.md\'s Firmware section'), 'no old claim');
  expectNone(missingNames(s, ['src/api/firmware/installRoute.js', 'installed-firmware list'], 'docs/STACK.md\'s Firmware section'), 'the section names each');
});

test('DR3 [AC7; Decision 5]: docs/STACK.md\'s open question on slugs and addresses names KERNEL and the reader', () => {
  const row = read('docs/STACK.md').split('\n').find((l) => l.startsWith('| Whether the firmware keeps today\'s slugs and addresses'));
  assert(row, 'docs/STACK.md has the open question on slugs and addresses');
  expectNone(missingNames(row, ['`KERNEL`', READER, BUILDERS_SUITE], 'the row'), 'the row names each');
  assert(!row.includes('changing them means changing the operations'), `the row no longer holds the old cell; got ${show(row)}`);
});

test('DR4 [AC8; Decision 6]: AGENTS.md names the reader and KERNEL, keeps firmware/*.json, and doesn\'t say to construct handles from slugs', () => {
  const a = read('AGENTS.md');
  expectNone(missingNames(a, [READER, '`KERNEL`', '`firmware/*.json`'], 'AGENTS.md'), 'AGENTS.md names each');
  expectNone(oldClaims(a, 'AGENTS.md'), 'no old claim');
  // Review round 1, finding 3 (A2, A5) and finding 6 (A4): §2's card, on its own.
  const card = a.split('\n').find((l) => l.startsWith('**The card'));
  assert(card, 'AGENTS.md §2 has the card');
  expectNone(missingNames(card, [READER, 'from the graph', '`firmware/*.json`'], 'AGENTS.md\'s card'), 'the card names each');
});

test('DR5 [AC9; Decision 7]: BIBLE §7 names the reader, KERNEL and conceptAddress(slug), and holds neither old sentence', () => {
  const b = bible7();
  assert(b, 'BIBLE.md has ## 7. Firmware');
  expectNone(missingNames(b, [READER, '`KERNEL`', 'conceptAddress(slug)'], 'BIBLE §7'), 'the section names each');
  expectNone(oldClaims(b, 'BIBLE §7'), 'no old claim');
});

test('DR6 [AC9; Decision 7]: BIBLE §7\'s bullet on GET /api/firmware/install-status counts TapestryNode headers, and seed-firmware\'s install no longer reads as not installed', () => {
  const b = bible7();
  assert(!b.replace(/\*\*/g, '').includes('reads as not installed to `GET /api/firmware/install-status`'), 'BIBLE §7 no longer says an instance seed-firmware installed reads as not installed');
  const bullet = b.split('\n').filter((l) => l.includes('`GET /api/firmware/install-status`'));
  assert(bullet.length > 0 && bullet.every((l) => l.includes('`TapestryNode`')), `the text that names GET /api/firmware/install-status holds TapestryNode; got ${show(bullet)}`);
  // Review round 1, finding 3 (B10): the boot install still runs today's install over seed-firmware's.
  const boot = b.split('\n').filter((l) => l.includes('`tools/firmware-on-boot.sh`'));
  assert(boot.length > 0 && boot.every((l) => l.includes('runs today\'s signing install')), `the text that names tools/firmware-on-boot.sh says it runs today's signing install; got ${show(boot)}`);
});

test('DR7 [AC7, AC9; Decisions 5 and 7; ADR firmware-safety-switch/0001 Amendment 1]: docs/STACK.md\'s six-files bullet names the six of LISTED and the files module; BIBLE §7 names the six in one paragraph that says "Six files"', () => {
  expectNone(listProblems(stackFirmware()), 'the bullet matches the list');
  // Review round 1, finding 3 (S11): carried.js reads the folder itself, not through the files module.
  assert(fiveFilesBullet(stackFirmware()).includes('except `carried.js`, which reads the folder itself'), 'STACK\'s bullet says carried.js reads the folder itself');
  const paras = bible7().split(/\n\s*\n/);
  // Review round 1, finding 7: seed-firmware's source is read through the install target.
  const six = ['src/firmware/install.js', 'src/firmware/element-sync.js', 'src/firmware/graph-rules.js', 'src/api/firmware/carried.js', 'lifecycle seed-firmware', 'src/firmware/target.js', 'src/operations/catalog/lifecycle/_edits.js'];
  const para = paras.find((p) => p.includes('Six files'));
  assert(para, 'a paragraph of BIBLE §7 says "Six files"');
  expectNone(missingNames(para, six, 'that paragraph'), 'the paragraph names the six');
});

test('DR8 [AC10; Decision 8]: an old claim put back, a listed file left out and a seventh path each fail, naming the phrase or the path', () => {
  const s = stackFirmware();
  const back = s.replace(/Code reads the installed firmware from the graph/, 'The operations read firmware from the files');
  assert(back !== s, 'the case finds the reading bullet\'s first sentence to put the old one back');
  const p1 = oldClaims(back, 'the copy');
  assert(p1.length === 1 && p1[0].includes('read firmware from the files'), `the old claim fails, naming the phrase; got ${show(p1)}`);
  const bullet = fiveFilesBullet(s);
  assert(bullet, 'the case finds the six-files bullet');
  const without = s.replace(bullet, bullet.replace(/,? and `src\/api\/firmware\/carried\.js`/, '').replace(/`src\/api\/firmware\/carried\.js`/g, ''));
  const p2 = listProblems(without);
  assert(p2.length === 1 && p2[0].startsWith('src/api/firmware/carried.js '), `a listed file left out fails, naming it; got ${show(p2)}`);
  const sixth = s.replace(bullet, `${bullet} So does \`src/firmware/target.js\`.`);
  const p3 = listProblems(sixth);
  assert(p3.length === 1 && p3[0].startsWith('src/firmware/target.js '), `a seventh path fails, naming it; got ${show(p3)}`);
});

test('DR9 [AC7 to AC9; Decision 8]: KERNEL is where the docs say: src/lib/installedFirmware.js exports it, with headerKind 39998 and a slugs list', () => {
  const dir = tmp('firmware-reading-docs-');
  const env = S.childEnv(dir, { firmwareFolder: 'empty' });
  const script = `const { KERNEL } = require(${show(path.join(ROOT, READER))}); process.stdout.write(JSON.stringify({ kind: KERNEL && KERNEL.headerKind, slugs: KERNEL && Array.isArray(KERNEL.slugs) && KERNEL.slugs.length }))`;
  const r = spawnSync(process.execPath, ['-e', script], { cwd: dir, env, encoding: 'utf8', timeout: 60000 });
  assert(r.status === 0, `requiring the reader throws nothing; got ${r.status}: ${r.stderr}`);
  const x = JSON.parse(r.stdout);
  assert(x.kind === 39998 && x.slugs > 0, `KERNEL has headerKind 39998 and a slugs list; got ${show(x)}`);
});

test('DR10 [AC7 to AC10; ADR 0120 Amendment 1; review round 1, finding 1]: each doc points to the list of files that build a firmware address themselves; BIBLE §7 says the reader answers from KERNEL otherwise', () => {
  assert(fs.existsSync(path.join(ROOT, BUILDERS_SUITE)), `${BUILDERS_SUITE} exists`);
  expectNone([
    ...missingNames(stackFirmware(), [BUILDERS_SUITE], 'docs/STACK.md\'s Firmware section'),
    ...missingNames(read('AGENTS.md'), [BUILDERS_SUITE], 'AGENTS.md'),
    ...missingNames(bible7(), [BUILDERS_SUITE, 'and from `KERNEL` otherwise'], 'BIBLE §7'),
  ], 'each doc names it');
});

test('DR11 [AC9; review round 1, finding 6]: BIBLE\'s "Last updated" line names ADR graph-operations-first-slice/0120 and §7', () => {
  const line = read('BIBLE.md').split('\n').find((l) => l.startsWith('**Last updated:**'));
  assert(line && line.includes('graph-operations-first-slice/0120') && line.includes('§7'), `the line names the ADR and §7; got ${show((line || '').slice(0, 200))}`);
  expectNone(oldClaims(line.split('; prior:')[0], 'BIBLE\'s newest "Last updated" entry'), 'no old claim in the newest entry');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
