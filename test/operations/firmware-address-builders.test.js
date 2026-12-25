'use strict';
/**
 * The files that build a firmware concept's address themselves: its own suite, run by test/operations.test.js.
 *   Story:  engineering-team/stories/graph-operations-first-slice/120-list-end-state-and-docs.md (AC7 to AC10)
 *   ADR:    engineering-team/decisions/graph-operations-first-slice/0120-list-end-state-and-docs.md (Amendment 1)
 *   Review: engineering-team/reviews/graph-operations-first-slice/120-list-end-state-and-docs.md (finding 1)
 *
 * The installed-firmware reader, src/lib/installedFirmware.js, holds the assumption that a firmware concept's header
 * is at 39998:<assistant>:<slug>, in its KERNEL table, and the reads the epic moved go through it. Other files still
 * build such an address from a slug themselves. This suite holds their list, so the docs that point here stay true: a
 * file under src/ or ui/src/ whose code (comments stripped) holds a quoted `39998:` is on BUILDERS, which build a
 * firmware concept's address, or on OTHERS, which build or read the address of a concept that isn't firmware's. A new
 * file fails until it is put on one, and a firmware address should come from the reader's conceptAddress instead.
 *
 *   AB1  the files whose code holds a quoted 39998: are exactly BUILDERS and OTHERS, both ways, each difference named
 *   AB2  the two lists don't overlap, and the reader is on neither: it builds the address from KERNEL.headerKind
 *   AB3  the rule itself, over a throwaway tree: a new file building `39998:${ta}:tag` fails, naming it; a builder
 *        whose address is taken out fails, naming it
 */

const fs = require('fs');
const path = require('path');
const S = require('../helpers/graphOpsSuite');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the files that build a firmware concept\'s address themselves');

/**
 * The files that build a firmware concept's address from a slug themselves (review round 1, finding 1), by group.
 * Each group leaves when its follow-up in ADR 0120's Decision 10 moves it onto the reader.
 */
const BUILDER_GROUPS = Object.freeze({
  // The installs, which the firmware's files serve: the files module's conceptUuid, today's install, the install target
  // and seed-firmware.
  installs: Object.freeze([
    'src/api/normalize/firmware.js',
    'src/firmware/install.js',
    'src/firmware/target.js',
    'src/operations/catalog/lifecycle/_seed.js',
    'src/operations/catalog/lifecycle/seed-firmware.js',
  ]),
  // Server code outside any install.
  server: Object.freeze([
    'src/api/assistant/identificationTaggings.js',
    'src/api/concept/pullClassThread.js',
    'src/api/profile-tags/index.js',
    'src/api/strfry/tapestryBrainWrite.js',
    'src/api/trustedList/index.js',
    'src/lib/event-tagging/handles.js',
    'src/lib/event-tagging/taggings.js',
    'src/lib/tagging-edges/contract.js',
    'src/operations/catalog/graph/_properties.js',
    'src/operations/catalog/graph/update-concept.js',
  ]),
  // The UI (ADR 0113 Decision 13).
  ui: Object.freeze([
    'ui/src/hooks/useProfileTags.js',
    'ui/src/utils/publishProfileTag.js',
    'ui/src/utils/publishTagPin.js',
  ]),
});
const BUILDERS = Object.freeze([...BUILDER_GROUPS.installs, ...BUILDER_GROUPS.server, ...BUILDER_GROUPS.ui].sort());

/**
 * The files whose code holds a quoted 39998: for a concept that isn't firmware's: an instance's own concepts, a
 * curator's, the brain's, a duty menu's, or a test of the prefix. A refusal's text with `<assistant>` in place of the
 * key is text, not an address.
 */
const OTHERS = Object.freeze([
  'src/api/adoption/index.js',
  'src/api/audit/index.js',
  'src/api/brain/index.js',
  'src/api/dlists/itemCounts.js',
  'src/api/normalize/helpers.js',
  'src/api/normalize/index.js',
  'src/api/property/index.js',
  'src/firmware/v2/target.js', // builds v2's own nodes before any firmware is installed
  'src/lib/conceptHeaderCopy.js',
  'src/lib/duty-menu/index.js',
  'src/lib/self-map/index.js',
  // Compares against z tags already on nodes (and supplies restore-brain read headers); builds no address it writes.
  'src/lib/system-stamps.js',
  'src/operations/catalog/graph/_adopt.js',
  'src/operations/catalog/graph/_concepts.js',
  'src/operations/catalog/graph/_removal.js',
  'src/operations/catalog/graph/add-relationship.js',
  'src/operations/catalog/graph/create-set.js',
  'src/operations/catalog/graph/declare-shared.js',
  'src/operations/catalog/graph/wire-to-shared.js',
  'src/operations/catalog/lifecycle/_weft.js', // the addresses a new weft's concepts must not collide with
  'src/operations/resolve.js',
  'ui/src/pages/brain/GoalSets.jsx',
  'ui/src/pages/dictionary/NewConcept.jsx',
  'ui/src/pages/dictionary/github.js',
  'ui/src/pages/dictionary/newConceptDraft.js',
  'ui/src/pages/dictionary/v4v.js',
  'ui/src/pages/lists/DListDetail.jsx',
  'ui/src/pages/lists/Index.jsx',
  'ui/src/pages/lists/NewDList.jsx',
  'ui/src/pages/reading/readVerbs.js',
  'ui/src/pages/reading/writeVerbs.js',
  'ui/src/pages/shared-concepts/Index.jsx',
  'ui/src/pages/shared-concepts/SelfDeclaredSharedConcepts.jsx',
  'ui/src/pages/tapestries/tapestryDraft.mjs',
  'ui/src/pages/tapestries/tapestryGraphModel.js',
  'ui/src/pages/tapestries/tapestryRows.mjs',
  'ui/src/utils/listHeaderDisposition.js',
  'ui/src/utils/treasureMap.js',
]);

const READER = 'src/lib/installedFirmware.js';

/** Every code file under <root>/src and <root>/ui/src, relative to root, '/' between parts, sorted. */
function codeFiles(root) {
  const out = [];
  const walk = (d) => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); } else if (/\.(?:c|m)?jsx?$/.test(e.name)) out.push(path.relative(root, p).split(path.sep).join('/'));
    }
  };
  walk(path.join(root, 'src'));
  walk(path.join(root, 'ui/src'));
  return out.sort();
}

/** The files whose code, comments stripped, holds a quoted `39998:`. */
function addressFiles(root) {
  return codeFiles(root).filter((rel) => /['"`]39998:/.test(S.stripComments(fs.readFileSync(path.join(root, rel), 'utf8'))));
}

/** The comparison: → the problems, each naming a file. */
function compare(root, builders = BUILDERS, others = OTHERS) {
  const found = new Set(addressFiles(root));
  const known = new Set([...builders, ...others]);
  const problems = [];
  for (const f of [...found].sort()) if (!known.has(f)) problems.push(`${f} builds a kind-39998 address and is on neither list: take a firmware concept's address from conceptAddress in ${READER}, or put the file on OTHERS when the concept isn't firmware's`);
  for (const f of [...known].sort()) if (!found.has(f)) problems.push(`${f} is listed and no longer holds a quoted 39998:: take it off the list${builders.includes(f) ? ', and off the follow-up in ADR 0120 Decision 10' : ''}`);
  return problems;
}

test('AB1 [story 120 AC7 to AC10; ADR 0120 Amendment 1; review round 1, finding 1]: the files whose code holds a quoted 39998: are exactly BUILDERS and OTHERS', () => {
  assert(BUILDERS.length === 18, `18 builders: 5 in the installs, 10 server files, 3 UI files; got ${BUILDERS.length}`);
  const problems = compare(ROOT);
  assert(problems.length === 0, `the files match the lists:\n        ${problems.join('\n        ')}`);
});

test('AB2 [ADR 0120 Amendment 1]: the lists don\'t overlap, and the reader is on neither: it builds the address from KERNEL.headerKind', () => {
  const both = BUILDERS.filter((f) => OTHERS.includes(f));
  assert(both.length === 0, `no file is on both lists; got ${show(both)}`);
  assert(!BUILDERS.includes(READER) && !OTHERS.includes(READER) && !addressFiles(ROOT).includes(READER), `${READER} holds no quoted 39998: and is on neither list`);
  assert(/\$\{KERNEL\.headerKind\}:/.test(S.stripComments(fs.readFileSync(path.join(ROOT, READER), 'utf8'))), `${READER} builds the address from KERNEL.headerKind`);
});

test('AB3 [ADR 0120 Amendment 1]: a new file building `39998:${ta}:tag` fails, naming it; a builder whose address is taken out fails, naming it', () => {
  const root = tmp('firmware-address-builders-');
  const write = (rel, text) => { const to = path.join(root, rel); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, text); };
  for (const rel of [...BUILDERS, ...OTHERS]) write(rel, fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  assert(compare(root).length === 0, `the copy matches the lists; got ${show(compare(root))}`);
  const stray = 'src/api/new-route/index.js';
  write(stray, "'use strict';\nmodule.exports = (ta) => `39998:${ta}:tag`;\n");
  const commented = 'src/api/new-route/notes.js';
  write(commented, "'use strict';\n// the tag concept is at `39998:<assistant>:tag`\nmodule.exports = null;\n");
  const p1 = compare(root);
  assert(p1.length === 1 && p1[0].startsWith(stray), `a new builder fails, naming it, and a comment doesn't; got ${show(p1)}`);
  fs.rmSync(path.join(root, stray));
  const gone = 'src/api/trustedList/index.js';
  write(gone, fs.readFileSync(path.join(ROOT, gone), 'utf8').replace(/['"`]39998:/g, '`3999X:'));
  const p2 = compare(root);
  assert(p2.length === 1 && p2[0].startsWith(gone) && /ADR 0120 Decision 10/.test(p2[0]), `a builder that stopped building fails, naming it and the follow-up; got ${show(p2)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run, BUILDERS, BUILDER_GROUPS };
