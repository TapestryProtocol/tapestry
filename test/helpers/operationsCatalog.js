'use strict';
/**
 * The graph operations catalog's counts, read from its own rows (story test-suite-hermeticity #5; ADR
 * test-suite-hermeticity/0003).
 *
 * docs/GRAPH_OPERATIONS_CATALOG.md lists every operation, built or planned, as a table row in its sections 1 to 8, and
 * states the total and each group's count in "At a glance". A suite that pins those numbers as literals passes when
 * two branches that each add an operation merge cleanly into a wrong count, so no suite states them: they come from
 * here, and every disagreement comes back as a sentence that gives both numbers.
 *
 * Pure, apart from readCatalog(): every function takes the catalog's text, so a suite can hand it a changed copy
 * without touching the file or the environment (ADR Decision 1).
 *
 *   CATALOG                              → the catalog's path
 *   catalogRows(text)                    → { rows: [{ section, group, label, name }], sections, problems }
 *                                          (Decision 2; tables as GFM reads them, Amendments 1.2 and 2.4)
 *   atAGlance(text)                      → { total, bullets: [{ label, stated, names }], problems } (Decision 3)
 *   countProblems(text)                  → sentences, [] when the stated counts match the rows      (Decision 4)
 *   countedProblems(text, label, ops)    → countProblems, and each of ops with no row in that section, and whether it is
 *                                          listed; one with a row that isn't listed is countProblems' to say
 *                                          (Decision 5, Amendment 1.4)
 *   unlistedOperations(text, operations) → a sentence for each { group, name } with no row in its group (Decision 6)
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const FIRST = 1;
const LAST = 8;
// The heading after the last group's section (ADR Decision 2).
const AFTER_GROUPS = /^Today's routes\b/;
const NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

function readCatalog() {
  return fs.readFileSync(CATALOG, 'utf8');
}

const linesOf = (text) => String(text).split('\n');
const q = (s) => JSON.stringify(s);

/** The numbered sections that hold the groups: each with its group, its "At a glance" label and its line range. */
function groupSections(text) {
  const lines = linesOf(text);
  const problems = [];
  const heads = [];
  lines.forEach((l, i) => {
    if (!/^## /.test(l)) return;
    const m = l.match(/^## (\d+)\. (.+?)\s*$/);
    heads.push({ line: i, section: m ? Number(m[1]) : null, title: m ? m[2] : l.slice(3).trim() });
  });
  const stop = heads.findIndex((h) => h.section !== null && AFTER_GROUPS.test(h.title));
  if (stop < 0) problems.push('the catalog has no "## <n>. Today\'s routes" heading after its groups\' sections');
  const numbered = heads.slice(0, stop < 0 ? heads.length : stop).filter((h) => h.section !== null);
  const sections = [];
  for (const h of numbered) {
    if (h.section < FIRST || h.section > LAST) {
      problems.push(`the catalog has a section ${h.section}, ${q(h.title)}, before "Today's routes"; the groups are sections ${FIRST} to ${LAST}`);
      continue;
    }
    const next = heads.find((x) => x.line > h.line);
    sections.push({
      section: h.section,
      title: h.title,
      group: h.title.split(/\s+/)[0].toLowerCase(),
      label: h.title.replace(/\s*\([^)]*\)\s*$/, ''),
      from: h.line + 1,
      to: next ? next.line : lines.length,
    });
  }
  for (let n = FIRST; n <= LAST; n++) {
    const found = sections.filter((s) => s.section === n);
    if (found.length === 0) problems.push(`the catalog has no section ${n}`);
    if (found.length > 1) problems.push(`the catalog has ${found.length} sections numbered ${n}`);
  }
  return { sections, problems, lines };
}

// A table as GFM reads it (ADR Amendments 2.4 and 3.1): its header, the line before a delimiter row, has `Operation` as
// its first cell; a row, indented up to three spaces and needing no leading pipe, has a backticked name; the table runs
// to a blank line, a code fence or the start of another block. A code fence's lines are outside any table.
const ROW = /^ {0,3}\|?\s*`([^`]*)`\s*\|/;
const HEADER = /^ {0,3}\|?\s*Operation\s*\|/;
const DELIMITER = /^ {0,3}\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
const isDelimiter = (l) => l.includes('|') && DELIMITER.test(l);
const BLOCK = /^ {0,3}(#{1,6}(\s|$)|>|[-*+]\s|\d+[.)]\s)/;
const FENCE = /^ {0,3}(```|~~~)/;
const PIPED = /^ {0,3}\|/;
const OUTSIDE = 'a line that starts with "|" outside a table, which GFM renders as no row';

/**
 * Every operation row in sections 1 to 8, known by its section and name: names repeat across groups. Any line of a
 * table that isn't its header, its delimiter or a row is reported, so a row can't go uncounted unseen; any line outside
 * a table that starts with "|", a code fence's included, is reported and never counted (ADR Amendments 1.2, 2.4, 3.1).
 */
function catalogRows(text) {
  const { sections, problems, lines } = groupSections(text);
  const rows = [];
  for (const s of sections) {
    const seen = new Set();
    let inTable = false;
    let inFence = false;
    for (let i = s.from; i < s.to; i++) {
      const line = lines[i];
      const where = `§${s.section} ${s.label}, line ${i + 1}`;
      if (FENCE.test(line)) { inFence = !inFence; inTable = false; continue; }
      if (inFence || !line.trim() || BLOCK.test(line)) {
        inTable = false;
        if (inFence && PIPED.test(line)) problems.push(`${where}: ${OUTSIDE}: ${q(line.slice(0, 120))}`);
        continue;
      }
      if (isDelimiter(line)) { inTable = true; continue; }
      const header = i + 1 < s.to && isDelimiter(lines[i + 1]);
      if (!inTable && !header) {
        if (PIPED.test(line)) problems.push(`${where}: ${OUTSIDE}: ${q(line.slice(0, 120))}`);
        continue;
      }
      const m = header ? null : line.match(ROW);
      if (!m) {
        if (!(header && HEADER.test(line))) {
          problems.push(`${where}: a table line that is not an operation's row, its header or its separator: ${q(line.slice(0, 120))}`);
        }
        continue;
      }
      const name = m[1];
      if (!NAME.test(name)) { problems.push(`§${s.section} ${s.label} has a row for ${q(name)}, which is not an operation name`); continue; }
      if (seen.has(name)) problems.push(`§${s.section} ${s.label} has two rows for ${name}`);
      seen.add(name);
      rows.push({ section: s.section, group: s.group, label: s.label, name });
    }
  }
  return { rows, sections, problems };
}

/** The names in one list: up to the first sentence end, split on commas, each checked as a name. */
function namesIn(list, where, problems) {
  let s = list.trim();
  const end = s.search(/\.(\s|$)/);
  if (end >= 0) s = s.slice(0, end);
  s = s.replace(/[;.]\s*$/, '').trim();
  if (!s) return [];
  return s.split(',').map((x) => x.trim()).filter((x) => {
    if (NAME.test(x)) return true;
    problems.push(`"At a glance"'s ${where} lists ${q(x)}, which is not an operation name`);
    return false;
  });
}

/** What "At a glance" claims: the total, and each group's stated count and names. */
function atAGlance(text) {
  const lines = linesOf(text);
  const problems = [];
  const at = lines.findIndex((l) => /^## At a glance\b/.test(l));
  if (at < 0) return { total: null, bullets: [], problems: ['the catalog has no "## At a glance" heading'] };
  const head = lines[at].match(/^## At a glance \((\d+) operations\)\s*$/);
  if (!head) problems.push(`"At a glance"'s heading states no total in the form "(<n> operations)"; got ${q(lines[at])}`);
  const total = head ? Number(head[1]) : null;
  const bullets = [];
  for (let i = at + 1; i < lines.length && !/^## /.test(lines[i]); i++) {
    const l = lines[i];
    if (!l.trim()) continue;
    const top = l.match(/^- \*\*(.+?) \((\d+)(?:,[^)]*)?\):\*\*(.*)$/);
    if (top) {
      const b = { label: top[1], stated: Number(top[2]), names: [] };
      b.names.push(...namesIn(top[3], b.label, problems));
      bullets.push(b);
      continue;
    }
    const sub = l.match(/^\s+- (.*)$/);
    if (sub) {
      const b = bullets[bullets.length - 1];
      const colon = sub[1].indexOf(': ');
      if (!b) { problems.push(`"At a glance" has a sub-bullet before any group: ${q(l.trim())}`); continue; }
      if (colon < 0) { problems.push(`"At a glance"'s ${b.label} has a sub-bullet with no "<label>: " before its names: ${q(l.trim())}`); continue; }
      b.names.push(...namesIn(sub[1].slice(colon + 2), `${b.label} (${sub[1].slice(0, colon)})`, problems));
      continue;
    }
    if (/^- /.test(l)) problems.push(`"At a glance" has a bullet not in the form "- **<Group> (<n>):** <names>": ${q(l.slice(0, 120))}`);
    else problems.push(`"At a glance", line ${i + 1}: a line that is neither a bullet nor a sub-bullet: ${q(l.slice(0, 120))}`);
  }
  return { total, bullets, problems };
}

/** Every way the stated counts and names in "At a glance" disagree with the rows, as sentences. */
function countProblems(text) {
  const R = catalogRows(text);
  const G = atAGlance(text);
  const problems = [...R.problems, ...G.problems];
  if (G.total !== null && G.total !== R.rows.length) {
    problems.push(`"At a glance" says ${G.total} operations, and sections ${FIRST} to ${LAST} have ${R.rows.length} rows`);
  }
  for (const b of G.bullets) {
    if (G.bullets.filter((x) => x.label === b.label).length > 1 && G.bullets.find((x) => x.label === b.label) === b) {
      problems.push(`"At a glance" has more than one ${b.label} bullet`);
    }
    if (!R.sections.some((s) => s.label === b.label)) problems.push(`"At a glance" has a ${b.label} bullet, and no section is titled ${b.label}`);
  }
  for (const s of R.sections) {
    const b = G.bullets.find((x) => x.label === s.label);
    const rows = R.rows.filter((r) => r.section === s.section).map((r) => r.name);
    if (!b) { problems.push(`§${s.section} ${s.label} has ${rows.length} rows and no bullet in "At a glance"`); continue; }
    if (b.stated !== rows.length) problems.push(`"At a glance" says ${s.label} (${b.stated}), and §${s.section} has ${rows.length} rows`);
    const missing = rows.filter((n) => !b.names.includes(n));
    const extra = [...new Set(b.names.filter((n) => !rows.includes(n)))];
    const twice = [...new Set(b.names.filter((n, i) => b.names.indexOf(n) !== i))];
    if (missing.length) problems.push(`"At a glance"'s ${s.label} doesn't list ${missing.join(', ')}, which §${s.section} has rows for`);
    if (extra.length) problems.push(`"At a glance"'s ${s.label} lists ${extra.join(', ')}, which §${s.section} has no row for`);
    if (twice.length) problems.push(`"At a glance"'s ${s.label} lists ${twice.join(', ')} more than once`);
  }
  return problems;
}

/**
 * What a suite whose story added operations checks: the counts agree (countProblems), and each of `ops` has a row in
 * the section labelled `label` ('Graph reads', 'Graph writes', 'Rules', …) and is listed in its "At a glance" bullet.
 * Each fault is said once (ADR Amendment 1.4): an op with a row that isn't listed is already in countProblems' words.
 */
function countedProblems(text, label, ops) {
  const problems = countProblems(text);
  const R = catalogRows(text);
  const G = atAGlance(text);
  const s = R.sections.find((x) => x.label === label);
  if (!s) return [...problems, `the catalog has no section titled ${label}`];
  const b = G.bullets.find((x) => x.label === label);
  for (const op of ops) {
    const row = R.rows.some((r) => r.section === s.section && r.name === op);
    if (!row) problems.push(`§${s.section} ${label} has no row for ${op}`);
    if (!row && b && !b.names.includes(op)) problems.push(`"At a glance"'s ${label} doesn't list ${op}`);
  }
  return problems;
}

/** Each registered operation ({ group, name }, as the loader gives it) with no row in a section of its group. */
function unlistedOperations(text, operations) {
  const { rows } = catalogRows(text);
  return operations
    .filter((o) => !rows.some((r) => r.group === o.group && r.name === o.name))
    .map((o) => `${o.group} ${o.name} is registered (src/operations/catalog/${o.file || `${o.group}/${o.name}.js`}), and no section of the ${o.group} group has a row for it`);
}

module.exports = { CATALOG, readCatalog, catalogRows, atAGlance, countProblems, countedProblems, unlistedOperations };
