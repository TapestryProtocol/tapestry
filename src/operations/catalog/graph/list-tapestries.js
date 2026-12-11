'use strict';
/**
 * graph list-tapestries: the tapestries of this instance, the elements of its firmware concept tapestry, and on request
 * only those whose own list names a node (catalog §1; story tapestry-explorer-read #3; ADR tapestry-explorer-read/0003
 * Decision 4). A read: it opens no write transaction and writes nothing. Its paging, its point of view and the shape of
 * each row are the read conventions of src/operations/reads.js.
 *
 * The rows are the elements _walk.js's walk reaches from the header at firmware's address for tapestry, judged by the
 * point of view as graph list-elements judges elements. With `lists`, a tapestry is a row when its JSON's graph.nodes
 * holds an entry whose uuid is the node's address, read as export reads a graph's list: export/_scope.js's jsonOf and
 * listed. A tapestry whose JSON it cannot read lists nothing, and counts in `unread`.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { refusal } = require('../../refusal');
const { KEY_PATTERN } = require('./_nodes');
const { types, countElements, pageOf } = require('./_walk');
const { firmwareUuid } = require('./_concepts');
// One list read one way: export's reading of a graph's list (ADR 0003 Decision 4).
const { jsonOf, listed } = require('../export/_scope');

const READ = 'graph list-tapestries';
const KEY = new RegExp(KEY_PATTERN);
/** The walk's chunk with lists: the tapestries read at a time to find those that list the node. */
const CHUNK = 200;

const UNKNOWN_NODE = Object.freeze({ code: 'unknown-node', status: 404, when: 'A lists that names no node of the graph (a change entry is not one)' });

const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

module.exports = {
  group: 'graph',
  name: 'list-tapestries',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "The tapestries of this instance's concept tapestry, and on request only those whose list names a node",
  description: [
    "The tapestries: every element of the instance's firmware concept tapestry (the concept header at the address firmware gives tapestry), through its class thread, each once. A tapestry wired under another author's concept of tapestries is not one here. With no such header, the answer is empty.",
    "With `lists`, a node's tapestryKey, only the tapestries whose own list names the node: the JSON of the tapestry's json tag, whose graph.nodes holds an entry whose uuid is the node's address, read as graph export reads a graph's list. A bare string in graph.nodes, and graph.imports, list nothing. A node with no address is listed by no tapestry. A tapestry whose JSON it cannot read, with no json tag or JSON that does not parse, is judged listing nothing, and the answer counts it in `unread`; without `lists` no JSON is read, and `unread` is 0.",
    "Read from a point of view: the owner's by default. A tapestry counts when it has no author, when its author is the instance's assistant or its owner, or when the owner's web of trust scores its author above the verified cutoff (GrapeRank's influence, above VERIFIED_FOLLOWERS_INFLUENCE_CUTOFF). `pov=everyone` counts every author's claims. `kept` and `leftOut` count the tapestries the walk reaches, with or without `lists`.",
    "`tapestries` holds the page, each tapestry as { tapestryKey, name, address, author, own }, up to `limit` a page in tapestryKey order. Pass the answer's `cursor` to get the next page; it is null on the last. A cursor works only with the `lists` and the `pov` that gave it.",
  ].join('\n\n'),
  inputs: {
    lists: { schema: { type: 'string', pattern: KEY_PATTERN }, description: "A node's tapestryKey: only the tapestries whose list names it" },
    pov: R.POV_INPUT,
    limit: R.LIMIT_INPUT,
    cursor: R.CURSOR_INPUT,
  },
  result: {
    description: 'A page of the tapestries in tapestryKey order, the node they list when asked, the point of view and what it kept and left out, how many could not be read, and the cursor for the next page (null on the last)',
    schema: {
      type: 'object',
      required: ['lists', 'pov', 'kept', 'leftOut', 'unread', 'tapestries', 'cursor'],
      properties: {
        lists: { type: 'string', nullable: true, description: 'The node whose tapestries were listed; null without lists' },
        pov: R.POV,
        kept: { type: 'integer', minimum: 0, description: 'How many tapestries the point of view kept, of every tapestry the walk reaches' },
        leftOut: { type: 'integer', minimum: 0, description: 'How many it left out' },
        unread: { type: 'integer', minimum: 0, description: 'With lists: how many kept tapestries have JSON it cannot read, so list nothing; 0 without lists' },
        tapestries: { type: 'array', items: R.NODE, description: 'This page of the tapestries, in tapestryKey order' },
        cursor: { type: 'string', nullable: true, description: 'Pass it as cursor for the next page; null on the last' },
      },
    },
  },
  refusals: [UNKNOWN_NODE, R.UNKNOWN_POV, R.INVALID_CURSOR],

  async run(inputs) {
    const lists = inputs.lists || null;
    const limit = inputs.limit;
    if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-tapestries' limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const scope = R.scopeOf([lists, pov.name]);
    const after = inputs.cursor ? R.decodeCursor(READ, scope, inputs.cursor, (p) => typeof p === 'string' && KEY.test(p)) : null;
    const answer = (kept, leftOut, unread, tapestries, cursor) => ({
      lists,
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      kept,
      leftOut,
      unread,
      tapestries,
      cursor,
    });

    let address = null;
    if (lists) {
      const found = await read(
        `MATCH (n:TapestryNode {tapestryKey: $key})
         WHERE NOT n:GraphChange
         RETURN n.uuid AS uuid`,
        { key: lists },
      );
      if (!found.length) throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${lists}, which lists names.`, { input: 'lists' });
      address = typeof found[0].uuid === 'string' && found[0].uuid ? found[0].uuid : null;
    }

    const uuid = firmwareUuid('tapestry');
    const header = uuid ? await read(
      `MATCH (h:TapestryNode {uuid: $uuid})
       WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL AND h.tapestryKey <> '{}'
       RETURN h.tapestryKey AS key
       ORDER BY key
       LIMIT 1`,
      { uuid },
    ) : [];
    if (!header.length) return answer(0, 0, 0, [], null);

    const T = types();
    const walk = { fromConcept: true, direct: false };
    const params = { key: header[0].key, ...R.trustParams(pov) };
    const { seen, kept } = await countElements(read, T, walk, params);
    const leftOut = Math.max(0, seen - kept);

    if (!lists) {
      const rows = await read(pageOf(T, walk, limit + 1), { ...params, after });
      const page = R.pageOf(rows, limit, (last) => R.encodeCursor(READ, scope, last.tapestryKey));
      return answer(kept, leftOut, 0, page.items.map((r) => R.nodeOf(r, pov.own)), page.cursor);
    }

    // With lists: every tapestry the point of view keeps, in chunks, so unread counts the whole list on every page.
    const all = [];
    for (let from = null; ;) {
      const rows = await read(pageOf(T, walk, CHUNK), { ...params, after: from });
      all.push(...rows);
      if (rows.length < CHUNK) break;
      from = rows[rows.length - 1].tapestryKey;
    }
    const json = await jsonOf(read, all.map((r) => r.tapestryKey));
    let unread = 0;
    const listing = [];
    for (const r of all) {
      const j = json.get(r.tapestryKey);
      if (!j) { unread += 1; continue; }
      if (address && listed(isObject(j.graph) ? j.graph.nodes : null).includes(address)) listing.push(r);
    }
    const rest = after ? listing.filter((r) => r.tapestryKey > after) : listing;
    const page = R.pageOf(rest, limit, (last) => R.encodeCursor(READ, scope, last.tapestryKey));
    return answer(kept, leftOut, unread, page.items.map((r) => R.nodeOf(r, pov.own)), page.cursor);
  },
};
