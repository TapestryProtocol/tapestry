'use strict';
/**
 * R2, "Every middle node is an instance of ρ" (story graph-operations-first-slice #58, ADR
 * graph-operations-first-slice/0058). In a triple (a, t, b) the middle node is t; in Neo4j it is a link's type. So R2
 * asks of each relationship type in use that an instance of ρ declares it: an element of a set on the class thread of
 * this instance's relationship type concept whose json tag's relationshipType.alias is the type, read in _rho.js as R8
 * reads it.
 *
 * It judges the whole graph. Its items are { kind: 'type', type }, one per type CALL db.relationshipTypes() lists,
 * ordered and paged in memory by the subject's text, type=<the type through encodeURIComponent>, as the walk orders
 * them (Decision 2). Like R0 and R8 it makes that text itself, and requires nothing from the old rulebook's folder.
 * For each, in this order (Decision 3):
 *   declared            nothing;
 *   json-unreadable     unjudged, when the LMDB store couldn't give some element's json, since it may declare the type;
 *   no link has it      nothing: the database can list a type whose last link was taken out;
 *   not-declared        a finding, its message giving how many links have the type, two of them at most by their ends'
 *                       tapestryKeys (an end with none by its element id, as R0 names it), and what writes the type
 *                       when the software is known to (SOFTWARE_MADE).
 * No type passes for its maker. Opens nothing at load.
 */

const NAME = 'r2';
const EXAMPLES = 2;
const WHY = "rules check-brain only reports. A link's type can't be changed, and whether to declare the type or take its links out is the owner's choice.";
/** The way on when ρ's concept isn't in the graph: no concept to declare a type in until the firmware puts it back. */
const NO_CONCEPT = Object.freeze({
  why: 'rules check-brain only reports.',
  wayOn: "Run lifecycle seed-firmware. A plain run makes the relationship type concept's header and any of its type nodes again, with their links, when they are gone. A type node edited since the install comes back as its file says with --take naming it, where a plain run keeps it as it is; a membership taken out since comes back with --takeAll (it also rewrites every firmware node edited since). Then check again.",
});

const rho = require('./_rho');

/**
 * The types the software writes and firmware v1.0.0 doesn't declare, and what writes each (ADR 0058 Context 4). The
 * firmware written for the new rules declares the first eleven; the last three are declared in the graph (ADR
 * node-reduction-verdict/0002).
 */
const SOFTWARE_MADE = Object.freeze({
  INHERITS_FROM: 'import nostr, from a b tag',
  FOLLOWS: 'the trust pipeline, from follow lists',
  MUTES: 'the trust pipeline, from mute lists',
  REPORTS: 'the trust pipeline, from reports',
  TAGS: 'the tagging-edges pass',
  PROVIDED_THE_TEMPLATE_FOR: 'graph copy-node',
  IMPORT: 'graph merge-nodes',
  SUPERCEDES: 'graph merge-nodes',
  SPECIFIC_INSTANCE: "each customer's cards",
  WOT_METRICS_CARDS: "each customer's cards",
  SERVES: "the second brain's goals",
  IS_ATOMIZED_INTO: 'graph create-atoms',
  IS_AN_ATOM_OF: 'graph create-atoms',
  HAS_TAPESTRY_VALUE: 'graph create-atoms',
});

const wholeGraph = (scope) => !!scope && scope.kind === 'graph';
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** A relationship type as Cypher names it: in backticks, each backtick in it written twice. */
const quoted = (type) => `\`${String(type).replace(/`/g, '``')}\``;

/** A type's subject text, as the walk writes a subject of one part: type=<the type through encodeURIComponent>. */
const textOf = (type) => `type=${encodeURIComponent(type)}`;

/**
 * `types`, each once, in the order of their subjects' text and cut to `page`: past `page.after`, from it when inclusive,
 * at most `page.limit`; all of them with no page. Cypher's order of names isn't the order of their encoded text
 * (BACK`TICK, written %60, comes before BACK_TICK), so the order is made here, as R0 and R8 make theirs; the walk
 * refuses a scan whose subjects don't rise.
 */
function pagedTypes(types, page) {
  const limit = page === undefined || page === null ? null : page.limit;
  if (limit !== null && (!Number.isInteger(limit) || limit < 1)) throw new Error(`a scan's page must be { after, limit, inclusive }, the limit a whole number from 1; got ${JSON.stringify(page)}`);
  const after = page && typeof page.after === 'string' ? page.after : null;
  const inclusive = !!(page && page.inclusive === true);
  const byText = new Map();
  for (const type of types) if (typeof type === 'string' && type) byText.set(textOf(type), type);
  const texts = [...byText.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).filter((t) => after === null || (inclusive ? t >= after : t > after));
  return (limit === null ? texts : texts.slice(0, limit)).map((text) => ({ kind: 'type', type: byText.get(text) }));
}

/** A link's end: its tapestryKey, or, with none, the node by its element id, as R0 names a node with no key. */
const endOf = (key, id) => (typeof key === 'string' && key && key !== '{}' ? key : `the node with element id ${id}`);

/** How many links have `type`, and two of them at most → { count, examples: [{ from, to }] }. */
async function linksOf(read, type) {
  const counted = await read(`MATCH ()-[r:${quoted(type)}]->() RETURN count(r) AS count`, {});
  const count = counted.length ? Number(counted[0].count) || 0 : 0;
  if (!count) return { count, examples: [] };
  const rows = await read(
    `MATCH (a)-[r:${quoted(type)}]->(b) RETURN a.tapestryKey AS fromKey, elementId(a) AS fromId, b.tapestryKey AS toKey, elementId(b) AS toId LIMIT ${EXAMPLES}`,
    {},
  );
  return { count, examples: rows.map((r) => ({ from: endOf(r.fromKey, r.fromId), to: endOf(r.toKey, r.toId) })) };
}

function messageOf(type, handle, found, { count, examples }) {
  const links = `${count.toLocaleString('en-US')} ${count === 1 ? 'link has' : 'links have'} the type ${type}`;
  const why = found
    ? `no element of a set on the class thread of the relationship type concept ${handle} declares it, so it isn't an instance of ρ`
    : `this graph declares no type, since its relationship type concept, ${handle}, isn't in the graph`;
  const maker = has(SOFTWARE_MADE, type) ? ` The software writes it: ${SOFTWARE_MADE[type]}.` : '';
  const shown = examples.map((e) => `${e.from} to ${e.to}`).join('; ');
  return `${links}, and ${why}.${maker} ${examples.length === 1 ? 'A link' : 'Links'} of it: ${shown}.`;
}

const self = {
  name: NAME,

  /** The address of this instance's relationship type concept, or null; a suite may replace it. */
  handle() {
    return rho.handle();
  },

  subjectOf(item) {
    return { kind: 'type', key: item.type };
  },

  async scan(read, scope, page) {
    if (!wholeGraph(scope)) throw new Error(`${NAME} judges the whole graph only`);
    const rows = await read('CALL db.relationshipTypes() YIELD relationshipType AS key RETURN key', {});
    return pagedTypes(rows.map((r) => r.key), page);
  },

  async violations(items, read) {
    const out = [];
    if (!items.length) return out;
    const handle = self.handle();
    if (!handle) return items.map((item) => ({ item, unjudged: true, code: 'no-address' }));
    const got = await rho.declared(read, handle);
    for (const item of items) {
      if (got.aliases.has(item.type)) continue;
      // An element whose json couldn't be read may be the one that declares the type.
      if (got.unreadable) { out.push({ item, unjudged: true, code: 'json-unreadable' }); continue; }
      const links = await linksOf(read, item.type);
      if (!links.count) continue;
      out.push({
        item,
        code: 'not-declared',
        message: messageOf(item.type, handle, got.found, links),
        choice: got.found ? {
          why: WHY,
          wayOn: `Declare ${item.type} as an element of a set of the relationship type concept (${handle}), with relationshipType.alias ${item.type} in its json, and its links stand; or take its links out.`,
        } : NO_CONCEPT,
      });
    }
    return out;
  },

  async canRun(read, scope) {
    return rho.cannotRun(scope, self.handle());
  },
};

module.exports = self;
module.exports.SOFTWARE_MADE = SOFTWARE_MADE;
