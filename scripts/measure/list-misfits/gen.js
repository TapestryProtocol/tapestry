'use strict';
/**
 * Step 4 (ADR graph-operations-first-slice/0091 Decision 6): the synthetic graph, by Cypher, copied from the prototype
 * setup.js made with the real operations, at the size ADR 0078's Measured describes.
 *
 *   node scripts/measure/list-misfits/gen.js base       1,115 headers, each with a superset and the header's four
 *                                                       tags, a schema for one header in eleven; 6,160 elements, each
 *                                                       with three tags, in one concept and 3,993 of them in a second
 *                                                       (shape A)
 *   node scripts/measure/list-misfits/gen.js filler     NostrUser nodes and FOLLOWS links up to 117,318 nodes and
 *                                                       135,936 links
 *   node scripts/measure/list-misfits/gen.js allschema  a schema node for every header that lacks one (shape B)
 *
 * Each element's section lacks description for one concept in 23 and, for the second concept, one in 31. base and
 * allschema print the judged and misfit counts the copied elements should give. Each mode runs once, on a new
 * container, in the order above.
 */

const E = require('./env');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const P = JSON.parse(fs.readFileSync(path.join(E.DIR, 'proto.json'), 'utf8'));
const HEADERS = 1115, ELEMENTS = 6160, SECOND = 3993;
const NODES = 117318, LINKS = 135936;
const TA = E.TA;
const letters = (i) => { let s = ''; i += 26 * 26; while (i > 0) { s = String.fromCharCode(97 + (i % 26)) + s; i = Math.floor(i / 26); } return s; };
const nameOf = (i) => 'syn' + letters(i);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const swap = (text, name) => text.split('proto').join(name).split('Proto').join(cap(name));
const tagOf = (o, type) => o.tags.find((t) => t.type === type);
const hasSchema = (i, mode) => mode === 'allschema' || i % 11 === 0;
const c1 = (n) => n % HEADERS;
const c2 = (n) => { let c = (n * 7 + 13) % HEADERS; if (c === c1(n)) c = (c + 1) % HEADERS; return c; };
const lacks1 = (n) => n % 23 === 0;
const lacks2 = (n) => n < SECOND && n % 31 === 0;
const uuid = () => crypto.randomUUID();
const hex = (n) => crypto.randomBytes(n).toString('hex');

function expected(mode) {
  let misfits = 0, judged = 0, pairs = 0;
  for (let n = 0; n < ELEMENTS; n++) {
    const cs = [c1(n), ...(n < SECOND ? [c2(n)] : [])];
    const usable = cs.filter((c) => hasSchema(c, mode));
    pairs += usable.length;
    if (!usable.length) continue;
    judged++;
    if ((hasSchema(c1(n), mode) && lacks1(n)) || (n < SECOND && hasSchema(c2(n), mode) && lacks2(n))) misfits++;
  }
  return { judged, misfits, usablePairs: pairs };
}

(async () => {
  const mode = process.argv[2];
  if (!['base', 'filler', 'allschema'].includes(mode)) throw new Error('usage: node gen.js base|filler|allschema');
  const db = E.cypher();
  const run = db.run;
  const batched = async (rows, cypher, size = 2000) => { for (let i = 0; i < rows.length; i += size) await run(cypher, { rows: rows.slice(i, i + size) }); };
  const now = Math.floor(Date.now() / 1000);
  const hjson = tagOf(P.header, 'json').value, sjson = tagOf(P.schema, 'json').value, ssjson = tagOf(P.superset, 'json').value;
  const schemaRow = (i) => {
    const name = nameOf(i);
    return { hkey: null, name, key: uuid(), uuid: `39999:${TA}:${name}-schema`, value: `JSON schema for the concept of ${name}s`, json: swap(sjson, name), tkey: uuid(), tuuid: hex(32) };
  };
  const SCHEMA = `UNWIND $rows AS r MATCH (h:TapestryNode {uuid: r.huuid})
    CREATE (s:TapestryNode:ListItem:JSONSchema {tapestryKey: r.key, uuid: r.uuid, name: r.value, tapestryValue: r.value, kind: 39999, pubkey: $ta, created_at: $now})-[:IS_THE_JSON_SCHEMA_FOR]->(h)
    CREATE (s)-[:HAS_TAG]->(:NostrEventTag:TapestryNode {tapestryKey: r.tkey, uuid: r.tuuid, type: 'json', value: r.json})`;
  if (mode === 'base') {
    const headers = [];
    for (let i = 0; i < HEADERS; i++) {
      const name = nameOf(i);
      headers.push({ name, key: uuid(), uuid: `39998:${TA}:${name}`, json: swap(hjson, name), plural: name + 's',
        sKey: uuid(), sUuid: `39999:${TA}:${name}-superset`, sName: `superset for the concept of ${name}s`, sJson: swap(ssjson, name),
        tags: [['json', swap(hjson, name)], ['d', name], ['slug', name], ['names', name]].map(([type, value]) => ({ type, value, key: uuid(), uuid: hex(32) })), sTag: { key: uuid(), uuid: hex(32) } });
    }
    await batched(headers, `UNWIND $rows AS r
      CREATE (h:TapestryNode:ListHeader:ConceptHeader {tapestryKey: r.key, uuid: r.uuid, name: r.name, tapestryValue: r.name, kind: 39998, pubkey: $ta, created_at: $now})
      CREATE (h)-[:IS_THE_CONCEPT_FOR]->(s:TapestryNode:ListItem:Superset {tapestryKey: r.sKey, uuid: r.sUuid, name: r.sName, tapestryValue: r.sName, kind: 39999, pubkey: $ta, created_at: $now})
      CREATE (s)-[:HAS_TAG]->(:NostrEventTag:TapestryNode {tapestryKey: r.sTag.key, uuid: r.sTag.uuid, type: 'json', value: r.sJson})
      WITH h, r UNWIND r.tags AS t CREATE (h)-[:HAS_TAG]->(:NostrEventTag:TapestryNode {tapestryKey: t.key, uuid: t.uuid, type: t.type, value: t.value})`.replace(/\$ta/g, `'${TA}'`).replace(/\$now/g, String(now)));
    console.log('headers', HEADERS);
    const schemas = [];
    for (let i = 0; i < HEADERS; i++) if (hasSchema(i, mode)) schemas.push({ ...schemaRow(i), huuid: `39998:${TA}:${nameOf(i)}` });
    await batched(schemas, SCHEMA.replace(/\$ta/g, `'${TA}'`).replace(/\$now/g, String(now)));
    console.log('schemas', schemas.length);
    const els = [];
    for (let n = 0; n < ELEMENTS; n++) {
      const name = `Syn Element ${n}`, slug = `syn-element-${n}`;
      const doc = { word: { slug, name, title: name, wordTypes: ['word', nameOf(c1(n))] } };
      const section = (c, lacks) => ({ name, slug, ...(lacks ? {} : { description: `element ${n}` }) });
      doc[nameOf(c1(n))] = section(c1(n), lacks1(n));
      const sets = [`39999:${TA}:${nameOf(c1(n))}-superset`];
      if (n < SECOND) { doc[nameOf(c2(n))] = section(c2(n), lacks2(n)); sets.push(`39999:${TA}:${nameOf(c2(n))}-superset`); }
      els.push({ key: uuid(), uuid: `39999:${TA}:${slug}-${hex(4)}`, name, json: JSON.stringify(doc), sets,
        tags: [['json', JSON.stringify(doc)], ['d', slug], ['name', name]].map(([type, value]) => ({ type, value, key: uuid(), uuid: hex(32) })) });
    }
    await batched(els, `UNWIND $rows AS r
      CREATE (e:TapestryNode:ListItem {tapestryKey: r.key, uuid: r.uuid, name: r.name, tapestryValue: r.name, kind: 39999, pubkey: $ta, created_at: $now})
      WITH e, r CALL { WITH e, r UNWIND r.tags AS t CREATE (e)-[:HAS_TAG]->(:NostrEventTag:TapestryNode {tapestryKey: t.key, uuid: t.uuid, type: t.type, value: t.value}) }
      WITH e, r UNWIND r.sets AS su MATCH (s:TapestryNode {uuid: su}) CREATE (s)-[:HAS_ELEMENT]->(e)`.replace(/\$ta/g, `'${TA}'`).replace(/\$now/g, String(now)));
    console.log('elements', ELEMENTS);
  } else if (mode === 'filler') {
    const [{ nodes }] = await run('MATCH (n) RETURN count(n) AS nodes');
    const [{ rels }] = await run('MATCH ()-[r]->() RETURN count(r) AS rels');
    const users = Math.max(0, NODES - Number(nodes)), follows = Math.max(0, LINKS - Number(rels));
    const urows = [];
    for (let i = 0; i < users; i++) urows.push({ key: uuid(), pubkey: hex(32), influence: Math.round(Math.random() * 1000) / 1000 });
    await batched(urows, `UNWIND $rows AS r CREATE (:NostrUser:TapestryNode {tapestryKey: r.key, pubkey: r.pubkey, influence: r.influence, hops: 3})`, 5000);
    const pk = urows.map((u) => u.pubkey);
    const frows = [];
    for (let i = 0; i < follows; i++) frows.push({ a: pk[i % pk.length], b: pk[(i * 7919 + 17) % pk.length] });
    await batched(frows, `UNWIND $rows AS r MATCH (a:NostrUser {pubkey: r.a}), (b:NostrUser {pubkey: r.b}) CREATE (a)-[:FOLLOWS]->(b)`, 5000);
    console.log('users', users, 'follows', follows);
  } else if (mode === 'allschema') {
    const schemas = [];
    for (let i = 0; i < HEADERS; i++) if (!hasSchema(i, 'base')) schemas.push({ ...schemaRow(i), huuid: `39998:${TA}:${nameOf(i)}` });
    await batched(schemas, SCHEMA.replace(/\$ta/g, `'${TA}'`).replace(/\$now/g, String(now)));
    console.log('schemas added', schemas.length);
  }
  // filler adds no concept, element or schema, so it changes no expected count.
  if (mode !== 'filler') console.log('expected', mode, JSON.stringify(expected(mode)));
  console.log(await run('MATCH (n) RETURN count(n) AS nodes'), await run('MATCH ()-[r]->() RETURN count(r) AS rels'));
  await db.close();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
