'use strict';
/**
 * The rulebook, docs/GRAPH_RULES.md, for the rules suites (story graph-operations-first-slice #51, ADR 0051 Amendment 1).
 *
 *   RULES      how many rules it holds, retired ones too: the one place the rules suites say it
 *   entries()  its entries, read from its own text; it throws when there aren't RULES of them, so a suite that compares
 *              with them never passes over a rulebook that was only partly read
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const RULES = 12;

function entries() {
  const { parseRulebook } = require(path.join(ROOT, 'src/firmware/graph-rules.js'));
  const found = parseRulebook(fs.readFileSync(path.join(ROOT, 'docs/GRAPH_RULES.md'), 'utf8')).entries;
  if (found.length !== RULES) throw new Error(`docs/GRAPH_RULES.md has ${found.length} rules, and test/helpers/rulebook.js says ${RULES}: change RULES there when a rule joins`);
  return found;
}

module.exports = { RULES, entries };
