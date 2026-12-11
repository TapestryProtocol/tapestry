'use strict';
/**
 * The rulebook's rules 7 and 10 say how each is checked over the whole graph: its own suite, found and run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/97-rules-7-and-10-say-how-they-are-checked.md (AC1–AC5)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/97-rules-7-and-10-say-how-they-are-checked.test-plan.md
 *
 * It reads files only: the rulebook, firmware's copies of the two entries, and graph list-misfits' declaration.
 *
 *   RC1 rule 7's Check field says what graph list-misfits does with a concept named and with none, and that neither
 *       rules check nor rules check-brain runs the rule
 *   RC2 rule 10's Check field says the same of list-misfits, and that rules check-brain runs firmware's own copy of it
 *   RC3 neither Check field promises a check still to come, or names a task of the team's board
 *   RC4 firmware's copies of the two entries are what node src/firmware/graph-rules.js makes from the rulebook
 *   RC6 rule 10's Enforced by field names the checks that find a value let through, not rules check
 *   RC5 graph list-misfits' own help says what the two Check fields say: rules check has no scan for either rule, and
 *       neither rules check nor rules check-brain judges element-fits-schema
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');

const { ROOT, assert, show } = S;
const { test, run } = S.makeSuite('operations: the rulebook\'s rules 7 and 10 say how they are checked');

const RULE7 = '## 7. `element-fits-schema`';
const RULE10 = '## 10. `enumerated-value-allowed`';

/** The text of the rulebook from the heading that starts with `from` up to the next heading at its level or above. */
function sectionOf(from) {
  const text = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_RULES.md'), 'utf8');
  const start = text.indexOf(from);
  assert(start >= 0, `docs/GRAPH_RULES.md has a heading starting ${show(from)}`);
  const rest = text.slice(start + from.length);
  const next = rest.search(/\n#{1,2} /);
  return next < 0 ? rest : rest.slice(0, next);
}
const checkOf = (from) => (sectionOf(from).split('\n').find((l) => l.startsWith('- **Check:**')) || '');

/** Both modes of graph list-misfits, as a Check field names them. */
function holdsBothModes(check, what) {
  assert(/`graph list-misfits`/.test(check), `${what} names graph list-misfits; got ${show(check.slice(0, 300))}`);
  assert(/a concept (is )?named/.test(check), `${what} says what list-misfits does with a concept named`);
  assert(/when none is|With none/.test(check), `${what} says what list-misfits does with no concept named`);
  assert(/every node a concept's class thread reaches/.test(check), `${what} says the read with no concept judges every node a concept's class thread reaches`);
  assert(/graph-operations-first-slice\/0078/.test(check), `${what} cites the ADR of the read over the whole graph, graph-operations-first-slice/0078`);
  assert(/dlist-watchlist\/0003/.test(check), `${what} keeps citing the ADR of the read over one concept, dlist-watchlist/0003`);
  assert(!/judges one concept's elements now/.test(check), `${what} no longer says list-misfits judges one concept's elements only`);
}

test('RC1 [AC1]: rule 7\'s Check field says what graph list-misfits does with a concept named and with none, and that neither rules check nor rules check-brain runs the rule', () => {
  const check = checkOf(RULE7);
  holdsBothModes(check, 'rule 7\'s Check field');
  assert(/firmware's own nodes in a list of their own/.test(check), 'rule 7\'s Check field says firmware\'s own nodes come in a list of their own');
  assert(/against each of those concepts that has a schema/.test(check), 'rule 7\'s Check field says the read with no concept judges against each concept that has a schema');
  assert(/or every author's/.test(check), 'rule 7\'s Check field says list-misfits judges from the owner\'s point of view or every author\'s');
  assert(/lists each node that fails any of them once, with its concepts and findings/.test(check), 'rule 7\'s Check field says each node is listed once, with its concepts and findings');
  assert(/neither `rules check` nor `rules check-brain` runs it/.test(check), `rule 7's Check field says neither rules check nor rules check-brain runs it; got ${show(check.slice(-400))}`);
});

test('RC2 [AC2]: rule 10\'s Check field says the same of list-misfits, and that rules check-brain runs firmware\'s own copy of the rule', () => {
  const check = checkOf(RULE10);
  holdsBothModes(check, 'rule 10\'s Check field');
  assert(/`rules check-brain` runs firmware's own copy of this rule over the whole graph/.test(check), `rule 10's Check field says rules check-brain runs firmware's copy of it over the whole graph; got ${show(check.slice(-400))}`);
  assert(/`rules check` doesn't run it/.test(check), 'rule 10\'s Check field says rules check doesn\'t run it');
  assert(/from the owner's point of view whatever nodes it lists/.test(check), 'rule 10\'s Check field says values are judged from the owner\'s point of view whatever nodes list-misfits lists');
});

test('RC3 [AC3]: neither Check field promises a check still to come, or names a task of the team\'s board', () => {
  for (const [from, what] of [[RULE7, 'rule 7'], [RULE10, 'rule 10']]) {
    const check = checkOf(from);
    assert(!/will run it/.test(check), `${what}'s Check field promises no run still to come; got ${show(check.match(/[^.]*will run it[^.]*/))}`);
    assert(!/not built yet, and report/.test(check), `${what}'s Check field promises no node form still to come`);
    const ids = check.match(/\b[A-Z][0-9]+\.[0-9]+(\.[a-z])?\b/g) || [];
    assert(ids.length === 0, `${what}'s Check field names no task of the team's board; got ${show(ids)}`);
  }
});

test('RC4 [AC4]: firmware\'s copies of the two entries are what node src/firmware/graph-rules.js makes from the rulebook', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'src/firmware/graph-rules.js'), '--check'], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
  assert(r.status === 0, `node src/firmware/graph-rules.js --check answers 0; got ${r.status}: ${show((r.stdout + r.stderr).slice(-600))}`);
  for (const file of ['element-fits-schema.json', 'enumerated-value-allowed.json']) {
    const element = JSON.parse(fs.readFileSync(path.join(ROOT, 'firmware/versions/v1.0.0/concepts/graph-rule/elements', file), 'utf8'));
    const text = JSON.stringify(element);
    assert(/graph-operations-first-slice\/0078/.test(text) && !/judges one concept's elements now/.test(text), `firmware's copy ${file} carries the new Check field`);
  }
});

test('RC5 [AC5]: graph list-misfits\' own help says what the two Check fields say', () => {
  const decl = fs.readFileSync(path.join(ROOT, 'src/operations/catalog/graph/list-misfits.js'), 'utf8');
  assert(/rules check has no scan for either/.test(decl), 'list-misfits\' description says rules check has no scan for either rule');
  assert(/Neither judges element-fits-schema/.test(decl), 'list-misfits\' description says neither rules check nor rules check-brain judges element-fits-schema');
  assert(/`rules check-brain` runs the firmware's rules over the whole graph, enumerated-value-allowed among them/.test(decl), 'list-misfits\' description says rules check-brain runs enumerated-value-allowed over the whole graph');
});

test('RC6 [AC7]: rule 10\'s Enforced by field says list-misfits and rules check-brain find a value two writes let through at once, and firmware\'s copy says so too', () => {
  const field = sectionOf(RULE10).split('\n').find((l) => l.startsWith('- **Enforced by:**')) || '';
  assert(/which `graph list-misfits` and `rules check-brain` find\./.test(field), `rule 10's Enforced by field names the checks that find it; got ${show(field.match(/It takes no lock[^.]*\.[^.]*\./))}`);
  assert(!/`rules check` will find/.test(field), 'rule 10\'s Enforced by field no longer says rules check will find it');
  const element = fs.readFileSync(path.join(ROOT, 'firmware/versions/v1.0.0/concepts/graph-rule/elements/enumerated-value-allowed.json'), 'utf8');
  assert(/which `graph list-misfits` and `rules check-brain` find/.test(element) && !/`rules check` will find/.test(element), 'firmware\'s copy, enumerated-value-allowed.json, carries the new sentence');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
