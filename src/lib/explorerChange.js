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
 *     firmware, author, gone, locked })         alone, in update-property's order of refusals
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
 * Story tapestry-explorer-change #8 (ADR tapestry-explorer-change/0008 Decisions 2 and 4 to 9) adds relationships:
 *   relationshipControls(answer)                which rows take "Move" and "Remove": { takes, reserved, types, conceptKey }
 *   endName(node)                               a node's name in a relationship's words
 *   relationshipEnds(row, wordName)             a row's ends in words: { from, to, other }
 *   newRelationship(direction, word, type, other) the add's inputs { from, to, type } and the ends' names
 *   moveSteps(row, wordKey, newKey)             a move's two batch steps, the word keeping its end
 *   moveChange(data)                            the change a move's toast opens
 *   relationshipOutcome(answer)                 added, there, removed, gone, moved, gate, held, unreached or refused
 *   lostEnd(answer, end)                        whether a refusal says the chosen end is no longer in the graph
 *   heldConcept(held, known)                    the protected concept's name, when the page knows it
 *   propertyNames(properties)                   a relationship's property names, A to Z
 *   graphChoices(answer, words)                 the chooser over the whole graph: { rows, more, none }
 *   fillRuns(template, values, monoSlots)       a template as runs { text, bold, mono }
 *
 * Story tapestry-explorer-change #9 (ADR tapestry-explorer-change/0009 Decisions 2 and 4 to 9) adds sets:
 *   setPlaces(rows, links, superset)            which rows of a Sets tab take a control: { [key]: { mine, change,
 *                                               remove, outOf } }, or null with no list-set-links answer
 *   setChoices(rows, places, leaveOut)          the set chooser's choices: the superset, then the concept's own sets
 *   holdsWords(elements, sets, WORDS)           what a set holds in words: "3 elements and 1 set", or null
 *   setBlockedLines(reasons, name, WORDS)       a blocked delete's lines, one a code (CH122 to CH125)
 *   setOutcome(answer)                          created, exists, linked, unlinked, left, same, confirm, blocked,
 *                                               deleted, gone, gate, held, unreached or refused
 *   setDeleteRows(data)                         a would-delete answer as the confirm's rows (deleteRows)
 *   strayRows(rows, links, strays)              the rows and facts with each set an unlink left in no set kept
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
 * Story tapestry-explorer-change #18 (ADR tapestry-explorer-change/0018 Decisions 3, 5 and 7 to 11) adds a concept's
 * properties:
 *   propertiesWriter({ role, authorAs, firmware, locked }) none, not-own, firmware or controls, in update-property's
 *                                               order
 *   propertyRows(rows, facts)                   each list-properties row's model, by tapestryKey: { primary, change,
 *                                               remove, locked, current, enumerates }
 *   theirsLine(rows, WORDS)                     CH164 for the rows another author made, or null
 *   addInputs(values, concept)                  what the form of a new property sends
 *   changeInputs(current, values)               what a change card sends: the property and only what differs
 *   confirmRows(data, WORDS)                    the confirm card from remove-property's dry run: { rows, more, held }
 *   propertyFailure(answer, place, ctx, WORDS)  where a refusal stands and its words: { title, sentence, field, line,
 *                                               tryAgain, details, reread }
 *   propertyToast(outcome, data, ctx, WORDS)    the toast: { template, name, values, change, tick, fails }
 *   failsAddress(path)                          an Elements tab address with choice=fails, every other part kept
 *   oneForm(short, full)                        a form for one that the words file writes short, ending "…", read
 *                                               whole from the form for many at the same word (CH178, CH183)
 * and answerOf passes a refused answer's `node` ({ tapestryKey, name, author }), the node the refusal names.
 *
 * Story tapestry-explorer-change #16 (ADR tapestry-explorer-change/0016 Decisions 5, 6 and 8 to 11) adds a property's
 * values from a concept:
 *   propertyRows                                each model gains values: stop, choose or null; and locked { why:
 *                                               'source' } for a row with a source that can hold a reference
 *   sourceChoices(rows)                         the chooser's rows: list-concepts' rows whose asSource is null, in order
 *   answerOf                                    passes a refused answer's keywords (their strings) and holds (a string)
 *   propertyFailure                             gains the places choose and stop (CH212, CH213, then CH214 to CH218 by
 *                                               code), and enumerated-field on change (CH310)
 *   propertyToast                               gains enumerated, already-enumerated, unenumerated and not-enumerated,
 *                                               with CH208 by values.forProperty (`elementsLink`: the page adds CH209)
 *   inputOf                                     gives no input to a list of text with a source (Decision 11)
 *
 * Story tapestry-explorer-change #19 (ADR tapestry-explorer-change/0019 Decisions 1, 4, 6 and 8 to 10) adds placing a word
 * in a concept and taking it out of one:
 *   RESERVED_KEYS                               the concept keys the membership operations refuse, _elements.js's copied
 *   placeShown(role, data, takesMemberships)    whether a word's card shows "Add {name} to a concept" and its take-outs
 *   countsAmong(row)                            whether a line counts among the word's own concepts
 *   lineStates(rows, refused)                   each line's state: none, last or remove
 *   addChoices(rows, lineKeys)                  the concept chooser's rows: they take elements and are not a line
 *   placeSetChoices(sets)                       the set chooser's rows: the superset first, then by name, then by key
 *   addLine({ name, concept, set, current })    CH228, the concepts in bold
 *   addToast(data, ctx)                         the toast after added
 *   takeOutFields(change, conceptKey)           the fields the take-out took from that concept's section
 *   takeOutToast(data, ctx)                     the toast after removed, the fields that went in mono
 *   takeOutRefusal(answer, ctx)                 a take-out's panel: { title, sentence, ways, hide, reread }
 *   addRefusal(answer, ctx)                     an add's panel: { title, sentence, ways }
 * and answerOf passes a take-out refusal's `author`, `other` and `via`. Its words are copied from the words file, as
 * LINES is (PLACE_WORDS).
 *
 * Story tapestry-explorer-change #11 (ADR tapestry-explorer-change/0011 Decisions 2, 4 to 6 and 8 to 10) adds renaming
 * and deleting a concept:
 *   conceptControls(role, row, locked)          which of "Rename" and "Delete" a concept's title row shows, from
 *                                               list-concepts' identity facts: { rename, delete }
 *   renameDiff(names, typed)                    whether the typed Name and Plural differ from the concept's, cleaned and
 *                                               lowercased as update-concept stores them: { name, plural }
 *   renameLabel(concept, typed, diff, WORDS)    the filled button's words (CH282)
 *   keyLine(facts, concept, typed, preview, WORDS) the line under Plural (CH281) as { template, values }, or null for a
 *                                               concept whose JSON holds no key (that form shows CH303)
 *   renameBox(answer, ctx, WORDS)               the box under Name from lookup-name's concept mode, every other concept of
 *                                               the name, never the one renamed, in nameBox's shape; or null
 *   renameToast(data, old, WORDS)               the toast for update-concept's updated (CH284, CH285)
 *   renameRefusalPlace(answer)                  where a rename's refusal stands: name, plural or panel
 *   conceptDeleteOutcome(answer)                deleteOutcome for delete-concept: confirm, blocked (every reason),
 *                                               deleted (letters, change), gone, gate, held, unreached or refused
 *   conceptDeleteRows(data)                     the confirm card's list: core nodes, relationships, properties, tags
 *   conceptBlockedRows(reasons, concept, WORDS) one row a reason: { template, values, first, control }
 *
 * Story tapestry-explorer-change #20 (ADR tapestry-explorer-change/0020 Decisions 4 to 6) adds editing a word:
 *   shortKey(pubkey)                            a public key's first 8 characters and "…"
 *   sectionEdit(answer, WORDS, locked)          from graph describe-section's answer: { control: true, form:
 *                                               { renamable, sentence, nameLine } } or { control: false, why }; why is
 *                                               CH250 or CH337 in runs, or null
 *   editRows({ properties, schema, sectionKey,  the edit form's rows: slug, name, description, then each field the JSON
 *     section, readOnly })                      Schema names in the section; input null for a read-only row
 *   editSlug(sectionSlug, openingName, typedName)  the slug a save will leave, by update-node's renamedJson rule
 *   editFieldsOf(rows, opening, values)         update-node's fields: only what changed; null for a field emptied
 *   editInputs({ node, concept, rows, opening,  update-node's body: node, concept, name when renamed, fields, and
 *     values, openingName, typedName, renamable, tolerate })  tolerate from "Save anyway" only
 *
 * Story firmware-safety-switch #3 (ADR firmware-safety-switch/0003 §§ 3 to 5 and 7) has the firmware branches follow
 * firmware safety. conceptControls, propertiesWriter, descriptionOffer and sectionEdit take `locked`, which defaults to
 * true, so a firmware fact hides a control only while safety is on; CH332 to CH338 stand in the seven retired sentences'
 * places. deleteOutcome (and with it conceptDeleteOutcome) and setOutcome keep a refusal's `lock`, useChange's { code,
 * sentOff }, so the confirm card's panel draws the lock sentence (review round 1; ADR § 5).
 *
 * Story firmware-safety-switch #4 (ADR firmware-safety-switch/0004 §§ 1a, 2a, 3a, 4a and 5c, and its Amendment 1) adds
 * the load-bearing confirm, the load-bearing edit card, "Restore firmware's version" and the move back:
 *   loadBearingBlock(loadBearing, { name, concept }, WORDS)  the delete card's block, CH342 then CH343 by case, in runs,
 *                                               and its button CH344: { lines, button }, or null for no delete case
 *   loadBearingEdit(answer, { name, opening, sent }, WORDS)  the edit card from a load-bearing refusal: { title,
 *                                               sentences, confirm, keep, fields } (CH345 to CH347, CH354), or null
 *   firmwareEdits(edits, nodeKey, conceptKeys)  lifecycle firmware-edits' answer for one node: { node, relationships,
 *                                               moves }; a missing membership of a concept the word is still in is a move
 *   restoreShown(role, view)                    whether "Restore firmware's version…" shows: the owner, and a node item
 *                                               or a relationship to take
 *   restoreInputs(nodeKey, view)                seed-firmware's body: { take: [nodeKey] }, and takeRelationships when any
 *   restoreCard(name, view, wouldAdd, WORDS)    the restore's confirm: { title, sentence, lines, confirm, keep } (CH349
 *                                               to CH352, CH357, CH358)
 *   restoreOutcome(answer)                      restored, refused with its code, unreached, or gate with its status
 *   moveBacks(edits, nodeKey, concepts)         each move to undo: { concept, to, from }, from null when the concept's
 *                                               line holds the word in two sets or more
 *   moveBackLine(move, name, WORDS)             CH355 in runs, with CH356's control and label when there is a `from`
 * deleteShown's load-bearing branch goes, since the check now accepts; answerOf keeps a refusal's `fields`.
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

/** Whether an input picks a concept's elements: one (chooser) or several, in order (choosers). */
const isChooser = (input) => input === 'chooser' || input === 'choosers';

/** The fields a form fills from the name input, and never shows inputs of their own. */
const FROM_NAME = ['name', 'slug'];

function inputOf(prop, fieldSchema) {
  if (prop.enumerates && typeof prop.enumerates.concept === 'string' && prop.enumerates.concept) {
    // A list of text with a source picks several (ADR fibercode-v2/0008); any other list of one has no input.
    if (prop.type === 'array') return prop.holdsReference === 'list' ? 'choosers' : null;
    return 'chooser';
  }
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
    if (FROM_NAME.includes(prop.name) || prop.retired) continue; // retired: kept for what has it, not offered anew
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
      enumerates: isChooser(input) ? prop.enumerates : null,
      ...(isChooser(input) && typeof prop.property === 'string' ? { property: prop.property } : {}),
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
 * no answer is left out; a chooser's value is sent as given, and a list's in the order chosen, left out when empty. Nothing is made up for a field left empty.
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
    if (e.input === 'choosers') {
      const list = (Array.isArray(v) ? v : []).filter((x) => typeof x === 'string' && x);
      if (list.length) out[e.field] = list;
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
 * { kind: 'unreached' } | { kind: 'refused', code, input?, holder?, node?, concepts?, missing? }. No kind carries the operation's error text. A
 * refusal's `input` is passed when it is text, and `holder` ({ tapestryKey, name, key }) when it is an object (ADR
 * tapestry-explorer-change/0015 Decision 4).
 */
const UNKNOWN_FALLBACK = 'The write commit could not be confirmed, so the change may or may not be saved. Look in graph history before you try again.';

function answerOf(status, body, networkError) {
  const b = isObject(body) ? body : null;
  const code = b && typeof b.code === 'string' ? b.code : null;
  if (status >= 200 && status <= 299 && b && b.success === true) return { kind: 'done', data: b.data === undefined ? null : b.data };
  // A 2xx that says neither that the change was made nor that it was not is no answer.
  if (status >= 200 && status <= 299 && (!b || (b.success !== false && !code && typeof b.error !== 'string'))) return { kind: 'unreached' };
  // A write whose commit could not be confirmed: keep the brain's sentence and never report it as unchanged.
  if (code === 'outcome-unknown') {
    const message = b && typeof b.error === 'string' && b.error.trim() ? b.error.trim() : UNKNOWN_FALLBACK;
    return { kind: 'unknown', code, message };
  }
  // A held change keeps the protected concepts the refusal names, when it names them as a list (ADR 0007 Decision 5).
  if (code === 'protected-concept') return Array.isArray(b.concepts) ? { kind: 'held', concepts: b.concepts.filter((c) => typeof c === 'string') } : { kind: 'held' };
  if ((status === 401 || status === 403) && (!code || GATE_CODES.includes(code))) return { kind: 'gate', status };
  if (code && FIELD_CODES.includes(code) && b && Array.isArray(b.problems) && b.problems.length) {
    return { kind: 'fields', code, problems: b.problems.filter(isObject) };
  }
  // Only the server's own answer is a refusal: a page some proxy wrote, at any status, says nothing about the change.
  if (!b || !status || status >= 500 || status === 408 || networkError) return { kind: 'unreached' };
  // A refusal keeps the input it names and, in a batch, the step it stopped at as { index, op } (ADR 0008 Decision 6):
  // a relationship's form says "no longer in the graph" only for the end the reader chose. key-in-use keeps the concept
  // that holds the key as `holder` (ADR 0015 Decision 9).
  const refused = { kind: 'refused', code };
  if (b && typeof b.input === 'string') refused.input = b.input;
  if (b && isObject(b.step) && Number.isInteger(b.step.index) && typeof b.step.op === 'string') refused.step = { index: b.step.index, op: b.step.op };
  if (b && isObject(b.holder)) refused.holder = { tapestryKey: b.holder.tapestryKey, name: b.holder.name, key: b.holder.key };
  // not-own-node and marked-field name the node they stopped at (ADR tapestry-explorer-change/0018 Decision 3).
  if (b && isObject(b.node) && typeof b.node.tapestryKey === 'string') {
    refused.node = { tapestryKey: b.node.tapestryKey, name: typeof b.node.name === 'string' ? b.node.name : null, author: typeof b.node.author === 'string' ? b.node.author : null };
  }
  // refuses-references names the keywords that refuse, not-enumerable what the property holds (ADR 0016 Decision 5).
  if (b && Array.isArray(b.keywords)) refused.keywords = b.keywords.filter((k) => typeof k === 'string');
  if (b && typeof b.holds === 'string') refused.holds = b.holds;
  // value-in-use says how many words hold the value a change would take away, and names the first of them (ADR
  // graph-operations-first-slice/0136 Amendment 1, item 4).
  if (b && Number.isInteger(b.holders)) refused.holders = b.holders;
  if (b && Array.isArray(b.nodes)) refused.nodes = b.nodes.filter((n) => isObject(n) && typeof n.tapestryKey === 'string').map((n) => ({ tapestryKey: n.tapestryKey, name: typeof n.name === 'string' ? n.name : null }));
  // A take-out's refusals keep whose claim it is (author) and the concept and set that reach the word too (other, via),
  // each as { tapestryKey, name } (ADR 0019 Decision 4).
  if (b && typeof b.author === 'string') refused.author = b.author;
  for (const f of ['other', 'via']) {
    const r = b && b[f];
    if (isObject(r) && typeof r.tapestryKey === 'string') refused[f] = { tapestryKey: r.tapestryKey, name: typeof r.name === 'string' ? r.name : null };
  }
  // name-in-use names the concept where the name is in use, by its tapestryKey (story tapestry-explorer-change #20; ADR
  // tapestry-explorer-change/0020 Decision 8): the edit's CH49 names that concept.
  if (b && Array.isArray(b.concepts)) refused.concepts = b.concepts.filter((c) => typeof c === 'string');
  // broken-end names each rule the write would have broken, and where (ADR fibercode-v2/0001).
  const ends = brokenEndsOf(b && b.brokenEnds);
  if (ends.length) refused.brokenEnds = ends;
  // A load-bearing refusal of update-node names every field the save would change (firmware-safety-switch #4, ADR
  // firmware-safety-switch/0004 § 2a): the edit card reads them.
  if (b && Array.isArray(b.fields)) refused.fields = b.fields.filter((f) => typeof f === 'string');
  // not-ready names what the instance lacks for Atoms, for CH367 (ADR node-reduction-verdict/0002 Decision 9).
  if (b && Array.isArray(b.missing)) refused.missing = b.missing.filter((m) => typeof m === 'string');
  return refused;
}

/** A refusal's or a findings read's broken ends, each { rule, says, tapestryKey, name, inGraph }, whatever was sent. */
function brokenEndsOf(list) {
  const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
  return (Array.isArray(list) ? list : []).filter((e) => isObject(e) && text(e.rule))
    .map((e) => ({ rule: e.rule, says: text(e.says), tapestryKey: text(e.tapestryKey), name: text(e.name), inGraph: e.inGraph === true }));
}

/** An outcome's refused, with the answer's broken ends when it has any. */
const withEnds = (refused, answer) => (Array.isArray(answer.brokenEnds) ? { ...refused, brokenEnds: answer.brokenEnds } : refused);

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
 * author's; `firmware` (CH332) while `locked`; `alone` with no description property key; else `offer` (CH19), with
 * `property`, the top-level description property's tapestryKey, which update-property takes. `locked` defaults to true:
 * a concept that comes with the firmware takes the offer only while firmware safety is off (ADR
 * firmware-safety-switch/0003 § 3).
 */
function descriptionOffer({ entries, properties, firmware, author, gone, locked = true } = {}) {
  const entry = (Array.isArray(entries) ? entries : []).find((e) => e && e.field === 'description');
  if (!entry || !entry.required) return null;
  const top = (Array.isArray(properties) ? properties : []).find((p) => isObject(p) && p.name === 'description' && Array.isArray(p.path) && p.path.length === 1);
  const property = top && typeof top.property === 'string' && top.property ? top.property : null;
  const as = isObject(author) ? author.as : null;
  if (gone) return { property, show: 'alone' };
  if (as === 'owner' || as === 'another') return { property, show: 'not-own' };
  if (as !== 'assistant') return { property, show: 'alone' };
  if (firmware && locked) return { property, show: 'firmware' };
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

/**
 * Whether the dry run's answer shows "Delete {name}…": the operation would take the word, or names what blocks it. The
 * check sends acceptBreaking, so a load-bearing delete arrives as a would-delete naming `loadBearing`, and a
 * load-bearing refusal no longer shows the control (ADR firmware-safety-switch/0004 § 1a).
 */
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

/** A refusal with the `lock` useChange gave its answer, when it gave one (firmware-safety-switch #3, ADR § 5). */
const withLock = (r, a) => (isObject(a.lock) ? { ...r, lock: a.lock } : r);

/** Whether a blocked reason, or a refusal, says the node has Atoms, which nothing takes out yet (ADR node-reduction-verdict/0002 Decision 5). */
const HAS_ATOMS = 'has-atoms';
const saysAtoms = (x) => isObject(x) && x.code === HAS_ATOMS;
/** Whether a blocked outcome lists Atoms, so its panel can't say how to clear every item (CH50's second string). */
const atomsBlock = (outcome) => isObject(outcome) && (outcome.atoms === true || (Array.isArray(outcome.reasons) && outcome.reasons.some(saysAtoms)));
/** A set's or a concept's delete refused has-atoms, as the dry run's `blocked` gives it: the reason alone, with the node named. */
const refusedForAtoms = (a) => ({ kind: 'blocked', reasons: [{ code: HAS_ATOMS, kind: 'atoms', count: 1, nodes: isObject(a.node) ? [a.node] : [] }] });

/**
 * What a dry run's or a delete's answer means (Decision 5), from answerOf's reading; never the operation's words.
 * blocked keeps the holds-elements `reason`, and `atoms` when the node has Atoms, which a delete refused has-atoms reads
 * as too (ADR node-reduction-verdict/0002 Decisions 5 and 9).
 */
function deleteOutcome(answer) {
  const a = isObject(answer) ? answer : { kind: 'unreached' };
  if (a.kind === 'gate') return { kind: 'gate', status: a.status };
  if (a.kind === 'held') return Array.isArray(a.concepts) ? { kind: 'held', concepts: a.concepts } : { kind: 'held' };
  if (a.kind === 'unknown') return { kind: 'unknown', code: a.code || 'outcome-unknown', message: a.message || UNKNOWN_FALLBACK };
  if (a.kind === 'unreached') return { kind: 'unreached' };
  if (saysAtoms(a)) return { kind: 'blocked', atoms: true };
  if (a.kind !== 'done') return withLock(withEnds({ kind: 'refused', code: typeof a.code === 'string' ? a.code : null }, a), a);
  const d = isObject(a.data) ? a.data : {};
  if (d.outcome === 'would-delete') return { kind: 'confirm', data: d };
  if (d.outcome === 'blocked') {
    const reasons = Array.isArray(d.reasons) ? d.reasons : [];
    const reason = reasons.find((x) => isObject(x) && x.code === 'holds-elements');
    if (reasons.some(saysAtoms)) return { kind: 'blocked', ...(reason ? { reason } : {}), atoms: true };
    return reason ? { kind: 'blocked', reason } : { kind: 'refused', code: null };
  }
  if (d.outcome === 'deleted') {
    const change = isObject(d.change) && typeof d.change.id === 'string' ? { id: d.change.id } : null;
    return { kind: 'deleted', concept: firstConcept(d), letterRemains: d.letterRemains === true, change };
  }
  if (d.outcome === 'already-gone') return { kind: 'gone', concept: firstConcept(d) };
  return { kind: 'unreached' }; // it says it worked, but not what it did, so nobody can say nothing changed
}

/**
 * What graph create-atoms' answer, to the dry run or the change, means for the card "Create its Atoms…" opens (story
 * node-reduction-verdict #2; ADR node-reduction-verdict/0002 Decisions 8 and 9), from answerOf's reading; never the
 * operation's words. gate, held, unreached and refused are as deleteOutcome's, a refused one with what the instance is
 * `missing` when it says; confirm carries the dry run's three `counts`, in CH362's order; then created, and already for a
 * word that has its Atoms.
 */
function atomsOutcome(answer) {
  const a = isObject(answer) ? answer : { kind: 'unreached' };
  if (a.kind === 'gate' || a.kind === 'held' || a.kind === 'unknown' || a.kind === 'unreached') return a;
  if (a.kind !== 'done') {
    const missing = Array.isArray(a.missing) ? a.missing.filter((m) => typeof m === 'string' && m) : [];
    return withLock({ kind: 'refused', code: typeof a.code === 'string' ? a.code : null, ...(missing.length ? { missing } : {}) }, a);
  }
  const d = isObject(a.data) ? a.data : {};
  if (d.outcome === 'created') return { kind: 'created' };
  if (d.outcome === 'already-atomized') return { kind: 'already' };
  if (d.outcome === 'would-create' && isObject(d.values)) return { kind: 'confirm', counts: [d.atoms, d.values.made, d.values.shared] };
  return { kind: 'unreached' }; // it says it worked, but not what it did, so nobody can say nothing changed
}

/** The sentence of a refused atomsOutcome with words of its own: CH367 for what is missing, CH368 for a word that can't be reduced now; null for any other. */
function atomsRefusal(outcome, name, WORDS) {
  if (!isObject(outcome) || outcome.kind !== 'refused') return null;
  if (outcome.code === 'not-ready' && outcome.missing) return fill(WORDS.CH367, { missing: outcome.missing.join(', ') });
  return outcome.code === 'not-reducible' ? fill(WORDS.CH368, { name }) : null;
}

// ── relationships (story tapestry-explorer-change #8; ADR tapestry-explorer-change/0008) ──

/**
 * Which rows of a word's Relationships tab take "Move" and "Remove", from graph list-relationship-types' answer
 * (Decision 2): { takes(type), reserved(type), types, conceptKey }, or null for an answer with no lists.
 */
function relationshipControls(answer) {
  if (!isObject(answer) || !Array.isArray(answer.types) || !Array.isArray(answer.reserved)) return null;
  const types = answer.types.filter(isObject);
  const taken = new Set(types.map((t) => t.type).filter((t) => typeof t === 'string' && t));
  const reserved = new Set(answer.reserved.filter((t) => typeof t === 'string'));
  const c = isObject(answer.concept) ? answer.concept : {};
  return {
    takes: (type) => taken.has(type),
    reserved: (type) => reserved.has(type),
    types,
    conceptKey: typeof c.tapestryKey === 'string' && c.tapestryKey ? c.tapestryKey : null,
  };
}

/** A node's name for a relationship's words: its name, its worked-out name, or its key cut to 8 and "…". */
function endName(node) {
  if (!isObject(node)) return '';
  if (typeof node.name === 'string' && node.name !== '') return node.name;
  if (typeof node.workedOutName === 'string' && node.workedOutName !== '') return node.workedOutName;
  return cut8(node.tapestryKey);
}

/** A row's ends in words (Decision 9): { from, to, other }, the word's name at its end. */
function relationshipEnds(row, wordName) {
  const other = endName(row && row.node);
  const out = row && row.direction !== 'in';
  return { from: out ? wordName : other, to: out ? other : wordName, other };
}

/** The add of the form of a new relationship (Decision 4): its inputs { from, to, type } alone, and the ends' names. */
function newRelationship(direction, word, type, other) {
  const w = { key: word && word.tapestryKey, name: endName(word) };
  const o = { key: other && other.tapestryKey, name: endName(other) };
  const [from, to] = direction === 'in' ? [o, w] : [w, o];
  return { inputs: { from: from.key, to: to.key, type }, from: from.name, to: to.name };
}

/** A move's batch steps (Decision 8): the row's removal, then its addition with the other end moved. */
function moveSteps(row, wordKey, newKey) {
  const atFrom = row.from === wordKey;
  const added = atFrom ? { from: row.from, to: newKey } : { from: newKey, to: row.to };
  return [
    { op: 'remove-relationship', inputs: { from: row.from, to: row.to, type: row.type } },
    { op: 'add-relationship', inputs: { ...added, type: row.type } },
  ];
}

const changeOf = (d) => (isObject(d) && isObject(d.change) && typeof d.change.id === 'string' ? { id: d.change.id } : null);

/** The change a move's toast opens (Decision 8): the add step's change, else the remove step's, else null. */
function moveChange(data) {
  if (!isObject(data) || !Array.isArray(data.steps)) return null;
  const of = (op) => changeOf((data.steps.find((x) => isObject(x) && x.op === op) || {}).data);
  return of('add-relationship') || of('remove-relationship');
}

/**
 * What an add's, a remove's or a move's answer means (Decisions 6 to 8), from answerOf's reading: added, there, removed,
 * gone, moved, gate, held, unreached or refused, never the operation's own words.
 */
function relationshipOutcome(answer) {
  const a = isObject(answer) ? answer : { kind: 'unreached' };
  if (a.kind === 'gate') return { kind: 'gate', status: a.status };
  if (a.kind === 'held') return Array.isArray(a.concepts) ? { kind: 'held', concepts: a.concepts } : { kind: 'held' };
  if (a.kind === 'unknown') return { kind: 'unknown', code: a.code || 'outcome-unknown', message: a.message || UNKNOWN_FALLBACK };
  if (a.kind === 'unreached') return { kind: 'unreached' };
  if (a.kind !== 'done') {
    const r = { kind: 'refused', code: typeof a.code === 'string' ? a.code : null };
    if (typeof a.input === 'string') r.input = a.input;
    if (isObject(a.step)) r.step = { index: a.step.index, op: a.step.op };
    return withEnds(r, a);
  }
  const d = isObject(a.data) ? a.data : {};
  if (Array.isArray(d.steps)) return { kind: 'moved', change: moveChange(d) };
  if (d.outcome === 'added') return { kind: 'added', change: changeOf(d) };
  if (d.outcome === 'already-there') return { kind: 'there' };
  if (d.outcome === 'removed') return { kind: 'removed', change: changeOf(d) };
  if (d.outcome === 'already-gone') return { kind: 'gone' };
  return { kind: 'unreached' }; // it says it worked, but not what it did, so nobody can say nothing changed
}

/** Whether a refusal says the end the reader chose is gone (Decision 6): unknown-node for that end, in a batch its add. */
function lostEnd(answer, end) {
  if (!isObject(answer) || answer.kind !== 'refused' || answer.code !== 'unknown-node' || answer.input !== end) return false;
  return !isObject(answer.step) || answer.step.index === 1;
}

/** The name of the first protected concept a held change names that the page knows, else null (Decision 9). */
function heldConcept(held, known) {
  if (!isObject(held) || !Array.isArray(held.concepts) || !Array.isArray(known)) return null;
  for (const key of held.concepts) {
    const k = known.find((c) => isObject(c) && c.tapestryKey === key && typeof c.name === 'string' && c.name !== '');
    if (k) return k.name;
  }
  return null;
}

/** A relationship's property names, A to Z (Decision 8). */
function propertyNames(properties) {
  return isObject(properties) ? Object.keys(properties).sort(byCodePoint) : [];
}

const GRAPH_CHOICES = 10;

/** The chooser over the whole graph's rows from search-explorer's answer (Decision 5): { rows, more, none }. */
function graphChoices(answer, words) {
  if (!isObject(answer) || !Array.isArray(answer.results)) return { rows: [], more: 0, none: false };
  const rows = answer.results.filter(isObject).slice(0, GRAPH_CHOICES);
  const total = Number.isInteger(answer.total) ? answer.total : answer.results.length;
  return { rows, more: Math.max(0, total - rows.length), none: total === 0 && rows.length === 0 };
}

/**
 * A template filled into runs { text, bold, mono } (Decision 9): its ** marks bold, its backticks mono, and the values
 * of the slots in `monoSlots` mono, a list joined by plain " and ". Values go in after the marks are read, so marks in a
 * value stay as text.
 */
function fillRuns(template, values = {}, monoSlots = []) {
  const runs = [];
  const push = (text, bold, mono) => {
    if (text === '') return;
    const last = runs[runs.length - 1];
    if (last && last.bold === bold && last.mono === mono) last.text += text;
    else runs.push({ text, bold, mono });
  };
  String(template).split('**').forEach((boldPart, bi) => {
    const bold = bi % 2 === 1;
    boldPart.split('`').forEach((codePart, ci) => {
      const code = ci % 2 === 1;
      codePart.split(/(\{[^{}]+\})/).forEach((piece) => {
        const m = /^\{([^{}]+)\}$/.exec(piece);
        if (!m || !(m[1] in values)) { push(piece, bold, code); return; }
        const mono = code || monoSlots.includes(m[1]);
        const v = values[m[1]];
        if (Array.isArray(v)) v.forEach((x, i) => { if (i) push(' and ', bold, code); push(String(x), bold, mono); });
        else push(String(v), bold, mono);
      });
    });
  });
  return runs;
}

// ── sets (story tapestry-explorer-change #9; ADR tapestry-explorer-change/0009) ──

const fillIn = (t, v) => Object.entries(v).reduce((s, [k, x]) => s.split(`{${k}}`).join(String(x)), String(t));

/**
 * Which rows of a concept's Sets tab take a control (Decision 2): rows are list-sets' rows, links list-set-links'
 * answer's sets, superset the concept's superset's tapestryKey. → { [tapestryKey]: { mine, change, remove, outOf } },
 * or null with no links answer. A row is the concept's own set when its kind is set, it is not core, and a walk down
 * from the superset reaches it through the rows' `inside`, passing only through the concept's own sets; a stray
 * (Decision 7) keeps its place by its facts. outOf lists the holders whose link CH113 may take out: keyed, and made by
 * neither firmware nor a peer, and taken by unlink-set as a parent (no parentRefused).
 */
function setPlaces(rows, links, superset) {
  if (!Array.isArray(rows) || !Array.isArray(links)) return null;
  const facts = new Map(links.filter((l) => isObject(l) && typeof l.tapestryKey === 'string').map((l) => [l.tapestryKey, l]));
  const ownSet = (k) => { const f = facts.get(k); return !!f && f.kind === 'set' && f.core === false; };
  const kids = new Map();
  for (const r of rows.filter(isObject)) {
    for (const h of Array.isArray(r.inside) ? r.inside : []) {
      if (!isObject(h) || typeof h.tapestryKey !== 'string' || !h.tapestryKey) continue;
      if (!kids.has(h.tapestryKey)) kids.set(h.tapestryKey, []);
      kids.get(h.tapestryKey).push(r.tapestryKey);
    }
  }
  const mine = new Set();
  const seen = new Set([superset]);
  const queue = [superset];
  while (queue.length) {
    for (const c of kids.get(queue.shift()) || []) {
      if (seen.has(c)) continue;
      seen.add(c);
      if (ownSet(c)) { mine.add(c); queue.push(c); }
    }
  }
  for (const r of rows) if (isObject(r) && r.stray === true && ownSet(r.tapestryKey)) mine.add(r.tapestryKey);
  const out = {};
  for (const r of rows.filter(isObject)) {
    const k = r.tapestryKey;
    const m = mine.has(k);
    const f = facts.get(k);
    const ls = m && Array.isArray(f.links) ? f.links.filter(isObject) : [];
    out[k] = { mine: m, change: m, remove: m && f.deleteRefused === null, outOf: ls.filter((l) => typeof l.parent === 'string' && l.parent && l.firmware !== true && !l.peer && !l.parentRefused).map((l) => l.parent) };
  }
  return out;
}

/** The set chooser's choices (Decision 6): the superset first, then the concept's own sets by name, less leaveOut and strays. */
function setChoices(rows, places, leaveOut) {
  const out = new Set(Array.isArray(leaveOut) ? leaveOut : []);
  const list = Array.isArray(rows) ? rows.filter(isObject) : [];
  const nameOf = (r) => (typeof r.name === 'string' && r.name !== '' ? r.name : null);
  const choice = (r, superset) => ({ tapestryKey: r.tapestryKey, name: nameOf(r), superset });
  const top = list.find((r) => r.superset === true);
  const own = list.filter((r) => r.superset !== true && r.stray !== true && !out.has(r.tapestryKey) && places && places[r.tapestryKey] && places[r.tapestryKey].mine)
    .sort((a, b) => {
      const x = nameOf(a);
      const y = nameOf(b);
      if (x === null || y === null) return (x === null) - (y === null);
      return x.localeCompare(y, 'en', { sensitivity: 'base' }) || (x < y ? -1 : x > y ? 1 : 0);
    });
  return [...(top && !out.has(top.tapestryKey) ? [choice(top, true)] : []), ...own.map((r) => choice(r, false))];
}

/** What a set holds in W6 and X94's words, the elements first: "3 elements and 1 set"; null when it holds nothing. */
function holdsWords(elements, sets, WORDS) {
  const one = (n, i) => (n === 1 ? WORDS.W6[i] : fillIn(WORDS.X94[i], { n: n.toLocaleString('en-US') }));
  const parts = [];
  if (Number.isInteger(elements) && elements > 0) parts.push(one(elements, 2));
  if (Number.isInteger(sets) && sets > 0) parts.push(one(sets, 0));
  return parts.length ? parts.join(' and ') : null;
}

// has-atoms, which nothing clears yet, comes first (ADR node-reduction-verdict/0002 Decision 9).
const BLOCK_ORDER = [HAS_ATOMS, 'not-empty', 'in-use', 'claimed', 'still-linked'];
/** A blocked dry run's lines (Decision 8): one a code, in BLOCK_ORDER, each code's counts added up. */
function setBlockedLines(reasons, name, WORDS) {
  const list = Array.isArray(reasons) ? reasons.filter(isObject) : [];
  const count = (pred) => list.filter(pred).reduce((n, r) => n + (Number.isInteger(r.count) && r.count > 0 ? r.count : 0), 0);
  const lines = [];
  for (const code of BLOCK_ORDER) {
    if (!list.some((r) => r.code === code)) continue;
    if (code === HAS_ATOMS) lines.push(fillIn(WORDS.CH369, { name }));
    else if (code === 'not-empty') {
      const holds = holdsWords(count((r) => r.code === code && r.kind === 'elements'), count((r) => r.code === code && (r.kind === 'sets' || r.kind === 'concepts')), WORDS);
      if (holds) lines.push(fillIn(WORDS.CH122, { name, count: holds }));
    } else if (code === 'claimed') lines.push(fillIn(WORDS.CH124, { name }));
    else {
      // CH123 and CH125 are [one, more].
      const n = count((r) => r.code === code);
      const forms = code === 'in-use' ? WORDS.CH123 : WORDS.CH125;
      lines.push(fillIn(n === 1 ? forms[0] : forms[1], { name, count: n.toLocaleString('en-US') }));
    }
  }
  return lines;
}

/** What a set write's answer means (Decisions 4, 5 and 9), from answerOf's reading; never the operation's words. */
function setOutcome(answer) {
  const a = isObject(answer) ? answer : null;
  if (!a || a.kind === 'unreached') return { kind: 'unreached' };
  if (a.kind === 'unknown') return { kind: 'unknown', code: a.code || 'outcome-unknown', message: a.message || UNKNOWN_FALLBACK };
  if (a.kind === 'gate') return { kind: 'gate', status: a.status };
  if (a.kind === 'held') return Array.isArray(a.concepts) ? { kind: 'held', concepts: a.concepts } : { kind: 'held' };
  if (a.kind === 'fields') return { kind: 'refused', code: a.code };
  if (saysAtoms(a)) return refusedForAtoms(a);
  if (a.kind === 'refused') {
    const r = { kind: 'refused', code: a.code };
    if (typeof a.input === 'string') r.input = a.input;
    return withLock(withEnds(r, a), a);
  }
  const d = a.kind === 'done' && isObject(a.data) ? a.data : null;
  if (!d) return { kind: 'unreached' };
  const change = isObject(d.change) && typeof d.change.id === 'string' ? { id: d.change.id } : null;
  const setOf = (s) => ({ tapestryKey: isObject(s) && typeof s.tapestryKey === 'string' ? s.tapestryKey : null, name: isObject(s) && typeof s.name === 'string' && s.name !== '' ? s.name : null });
  switch (d.outcome) {
    case 'created': return { kind: 'created', set: setOf(d.set), change };
    case 'already-exists': return { kind: 'exists', set: setOf(d.set) };
    case 'linked': return { kind: 'linked', change };
    case 'unlinked': return { kind: d.reached === false ? 'left' : 'unlinked', change };
    case 'already-linked':
    case 'already-unlinked': return { kind: 'same' };
    case 'would-delete': return { kind: 'confirm', data: d };
    case 'blocked': return Array.isArray(d.reasons) && d.reasons.length ? { kind: 'blocked', reasons: d.reasons } : { kind: 'refused', code: null };
    case 'deleted': return { kind: 'deleted', change };
    case 'already-gone': return { kind: 'gone' };
    default: return { kind: 'unreached' }; // it says it worked, but not what it did, so nobody can say nothing changed
  }
}

/** delete-set's would-delete answer as the confirm's rows: deleteRows over its relationships, the tags from counts.tags. */
function setDeleteRows(data) {
  const d = isObject(data) ? data : {};
  return deleteRows({ relationships: d.relationships, tags: isObject(d.counts) ? d.counts.tags : 0 });
}

/**
 * The rows and facts the tab draws (Decision 7): a stray, { row, link, parent }, is a set an unlink left in no set, as
 * its row and facts stood before, and the parent it left. Each stray the read does not list is kept, less that parent,
 * and drawn with stray: true; one the read lists again goes. → { rows, links, strays }.
 */
function strayRows(rows, links, strays) {
  const base = Array.isArray(rows) ? rows : [];
  const listed = new Set(base.filter(isObject).map((r) => r.tapestryKey));
  const kept = (Array.isArray(strays) ? strays : []).filter((s) => isObject(s) && isObject(s.row) && !listed.has(s.row.tapestryKey));
  const outRows = [...base, ...kept.map((s) => ({ ...s.row, inside: (Array.isArray(s.row.inside) ? s.row.inside : []).filter((h) => !isObject(h) || h.tapestryKey !== s.parent), stray: true }))];
  const outLinks = Array.isArray(links)
    ? [...links, ...kept.filter((s) => isObject(s.link)).map((s) => ({ ...s.link, links: (Array.isArray(s.link.links) ? s.link.links : []).filter((l) => !isObject(l) || l.parent !== s.parent) }))]
    : null;
  return { rows: outRows, links: outLinks, strays: kept };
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

// ── a concept's properties (story tapestry-explorer-change #18; ADR tapestry-explorer-change/0018) ──

/**
 * Who sees what on the Properties card (Decision 5), in update-property's own order: none for a reader who may not
 * write or an author not known yet, none for no author on record (CH163 has none to name), not-own for the owner's
 * key or another author's (CH163), firmware (CH335) while `locked`, else controls. `locked` defaults to true: a concept
 * that comes with the firmware takes the writer's controls only while firmware safety is off (ADR
 * firmware-safety-switch/0003 § 3).
 */
function propertiesWriter({ role, authorAs, firmware, locked = true } = {}) {
  if (!canChange('owner-and-admins', role) || authorAs === null || authorAs === undefined) return 'none';
  if (authorAs === 'none') return 'none';
  if (authorAs === 'owner' || authorAs === 'another') return 'not-own';
  if (firmware === true && locked) return 'firmware';
  return 'controls';
}

/** The JSON Schema's piece at a property's path, under the concept's section, or null. */
function schemaAt(facts, path) {
  const doc = isObject(facts.schema) && isObject(facts.schema.document) ? facts.schema.document : null;
  const key = isObject(facts.concept) ? facts.concept.key : null;
  let at = doc && isObject(doc.properties) && key ? doc.properties[key] : null;
  for (const seg of path) {
    if (!isObject(at) || !isObject(at.properties)) return null;
    at = at.properties[seg];
  }
  return isObject(at) ? at : null;
}

const samePrefix = (path, prefix) => prefix.every((s, i) => path[i] === s);

/**
 * Each list-properties row's model, by tapestryKey (Decision 5). The primary property, another author's node and a row
 * the writes' tree does not hold have no controls; a marked field has change alone. `locked` is { why: 'group', n } for
 * a group with n properties directly under it, { why: 'marked' } for a marked field, { why: 'source' } for a row
 * with a source whose property can hold a reference (ADR 0016 Decision 10), else null. `current` is what a change card
 * opens with. `values` is the control in "Takes its values from" (ADR 0016 Decision 6): stop on a row with a change
 * control and a source, choose on one with none whose property can hold a reference, else null. With no facts no row
 * has a control.
 */
function propertyRows(rows, facts) {
  const f = isObject(facts) ? facts : null;
  const known = f && Array.isArray(f.properties) ? f.properties.filter(isObject) : [];
  const out = {};
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!isObject(row) || typeof row.tapestryKey !== 'string') continue;
    const model = { tapestryKey: row.tapestryKey, primary: row.primary === true, change: false, remove: false, locked: null, current: null, enumerates: null, values: null };
    out[row.tapestryKey] = model;
    if (!f || model.primary || row.own === false) continue;
    const p = known.find((x) => x.property === row.tapestryKey);
    if (!p) continue;
    const path = Array.isArray(p.path) ? p.path : [];
    const under = known.filter((x) => Array.isArray(x.path) && x.path.length === path.length + 1 && samePrefix(x.path, path)).length;
    const piece = schemaAt(f, path);
    const itemsType = piece && isObject(piece.items) && typeof piece.items.type === 'string' ? piece.items.type : null;
    model.change = true;
    model.remove = !p.marked;
    const linked = Array.isArray(row.valuesFrom) && row.valuesFrom.length > 0;
    const holds = p.holdsReference === 'one' || p.holdsReference === 'list';
    if (p.marked) model.locked = { why: 'marked' };
    else if (p.type === 'object' && under > 0) model.locked = { why: 'group', n: under };
    else if (linked && holds) model.locked = { why: 'source' };
    model.values = linked ? 'stop' : holds ? 'choose' : null;
    model.current = { property: row.tapestryKey, type: p.type, itemsType, required: p.required === true, description: typeof p.description === 'string' ? p.description : null };
    model.enumerates = p.enumerates === undefined ? null : p.enumerates;
  }
  return out;
}

/** The chooser's rows (ADR 0016 Decision 7): list-concepts' rows that graph enumerate takes as a source, in its order. */
function sourceChoices(rows) {
  return (Array.isArray(rows) ? rows : []).filter((r) => isObject(r) && r.asSource === null);
}

/** A stored type in X117's words, "number (number)", as the "JSON type" column reads it (CH216's and CH219's {type}). */
function typeWords(type, WORDS) {
  const word = String(type);
  const s = (WORDS.X117 || []).find((x) => { const m = /^(.+) \(([^()]+)\)$/.exec(x); return m && m[2] === word; });
  return s || word;
}

// ── placing a word in a concept, and taking it out (story tapestry-explorer-change #19; ADR
// tapestry-explorer-change/0019 Decisions 1, 4, 6 and 8 to 10) ──

// The concept keys the membership operations refuse, copied from src/operations/catalog/graph/_elements.js (this module
// has no requires); test/tapestry-explorer-place-node-lib.test.js holds the copy to the original.
const RESERVED_KEYS = Object.freeze(['word', 'graphContext']);

// The words these rules give, copied from the words file as LINES is (this module has no requires; the page passes
// nothing in). test/tapestry-explorer-place-node-lib.test.js holds every one of them to the words file.
const PLACE_WORDS = {
  CH43: 'Not saved',
  CH47: "The owner protects the concept **{concept}**, so an admin's change to it waits for the owner. Ask the owner to make it, or to make a ruling that opens it.",
  CH48: ['{name} is still an element of {concept}', '{concept} is the only concept {name} is an element of, and every {kind} must be an element of at least one concept. Add {name} to another concept first, or delete {name}.'],
  CH52: 'The Explorer got no clear answer, so this change may or may not be saved. Reload and look before you try again.',
  CH506: 'Not known if saved',
  CH509: 'The Explorer got no clear answer when it checked this change. Nothing was changed.',
  CH54: 'The graph refused this change. Nothing changed. An admin of this graph can see why in its change log.',
  CH64: 'Close the notice that {name} was saved',
  CH72: '**Saved.** {name} is now an element of **{concept}**.',
  CH228: '{name} becomes an element of **{concept}**, directly in {set}, and stays an element of **{current}**.',
  CH232: '{name} was not added to {concept}',
  CH233: 'One of your own elements of **{concept}** is already named {name} ({key}), and two of your own elements of one concept cannot share a name. Open the other {name}, or choose another concept.',
  CH237: '**Saved.** {name} is no longer an element of **{concept}**.',
  CH238: ['The values {name} held for **{concept}** in {fields} went too. The change entry keeps them.', 'The value {name} held for **{concept}** in {field} went too. The change entry keeps that value.'],
  CH336: 'Firmware makes {name} an element of **{concept}**, so {name} leaves **{concept}** only while firmware safety is off.',
  CH243: "{author}'s letter makes {name} an element of **{concept}**, so the next read of that letter would make {name} an element of **{concept}** again.",
  CH244: '{name} is an element of **{concept}** through the set {set}, which the concept **{other}** reaches too. So taking {name} out of **{concept}** would take {name} out of **{other}** as well. Remove {name} from **{other}** instead, or change where {set} sits on the Sets tab of **{concept}**.',
};

/** A list of words joined as the card joins sets: ", " between, " and " before the last. */
function joinAnd(list, between = ', ', last = ' and ') {
  if (list.length < 2) return list.join('');
  return `${list.slice(0, -1).join(between)}${last}${list[list.length - 1]}`;
}

/** Whether a word's card shows CH5 and CH6: a writer, a page whose place is an element, and a node the operations take. */
function placeShown(role, data, takesMemberships) {
  return canChange('owner-and-admins', role) && isObject(data) && isObject(data.place) && data.place.as === 'element' && takesMemberships === true;
}

/**
 * Whether a card's line counts among the word's own concepts: list-node-concepts' `counts`, else by the reserved keys (ADR
 * node-reduction-verdict/0002 Amendment 1, point 8).
 */
function countsAmong(row) {
  return isObject(row) && row.counts !== false && !RESERVED_KEYS.includes(row.key);
}

/** Each line's state: none for one that doesn't count; last when one line alone counts; none when refused; else remove. */
function lineStates(rows, refused) {
  const list = Array.isArray(rows) ? rows : [];
  const open = list.filter(countsAmong).length;
  return list.map((r) => {
    if (!countsAmong(r)) return 'none';
    if (open === 1) return 'last';
    if (refused && typeof refused.has === 'function' && refused.has(r.tapestryKey)) return 'none';
    return 'remove';
  });
}

/** The concept chooser's rows: list-concepts' rows that take elements and are not one of the card's lines, in order. */
function addChoices(rows, lineKeys) {
  const lines = new Set(Array.isArray(lineKeys) ? lineKeys : []);
  return (Array.isArray(rows) ? rows : []).filter((r) => isObject(r) && r.takes === true && !lines.has(r.tapestryKey));
}

/** The set chooser's rows: the superset first, then the sets by name without case, then by tapestryKey. */
function placeSetChoices(sets) {
  const low = (s) => (typeof s.name === 'string' ? s.name.toLowerCase() : '');
  const by = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  return (Array.isArray(sets) ? sets : []).filter(isObject).slice().sort((a, b) => (
    (b.superset === true) - (a.superset === true) || by(low(a), low(b)) || by(String(a.tapestryKey), String(b.tapestryKey))
  ));
}

/** CH228: the concept and the card's other concepts in bold, those joined as the card joins sets. */
function addLine({ name, concept, set, current }) {
  const names = Array.isArray(current) ? current : [current];
  return fill(PLACE_WORDS.CH228, { name, concept, set, current: joinAnd(names, '**, **', '** and **') });
}

const changeRef = (data) => (isObject(data) && isObject(data.change) && typeof data.change.id === 'string' ? { id: data.change.id } : null);

/** The toast after added: CH72, "See the change", "Close" with CH64's accessible name, the tick, no "Open {name}". */
function addToast(data, { name, concept }) {
  return { template: PLACE_WORDS.CH72, name, values: { concept }, change: changeRef(data), closeLabel: fill(PLACE_WORDS.CH64, { name }), tick: true };
}

/** The keys of the pressed concept's section the take-out took, but name and slug, in the section's order. */
function takeOutFields(change, conceptKey) {
  const changes = isObject(change) && Array.isArray(change.changes) ? change.changes : [];
  const s = changes.find((c) => isObject(c) && c.change === 'section-removed' && c.concept === conceptKey);
  return s && isObject(s.was) ? Object.keys(s.was).filter((k) => !FROM_NAME.includes(k)) : [];
}

/** The toast after removed: CH237, then CH238 naming the fields that went, each in backticks (mono); the tick. */
function takeOutToast(data, { name, concept, conceptKey }) {
  const d = isObject(data) ? data : {};
  const fields = takeOutFields(d.change, conceptKey).map((f) => `\`${f.split('`').join('')}\``);
  let template = PLACE_WORDS.CH237;
  if (fields.length === 1) template = `${template} ${fill(PLACE_WORDS.CH238[1], { field: fields[0] })}`;
  else if (fields.length > 1) template = `${template} ${fill(PLACE_WORDS.CH238[0], { fields: joinAnd(fields) })}`;
  return { template, name, values: { concept }, change: changeRef(d), closeLabel: fill(PLACE_WORDS.CH64, { name }), tick: true };
}

const refName = (r) => (typeof r.name === 'string' && r.name ? r.name : cut8(r.tapestryKey));

/** The panels every change shares: CH47 for held, CH52 with Reload for unreached (or CH509 with "Try again" for a dry run), else CH54 with the code. */
function sharedPanel(a, concept, { dryRun = false, title = PLACE_WORDS.CH43 } = {}) {
  const panel = (sentence, ways) => ({ title, sentence, ways, hide: false, reread: false });
  if (a.kind === 'held') return panel(fill(PLACE_WORDS.CH47, { concept }), []);
  if (a.kind === 'unknown') {
    return { title: 'Outcome unknown', sentence: a.message || UNKNOWN_FALLBACK, ways: [{ do: 'details', code: a.code || 'outcome-unknown' }], hide: false, reread: true };
  }
  if (a.kind === 'unreached') {
    if (dryRun) return { title, sentence: PLACE_WORDS.CH509, ways: [{ do: 'try-again' }], hide: false, reread: false };
    return { title: PLACE_WORDS.CH506, sentence: PLACE_WORDS.CH52, ways: [{ do: 'reload' }], hide: false, reread: false };
  }
  return panel(PLACE_WORDS.CH54, [{ do: 'details', code: typeof a.code === 'string' ? a.code : 'unknown' }]);
}

/**
 * A take-out's panel by Decision 10's table: { title, sentence, ways, hide, reread }. A way is { do }: take-out (with
 * the other concept's key and name), add, delete (only when ctx.deleteShown), try-again, or details (with the code).
 */
function takeOutRefusal(answer, ctx, { dryRun = false } = {}) {
  const a = isObject(answer) ? answer : {};
  const { name, concept } = isObject(ctx) ? ctx : {};
  const title = fill(PLACE_WORDS.CH48[0], { name, concept });
  const mine = (sentence, ways, o = {}) => ({ title, sentence, ways, hide: !!o.hide, reread: !!o.reread });
  if (a.kind === 'refused') {
    if (a.code === 'firmware-membership') return mine(fill(PLACE_WORDS.CH336, { name, concept }), [], { hide: true });
    if (a.code === 'author-claim' && typeof a.author === 'string' && a.author) {
      return mine(fill(PLACE_WORDS.CH243, { name, concept, author: cut8(a.author) }), [], { hide: true });
    }
    if (a.code === 'other-concept' && isObject(a.other) && isObject(a.via)) {
      const other = refName(a.other);
      return mine(fill(PLACE_WORDS.CH244, { name, concept, other, set: refName(a.via) }), [{ do: 'take-out', concept: a.other.tapestryKey, name: other }]);
    }
    if (a.code === 'last-concept') {
      return mine(fill(PLACE_WORDS.CH48[1], { name, concept, kind: 'word' }), [{ do: 'add' }, ...(ctx && ctx.deleteShown ? [{ do: 'delete' }] : [])], { reread: true });
    }
  }
  return sharedPanel(a, concept, { dryRun });
}

/**
 * An add's panel by Decision 8: { title, sentence, ways }. name-in-use with its holder names the holder's key, cut to 8,
 * in backticks (mono), and opens it ({ do: 'open', node }); every other answer takes the shared panels.
 */
function addRefusal(answer, ctx, { dryRun = false } = {}) {
  const a = isObject(answer) ? answer : {};
  const { name, concept } = isObject(ctx) ? ctx : {};
  if (a.kind === 'refused' && a.code === 'name-in-use' && isObject(a.holder) && typeof a.holder.tapestryKey === 'string') {
    const key = a.holder.tapestryKey;
    return {
      title: fill(PLACE_WORDS.CH232, { name, concept }),
      sentence: fill(PLACE_WORDS.CH233, { name, concept, key: `\`${cut8(key)}\`` }),
      ways: [{ do: 'open', node: key }],
    };
  }
  const { title, sentence, ways } = sharedPanel(a, concept, { dryRun });
  return { title, sentence, ways };
}

// ── renaming and deleting a concept (story tapestry-explorer-change #11; ADR tapestry-explorer-change/0011) ──

/**
 * Which controls a concept's title row shows (Decision 2): none for a reader who may not write or a row with no
 * identity facts; none for firmware's own (checked first, since it carries the assistant's key) or a concept the server
 * finds by its name; both for the assistant's; Delete alone for the owner's own key's or no author's; none for another's.
 * `locked` defaults to true: firmware's own row takes the assistant's controls only while firmware safety is off (ADR
 * firmware-safety-switch/0003 § 3). A row the server finds by its name stays without them, since that refusal is no
 * firmware lock.
 */
function conceptControls(role, row, locked = true) {
  const none = { rename: false, delete: false };
  if (!canChange('owner-and-admins', role) || !isObject(row) || typeof row.authorAs !== 'string') return none;
  if ((row.firmware === true && locked) || row.nameKeyed === true) return none;
  if (row.authorAs === 'assistant') return { rename: true, delete: true };
  if (row.authorAs === 'owner' || row.authorAs === 'none') return { rename: false, delete: true };
  return none;
}

const lowerClean = (s) => cleanText(s).toLowerCase();

/** Whether the typed Name and Plural differ from the concept's names, each cleaned and lowercased (Decision 4). */
function renameDiff(names, typed) {
  const n = isObject(names) ? names : {};
  const t = isObject(typed) ? typed : {};
  return { name: lowerClean(t.name) !== lowerClean(n.singular), plural: lowerClean(t.plural) !== lowerClean(n.plural) };
}

/** CH282: its first form when Name differs, its second when only Plural does, its third while neither does. */
function renameLabel(concept, typed, diff, WORDS) {
  const t = isObject(typed) ? typed : {};
  if (diff && diff.name) return fill(WORDS.CH282[0], { concept, name: cleanText(t.name) });
  if (diff && diff.plural) return fill(WORDS.CH282[1], { concept, plural: cleanText(t.plural) });
  return fill(WORDS.CH282[2], { concept });
}

/**
 * CH281 as { template, values }: its first form when the slug is stored, its second when it follows the name; the slug
 * and the key as the page read them, so the line does not change as the reader types. null for a concept whose JSON
 * holds no key, which is offered its Plural alone under CH303 (owner decision 1).
 */
function keyLine(facts, concept, typed, preview, WORDS) {
  const f = isObject(facts) ? facts : {};
  if (f.keyFollowsName === true) return null;
  return { template: WORDS.CH281[f.slugFollowsName === true ? 1 : 0], values: { slug: f.slug || '', key: f.key || '', concept } };
}

/**
 * The box under the rename form's Name (Decision 5): every other concept lookup-name's concept mode found by the typed
 * name, never the one renamed (`self`), its repeat ignored, by singular then key; first is CH283 for one or more, with
 * {n} the rows' count; each row opens its concept (CH149). It blocks nothing: taken false, no new row. null with no row.
 */
function renameBox(answer, ctx, WORDS) {
  if (!isObject(answer)) return null;
  const c = isObject(ctx) ? ctx : {};
  const seen = new Set([c.self]);
  const rows = [];
  for (const m of Array.isArray(answer.matches) ? answer.matches : []) {
    if (!isObject(m) || typeof m.tapestryKey !== 'string' || seen.has(m.tapestryKey)) continue;
    seen.add(m.tapestryKey);
    rows.push(m);
  }
  if (!rows.length) return null;
  rows.sort((a, b) => byCodePoint(singularOf(a), singularOf(b)) || byCodePoint(a.tapestryKey, b.tapestryKey));
  const typed = cleanText(c.typed) || answer.name || '';
  const n = rows.length;
  const first = n === 1 ? fill(WORDS.CH283[0], { name: typed, concept: c.concept }) : fill(WORDS.CH283[1], { n, name: typed, concept: c.concept });
  const total = Number.isFinite(answer.total) ? answer.total : 0;
  const listed = Array.isArray(answer.matches) ? answer.matches.length : 0;
  return {
    taken: false,
    first,
    rows: rows.map((m) => {
      const name = singularOf(m) || typed;
      return { key: m.tapestryKey, name, line: conceptLine(m, WORDS), control: 'open', controlText: fill(WORDS.CH149, { name }) };
    }),
    more: Math.max(0, total - listed),
    newRow: null,
  };
}

/** The toast after update-concept's updated (Decision 6): CH284 by what changed, CH285 after it for an out-of-date letter. */
function renameToast(data, old, WORDS) {
  const d = isObject(data) ? data : {};
  const names = isObject(d.concept) && isObject(d.concept.names) ? d.concept.names : {};
  const concept = names.singular || old;
  const renamed = Array.isArray(d.changed) && d.changed.includes('name');
  let template = renamed ? WORDS.CH284[0] : WORDS.CH284[1];
  if (d.letterOutOfDate === true) template = `${template} ${WORDS.CH285}`;
  return {
    template,
    name: concept,
    values: { old, concept, plural: names.plural || '' },
    change: changeOf(d),
    closeLabel: fill(WORDS.CH153, { concept }),
    tick: true,
  };
}

/** Where a rename's refusal stands (Decision 6): bad-name under the input it names, name-keyed under Name, else the panel. */
function renameRefusalPlace(answer) {
  const a = isObject(answer) ? answer : {};
  if (a.kind !== 'refused') return 'panel';
  if (a.code === 'bad-name') return a.input === 'plural' ? 'plural' : 'name';
  if (a.code === 'name-keyed') return 'name';
  return 'panel';
}

/** deleteOutcome for delete-concept (Decision 8): blocked keeps every reason, without its message; deleted says whether letters stay. */
function conceptDeleteOutcome(answer) {
  const o = deleteOutcome(answer);
  const d = isObject(answer) && answer.kind === 'done' && isObject(answer.data) ? answer.data : null;
  if (d && d.outcome === 'blocked') {
    return { kind: 'blocked', reasons: (Array.isArray(d.reasons) ? d.reasons : []).filter(isObject).map((r) => ({ code: r.code, kind: r.kind, count: r.count, nodes: Array.isArray(r.nodes) ? r.nodes : [] })) };
  }
  if (saysAtoms(answer)) return refusedForAtoms(answer);
  if (o.kind === 'deleted') return { kind: 'deleted', letters: Array.isArray(d.letters) && d.letters.length > 0, change: changeOf(d) };
  if (o.kind === 'gone') return { kind: 'gone' };
  return o;
}

/** The core roles in the Core nodes tab's order (decision 47). */
const CORE_ROLES = ['superset', 'jsonSchema', 'primaryProperty', 'properties', 'propertyTreeGraph', 'conceptGraph', 'coreNodesGraph'];

/**
 * The confirm card's list for a concept (Decision 8; decision 47): a node row for each core node, in CORE_ROLES' order
 * (two for a doubled role, none for a missing one, none for the header, which CH56 names); a row for each relationship
 * that ends at a node that stays, its near end the part it starts or ends at (the concept itself for its header); a node
 * row for each property; the tags row. Past DELETE_ROWS_SHOWN rows, the rest is counted in `more`.
 */
function conceptDeleteRows(data) {
  const d = isObject(data) ? data : {};
  const nodes = (Array.isArray(d.nodes) ? d.nodes : []).filter(isObject);
  const nodeRow = (x) => ({ kind: 'node', role: x.role, ...endOf(x) });
  const rows = [];
  for (const role of CORE_ROLES) for (const x of nodes) if (x.role === role) rows.push(nodeRow(x));
  for (const r of (Array.isArray(d.relationships) ? d.relationships : []).filter(isObject)) {
    const out = r.direction !== 'in';
    const part = nodes.find((x) => x.tapestryKey === (out ? r.from : r.to));
    let near = { self: true };
    if (isObject(r.tag)) near = { tag: typeof r.tag.type === 'string' ? r.tag.type : '' };
    else if (part && part.role !== 'conceptHeader') near = endOf(part);
    const far = endOf(r.node);
    rows.push({ kind: 'relationship', from: out ? near : far, type: typeof r.type === 'string' ? r.type : '', to: out ? far : near });
  }
  for (const x of nodes) if (x.role === 'property') rows.push(nodeRow(x));
  const tags = isObject(d.counts) && Number.isInteger(d.counts.tags) && d.counts.tags > 0 ? d.counts.tags : 0;
  if (tags) rows.push({ kind: 'tags', n: tags });
  return { rows: rows.slice(0, DELETE_ROWS_SHOWN), more: Math.max(0, rows.length - DELETE_ROWS_SHOWN) };
}

/** Each blocked kind's forms [for more, for one] and its count words; the not-empty kinds have a count of their own. */
const BLOCKED = {
  elements: { forms: ['CH293', 0, 3], count: ['X94', 2, 'W6', 2], control: 'elements' },
  sets: { forms: ['CH293', 1, 4], count: ['X94', 0, 'W6', 0], control: 'sets' },
  concepts: { forms: ['CH293', 2, 5], count: ['L20', 0, 'L20', 1] },
  enumerates: { forms: ['CH295', 0, 5] },
  'field-value': { forms: ['CH295', 1, 6] },
  listed: { forms: ['CH295', 2, 7] },
  'shared-definition': { forms: ['CH295', 3, 8] },
  'not-checked': { forms: ['CH295', 4, 9] },
  links: { forms: ['CH296', 0, 1] },
};

/**
 * The blocked panel's rows (Decision 9): one a reason, in the dry run's order, as { template, values, first, control }.
 * first is the reason's first node for a count of one, else its first two, each { tapestryKey, name }, for the page to
 * link and join with "and"; control is elements or sets where the Explorer has a tab for the work, else null. claimed
 * reads CH124, and atoms CH369 with the first node that has them (ADR node-reduction-verdict/0002 Decision 9). A kind
 * the Explorer has no words for still has its row, so the panel lists every reason that blocks the
 * delete: CH54, with `code` (the reason's code, else its kind) for "Show the technical details", never its message.
 */
function conceptBlockedRows(reasons, concept, WORDS) {
  const out = [];
  for (const r of Array.isArray(reasons) ? reasons : []) {
    if (!isObject(r)) continue;
    const n = Number.isInteger(r.count) && r.count > 0 ? r.count : 0;
    const one = n === 1;
    const first = (Array.isArray(r.nodes) ? r.nodes : []).filter(isObject).slice(0, one ? 1 : 2).map((x) => {
      const e = endOf(x);
      return { tapestryKey: e.key, name: e.name !== null ? e.name : cut8(e.key) };
    });
    if (r.kind === 'letters') { out.push({ template: WORDS.CH124, values: { name: concept }, first, control: null }); continue; }
    if (r.kind === 'atoms') { out.push({ template: WORDS.CH369, values: { name: first.length ? first[0].name : concept }, first, control: null }); continue; }
    const k = BLOCKED[r.kind];
    if (!k) {
      const code = typeof r.code === 'string' && r.code !== '' ? r.code : typeof r.kind === 'string' && r.kind !== '' ? r.kind : 'unknown';
      out.push({ template: WORDS.CH54, values: {}, first: [], control: null, code });
      continue;
    }
    const values = { concept, n: n.toLocaleString('en-US') };
    if (k.count) values.count = one ? WORDS[k.count[2]][k.count[3]] : fill(WORDS[k.count[0]][k.count[1]], { n: values.n });
    out.push({ template: WORDS[k.forms[0]][one ? k.forms[2] : k.forms[1]], values, first, control: k.control || null });
  }
  return out;
}

// ── editing a word (story tapestry-explorer-change #20; ADR tapestry-explorer-change/0020 Decisions 4 to 6) ──

/** A public key's first 8 characters and "…" (CH21, CH22, CH250). */
function shortKey(pubkey) {
  return `${String(pubkey || '').slice(0, 8)}…`;
}

const INSTALLED_RECORD_WHY = 'This node is the record of the firmware installed here. It changes only when firmware is installed.';

/**
 * Whether a word's page shows "Edit {name}'s fields" (CH3), from graph describe-section's answer (Decision 4). For the
 * installed-firmware record (`answer.installedRecord === true || answer.fields === 'firmware-record'`), always returns
 * `{ control: false, why }` with `INSTALLED_RECORD_WHY`, never offering the safety switch. With
 * fields yes: { control: true, form: { renamable, sentence, nameLine } }, the sentence under the title CH21 (another
 * author's) or CH252 (firmware's), the line under a plain name CH22 or CH338, each in runs. Else { control: false, why }:
 * CH250 for a section only the author's letter holds, CH337 for one only firmware's file holds, each in runs; null for
 * every other answer, a person node's and a placeholder's (owner decision 4), and no answer. `locked` defaults to true:
 * CH252 stands only while firmware safety is on (ADR firmware-safety-switch/0003 § 3, decision 55). CH337 and CH338
 * follow describe-section's `fields` and `rename`, which follow the switch already.
 */
function sectionEdit(answer, WORDS, locked = true) {
  const none = { control: false, why: null };
  if (!isObject(answer)) return none;
  if (answer.installedRecord === true || answer.fields === 'firmware-record') {
    return { control: false, why: [{ text: INSTALLED_RECORD_WHY, bold: false, mono: false }] };
  }
  const node = isObject(answer.node) ? answer.node : {};
  const name = node.name || (isObject(answer.section) && typeof answer.section.name === 'string' ? answer.section.name : '');
  const key = shortKey(node.author);
  const conceptKey = isObject(answer.concept) && answer.concept.key ? answer.concept.key : '';
  if (answer.fields === 'yes') {
    if (answer.whose === 'person' || answer.whose === 'placeholder') return none;
    const renamable = answer.rename === 'yes';
    let sentence = null;
    let nameLine = null;
    if (answer.whose === 'author') {
      sentence = fillRuns(WORDS.CH21, { name, 'public key': key }, ['public key']);
      if (!renamable) nameLine = fillRuns(WORDS.CH22, { name, 'public key': key }, ['public key']);
    } else if (answer.whose === 'firmware') {
      if (locked) sentence = fillRuns(WORDS.CH252, { name });
      if (!renamable) nameLine = fillRuns(WORDS.CH338, { name });
    }
    return { control: true, form: { renamable, sentence, nameLine } };
  }
  if (answer.fields === 'not-own-node') return { control: false, why: fillRuns(WORDS.CH250, { name, 'public key': key, 'concept key': conceptKey }, ['public key', 'concept key']) };
  if (answer.fields === 'firmware-node') return { control: false, why: fillRuns(WORDS.CH337, { name, 'concept key': conceptKey }, ['concept key']) };
  return none;
}

/** The rows every edit opens with, before the JSON Schema's other fields. */
const EDIT_FIRST = ['slug', 'name', 'description'];
const isLink = (v) => typeof v === 'string' && v.startsWith('tapestry:');

/**
 * The edit form's rows (Decision 5): slug, name, description, then each field the JSON Schema names in the section, in
 * its order. Each is formFields-like, { field, label, input, required, description, examples, enumerates }, with input
 * null for a row that stands as the card reads it: the slug; an object, or a list but one of text with a source; a tapestry: value in a field that is
 * not a chooser; a property whose values come from a set (enumerates with no concept); and each field named in
 * readOnly, those firmware's form of an ENUMERATES link fills (describe-section's firmwareEnumerated). A field the JSON
 * Schema names with no property node takes the input its schema type gives. Name is always required.
 */
function editRows({ properties, schema, sectionKey, section, readOnly } = {}) {
  const sec = sectionOf(schema, sectionKey);
  const required = new Set(sec && Array.isArray(sec.required) ? sec.required : []);
  const fieldSchemas = sec && isObject(sec.properties) ? sec.properties : {};
  const values = isObject(section) ? section : {};
  const fixed = new Set(Array.isArray(readOnly) ? readOnly : []);
  const props = new Map();
  for (const p of Array.isArray(properties) ? properties : []) {
    if (p && typeof p.name === 'string' && Array.isArray(p.path) && p.path.length === 1 && !props.has(p.name)) props.set(p.name, p);
  }
  const fields = [...EDIT_FIRST, ...Object.keys(fieldSchemas).filter((x) => !EDIT_FIRST.includes(x))];
  return fields.map((field) => {
    const fieldSchema = isObject(fieldSchemas[field]) ? fieldSchemas[field] : {};
    const prop = props.get(field) || { name: field, type: firstType(fieldSchema.type || 'string') };
    let input = field === 'slug' ? null : field === 'name' ? 'text' : inputOf(prop, fieldSchema);
    const value = values[field];
    if (input === 'choosers') {
      if (value !== undefined && value !== null && !(Array.isArray(value) && value.every((x) => typeof x === 'string'))) input = null;
    } else if (input && (isObject(value) || Array.isArray(value))) input = null;
    if (input && !isChooser(input) && isLink(value)) input = null;
    if (input && prop.enumerates && !(typeof prop.enumerates.concept === 'string' && prop.enumerates.concept)) input = null;
    if (input && fixed.has(field)) input = null;
    const description = typeof fieldSchema.description === 'string' && fieldSchema.description ? fieldSchema.description : (typeof prop.description === 'string' && prop.description ? prop.description : null);
    return {
      field,
      label: field,
      input,
      required: field === 'name' || required.has(field),
      description,
      examples: Array.isArray(fieldSchema.examples) && fieldSchema.examples.length ? fieldSchema.examples : null,
      enumerates: isChooser(input) ? prop.enumerates : null,
      ...(isChooser(input) && typeof prop.property === 'string' ? { property: prop.property } : {}),
    };
  });
}

/**
 * CH455 for a rename refused value-in-use (ADR graph-operations-first-slice/0136 Amendment 1, item 4) → { title, sentence },
 * the sentence before its bold is drawn: at most three names, then how many more.
 */
function valueInUse(refused, name, words) {
  const named = (refused.nodes || []).slice(0, 3).map((n) => n.name || shortKey(n.tapestryKey));
  const n = Number.isInteger(refused.holders) ? refused.holders : named.length;
  const more = n - named.length;
  const parts = more > 0 ? [...named, `${more} more`] : named;
  const names = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts.join('');
  const [title, many, one] = words.CH455;
  return { title: title.split('{name}').join(name), sentence: (n === 1 ? one : many).split('{n}').join(String(n)).split('{names}').join(names) };
}

/**
 * The slug a save will leave (Decision 5; _elements.js's renamedJson): the section's, or the opening name's slug when it
 * has none, while the name is unchanged; during a rename the typed name's slug only where the section held the slug the
 * opening name gave (or none), else the section's unchanged.
 */
function editSlug(sectionSlug, openingName, typedName) {
  const was = slugOf(openingName);
  const held = typeof sectionSlug === 'string' && sectionSlug ? sectionSlug : null;
  if (cleanText(typedName) === cleanText(openingName)) return held || was;
  if (!held || held === was) return slugOf(typedName);
  return held;
}

const jsonText = (v) => JSON.stringify(v === undefined ? null : v);
const hasValue = (o, f) => isObject(o) && Object.prototype.hasOwnProperty.call(o, f) && o[f] !== null && o[f] !== undefined && o[f] !== '';

/**
 * update-node's fields from the edit (Decision 6): for each row with an input, name and slug aside, nothing when its
 * value, normalized as fieldsOf normalizes it, equals the opening value as JSON; null when it was emptied or cleared and
 * the opening value was set (the field taken out); the normalized value otherwise.
 */
function editFieldsOf(rows, opening, values) {
  const given = isObject(values) ? values : {};
  const out = {};
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row || !row.input || FROM_NAME.includes(row.field)) continue;
    if (!Object.prototype.hasOwnProperty.call(given, row.field)) continue;
    const sent = fieldsOf([row], { [row.field]: given[row.field] });
    if (!Object.prototype.hasOwnProperty.call(sent, row.field)) {
      if (hasValue(opening, row.field)) out[row.field] = null;
      continue;
    }
    const was = isObject(opening) ? opening[row.field] : undefined;
    if (jsonText(sent[row.field]) !== jsonText(was)) out[row.field] = sent[row.field];
  }
  return out;
}

/** update-node's body for the edit (Decision 6): a name only when renamable and changed once cleaned. */
function editInputs({ node, concept, rows, opening, values, openingName, typedName, renamable, tolerate } = {}) {
  const out = { node, concept };
  if (renamable && cleanText(typedName) !== cleanText(openingName)) out.name = cleanText(typedName);
  out.fields = editFieldsOf(rows, opening, values);
  if (tolerate === true) out.tolerate = true;
  return out;
}

// ── Story tapestry-explorer-change #10: moving an element from one set of a concept to another ──────────────────────

const keyedSet = (k) => typeof k === 'string' && k !== '' && k !== '{}';

/**
 * The move controls of the card "Concepts {name} is an element of" (ADR tapestry-explorer-change/0010 Decision 2): for
 * each concept of list-node-concepts' `concepts`, by its tapestryKey, one { from: { tapestryKey, name }, to } for each
 * set its line names, in the line's order, that list-element-moves' `answer` lets the word leave (refused null) with
 * somewhere to go, less each "concept:from" in `gone` (a Set or a list), the sets a refusal took away. A concept the read
 * leaves out, such as word's, has none. Null with no answer, or when the read refuses the node: no control at all.
 */
function moveControls(concepts, answer, gone) {
  if (!isObject(answer) || answer.refused || !Array.isArray(answer.concepts)) return null;
  const left = gone instanceof Set ? gone : new Set(Array.isArray(gone) ? gone : []);
  const out = {};
  for (const c of Array.isArray(concepts) ? concepts : []) {
    if (!isObject(c) || typeof c.tapestryKey !== 'string') continue;
    const entry = answer.concepts.find((x) => isObject(x) && x.concept === c.tapestryKey);
    const moves = entry && Array.isArray(entry.moves) ? entry.moves : [];
    out[c.tapestryKey] = (Array.isArray(c.sets) ? c.sets : [])
      .filter((s) => isObject(s) && keyedSet(s.tapestryKey) && !left.has(`${c.tapestryKey}:${s.tapestryKey}`))
      .map((s) => ({ s, m: moves.find((x) => isObject(x) && x.from === s.tapestryKey) }))
      .filter(({ m }) => m && m.refused === null && Array.isArray(m.to) && m.to.length > 0)
      .map(({ s, m }) => ({ from: { tapestryKey: s.tapestryKey, name: typeof s.name === 'string' && s.name !== '' ? s.name : null }, to: m.to }));
  }
  return out;
}

/** CH164 for the rows another author made: its first form for one, its key cut to 8; its second for more; else null. */
function theirsLine(rows, WORDS) {
  const theirs = (Array.isArray(rows) ? rows : []).filter((r) => isObject(r) && r.own === false);
  if (!theirs.length) return null;
  if (theirs.length === 1) return fill(WORDS.CH164[0], { author: cut8(theirs[0].author), property: theirs[0].name });
  return fill(WORDS.CH164[1], { properties: theirs.map((r) => r.name).join(' and ') });
}

/**
 * What the form of a new property sends (Decision 7): concept, the name as typed, type and required always; a
 * description only when not blank once trimmed; parent only for a group chosen; the items' type only for a list.
 */
function addInputs(values, concept) {
  const v = isObject(values) ? values : {};
  const out = { concept, name: v.name, type: v.type, required: v.required === true };
  const description = typeof v.description === 'string' ? v.description.trim() : '';
  if (description) out.description = description;
  if (typeof v.parent === 'string' && v.parent) out.parent = v.parent;
  if (v.type === 'array') out.schema = { items: { type: v.itemsType || 'string' } };
  return out;
}

/**
 * What a change card sends (Decision 8): the property, then only what differs from `current`. A list's item type goes
 * when the type becomes a list or the item type differs; { items: null } when it stops being a list. An emptied
 * description is sent empty, which takes it out.
 */
function changeInputs(current, values) {
  const c = isObject(current) ? current : {};
  const v = isObject(values) ? values : {};
  const out = { property: c.property };
  if (v.type !== c.type) out.type = v.type;
  const wasList = c.type === 'array';
  if (v.type === 'array' && (!wasList || v.itemsType !== c.itemsType)) out.schema = { items: { type: v.itemsType } };
  else if (wasList && v.type !== 'array') out.schema = { items: null };
  if (v.required !== c.required) out.required = v.required === true;
  const description = typeof v.description === 'string' ? v.description.trim() : '';
  if (description !== (c.description || '')) out.description = description;
  return out;
}

/**
 * The confirm card from remove-property's dry run (Decision 9): every removed entry after the first as { name,
 * parent }, ten at most, `more` the rest (CH57), and `held` the elements that still hold a value there.
 */
function confirmRows(data) {
  const d = isObject(data) ? data : {};
  const all = (Array.isArray(d.removed) ? d.removed : []).slice(1).filter(isObject)
    .map((r) => ({ name: r.field, parent: Array.isArray(r.path) && r.path.length > 1 ? r.path[r.path.length - 2] : null }));
  const rows = all.slice(0, DELETE_ROWS_SHOWN);
  const hold = isObject(d.elements) && isObject(d.elements.stillHold) ? Number(d.elements.stillHold.count) : 0;
  return { rows, more: all.length - rows.length, held: Number.isFinite(hold) ? hold : 0 };
}

/** A form for one the words file writes short, ending "…": the short form, then the form for many after its last word. */
function oneForm(short, full) {
  const s = String(short).replace(/\s*(…|\.\.\.)$/, '');
  const word = s.slice(s.lastIndexOf(' ') + 1);
  const i = String(full).indexOf(`, ${word} `);
  return i < 0 ? String(short) : `${s} ${String(full).slice(i + word.length + 3)}`;
}

/**
 * Where a refusal stands and its words (Decision 10). `place` is add, change or delete; ctx is { property, concept,
 * place } with `place` CH194's {place}. bad-name and name-in-use stand under Name and bad-description under
 * Description (`field`, `line`); every other answer is a panel under the place's title, or CH43 for a code the
 * Explorer has no sentence for (CH50's title on the confirm card). A null `sentence` leaves ChangeFailure its own:
 * CH52 with "Try again", or CH54 with the code under "Show the technical details". `reread` is true for a refusal
 * the same press would meet again, so the reads run again.
 *
 * Story #16 (ADR 0016 Decisions 9 and 10): `place` choose or stop takes CH212 or CH213 as its title, with ctx.source
 * the concept chosen or the control's {source}; refuses-references reads CH214 as fillRuns' runs, each keyword mono;
 * enumerated-elsewhere CH215, not-enumerable CH216, reserved-source CH217 and no-superset CH218, each only with the
 * fact it fills, else CH43. On change, enumerated-field reads CH310 with the source the refusal names, else CH54.
 */
function propertyFailure(answer, place, ctx, WORDS, { dryRun = false } = {}) {
  const a = isObject(answer) ? answer : {};
  const c = isObject(ctx) ? ctx : {};
  const property = c.property;
  const concept = c.concept;
  const source = c.source;
  const titles = {
    add: fill(WORDS.CH189, { property }), change: fill(WORDS.CH190, { property }), delete: fill(WORDS.CH50[0], { name: property }),
    choose: fill(WORDS.CH212, { property, source }), stop: fill(WORDS.CH213, { property, source }),
  };
  const title = titles[place] || titles.change;
  const out = { title, sentence: null, field: null, line: null, tryAgain: false, details: null, reread: false };
  const under = (field, line) => ({ ...out, title: null, field, line });
  if (a.kind === 'held') return { ...out, sentence: fill(WORDS.CH47[0], { concept }) };
  if (a.kind === 'unknown') return { ...out, title: 'Outcome unknown', sentence: a.message || UNKNOWN_FALLBACK, details: a.code || 'outcome-unknown', reread: true };
  if (a.kind === 'unreached') {
    if (dryRun) return { ...out, tryAgain: true, reload: false, dryRun: true };
    return { ...out, title: WORDS.CH506, reload: true };
  }
  if (a.kind !== 'refused') return { ...out, title: place === 'delete' ? title : WORDS.CH43, sentence: WORDS.CH54 };
  if (a.code === 'bad-name' && place === 'add') return under('name', WORDS.CH193);
  if (a.code === 'name-in-use' && place === 'add') return under('name', fill(WORDS.CH194, { concept, property, place: c.place || '' }));
  if (a.code === 'bad-description' && place !== 'delete') return under('description', WORDS.CH109);
  if (a.code === 'has-properties') return { ...out, sentence: fill(WORDS.CH191, { property }) };
  const node = isObject(a.node) ? a.node : null;
  if (a.code === 'marked-field') return { ...out, sentence: fill(WORDS.CH192, { property: node && node.name ? node.name : property, concept }), reread: true };
  // The property, or one inside it, has Atoms (ADR node-reduction-verdict/0002 Decisions 5 and 9).
  if (saysAtoms(a) && place === 'delete') return { ...out, sentence: fill(WORDS.CH369, { name: node && node.name ? node.name : property }), reread: true };
  if (a.code === 'not-own-node') {
    if (node && node.name && node.author) return { ...out, sentence: fill(WORDS.CH51, { name: node.name, 'public key': cut8(node.author) }), reread: true };
    return { ...out, sentence: WORDS.CH54, reread: true };
  }
  if (a.code === 'enumerated-field' && place === 'change') {
    if (node && node.name) return { ...out, sentence: fill(WORDS.CH310, { property, source: node.name }), reread: true };
    return { ...out, sentence: WORDS.CH54, reread: true };
  }
  if (place === 'choose' || place === 'stop') {
    const keywords = Array.isArray(a.keywords) ? a.keywords.filter((k) => typeof k === 'string') : [];
    if (a.code === 'refuses-references' && keywords.length) return { ...out, sentence: fillRuns(WORDS.CH214, { concept, property, keywords }, ['keywords']) };
    if (a.code === 'enumerated-elsewhere' && node && node.name) return { ...out, sentence: fill(WORDS.CH215, { property, other: node.name }), reread: true };
    if (a.code === 'not-enumerable' && typeof a.holds === 'string') return { ...out, sentence: fill(WORDS.CH216, { property, type: typeWords(a.holds, WORDS) }), reread: true };
    if (a.code === 'reserved-source') return { ...out, sentence: fill(WORDS.CH217, { property, source }), reread: true };
    if (a.code === 'no-superset') return { ...out, sentence: fill(WORDS.CH218, { property, source }), reread: true };
  }
  return { ...out, title: place === 'delete' ? title : WORDS.CH43, details: a.code || 'unknown' };
}

const TOASTS = {
  added: ['CH174', true], 'already-exists': ['CH175', false], updated: ['CH180', true], unchanged: ['CH181', false],
  removed: ['CH185', true], 'already-gone': ['CH186', false],
  // Story #16 (ADR 0016 Decision 8): these never add CH187, the schema did not change.
  enumerated: ['CH206', true], 'already-enumerated': ['CH207', false], unenumerated: ['CH210', true], 'not-enumerated': ['CH211', false],
};
const VALUES_OUTCOMES = ['enumerated', 'already-enumerated', 'unenumerated', 'not-enumerated'];

/**
 * The toast after a change of a property (Decision 11): its sentence by outcome, then, after added, updated or removed
 * with elements that stopped fitting, CH187 in its form for n, one or "at least" (`fails` true: the page adds CH188's
 * link). `change` is the entry "See the change" opens, on the outcomes that record one; `tick` is false on the others.
 *
 * Story #16 (ADR 0016 Decision 8): enumerated, already-enumerated, unenumerated and not-enumerated, with {source}
 * ctx.source, the answer's own name first for already-enumerated. After enumerated, CH208 follows when
 * values.forProperty.count > 0, in its form for n, one or "at least" (values.beyond), and `elementsLink` is true: the
 * page adds CH209.
 */
function propertyToast(outcome, data, ctx, WORDS) {
  const d = isObject(data) ? data : {};
  const c = isObject(ctx) ? ctx : {};
  if (VALUES_OUTCOMES.includes(outcome)) {
    const [vid, vtick] = TOASTS[outcome];
    const named = outcome === 'already-enumerated' && isObject(d.source) && typeof d.source.name === 'string' && d.source.name ? d.source.name : c.source;
    const v = isObject(d.values) ? d.values : {};
    const forProperty = outcome === 'enumerated' && isObject(v.forProperty) ? Number(v.forProperty.count) : 0;
    const m = Number.isFinite(forProperty) && forProperty > 0 ? forProperty : 0;
    const vtemplate = m > 0 ? `${WORDS[vid]} ${WORDS.CH208[v.beyond === true ? 2 : m === 1 ? 1 : 0]}` : WORDS[vid];
    return { template: vtemplate, name: c.property, values: { property: c.property, concept: c.concept, source: named, n: m.toLocaleString('en-US') }, change: vtick ? changeOf(d) : null, tick: vtick, fails: false, elementsLink: m > 0 };
  }
  const [id, tick] = TOASTS[outcome] || TOASTS.unchanged;
  let template = WORDS[id];
  let n = 0;
  const stopped = tick && isObject(d.elements) && isObject(d.elements.stoppedFitting) ? Number(d.elements.stoppedFitting.count) : 0;
  if (stopped > 0) {
    n = stopped;
    template = `${template} ${WORDS.CH187[d.elements.beyond === true ? 2 : n === 1 ? 1 : 0]}`;
  }
  return { template, name: c.property, values: { property: c.property, concept: c.concept, n: n.toLocaleString('en-US') }, change: tick ? changeOf(d) : null, tick, fails: n > 0 };
}

/** An Elements tab address with choice=fails, every other part of it (graph, route) kept (Decision 11, CH188). */
function failsAddress(path) {
  const s = String(path || '');
  const h = s.indexOf('#');
  const hash = h < 0 ? '' : s.slice(h);
  const base = h < 0 ? s : s.slice(0, h);
  const q = base.indexOf('?');
  const params = new URLSearchParams(q < 0 ? '' : base.slice(q + 1));
  params.set('choice', 'fails');
  return `${q < 0 ? base : base.slice(0, q)}?${params.toString()}${hash}`;
}

/**
 * move-element's answer, as answerOf gives it, in the card's terms (Decision 5): moved with its change entry, same for
 * already-moved, gate, held with its concepts, unreached, or refused with its code and input. Never the operation's words.
 */
function moveOutcome(answer) {
  const a = isObject(answer) ? answer : null;
  if (!a || a.kind === 'unreached') return { kind: 'unreached' };
  if (a.kind === 'unknown') return { kind: 'unknown', code: a.code || 'outcome-unknown', message: a.message || UNKNOWN_FALLBACK };
  if (a.kind === 'gate') return { kind: 'gate', status: a.status };
  if (a.kind === 'held') return Array.isArray(a.concepts) ? { kind: 'held', concepts: a.concepts } : { kind: 'held' };
  if (a.kind === 'fields') return { kind: 'refused', code: a.code };
  if (a.kind === 'refused') {
    const r = { kind: 'refused', code: a.code };
    if (typeof a.input === 'string') r.input = a.input;
    return withEnds(r, a);
  }
  const d = a.kind === 'done' && isObject(a.data) ? a.data : null;
  if (d && d.outcome === 'moved') return { kind: 'moved', change: changeOf(d) };
  if (d && d.outcome === 'already-moved') return { kind: 'same' };
  return { kind: 'unreached' }; // it says it worked, but not what it did, so nobody can say nothing changed
}

/** The codes after which the same press is refused the same way, so that set's control goes (Decision 6). */
const MOVE_FIXED = ['firmware-membership', 'author-claim'];

/**
 * The failure panel's own sentence for a refused move (Decision 6): CH334 for firmware-membership (ADR
 * firmware-safety-switch/0003 § 5), CH136 for author-claim with the author cut to 8 and "…", each filled with
 * { name, set }; null for any other outcome, which ChangeFailure words (CH47, CH52, CH54).
 */
function moveSentence(outcome, fills, WORDS) {
  if (!isObject(outcome) || outcome.kind !== 'refused') return null;
  const v = isObject(fills) ? fills : {};
  if (outcome.code === 'firmware-membership') return fill(WORDS.CH334, { name: v.name, set: v.set });
  if (outcome.code === 'author-claim') return fill(WORDS.CH136, { name: v.name, set: v.set, author: cut8(v.author) });
  return null;
}

// ── the load-bearing confirm, the restore and the move back (firmware-safety-switch #4; ADR firmware-safety-switch/0004) ──

/** CH343's sentence for each delete case (ADR § 1a). concept-slug is update-concept's, which no delete answers with. */
const LOAD_BEARING_STOPS = { concept: 0, 'relationship-type': 1, 'fields-set': 2, 'relays-set': 3 };

/**
 * The load-bearing block of a delete's confirm card (ADR § 1a): CH342, then CH343's sentence for the case, each in runs,
 * and the filled button's words, CH344 in CH59's place. A concept takes CH342's second form, with {concept}. Null for no
 * case, or one no delete answers with.
 */
function loadBearingBlock(loadBearing, fills, WORDS) {
  const stops = typeof loadBearing === 'string' ? LOAD_BEARING_STOPS[loadBearing] : undefined;
  if (!Number.isInteger(stops)) return null;
  const v = isObject(fills) ? fills : {};
  const concept = loadBearing === 'concept';
  const values = concept ? { concept: v.concept } : { name: v.name };
  return {
    lines: [fillRuns(WORDS.CH342[concept ? 1 : 0], values), fillRuns(WORDS.CH343[stops], values)],
    button: fill(WORDS.CH344, { name: v.name }),
  };
}

/** The fields a load-bearing edit can name, in the order the card words them, and CH345's sentence for each (ADR § 2a). */
const LOAD_BEARING_FIELDS = ['slug', 'alias', 'category'];
const FIELD_SENTENCE = { slug: 1, alias: 2, category: 3 };

/**
 * The card of a load-bearing edit (ADR § 2a), from useChange's answer: CH345's title and CH346's button for one field,
 * CH354's for several, the fields joined as the card joins sets (the words file's {field} words are the fields' own
 * names); under the title CH345's sentence for each field in the order slug, alias, category, {old} from the values the
 * form opened with and {new} from those sent, in mono; then CH347. `fields` lists the fields named, in that order. Null
 * for any other answer, or a load-bearing refusal naming none of the three.
 */
function loadBearingEdit(answer, ctx, WORDS) {
  if (!isObject(answer) || answer.kind !== 'refused' || answer.code !== 'load-bearing' || !Array.isArray(answer.fields)) return null;
  const fields = LOAD_BEARING_FIELDS.filter((f) => answer.fields.includes(f));
  if (!fields.length) return null;
  const c = isObject(ctx) ? ctx : {};
  const valueOf = (o, f) => (isObject(o) && o[f] !== undefined && o[f] !== null ? o[f] : '');
  const one = fields.length === 1;
  const named = one ? fields[0] : joinAnd(fields);
  return {
    title: one ? fill(WORDS.CH345[0], { field: named, name: c.name }) : fill(WORDS.CH354[0], { fields: named, name: c.name }),
    sentences: fields.map((f) => fillRuns(WORDS.CH345[FIELD_SENTENCE[f]], { name: c.name, old: valueOf(c.opening, f), new: valueOf(c.sent, f) }, ['old', 'new'])),
    confirm: one ? fill(WORDS.CH346, { field: named }) : fill(WORDS.CH354[1], { fields: named }),
    keep: WORDS.CH347,
    fields,
  };
}

/**
 * lifecycle firmware-edits' answer, for one word's page (ADR § 5c; Amendment 1, item 1): its node item, and the
 * relationship items into it, sorted. A missing membership (HAS_ELEMENT) whose set belongs to a concept the word is
 * still in (`from.concept` among conceptKeys) is a move, undone by moving back; any other missing one, a set link
 * among them, which move-element cannot make (review round 1, finding 3), and one whose properties differ, is a
 * relationship the restore takes. Items into another node, or out of this one, are left out.
 */
function firmwareEdits(edits, nodeKey, conceptKeys) {
  const items = isObject(edits) && Array.isArray(edits.first) ? edits.first.filter(isObject) : [];
  const keys = new Set(Array.isArray(conceptKeys) ? conceptKeys : []);
  const into = items.filter((x) => x.kind === 'relationship' && isObject(x.from) && isObject(x.to) && x.to.tapestryKey === nodeKey);
  const moved = (r) => r.type === 'HAS_ELEMENT' && r.differs === 'missing' && isObject(r.from.concept) && keys.has(r.from.concept.tapestryKey);
  return {
    node: items.find((x) => x.kind === 'node' && x.tapestryKey === nodeKey) || null,
    relationships: into.filter((r) => !moved(r) && (r.differs === 'missing' || r.differs === 'properties')),
    moves: into.filter(moved),
  };
}

/** Whether "Restore firmware's version…" shows (ADR § 3a; decision 74): the owner, and a node item or a relationship to take. */
function restoreShown(role, view) {
  if (!canChange('owner-only', role) || !isObject(view)) return false;
  return isObject(view.node) || (Array.isArray(view.relationships) && view.relationships.length > 0);
}

/**
 * What the restore sends to lifecycle seed-firmware (ADR § 4a; Amendment 1, item 3): take is always the node, which
 * changes nothing on a node that is unchanged; takeRelationships, each { type, from, to } by tapestryKey, only when the
 * view lists a relationship to take. A move is never taken: it is moved back.
 */
function restoreInputs(nodeKey, view) {
  const rels = isObject(view) && Array.isArray(view.relationships) ? view.relationships.filter(isObject) : [];
  const inputs = { take: [nodeKey] };
  if (rels.length) inputs.takeRelationships = rels.map((r) => ({ type: r.type, from: r.from.tapestryKey, to: r.to.tapestryKey }));
  return inputs;
}

/**
 * The restore's confirm card (ADR §§ 4a and 5c): CH349 and CH350 with {name}; its lines in runs, CH357 for the sets a
 * taken-out membership goes back into (one set, or {count} and {sets} joined as the card joins sets), then CH358 when
 * the run would also put back firmware nodes deleted here (one, or {count}); CH351's two strings; CH352. A relationship
 * whose properties differ is still there, so CH357 names only the missing ones.
 */
function restoreCard(name, view, wouldAdd, WORDS) {
  const rels = isObject(view) && Array.isArray(view.relationships) ? view.relationships.filter(isObject) : [];
  const sets = rels.filter((r) => r.differs === 'missing').map((r) => endName(r.from));
  const lines = [];
  if (sets.length === 1) lines.push(fillRuns(WORDS.CH357[0], { name, set: sets[0] }));
  else if (sets.length > 1) lines.push(fillRuns(WORDS.CH357[1], { name, count: sets.length.toLocaleString('en-US'), sets: joinAnd(sets) }));
  const added = Number.isInteger(wouldAdd) && wouldAdd > 0 ? wouldAdd : 0;
  if (added === 1) lines.push(fillRuns(WORDS.CH358[0]));
  else if (added > 1) lines.push(fillRuns(WORDS.CH358[1], { count: added.toLocaleString('en-US') }));
  return {
    title: fill(WORDS.CH349, { name }),
    sentence: fill(WORDS.CH350, { name }),
    lines,
    confirm: [fill(WORDS.CH351[0], { name }), fill(WORDS.CH351[1], { name })],
    keep: WORDS.CH352,
  };
}

/**
 * What seed-firmware's answer means for the restore (ADR § 4a), from answerOf's reading: restored; gate with its
 * status; unreached for a failed fetch and a server failure alike, as CH52 covers both; else refused with its code.
 */
function restoreOutcome(answer) {
  const a = isObject(answer) ? answer : null;
  if (!a || a.kind === 'unreached') return { kind: 'unreached' };
  if (a.kind === 'unknown') return { kind: 'unknown', code: a.code || 'outcome-unknown', message: a.message || UNKNOWN_FALLBACK };
  if (a.kind === 'gate') return { kind: 'gate', status: a.status };
  if (a.kind === 'done') return { kind: 'restored' };
  return { kind: 'refused', code: typeof a.code === 'string' ? a.code : null };
}

/**
 * The moves to undo on a word's card "Concepts {name} is an element of" (ADR § 5c): for each move firmwareEdits finds,
 * { concept, to, from }: concept the tapestryKey of the concept whose line it stands under; to firmware's set; from the
 * one set or superset that line holds the word directly in, or null when it holds it in two or more (or in a set with
 * no key), so no "Move it back" shows. `concepts` are list-node-concepts' concepts, each { tapestryKey, sets }.
 */
function moveBacks(edits, nodeKey, concepts) {
  const lines = Array.isArray(concepts) ? concepts.filter((c) => isObject(c) && typeof c.tapestryKey === 'string') : [];
  const end = (n) => ({ tapestryKey: n.tapestryKey, name: endName(n) });
  return firmwareEdits(edits, nodeKey, lines.map((c) => c.tapestryKey)).moves.map((m) => {
    const line = lines.find((c) => c.tapestryKey === m.from.concept.tapestryKey);
    const sets = Array.isArray(line.sets) ? line.sets.filter(isObject) : [];
    const sits = sets.length === 1 && typeof sets[0].tapestryKey === 'string' && sets[0].tapestryKey ? sets[0] : null;
    return { concept: line.tapestryKey, to: end(m.from), from: sits ? end(sits) : null };
  });
}

/** A move back's line (ADR § 5c): CH355 in runs, {set} firmware's set; with a `from`, CH356's control and its accessible name. */
function moveBackLine(move, name, WORDS) {
  const m = isObject(move) ? move : {};
  const set = isObject(m.to) ? m.to.name : '';
  const back = isObject(m.from);
  return {
    sentence: fillRuns(WORDS.CH355, { name, set }),
    control: back ? WORDS.CH356[0] : null,
    label: back ? fill(WORDS.CH356[1], { name, set }) : null,
  };
}

module.exports = {
  brokenEndsOf,
  propertiesWriter, propertyRows, sourceChoices, typeWords, theirsLine, addInputs, changeInputs, confirmRows, oneForm, propertyFailure, propertyToast, failsAddress,
  canChange, formFields, isChooser, slugOf, fieldsOf, answerOf, UNKNOWN_FALLBACK, problemLine, problemTargets, LINES, LOOKUP_PAUSE, nameKey, matchLine, nameBox,
  descriptionOffer, authorWords, notRequired, withoutRequired, keepOrder,
  deleteAsks, deleteShown, deleteRows, DELETE_ROWS_SHOWN, blockedFills, deleteOutcome, atomsBlock, atomsOutcome, atomsRefusal,
  relationshipControls, endName, relationshipEnds, newRelationship, moveSteps, moveChange, relationshipOutcome, lostEnd, heldConcept,
  propertyNames, graphChoices, GRAPH_CHOICES, fillRuns,
  setPlaces, setChoices, holdsWords, setBlockedLines, setOutcome, setDeleteRows, strayRows,
  conceptInputs, conceptLine, conceptBox, conceptToast, conceptRefusalPlace, badNameLine,
  RESERVED_KEYS, placeShown, countsAmong, lineStates, addChoices, placeSetChoices, addLine, addToast, takeOutFields, takeOutToast, takeOutRefusal, addRefusal,
  conceptControls, renameDiff, renameLabel, keyLine, renameBox, renameToast, renameRefusalPlace,
  conceptDeleteOutcome, conceptDeleteRows, conceptBlockedRows,
  shortKey, sectionEdit, valueInUse, editRows, editSlug, editFieldsOf, editInputs,
  moveControls, moveOutcome, moveSentence, MOVE_FIXED,
  loadBearingBlock, loadBearingEdit, firmwareEdits, restoreShown, restoreInputs, restoreCard, restoreOutcome, moveBacks, moveBackLine,
};
