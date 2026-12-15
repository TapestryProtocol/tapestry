/**
 * The rules every change in the Explorer shares (story tapestry-explorer-change #4; ADR tapestry-explorer-change/0004
 * Decisions 1, 3 and 5 to 7). Nothing here knows about elements: the forms of later changes (a concept, a property, a
 * relationship, a set, a word's fields) use the same rules.
 *
 *   canChange(access, role)                     whether a reader of `role` sees a control for an operation of `access`
 *   formFields(properties, schema, sectionKey)  one entry for each input a form shows: { field, label, input,
 *                                               required, description, examples, enumerates }
 *   slugOf(name)                                the slug create-element makes of a name, as src/lib/dtag.js's slug
 *                                               makes it after the name is trimmed and its white space folded
 *   fieldsOf(entries, values)                   the `fields` a form sends: what was given, nothing made up
 *   answerOf(status, body, networkError)        what an operation's answer means: done, gate, fields, held,
 *                                               unreached or refused (never the operation's own words)
 *   problemLine(problem, ctx)                   a problem's "Needs a change" words, by the design guide's rule
 *                                               ("How the Explorer words a problem"): { line, known }
 *   problemTargets(problems, entries, key)      where each problem stands: { fields, name, panel }
 *
 * Story tapestry-explorer-change #5 (ADR tapestry-explorer-change/0005 Decisions 2 and 3) adds the box under Name:
 *   LOOKUP_PAUSE                                the pause after the last keystroke before a lookup, the Nodes filter's
 *   nameKey(name)                               the name a lookup is keyed by: cleaned, lowercased; null when empty
 *   matchLine(match, ctx, WORDS)                a row's line in parts: its kind, who made it, its key cut to 8
 *   nameBox(answer, ctx, WORDS)                 the box from graph lookup-name's answer, or null: { taken, first,
 *                                               rows, more, newRow }
 *
 * Story tapestry-explorer-change #6 (ADR tapestry-explorer-change/0006 Decisions 2 and 5) adds the offer under a
 * required Description:
 *   descriptionOffer({ entries, properties,     null, or { property, show }: show is offer, not-own, firmware or
 *     firmware, author, gone })                 alone, in update-property's order of refusals
 *   authorWords(author, WORDS)                  CH70's {author}: "The instance's owner", or the key cut to 8
 *   notRequired(data, sectionKey, field)        a copy of describe-concept's answer with the field not required
 *   withoutRequired(problems, sectionKey, field) the problems without the field's required problem
 *   keepOrder(previous, entries)                the entries in the order the form opened with
 *
 * Story tapestry-explorer-change #7 (ADR tapestry-explorer-change/0007 Decisions 1 and 3 to 5) adds deleting a node:
 *   deleteAsks(role, data)                      whether a word's page asks delete-node's dry run if it may show
 *                                               "Delete {name}…": a writer, one of the instance's own words, an element
 *   deleteShown(answer)                         whether that dry run's answer shows the control: would-delete or blocked
 *   deleteRows(data)                            the confirm card's list: { rows, more }, ten rows at most
 *   DELETE_ROWS_SHOWN                           those ten
 *   blockedFills(reason)                        CH137's { one, count, first } from a holds-elements reason
 *   deleteOutcome(answer)                       what a dry run's or a delete's answer means: confirm, blocked, deleted,
 *                                               gone, gate, held, unreached or refused (never the operation's words)
 *
 * Story tapestry-explorer-change #15 (ADR tapestry-explorer-change/0015 Decisions 4 and 6 to 9) adds making a concept:
 *   conceptInputs(values)                       what the new-concept form sends: the name cleaned, Plural and
 *                                               Description only when not blank once trimmed
 *   conceptLine(match, WORDS)                   a concept row's line in parts: CH148's kind, who made it, its key cut to 8
 *   conceptBox(answer, ctx, WORDS)              the box from lookup-name's concept mode, or null, in nameBox's shape
 *   conceptToast(data, WORDS)                   the toast for create-concept's created or already-exists: { template,
 *                                               name, values, change, closeLabel, tick }
 *   conceptRefusalPlace(answer)                 where a refusal stands: name, plural, description or panel
 *   badNameLine(input, reason, n, WORDS)        CH154's line for bad-name, by the operation's own reason: { line, known }
 * and answerOf passes a refused answer's `input` (text) and `holder` (key-in-use's concept), never its error.
 *
 * The problem lines are the design guide's table. src/lib/explorerWords.js holds the same sentences as PROBLEM_LINES for
 * the words test; both are held to the guide by test/tapestry-explorer-change-lib.test.js (CL8, CW3). The limit words,
 * which the guide leaves "in words", are the test plan's, accepted at its gate.
 *
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerChange` alias in ui/vite.config.js.
 */

'use strict';

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);

// ── who sees a change control (Decision 1) ──

/** owner-and-admins for the owner and an admin; owner-only for the owner alone; nothing else for anyone. */
function canChange(access, role) {
  if (access === 'owner-and-admins') return role === 'owner' || role === 'admin';
  if (access === 'owner-only') return role === 'owner';
  return false;
}

// ── the form's fields (Decision 3) ──

/** The section of a wrapped JSON Schema the concept's key names, or null when the schema can't be read that way. */
function sectionOf(schema, sectionKey) {
  if (!isObject(schema) || !isObject(schema.properties)) return null;
  const s = schema.properties[sectionKey];
  return isObject(s) ? s : null;
}

/** The fields a form fills from the name input, and never shows inputs of their own. */
const FROM_NAME = ['name', 'slug'];

function inputOf(prop, fieldSchema) {
  if (prop.enumerates && typeof prop.enumerates.concept === 'string' && prop.enumerates.concept) return 'chooser';
  switch (prop.type) {
    case 'object':
    case 'array':
      return null;
    case 'boolean': return 'yesno';
    case 'number': return 'number';
    case 'integer': return 'integer';
    case 'string':
      if (prop.name === 'description') return 'textarea';
      if (fieldSchema.format === 'date') return 'date';
      return 'text';
    default:
      return prop.name === 'description' ? 'textarea' : 'text';
  }
}

/**
 * One entry for each top-level field of `properties` (describe-concept's), but name and slug, with the input what it
 * holds gives it; none for an object or a list. Required is the section's `required` list; with no usable JSON Schema,
 * nothing is. Required fields come first, then the rest, each in the properties' order.
 */
function formFields(properties, schema, sectionKey) {
  const section = sectionOf(schema, sectionKey);
  const required = new Set(section && Array.isArray(section.required) ? section.required : []);
  const fieldSchemas = section && isObject(section.properties) ? section.properties : {};
  const out = [];
  for (const prop of Array.isArray(properties) ? properties : []) {
    if (!prop || typeof prop.name !== 'string' || !Array.isArray(prop.path) || prop.path.length !== 1) continue;
    if (FROM_NAME.includes(prop.name)) continue;
    const fieldSchema = isObject(fieldSchemas[prop.name]) ? fieldSchemas[prop.name] : {};
    const input = inputOf(prop, fieldSchema);
    if (!input) continue;
    out.push({
      field: prop.name,
      label: prop.name,
      input,
      required: required.has(prop.name),
      description: typeof fieldSchema.description === 'string' && fieldSchema.description ? fieldSchema.description : (typeof prop.description === 'string' && prop.description ? prop.description : null),
      examples: Array.isArray(fieldSchema.examples) && fieldSchema.examples.length ? fieldSchema.examples : null,
      enumerates: input === 'chooser' ? prop.enumerates : null,
    });
  }
  return [...out.filter((e) => e.required), ...out.filter((e) => !e.required)];
}

// ── the name, the slug and the fields sent (Decision 5) ──

/** src/lib/dtag.js's slug, after the name is cleaned as create-element cleans it: trimmed, white space folded. */
function slugOf(name) {
  return String(name === undefined || name === null ? '' : name)
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

/**
 * The `fields` of a change: an empty or blank input is left out; a number input's text is a number when it is a finite
 * number in full, else it is sent as text, so the operation's type problem words it; Yes and No are true and false, and
 * no answer is left out; a chooser's value is sent as given. Nothing is made up for a field left empty.
 */
function fieldsOf(entries, values) {
  const given = isObject(values) ? values : {};
  const out = {};
  for (const e of Array.isArray(entries) ? entries : []) {
    const v = given[e.field];
    if (v === undefined || v === null) continue;
    if (e.input === 'yesno') {
      if (v === true || v === 'yes') out[e.field] = true;
      else if (v === false || v === 'no') out[e.field] = false;
      continue;
    }
    if (e.input === 'chooser') {
      if (typeof v === 'string' && v) out[e.field] = v;
      continue;
    }
    const text = String(v).trim();
    if (!text) continue;
    if ((e.input === 'number' || e.input === 'integer') && NUMBER.test(text) && Number.isFinite(Number(text))) {
      out[e.field] = Number(text);
      continue;
    }
    out[e.field] = text;
  }
  return out;
}

// ── what an answer means (Decision 6) ──

const FIELD_CODES = ['invalid-fields', 'value-not-allowed'];
const GATE_CODES = ['sign-in-required', 'not-allowed'];

/**
 * { kind: 'done', data } | { kind: 'gate', status } | { kind: 'fields', code, problems } | { kind: 'held' } |
 * { kind: 'unreached' } | { kind: 'refused', code, input?, holder? }. No kind carries the operation's error text. A
 * refusal's `input` is passed when it is text, and `holder` ({ tapestryKey, name, key }) when it is an object (ADR
 * tapestry-explorer-change/0015 Decision 4).
 */
function answerOf(status, body, networkError) {
  const b = isObject(body) ? body : null;
  const code = b && typeof b.code === 'string' ? b.code : null;
  if (status >= 200 && status <= 299 && b && b.success === true) return { kind: 'done', data: b.data === undefined ? null : b.data };
  // A held change keeps the protected concepts the refusal names, when it names them as a list (ADR 0007 Decision 5).
  if (code === 'protected-concept') return Array.isArray(b.concepts) ? { kind: 'held', concepts: b.concepts.filter((c) => typeof c === 'string') } : { kind: 'held' };
  if ((status === 401 || status === 403) && (!code || GATE_CODES.includes(code))) return { kind: 'gate', status };
  if (code && FIELD_CODES.includes(code) && b && Array.isArray(b.problems) && b.problems.length) {
    return { kind: 'fields', code, problems: b.problems.filter(isObject) };
  }
  if (!status || status >= 500 || status === 408 || networkError) return { kind: 'unreached' };
  const refused = { kind: 'refused', code };
  if (b && typeof b.input === 'string') refused.input = b.input;
  if (b && isObject(b.holder)) refused.holder = { tapestryKey: b.holder.tapestryKey, name: b.holder.name, key: b.holder.key };
  return refused;
}

// ── each problem's words (Decision 7; the design guide's table) ──

const LINES = {
  required: 'the JSON Schema of the concept **{concept}** requires {field}.',
  requires: 'the JSON Schema of the concept **{concept}** requires {what} here.',
  oneOf: 'the JSON Schema of the concept **{concept}** requires one of: {values}.',
  format: 'the JSON Schema of the concept **{concept}** requires {what} here, in the form {example}.',
  enumerated: '{value} is not one of the elements of {concept}. Choose an element of {concept}.',
  example: 'For example: {first example}.',
  fallback: 'The JSON Schema reports a problem with {field} that the Explorer has no sentence for.',
};
// CH24's words for what a field holds.
const TYPE_WORDS = { number: 'a number', integer: 'a number', string: 'text', boolean: 'yes or no', array: 'a list' };
// The fixed table of the formats the JSON Schema standard defines that the Explorer words.
const FORMATS = {
  date: ['a date', '2021-04-02'],
  'date-time': ['a date and time', '2021-04-02T09:30:00Z'],
  email: ['an email address', 'name@example.com'],
  uri: ['a web address', 'https://example.com'],
};
const count = (n, one, many) => `${n} ${Number(n) === 1 ? one : many}`;
// The limits, in words (the test plan's, accepted at its gate).
const LIMITS = {
  minLength: (p) => `at least ${count(p.limit, 'character', 'characters')}`,
  maxLength: (p) => `at most ${count(p.limit, 'character', 'characters')}`,
  minimum: (p) => `a number of at least ${p.limit}`,
  maximum: (p) => `a number of at most ${p.limit}`,
  exclusiveMinimum: (p) => `a number above ${p.limit}`,
  exclusiveMaximum: (p) => `a number below ${p.limit}`,
  multipleOf: (p) => `a multiple of ${p.multipleOf}`,
  pattern: (p) => `text that matches the pattern ${p.pattern}`,
  minItems: (p) => `at least ${count(p.limit, 'item', 'items')}`,
  maxItems: (p) => `at most ${count(p.limit, 'item', 'items')}`,
};
const valueText = (v) => (typeof v === 'string' ? v : JSON.stringify(v));
const firstType = (t) => (Array.isArray(t) ? t : String(t).split(',')).map((x) => String(x).trim()).find((x) => x && x !== 'null') || null;

/** The rule's words for a problem, or null when the Explorer has no rule for it. */
function ruled(problem, ctx) {
  const p = isObject(problem.params) ? problem.params : {};
  const concept = ctx.concept;
  if (problem.keyword === null || problem.keyword === undefined) {
    // A value an enumerated field does not allow (value-not-allowed): named by the concept its values come from.
    if (!Array.isArray(p.values)) return null;
    const source = ctx.source || (isObject(p.source) && typeof p.source.name === 'string' ? p.source.name : null);
    if (!source) return null;
    return fill(LINES.enumerated, { value: p.values.map(valueText).join(', '), concept: source });
  }
  switch (problem.keyword) {
    case 'required':
      return typeof p.missingProperty === 'string' ? fill(LINES.required, { concept, field: p.missingProperty }) : null;
    case 'type': {
      const what = TYPE_WORDS[firstType(p.type)];
      return what ? fill(LINES.requires, { concept, what }) : null;
    }
    case 'enum':
      return Array.isArray(p.allowedValues) ? fill(LINES.oneOf, { concept, values: p.allowedValues.map(valueText).join(', ') }) : null;
    case 'const':
      return 'allowedValue' in p ? fill(LINES.oneOf, { concept, values: valueText(p.allowedValue) }) : null;
    case 'format': {
      const f = FORMATS[p.format];
      return f ? fill(LINES.format, { concept, what: f[0], example: f[1] }) : null;
    }
    default: {
      const words = LIMITS[problem.keyword];
      if (!words) return null;
      const what = words(p);
      return /undefined/.test(what) ? null : fill(LINES.requires, { concept, what });
    }
  }
}

/**
 * The words under an input with a problem (CH45's {what the JSON Schema requires}): the rule's line, then the field's
 * own first example, else its description, when its author wrote one. A keyword with no rule gives the guide's fallback
 * line, and `known` false, so the page adds "Show the technical details". ctx: { concept, entry, sectionKey, source }.
 */
function problemLine(problem, ctx = {}) {
  const pr = isObject(problem) ? problem : {};
  const c = isObject(ctx) ? ctx : {};
  const rule = ruled(pr, c);
  const line = rule || fill(LINES.fallback, { field: typeof pr.field === 'string' ? pr.field : String(pr.path || '') });
  const entry = isObject(c.entry) ? c.entry : null;
  let hint = '';
  if (entry && Array.isArray(entry.examples) && entry.examples.length) hint = ` ${fill(LINES.example, { 'first example': valueText(entry.examples[0]) })}`;
  else if (entry && typeof entry.description === 'string' && entry.description) hint = ` ${entry.description}`;
  return { line: `${line}${hint}`, known: Boolean(rule) };
}

/**
 * Where each problem stands: under its field's input (`fields`, by field), under Name for the section's name or slug,
 * which the name gives (`name`), or in the panel, for a field with no input or a problem outside the section (`panel`).
 */
function problemTargets(problems, entries, sectionKey) {
  const inputs = new Set((Array.isArray(entries) ? entries : []).map((e) => e.field));
  const out = { fields: {}, name: [], panel: [] };
  const lead = `${sectionKey}.`;
  for (const p of Array.isArray(problems) ? problems : []) {
    const field = isObject(p) && typeof p.field === 'string' ? p.field : '';
    const top = field.startsWith(lead) ? field.slice(lead.length).split('.')[0] : null;
    if (top && FROM_NAME.includes(top)) out.name.push(p);
    else if (top && inputs.has(top)) (out.fields[top] = out.fields[top] || []).push(p);
    else out.panel.push(p);
  }
  return out;
}

// ── the name is taken (story tapestry-explorer-change #5; ADR tapestry-explorer-change/0005 Decisions 2 and 3) ──

/** How long the Explorer waits after the last keystroke before it looks a name up: the Nodes filter's pause. */
const LOOKUP_PAUSE = 300;

/** The name as a lookup is keyed: trimmed, its white space folded as create-element's cleanName folds it, lowercased. */
function nameKey(name) {
  if (name === undefined || name === null) return null;
  const k = String(name).replace(/\s+/g, ' ').trim().toLowerCase();
  return k || null;
}

/** A key or a pubkey cut to its first 8 characters and "…", as explorerNonWord.cutPubkey cuts one. */
const cut8 = (s) => (typeof s === 'string' && s ? `${s.slice(0, 8)}…` : '');

/** A template's parts [{ text, bold }], its slots filled, bold between "**". */
function boldParts(template, values) {
  return String(template).split('**').map((seg, i) => ({ text: fill(seg, values), bold: i % 2 === 1 })).filter((p) => p.text !== '');
}

const conceptsOfMatch = (m) => (Array.isArray(m && m.concepts) ? m.concepts : []);
const inThis = (m, conceptKey) => m.inConcept === true || conceptsOfMatch(m).some((c) => c && c.tapestryKey === conceptKey);

/**
 * A row's second line in parts [{ text, bold, mono }]: '{kind} · made by {who} · {key}' (CH39line). The kind is K5
 * with this concept's name for a node in it; else K5 or K6 over its concepts other than the concept word; K24 for a
 * placeholder, K27 for a node outside every concept. Who is "you" for the instance's own node, else its author cut to 8.
 * The author cut to 8 and the key are `mono`.
 */
function matchLine(match, ctx, WORDS) {
  const m = isObject(match) ? match : {};
  const c = isObject(ctx) ? ctx : {};
  let kind;
  if (m.kind === 'placeholder') kind = [{ text: WORDS.K24, bold: false }];
  else if (m.kind === 'outside') kind = [{ text: WORDS.K27, bold: false }];
  else if (inThis(m, c.conceptKey)) kind = boldParts(WORDS.K5, { concept: c.conceptName || WORDS.X84 });
  else {
    const all = conceptsOfMatch(m);
    const others = all.filter((x) => x && x.tapestryKey !== c.wordKey);
    const list = others.length ? others : all;
    kind = list.length === 1 ? boldParts(WORDS.K5, { concept: list[0].name || WORDS.X84 }) : boldParts(WORDS.K6, { n: list.length });
  }
  const who = m.own === true ? 'you' : cut8(m.author);
  const [before, after] = String(WORDS.CH39line).split('{kind}');
  const tail = String(after).split(/(\{who\}|\{key\})/).flatMap((seg) => {
    if (seg === '{who}') return [{ text: who, bold: false, mono: m.own !== true }];
    if (seg === '{key}') return [{ text: cut8(m.tapestryKey), bold: false, mono: true }];
    return boldParts(seg, {});
  }).filter((p) => p.text !== '');
  return [
    ...boldParts(before, {}),
    ...kind,
    ...tail,
  ];
}

const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * The box under Name, from graph lookup-name's answer: null when there is nothing to show, else { taken, first, rows,
 * more, newRow }. `taken` when the answer has a repeat: first is then CH42, the repeat's row comes first and there is no
 * new row. Otherwise first is CH38, for one match or several. Rows in this concept offer Open (CH39), the rest Add
 * (CH40); each group runs by name by code point, then by key, no key twice. `more` counts the matches past the page.
 */
function nameBox(answer, ctx, WORDS) {
  if (!isObject(answer)) return null;
  const c = isObject(ctx) ? ctx : {};
  const matches = (Array.isArray(answer.matches) ? answer.matches : []).filter((m) => isObject(m) && typeof m.tapestryKey === 'string');
  const repeat = isObject(answer.repeat) && typeof answer.repeat.tapestryKey === 'string' ? answer.repeat : null;
  if (!matches.length && !repeat) return null;
  const typed = String(c.typed === undefined || c.typed === null ? '' : c.typed).replace(/\s+/g, ' ').trim() || answer.name || '';
  const conceptName = c.conceptName || WORDS.X84;
  const lineCtx = { conceptKey: c.conceptKey, conceptName, wordKey: answer.wordKey };

  const seen = new Set(repeat ? [repeat.tapestryKey] : []);
  const rest = [];
  for (const m of matches) {
    if (seen.has(m.tapestryKey)) continue;
    seen.add(m.tapestryKey);
    rest.push(m);
  }
  const sort = (list) => list.slice().sort((a, b) => byCodePoint(a.name || '', b.name || '') || byCodePoint(a.tapestryKey, b.tapestryKey));
  const ordered = [
    ...(repeat ? [repeat] : []),
    ...sort(rest.filter((m) => inThis(m, c.conceptKey))),
    ...sort(rest.filter((m) => !inThis(m, c.conceptKey))),
  ];
  const rows = ordered.map((m) => {
    const open = m === repeat || inThis(m, c.conceptKey);
    const name = m.name || typed;
    return {
      key: m.tapestryKey,
      name,
      line: matchLine(m, lineCtx, WORDS),
      control: open ? 'open' : 'add',
      controlText: open ? fill(WORDS.CH39, { name }) : fill(WORDS.CH40, { name, concept: conceptName }),
    };
  });

  const total = Number.isFinite(answer.total) ? answer.total : matches.length;
  const n = total + (repeat && !matches.some((m) => m.tapestryKey === repeat.tapestryKey) ? 1 : 0);
  const more = Math.max(0, n - rows.length);
  const taken = !!repeat;
  let first;
  // CH42 names the element already made by its own name, which may differ from the typed spelling (owner's decision,
  // review 1 of story #5); CH38 and CH41 keep the typed name.
  if (taken) first = fill(WORDS.CH42, { name: repeat.name || typed, concept: conceptName });
  else {
    const words = ordered.every((m) => m.kind === 'word');
    first = n === 1
      ? fill(WORDS.CH38[1], { word: words ? 'word' : 'node', name: typed })
      : fill(WORDS.CH38[0], { n, words: words ? 'words' : 'nodes', name: typed });
  }
  const newRow = taken ? null : {
    title: fill(WORDS.CH41[0], { name: typed }),
    line: fill(WORDS.CH41[1], { concept: conceptName }),
    control: fill(WORDS.CH41[2], { name: typed }),
    chosen: fill(WORDS.CH41[3], { name: typed }),
  };
  return { taken, first, rows, more, newRow };
}

// ── a required description, made optional (story tapestry-explorer-change #6; ADR tapestry-explorer-change/0006
//    Decisions 2 and 5) ──

/**
 * The offer under a required Description input, or null when the form shows no such input (no description entry, or
 * one that isn't required). `show` follows update-property's own order of refusals: `alone` once a refusal by a rule
 * came (`gone`) or while the author is unknown or none is recorded; `not-own` (CH70) for the owner's key or another
 * author's; `firmware` (CH71); `alone` with no description property key; else `offer` (CH19), with `property`, the
 * top-level description property's tapestryKey, which update-property takes.
 */
function descriptionOffer({ entries, properties, firmware, author, gone } = {}) {
  const entry = (Array.isArray(entries) ? entries : []).find((e) => e && e.field === 'description');
  if (!entry || !entry.required) return null;
  const top = (Array.isArray(properties) ? properties : []).find((p) => isObject(p) && p.name === 'description' && Array.isArray(p.path) && p.path.length === 1);
  const property = top && typeof top.property === 'string' && top.property ? top.property : null;
  const as = isObject(author) ? author.as : null;
  if (gone) return { property, show: 'alone' };
  if (as === 'owner' || as === 'another') return { property, show: 'not-own' };
  if (as !== 'assistant') return { property, show: 'alone' };
  if (firmware) return { property, show: 'firmware' };
  if (!property) return { property, show: 'alone' };
  return { property, show: 'offer' };
}

/** CH70's {author}: "The instance's owner" (X201's second value, with a capital, since it opens the sentence), or the
 *  author's key cut to 8 and "…", as explorerNonWord.cutPubkey cuts it. */
function authorWords(author, WORDS) {
  if (!isObject(author)) return '';
  if (author.as === 'owner') {
    const s = String(WORDS.X201[1]);
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  return cut8(author.pubkey);
}

/** A copy of describe-concept's answer with `field` out of the section's required list (and its top-level property not
 *  required), for when the re-read after update-property fails. The answer given is never changed. */
function notRequired(data, sectionKey, field) {
  if (!isObject(data)) return data;
  const properties = Array.isArray(data.properties)
    ? data.properties.map((p) => (isObject(p) && p.name === field && Array.isArray(p.path) && p.path.length === 1 ? { ...p, required: false } : p))
    : data.properties;
  const doc = isObject(data.schema) ? data.schema.document : null;
  const section = sectionOf(doc, sectionKey);
  if (!section || !Array.isArray(section.required)) return { ...data, properties };
  const nextSection = { ...section, required: section.required.filter((f) => f !== field) };
  return { ...data, properties, schema: { ...data.schema, document: { ...doc, properties: { ...doc.properties, [sectionKey]: nextSection } } } };
}

/** The problems without the section's `required` problem on `field`; a new list, the one given unchanged. */
function withoutRequired(problems, sectionKey, field) {
  return (Array.isArray(problems) ? problems : []).filter((p) => !(isObject(p) && p.keyword === 'required'
    && isObject(p.params) && p.params.missingProperty === field && p.field === `${sectionKey}.${field}`));
}

/** The entries in the order the form opened with (`previous`), a field not seen before last; a field gone stays gone. */
function keepOrder(previous, entries) {
  const list = Array.isArray(entries) ? entries : [];
  const order = (Array.isArray(previous) ? previous : []).map((e) => e && e.field);
  const known = order.map((f) => list.find((e) => e.field === f)).filter(Boolean);
  return [...known, ...list.filter((e) => !order.includes(e.field))];
}

// ── deleting a node (story tapestry-explorer-change #7; ADR tapestry-explorer-change/0007) ──

/** The places a node may take on a word's page; only an element is one delete-node may take (Decision 1). */
const DELETABLE_PLACE = 'element';
const DELETE_ROWS_SHOWN = 10;

/** Whether the page asks delete-node's dry run: a writer, the instance's own word, its place an element (Decision 1). */
function deleteAsks(role, data) {
  if (!canChange('owner-and-admins', role) || !isObject(data)) return false;
  const own = isObject(data.node) && data.node.own === true;
  return own && isObject(data.place) && data.place.as === DELETABLE_PLACE;
}

/** Whether the dry run's answer shows "Delete {name}…": the operation would take the word, or names what blocks it. */
function deleteShown(answer) {
  if (!isObject(answer) || answer.kind !== 'done' || !isObject(answer.data)) return false;
  return answer.data.outcome === 'would-delete' || answer.data.outcome === 'blocked';
}

/** A node end of a row: its name, and its key for a node with none (the page cuts it to 8). */
const endOf = (node) => ({ name: isObject(node) && typeof node.name === 'string' && node.name !== '' ? node.name : null, key: isObject(node) && typeof node.tapestryKey === 'string' ? node.tapestryKey : null });

/**
 * The confirm card's list (Decision 3): one row for each relationship in the answer's order, its ends by its direction,
 * then the tags row when there are tags. A tag's relationship runs from or to the tag, which stands by its type. Past
 * DELETE_ROWS_SHOWN rows, the rest is counted in `more`.
 */
function deleteRows(data) {
  const d = isObject(data) ? data : {};
  const rows = (Array.isArray(d.relationships) ? d.relationships : []).filter(isObject).map((r) => {
    const near = isObject(r.tag) ? { tag: typeof r.tag.type === 'string' ? r.tag.type : '' } : { self: true };
    const far = endOf(r.node);
    const out = r.direction !== 'in';
    return { kind: 'relationship', from: out ? near : far, type: typeof r.type === 'string' ? r.type : '', to: out ? far : near };
  });
  const tags = Number.isInteger(d.tags) && d.tags > 0 ? d.tags : 0;
  if (tags) rows.push({ kind: 'tags', n: tags });
  return { rows: rows.slice(0, DELETE_ROWS_SHOWN), more: Math.max(0, rows.length - DELETE_ROWS_SHOWN) };
}

/**
 * CH137's fills from a holds-elements reason (Decision 4): for one node, { one: true, count: null, first } with that
 * node's name, for CH137's first form; for more, { one: false, count, first }, "{n} nodes" and the first two names
 * joined by "and", for its second. A node with no name stands by its key cut to 8.
 */
function blockedFills(reason) {
  const r = isObject(reason) ? reason : {};
  const n = Number.isInteger(r.count) && r.count > 0 ? r.count : 0;
  const one = n === 1;
  const names = (Array.isArray(r.nodes) ? r.nodes : []).filter(isObject).slice(0, one ? 1 : 2).map((x) => {
    const e = endOf(x);
    return e.name !== null ? e.name : cut8(e.key);
  });
  return { one, count: one ? null : `${n.toLocaleString('en-US')} nodes`, first: names.join(' and ') };
}

/** The first concept an answer names, as { concept, name }, or null. */
function firstConcept(data) {
  const c = (Array.isArray(data.concepts) ? data.concepts : []).find((x) => isObject(x) && typeof x.concept === 'string');
  return c ? { concept: c.concept, name: typeof c.name === 'string' ? c.name : null } : null;
}

/** What a dry run's or a delete's answer means (Decision 5), from answerOf's reading; never the operation's words. */
function deleteOutcome(answer) {
  const a = isObject(answer) ? answer : { kind: 'unreached' };
  if (a.kind === 'gate') return { kind: 'gate', status: a.status };
  if (a.kind === 'held') return Array.isArray(a.concepts) ? { kind: 'held', concepts: a.concepts } : { kind: 'held' };
  if (a.kind === 'unreached') return { kind: 'unreached' };
  if (a.kind !== 'done') return { kind: 'refused', code: typeof a.code === 'string' ? a.code : null };
  const d = isObject(a.data) ? a.data : {};
  if (d.outcome === 'would-delete') return { kind: 'confirm', data: d };
  if (d.outcome === 'blocked') {
    const reason = (Array.isArray(d.reasons) ? d.reasons : []).find((x) => isObject(x) && x.code === 'holds-elements');
    return reason ? { kind: 'blocked', reason } : { kind: 'refused', code: null };
  }
  if (d.outcome === 'deleted') {
    const change = isObject(d.change) && typeof d.change.id === 'string' ? { id: d.change.id } : null;
    return { kind: 'deleted', concept: firstConcept(d), letterRemains: d.letterRemains === true, change };
  }
  if (d.outcome === 'already-gone') return { kind: 'gone', concept: firstConcept(d) };
  return { kind: 'refused', code: null };
}

// ── making a concept (story tapestry-explorer-change #15; ADR tapestry-explorer-change/0015 Decisions 6 to 9) ──

const cleanText = (s) => String(s === undefined || s === null ? '' : s).replace(/\s+/g, ' ').trim();

/** What the new-concept form sends: the name cleaned; a Plural or a Description only when not blank once trimmed. */
function conceptInputs(values) {
  const v = isObject(values) ? values : {};
  const out = { name: cleanText(v.name) };
  if (typeof v.plural === 'string' && v.plural.trim()) out.plural = v.plural.trim();
  if (typeof v.description === 'string' && v.description.trim()) out.description = v.description.trim();
  return out;
}

const singularOf = (m) => (isObject(m.names) && typeof m.names.singular === 'string' && m.names.singular ? m.names.singular : m.name || '');
const pluralOf = (m) => (isObject(m.names) && typeof m.names.plural === 'string' ? m.names.plural : '');

/**
 * A concept row's line in parts [{ text, mono }], in CH39line's frame: {kind} is CH148's "Concept · {plural} (plural)"
 * with that concept's own plural, "Concept" alone when it holds none (owner decision 4); {who} "the firmware" (CH148)
 * for firmware's own, "you" for the instance's own, else the author cut to 8; {key} the tapestryKey cut to 8. Only the
 * author cut to 8 and the key are mono.
 */
function conceptLine(match, WORDS) {
  const m = isObject(match) ? match : {};
  const plural = pluralOf(m);
  const kind = plural ? fill(WORDS.CH148[0], { plural }) : String(WORDS.CH148[0]).split(' · ')[0];
  let who;
  if (m.firmware === true) who = { text: WORDS.CH148[1], mono: false };
  else if (m.own === true) who = { text: 'you', mono: false };
  else who = { text: cut8(m.author), mono: true };
  return String(WORDS.CH39line).split(/(\{kind\}|\{who\}|\{key\})/).map((seg) => {
    if (seg === '{kind}') return { text: kind, mono: false };
    if (seg === '{who}') return who;
    if (seg === '{key}') return { text: cut8(m.tapestryKey), mono: true };
    return { text: seg, mono: false };
  }).filter((p) => p.text !== '');
}

/**
 * The box under a new concept's Name, from lookup-name's concept mode: null when there is nothing to show, else
 * nameBox's shape { taken, first, rows, more, newRow }, so NameTaken draws it. Taken when the answer has a repeat:
 * first is CH151 (its firmware form for firmware's own), the repeat's row first, and no new row. Otherwise first is
 * CH147 for one match or several, counted as nameBox counts. Every row opens its concept (CH149), named by its own
 * singular; the rest after the repeat run by that name by code point, then by key.
 */
function conceptBox(answer, ctx, WORDS) {
  if (!isObject(answer)) return null;
  const c = isObject(ctx) ? ctx : {};
  const matches = (Array.isArray(answer.matches) ? answer.matches : []).filter((m) => isObject(m) && typeof m.tapestryKey === 'string');
  const repeat = isObject(answer.repeat) && typeof answer.repeat.tapestryKey === 'string' ? answer.repeat : null;
  if (!matches.length && !repeat) return null;
  const typed = cleanText(c.typed) || answer.name || '';
  const seen = new Set(repeat ? [repeat.tapestryKey] : []);
  const rest = [];
  for (const m of matches) {
    if (seen.has(m.tapestryKey)) continue;
    seen.add(m.tapestryKey);
    rest.push(m);
  }
  rest.sort((a, b) => byCodePoint(singularOf(a), singularOf(b)) || byCodePoint(a.tapestryKey, b.tapestryKey));
  const rows = [...(repeat ? [repeat] : []), ...rest].map((m) => {
    const name = singularOf(m) || typed;
    return { key: m.tapestryKey, name, line: conceptLine(m, WORDS), control: 'open', controlText: fill(WORDS.CH149, { name }) };
  });
  const total = Number.isFinite(answer.total) ? answer.total : matches.length;
  const n = total + (repeat && !matches.some((m) => m.tapestryKey === repeat.tapestryKey) ? 1 : 0);
  const more = Math.max(0, n - rows.length);
  const taken = !!repeat;
  let first;
  if (taken) first = fill(WORDS.CH151[repeat.firmware === true ? 1 : 0], { concept: singularOf(repeat) || typed });
  else first = n === 1 ? fill(WORDS.CH147[1], { name: typed }) : fill(WORDS.CH147[0], { n, name: typed });
  const newRow = taken ? null : {
    title: fill(WORDS.CH150[0], { name: typed }),
    line: WORDS.CH150[1],
    control: fill(WORDS.CH150[2], { name: typed }),
    chosen: fill(WORDS.CH150[3], { name: typed }),
  };
  return { taken, first, rows, more, newRow };
}

/**
 * The toast for create-concept's answer, as Toast draws it: { template, name, values, change, closeLabel, tick }.
 * created: CH35 with the stored singular, `change` the entry's { id } (the page builds its link), the tick. already-exists:
 * CH152's first sentence (its firmware form for firmware's own), then its "not saved" sentence for a plural or a
 * description that differs, or both; a name that differs adds nothing; "Close" alone, named CH153; no tick (owner
 * decision 3). Neither has "Open {name}": the reader is on that concept's page.
 */
function conceptToast(data, WORDS) {
  const d = isObject(data) ? data : {};
  const concept = isObject(d.concept) ? d.concept : {};
  const name = singularOf(concept);
  if (d.outcome === 'already-exists') {
    const differs = (Array.isArray(d.differs) ? d.differs : []).map((x) => isObject(x) && x.input).filter((i) => i === 'plural' || i === 'description');
    const given = [...new Set(differs)];
    let template = WORDS.CH152[concept.firmware === true ? 1 : 0];
    if (given.length === 1) template = `${template} ${fill(WORDS.CH152[2], { input: given[0] })}`;
    else if (given.length > 1) template = `${template} ${WORDS.CH152[3]}`;
    return { template, name, values: { concept: name }, change: null, closeLabel: fill(WORDS.CH153, { concept: name }), tick: false };
  }
  const change = isObject(d.change) && typeof d.change.id === 'string' ? { id: d.change.id } : null;
  return { template: WORDS.CH35, name, values: {}, change, closeLabel: null, tick: true };
}

/** Where a refusal of the new-concept form stands: bad-name under the input it names, bad-description under Description. */
function conceptRefusalPlace(answer) {
  const a = isObject(answer) ? answer : {};
  if (a.kind !== 'refused') return 'panel';
  if (a.code === 'bad-name') return a.input === 'plural' ? 'plural' : 'name';
  if (a.code === 'bad-description') return 'description';
  return 'panel';
}

/**
 * CH154's line for bad-name under `input` (name or plural), by the reason conceptNames.nameReason finds in the value
 * refused, and `n` its length: { line, known }. known is false for a reason the Explorer cannot tell, whose line takes
 * "Show the technical details" (CH53).
 */
function badNameLine(input, reason, n, WORDS) {
  const v = { input: input === 'plural' ? 'plural' : 'name' };
  if (reason === 'empty') return { line: WORDS.CH154[0], known: true };
  if (reason === 'no-slug') return { line: fill(WORDS.CH154[1], v), known: true };
  if (reason === 'too-long') return { line: fill(WORDS.CH154[2], { ...v, n }), known: true };
  if (reason === 'control' || reason === 'direction' || reason === 'invisible') return { line: fill(WORDS.CH154[3], v), known: true };
  return { line: fill(WORDS.CH154[4], v), known: false };
}

module.exports = {
  canChange, formFields, slugOf, fieldsOf, answerOf, problemLine, problemTargets, LINES, LOOKUP_PAUSE, nameKey, matchLine, nameBox,
  descriptionOffer, authorWords, notRequired, withoutRequired, keepOrder,
  deleteAsks, deleteShown, deleteRows, DELETE_ROWS_SHOWN, blockedFills, deleteOutcome,
  conceptInputs, conceptLine, conceptBox, conceptToast, conceptRefusalPlace, badNameLine,
};
