'use strict';
/**
 * R0, "Every node has one identifier" (story graph-operations-first-slice #57, ADR graph-operations-first-slice/0057
 * Decision 4). Today a node's identifier is its tapestryKey, and the database holds each key to one node through a
 * uniqueness rule on TapestryNode.tapestryKey, which lifecycle migrate's tapestry-keys makes (src/lib/tapestry-key-cypher.js).
 *
 * It judges the whole graph, and three kinds of item, each its own subject, in this order of their text:
 *   { kind: 'constraint' }               constraint=TapestryNode.tapestryKey: the uniqueness rule is in place, whatever
 *                                        its name (no-key-rule if not)
 *   { kind: 'element-id', id, labels }   element-id=<id>: a node whose tapestryKey is missing, '' or '{}', by Neo4j's
 *                                        elementId, since it has no key to name it by; each is a finding (no-key)
 *   { kind: 'graph' }                    graph=graph: the graph holds a node (no-node if not, as the firmware's engine
 *                                        has it for a graph with no node)
 * Opens nothing at load.
 */

const NAME = 'r0';
const CONSTRAINT = 'TapestryNode.tapestryKey';
const TEXT = Object.freeze({ constraint: `constraint=${CONSTRAINT}`, graph: 'graph=graph' });
const NODE_PREFIX = 'element-id=';
const WAY_ON = 'Run lifecycle migrate --migration tapestry-keys: it gives every node a key and the label TapestryNode, then makes the uniqueness rule tapestry_key.';
const CHOICE = Object.freeze({ why: 'rules check-brain only reports.', wayOn: WAY_ON });

const wholeGraph = (scope) => !!scope && scope.kind === 'graph';
const same = (list, one) => Array.isArray(list) && list.length === 1 && list[0] === one;

function subjectOf(item) {
  if (item.kind === 'element-id') return { kind: 'element-id', key: item.id };
  if (item.kind === 'constraint') return { kind: 'constraint', key: CONSTRAINT };
  return { kind: 'graph', key: 'graph' };
}

/**
 * The items past `page.after` (from it when inclusive), at most `page.limit`; all of them with no page. The nodes with no
 * key are read in the order of their subject's text: an elementId holds digits, letters, '-' and ':', and only ':'
 * changes under encodeURIComponent, so the read orders by the id with ':' written '%3A'.
 */
async function scan(read, scope, page) {
  if (!wholeGraph(scope)) throw new Error(`${NAME} judges the whole graph only`);
  const limit = page === undefined || page === null ? null : page.limit;
  if (limit !== null && (!Number.isInteger(limit) || limit < 1)) throw new Error(`a scan's page must be { after, limit, inclusive }, the limit a whole number from 1; got ${JSON.stringify(page)}`);
  const after = page && typeof page.after === 'string' ? page.after : null;
  const inclusive = !!(page && page.inclusive === true);
  const past = (text) => after === null || (inclusive ? text >= after : text > after);
  const out = [];
  const room = () => (limit === null ? Infinity : limit - out.length);

  if (past(TEXT.constraint)) out.push({ kind: 'constraint' });
  let nodesDone = true;
  if (room() > 0 && (after === null || after < NODE_PREFIX || after.startsWith(NODE_PREFIX))) {
    const from = after !== null && after.startsWith(NODE_PREFIX) ? after.slice(NODE_PREFIX.length) : '';
    const op = from && inclusive ? '>=' : '>';
    const size = room();
    const rows = await read(
      `MATCH (n) WHERE coalesce(n.tapestryKey, '') IN ['', '{}']
       WITH n, replace(elementId(n), ':', '%3A') AS key
       WHERE key ${op} $after
       RETURN elementId(n) AS id, labels(n) AS labels, key ORDER BY key${size === Infinity ? '' : ` LIMIT ${size}`}`,
      { after: from },
    );
    for (const r of rows) {
      if (encodeURIComponent(r.id) !== r.key) throw new Error(`${NAME}: the elementId ${JSON.stringify(r.id)} holds more than ':' that a subject's text encodes, so its order can't be read`);
      out.push({ kind: 'element-id', id: r.id, labels: Array.isArray(r.labels) ? r.labels : [] });
    }
    nodesDone = rows.length < size;
  }
  if (nodesDone && room() > 0 && past(TEXT.graph)) out.push({ kind: 'graph' });
  return out;
}

/** Whether a row of SHOW CONSTRAINTS holds each TapestryNode's tapestryKey to one node. */
const holdsKeys = (row) => !!row
  && (row.entityType === undefined || row.entityType === null || row.entityType === 'NODE')
  && (/UNIQUENESS$/.test(String(row.type)) || row.type === 'NODE_KEY')
  && same(row.labelsOrTypes, 'TapestryNode') && same(row.properties, 'tapestryKey');

async function violations(items, read) {
  const out = [];
  for (const item of items) {
    if (item.kind === 'constraint') {
      const rows = await read('SHOW CONSTRAINTS YIELD name, type, entityType, labelsOrTypes, properties RETURN name, type, entityType, labelsOrTypes, properties');
      if (!rows.some(holdsKeys)) {
        out.push({ item, code: 'no-key-rule', message: 'No uniqueness rule holds each tapestryKey of a TapestryNode to one node, so the database would take a second node with a key already in use.', choice: CHOICE });
      }
    } else if (item.kind === 'element-id') {
      out.push({ item, code: 'no-key', message: `The node with element id ${item.id} (labels: ${item.labels.join(', ') || 'none'}) has no tapestryKey, so it has no identifier.`, choice: CHOICE });
    } else {
      const rows = await read('MATCH (n) WITH n LIMIT 1 RETURN count(n) AS nodes');
      if (!(rows.length && Number(rows[0].nodes) > 0)) {
        out.push({ item, code: 'no-node', message: 'The graph holds no node.', choice: { why: CHOICE.why, wayOn: 'Install the firmware: lifecycle seed-firmware.' } });
      }
    }
  }
  return out;
}

async function canRun(read, scope) {
  return wholeGraph(scope) ? null : 'it judges the whole graph, so it runs only with scope graph';
}

module.exports = { name: NAME, scan, violations, subjectOf, canRun, holdsKeys };
