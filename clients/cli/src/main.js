'use strict';
/**
 * The external CLI — `tapestry` on an agent's own machine (story graph-operations-foundation #6, ADR
 * graph-operations-foundation/0006; design D14). It signs in to a Tapestry instance with the agent's own key, made an
 * admin there, reads the instance's own list of operations, and calls them by group and name:
 *
 *   tapestry [--instance <url>] [--key-file <path>] [--profile <name>] <command…>
 *   tapestry                                        the operations this key may call here, then the CLI's own commands
 *   tapestry <group>                                one group's operations
 *   tapestry <group> <operation> --help             its inputs, result, refusals, who may call it and its route
 *   tapestry <group> <operation> [--name value …]   call it: the instance's JSON answer, alone on stdout
 *   tapestry <group> <operation> --name-file <path>  an input's value from a file, or from standard input with -
 *            (ADR graph-operations-first-slice/0115); a typed value is sent as typed, and the CLI's home and every
 *            key file it is given are never sent
 *   tapestry --all-pages [--max-pages <n>] <group> <operation> […]   an operation that takes a cursor, followed to its
 *            last page, one call a page: { success, pages, data: [each page's data] } (ADR
 *            graph-operations-first-slice/0129); --max-pages bounds the pages, 1000 by default
 *   tapestry --file-body <path|-> <group> <operation> […]            an operation whose body is a file, streamed from
 *            <path> or standard input (ADR graph-operations-first-slice/0130)
 *   tapestry [--output <path|-> [--overwrite]] <group> <operation> […]  an operation that answers with a file, saved
 *            atomically via a temporary file beside <path> or streamed to a non-terminal stdout (ADR 0130)
 *   tapestry whoami | login | logout | use <url> | key new [--file <path> | --profile <name>] | key show | key list
 *            | help | --version
 *
 * Exit codes are the internal command's: 0 answered, 1 refused, 2 usage, 3 failed. The CLI reaches the instance only
 * through its sign-in and the routes under /api/tapestry/, and the agent's key signs nothing but the sign-in challenge.
 */

const fs = require('fs');
const path = require('path');
const tty = require('tty');
const { Readable } = require('stream');
const { parseFlags, parseGlobal, resolveValues, guardOf, isGuarded, namesStdin, STDIN_PATHS, reasonOf, idOf } = require('./flags');
const { EXIT, PAGING, FILES, RESERVED } = require('./commands');
const { CliError, Usage, Setup, Failed, messageOf } = require('./errors');
const { commas } = require('./format');
const identity = require('./identity');
const { resolveInstance, originOf, timeoutMs } = require('./instance');
const { signIn, signOut, isSignInRefusal, isNotAllowed } = require('./signin');
const sessions = require('./sessions');
const ops = require('./operations');
const { unclearWriteError } = require('./writeOutcome');
const { version } = require('../package.json');

const BANNER = `tapestry ${version} — the external CLI for a Tapestry instance's operations (/api/tapestry/)`;
const json = (x) => `${JSON.stringify(x, null, 2)}\n`;

function setupPage() {
  return [
    BANNER,
    '',
    'Sign in to a Tapestry instance with your own nostr key, made an admin there, and call the operations it lists:',
    '  tapestry <group> <operation> [--input value …]',
    '',
    'To set up:',
    '  1. A key: tapestry key new, or TAPESTRY_KEY_FILE, TAPESTRY_SECRET_KEY, or TAPESTRY_SIGNER with TAPESTRY_PUBKEY.',
    '     For several keys in one home: tapestry key new --profile <name>, then pick it with --profile or TAPESTRY_PROFILE.',
    "  2. Give its npub to the instance's owner, who can make it an admin.",
    '  3. The instance: tapestry use <url>, or --instance <url>, or TAPESTRY_INSTANCE.',
    '  4. Then: tapestry whoami, tapestry lifecycle status, and tapestry, which lists what you may call.',
    '',
    ops.ownCommands(),
  ].join('\n');
}

/**
 * What every call needs: the instance, the identity, the home, and the HTTP settings. With a profile picked, the
 * identity comes first, so a wrong profile is the error even where no instance is set (ADR
 * graph-operations-first-slice/0090 Decision 5).
 */
function context(io, env, home, g) {
  const resolve = () => identity.resolveIdentity({ keyFile: g.keyFile, profile: g.profile, env, home, io });
  const early = identity.picksProfile(g.profile, env) ? resolve() : null;
  const origin = resolveInstance({ instance: g.instance, env, home });
  const id = early || resolve();
  return { origin, identity: id, home, io, http: { timeout: timeoutMs(env), version } };
}

async function help(io, env, home, g) {
  let ctx;
  try { ctx = context(io, env, home, g); } catch (e) {
    if (e instanceof Setup) { io.out(setupPage()); return EXIT.ANSWERED; }
    throw e;
  }
  const data = await ops.listFor(ctx);
  io.out(ops.operationsPage(ctx, data));
  return EXIT.ANSWERED;
}

async function own(cmd, io, env, home, g) {
  const ctx = context(io, env, home, g);
  const who = { instance: ctx.origin, npub: ctx.identity.npub, pubkey: ctx.identity.pubkey, source: ctx.identity.source, profile: ctx.identity.profile };
  if (cmd === 'logout') {
    const r = await signOut(ctx);
    if (r.problem) io.err(`Couldn't tell ${ctx.origin} to end the sign-in (${r.problem}); it was forgotten here anyway.\n`);
    io.out(json({ ...who, signedOut: r.hadSignIn }));
    return EXIT.ANSWERED;
  }
  if (cmd === 'login') {
    sessions.drop(home, ctx.origin, ctx.identity.pubkey);
    await signIn(ctx);
  }
  const data = await ops.fetchList(ctx);
  if (data.neither) {
    io.out(json({ ...who, role: 'neither' }));
    io.err(`${ops.notOwnerOrAdmin(ctx)}\n`);
    return EXIT.REFUSED;
  }
  const role = (data.caller && data.caller.role) || 'owner or admin';
  io.out(json({ ...who, role }));
  if (role === 'local') io.err(`${ops.localNote(ctx)}\n`);
  return EXIT.ANSWERED;
}

function use(io, home, rest) {
  if (rest.length !== 1) throw new Usage('Give one URL: tapestry use <url>.');
  const origin = originOf(rest[0]);
  identity.writeConfig(home, { instance: origin });
  io.out(json({ instance: origin }));
  return EXIT.ANSWERED;
}

/** `tapestry key new`, for the home's own key, a file, or a profile (ADR graph-operations-first-slice/0090 Decision 7). */
function keyNew(io, env, home, g, more) {
  const f = parseFlags(more);
  const only = 'tapestry key new takes only --file <path> or --profile <name>.';
  if (f.usage) throw new Usage(`${f.usage.split(':')[0]}: ${only}`);
  if (f.help) {
    io.out('tapestry key new [--file <path> | --profile <name>]: make a new key, readable only by you, and print its npub and hex, never the secret. With a profile, the key goes in <home>/keys/<name> and the profile into config.json.\n');
    return EXIT.ANSWERED;
  }
  const names = Object.keys(f.inputs);
  if (names.some((n) => n !== 'file' && n !== 'profile') || (names.includes('file') && typeof f.inputs.file !== 'string')) throw new Usage(only);
  const after = f.inputs.profile;
  if (Array.isArray(after)) throw new Usage('--profile is given more than once: give one name.');
  if (after === true) throw new Usage('--profile needs a value: --profile <name>.');
  if (after !== undefined && g.profile !== undefined && after !== g.profile) {
    throw new Usage(`Two profiles are given, '${g.profile}' before the command and '${after}' after it. Give one.`);
  }
  const picked = identity.pickProfile(after !== undefined ? after : g.profile, env);
  if (!picked) {
    io.out(json(identity.newKey({ home, file: f.inputs.file })));
    return EXIT.ANSWERED;
  }
  if (f.inputs.file !== undefined) {
    throw new Usage(`A profile's key goes in ${path.join(home, 'keys', picked.name)}, so --file can't go with the profile '${picked.name}' (${picked.via}). Give one of them.`);
  }
  io.out(json(identity.newProfileKey({ home, name: picked.name })));
  return EXIT.ANSWERED;
}

function key(io, env, home, g, rest) {
  const [sub, ...more] = rest;
  if (sub === 'new') return keyNew(io, env, home, g, more);
  if (sub === 'show') {
    if (more.length) throw new Usage(`Unexpected '${more[0]}': tapestry key show takes no words after it.`);
    const id = identity.resolveIdentity({ keyFile: g.keyFile, profile: g.profile, env, home, io });
    io.out(json({ source: id.source, npub: id.npub, pubkey: id.pubkey, profile: id.profile }));
    return EXIT.ANSWERED;
  }
  if (sub === 'list') {
    if (more.length) throw new Usage(`Unexpected '${more[0]}': tapestry key list takes no words after it.`);
    io.out(json(identity.listProfiles(home)));
    return EXIT.ANSWERED;
  }
  throw new Usage('tapestry key new [--file <path> | --profile <name>] makes a key; tapestry key show says which key the CLI uses; tapestry key list lists the profiles.');
}

/** --all-pages with something that makes no paged call (ADR graph-operations-first-slice/0129 Decision 2). */
function noPaging(what) {
  return new Usage(`${what} does not page, so ${PAGING.all} has nothing to follow. It goes before an operation that takes a cursor; leave it out here.`);
}

/** File-transfer flag used with a CLI command or group listing instead of a file-carrying operation. */
function noFileFlag(g, what) {
  const flag = g.fileBody !== undefined ? FILES.body : FILES.output;
  return new Usage(`${what} does not carry a file, so ${flag} cannot be used with it.`);
}

/** Peek the first non-empty chunk of a non-seekable stream (stdin/FIFO) to catch empty or over-cap input before sending. */
async function peekStream(stream, maxBytes, label, what) {
  const it = stream[Symbol.asyncIterator]();
  let first = null;
  try {
    for (;;) {
      const step = await it.next();
      if (step.done) break;
      const buf = Buffer.isBuffer(step.value) ? step.value : Buffer.from(step.value);
      if (buf.length > 0) { first = buf; break; }
    }
  } catch (e) {
    throw new Usage(`${label}: can't read (${reasonOf(e)}).`);
  }
  if (!first) throw new Usage(`${label}: ${what} is empty (0 bytes).`);
  if (maxBytes !== null && first.length > maxBytes) {
    if (typeof it.return === 'function') await it.return().catch(() => {});
    throw new Usage(`${label} holds more than ${commas(maxBytes)} bytes, the most this operation takes.`);
  }
  let pulledMore = false;
  let finishedOnFirst = false;
  const open = () => Readable.from((async function* () {
    yield first;
    for (;;) {
      const step = await it.next();
      if (step.done) { if (!pulledMore) finishedOnFirst = true; break; }
      const buf = Buffer.isBuffer(step.value) ? step.value : Buffer.from(step.value);
      if (buf.length > 0) { pulledMore = true; yield buf; }
    }
  })());
  return { open, contentLength: null, canRetry: () => finishedOnFirst && !pulledMore, label };
}

/** Validate and prepare the file body source before calling a file-body operation (ADR graph-operations-first-slice/0130). */
async function prepareUpload(io, op, g, { home, env, words }) {
  const maxBytes = op.body && op.body.file && Number.isInteger(op.body.file.maxBytes) ? op.body.file.maxBytes : null;
  const guard = guardOf({ home, get keyFiles() { return identity.keyFilesOf({ keyFile: g.keyFile, env, home }); } });
  let fd0;
  try { fd0 = fs.fstatSync(0, { bigint: true }); } catch { fd0 = null; }
  const typed = g.fileBody;
  const abs = typed === FILES.stdin ? null : path.resolve(process.cwd(), typed);
  let real = null;
  if (abs) { try { real = fs.realpathSync(abs); } catch { real = null; } }
  const isStdin = typed === FILES.stdin || STDIN_PATHS.has(abs) || STDIN_PATHS.has(real) || (abs && namesStdin(abs, fd0));

  if (isStdin) {
    const stdin = io.stdin();
    if (!stdin || stdin.isTTY) {
      throw new Usage(`${FILES.body} ${typed} reads standard input, not from a terminal. Send the file in:\n  ${words} < <file>`);
    }
    if (typeof stdin.fd === 'number') {
      let st = null;
      try { st = fs.fstatSync(stdin.fd, { bigint: true }); } catch { st = null; }
      if (st && st.isFile() && isGuarded(null, st, guard)) {
        throw new Usage(`${FILES.body} ${typed}: standard input is in this CLI's home or is its key file, and the CLI sends neither.`);
      }
    }
    return peekStream(stdin, maxBytes, `${FILES.body} ${typed}: standard input`, 'standard input');
  }

  const label = `${FILES.body} ${typed}: ${abs}`;
  let fh;
  try { fh = await fs.promises.open(abs, 'r'); } catch (e) {
    throw new Usage(`${FILES.body} ${typed}: can't read ${abs} (${reasonOf(e)}).`);
  }
  let ownedByStream = false;
  try {
    const stat = await fh.stat({ bigint: true });
    if (stat.isDirectory()) throw new Usage(`${FILES.body} ${typed}: can't read ${abs} (it is a folder).`);
    if (isGuarded(abs, stat, guard)) throw new Usage(`${label} is in this CLI's home or is its key file, and the CLI sends neither.`);
    if (!stat.isFile() && fd0 && idOf(stat) === idOf(fd0) && tty.isatty(fh.fd)) {
      throw new Usage(`${FILES.body} ${typed} reads standard input, not from a terminal. Send the file in:\n  ${words} < <file>`);
    }
    if (stat.isFile()) {
      if (stat.size === 0n) throw new Usage(`${label} is empty (0 bytes).`);
      if (maxBytes !== null && stat.size > BigInt(maxBytes)) {
        throw new Usage(`${label} holds ${commas(stat.size)} bytes, over ${op.group} ${op.name}'s limit of ${commas(maxBytes)} bytes.`);
      }
      const checked = idOf(stat);
      // Each send (the first, and the one after a 401) opens the path again and sends it only if it is still the file
      // checked here, so a path swapped in between, such as for a link to a key file, is never sent.
      const open = () => {
        const fd = fs.openSync(abs, 'r');
        let now;
        try { now = fs.fstatSync(fd, { bigint: true }); } catch (e) { fs.closeSync(fd); throw e; }
        if (!now.isFile() || idOf(now) !== checked) {
          fs.closeSync(fd);
          throw new Usage(`${label} was replaced by another file after it was checked, so it wasn't sent.`);
        }
        return fs.createReadStream(abs, { fd, highWaterMark: 64 * 1024 });
      };
      return {
        open,
        contentLength: Number(stat.size),
        canRetry: () => true,
        label,
      };
    }
    const stream = fh.createReadStream({ highWaterMark: 64 * 1024 });
    ownedByStream = true;
    return await peekStream(stream, maxBytes, label, abs);
  } finally {
    if (!ownedByStream) await fh.close().catch(() => {});
  }
}

/** Validate and prepare the download destination before calling a file-result operation (ADR graph-operations-first-slice/0130). */
function prepareDownload(io, op, g, { words }) {
  const toStdout = g.output === undefined || g.output === FILES.stdout;
  if (toStdout) {
    if (io.stdout && io.stdout.isTTY) {
      throw new Usage(`${op.group} ${op.name} answers with a file, which isn't written to a terminal. Give ${FILES.output} <${FILES.outputValue}> before the command, or redirect it:\n  ${words} > <file>`);
    }
    return { output: null, overwrite: false, stdout: io.stdout };
  }
  const target = path.resolve(process.cwd(), g.output);
  let parentStat;
  try { parentStat = fs.statSync(path.dirname(target)); } catch (e) {
    throw new Usage(`${FILES.output} ${g.output}: can't write ${target} (${reasonOf(e)}).`);
  }
  if (!parentStat.isDirectory()) throw new Usage(`${FILES.output} ${g.output}: can't write ${target} (parent is not a folder).`);
  let existing = null;
  try { existing = fs.lstatSync(target); } catch (e) { if (e.code !== 'ENOENT') throw new Usage(`${FILES.output} ${g.output}: can't write ${target} (${reasonOf(e)}).`); }
  if (existing) {
    let isDir = existing.isDirectory();
    if (!isDir && existing.isSymbolicLink()) {
      try { isDir = fs.statSync(target).isDirectory(); } catch { isDir = false; }
    }
    if (isDir) throw new Usage(`${FILES.output} ${g.output}: ${target} is a folder.`);
    if (!g.overwrite) {
      throw new Usage(`${FILES.output} ${g.output}: ${target} already exists. Give ${FILES.overwrite} before the command to replace it, or choose another path.`);
    }
  }
  return { output: target, overwrite: g.overwrite, stdout: null };
}

/**
 * The single call's answer: the instance's JSON on stdout, a line on stderr when it is refused or fails, and the exit
 * code. Each page of --all-pages that doesn't succeed is printed by it too (ADR graph-operations-first-slice/0129
 * Decision 5).
 */
function answer(io, ctx, op, r) {
  const { group, name } = op;
  io.out(json(r.json));
  if (r.status >= 200 && r.status < 300 && r.json.success === true) return EXIT.ANSWERED;
  if (r.status >= 500) {
    if (r.json && r.json.code === 'outcome-unknown') {
      io.err(`${group} ${name} outcome unknown on ${ctx.origin} (HTTP ${r.status}): ${messageOf(r.json)}\n`);
    } else {
      io.err(`${group} ${name} failed on ${ctx.origin} (HTTP ${r.status}): ${messageOf(r.json)}\n`);
    }
    return EXIT.FAILED;
  }
  if (isNotAllowed(r)) io.err(`${op.access === 'owner-only' ? `${group} ${name} is the owner's only on ${ctx.origin}.` : ops.notOwnerOrAdmin(ctx)}\n`);
  if (isSignInRefusal(r)) io.err(`${ctx.origin} didn't accept the sign-in of ${ctx.identity.npub}, even after signing in again.\n`);
  if (r.status >= 400) return EXIT.REFUSED;
  io.err(`${ctx.origin} answered ${group} ${name} with HTTP ${r.status} but no success.\n`);
  return EXIT.FAILED;
}

/** Call an operation and convert an unclear write failure or gateway response into outcome-unknown. */
async function callOp(ctx, op, inputs, transfer) {
  let r;
  try {
    r = await ops.callOperation(ctx, op, inputs, transfer);
  } catch (err) {
    const unclear = unclearWriteError(ctx, op, { error: err });
    if (unclear) throw unclear;
    throw err;
  }
  const unclear = unclearWriteError(ctx, op, { response: r });
  if (unclear) throw unclear;
  return r;
}

/**
 * --all-pages (ADR graph-operations-first-slice/0129 Decisions 3 to 7): call the operation with the inputs given, then
 * again with cursor set to each answer's data.cursor while that is a non-empty string, one page after another; print
 * every page's data as one document. A page that doesn't succeed is printed as a single call prints it, with a line on
 * which page it was; a repeated cursor, or a cursor still to follow after maxPages pages, fails with nothing on stdout.
 */
async function allPages(io, ctx, op, inputs, maxPages) {
  const what = `${op.group} ${op.name}`;
  const pages = [];
  const sent = new Set(typeof inputs.cursor === 'string' ? [inputs.cursor] : []);
  const before = () => {
    if (!pages.length) return 'no page was read before it';
    return pages.length === 1 ? '1 page was read before it and is not printed' : `${pages.length} pages were read before it and are not printed`;
  };
  let cursor = inputs.cursor;
  for (;;) {
    const page = pages.length + 1;
    let r;
    try {
      r = await callOp(ctx, op, cursor === undefined ? inputs : { ...inputs, cursor });
    } catch (e) {
      if (e instanceof CliError) e.message = `${e.message}\n${PAGING.all}: that was page ${page} of ${what}; ${before()}.`;
      throw e;
    }
    if (!(r.status >= 200 && r.status < 300 && r.json.success === true)) {
      const code = answer(io, ctx, op, r);
      io.err(`${PAGING.all}: that was page ${page} of ${what}; ${before()}.\n`);
      return code;
    }
    pages.push(r.json.data);
    const next = r.json.data && r.json.data.cursor;
    if (typeof next !== 'string' || next === '') break;
    if (sent.has(next)) throw new Failed(`${ctx.origin} answered page ${page} of ${what} with a cursor ${PAGING.all} had already sent, so it stopped there: the instance repeated a cursor, and following it would not end.`);
    if (pages.length >= maxPages) throw new Failed(`${PAGING.all} read ${pages.length === 1 ? '1 page' : `${pages.length} pages`} of ${what}, and the last still has a cursor. Raise ${PAGING.max} (now ${maxPages}) to read further.`);
    sent.add(next);
    cursor = next;
  }
  io.out(json({ success: true, pages: pages.length, data: pages }));
  return EXIT.ANSWERED;
}

function notListed(ctx, what, data) {
  return `'${what}' isn't among the operations ${ctx.identity.npub} may call on ${ctx.origin}: it may not exist there, or it may be the owner's only. This key may call:\n\n${ops.listing(data.operations)}`;
}

async function operation(io, env, home, g, group, rest) {
  const [name, ...flags] = rest;
  const listing = !name || name === 'help' || name === '--help' || name === '-h';
  // A group's listing never pages or carries files: refused before anything is read or sent.
  if (g.allPages && listing) throw noPaging(`tapestry ${group}, with no operation after it,`);
  if ((g.fileBody !== undefined || g.output !== undefined) && listing) throw noFileFlag(g, `tapestry ${group}, with no operation after it,`);
  const ctx = context(io, env, home, g);
  const data = await ops.listFor(ctx);
  const inGroup = data.operations.filter((o) => o.group === group);
  if (!inGroup.length) throw new Usage(notListed(ctx, name ? `${group} ${name}` : group, data));
  if (listing) { io.out(ops.listing(inGroup)); return EXIT.ANSWERED; }
  const op = inGroup.find((o) => o.name === name);
  if (!op) throw new Usage(notListed(ctx, `${group} ${name}`, data));
  const f = parseFlags(flags);
  if (f.usage) throw new Usage(`${f.usage}\nRun \`tapestry ${group} ${name} --help\` for its inputs.`);
  if (f.help) { io.out(ops.helpFor(op, data)); return EXIT.ANSWERED; }
  const isFileBody = ops.hasFileBody(op);
  const isFileResult = ops.hasFileResult(op);
  // Before the file form, so --all-pages or a mismatched file flag reads no file.
  if (g.allPages && (!ops.pages(op) || isFileBody || isFileResult)) {
    throw noPaging(isFileBody || isFileResult ? `${group} ${name} carries a file: it` : `${group} ${name} takes no cursor input: it`);
  }
  if (g.fileBody !== undefined && !isFileBody) {
    throw new Usage(`${group} ${name} does not take a file as its body, so ${FILES.body} cannot be used with it.`);
  }
  if (g.output !== undefined && !isFileResult) {
    throw new Usage(`${group} ${name} does not answer with a file, so ${FILES.output} cannot be used with it.`);
  }

  // The file form (ADR graph-operations-first-slice/0115 Decision 11): after help, so help reads nothing, and before
  // the call, so a problem sends nothing to the operation's route.
  const words = ['tapestry', ...io.argv].join(' ');
  const resolved = await resolveValues(f.inputs, {
    declared: Object.keys(op.inputs || {}),
    get stdin() { return io.stdin(); },
    cwd: process.cwd(),
    fileBody: isFileBody,
    // A getter, read the first time a file is checked, so a call that checks none reads no config.json (ADR 0115
    // Amendment 10).
    guarded: { home, get keyFiles() { return identity.keyFilesOf({ keyFile: g.keyFile, env, home }); } },
    words,
    operation: `${group} ${name}`,
  });
  if (resolved.usage) throw new Usage(`${resolved.usage}\nRun \`tapestry ${group} ${name} --help\` for its inputs.`);
  for (const note of resolved.notes) io.err(`${note}\n`);

  if (isFileBody) {
    if (g.fileBody === undefined) {
      throw new Usage(`${group} ${name} takes a file as its body. Give ${FILES.body} <${FILES.bodyValue}> (or ${FILES.body} ${FILES.stdin} for standard input) before the command.`);
    }
    const upload = await prepareUpload(io, op, g, { home, env, words });
    return answer(io, ctx, op, await callOp(ctx, op, resolved.inputs, { upload }));
  }

  if (isFileResult) {
    const download = prepareDownload(io, op, g, { words });
    const r = await callOp(ctx, op, resolved.inputs, { download });
    if (r.file) {
      if (r.file.path !== null) {
        const summary = { success: true, file: r.file.path, bytes: r.file.bytes, contentType: r.file.contentType };
        if (r.file.name) summary.name = r.file.name;
        io.out(json(summary));
      }
      return EXIT.ANSWERED;
    }
    return answer(io, ctx, op, r);
  }

  if (g.allPages) return allPages(io, ctx, op, resolved.inputs, g.maxPages);
  return answer(io, ctx, op, await callOp(ctx, op, resolved.inputs));
}

async function run(argv, io, env) {
  const g = parseGlobal(argv);
  if (g.usage) throw new Usage(g.usage);
  const [first, ...rest] = g.words;
  if (g.allPages && (g.version || g.help || first === undefined || RESERVED.has(first))) {
    throw noPaging(`tapestry ${g.version ? '--version' : g.help ? '--help' : first || 'alone'} is one of the CLI's own commands, and it`);
  }
  if ((g.fileBody !== undefined || g.output !== undefined) && (g.version || g.help || first === undefined || RESERVED.has(first))) {
    throw noFileFlag(g, `tapestry ${g.version ? '--version' : g.help ? '--help' : first || 'alone'}`);
  }
  if (g.version) { io.out(`${BANNER}\n`); return EXIT.ANSWERED; }
  const home = identity.homeDir(env);
  if (g.help || first === undefined || first === 'help') {
    if (first === 'help' && rest.length) throw new Usage(`Unexpected '${rest[0]}' after help.`);
    return help(io, env, home, g);
  }
  if (first === 'use') return use(io, home, rest);
  if (first === 'key') return key(io, env, home, g, rest);
  if (first === 'whoami' || first === 'login' || first === 'logout') {
    if (rest.length) throw new Usage(`Unexpected '${rest[0]}': tapestry ${first} takes no words after it.`);
    return own(first, io, env, home, g);
  }
  return operation(io, env, home, g, first, rest);
}

/**
 * Run the CLI.
 * @param {string[]} argv  the words after `tapestry`
 * @param {{ stdin?: import('stream').Readable, stdout: { write: Function }, stderr: { write: Function } }} [io]
 *   stdin is read only when a file form names - (ADR graph-operations-first-slice/0115 Decision 6); process.stdin when
 *   it is left out
 * @param {object} [env]   the environment (process.env)
 * @returns {Promise<number>} the exit code
 */
async function main(argv, io = { stdin: undefined, stdout: process.stdout, stderr: process.stderr }, env = process.env) {
  const out = (s) => io.stdout.write(s);
  const err = (s) => io.stderr.write(s);
  const stdin = () => (io.stdin !== undefined ? io.stdin : process.stdin);
  try {
    if (typeof fetch !== 'function' || typeof AbortSignal.timeout !== 'function' || typeof Headers === 'undefined'
      || typeof Headers.prototype.getSetCookie !== 'function') throw new Usage(`This CLI needs Node 20 or later (this is Node ${process.versions.node}).`);
    return await run(argv || [], { out, err, stdin, stdout: io.stdout, argv: argv || [] }, env);
  } catch (e) {
    if (e instanceof CliError) {
      if (e.body !== undefined) out(json(e.body));
      err(`${e.message}\n`);
      return e.exit;
    }
    err(`tapestry: ${(e && e.stack) || e}\n`);
    return EXIT.FAILED;
  }
}

module.exports = { main, context, BANNER };
