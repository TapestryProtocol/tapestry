'use strict';
/**
 * One set of name rules, run by graph create-concept and by the Explorer's new-concept form — its own suite, run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/15-make-a-concept.md (AC "The form": the slug line, the line
 *          under Plural; the design addition's line under Description)
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0015-make-a-concept.md (Decision 1)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/15-make-a-concept.test-plan.md (NR1 to NR6)
 *
 * Stack-free. NR4 runs graph create-concept through test/helpers/operationsHarness.js over test/helpers/graphFake.js on
 * test/helpers/conceptGraph.js's seed, so the preview is held to what the operation makes, not to a copy of it.
 *
 *   NR1  src/lib/slug.js holds slug with zero requires, equal to dtag.slug for every name tried; dtag.js requires it and
 *        still exports slug
 *   NR2  conceptNames.js requires only ./slug, so it loads where Node's crypto can't (a browser bundle): it loads in a
 *        child whose require of crypto throws
 *   NR3  defaultPlural(name) is the name with an s; defaultDescription(names) is "{Title} is a concept."; and the
 *        operation's own code calls them (no inline template left in _concepts.js)
 *   NR4  previewOf gives the slug, the plural, the description and the key create-concept makes, for C++, Dog House,
 *        iPhone, Ångström unit, dogs, Owl and a name with extra white space; "C++" gives c++, not story 4's element
 *        slug c; an empty or blank name gives '' for each
 *   NR5  nameReason names nameProblem's first failing check as a code (empty, control, direction, invisible, too-long,
 *        no-slug) in nameProblem's order, and is null exactly where nameProblem is
 *   NR6  ui/vite.config.js aliases @tapestry/conceptNames and lets the build read conceptNames.js and slug.js
 *
 * EXPECTED at Test Design: NR1 at the missing src/lib/slug.js; NR2 at conceptNames.js still requiring ./dtag (crypto);
 * NR3 to NR5 at the first function conceptNames.js does not export yet; NR6 at the missing alias.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: one set of concept name rules');

const ADR = 'ADR tapestry-explorer-change/0015';
const SLUG = path.join(ROOT, 'src/lib/slug.js');
const DTAG = path.join(ROOT, 'src/lib/dtag.js');
const NAMES = path.join(ROOT, 'src/lib/conceptNames.js');
const CONCEPTS = path.join(ROOT, 'src/operations/catalog/graph/_concepts.js');
const CHANGE = path.join(ROOT, 'src/lib/explorerChange.js');
const VITE = path.join(ROOT, 'ui/vite.config.js');
const ROUTE = '/api/tapestry/graph/create-concept';

const fresh = (file) => { delete require.cache[require.resolve(file)]; return require(file); };
function needFn(mod, name, what) {
  assert(typeof mod[name] === 'function', `${what}: conceptNames.js exports no function ${name} yet (${ADR} Decision 1); it exports ${show(Object.keys(mod))}`);
  return mod[name];
}
const codeOf = (file) => S.stripComments(fs.readFileSync(file, 'utf8'));

const NAMES_TRIED = ['Rover', 'Big Rover', '  Big   Rover  ', 'Crème Brûlée', 'R2-D2', 'Ünïcödé dog', 'a\tb\nc', '', '!!!', 'Mr. Bigglesworth III', 'ÅNGSTRÖM_Unit', '42', 'C++', 'iPhone'];

test('NR1: src/lib/slug.js holds slug with no require, equal to dtag.slug; dtag.js requires it and still exports slug', () => {
  assert(fs.existsSync(SLUG), `NR1: src/lib/slug.js does not exist yet: slug moves out of dtag.js into a pure file of its own (${ADR} Decision 1)`);
  assert(!/\brequire\s*\(/.test(codeOf(SLUG)), 'NR1: slug.js has zero requires');
  const { slug } = fresh(SLUG);
  const dtag = fresh(DTAG);
  assert(typeof slug === 'function' && typeof dtag.slug === 'function', 'NR1: slug.js exports slug, and dtag.js still exports slug for its callers');
  const wrong = NAMES_TRIED.filter((n) => slug(n) !== dtag.slug(n)).map((n) => `${show(n)}: ${show(slug(n))} vs ${show(dtag.slug(n))}`);
  assert(wrong.length === 0, `NR1: slug.js's slug is dtag's, moved unchanged: ${wrong.join('; ')}`);
  assert(/require\(\s*['"]\.\/slug['"]\s*\)/.test(codeOf(DTAG)), 'NR1: dtag.js requires ./slug and re-exports it, so its callers don\'t change');
});

test('NR2: conceptNames.js requires only ./slug, so it loads where crypto can\'t', () => {
  const requires = [...codeOf(NAMES).matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
  assert(show(requires) === show(['./slug']), `NR2: conceptNames.js requires ./slug alone, not ./dtag, whose hash8 needs Node's crypto (${ADR} Decision 1); it requires ${show(requires)}`);
  const probe = [
    "const Module = require('module');",
    'const load = Module._load;',
    "Module._load = function (req, ...rest) { if (req === 'crypto' || req === 'node:crypto') throw new Error('crypto is not here'); return load.call(this, req, ...rest); };",
    `const CN = require(${JSON.stringify(NAMES)});`,
    "process.stdout.write(JSON.stringify(CN.deriveAllNames('dog house', 'dog houses').oSlugs));",
  ].join('\n');
  const r = spawnSync(process.execPath, ['-e', probe], { encoding: 'utf8' });
  assert(r.status === 0 && r.stdout === show({ singular: 'dog-house', plural: 'dog-houses' }), `NR2: conceptNames.js loads with no crypto, as a browser bundle loads it; got status ${r.status}: ${String(r.stderr).split('\n').find((l) => /Error/.test(l)) || r.stdout}`);
  const header = fs.readFileSync(NAMES, 'utf8').slice(0, 2500);
  assert(/Pure: it requires only src\/lib\/slug\.js/.test(header), 'NR2: the header says it is pure and requires only src/lib/slug.js, so the browser can load it (ADR Implementation notes)');
});

test('NR3: defaultPlural and defaultDescription are the operation\'s defaults, and the operation calls them', () => {
  const CN = fresh(NAMES);
  const defaultPlural = needFn(CN, 'defaultPlural', 'NR3');
  const defaultDescription = needFn(CN, 'defaultDescription', 'NR3');
  for (const n of ['dog', 'Dog House', 'dogs', 'C++']) assert(defaultPlural(n) === `${n}s`, `NR3: defaultPlural(${show(n)}) is ${show(`${n}s`)}; got ${show(defaultPlural(n))}`);
  for (const [s, p, want] of [['cat', 'cats', 'Cat is a concept.'], ['dog house', 'dog houses', 'Dog House is a concept.'], ['iPhone', 'iPhones', 'Iphone is a concept.']]) {
    const got = defaultDescription(CN.deriveAllNames(s, p));
    assert(got === want, `NR3: defaultDescription of ${s} is ${show(want)} ("{oTitles.singular} is a concept."); got ${show(got)}`);
  }
  const code = codeOf(CONCEPTS);
  assert(/CN\.defaultPlural\s*\(/.test(code) && !/`\$\{out\.name\}s`/.test(code), '_concepts.js\'s cleanInputs calls CN.defaultPlural in place of its inline template (NR3)');
  assert(/CN\.defaultDescription\s*\(/.test(code) && !/is a concept\./.test(code), '_concepts.js\'s conceptNodes calls CN.defaultDescription in place of its inline template (NR3)');
});

// ── NR4: the preview against the operation ──
const TABLE = ['C++', 'Dog House', 'iPhone', 'Ångström unit', 'dogs', 'Owl', '  Tea   Room  '];
let MADE = null;
function made() {
  if (MADE) return MADE;
  MADE = (async () => {
    const seed = await C.seedConcepts({});
    const file = seed.file(tmp('concept-names-preview-'));
    const r = S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: TABLE.map((name, i) => ({ id: `m${i}`, method: 'POST', url: ROUTE, caller: 'owner', body: { name } })) }] }, { dir: path.dirname(file) });
    return S.answered(r);
  })();
  return MADE;
}

test('NR4: previewOf gives the slug, plural, description and key create-concept makes; "C++" gives c++; an empty name gives nothing', async () => {
  const previewOf = needFn(fresh(NAMES), 'previewOf', 'NR4');
  const a = await made();
  const wrong = [];
  TABLE.forEach((name, i) => {
    const x = a.req(`m${i}`);
    assert(x.status === 200 && x.body.data.outcome === 'created', `NR4: (the path under test) create-concept makes ${show(name)}; got ${x.status} ${show(x.body).slice(0, 300)}`);
    const c = x.body.data.concept;
    const want = { slug: c.slug, plural: c.names.plural, description: c.description, key: c.key };
    const got = previewOf(name);
    const pick = got && { slug: got.slug, plural: got.plural, description: got.description, key: got.key };
    if (show(pick) !== show(want)) wrong.push(`${show(name)}: previewOf gives ${show(pick)}; create-concept made ${show(want)}`);
  });
  assert(wrong.length === 0, `NR4: one rule for every value the form previews (${ADR} Decision 1): ${wrong.join('; ')}`);
  assert(previewOf('C++').slug === 'c++', `NR4: "C++" previews the slug c++ (CN.toSlugName), the concept's own; got ${show(previewOf('C++').slug)}`);
  const { slugOf } = fresh(CHANGE);
  assert(slugOf('C++') === 'c' && previewOf('C++').slug !== slugOf('C++'), 'NR4: and not story 4\'s element slug, explorerChange.slugOf, which gives c: the new-concept form must not reuse slugOf');
  assert(previewOf('dogs').plural === 'dogss', `NR4: typed dogs, the plural left empty reads dogss (CH145's reason to be); got ${show(previewOf('dogs').plural)}`);
  for (const blank of ['', '   ']) {
    const p = previewOf(blank);
    assert(p && p.slug === '' && p.plural === '' && p.description === '' && p.key === '', `NR4: previewOf(${show(blank)}) gives '' for every value, as the drawing's script does; got ${show(p)}`);
  }
});

test('NR5: nameReason names nameProblem\'s first failing check as a code, in its order, and is null exactly where nameProblem is', () => {
  const CN = fresh(NAMES);
  const nameReason = needFn(CN, 'nameReason', 'NR5');
  const cases = [
    ['', 'empty'], ['!!!', 'no-slug'], ['собака', 'no-slug'], ['bad\u0007name', 'control'], ['bi‮di', 'direction'],
    ['iso⁦late', 'direction'], ['bea​gle', 'invisible'], ['soft­hyphen', 'invisible'], ['x'.repeat(201), 'too-long'],
    // Two problems: the first in nameProblem's order wins.
    [`${'x'.repeat(201)}\u0007`, 'control'], [`${'!'.repeat(201)}`, 'too-long'], ['bi‮\u0007', 'control'],
    ['dog', null], ['coffee house', null], ['C++', null], ['x'.repeat(200), null], ['heart ❤️', null],
  ];
  const wrong = [];
  for (const [name, want] of cases) {
    const got = nameReason(name);
    if (got !== want) wrong.push(`nameReason(${show(name.length > 20 ? `${name.slice(0, 6)}… (${name.length})` : name)}) is ${show(want)}; got ${show(got)}`);
    if ((got === null) !== (CN.nameProblem(name) === null)) wrong.push(`nameReason and nameProblem disagree on ${show(name.slice(0, 20))}`);
  }
  assert(wrong.length === 0, `NR5 (${ADR} Decision 1, nameReason): ${wrong.join('; ')}`);
});

test('NR6: ui/vite.config.js aliases @tapestry/conceptNames and lets the build read conceptNames.js and slug.js', () => {
  const vite = fs.readFileSync(VITE, 'utf8');
  assert(/'@tapestry\/conceptNames'\s*:/.test(vite) && /src\/lib\/conceptNames\.js/.test(vite), `NR6: ui/vite.config.js aliases @tapestry/conceptNames to src/lib/conceptNames.js (${ADR} Decision 1)`);
  const include = (vite.match(/include:\s*\[([^\]]*)\]/) || ['', ''])[1];
  assert(/src\\\/lib\\\/conceptNames\\\.js/.test(include) && /src\\\/lib\\\/slug\\\.js/.test(include), `NR6: commonjsOptions.include holds /src\\/lib\\/conceptNames\\.js/ and /src\\/lib\\/slug\\.js/; it holds ${include.length} characters without them`);
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
