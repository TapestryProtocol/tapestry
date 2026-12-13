'use strict';
/**
 * tapestry-explorer-connections #2: the reader of a node's address, and where an agent or a tool reads a node's link.
 *
 * Story: engineering-team/stories/tapestry-explorer-connections/2-opening-a-node-from-its-tapestrykey-and-not-found.md
 * ADR:   engineering-team/decisions/tapestry-explorer-connections/0004-the-short-address-the-key-in-a-mangled-address-and-the-not-found-card.md
 * Plan:  engineering-team/stories/tapestry-explorer-connections/2-opening-a-node-from-its-tapestrykey-and-not-found.test-plan.md
 *
 * Stack-free and pure. `nodeAddressOf(pathname)` in src/lib/explorerAddress.js (ADR Decision 1, as Amendment 1 changes
 * it) reads the part of a pathname after /explorer/node/ and answers one of:
 *   { form: 'open', key }    one segment: a tapestryKey in small letters with nothing around it, or no tapestryKey at
 *                            all; key is the segment as decoded
 *   { form: 'found', key }   one tapestryKey, and only one, in any other way; key in small letters
 *   { form: 'none', held }   more than one segment and no key, or two keys or more; held is the rest as decoded, its
 *                            segments joined by '/'
 *   { form: 'empty' }        nothing after /explorer/node
 *   null                     not a node's address
 * A key is a run of the UUID shape in either case with no hex digit or hyphen next to it. A key found twice is one
 * key. Each segment is decoded with decodeURIComponent, the raw segment kept when that throws, and empty segments drop.
 *
 *   NA1  not a node's address: null
 *   NA2  nothing after /explorer/node: empty
 *   NA3  one segment, a key in small letters: open with it; a trailing slash or doubled slashes change nothing
 *   NA4  one segment holding no key: open with the segment as decoded (Amendment 1)
 *   NA5  the key's boundary: a hex digit or a hyphen next to the run makes it no key
 *   NA6  one key in another form: capital letters, marks a chat or a mail adds, more path before it: found, in small
 *        letters
 *   NA7  the same key twice is one key: found, unless the first is written as the short address writes it (NA12)
 *   NA8  two keys, or more than one segment and no key: none, with what the address held
 *   NA9  an escape that does not decode is kept as it arrived, and a key beside it still counts
 *   NA10 the path's first two segments in either case, as the router matches them
 *   NA11 explorerAddress.js stays plain CommonJS with no require (CL1 holds it too) and exports nodeAddressOf
 *   LK1  the tapestry skill's section "A link to a node, for your person" (criterion 7; ADR Decision 5)
 *   LK2  the operations catalog's convention "A node's link, for a person" (criterion 7; ADR Decision 5)
 *   NA12 the word page's routes from story 5 (Amendment 3): the key written so, alone or before "relationships"
 *        written so, is open; then other path holding no other key is more, with its tab when that path is the tab
 *        in other letters; a segment holding no key, then the tab in either case, is open; a key written another way
 *        is found
 *
 * EXPECTED NOW (review round 4, before its fixes): NA12 FAILS at "{key}/more", which the merge's reader answers open,
 * not more. With that fixed, it FAILS at "hello/Relationships", which it answers none.
 *
 * EXPECTED NOW (the merge with staging, Amendment 3): NA12 passes with the merge's reader; it would fail on the reader
 * of round 3, which answered found for more path after a key and none for a segment holding no key before
 * "relationships". NA6 and NA7 lose those cases to it.
 *
 * EXPECTED NOW (pre-implementation): NA1 to NA11 FAIL, since explorerAddress.js exports no nodeAddressOf. LK1 and LK2
 * FAIL: the skill has no such section and the catalog no such convention.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB = path.join(ROOT, 'src/lib/explorerAddress.js');
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR tapestry-explorer-connections/0004';
const NL = String.fromCharCode(10);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

const K1 = '12173775-1e3c-4b35-925f-1cf0f4e6c0b1';
const K2 = 'b34f223d-4d93-467a-a162-fb3e2eaa2b6d';
const SAMPLE = '0a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';
const AT = '/explorer/node/';

function reader() {
  delete require.cache[require.resolve(LIB)];
  const lib = require(LIB);
  assert(typeof lib.nodeAddressOf === 'function', `src/lib/explorerAddress.js exports nodeAddressOf(pathname) (${ADR} Decision 1; Implementation notes); it exports ${show(Object.keys(lib))}`);
  return lib.nodeAddressOf;
}
function expect(pathname, want, why) {
  const got = reader()(pathname);
  assert(show(got) === show(want), `nodeAddressOf(${show(pathname)}) answers ${show(want)}: ${why}; got ${show(got)}`);
}
/** A pathname as a browser holds it: each segment percent-encoded, as URL does. */
const pathOf = (rest) => new URL(`https://x.test${AT}${rest}`).pathname;

// ── NA1 to NA10: nodeAddressOf ─────────────────────────────────────────────────────────────────────────────────────

test('NA1: a path that is not a node\'s address answers null', () => {
  for (const p of ['/', '/explorer', '/explorer/concepts', `/explorer/concept/${K1}`, `/explorer/concept/${K1}/elements`, '/explorer/nodes', '/explorer/picture', `/node/${K1}`, `/other/node/${K1}`, `/explorer/nodes/${K1}`]) {
    expect(p, null, 'its first two segments are not explorer and node (Decision 1, "Not a node\'s address")');
  }
});

test('NA2: nothing after /explorer/node answers empty, a trailing or doubled slash included', () => {
  for (const p of ['/explorer/node', '/explorer/node/', '/explorer/node//']) expect(p, { form: 'empty' }, 'there is no rest (Decision 1, "empty"; story, Out of scope: it keeps opening the Concepts table)');
});

test('NA3: one segment that is a tapestryKey in small letters answers open with it; a trailing slash or a doubled slash changes nothing', () => {
  for (const k of [K1, K2, SAMPLE]) {
    expect(`${AT}${k}`, { form: 'open', key: k }, 'the short address opens as today, with its query (Decision 1; Amendment 1)');
    expect(`${AT}${k}/`, { form: 'open', key: k }, 'a trailing slash counts for nothing (empty segments drop)');
    expect(`/explorer/node//${k}`, { form: 'open', key: k }, 'a doubled slash counts for nothing');
  }
});

test('NA4: one segment holding no tapestryKey answers open with the segment as decoded, so the page reads it and the graph refuses it, as stories 3 and 5 built it (Amendment 1)', () => {
  const cases = [
    ['dog', 'dog'],
    ['tk-rover', 'tk-rover'],
    ['12345', '12345'],
    [K1.slice(0, 35), K1.slice(0, 35)],
    [K1.split('-').join(''), K1.split('-').join('')],
    ['hello%20world', 'hello world'],
    [encodeURIComponent('"dog"'), '"dog"'],
  ];
  for (const [rest, key] of cases) expect(`${AT}${rest}`, { form: 'open', key }, `a single segment holding no key keeps today's page: the read, then the card naming ${show(key)}`);
});

test('NA5: the key is the whole of its run of hex digits and hyphens: a hex digit or a hyphen next to it on either side makes it no key', () => {
  for (const rest of [`${K1}a`, `a${K1}`, `${K1}0`, `F${K1}`, `${K1}-1`, `-${K1}`, `${K1}${K2}`, `${K1}-${K2}`]) {
    expect(`${AT}${rest}`, { form: 'open', key: rest }, 'a run longer than a key holds no key, so the single segment opens as it is (Decision 1, "A tapestryKey in the rest")');
  }
  expect(`${AT}${K1}a/more`, { form: 'none', held: `${K1}a/more` }, 'and with more path after it, no key and more than one segment: none');
});

test('NA6: one tapestryKey in any other way answers found, the key in small letters: capital letters, marks around it, more path before or after it', () => {
  const up = K1.toUpperCase();
  const mixed = K1.split('').map((ch, i) => (i % 2 ? ch.toUpperCase() : ch)).join('');
  const raw = [
    up, mixed, `${K1}.`, `${K1},`, `${K1})`, `(${K1})`, `[${K1}]`, `"${K1}"`, `'${K1}'`, `<${K1}>`, ` ${K1} `, `${K1}.)`,
    `${String.fromCharCode(0x201C)}${K1}${String.fromCharCode(0x201D)}`, `key:${K1}`, `${K1}g`, `g${K1}`, `${up}.`,
  ];
  for (const rest of raw) expect(pathOf(encodeURIComponent(rest)), { form: 'found', key: K1 }, `one key with something around it, as a chat or a mail leaves it (Decision 1, "found"; criterion 5); the segment as the browser holds it, percent-encoded`);
  for (const rest of [`x/${K1}`, `explorer/node/${K1}`, `${up}/more`, `${up}/relationships`, `${K1}./`, `${K1}./more`]) {
    expect(`${AT}${rest}`, { form: 'found', key: K1 }, 'more path before the key, or after a key not written as the short address writes it (criterion 5; Amendment 3)');
  }
});

test('NA7: the same key twice, in either case, is one key: found', () => {
  for (const rest of [`${K1.toUpperCase()}/${K1}`, `x/${K1}/${K1}`, `${K1},${K1}`]) expect(pathOf(rest), { form: 'found', key: K1 }, 'a key found twice is one key (Decision 1)');
});

test('NA8: two keys, or more than one segment holding no key, answer none with the rest as decoded, its segments joined by /', () => {
  const cases = [
    [`${K1}/${K2}`, `${K1}/${K2}`],
    [`${K1},${K2}`, `${K1},${K2}`],
    [`${K1}%20${K2}`, `${K1} ${K2}`],
    [`${K1}/x/${SAMPLE}`, `${K1}/x/${SAMPLE}`],
    ['hello/world', 'hello/world'],
    ['a%20b/c', 'a b/c'],
  ];
  for (const [rest, held] of cases) expect(`${AT}${rest}`, { form: 'none', held }, 'no one node: the card names what the address held, with no read (Decision 1, "none"; Amendment 1; criterion 5)');
});

test('NA9: an escape that does not decode is kept as it arrived, and a key beside it still counts; an escape that decodes, even to %, is read as what it decodes to (Amendment 2, item 4)', () => {
  expect(`${AT}%E0%A4%A`, { form: 'open', key: '%E0%A4%A' }, 'decodeURIComponent throws, so the raw segment stands (Decision 1, "The rest")');
  expect(`${AT}%E0%A4%A/x`, { form: 'none', held: '%E0%A4%A/x' }, 'and joins the held text as it arrived');
  expect(`${AT}%ZZ${K1}`, { form: 'found', key: K1 }, 'Z is no hex digit, so the key beside the raw %ZZ counts');
  expect(`${AT}%3C${K1}%3E%`, { form: 'found', key: K1 }, 'a run of escapes decodes as one, and the stray % after it keeps no 3C against the key (Amendment 2, item 4)');
  expect(`${AT}a%20b%/x`, { form: 'none', held: 'a b%/x' }, 'the held text decodes each valid escape and keeps the stray % (Amendment 2, item 4)');
  expect(`${AT}%E0%A4%41/x`, { form: 'none', held: '%E0%A4A/x' }, 'a run that is not valid UTF-8 decodes character by character: %41 is A, %E0 and %A4 stay as they arrived (Amendment 2, item 4)');
  expect(`${AT}%A0${K1}`, { form: 'found', key: K1 }, 'an escape that stays as it arrived is a boundary when the reader looks for keys, so A0 is not read against the key (Amendment 2, item 4, round 2)');
  expect(`${AT}%E2%80%9C%E2${K1}`, { form: 'found', key: K1 }, 'a curly quotation mark and a stray byte in one run: the mark decodes, the byte stays and bounds the key (round 2)');
  expect(`${AT}%25${K1}`, { form: 'found', key: K1 }, 'an escaped % decodes to %, which is a mark: only an escape kept as it arrived is a boundary, so the key beside it counts (round 3)');
  expect(`${AT}${K1}/%25${K2}`, { form: 'none', held: `${K1}/%${K2}` }, 'and two keys stay two keys (round 3)');
  expect(`${AT}%E2%80%9C%E2/x`, { form: 'none', held: '\u201C%E2/x' }, 'the held text shows the mark decoded and the stray byte as it arrived (round 2)');
});

test('NA10: the path\'s first two segments match in either case, as the router matches them (Amendment 1); open needs them in small letters, so a key under a prefix in capitals is found and moves to the short address (Amendment 2, item 2)', () => {
  expect(`/Explorer/Node/${K1}`, { form: 'found', key: K1 }, 'the node routes match /Explorer/Node/… too, and the page moves to the short address, whose trail and "Copy link" read it');
  expect(`/explorer/Node/${K1}`, { form: 'found', key: K1 }, 'one segment in capitals is enough');
  expect(`/EXPLORER/node/${K1.toUpperCase()}`, { form: 'found', key: K1 }, 'and a key in capital letters there is found too');
  expect(`/Explorer/Node/dog`, { form: 'open', key: 'dog' }, 'a segment holding no key opens as today, whatever the prefix (Amendment 1)');
  expect(`/Explorer/Node/a/b`, { form: 'none', held: 'a/b' }, 'more than one segment and no key is none, whatever the prefix');
  expect(`/Explorer/Node/${K1}/${K2}`, { form: 'none', held: `${K1}/${K2}` }, 'two keys are none, whatever the prefix');
  expect(`/Explorer/Node`, { form: 'empty' }, 'no key part is empty, whatever the prefix');
  expect(`/explor%65r/node/${K1}`, { form: 'found', key: K1 }, 'the prefix is matched as decoded, as the router matches it, and open needs it written explorer/node as it arrives (Amendment 2, item 7)');
  expect(`/explorer/n%6Fde/${K1}`, { form: 'found', key: K1 }, 'either segment');
});

test('NA11: explorerAddress.js stays plain CommonJS with no require and no import, and exports nodeAddressOf beside what it exported before', () => {
  const src = fs.readFileSync(LIB, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  assert(!/\brequire\s*\(/.test(src) && !/^\s*import\s/m.test(src), 'explorerAddress.js needs no other module (CL1; ADR Constraints: pure logic in src/lib as CommonJS)');
  delete require.cache[require.resolve(LIB)];
  const lib = require(LIB);
  const before = ['CONCEPTS_PATH', 'TABS', 'conceptPath', 'tabOf', 'NODE_PATH', 'nodePath', 'NODES_PATH', 'PICTURE_PATH', 'TABLE_STEPS', 'readRoute', 'writeRoute', 'pageOf'];
  const lost = before.filter((k) => !(k in lib));
  assert(!lost.length && typeof lib.nodeAddressOf === 'function', `explorerAddress.js exports nodeAddressOf and keeps ${show(before)}; lost ${show(lost)}, nodeAddressOf ${typeof lib.nodeAddressOf}`);
});

// ── LK1, LK2: where an agent or a tool reads a node's link ────────────────────────────────────────────────────────

const LINK = /https?:\/\/[a-z0-9.-]+(?::\d+)?\/explorer\/node\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![0-9a-zA-Z-])/;

function sectionOf(md, heading) {
  const lines = md.split(NL);
  const start = lines.findIndex((l) => l.trim() === heading);
  if (start < 0) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) if (/^##\s/.test(lines[i])) { end = i; break; }
  return { start, text: lines.slice(start + 1, end).join(NL) };
}

test('LK1 [AC7]: the tapestry skill says, in its own section before "Never", what a node\'s link is, with an example; that an agent writes it from a key with no read; that only the owner and admins open it; and that an agent hands it to its person and opens no page', () => {
  const md = fs.readFileSync(SKILL, 'utf8');
  const heading = '## A link to a node, for your person';
  const s = sectionOf(md, heading);
  assert(s, `clients/cli/skill/SKILL.md has a section "${heading.slice(3)}" (${ADR} Decision 5; story criterion 7; PRD D62)`);
  const never = md.split(NL).findIndex((l) => l.trim() === '## Never');
  assert(never > s.start, `the section stands before "## Never" (Decision 5); it is at line ${s.start + 1}, "Never" at ${never + 1}`);
  const t = s.text;
  const flatT = t.replace(/\s+/g, ' ');
  const missing = [];
  if (!t.includes('/explorer/node/')) missing.push('the path /explorer/node/');
  if (!LINK.test(t)) missing.push('an example link: a web address, /explorer/node/, then a tapestryKey in small letters');
  if (!/`tapestry use <url>`/.test(t)) missing.push('that the web address is the one chosen with `tapestry use <url>`');
  if (!/--instance/.test(t) || !/TAPESTRY_INSTANCE/.test(t)) missing.push('that the web address is the instance the command ran against: --instance and TAPESTRY_INSTANCE win over the default (Amendment 2, item 5)');
  if (!/\beach node\b/i.test(flatT)) missing.push('one link for each node, since a relationship has no tapestryKey (Amendment 2, item 5)');
  if (!/localhost/.test(t)) missing.push('what to hand when that address is localhost');
  if (!/127\.0\.0\.1/.test(t) || !/\[::1\]/.test(t)) missing.push('that this machine is also 127.0.0.1 or [::1], as "Choose the instance" says (Amendment 2, item 8)');
  if (!/\bno\b[^.]{0,40}\bread\b|\bwithout\b[^.]{0,30}\bread\b/i.test(flatT)) missing.push('that it is written from a key with no read');
  if (!/\bowner\b/i.test(flatT) || !/\badmins?\b/i.test(flatT)) missing.push('that only the owner and admins can open it');
  if (!/\bperson\b/i.test(flatT)) missing.push('that the agent hands it to its person');
  if (!/\bnever open\b|\bopen no page\b|\bdo not open\b|\bdon't open\b/i.test(flatT)) missing.push('that the agent never opens the page itself');
  assert(!missing.length, `the section says ${missing.join('; ')} (Decision 5; criterion 7)`);
});

test('LK2 [AC7]: the operations catalog\'s conventions say the same in a bullet "A node\'s link, for a person" after "Naming a node", citing D62 and this ADR', () => {
  const md = fs.readFileSync(CATALOG, 'utf8');
  const conv = sectionOf(md, '## Conventions');
  assert(conv, 'test bug: docs/GRAPH_OPERATIONS_CATALOG.md has its "## Conventions"');
  const lines = conv.text.split(NL);
  const naming = lines.findIndex((l) => l.startsWith('- **Naming a node.**'));
  const at = lines.findIndex((l) => /^- \*\*A node's link, for a person\.?\*\*/.test(l));
  assert(at >= 0, `the catalog's Conventions hold a bullet "**A node's link, for a person**" (${ADR} Decision 5; criterion 7)`);
  assert(naming >= 0 && at > naming, `it stands after "Naming a node" (Decision 5); at ${at}, "Naming a node" at ${naming}`);
  let end = lines.length;
  for (let i = at + 1; i < lines.length; i++) if (/^- /.test(lines[i])) { end = i; break; }
  // The bullet's bold title says "for a person", so the checks read the bullet without it (review round 2).
  const t = lines.slice(at, end).join(' ').replace(/^- \*\*[^*]*\*\*/, '').replace(/\s+/g, ' ');
  const missing = [];
  if (!t.includes('/explorer/node/')) missing.push('the form, with /explorer/node/');
  if (!/\bowner\b/i.test(t) || !/\badmins?\b/i.test(t)) missing.push('that only the owner and admins open it');
  if (!/\bno\b[^.]{0,40}\bread\b|\bwithout\b[^.]{0,30}\bread\b/i.test(t)) missing.push('that a tool writes it from the key with no read');
  if (!/\bperson\b/i.test(t)) missing.push('that a tool hands it to a person (criterion 7: "says the same")');
  if (!/\bopens? no page\b|\bnever opens?\b/i.test(t)) missing.push('that tools open no page (criterion 7: "says the same")');
  if (!/\beach node\b/i.test(t)) missing.push('a link for each node');
  if (!/\bD62\b/.test(t)) missing.push('PRD D62');
  if (!/tapestry-explorer-connections\/0004/.test(t)) missing.push('ADR tapestry-explorer-connections/0004');
  assert(!missing.length, `the bullet says ${missing.join('; ')} (Decision 5)`);
});

test('NA12: the word page\'s routes from story 5: the key written so, alone or before "relationships" written so, is open; then other path holding no other key is more, which the guard moves at once with the query kept; a segment holding no key, then the tab in either case, is open (Amendment 3, item 2, rewritten at review round 4)', () => {
  for (const rest of [`${K1}/relationships`, `${K1}/`]) {
    expect(`${AT}${rest}`, { form: 'open', key: K1 }, 'the key first, as the short address writes it, alone or before its tab written so: the routes take it as it is (Amendment 3, item 2)');
  }
  for (const rest of [`${K1}/more`, `${K1}/x/y`, `${K1}/overview`, `${K1}/${K1}`, `${K1}/${K1.toUpperCase()}`, `${K1}/relationships/x`, `${K1}/Relationships/x`]) {
    expect(`${AT}${rest}`, { form: 'more', key: K1, tab: null }, 'the key written so, then other path: more, to the word\'s own address, before the page reads (Amendment 3, item 2, review round 4)');
  }
  for (const rest of [`${K1}/Relationships`, `${K1}/RELATIONSHIPS`]) {
    expect(`${AT}${rest}`, { form: 'more', key: K1, tab: 'relationships' }, 'the tab in other letters: more, to the tab written so (Amendment 3, item 2, review round 4)');
  }
  for (const tab of ['relationships', 'Relationships', 'RELATIONSHIPS']) {
    expect(`${AT}hello/${tab}`, { form: 'open', key: 'hello' }, 'a segment holding no key, then a word\'s tab in either case, as the router matches it: the page reads the segment and the graph refuses it, as on its own (Amendment 3, item 2; Amendment 1)');
  }
  expect(`${AT}hello/overview`, { form: 'none', held: 'hello/overview' }, '"overview" is no path segment of a word\'s, so this is more than one segment with no key');
  expect(`${AT}hello/relationships/x`, { form: 'none', held: 'hello/relationships/x' }, 'a tab and more after it hold no key: none');
  expect(`${AT}${K1}/relationships/${K2}`, { form: 'none', held: `${K1}/relationships/${K2}` }, 'two keys stay two keys after a tab');
  expect(`${AT}${K1.toUpperCase()}/Relationships`, { form: 'found', key: K1 }, 'a key written another way is found, to the short address with no query, whatever follows it');
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-connections #2: the reader of a node's address, and the link's form for agents${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
