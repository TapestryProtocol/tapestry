'use strict';
/**
 * The firmware's rules, R0 to R11, and the three entries of the old rulebook kept beside them on 7 December 2026: the
 * fixed list rules check-brain runs (story graph-operations-first-slice #57, ADR graph-operations-first-slice/0057).
 * R0, R1 (story #59, ADR graph-operations-first-slice/0059), R2 (story #58, ADR graph-operations-first-slice/0058) and
 * R8 are built, R3, R5 and R6 (story #61, ADR graph-operations-first-slice/0061, which share _thread.js), R4, R7 and R9
 * (story #62, ADR graph-operations-first-slice/0062, which share _sorts.js), and the three kept entries,
 * enumerated-value-allowed and word-types-hold-concept-keys (story #60, ADR graph-operations-first-slice/0060) and
 * tapestry-link-names-a-node (story #63, ADR graph-operations-first-slice/0063). R10 and R11 aren't built.
 *
 * The list is in the order a check goes through it. Each entry is frozen:
 *   id        'graph-rule/R0' … 'graph-rule/R11', then 'graph-rule/<name>' for each kept entry
 *   name      lower case, as a finding's id holds it: 'r0' … 'r11', or the kept entry's name
 *   says      the rule, as the firmware states it
 *   rule      what catalog/rules/_rules.js's walk runs ({ name, scan, violations, subjectOf, whole?, countLeftOut? }), or null while
 *             no scan is built
 *   canRun(read, scope)  null when the rule can run over `scope`, else why not, in words, or { why, reason } for a
 *             gate the firmware's engine has, such as R9's no-set-concept (ADR 0062 Decision 5)
 *
 * This folder is not src/operations/rules/. That folder's loader, the firmware's graph-rule items
 * (src/firmware/graph-rules.js) and lifecycle seed-firmware read only it, so nothing here joins the old rulebook, its
 * guards or an install (ADR 0057 Decision 1). Loading opens nothing: a rule requires what it reads when it runs. One
 * file here, word-types-hold-concept-keys.js, requires one rule of the old rulebook, that rule, when it runs (ADR 0060
 * Decision 1); taking the old rulebook out moves that rule's file into this folder.
 */

const { refusal } = require('../refusal');

const R0 = require('./r0');
const R1 = require('./r1');
const R2 = require('./r2');
const R3 = require('./r3');
const R4 = require('./r4');
const R5 = require('./r5');
const R6 = require('./r6');
const R7 = require('./r7');
const R8 = require('./r8');
const R9 = require('./r9');
const TAPESTRY_LINK_NAMES_A_NODE = require('./tapestry-link-names-a-node');
const ENUMERATED_VALUE_ALLOWED = require('./enumerated-value-allowed');
const WORD_TYPES_HOLD_CONCEPT_KEYS = require('./word-types-hold-concept-keys');

const BUILT = Object.freeze({
  R0, R1, R2, R3, R4, R5, R6, R7, R8, R9,
  'tapestry-link-names-a-node': TAPESTRY_LINK_NAMES_A_NODE,
  'enumerated-value-allowed': ENUMERATED_VALUE_ALLOWED,
  'word-types-hold-concept-keys': WORD_TYPES_HOLD_CONCEPT_KEYS,
});

const FIRMWARE = [
  ['R0', 'Every node has one identifier.'],
  ['R1', 'Every node is an instance of some node.'],
  ['R2', 'Every middle node is an instance of ρ.'],
  ['R3', 'Every node with an instance is an instance of κ.'],
  ['R4', 'No node is of two sorts.'],
  ['R5', 'Every concept has exactly one superset.'],
  ['R6', 'Every ε and π triple starts at a set.'],
  ['R7', 'Every concept is validated by one intension.'],
  ['R8', 'π is an instance of ρ.'],
  ['R9', 'Every set is an instance of τ.'],
  ['R10', 'A node is an instance of ω exactly when the intension of each other concept it is an instance of is a JSON schema.'],
  ['R11', 'Every enumeration runs from a set to a property.'],
];
const KEPT = [
  ['tapestry-link-names-a-node', 'Every tapestry: link in a node\'s text names a node in this graph.'],
  ['enumerated-value-allowed', 'Each value of an enumerated property names an element of the set that enumerates it.'],
  ['word-types-hold-concept-keys', 'A node\'s wordTypes hold the key of each concept whose class thread reaches it.'],
];

const notBuilt = async () => null;
const entry = (id, name, says, rule) => Object.freeze({
  id: `graph-rule/${id}`,
  name,
  says,
  rule: rule || null,
  canRun: rule ? (read, scope) => rule.canRun(read, scope) : notBuilt,
});

const RULES = Object.freeze([
  ...FIRMWARE.map(([id, says]) => entry(id, id.toLowerCase(), says, BUILT[id])),
  ...KEPT.map(([name, says]) => entry(name, name, says, BUILT[name])),
]);

const UNKNOWN_RULE = Object.freeze({ code: 'unknown-rule', status: 400, when: 'A rule that is none of the 15 rules check-brain knows: r0 to r11, tapestry-link-names-a-node, enumerated-value-allowed and word-types-hold-concept-keys; the refusal names it and them' });

/** The entries `names` names, in the list's order; every entry when names is left out; or unknown-rule. */
function named(names, input = 'rules') {
  if (names === undefined || names === null) return [...RULES];
  for (const name of names) {
    if (!RULES.some((r) => r.name === name)) {
      throw refusal(UNKNOWN_RULE.code, `There is no rule ${JSON.stringify(name)} here. The rules are ${RULES.map((r) => r.name).join(', ')}. Nothing changed.`, { input });
    }
  }
  return RULES.filter((r) => names.includes(r.name));
}

module.exports = { RULES, UNKNOWN_RULE, named };
