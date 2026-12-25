'use strict';
/**
 * A tapestry made in the app, as a weft of its own: a slice of `local` (ADR fibercode-v2/0004). Its nodes keep the numbers
 * they have in local, so local#10000000 here is weft-test#10000000 where the file is loaded.
 *
 *   made(read)                          the tapestries made here: [{ key, uuid, title, weft, last }], weft the name of its
 *                                       file, and last its last export (_warp.js's tapestryWefts) or null
 *   tapestryNow(read, loaded, key)      one's file as the graph is now: what _local.js's sliceNow answers, and
 *                                         outside    nodes of local its nodes link to that the tapestry doesn't hold
 *                                         elsewhere  concepts it lists that are another weft's, which the file doesn't
 *                                                    name either
 *                                         missing    what it lists that the graph doesn't hold
 *
 * What it takes: what the Explorer shows in the tapestry (graph/_tapestry.js's readTapestryScope, every author's): each
 * concept it lists, with its core nodes, sets, properties and elements. Then what those need to be said: the type of each
 * link between them, and for a concept among them, its own core nodes. The tapestry's own node is not in its file, since
 * the weft is the tapestry; so an empty one is a file with no node.
 *
 * Its name is the one it was first exported under. Before that it is the tapestry's slug, with its number after it where
 * a loaded weft, the app's own series or an older tapestry has that name.
 */

const { refusal } = require('../../refusal');
const K = require('../../../lib/tapestry-key-cypher');

const UNKNOWN = Object.freeze({ code: 'unknown-tapestry', status: 404, when: 'No tapestry made in the app has that key. One that came in a .weft file is exported with lifecycle export-weft' });
const IS_LOCAL = `${K.LOCAL}#`;
const isLocal = (k) => k.startsWith(IS_LOCAL);
const numberOf = (key) => key.slice(IS_LOCAL.length);
const PAGE = 200;

function slugOf(text) {
  const slug = require('../export/_file').kebab(text);
  return (/^[a-z]/.test(slug) ? slug : `tapestry${slug ? `-${slug}` : ''}`).slice(0, 50).replace(/-+$/, '');
}

async function made(read) {
  const { types, pageOf } = require('../graph/_walk');
  const { firmwareUuid } = require('../graph/_concepts');
  const { jsonOf } = require('../export/_scope');
  const R = require('../../reads');
  const W = require('./_warp');
  const [header] = await read('MATCH (h:TapestryNode {uuid: $uuid}) WHERE h.tapestryKey IS NOT NULL RETURN h.tapestryKey AS key', { uuid: firmwareUuid('tapestry') });
  if (!header) return [];
  const everyone = R.trustParams(await R.resolvePov(read, 'everyone'));
  const rows = [];
  for (let after = null; ;) {
    const page = await read(pageOf(types(), { fromConcept: true, direct: false }, PAGE), { key: header.key, ...everyone, after });
    rows.push(...page.filter((r) => isLocal(r.tapestryKey)));
    if (page.length < PAGE) break;
    after = page[page.length - 1].tapestryKey;
  }
  if (!rows.length) return [];
  rows.sort((a, b) => Number(numberOf(a.tapestryKey)) - Number(numberOf(b.tapestryKey)));
  const found = new Map((await read('MATCH (n:TapestryNode) WHERE n.tapestryKey IN $keys RETURN n.tapestryKey AS key, n.uuid AS uuid, n.name AS name', { keys: rows.map((r) => r.tapestryKey) })).map((r) => [r.key, r]));
  const json = await jsonOf(read, [...found.keys()]);
  const last = await W.tapestryWefts(read);
  const taken = new Set([...K.SERIES, 'counter', K.LOCAL, ...(await W.loadedWefts(read)).map((w) => w.name), ...[...last.values()].map((w) => w.name)]);
  return [...found.keys()].sort((a, b) => Number(numberOf(a)) - Number(numberOf(b))).map((key) => {
    const { uuid, name } = found.get(key);
    const said = (json.get(key) || {}).tapestry || {};
    let weft = last.has(key) ? last.get(key).name : slugOf(said.slug || said.title || name);
    if (!last.has(key) && taken.has(weft)) weft = `${weft}-${numberOf(key)}`;
    taken.add(weft);
    return { key, uuid, title: said.title || name || key, weft, last: last.get(key) || null };
  });
}

async function tapestryNow(read, loaded, key) {
  const { readTapestryScope } = require('../graph/_tapestry');
  const R = require('../../reads');
  const L = require('./_local');
  const { partsOf } = require('./_warp');
  const one = (await made(read)).find((t) => t.key === key);
  if (!one) throw refusal(UNKNOWN.code, `No tapestry made in the app has the key ${key}.`, { input: 'tapestry' });
  const scope = await readTapestryScope(read, key, await R.resolvePov(read, 'everyone'));
  const { KERNEL } = require('../../../lib/installedFirmware');
  const N = require('../../../firmware/v2/target').NUMBERS;
  const core = new Set(KERNEL.types.filter((t) => /^CORE_NODE_/.test(t.slug)).map((t) => t.alias));
  const coreKeys = new Set((await read('MATCH (n:TapestryNode) WHERE n.alias IN $aliases RETURN n.tapestryKey AS key', { aliases: [...core] })).map((r) => r.key));

  const taken = new Set([...scope.inByMap.keys()].filter((k) => isLocal(k) && k !== key));
  const outside = new Map();
  const pick = ({ nodes, links }) => {
    const there = (k) => nodes.has(partsOf(k)[1]);
    for (let before = -1; before !== taken.size;) {
      before = taken.size;
      for (const [a, b, c] of links) {
        const holds = (k) => taken.has(k) || !isLocal(k);
        if ((taken.has(a) || taken.has(c)) && holds(a) && holds(c) && isLocal(b)) taken.add(b);
        if (b === N.INITIATION && taken.has(a) && isLocal(c)) taken.add(c); // a concept's superset
        if (coreKeys.has(b) && taken.has(c) && isLocal(a)) taken.add(a); // and its other core nodes
      }
    }
    for (const l of links) {
      if (!l.some((k) => taken.has(k))) continue;
      for (const k of l) if (isLocal(k) && !taken.has(k) && there(k)) outside.set(k, nodes.get(partsOf(k)[1]).name);
    }
    return taken;
  };
  const now = await L.sliceNow(read, loaded, { name: one.weft, was: one.last, pick });
  const sitsOn = new Set(now.weft.beneath.map(([name]) => name));
  const names = new Map((await read('MATCH (n:TapestryNode) WHERE n.tapestryKey IN $keys RETURN n.tapestryKey AS key, n.name AS name', { keys: scope.memberHeaderKeys })).map((r) => [r.key, r.name]));
  return {
    ...now,
    outside: [...outside].map(([k, name]) => ({ key: k, name })),
    elsewhere: scope.memberHeaderKeys.map((k) => ({ key: k, name: names.get(k) || k, weft: partsOf(k)[0] })).filter((x) => x.weft && x.weft !== K.LOCAL && !sitsOn.has(x.weft)),
    missing: scope.missing.map((m) => m.slug || m.uuid),
  };
}

module.exports = { UNKNOWN, made, tapestryNow };
