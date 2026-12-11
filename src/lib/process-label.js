'use strict';
/**
 * A running process's label (ADR security-auth-exposure/0008 Decision 7). processLabel(args) reads a process's
 * arguments only to pick one label from a closed list, and drops them: an answer, a snapshot or a log line holds the
 * label, never the arguments.
 *
 *   'cypher-shell'       the program is cypher-shell
 *   'neo4j'              the program is neo4j, or a JVM running Neo4j
 *   'strfry'             the program is strfry
 *   'brainstorm script'  an interpreter (node, bash, sh, python) running a file of the Brainstorm install
 *   'other'              anything else
 *
 * args is the argument list (program first); a string is split on white space.
 */

const LABELS = Object.freeze(['cypher-shell', 'neo4j', 'strfry', 'brainstorm script', 'other']);
const INTERPRETERS = new Set(['node', 'nodejs', 'bash', 'sh', 'dash', 'zsh', 'python', 'python3']);

const baseName = (s) => String(s).split('/').pop();

function processLabel(args) {
  const list = Array.isArray(args) ? args.map((a) => String(a)) : String(args || '').trim().split(/\s+/).filter(Boolean);
  if (list.length === 0) return 'other';
  const program = baseName(list[0]);
  if (program === 'cypher-shell') return 'cypher-shell';
  if (program === 'strfry') return 'strfry';
  if (program === 'neo4j') return 'neo4j';
  if (program === 'java' && list.slice(1).some((a) => /(^|[/.])neo4j([/.]|$)|org\.neo4j\./i.test(a))) return 'neo4j';
  if (INTERPRETERS.has(program) && list.slice(1).some((a) => a.startsWith('/') && /\/brainstorm\//.test(a))) return 'brainstorm script';
  return 'other';
}

module.exports = { processLabel, LABELS };
