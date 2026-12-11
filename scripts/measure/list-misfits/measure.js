'use strict';
/**
 * Step 5 (ADR graph-operations-first-slice/0091 Decision 6): full passes of graph list-misfits with no concept, every
 * read counted and timed.
 *
 *   node --expose-gc scripts/measure/list-misfits/measure.js <label>
 *
 * For limit 50 and then 200, it follows the cursors from the first call to the last through callOperation, the
 * operation's real path, twice: the second pass is the warm one. graph.read is wrapped to time each read and group it
 * by the first 60 characters of its text; two groups are named apart: a read of one concept's header and schema
 * (_schemas.js's schemaOf) and a read of one concept's enumerated fields (_enumerations.js's FIELDS). The heap is read
 * before and after each pass, after a collection when --expose-gc is given. It writes measured-<label>.json in the
 * scratch folder and prints a summary. MEASURE_CHECKOUT picks the code measured (env.js).
 */

const E = require('./env');
const fs = require('fs');
const path = require('path');

const isSchemaRead = (c) => c.includes('(js:JSONSchema)') && c.includes('jt.value AS json');
const isFieldsRead = (c) => /^MATCH \(h:TapestryNode \{tapestryKey: \$concept\}\)<-\[:/.test(c) && c.includes('(pp:Property)');
const heap = () => { if (global.gc) global.gc(); return Math.round(process.memoryUsage().heapUsed / 1048576); };

(async () => {
  const label = process.argv[2];
  if (!label) throw new Error('usage: node --expose-gc measure.js <label>');
  const db = E.cypher();
  const one = async (text) => { const c = (await db.run(text))[0].c; return c && typeof c.toNumber === 'function' ? c.toNumber() : Number(c); };
  const out = {
    label,
    graph: {
      nodes: await one('MATCH (n) RETURN count(n) AS c'),
      links: await one('MATCH ()-[r]->() RETURN count(r) AS c'),
      headers: await one('MATCH (h) WHERE (h:ConceptHeader OR h:ListHeader) AND NOT h:GraphChange RETURN count(h) AS c'),
    },
    passes: [],
  };

  const graph = require(path.join(E.ROOT, 'src/operations/graph.js'));
  const I = require(path.join(E.ROOT, 'src/operations/index.js'));
  const op = I.findOperation('graph', 'list-misfits');
  const realRead = graph.read.bind(graph);
  let reads = [];
  graph.read = async (c, p) => {
    const t = Date.now();
    try { return await realRead(c, p); } finally { reads.push({ ms: Date.now() - t, text: String(c).replace(/\s+/g, ' ').trim() }); }
  };

  for (const limit of [50, 200]) {
    for (const run of ['cold', 'warm']) {
      const heapBefore = heap();
      const calls = [];
      const groups = {};
      const named = { schema: { n: 0, ms: 0 }, fields: { n: 0, ms: 0 } };
      let cursor;
      let last = null;
      for (let i = 0; i < 400; i++) {
        reads = [];
        const t = Date.now();
        const r = await I.callOperation(op, { limit: String(limit), ...(cursor ? { cursor } : {}) }, { via: 'cli', caller: { role: 'owner', pubkey: E.OWNER } }, { source: 'query' });
        const ms = Date.now() - t;
        if (r.status !== 200) throw new Error(`call ${i + 1} answered ${r.status}: ${JSON.stringify(r.body).slice(0, 400)}`);
        for (const x of reads) {
          const g = (groups[x.text.slice(0, 60)] = groups[x.text.slice(0, 60)] || { n: 0, ms: 0 });
          g.n++;
          g.ms += x.ms;
          const kind = isSchemaRead(x.text) ? 'schema' : isFieldsRead(x.text) ? 'fields' : null;
          if (kind) { named[kind].n++; named[kind].ms += x.ms; }
        }
        last = r.body.data;
        calls.push({ ms, reads: reads.length, readMs: reads.reduce((s, x) => s + x.ms, 0), stopped: last.stopped });
        cursor = last.cursor;
        if (!cursor) break;
      }
      out.passes.push({
        limit,
        run,
        calls: calls.length,
        stops: calls.map((c) => c.stopped),
        slowest: Math.max(...calls.map((c) => c.ms)),
        pass: calls.reduce((s, c) => s + c.ms, 0),
        reads: calls.reduce((s, c) => s + c.reads, 0),
        schemaReads: named.schema,
        fieldsReads: named.fields,
        heapBefore,
        heapAfter: heap(),
        totals: {
          judged: last.judged,
          misfits: last.misfits,
          notJudged: last.notJudged,
          firmware: { judged: last.firmware.judged, misfits: last.firmware.misfits, notJudged: last.firmware.notJudged },
          conceptsNotJudged: last.conceptsNotJudged.length,
        },
        perCall: calls,
        groups,
      });
    }
  }
  fs.writeFileSync(path.join(E.DIR, `measured-${label}.json`), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out.graph));
  for (const p of out.passes) {
    console.log(`${label} limit ${p.limit} ${p.run}: ${p.calls} calls (${p.stops.join(', ')}), slowest ${p.slowest} ms, pass ${p.pass} ms, ${p.reads} reads; schema ${p.schemaReads.n} in ${p.schemaReads.ms} ms, fields ${p.fieldsReads.n} in ${p.fieldsReads.ms} ms; heap ${p.heapBefore} to ${p.heapAfter} MB; totals ${JSON.stringify(p.totals)}`);
  }
  await db.close();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
