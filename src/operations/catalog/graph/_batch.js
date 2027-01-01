'use strict';
/**
 * What graph batch keeps beside its declaration (story graph-operations-first-slice #79, ADR
 * graph-operations-first-slice/0079 Decisions 1 to 6 and 11):
 *
 *   KINDS                  the step kinds, one row each: its declaration, and `made`, how to read the key of the node
 *                          the step made from its answer, or null for a kind that makes no node (Decision 11); a kind
 *                          whose own answer is long has `short`, what the batch answers of it, and one whose steps
 *                          owe the same node's stored JSON has `sharesRefresh` (ADR graph-operations-first-slice/0140
 *                          Decisions 3 and 4)
 *   refreshOnce(steps)     each step's data, with a node that several sharesRefresh steps list left to the last of them,
 *                          and settle(done), which puts it back on each step's list when that last refresh left it behind
 *   MAX_STEPS, MAX_CHARS   the caps (Decision 2), read at each call, so a test may shrink them in its own process
 *   LABEL                  a label's form (Decision 3)
 *   CUT, clip(text)        the caller's text a refusal repeats (an op, a label, a stray key, a reference), cut to its
 *                          first CUT characters and an ellipsis, so a long one isn't sent back whole (review round 1)
 *   the batch's own refusals, and stepRefusals(kinds) and stepGuards(): what the kinds refuse and the rules they name,
 *                          for the declaration, so a kind's refusals reach it through the table (Decision 1)
 *   parseSteps(raw)        the input as steps: size, then texts read, each entry's shape, then the count (Decision 4)
 *   keyInputsOf(op)        the inputs of an operation that take a tapestryKey, read from its declaration (Q4)
 *   isRef(value)           whether a value is a reference, { ref: '<label>' } and nothing else (Decision 5)
 *   resolve(inputs, keys, keyOf)  the inputs with each reference in a key input replaced by keyOf(label)
 *   checkSteps(steps, { findOperation, checkInputs, access })  pass 1: each step's kind, label, references and
 *                          inputs; a kind whose loaded access isn't the batch's fails it (Decision 11)
 *   onStep(err, step)      what a step's refusal or failure becomes: the same refusal with `step`, or the same error
 *                          the step threw, the step named at the front of its words, so its class, code and the
 *                          driver's `retriable` stay and a transient error is still run again (Decisions 6 and 10)
 *
 * It holds no Cypher, runs no guard and calls no step's helpers: batch.js runs each step through write.js's writeStep,
 * as the step's own call runs. Like the other _*.js modules it opens nothing when it loads, and its name starts with
 * `_`, so the loader skips it.
 */

const { refusal, isRefusal } = require('../../refusal');
const { KEY_PATTERN } = require('./_nodes');

/**
 * What a batch answers of a create-concept step: the single call's answer, fewer of its fields, each at the path it has
 * there (ADR graph-operations-first-slice/0140 Decision 3). A whole answer is about 5,000 characters, most of it the keys
 * of nodes a builder never names; graph describe-concept gives them, and graph history the step's change entry.
 */
function shortConcept(data) {
  const c = data.concept;
  return {
    outcome: data.outcome,
    concept: { conceptHeader: c.conceptHeader, nodes: { superset: c.nodes ? c.nodes.superset : null }, names: c.names, slug: c.slug, key: c.key, firmware: c.firmware, light: c.light },
    differs: data.differs,
    similar: data.similar.map((s) => ({ concept: s.concept, names: s.names, own: s.own, firmware: s.firmware, match: s.match })),
    moreSimilar: data.moreSimilar,
    // On created the note is the same words for every concept, and the batch's description says them.
    ...(data.outcome === 'already-exists' && data.note ? { note: data.note } : {}),
    cacheOutOfDate: data.cacheOutOfDate,
    cacheNotRebuilt: data.cacheNotRebuilt,
  };
}

const KINDS = Object.freeze({
  'create-element': Object.freeze({
    declaration: require('./create-element'),
    made: (data) => (data && data.element && typeof data.element.tapestryKey === 'string' ? data.element.tapestryKey : null),
  }),
  'add-relationship': Object.freeze({ declaration: require('./add-relationship'), made: null }),
  // ADR tapestry-explorer-change/0002: with add-relationship, a batch moves one end of a relationship, all or nothing.
  'remove-relationship': Object.freeze({ declaration: require('./remove-relationship'), made: null }),
  // ADR graph-operations-first-slice/0136 Amendment 1: a readable value is changed with every element that holds it.
  'update-node': Object.freeze({ declaration: require('./update-node'), made: null }),
  'update-concept': Object.freeze({ declaration: require('./update-concept'), made: null }),
  // Story graph-operations-first-slice #140, ADR graph-operations-first-slice/0140 Decision 1: a concept is made and put
  // under another in one call. Its label names its header, which link-set takes for its superset (Decision 2).
  'create-concept': Object.freeze({
    declaration: require('./create-concept'),
    made: (data) => (data && data.concept && typeof data.concept.conceptHeader === 'string' ? data.concept.conceptHeader : null),
    short: shortConcept,
    sharesRefresh: true,
  }),
  'link-set': Object.freeze({ declaration: require('./link-set'), made: null }),
});

// The caps (Decision 2). Exported as properties, which parseSteps reads at each call.
const MAX_STEPS = 500;
const MAX_CHARS = 5000000;
const LABEL = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
// Past any real kind or label: the caller's text a refusal repeats is cut here.
const CUT = 80;
const STEP_KEYS = Object.freeze(['op', 'as', 'inputs']);
// What a reference stands for in pass 1, where no step has run: a key of the right form that names nothing.
const STAND_IN = '00000000-0000-4000-8000-000000000000';

const count = (n) => Number(n).toLocaleString('en-US');
// The kinds as English joins them: "a and b", "a, b and c".
const inWords = (k, and = 'and') => (k.length < 2 ? k.join('') : `${k.slice(0, -1).join(', ')} ${and} ${k[k.length - 1]}`);
const kindsInWords = () => inWords(Object.keys(KINDS));
/** The kinds whose step makes a node, so takes a label, and those that make none. */
const LABELLED = Object.freeze(Object.keys(KINDS).filter((k) => KINDS[k].made));
const UNLABELLED = Object.freeze(Object.keys(KINDS).filter((k) => !KINDS[k].made));
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const clip = (text) => (text.length > CUT ? `${text.slice(0, CUT)}…` : text);
// The caller's value in words: text cut, then quoted; anything else as its JSON text, cut.
const quote = (x) => (typeof x === 'string' ? JSON.stringify(clip(x)) : clip(JSON.stringify(x) === undefined ? String(x) : JSON.stringify(x)));
const shapeOf = (x) => (x === null ? 'null' : Array.isArray(x) ? 'a list' : typeof x === 'string' ? 'text' : `a ${typeof x}`);

// ── the batch's own refusals (Decisions 2 and 4) ──
const STEP_NOT_ALLOWED = Object.freeze({ code: 'step-not-allowed', status: 400, when: `A step whose op is missing or names no step kind: ${kindsInWords()}` });
const BAD_STEPS = Object.freeze({ code: 'bad-steps', status: 400, when: "Steps that can't be read: a text that isn't JSON, an entry that is no object once its text is read, no steps at all, a step key other than op, as and inputs, or inputs that aren't an object" });
const BAD_LABEL = Object.freeze({ code: 'bad-label', status: 400, when: `A label (as) an earlier step has, on a step that makes no node (${inWords(UNLABELLED, 'or')}), or not a letter then letters, digits, _ or -, at most 64 characters` });
const UNKNOWN_LABEL = Object.freeze({ code: 'unknown-label', status: 400, when: 'A reference (an object whose one key is ref) to a label no earlier step has: none, a later step\'s, or the step\'s own' });
const TOO_MANY_STEPS = Object.freeze({ code: 'too-many-steps', status: 413, when: `More than ${count(MAX_STEPS)} steps; send the rest in another call` });
const STEPS_TOO_LARGE = Object.freeze({ code: 'steps-too-large', status: 413, when: `Steps longer than ${count(MAX_CHARS)} characters as JSON text; send them in more than one call` });
const OWN_REFUSALS = Object.freeze([STEP_NOT_ALLOWED, BAD_STEPS, BAD_LABEL, UNKNOWN_LABEL, TOO_MANY_STEPS, STEPS_TOO_LARGE]);

/** Every refusal the kinds declare (KINDS, or a table of that shape), one for each code; a code two kinds share must
 * have one status, and names both. */
function stepRefusals(kinds = KINDS) {
  const byCode = new Map();
  for (const [kind, { declaration }] of Object.entries(kinds)) {
    for (const r of declaration.refusals || []) {
      const had = byCode.get(r.code);
      if (had && had.status !== r.status) throw new Error(`graph batch: its step kinds refuse ${r.code} at two statuses, ${had.status} and ${r.status}`);
      if (had) had.whens.push(`from ${kind}: ${r.when}`);
      else byCode.set(r.code, { code: r.code, status: r.status, whens: [`From ${kind}: ${r.when}`] });
    }
  }
  return [...byCode.values()].map(({ code, status, whens }) => Object.freeze({ code, status, when: whens.join('; ') }));
}

/** Each rule the kinds' guards name, once, with no items: each step's own guards run in writeStep (Decision 1). */
function stepGuards() {
  const rules = [];
  for (const { declaration } of Object.values(KINDS)) for (const g of declaration.guards || []) if (!rules.includes(g.rule)) rules.push(g.rule);
  return rules.map((rule) => Object.freeze({ rule, items: () => [] }));
}

/** A step as its refusal names it: { index, op, as }, op and as null unless the step gave them as text, each cut. */
function stepFacts(s, index) {
  return {
    index,
    op: isObject(s) && typeof s.op === 'string' ? clip(s.op) : null,
    as: isObject(s) && typeof s.as === 'string' ? clip(s.as) : null,
  };
}

/** The input, as it came, read into steps: size first, then each text, each entry's shape, then the count. */
function parseSteps(raw) {
  const list = Array.isArray(raw) ? raw : [raw];
  const size = JSON.stringify(list).length;
  const maxChars = module.exports.MAX_CHARS;
  if (size > maxChars) {
    throw refusal(STEPS_TOO_LARGE.code, `The steps are ${count(size)} characters as JSON text, and a batch takes at most ${count(maxChars)}. Send them in more than one call.`, { input: 'steps' });
  }
  const steps = [];
  list.forEach((entry, i) => {
    if (typeof entry !== 'string') { steps.push(entry); return; }
    let parsed;
    try { parsed = JSON.parse(entry); } catch (e) {
      throw refusal(BAD_STEPS.code, `Entry ${i} of steps is text that isn't JSON (${e.message}). Give a step, the JSON text of a step, or the JSON text of a list of steps.`, { input: 'steps' });
    }
    if (Array.isArray(parsed)) steps.push(...parsed);
    else steps.push(parsed);
  });
  steps.forEach((s, index) => {
    if (!isObject(s)) throw refusal(BAD_STEPS.code, `Step ${index} is ${shapeOf(s)}, not an object. A step is an object with op, inputs and, if wanted, as.`, { input: 'steps', step: stepFacts(s, index) });
    const stray = Object.keys(s).filter((k) => !STEP_KEYS.includes(k));
    if (stray.length) {
      throw refusal(BAD_STEPS.code, `Step ${index} has ${stray.slice(0, 5).map(quote).join(', ')}${stray.length > 5 ? ` and ${stray.length - 5} more` : ''}, which a step doesn't take. A step's keys are op, as and inputs, and its operation's inputs go in inputs.`, { input: 'steps', step: stepFacts(s, index) });
    }
    if (s.inputs !== undefined && !isObject(s.inputs)) {
      throw refusal(BAD_STEPS.code, `Step ${index}'s inputs are ${shapeOf(s.inputs)}; they must be an object of its operation's inputs.`, { input: 'steps', step: stepFacts(s, index) });
    }
  });
  if (!steps.length) throw refusal(BAD_STEPS.code, 'There are no steps. Give at least one.', { input: 'steps' });
  const maxSteps = module.exports.MAX_STEPS;
  if (steps.length > maxSteps) {
    throw refusal(TOO_MANY_STEPS.code, `${count(steps.length)} steps were sent, and a batch takes at most ${count(maxSteps)}. Send the rest in another call.`, { input: 'steps' });
  }
  return steps;
}

/**
 * The inputs of a loaded operation (or a declaration) that take a tapestryKey: those whose pattern is KEY_PATTERN, but
 * `ruling`, the owner's ruling a step cites, which names no node a step makes (ADR graph-operations-first-slice/0100
 * Decision 2): a reference there is no key, and the step's input check refuses it.
 */
function keyInputsOf(op) {
  return Object.entries((op && op.inputs) || {})
    .filter(([name, input]) => name !== 'ruling' && input && input.schema && input.schema.pattern === KEY_PATTERN)
    .map(([name]) => name);
}

/** A reference: an object with exactly one key, ref, whose value is text. */
function isRef(value) {
  return isObject(value) && Object.keys(value).length === 1 && typeof value.ref === 'string';
}

/** A copy of `inputs` with each reference in one of `keys` replaced by keyOf(label). Nothing else is touched. */
function resolve(inputs, keys, keyOf) {
  const out = { ...inputs };
  for (const name of keys) if (isRef(out[name])) out[name] = keyOf(out[name].ref);
  return out;
}

/**
 * Pass 1 (Decision 4), before any statement: for each step in order, its kind, its label, its references and its
 * operation's input check, with each reference standing in as a key of the right form. The first refusal is thrown.
 * @returns {{ index, op, as, inputs, loaded, kind, keys }[]} the steps, each with its loaded operation and key inputs
 */
function checkSteps(steps, { findOperation, checkInputs, access }) {
  const labels = new Map();
  return steps.map((s, index) => {
    const step = stepFacts(s, index);
    const name = typeof s.op === 'string' ? s.op : null;
    if (name === null || !Object.prototype.hasOwnProperty.call(KINDS, name)) {
      const what = s.op === undefined ? 'has no op' : `has the op ${quote(s.op)}, which is no step kind`;
      throw refusal(STEP_NOT_ALLOWED.code, `Step ${index} ${what}. A step's op is ${kindsInWords()}.`, { input: 'steps', step });
    }
    const kind = KINDS[name];
    const loaded = findOperation('graph', name);
    if (!loaded) throw new Error(`step ${index} (${name}): graph ${name} isn't loaded, so no step of it can run`);
    // Decision 11: a batch never opens a write to anyone its own call isn't for. A table row that breaks this fails
    // every batch with a step of that kind, whatever the tests say.
    if (loaded.access !== access) {
      throw new Error(`step ${index} (${name}): graph ${name} is for ${loaded.access} and graph batch is for ${access}, so no step of it can run in a batch`);
    }
    const as = s.as === undefined || s.as === null ? null : s.as;
    if (as !== null) {
      if (typeof as !== 'string' || !LABEL.test(as)) {
        throw refusal(BAD_LABEL.code, `Step ${index}'s label ${quote(as)} isn't one: a label is a letter, then letters, digits, _ or -, at most 64 characters.`, { input: 'steps', step });
      }
      if (!kind.made) throw refusal(BAD_LABEL.code, `Step ${index} is ${name}, which makes no node, so it takes no label.`, { input: 'steps', step });
      if (labels.has(as)) throw refusal(BAD_LABEL.code, `Step ${index}'s label ${as} is step ${labels.get(as)}'s already. Each label names one step.`, { input: 'steps', step });
    }
    const inputs = s.inputs === undefined ? {} : s.inputs;
    const keys = keyInputsOf(loaded);
    for (const input of keys) {
      const v = inputs[input];
      if (isRef(v) && !labels.has(v.ref)) {
        throw refusal(UNKNOWN_LABEL.code, `Step ${index}'s ${input} names the label ${quote(v.ref)}, which no earlier step has. A reference names a step before it.`, { input: 'steps', step });
      }
    }
    const checked = checkInputs(loaded, resolve(inputs, keys, () => STAND_IN), 'body');
    if (!checked.ok) throw refusal(checked.refusal.code, checked.refusal.error, { input: checked.refusal.input, step });
    if (as !== null) labels.set(as, index);
    return { index, op: name, as, inputs, loaded, kind, keys };
  });
}

/** Added to a step's refusal, which speaks of its own step alone (ADR graph-operations-first-slice/0140 Amendment 1). */
const NOTHING_KEPT = 'The whole batch was refused, and no step of it was kept.';

/**
 * A step's refusal, as the batch's: the same, with `step`, and a sentence saying no step was kept. Its failure: the same error object the step threw, with the
 * step at the front of its message, so its class, `code`, the driver's `retriable` and the rest stay. graph.js's
 * writeTransaction runs the work again only for a Neo4jError it takes as retriable, such as a deadlock, and applyWrite
 * only for EntityNotFound by its code (Decisions 6 and 10; review round 1, finding 1). A throw that is no Error, or an
 * Error whose message can't be set, becomes a new Error naming the step, with the old one as its cause and its code.
 */
function onStep(err, step) {
  if (isRefusal(err)) return refusal(err.code, `${err.message} ${NOTHING_KEPT}`, { ...(err.extra || {}), step });
  const at = `step ${step.index} (${step.op}): `;
  if (err instanceof Error) {
    try {
      err.message = `${at}${err.message}`;
      if (err.message.startsWith(at)) return err;
    } catch { /* a frozen error: wrapped below */ }
  }
  const e = new Error(`${at}${(err && err.message) || String(err)}`, { cause: err });
  if (err && err.code !== undefined) e.code = err.code;
  return e;
}

/**
 * What the batch's steps owe the Tapestry LMDB after the commit, each node once (ADR graph-operations-first-slice/0140
 * Decision 4). Every create-concept step lists property's superset, whose entry names every property on the instance, so
 * building it once a step takes longer the more there are. All of the steps are committed by then, so the last step's
 * refresh of it is right for them all.
 * @param steps the batch's steps, each { op, data }
 * @returns {{ data: object[], settle: (done: object[]) => object[] }} `data`, each step's, to hand its afterCommit; and
 *   settle, given what those answered, puts a node still behind back on the list of each step that owed it
 */
function refreshOnce(steps) {
  const owes = (s) => Boolean(KINDS[s.op].sharesRefresh && s.data && Array.isArray(s.data.cacheNotRebuilt));
  const last = new Map();
  steps.forEach((s, i) => { if (owes(s)) for (const n of s.data.cacheNotRebuilt) last.set(n.key, i); });
  const leaves = (s, i) => (owes(s) ? s.data.cacheNotRebuilt.filter((n) => last.get(n.key) !== i) : []);
  return {
    data: steps.map((s, i) => (leaves(s, i).length ? { ...s.data, cacheNotRebuilt: s.data.cacheNotRebuilt.filter((n) => last.get(n.key) === i) } : s.data)),
    settle: (done) => done.map((d, i) => {
      const behind = leaves(steps[i], i).map((n) => (done[last.get(n.key)].cacheNotRebuilt || []).find((x) => x.key === n.key)).filter(Boolean);
      return behind.length ? { ...d, cacheOutOfDate: true, cacheNotRebuilt: [...d.cacheNotRebuilt, ...behind] } : d;
    }),
  };
}

/**
 * A dry run's steps and labels (ADR graph-operations-first-slice/0140 Amendment 1). Everything rolls back, so no step has
 * a change entry, nothing is behind in the Tapestry LMDB, and a label is answered only when the node it names was there.
 */
function asDry(steps, labels) {
  const answered = steps.map((s) => {
    const { short } = KINDS[s.op];
    const data = { ...(short ? short(s.data) : s.data) };
    if ('change' in data) data.change = null;
    if ('cacheOutOfDate' in data) data.cacheOutOfDate = false;
    if ('cacheNotRebuilt' in data) data.cacheNotRebuilt = [];
    return { ...s, data };
  });
  const there = steps.filter((s) => s.as !== null && s.data.outcome === 'already-exists').map((s) => [s.as, labels.get(s.as)]);
  return { steps: answered, labels: Object.fromEntries(there) };
}

module.exports = {
  KINDS, LABELLED, inWords, refreshOnce, asDry, NOTHING_KEPT, MAX_STEPS, MAX_CHARS, LABEL, STAND_IN, CUT, clip,
  STEP_NOT_ALLOWED, BAD_STEPS, BAD_LABEL, UNKNOWN_LABEL, TOO_MANY_STEPS, STEPS_TOO_LARGE, OWN_REFUSALS,
  stepRefusals, stepGuards, parseSteps, keyInputsOf, isRef, resolve, checkSteps, onStep, count,
};
