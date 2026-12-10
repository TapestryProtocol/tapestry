'use strict';
/**
 * The constraints and indexes (ADR graph-operations-first-slice/0071, story 71 AC7).
 *
 * The statements are read from CYPHER_COMMAND in setup/neo4jConstraintsAndIndexes.sh each time `up` runs, so the
 * container and a run from a checkout make one schema from one list. Each runs alone through the session given, and
 * then SHOW CONSTRAINTS and SHOW INDEXES must hold every name that ran.
 */

const path = require('path');

const SETUP_SCRIPT = path.join(__dirname, '..', '..', 'setup', 'neo4jConstraintsAndIndexes.sh');

const SHAPE = /^CREATE (CONSTRAINT|INDEX) ([A-Za-z_][A-Za-z0-9_]*) IF NOT EXISTS FOR /;

/** The statements of the script's CYPHER_COMMAND, in order, each without its `;`. */
function readStatements(scriptText) {
  const m = /^CYPHER_COMMAND="([^"]*)"/m.exec(String(scriptText));
  if (!m) throw new Error('setup/neo4jConstraintsAndIndexes.sh holds no CYPHER_COMMAND="…"');
  return m[1].split(';').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

/** { constraints, indexes }: the names the statements make. Throws on a statement of another shape. */
function statementNames(statements) {
  const out = { constraints: [], indexes: [] };
  for (const s of statements) {
    const m = SHAPE.exec(s);
    if (!m) throw new Error(`a schema statement is not CREATE CONSTRAINT|INDEX <name> IF NOT EXISTS: ${s.slice(0, 60)}`);
    (m[1] === 'CONSTRAINT' ? out.constraints : out.indexes).push(m[2]);
  }
  return out;
}

/**
 * Run each statement through `db` ({ run(cypher) -> rows }), then check every name is there. Throws naming the
 * names missing.
 */
async function applySchema(db, statements) {
  const { constraints, indexes } = statementNames(statements);
  for (const s of statements) await db.run(s);
  const haveConstraints = new Set((await db.run('SHOW CONSTRAINTS YIELD name RETURN name')).map((r) => r.name));
  const haveIndexes = new Set((await db.run('SHOW INDEXES YIELD name RETURN name')).map((r) => r.name));
  const missing = [
    ...constraints.filter((n) => !haveConstraints.has(n)),
    ...indexes.filter((n) => !haveIndexes.has(n)),
  ];
  if (missing.length) throw new Error(`Neo4j lacks ${missing.join(', ')} after the schema statements ran`);
  return { constraints: constraints.length, indexes: indexes.length };
}

module.exports = { SETUP_SCRIPT, readStatements, statementNames, applySchema };
