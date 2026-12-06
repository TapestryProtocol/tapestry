'use strict';
/**
 * What a firmware install does with one element file of a concept whose manifest entry sets updateElements — story
 * graph-operations-first-slice #41 (Loom A10.41), ADR graph-operations-first-slice/0041 Decision 6 and Amendment 1.
 *
 * planElement({ json, found, ta, resolve }) → { action, uuid, others }
 *   json     the element file's JSON
 *   found    the elements install read with the file's name, in the concept's class thread: [{ uuid, json }], json as
 *            the node's json tag holds it (JSON text, an LMDB reference, or null)
 *   ta       the instance's SBA's pubkey (ADR assistant-terms/0001), read at runtime (firmware.getTAPubkey()), never written into code
 *   resolve  turns an LMDB reference into its JSON, as an object or text, or null when its entry is missing;
 *            resolveValue from src/lib/tapestry-resolve by default
 *
 *   create     no element has the name
 *   unchanged  the SBA's element holds the file's JSON, compared as values (uuid: its address)
 *   update     it holds other JSON, or JSON that can't be read (uuid: its address)
 *   blocked    only other authors' elements have the name (others: their addresses): install never signs over them
 *
 * With more than one of the SBA's elements, the first by address decides. It reads and writes nothing itself.
 *
 * elementsNamed(read, { header, names }) → Map<name, [{ uuid, json }]>
 *   The one lookup of `found`, which install and rules list-rules both use, so that list-rules judges an element as the
 *   next install would (story graph-operations-first-slice #51, ADR graph-operations-first-slice/0051 Amendment 1).
 *   read     async (cypher, params) → rows
 *   header   the address of the concept's header: found by it, never by name (ADR 0041 Amendment 1)
 *   names    the elements' names; one that isn't text is an error, and nothing is read
 *   The elements named so in the header's class thread, json as the element's json tag holds it. The walk is
 *   create-element's own check for a name the concept already has. A name with none is left out.
 */

/** JSON as text with every object's keys sorted, so two values compare equal whatever their key order. */
function stable(x) {
  if (Array.isArray(x)) return `[${x.map(stable).join(',')}]`;
  if (x && typeof x === 'object') return `{${Object.keys(x).sort().map((k) => `${JSON.stringify(k)}:${stable(x[k])}`).join(',')}}`;
  return JSON.stringify(x);
}

function defaultResolve(value) {
  // Required here, not at load: reading the store is the caller's moment, never this module's.
  return require('../lib/tapestry-resolve').resolveValue(value);
}

/** The JSON a json tag holds, or a throw when it can't be read. */
function storedJson(value, resolve) {
  let v = value;
  if (typeof v === 'string' && v.startsWith('lmdb:')) v = resolve(v);
  if (typeof v === 'string') v = JSON.parse(v);
  if (v === null || typeof v !== 'object') throw new Error('no JSON');
  return v;
}

function planElement({ json, found, ta, resolve } = {}) {
  const rows = (Array.isArray(found) ? found : []).filter((r) => r && typeof r.uuid === 'string');
  if (!rows.length) return { action: 'create' };
  const prefix = typeof ta === 'string' && ta ? `39999:${ta}:` : null;
  const own = rows.filter((r) => prefix && r.uuid.startsWith(prefix)).sort((a, b) => (a.uuid < b.uuid ? -1 : a.uuid > b.uuid ? 1 : 0));
  if (!own.length) return { action: 'blocked', others: rows.map((r) => r.uuid) };
  const first = own[0];
  let stored;
  try {
    stored = storedJson(first.json, typeof resolve === 'function' ? resolve : defaultResolve);
  } catch {
    return { action: 'update', uuid: first.uuid };
  }
  return { action: stable(stored) === stable(json) ? 'unchanged' : 'update', uuid: first.uuid };
}

async function elementsNamed(read, { header, names }) {
  const out = new Map();
  if (!header || !names.length) return out;
  if (!names.every((n) => typeof n === 'string')) throw new Error(`an element's name must be text; got ${JSON.stringify(names)}`);
  const { relAlias } = require('../api/normalize/firmware');
  const [INIT, PROP, TERM] = ['CLASS_THREAD_INITIATION', 'CLASS_THREAD_PROPAGATION', 'CLASS_THREAD_TERMINATION'].map((r) => relAlias(r));
  const rows = await read(
    `MATCH (h:NostrEvent|TapestryNode {uuid: $header})-[:${INIT}]->(:Superset)-[:${PROP}*0..5]->()-[:${TERM}]->(e:NostrEvent|ListItem)
     WHERE e.name IN $names
     WITH DISTINCT e
     OPTIONAL MATCH (e)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
     RETURN e.name AS name, e.uuid AS uuid, head(collect(t.value)) AS json`,
    { header, names },
  );
  for (const r of rows) out.set(r.name, [...(out.get(r.name) || []), { uuid: r.uuid, json: r.json }]);
  return out;
}

module.exports = { planElement, elementsNamed };
