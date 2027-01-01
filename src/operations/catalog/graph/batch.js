'use strict';
/**
 * graph batch: a list of steps, of _batch.js's kinds, in one transaction, all or nothing (story graph-operations-first-slice #79, AC1 to AC14; ADR graph-operations-first-slice/0079 Decisions 1 to 12;
 * remove-relationship steps: story tapestry-explorer-change #2, ADR tapestry-explorer-change/0002).
 *
 * A write through the write path (src/operations/write.js). Its apply runs pass 1 over every step before any statement
 * (_batch.js's parseSteps and checkSteps), then pass 2: for each step in order, its references replaced by the keys the
 * labels name, its inputs through its operation's own checker again, and the step through write.js's writeStep with
 * the batch's transaction, which runs the step's declared guards, its whole apply and its change entry, as its own call
 * does. So a batch is never a way around a guard. A step's refusal is the batch's, with `step`, and its failure the
 * batch's, the step named; either rolls back every step. The batch answers no changes of its own, so the path records
 * no entry for it and its `change` is null. Each step's entry holds batch: { id, index }, the id a UUID apply makes
 * once, so once for each run: the write path runs apply again in a new transaction after EntityNotFound, and the
 * driver after a transient error, and the first run's entries roll back with it (Decision 8, the owner's ruling 1).
 * It requires write.js, inputs.js and index.js inside apply, never at load.
 *
 * A create-concept step and a link-set step make a concept and put it under another in one call (story
 * graph-operations-first-slice #140, ADR graph-operations-first-slice/0140): the step's label names the concept's
 * header, its answer here is a short one, and what several such steps owe the Tapestry LMDB is built once.
 */

const { randomUUID } = require('crypto');
const { CHANGE_ENTRY } = require('../../changes');
const { refusal } = require('../../refusal');
const B = require('./_batch');

const KINDS = Object.keys(B.KINDS);
const count = B.count;

module.exports = {
  group: 'graph',
  name: 'batch',
  kind: 'write',
  access: 'owner-and-admins',
  summary: `Run a list of ${B.inWords(KINDS)} steps in one transaction, all or nothing`,
  description: [
    `Runs \`steps\` in order, in one transaction. A step is an object with \`op\`, \`inputs\` and, if wanted, \`as\`: \`op\` is ${B.inWords(KINDS.map((k) => `\`${k}\``), 'or')}, ` + "`inputs` are that operation's inputs as its own call takes them, and `as` is a label for the node the step makes. Each step runs as its own call runs: its inputs pass its operation's input check, then its guards and its write run in the batch's transaction, so a step sees what the steps before it made. A `remove-relationship` step and an `add-relationship` step in one batch move one end of a relationship: both land, or neither does. An `update-node` or `update-concept` step that changes a value other elements hold (`value-in-use` on its own), then an `update-node` step for each of them, change it everywhere at once.",
    "A label is a letter, then letters, digits, `_` or `-`, at most 64 characters, and only a `create-element` or a `create-concept` step takes one. In an input that takes a tapestryKey (`concept` and `set` of `create-element`, `from` and `to` of `add-relationship` and `remove-relationship`, `set` and `parent` of `link-set`), a reference, an object whose one key is `ref` and whose value is a label, names the node the earlier step with that label made. A label on a step that answers `already-exists` names the element or the concept that was there. Anywhere else, such as in `fields`, an object with a `ref` key is data. A label lasts for one call; `labels` in the answer gives the key each one names.",
    "To make a concept and put it under a broader one, give a `create-concept` step with a label, then a `link-set` step whose `set` is a reference to it and whose `parent` is the broader concept. The label names the new concept's header, which `link-set` takes for the concept's superset and `create-element` takes as its `concept`, so later steps can make the concept's elements, or put another concept under it, by the same label. A `create-concept` step answers less than its own call: `outcome`, the `concept`'s header, superset, names, slug and key, `differs`, `similar` and what is behind in the Tapestry LMDB; `graph describe-concept` gives the rest. A taken name doesn't stop a batch: the step answers `already-exists`, and a later `link-set` step puts the concept that was there under the parent. Give `ifExists` as `refuse` in a `create-concept` step's inputs to have the whole batch refused instead (`concept-exists`). A close name never stops a batch: to read each `similar` before anything is written, send the steps with `dryRun` first. A concept made is in this instance's graph only, so only a backup keeps it. Making a concept writes eleven nodes, and their stored JSON is built after the commit, so make about 25 concepts a call, fewer on a small instance.",
    `When one step is refused, the whole batch is refused and nothing is written, the steps before it included. The refusal is the step's own, with its \`code\`, its words and a sentence saying that no step was kept, \`rule\` and \`input\`, at the status its operation gives it, plus \`step\`: \`{ index, op, as }\`, with \`index\` counting from 0 and \`as\` null for a step with no label. \`input\` then names an input of the step's operation. Every step is checked before the first one runs: the list, each \`op\`, each label and reference, and each step's inputs. A step's failure fails the batch, the step named in the words, and nothing is written. Where a refusal repeats an \`op\`, a label, a key or a reference the caller sent, it gives the first ${B.CUT} characters and an ellipsis.`,
    "A step that changes a concept the owner protects needs the owner's ruling, as its own call does: a step cites one with `ruling` in its inputs, and the batch's own `ruling` stands for each step that cites none.",
    `A batch takes at most ${count(B.MAX_STEPS)} steps (\`too-many-steps\`) and ${count(B.MAX_CHARS)} characters of steps as JSON text (\`steps-too-large\`).`,
    "With `dryRun`, the steps run as they would and the batch is then rolled back: nothing is written, no change entry is kept, and nothing is stored in the Tapestry LMDB. Each step answers what it would do, `outcome` and `similar` included, with `change` null, and a step that would be refused refuses the batch. The answer's `dryRun` is true. A node a dry run would make isn't there afterwards, and its keys and addresses are not to be used: `labels` names only the nodes that were there already, and `counts.changed` how many steps would change the graph. A dry run doesn't make the last check of firmware v2's check wire, so the real call can still be refused `broken-end`, and the graph can change between the two calls.",
    "Each step that changes the graph records the change entry its own call would record, under its own operation's name, with `batch`: `{ id, index }`, the batch's id, one for the whole call, and the step's index. `graph history` lists a batch's entries in step order, each with its `batch`. The batch records no entry of its own, so its `change` is always null. Safe to repeat: each step answers by its own rule, so the same steps sent again change nothing and record nothing.",
    '`steps` takes a list whose entries are steps, the JSON text of a step, or the JSON text of a list of steps. From a command line, with steps.json holding the list: `tapestry graph batch --steps "$(cat steps.json)"`, or one `--steps` for each step when the list is longer than one argument may be.',
  ].join('\n\n'),
  inputs: {
    steps: {
      schema: { type: 'array', minItems: 1, items: { oneOf: [{ type: 'object' }, { type: 'string' }] } },
      required: true,
      description: `The steps, in order: each a step (an object with op, inputs and, if wanted, as), the JSON text of one, or the JSON text of a list of them; at most ${count(B.MAX_STEPS)} steps and ${count(B.MAX_CHARS)} characters as JSON text`,
    },
    dryRun: { schema: { type: 'boolean', default: false }, description: 'true: write nothing, and answer what each step would do' },
  },
  result: {
    description: "Each step's own answer, in order; the key each label names; how many steps changed the graph and how many didn't; and `change`, always null, since each step records its own",
    schema: {
      type: 'object',
      required: ['dryRun', 'steps', 'labels', 'counts', 'change'],
      properties: {
        dryRun: { type: 'boolean', description: 'Whether this was a dry run, which writes nothing' },
        steps: {
          type: 'array',
          description: 'One entry for each step, in order',
          items: {
            type: 'object',
            required: ['index', 'op', 'as', 'data'],
            properties: {
              index: { type: 'integer', minimum: 0, description: 'Its place in the list, from 0' },
              op: { type: 'string', enum: KINDS, description: 'Its kind' },
              as: { type: 'string', nullable: true, description: 'Its label, or null' },
              data: { type: 'object', description: "What the step's own call answers as data, its change included: graph create-element's result, graph add-relationship's, graph remove-relationship's, graph update-node's, graph update-concept's or graph link-set's. For a create-concept step, a short form of graph create-concept's result, without its change: outcome, concept (conceptHeader, nodes.superset, names, slug, key, firmware), differs, similar (each entry's concept, names, own, firmware and match), moreSimilar, note on already-exists for a firmware concept, cacheOutOfDate and cacheNotRebuilt" },
            },
          },
        },
        labels: { type: 'object', additionalProperties: { type: 'string' }, description: 'Each label given, and the tapestryKey of the node it names' },
        counts: {
          type: 'object',
          required: ['steps', 'changed', 'unchanged'],
          properties: {
            steps: { type: 'integer', minimum: 0, description: 'How many steps ran' },
            changed: { type: 'integer', minimum: 0, description: 'How many recorded a change entry' },
            unchanged: { type: 'integer', minimum: 0, description: 'How many changed nothing' },
          },
        },
        change: { ...CHANGE_ENTRY, description: 'Always null: a batch records no change entry of its own; each step records its own, in its data, or, for a create-concept step, in graph history' },
      },
    },
  },
  refusals: [...B.OWN_REFUSALS, ...B.stepRefusals()],
  // Each rule a step kind names, with no items, so the list and /docs show the rules a batch can refuse by and its
  // refusals come with them. Each step's own guards, with their real items, run in writeStep (Decision 1).
  guards: B.stepGuards(),
  repeatKey: ['steps'],

  // After the commit, each step's own work after its commit, in step order (write.js says a batch must; ADR
  // graph-operations-first-slice/0136 Amendment 1, item 2). One that throws is logged and its step's answer kept, as the
  // write path does for a single write.
  async afterCommit(data, inputs, context) {
    const given = B.parseSteps(inputs.steps);
    // What several steps owe is built once, by the last of them (ADR graph-operations-first-slice/0140 Decision 4).
    const owed = B.refreshOnce(data.steps);
    const answers = [];
    for (const [i, s] of data.steps.entries()) {
      const hook = B.KINDS[s.op].declaration.afterCommit;
      let done = owed.data[i];
      if (typeof hook === 'function') {
        try {
          const loaded = B.KINDS[s.op].declaration;
          done = await hook(done, B.resolve(given[s.index].inputs || {}, B.keyInputsOf(loaded), (label) => data.labels[label]), context);
        } catch (e) { console.error(`[operations] graph batch: step ${s.index} (${s.op}): work after the commit failed: ${(e && e.message) || e}`); }
      }
      answers.push(done);
    }
    // A long answer shortened last, since the hooks above read the whole of it (Decision 3).
    const steps = owed.settle(answers).map((d, i) => {
      const s = data.steps[i];
      const { short } = B.KINDS[s.op];
      return { ...s, data: short ? short(d) : d };
    });
    return { ...data, steps };
  },

  async apply(inputs, ctx) {
    const { findOperation } = require('../../index');
    const { checkInputs } = require('../../inputs');
    const W = require('../../write');

    // Pass 1: every step checked before any statement (Decision 4).
    const planned = B.checkSteps(B.parseSteps(inputs.steps), { findOperation, checkInputs, access: module.exports.access });

    // Pass 2: each step through writeStep, in this transaction (Decisions 4, 6 and 8). The id its entries hold is made
    // here, inside the run, so a run again makes a new one (the owner's ruling 1).
    const batchId = randomUUID();
    const labels = new Map();
    const steps = [];
    let last = null;
    for (const p of planned) {
      const step = { index: p.index, op: p.op, as: p.as };
      let data;
      try {
        const checked = checkInputs(p.loaded, B.resolve(p.inputs, p.keys, (label) => labels.get(label)), 'body');
        if (!checked.ok) throw refusal(checked.refusal.code, checked.refusal.error, { input: checked.refusal.input });
        // The time the step starts, as a single write takes it; never at or before the step before it.
        let at = new Date().toISOString();
        if (last !== null && Date.parse(at) <= Date.parse(last)) at = new Date(Date.parse(last) + 1).toISOString();
        last = at;
        data = await W.writeStep(ctx.tx, p.loaded, checked.inputs, ctx, at, { id: batchId, index: p.index });
      } catch (e) {
        throw B.onStep(e, step);
      }
      if (p.as !== null) {
        const key = p.kind.made(data);
        if (typeof key !== 'string' || !key) throw new Error(`step ${p.index} (${p.op}): it answered no key for its label ${p.as}`);
        labels.set(p.as, key);
      }
      steps.push({ ...step, data });
    }
    const changed = steps.filter((s) => s.data && s.data.change).length;
    const counts = { steps: steps.length, changed, unchanged: steps.length - changed };
    if (inputs.dryRun === true) return { dryRun: true, data: { dryRun: true, ...B.asDry(steps, labels), counts }, changes: [] };
    return { data: { dryRun: false, steps, labels: Object.fromEntries(labels), counts }, changes: [] };
  },
};
