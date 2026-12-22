'use strict';
/**
 * lifecycle load-weft: one .weft file into a graph that runs firmware v2 (ADR fibercode-v2/0002). The body is the file.
 * Everything that can be refused is judged before anything is written (_weft.js), the check wire's verdict on the whole
 * graph with the weft in it among them, and dryRun answers that verdict and stops. The load then runs in one transaction:
 * it plans again over the graph that transaction sees, writes, and has the check wire judge what it wrote.
 */

const C = require('./_common');
const X = require('./_weft');
const { CHANGE_ENTRY } = require('../../changes');
const { refusal } = require('../../refusal');

const NOT_V2 = Object.freeze({ code: 'not-v2', status: 409, when: 'The instance is not set to run firmware v2 (TAPESTRY_FIRMWARE=v2)' });
const count = (n, one) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`;
const LANES = 8; // nodes whose cache is built at once: one at a time, Stem's 1,425 took most of a minute
const MOVE = {
  type: 'object',
  properties: {
    tapestryKey: { type: 'string', description: "The thing's tapestryKey" }, name: { type: 'string', nullable: true, description: 'Its name' }, concept: { type: 'string', description: "The concept's tapestryKey" },
    from: { type: 'string', description: 'The retired field; one inside another as outer.inner' }, to: { type: 'string', description: 'The field that replaces it' }, value: { description: 'The value' },
  },
};
const int = (description) => ({ type: 'integer', description });

module.exports = {
  group: 'lifecycle',
  name: 'load-weft',
  kind: 'write',
  access: 'owner-only',
  summary: 'Load a .weft file into a graph that runs firmware v2, or preview it',
  description: [
    "The body is a .weft file (fibercode), sent as application/octet-stream. Its nodes and links are written in one transaction, beside the warp and the wefts already loaded: a node's tapestryKey is the weft's name and its number (dogs#100000), and a link's type is the alias of the triple's middle node. Nothing is signed or sent to any relay.",
    "It is refused when it isn't canonical fibercode, is woven onto another warp, sits on a weft that isn't loaded or is older than it needs, shares numbers with a weft beneath it, or names something nothing defines. A newer version of a loaded weft updates it in place, and must keep every node and triple: what is new is added, a name or description it changes is changed here unless someone edited it here, and what was deleted here isn't put back.",
    "A weft that names a text file, its descriptions and schemas, is sent with it: the .weft and then the .text, one after the other in the body. The text file is checked against the hash the weft names and kept with it, and each description is written onto its node. Each field's schema and what each concept requires become the concept's JSON schema, and a thing's own fields go onto it; what was here before and doesn't fit stays, and graph list-misfits names it.",
    "What a newer version marks retired is never deleted from under you. A retired node stays, with everything that links to it, and is marked `retired`, so it is no longer offered as a field for new things. A link it retires is taken out, unless someone here made or changed it. In a graph that never held the weft, its retired nodes aren't written.",
    "Where its text file says which one field takes a retired field's place, the values you gave the old field move to the new one, once, as they are. `moves` lists each of them, in the preview too. A thing that has a value in the new field already keeps both (`movesKept`).",
    'With dryRun it answers what the load would add and, in `brokenEnds`, each new broken end the firmware\'s rules R1 to R11 would find over the whole graph, and changes nothing. A load that would add a broken end is refused broken-end, unless acceptBroken is true, when it is kept and shows under rules check-wire.',
    'From a shell inside the instance: `tapestry lifecycle load-weft --dryRun < dogs.weft` previews, and `tapestry lifecycle load-weft < dogs.weft` loads. With a text file: `cat dogs.weft dogs.text | tapestry lifecycle load-weft`.',
  ].join('\n\n'),
  inputs: {
    dryRun: { schema: { type: 'boolean' }, required: false, description: 'Answer what the load would do, with the check wire\'s verdict, and change nothing' },
    acceptBroken: { schema: { type: 'boolean' }, required: false, description: 'Load it even though it adds broken ends' },
  },
  body: { file: { contentTypes: ['application/octet-stream'], maxBytes: X.MAX_BYTES } },
  result: {
    description: 'What was loaded, or would be',
    schema: {
      type: 'object',
      required: ['dryRun', 'weft', 'was', 'nodes', 'triples', 'relabelled', 'described', 'changesKept', 'moves', 'movesKept', 'already', 'skipped', 'retired', 'linksRetired', 'linksKept', 'tight', 'brokenEnds', 'existing', 'graph', 'note'],
      properties: {
        dryRun: { type: 'boolean', description: 'Whether this is a preview' },
        weft: {
          type: 'object',
          properties: {
            name: { type: 'string', description: "The weft's name" }, version: int('Its version'), sha256: { type: 'string', description: "The file's sha256" },
            beneath: { type: 'array', description: 'The wefts it sits on', items: { type: 'object', properties: { name: { type: 'string' }, least: int('The least version it needs') } } },
          },
        },
        was: { type: 'integer', nullable: true, description: 'The version loaded before this one; null for a weft not loaded before' },
        nodes: int('Nodes added'),
        triples: int('Links added'),
        relabelled: int('Nodes here already that take a new name or other label from this version'),
        described: int('Nodes that get a description from its text file, new ones and ones here already'),
        changesKept: int('Nodes that keep a name, description or field someone changed or made here, where this version has another'),
        moves: { type: 'array', description: 'Each value given here to a field this version retires, which moves to the field that replaces it', items: MOVE },
        movesKept: { type: 'array', description: 'Each such value that stays, because the thing has one in the new field too', items: MOVE },
        already: int('Links of the weft the graph holds already, left as they are'),
        skipped: int('Links of a newer version left out, because what they link to was deleted here'),
        retired: { type: 'array', description: 'Each node here that this version newly retires: it stays, marked', items: { type: 'object', properties: { tapestryKey: { type: 'string' }, name: { type: 'string', nullable: true } } } },
        linksRetired: int('Links this version retires that are taken out'),
        linksKept: int('Links this version retires that stay, because someone here made or changed them'),
        tight: { type: 'boolean', description: 'Whether the weft adds no broken end' },
        brokenEnds: { type: 'array', description: 'Each broken end it adds, as rules check-wire gives one', items: { type: 'object' } },
        existing: int('How many broken ends the graph had before it'),
        graph: { type: 'object', description: 'The whole graph with it, as the check wire counts it', properties: { nodes: int('Nodes'), triples: int('Links') } },
        cacheOutOfDate: int("Nodes whose cache couldn't be built after the commit"),
        change: { ...CHANGE_ENTRY, nullable: true },
        note: { type: 'string', description: 'What was done, or would be, in words' },
      },
    },
  },
  refusals: [NOT_V2, ...X.REFUSALS, require('../../checkwire').BROKEN_END, C.BUSY, C.GRAPH_UNAVAILABLE],

  async run(inputs, context) {
    const F = require('../../../lib/installedFirmware');
    if (!F.isV2()) throw refusal(NOT_V2.code, 'This instance runs firmware v1, which takes no weft: TAPESTRY_FIRMWARE is not v2. Nothing was loaded.');
    const text = await X.textOf(context && context.body);
    const graph = require('../../graph');
    const CW = require('../../checkwire');
    await F.ensure((cypher, params) => graph.read(cypher, params));
    const shown = (list) => list.map(({ beside, ...m }) => m);
    const answer = (p, more) => {
      const tight = !p.foreseen.brokenEnds.length;
      const { name, version, beneath } = p.weft;
      const ends = tight ? 'no new broken end' : count(p.foreseen.brokenEnds.length, 'new broken end');
      return {
        weft: { name, version, sha256: p.sha256, beneath: beneath.map(([n, least]) => ({ name: n, least })) },
        was: p.was ? p.was.version : null,
        nodes: p.target.nodes.length, triples: p.target.links.length, relabelled: p.relabelled, described: p.described, changesKept: p.changesKept, moves: shown(p.moves), movesKept: shown(p.movesKept), already: p.already,
        skipped: p.skipped, retired: p.retired, linksRetired: p.links.out.length, linksKept: p.links.kept,
        tight, brokenEnds: p.foreseen.brokenEnds, existing: p.foreseen.existing, graph: { nodes: p.foreseen.nodes, triples: p.foreseen.triples },
        ...more,
        note: `${name} ${version} ${more.dryRun ? 'would add' : 'added'} ${count(p.target.nodes.length, 'node')} and ${count(p.target.links.length, 'link')}, with ${ends}.${p.retired.length ? ` It retires ${count(p.retired.length, 'node')}, which ${p.retired.length === 1 ? 'stays' : 'stay'} here, marked.` : ''}${p.moves.length ? ` ${count(p.moves.length, 'value')} of a retired field ${more.dryRun ? 'would move' : 'moved'} to the field that replaces it.` : ''}`,
      };
    };
    if (inputs.dryRun === true) return answer(await X.planLoad((cypher, params) => graph.read(cypher, params), text), { dryRun: true, change: null });

    // Told as the work goes, for install-setup's progress: 'check', 'write', then 'cache' for each node whose JSON is built.
    const onStep = (context && context.onStep) || (() => {});
    const W = require('./_warp');
    const L = require('./_local');
    const store = require('./_store');
    const lock = await C.begin('load-weft');
    let loaded;
    try {
      loaded = await graph.writeTransaction(async (tx) => {
        const at = new Date().toISOString();
        const read = (cypher, params) => tx.read(cypher, params);
        onStep('check', 0, 1);
        const p = await X.planLoad(read, text);
        onStep('write', 0, 1);
        const accepted = inputs.acceptBroken === true;
        if (p.foreseen.brokenEnds.length && !accepted) throw CW.refused(p.foreseen.brokenEnds);
        await W.write(tx, p.target, { sums: p.sums, at });
        const { name, version } = p.weft;
        const sums = (await W.records(read)).filter((r) => r.name === name).map((r) => r.sha256);
        await W.refresh(tx, p.changes);
        if (p.moves.length) await require('../graph/_fields').mapNodes(tx, [...new Set(p.moves.map((m) => m.tapestryKey))]); // the copies of a marked field
        await W.retire(tx, { marks: p.marks, links: p.links.out, sums });
        const more = [
          ...(p.changes.length ? [{ change: 'nodes-renewed', nodes: p.changes.map((c) => c.key), count: p.changes.length }] : []),
          ...p.moves.flatMap((m) => {
            const of = { change: 'field-changed', node: m.tapestryKey, concept: m.concept, ...(m.beside ? { property: 'tapestryOwnSections' } : {}) };
            return [{ ...of, field: m.from, was: m.value, now: null }, { ...of, field: m.to, was: null, now: m.value }];
          }),
          ...(p.retired.length ? [{ change: 'nodes-retired', nodes: p.retired.map((n) => n.tapestryKey), count: p.retired.length }] : []),
          ...p.links.out.map(({ from, type, to }) => ({ change: 'relationship-removed', type, from, to })),
        ];
        const change = await W.recordWeft(tx, { name, version, sha256: p.sha256, text: p.text, textFile: p.textFile, nodes: p.target.nodes.length, was: p.was && p.was.version, more }, { at, caller: context && context.caller, operation: 'lifecycle load-weft' });
        if (name === L.LOCAL) await L.pass(tx, Math.max(...p.target.nodes.map((n) => W.partsOf(n.key)[1])), read);
        await L.place(tx, await W.loadedWefts(read), read);
        await CW.finish({ ...p.watch, mode: accepted ? 'report' : 'enforce' }, read, 'lifecycle load-weft');
        return { p, change };
      });
    } finally {
      F.invalidate();
      store.releaseLock(lock.runId);
    }
    onStep('write', 1, 1);
    const { p, change } = loaded;
    const fresh = [...p.target.nodes, ...p.changes].map((n) => n.key);
    const touched = [...new Set([...p.target.links, ...p.links.out].flatMap((l) => [l.from, l.to]))];
    const { refreshCache } = require('./_seed');
    const lane = (keys, i) => keys.filter((_, at) => at % LANES === i);
    const others = touched.filter((key) => !fresh.includes(key));
    let built = 0;
    const each = () => onStep('cache', ++built, fresh.length + others.length);
    const failed = await Promise.all(Array.from({ length: LANES }, (_, i) => refreshCache({ json: lane(fresh, i), records: lane(others, i) }, each)));
    const cacheOutOfDate = failed.reduce((sum, n) => sum + n, 0);
    return answer(p, { dryRun: false, cacheOutOfDate, change });
  },
};
