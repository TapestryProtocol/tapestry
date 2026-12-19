'use strict';
/**
 * Firmware v2 in the graph: how lifecycle seed-warp writes a warp and its wefts, and how they are read back.
 *
 *   write(tx, target, { sums, at })   every node with its tags, then every link; throws when a count is off. sums is a Map
 *                                     from a weft's name, or null for the warp, to its file's sha256
 *   readFiles(read)                   the files, the warp first: [{ weft, nodes: Map number → contents, triples, marks }],
 *                                     weft null or { name, warp }, marks the sums its nodes carry; null with no warp there
 *   held(read)                        how many nodes the graph holds, and some of their labels
 *
 * Each node and link seed-warp writes is marked with the sha256 of the file it came from: `warp` for the warp's, and
 * `weft` for a weft's. The mark is how the app tells what was seeded from the instance's own
 * (src/lib/installedFirmware.js), and how export-warp finds them.
 */

const { CONTENTS } = require('../../../firmware/v2/target');
const { tagRows } = require('../graph/_eventless');
const { keyNode } = require('../../../lib/tapestry-key-cypher');

const PLAIN = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
const plain = (x) => { if (!PLAIN.test(x)) throw new Error(`${JSON.stringify(x)} is not a plain name`); return x; };

async function held(read) {
  const [row] = await read('MATCH (n) WITH labels(n) AS labels RETURN count(*) AS n, collect(DISTINCT labels)[..5] AS labels', {});
  return { count: Number(row.n), labels: row.labels };
}

const markOf = (weft) => (weft ? 'weft' : 'warp');

async function write(tx, target, { sums, at }) {
  const createdAt = Math.floor(Date.parse(at) / 1000);
  const group = (items, by) => {
    const m = new Map();
    for (const x of items) m.set(by(x), [...(m.get(by(x)) || []), x]);
    return m;
  };
  const done = (what, rows, wanted) => {
    const n = rows.length ? Number(rows[0].n) : 0;
    if (n !== wanted) throw new Error(`${what}: ${n} written, not ${wanted}`);
  };
  // Labels and types go into the statement's text, so each is checked as a plain name first.
  for (const [labels, nodes] of group(target.nodes, (n) => n.labels.map(plain).join(':'))) {
    const rows = nodes.map((n) => ({ ...n.contents, uuid: n.uuid, kind: n.kind, tapestryKey: n.key, tapestryValue: n.contents.name, pubkey: n.uuid.split(':')[1], created_at: createdAt, [markOf(n.weft)]: sums.get(n.weft) }));
    const { rows: out } = await tx.run(
      `UNWIND $rows AS row CREATE (n:${labels}:TapestryNode) SET n = row
       ${keyNode('n')}
       RETURN count(n) AS n`, { rows },
    );
    done(labels, out, nodes.length);
  }
  const tags = target.nodes.flatMap((n) => tagRows(n.uuid, n.tags).map((t) => ({ ...t, key: n.key })));
  const { rows: tagged } = await tx.run(
    `UNWIND $tags AS t
     MATCH (n:TapestryNode {tapestryKey: t.key})
     CREATE (n)-[:HAS_TAG]->(tn:NostrEventTag {uuid: t.uuid, type: t.type, value: t.value})
     SET tn.value1 = t.value1, tn.value2 = t.value2
     ${keyNode('tn')}
     RETURN count(tn) AS n`, { tags },
  );
  done('tags', tagged, tags.length);
  for (const [said, links] of group(target.links, (l) => `${plain(l.type)} ${l.weft || ''}`)) {
    const [type] = said.split(' ');
    const { rows: out } = await tx.run(
      `UNWIND $links AS l
       MATCH (a:TapestryNode {tapestryKey: l.from}) MATCH (b:TapestryNode {tapestryKey: l.to})
       CREATE (a)-[r:${type} {${markOf(links[0].weft)}: $sum}]->(b) RETURN count(r) AS n`, { links, sum: sums.get(links[0].weft) },
    );
    done(type, out, links.length);
  }
}

/** "99004" → [null, 99004]; "brainstorm#100000" → ['brainstorm', 100000]. */
function partsOf(key) {
  const at = key.lastIndexOf('#');
  return at < 0 ? [null, Number(key)] : [key.slice(0, at), Number(key.slice(at + 1))];
}

async function readFiles(read) {
  const rows = await read('MATCH (n:TapestryNode) WHERE n.warp IS NOT NULL OR n.weft IS NOT NULL RETURN n.tapestryKey AS key, n.warp AS warp, n.weft AS weft, properties(n) AS p', {});
  if (!rows.some((r) => r.warp)) return null;
  const links = await read('MATCH (a:TapestryNode)-[r]->(b:TapestryNode) WHERE r.warp IS NOT NULL OR r.weft IS NOT NULL RETURN a.tapestryKey AS a, type(r) AS type, b.tapestryKey AS b, r.weft AS weft', {});
  const files = new Map(); // the weft's name, or null for the warp → its file
  const fileOf = (name) => {
    if (!files.has(name)) files.set(name, { weft: name, nodes: new Map(), triples: [], marks: new Set() });
    return files.get(name);
  };
  fileOf(null);
  const numberOf = new Map();
  const weftOfSum = new Map();
  for (const r of rows) {
    const [name, number] = partsOf(r.key);
    const contents = Object.fromEntries(CONTENTS.filter((k) => r.p[k] !== undefined && r.p[k] !== null).map((k) => [k, r.p[k]]));
    const file = fileOf(name);
    file.nodes.set(number, contents);
    file.marks.add(r.weft || r.warp);
    if (r.weft) weftOfSum.set(r.weft, name);
    if (contents.alias) numberOf.set(contents.alias, number);
  }
  for (const l of links) {
    const name = l.weft ? weftOfSum.get(l.weft) : null;
    // A type no seeded node declares any more is 0, so the file no longer has its hash.
    if (name !== undefined) fileOf(name).triples.push([partsOf(l.a)[1], numberOf.get(l.type) || 0, partsOf(l.b)[1]]);
  }
  const warp = files.get(null);
  const on = [...warp.marks][0];
  const order = (a, b) => (a.weft === null ? -1 : b.weft === null ? 1 : a.weft < b.weft ? -1 : 1);
  return [...files.values()].sort(order).map((f) => ({ ...f, weft: f.weft === null ? null : { name: f.weft, warp: on }, marks: [...f.marks] }));
}

module.exports = { held, write, readFiles };
