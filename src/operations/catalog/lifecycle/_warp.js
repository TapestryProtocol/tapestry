'use strict';
/**
 * Firmware v2 in the graph: how lifecycle seed-warp writes a warp and its wefts, how load-weft adds a weft, and how they
 * are read back.
 *
 *   write(tx, target, { sums, at })   every node with its tags, then every link; throws when a count is off. sums is a Map
 *                                     from a weft's name, or null for the warp, to its file's sha256
 *   retire(tx, { marks, links, sums })  what the loaded wefts no longer hold: marks, a Map from the key of each node a loaded weft
 *                                     marks retired to that weft and its version ("dogs 2"), or the weft alone when the version isn't known, is what `retired` comes to
 *                                     hold on the nodes there, unless an older version retired one, and on no other; links, [{ from, type, to }] by key, are taken out
 *                                     where a file with one of sums wrote them; throws when a count is off
 *   refresh(tx, changes)              what a newer version says of nodes here already (_renew.js's changes), written
 *   readFiles(read)                   the files, the warp first: [{ weft, nodes: Map number → contents, triples, marks }],
 *                                     weft null or its header, marks the sum of the version loaded last, or the warp's
 *                                     nodes' sums; null with no warp there
 *   recordWeft(tx, weft, entry)       the change entry of a weft's load, which keeps the file: { name, version, sha256, text,
 *                                     textFile (its text file, or null), nodes, was, change, more }, was the version before it or null, change 'weft-loaded' unless given,
 *                                     more the changes beside it, such as what was retired; entry { at,
 *                                     caller, operation }. export-local keeps each version of local the same way
 *   loadedWefts(read)                 each weft loaded, at its latest version, in the order first loaded: [{ name,
 *                                     version, sha256, text, textFile, at }]
 *   recordTapestry(tx, t, entry)     the change entry of a tapestry's export, which keeps its file: t as recordWeft's, and
 *                                     tapestry, its node's key. No weft is loaded by it: its nodes are local's
 *   tapestryWefts(read)               Map(a tapestry's key → its last export: { tapestry, name, version, sha256, text, textFile, at })
 *   warpOf(read)                      the sha256 of the warp the graph was seeded from, or null
 *   countByWeft(read, { retired })    Map(weft's name, or null for the warp → how many of its nodes the graph holds), with
 *                                     retired only those marked so
 *   fileNow(read, name, loaded)       one file as the graph holds it now, the warp's for a null name: { nodes, triples,
 *                                     leftOut }, with the links made here since it was loaded (lifecycle export-weft)
 *   linksOf(read, name, loaded)       that file's links, each as its three keys, or local's: { links, leftOut, nameless }
 *   partsOf(key)                      a key's weft, or null, and its number
 *   held(read)                        how many nodes the graph holds, its counters apart, and some of their labels
 *
 * Each node and link written from a file is marked with the file's sha256: `warp` for the warp's, and `weft` for a weft's.
 * A node the file gives no name has no `name` property, so the file comes back as it was; its tapestryValue is what the
 * app calls it (nameOf). A node a later version of its weft retires stays, with everything that links to it, and says so in
 * `retired`; an export puts back the lines a version keeps for what the graph doesn't hold (fibercode.js's absent).
 * The `warp` mark is how the app tells firmware from the instance's own (src/lib/installedFirmware.js), and both are how
 * export-warp finds what came from a file. A later version of a weft marks only what it added. The files themselves are
 * on the change entries of their loads, as weftName, weftVersion, weftSha256, weftText and weftTextFile: a new weft is woven with them.
 */

const { CONTENTS, nameOf } = require('../../../firmware/v2/target');
const { tagRows } = require('../graph/_eventless');
const { keyNode, COUNTER, LOCAL } = require('../../../lib/tapestry-key-cypher');

const PLAIN = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
const plain = (x) => { if (!PLAIN.test(x)) throw new Error(`${JSON.stringify(x)} is not a plain name`); return x; };

async function held(read) {
  const [row] = await read(`MATCH (n) WHERE NOT n:${COUNTER} WITH labels(n) AS labels RETURN count(*) AS n, collect(DISTINCT labels)[..5] AS labels`, {});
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
    const rows = nodes.map((n) => ({ ...n.contents, uuid: n.uuid, kind: n.kind, tapestryKey: n.key, tapestryValue: nameOf(n.contents), pubkey: n.uuid.split(':')[1], created_at: createdAt, [markOf(n.weft)]: sums.get(n.weft) }));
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

async function retire(tx, { marks, links = [], sums = [] }) {
  await tx.run('MATCH (n:TapestryNode) WHERE n.retired IS NOT NULL AND NOT n.tapestryKey IN $keys REMOVE n.retired', { keys: [...marks.keys()] });
  await tx.run('UNWIND $marks AS m MATCH (n:TapestryNode {tapestryKey: m.key}) SET n.retired = coalesce(n.retired, m.by)', { marks: [...marks].map(([key, by]) => ({ key, by })) });
  for (const l of links) {
    const { rows } = await tx.run(
      `MATCH (a:TapestryNode {tapestryKey: $from})-[r:${plain(l.type)}]->(b:TapestryNode {tapestryKey: $to})
       WHERE r.weft IN $sums
       DELETE r RETURN count(r) AS n`, { from: l.from, to: l.to, sums },
    );
    if (!rows.length || Number(rows[0].n) < 1) throw new Error(`the retired link ${l.from} ${l.type} ${l.to} was not there to take out`);
  }
}

async function refresh(tx, changes) {
  const rows = changes.flatMap((c) => c.set);
  const written = await require('../graph/_fields').writeCopies(tx, rows);
  if (written !== rows.length) throw new Error(`the new version changed ${written} of ${rows.length} nodes and tags`);
  const E = require('../graph/_eventless');
  for (const c of changes) if (c.add.length) await E.addTags(tx, c.key, E.tagRows(c.uuid, c.add, c.tags));
  const gone = changes.flatMap((c) => c.remove);
  if (gone.length) await tx.run('MATCH (t:NostrEventTag:TapestryNode) WHERE t.tapestryKey IN $gone DETACH DELETE t', { gone });
}

/** "99004" → [null, 99004]; "nostr#200000" → ['nostr', 200000]. */
function partsOf(key) {
  const at = key.lastIndexOf('#');
  return at < 0 ? [null, Number(key)] : [key.slice(0, at), Number(key.slice(at + 1))];
}

const recordWeft = (tx, w, entry) => keepFile(tx, w, entry, "c.weftName = $name, c.weftVersion = $version, c.weftSha256 = $sha256, c.weftText = $text, c.weftTextFile = $textFile");
const recordTapestry = (tx, w, entry) => keepFile(tx, { ...w, change: 'weft-exported' }, entry, "c.sliceOf = $tapestry, c.sliceName = $name, c.sliceVersion = $version, c.sliceSha256 = $sha256, c.sliceText = $text, c.sliceTextFile = $textFile");

async function keepFile(tx, { name, version, sha256, text, textFile = null, nodes, was = null, tapestry = null, change: what = 'weft-loaded', more = [] }, { at, caller, operation }, set) {
  const change = await require('../../changes').recordChange(tx, {
    at, caller, operation, changes: [{ change: what, field: 'weft', ...(was ? { was: `${name} ${was}` } : {}), now: `${name} ${version}`, ...(nodes ? { count: nodes } : {}) }, ...more],
  });
  const { rows } = await tx.run(
    `MATCH (c:GraphChange {tapestryKey: $id})
     SET ${set}
     RETURN count(c) AS n`, { id: change.id, ...(tapestry ? { tapestry } : {}), textFile, name, version: String(version), sha256, text },
  );
  if (!rows.length || Number(rows[0].n) !== 1) throw new Error(`the record of ${name} was not kept`);
  return change;
}

/** Every version loaded, oldest first. */
async function records(read) {
  const rows = await read('MATCH (c:GraphChange) WHERE c.weftName IS NOT NULL RETURN c.weftName AS name, c.weftVersion AS version, c.weftSha256 AS sha256, c.weftText AS text, c.weftTextFile AS textFile, c.at AS at', {});
  return rows.map((r) => ({ ...r, version: Number(r.version) })).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.version - b.version));
}

async function loadedWefts(read) {
  const latest = new Map();
  for (const r of await records(read)) if (!latest.has(r.name) || latest.get(r.name).version < r.version) latest.set(r.name, r);
  return [...latest.values()];
}

async function tapestryWefts(read) {
  const rows = await read('MATCH (c:GraphChange) WHERE c.sliceOf IS NOT NULL RETURN c.sliceOf AS tapestry, c.sliceName AS name, c.sliceVersion AS version, c.sliceSha256 AS sha256, c.sliceText AS text, c.sliceTextFile AS textFile, c.at AS at', {});
  const latest = new Map();
  for (const r of rows.map((x) => ({ ...x, version: Number(x.version) }))) if (!latest.has(r.tapestry) || latest.get(r.tapestry).version < r.version) latest.set(r.tapestry, r);
  return latest;
}

async function warpOf(read) {
  const [row] = await read('MATCH (n:TapestryNode) WHERE n.warp IS NOT NULL RETURN n.warp AS warp LIMIT 1', {});
  return row ? row.warp : null;
}

async function countByWeft(read, { retired = false } = {}) {
  const out = new Map();
  for (const { key } of await read(`MATCH (n:TapestryNode) WHERE (n.warp IS NOT NULL OR n.weft IS NOT NULL)${retired ? ' AND n.retired IS NOT NULL' : ''} RETURN n.tapestryKey AS key`, {})) {
    const [name] = partsOf(key);
    out.set(name, (out.get(name) || 0) + 1);
  }
  return out;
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
  const loads = await records(read);
  const latest = new Map((await loadedWefts(read)).map((w) => [w.name, w]));
  for (const name of latest.keys()) fileOf(name);
  const numberOf = new Map();
  const weftOfSum = new Map(loads.map((r) => [r.sha256, r.name]));
  for (const r of rows) {
    const [name, number] = partsOf(r.key);
    const contents = Object.fromEntries(CONTENTS.filter((k) => r.p[k] !== undefined && r.p[k] !== null).map((k) => [k, r.p[k]]));
    const file = fileOf(name);
    file.nodes.set(number, contents);
    if (r.warp) file.marks.add(r.warp);
    if (contents.alias) numberOf.set(contents.alias, number);
  }
  for (const l of links) {
    const name = l.weft ? weftOfSum.get(l.weft) : null;
    // A type no seeded node declares any more is 0, so the file no longer has its hash.
    if (name !== undefined) fileOf(name).triples.push([partsOf(l.a)[1], numberOf.get(l.type) || 0, partsOf(l.b)[1]]);
  }
  const { read: readFile, absent } = require('../../../firmware/v2/fibercode');
  const out = [];
  for (const f of files.values()) {
    if (f.weft === null) { out.push({ ...f, marks: [...f.marks] }); continue; }
    const { text, sha256 } = latest.get(f.weft) || {};
    if (!text) continue;
    const file = await readFile(text);
    const kept = absent(file, (n) => f.nodes.has(n));
    out.push({ ...f, nodes: new Map([...f.nodes, ...kept.nodes]), triples: [...f.triples, ...kept.triples], weft: file.weft, marks: [sha256] });
  }
  return out;
}

/**
 * The links one file holds as the graph is now, each as its three keys, for the warp with a null name. A link marked by a
 * file is that file's. One with no mark was made here: it is the weft's that could say it, one of whose own nodes it
 * names while the others are the warp's, its own or those of wefts beneath it; where no loaded weft could, it is local's.
 * leftOut counts the unmarked links of the file's nodes that it can't hold: to a node of local, or of a weft it
 * doesn't sit on. nameless counts those of a type no node declares, which no file can hold.
 */
async function linksOf(read, name, loaded) {
  const { read: readFile } = require('../../../firmware/v2/fibercode');
  const reaches = new Map([[null, new Set([null])]]);
  const beneath = new Map();
  for (const w of loaded) beneath.set(w.name, (await readFile(w.text)).weft.beneath.map(([b]) => b));
  for (const top of beneath.keys()) {
    const reach = new Set([null]);
    const under = (n) => { if (!reach.has(n)) { reach.add(n); beneath.get(n).forEach(under); } };
    under(top);
    reaches.set(top, reach);
  }
  const weftOfSum = new Map((await records(read)).map((r) => [r.sha256, r.name]));
  const T = require('../../rules/relationship-type-allowed');
  const typeKey = new Map((await T.declarations(read, T.conceptHandle())).elements.filter((e) => e.alias).map((e) => [e.alias, e.key]));
  const judged = require('../../brain-rules/r1').JUDGED;
  const there = new Set((await read(`MATCH (n:TapestryNode) WHERE ${judged} RETURN n.tapestryKey AS key`, {})).map((r) => r.key));
  const rows = await read(
    `MATCH (a:TapestryNode)-[r]->(b:TapestryNode)
     WHERE NOT type(r) IN $without AND NOT b:NostrEventTag AND NOT a:NostrEventTag
     RETURN a.tapestryKey AS a, type(r) AS type, b.tapestryKey AS b, r.warp AS warp, r.weft AS weft`, { without: ['FOLLOWS', 'MUTES', 'REPORTS'] },
  );
  const links = new Map();
  let leftOut = 0;
  let nameless = 0;
  for (const l of rows) {
    if (!there.has(l.a) || !there.has(l.b)) continue;
    const keys = [l.a, typeKey.get(l.type) || null, l.b];
    const owners = keys.map((k) => (k ? partsOf(k)[0] : undefined));
    if (l.warp || l.weft) {
      if ((l.warp ? null : weftOfSum.get(l.weft)) !== name) continue;
    } else if (name === null) continue;
    else if (owners.includes(undefined)) {
      if (owners.includes(name)) nameless += 1;
      continue;
    } else {
      const says = (w) => w !== LOCAL && owners.includes(w) && owners.every((o) => reaches.get(w).has(o));
      if (name === LOCAL ? [...beneath.keys()].some(says) : !says(name)) {
        if (name !== LOCAL && owners.includes(name)) leftOut += 1;
        continue;
      }
    }
    // A type whose node is gone is 0, so the file no longer has its hash.
    const said = keys.map((k) => k || '0');
    links.set(said.join(' '), said);
  }
  return { links: [...links.values()], leftOut, nameless };
}

/** One loaded file as the graph holds it now, the warp's for a null name. local's is _local.js's. */
async function fileNow(read, name, loaded) {
  const nodes = new Map();
  for (const { key, p } of await read('MATCH (n:TapestryNode) WHERE n.warp IS NOT NULL OR n.weft IS NOT NULL RETURN n.tapestryKey AS key, properties(n) AS p', {})) {
    const [owner, number] = partsOf(key);
    if (owner === name) nodes.set(number, Object.fromEntries(CONTENTS.filter((k) => p[k] !== undefined && p[k] !== null).map((k) => [k, p[k]])));
  }
  const { links, leftOut, nameless } = await linksOf(read, name, loaded);
  const triples = links.map((l) => l.map((k) => partsOf(k)[1]));
  const was = name && loaded.find((w) => w.name === name);
  if (was) {
    const { read: readFile, absent } = require('../../../firmware/v2/fibercode');
    const kept = absent(await readFile(was.text), (n) => nodes.has(n));
    for (const [n, c] of kept.nodes) nodes.set(n, c);
    const said = new Set(triples.map(String));
    triples.push(...kept.triples.filter((t) => !said.has(String(t))));
  }
  return { nodes, triples, leftOut: leftOut + nameless };
}

module.exports = { held, partsOf, linksOf, fileNow, write, retire, records, recordWeft, recordTapestry, refresh, tapestryWefts, loadedWefts, warpOf, countByWeft, readFiles };
