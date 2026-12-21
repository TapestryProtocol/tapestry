'use strict';
/**
 * The instance's operations, from its own list (GET /api/tapestry/operations; ADR graph-operations-foundation/0001
 * Decision 8), and calling one (ADR graph-operations-foundation/0006 Decision 6). The CLI defines no operation: every
 * group, name, route, input, result and refusal it shows or uses comes from the list, once per run, so a new operation
 * works the day the instance has it, and each instance shows its own.
 *
 * A read's flags go as the query string, as text, and the instance types them, as it does for the command inside it.
 * A write's JSON body isn't typed by the instance, so the CLI types the flags first, with the same rules as the
 * instance's text checker (ajv, coerceTypes 'array'). What it can't type, and inputs the operation doesn't declare, go
 * as they came, so the instance refuses them: the instance stays the only judge of inputs.
 */

const Ajv = require('ajv');
const { authed, authedWith } = require('./signin');
const { sendFile, receiveFile } = require('./instance');
const { Refused, Failed, messageOf } = require('./errors');
const { COMMANDS, RESERVED, GLOBAL_FLAGS, FLAG_VALUES, PAGING, FILES, INSTANCE_SETTINGS, FILE_FORM } = require('./commands');

const LIST_ROUTE = '/api/tapestry/operations';
const PREFIX = '/api/tapestry/';
const ADMIN_PAGE = '/pages/manage/manage-administrators.html';
const typer = new Ajv({ allErrors: true, strict: false, coerceTypes: 'array', useDefaults: false });
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const commas = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** The help's line on the file form, after an operation's inputs (ADR graph-operations-first-slice/0115 Decision 15). */
const FILE_FORM_LINE = `  Any input's value can come from a file: --<input>${FILE_FORM.suffix} <path>, or --<input>${FILE_FORM.suffix} ${FILE_FORM.stdin} for standard input.`;
/** The help's line on the paging flags (ADR graph-operations-first-slice/0129 Decision 8). */
const PAGING_LINE = `For an operation that takes a cursor, also before the command: ${PAGING.all} follows the cursor to the last page, one call a page, and prints every page's data as one answer; ${PAGING.max} <${PAGING.maxValue}> fails the call when there are more than <${PAGING.maxValue}> pages (default ${PAGING.maxDefault}).`;
/** The help's line on file transfers (ADR graph-operations-first-slice/0130). */
const FILES_LINE = `For an operation that carries a file, also before the command: ${FILES.body} <${FILES.bodyValue}> (or ${FILES.body} ${FILES.stdin} for standard input) streams a file body; ${FILES.output} <${FILES.outputValue}> saves a file answer (${FILES.overwrite} allows replacing an existing file), or pipe stdout.`;

/** Whether a listed operation takes a file as its request body. */
function hasFileBody(op) {
  return !!(op && isObject(op.body) && isObject(op.body.file));
}

/** Whether a listed operation answers with a file. */
function hasFileResult(op) {
  return !!(op && isObject(op.result) && isObject(op.result.file));
}

function notOwnerOrAdmin(ctx) {
  return `${ctx.identity.npub} is signed in to ${ctx.origin}, but the instance treats it as neither its owner nor an admin. The owner can make this key an admin on the instance's administrators page (${ADMIN_PAGE}).`;
}

/** What the role `local` means for a write (ADR graph-operations-first-slice/0090 Decision 9). */
function localNote(ctx) {
  const [localTrust] = INSTANCE_SETTINGS;
  return `${ctx.origin} answered as local: it trusts this machine's loopback without a sign-in, so it can't tell who is calling, and a write made now names no pubkey. To have writes name ${ctx.identity.npub}, run the instance with ${localTrust}=off, or reach it at its public address.`;
}

/** The list for this key: { caller, operations, problems }, or { neither: body } when the key is neither owner nor admin. */
async function fetchList(ctx) {
  const r = await authed(ctx, 'GET', LIST_ROUTE);
  if (r.status === 200 && r.json.success === true && r.json.data && Array.isArray(r.json.data.operations)) return r.json.data;
  if (r.status === 403) return { neither: r.json };
  if (r.status >= 500) throw new Failed(`${ctx.origin} couldn't list its operations (HTTP ${r.status}): ${messageOf(r.json)}`, r.json);
  if (r.status >= 400) throw new Refused(`${ctx.origin} wouldn't list its operations for ${ctx.identity.npub} (HTTP ${r.status}): ${messageOf(r.json)}`, r.json);
  throw new Failed(`${ctx.origin} answered ${LIST_ROUTE} with HTTP ${r.status}, but not with a list of operations. Is it a Tapestry instance with the graph operations?`, r.json);
}

/** The list, or the plain refusal for a key that is neither owner nor admin. */
async function listFor(ctx) {
  const data = await fetchList(ctx);
  if (data.neither) throw new Refused(notOwnerOrAdmin(ctx), data.neither);
  for (const g of new Set(data.operations.map((o) => o.group))) {
    if (RESERVED.has(g)) ctx.io.err(`Note: ${ctx.origin} has a group named '${g}', which this CLI can't reach: '${g}' is one of its own commands.\n`);
  }
  return data;
}

function listing(operations) {
  const lines = [];
  const groups = [...new Set(operations.map((o) => o.group))].sort();
  for (const g of groups) {
    lines.push(g);
    const ops = operations.filter((o) => o.group === g);
    const width = Math.max(...ops.map((o) => o.name.length));
    for (const o of ops) lines.push(`  ${o.name.padEnd(width)}  ${o.summary}`);
    lines.push('');
  }
  if (!groups.length) lines.push('This key may call no operations here.', '');
  return lines.join('\n');
}

function ownCommands() {
  const width = Math.max(...COMMANDS.map((c) => c.usage.length));
  return [
    'Your own commands:',
    ...COMMANDS.map((c) => `  ${c.usage.padEnd(width)}  ${c.summary}`),
    '',
    `Before the command: ${GLOBAL_FLAGS.map((f) => `${f} <${FLAG_VALUES[f]}>`).join(', ')}. Also: tapestry --version.`,
    PAGING_LINE,
    FILES_LINE,
    '',
  ].join('\n');
}

function operationsPage(ctx, data) {
  const role = data.caller && data.caller.role ? data.caller.role : 'owner or admin';
  const who = ctx.identity.profile ? `${role}, profile ${ctx.identity.profile}` : role;
  return [
    `Tapestry operations on ${ctx.origin}, for ${ctx.identity.npub} (${who}): tapestry <group> <operation> [--input value …]`,
    '',
    listing(data.operations),
    FILE_FORM_LINE.trim(),
    '',
    ownCommands(),
  ].join('\n');
}

function typeOf(schema) {
  if (!schema) return 'value';
  if (schema.type === 'array') return `${typeOf(schema.items)} …`;
  if (Array.isArray(schema.enum)) return schema.enum.join('|');
  return schema.type || 'value';
}

/** Whether an operation pages: its list entry has an input named cursor (ADR graph-operations-first-slice/0129 Decision 2). */
function pages(op) {
  return !!(op.inputs && Object.prototype.hasOwnProperty.call(op.inputs, 'cursor'));
}

/** An operation's help, from its list entry, laid out as the command inside the instance lays it out. */
function helpFor(op, data) {
  const who = op.access === 'owner-only' ? 'the owner only' : 'the owner and admins';
  const role = data.caller && data.caller.role;
  const lines = [`${op.group} ${op.name} — ${op.summary}`, ''];
  if (op.description) lines.push(op.description, '');
  lines.push(`Who may call: ${who}.${role ? ` You are signed in here as ${role === 'local' ? 'a local caller' : role}.` : ''}`);
  lines.push(`Route: ${op.method} ${op.route}`);
  const inputs = Object.entries(op.inputs || {});
  lines.push('', inputs.length ? 'Inputs:' : 'Inputs: none');
  for (const [name, input] of inputs) {
    const notes = [input.required ? 'required' : 'optional'];
    if (input.schema && input.schema.default !== undefined) notes.push(`default ${JSON.stringify(input.schema.default)}`);
    lines.push(`  --${name} <${typeOf(input.schema)}>  ${notes.join(', ')}${input.description ? ` — ${input.description}` : ''}`);
  }
  if (inputs.length) lines.push(FILE_FORM_LINE);
  if (hasFileBody(op)) {
    const f = op.body.file;
    const types = Array.isArray(f.contentTypes) ? f.contentTypes.join(' or ') : 'a file';
    const cap = Number.isInteger(f.maxBytes) ? `, up to ${commas(f.maxBytes)} bytes` : '';
    lines.push('', `Body: file (${types}${cap}). Give ${FILES.body} <${FILES.bodyValue}> (or ${FILES.body} ${FILES.stdin} for standard input) before the command.`);
  }
  if (pages(op)) lines.push(`  It pages by cursor: tapestry ${PAGING.all} ${op.group} ${op.name} … follows it and gives every page in one answer (${PAGING.max} <${PAGING.maxValue}>, default ${PAGING.maxDefault}, bounds the pages).`);
  lines.push('', `Result: ${(op.result && op.result.description) || "see the route's /docs entry"}`);
  if (hasFileResult(op)) {
    const ct = op.result.file.contentType ? ` (${op.result.file.contentType})` : '';
    lines.push(`  File answer${ct}: give ${FILES.output} <${FILES.outputValue}> before the command (add ${FILES.overwrite} to replace an existing file), or pipe stdout.`);
  }
  lines.push('', 'Refusals:');
  for (const r of op.refusals || []) lines.push(`  ${r.status} ${r.code} — ${r.when}`);
  return `${lines.join('\n')}\n`;
}

/** A read's query string: text, as the flags gave it; true for a flag with no value; a list as repeated keys. */
function queryOf(inputs) {
  const q = new URLSearchParams();
  for (const [name, value] of Object.entries(inputs)) {
    for (const v of [].concat(value)) q.append(name, v === true ? 'true' : String(v));
  }
  return q.toString();
}

/** A write's JSON body: the flags typed as the instance's text checker types them, on a copy. */
function bodyOf(op, inputs) {
  const properties = {};
  for (const [name, input] of Object.entries(op.inputs || {})) properties[name] = (input && input.schema) || {};
  const copy = JSON.parse(JSON.stringify(inputs));
  typer.compile({ type: 'object', properties, additionalProperties: true })(copy);
  return copy;
}

/**
 * Whether a listed route stays under /api/tapestry/ as the instance will read it: no dot segment, plain or
 * percent-encoded, no backslash or empty segment, and the same path once a URL has normalized it (review round 1).
 */
function underPrefix(route) {
  if (typeof route !== 'string' || !route.startsWith(PREFIX)) return false;
  if (/(^|\/)\.\.?(\/|$)|%2e|\\|\/\//i.test(route)) return false;
  let normalized;
  try { normalized = new URL(route, 'http://x').pathname; } catch { return false; }
  return normalized === route && normalized.startsWith(PREFIX);
}

/** Call an operation from its list entry: the instance's `{ status, json }`, or `{ status, file }` for a file result. */
async function callOperation(ctx, op, inputs, transfer) {
  if (!underPrefix(op.route)) {
    throw new Failed(`${ctx.origin} lists ${op.group} ${op.name} at ${JSON.stringify(op.route)}, which isn't under ${PREFIX}; this CLI calls nothing else.`);
  }
  if (transfer && transfer.upload) {
    if (op.method !== 'POST') {
      throw new Failed(`${ctx.origin} lists ${op.group} ${op.name} with the method ${JSON.stringify(op.method)}, which this CLI doesn't use for a file body.`);
    }
    const spec = op.body && op.body.file;
    const contentType = spec && Array.isArray(spec.contentTypes) && spec.contentTypes[0];
    if (typeof contentType !== 'string' || !contentType) {
      throw new Failed(`${ctx.origin} lists ${op.group} ${op.name} as taking a file body without declaring a content type.`);
    }
    const maxBytes = spec && Number.isInteger(spec.maxBytes) && spec.maxBytes > 0 ? spec.maxBytes : undefined;
    const q = queryOf(inputs);
    const route = q ? `${op.route}?${q}` : op.route;
    return authedWith(
      ctx,
      (cookie) => sendFile(ctx.origin, op.method, route, {
        ...transfer.upload,
        contentType,
        maxBytes,
        checks: `tapestry ${op.group} ${op.name} --help`,
        cookie,
        ...ctx.http,
      }),
      { retry: transfer.upload.canRetry || (() => false) },
    );
  }
  if (transfer && transfer.download) {
    if (op.method !== 'GET') {
      throw new Failed(`${ctx.origin} lists ${op.group} ${op.name} with the method ${JSON.stringify(op.method)}, which this CLI doesn't use for a file answer.`);
    }
    const expectedContentType = op.result && op.result.file && op.result.file.contentType;
    const q = queryOf(inputs);
    const route = q ? `${op.route}?${q}` : op.route;
    return authedWith(
      ctx,
      (cookie) => receiveFile(ctx.origin, op.method, route, {
        expectedContentType,
        output: transfer.download.output,
        overwrite: !!transfer.download.overwrite,
        stdout: transfer.download.stdout,
        cookie,
        ...ctx.http,
      }),
    );
  }
  if (op.method === 'GET') {
    const q = queryOf(inputs);
    return authed(ctx, 'GET', q ? `${op.route}?${q}` : op.route);
  }
  if (op.method === 'POST') return authed(ctx, 'POST', op.route, bodyOf(op, inputs));
  throw new Failed(`${ctx.origin} lists ${op.group} ${op.name} with the method ${JSON.stringify(op.method)}, which this CLI doesn't use.`);
}

module.exports = {
  fetchList, listFor, listing, ownCommands, operationsPage, helpFor, pages, hasFileBody, hasFileResult,
  callOperation, queryOf, bodyOf, notOwnerOrAdmin, localNote, ADMIN_PAGE, FILE_FORM_LINE,
};
