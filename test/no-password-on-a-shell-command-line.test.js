'use strict';
/**
 * Story security-auth-exposure #16: shell scripts put no password on a command line.
 *   Story: engineering-team/stories/security-auth-exposure/16-shell-scripts-no-password-on-a-command-line.md
 *   Plan:  engineering-team/stories/security-auth-exposure/16-shell-scripts-no-password-on-a-command-line.test-plan.md
 *   ADR:   engineering-team/decisions/security-auth-exposure/0009-shell-credentials-through-the-environment.md
 *
 * Stack-free: no Neo4j, no strfry, no Docker, no network. The scan reads every git-tracked .sh file with
 * test/helpers/shellReader.js and runs nothing from it.
 *
 * AC-3 runs each script's own text in bash: its credential section (the top-level statements before its first
 * cypher-shell line that source the conf, set a NEO4J_ credential name or export one) followed by each of its
 * cypher-shell commands in file order, wrappers (timeout, sudo, an assignment in front, bash -c) included and
 * redirections left out. test/helpers/shellCredentialStandIns.js puts a cypher-shell, timeout and sudo first on PATH
 * that record their arguments and environment. The conf is a temp file put in place of /etc/brainstorm.conf. What the
 * unchanged scripts handed cypher-shell is in test/fixtures/no-password-on-a-shell-command-line/before.json, made by
 * collectBefore() below from the same runs of the scripts before the change, with the run's values written as
 * <PASSWORD>, <CONF_USER> and <URI>.
 *
 * The password in the runs after the change is random per run and holds a space, a $, both quotes, ; | and &.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const reader = require('./helpers/shellReader');
const standIns = require('./helpers/shellCredentialStandIns');

const ROOT = path.resolve(__dirname, '..');
const FIXTURE = path.join(ROOT, 'test/fixtures/no-password-on-a-shell-command-line/before.json');
const SETUP = 'setup/neo4jConstraintsAndIndexes.sh';
const ENSURE = 'src/algos/personalizedGrapeRank/ensureRawDataCsv.sh';
const MONITOR = 'src/manage/monitor/neo4jPerformanceMonitor.sh';
const INTEGRATION = 'deploy/launcher/test/integration.sh';
// Scripts that start their own throwaway Neo4j with auth off and run cypher-shell in it through docker exec, so there
// is no password to give. Each holds while its file starts the container with NEO4J_AUTH=none; if auth is turned on
// there, the allowance no longer applies and rule 6 reads the script like any other.
const AUTH_OFF = {
  'scripts/measure/list-misfits/container.sh': 'the list-misfits measurement runs on the plain neo4j image with auth off',
};
const AUTH_OFF_START = /\bdocker\s+run\b[\s\S]*?-e\s+NEO4J_AUTH=none\b/;
const authOff = (rel, src) => Object.prototype.hasOwnProperty.call(AUTH_OFF, rel) && AUTH_OFF_START.test(src);

const SCRIPTS = [
  'setup/neo4jConstraintsAndIndexes.sh',
  'src/algos/calculateHops.sh',
  'src/algos/calculateHopsFrontier.sh',
  'src/algos/calculateHopsGDS.sh',
  'src/algos/calculatePersonalizedPageRank.sh',
  'src/algos/customers/calculateHops.sh',
  'src/algos/customers/follows-mutes-reports/calculateFollowerInputs.sh',
  'src/algos/customers/follows-mutes-reports/calculateMuterInputs.sh',
  'src/algos/customers/follows-mutes-reports/calculateReporterInputs.sh',
  'src/algos/customers/follows-mutes-reports/calculateVerifiedFollowerCounts.sh',
  'src/algos/customers/follows-mutes-reports/calculateVerifiedMuterCounts.sh',
  'src/algos/customers/follows-mutes-reports/calculateVerifiedReporterCounts.sh',
  'src/algos/customers/personalizedGrapeRank/debugApocStall.sh',
  'src/algos/customers/personalizedGrapeRank/recoverApocStall.sh',
  'src/algos/customers/personalizedPageRank.sh',
  'src/algos/exportWhitelist.sh',
  'src/algos/follows-mutes-reports/calculateFollowerCounts.sh',
  'src/algos/follows-mutes-reports/calculateFollowerMuterReporterInputs.sh',
  'src/algos/follows-mutes-reports/calculateFollowingCounts.sh',
  'src/algos/follows-mutes-reports/calculateMuterCounts.sh',
  'src/algos/follows-mutes-reports/calculateMutingCounts.sh',
  'src/algos/follows-mutes-reports/calculateReporterCounts.sh',
  'src/algos/follows-mutes-reports/calculateReportingCounts.sh',
  'src/algos/follows-mutes-reports/calculateVerifiedFollowerCounts.sh',
  'src/algos/follows-mutes-reports/calculateVerifiedMuterCounts.sh',
  'src/algos/follows-mutes-reports/calculateVerifiedReporterCounts.sh',
  'src/algos/importedGrapeRankEngine/calculatePersonalizedGrapeRank.sh',
  'src/algos/personalizedBlacklist/calculatePersonalizedBlacklist.sh',
  'src/algos/personalizedGrapeRank/ensureRawDataCsv.sh',
  'src/algos/personalizedPageRankForApi.sh',
  'src/algos/projectFollowsGraphIntoMemory.sh',
  'src/algos/reports/calculateReportScores.sh',
  'src/algos/reports/updateReportTypes.sh',
  'src/cns/addMetricsCards.sh',
  'src/cns/addSetsOfMetricsCards.sh',
  'src/cns/prepareNeo4jForCustomerData.sh',
  'src/manage/concept-graph/batchTransfer.sh',
  'src/manage/concept-graph/setup.sh',
  'src/manage/healthMonitor/neo4jCrashPatternDetector.sh',
  'src/manage/healthMonitor/neo4jStabilityMonitor.sh',
  'src/manage/monitor/neo4jPerformanceMonitor.sh',
  'src/manage/nostrUsers/processNpubsOneBlock.sh',
  'src/manage/nostrUsers/processNpubsUpToMaxNumBlocks.sh',
  'src/manage/nostrUsers/queryMissingNpubs.sh',
  'src/manage/nostrUsers/updateNpubsInNeo4j.sh',
  'src/pipeline/batch/processNostrEvents.sh',
  'src/pipeline/batch/transfer.sh',
  'src/pipeline/reconciliation/reconcileAll.sh',
  'src/pipeline/reconciliation/reconcileAuthor.sh',
  'src/pipeline/reconciliation/reconcileNetwork.sh',
  'src/pipeline/reconciliation/reconcileRecent.sh',
  'src/pipeline/reconciliation/reconciliation.sh',
  'src/pipeline/stream/content/updateNeo4jForOneContentEvent.sh',
  'src/pipeline/stream/wot/updateNostrRelationships.sh',
];
// The scripts that give the password a default when the conf is missing or leaves it empty.
const DEFAULTS = [
  'setup/neo4jConstraintsAndIndexes.sh',
  'src/algos/customers/follows-mutes-reports/calculateFollowerInputs.sh',
  'src/algos/customers/follows-mutes-reports/calculateMuterInputs.sh',
  'src/algos/customers/follows-mutes-reports/calculateReporterInputs.sh',
  'src/algos/follows-mutes-reports/calculateFollowerMuterReporterInputs.sh',
  'src/algos/personalizedBlacklist/calculatePersonalizedBlacklist.sh',
  'src/manage/concept-graph/setup.sh',
  'src/manage/monitor/neo4jPerformanceMonitor.sh',
];
const RECONCILE = ['reconcileAll.sh', 'reconcileAuthor.sh', 'reconcileNetwork.sh', 'reconcileRecent.sh', 'reconciliation.sh'].map((f) => `src/pipeline/reconciliation/${f}`);
const PROGRAMS = ['getCurrentFollowsFromNeo4j.js', 'getCurrentMutesFromNeo4j.js', 'getCurrentReportsFromNeo4j.js', 'extractFollowsToTSV.js'].map((f) => `src/pipeline/reconciliation/${f}`);
const JS_HELPERS = ['test/helpers/seedStagingShape.js', 'test/operations/lifecycle/shared-keys.test.js'];

const CORE = crypto.randomBytes(10).toString('hex');
const MARKER = `Mk ${CORE} $HOME'";|& x`;
const PLAIN_MARKER = `csiPw${CORE}`;
const CONF_USER = 'csi-conf-user';
const URI = 'neo4j://csi-host:7687';

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (x) => JSON.stringify(x);
const list = (xs) => `\n        - ${xs.join('\n        - ')}`;
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let TMP;
let BIN;
function tmp() {
  if (!TMP) {
    TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'shell-credentials-story-16-'));
    BIN = standIns.install(TMP);
  }
  return TMP;
}

/* ─────────────── the files ─────────────── */

/** Every git-tracked .sh file. Fails rather than reading nothing. */
function shellFiles() {
  const r = spawnSync('git', ['ls-files', '-z', '*.sh'], { cwd: ROOT, encoding: 'utf8' });
  if (r.error || r.status !== 0) throw new Error(`git ls-files did not run (${r.error ? r.error.message : r.stderr}); this suite needs git`);
  const files = r.stdout.split('\0').filter(Boolean).filter((rel) => fs.existsSync(path.join(ROOT, rel)));
  assert(files.length >= 150, `git ls-files listed ${files.length} .sh files; expected at least 150`);
  return files;
}

const lexCache = new Map();
/** { src, lexed } for a file, or for a made-up text. */
function readShell(rel, src) {
  const key = src === undefined ? rel : `${rel}\0${src}`;
  if (!lexCache.has(key)) {
    const text = src === undefined ? read(rel) : src;
    let lexed;
    try { lexed = reader.lex(text); } catch (e) { throw new Error(`${rel}: the sweep could not read it: ${e.message}`); }
    lexCache.set(key, { src: text, lexed });
  }
  return lexCache.get(key);
}

/* ─────────────── the sweep (AC-6) ─────────────── */

const SECRET_VAR = (name) => /PASS|PW|SECRET|NSEC|PRIVKEY|TOKEN/i.test(name) && !/^(OLD)?PWD$/.test(name); // $PWD is the working directory
const NAMES_CYPHER_SHELL = /(^|[^\w-])cypher-shell([^\w.-]|$)/;
const CREDENTIAL_FLAG = /(^|[\s"'(=;])(-[up]|--username|--password)/;
const PASSWORD_TYPE_FLAG = /(^|[\s"'(])(-p|--?[A-Za-z0-9_-]*(?:pass|sec|token)[A-Za-z0-9_-]*)(?:=|\s+)["']?\$\{?([A-Za-z_][A-Za-z0-9_]*)/gi;
const PAIR = /[^\s:'"=({]:\$\{?([A-Za-z_][A-Za-z0-9_]*)/g;
const INITIAL_PASSWORD = /set-initial-password\s+["']?\$/;
/** The programs that run text given as an argument, and the flag that gives it; eval runs every word after it. */
const SHELL_TEXT = (f) => /^-[A-Za-z]*c$/.test(f); // -c, and -c joined to other options (bash -lc)
const INLINE = {
  node: (f) => ['-e', '--eval', '-p', '--print'].includes(f),
  bash: SHELL_TEXT, sh: SHELL_TEXT, zsh: SHELL_TEXT, dash: SHELL_TEXT, ksh: SHELL_TEXT,
  su: (f) => f === '-c' || f === '--command',
  runuser: (f) => f === '-c' || f === '--command',
  python: (f) => f === '-c', python2: (f) => f === '-c', python3: (f) => f === '-c',
  perl: (f) => f === '-e' || f === '-E',
  ruby: (f) => f === '-e',
};
const inlineFlag = (prog) => (Object.prototype.hasOwnProperty.call(INLINE, prog) ? INLINE[prog] : (/^python3?\.\d+$/.test(prog) ? INLINE.python : null));
/** The words that start no program of their own: their NAME=value arguments are assignments, not arguments. */
const DECLARES = new Set(['export', 'local', 'declare', 'typeset', 'readonly']);

/**
 * Lines allowed by their text, each with its reason. Out of this story's scope and queued (story 16, Out of scope).
 */
const ALLOWED = {
  'docker/entrypoint.sh': [
    { rule: 5, text: /neo4j-admin dbms set-initial-password "\$NEO4J_PASSWORD"/, why: 'sets the first password at container start; its own decision and boot test (story, Out of scope)' },
    { rule: 4, text: /^\$\{?NEO4J_PASSWORD$/, why: 'node -e text at container start (two commands); fixed with the first-password change (story, Out of scope)' },
  ],
  'setup/create_nostr_identity.sh': [
    { rule: 4, text: /^\$\{?BRAINSTORM_RELAY_(PRIVKEY|NSEC)$/, why: "the assistant's key in node -e text at first start; a different secret with its own owner (story, Out of scope)" },
  ],
};

/** The sweep's findings over files [{ rel, src }]: { rule: ['rel:line why'] } with allowances applied, and each allowance's uses. */
function sweep(files) {
  const found = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };
  const used = new Map();
  const allowed = (rel, rule, text) => {
    const hit = (ALLOWED[rel] || []).find((a) => a.rule === rule && a.text.test(text));
    if (hit) used.set(hit, (used.get(hit) || 0) + 1);
    return Boolean(hit);
  };
  const flag = (rule, rel, n, text, what) => { if (!allowed(rel, rule, text)) found[rule].push(`${rel}:${n} ${what}`); };
  for (const { rel, src } of files) {
    const { lexed } = readShell(rel, src);
    const lines = reader.codeLines(src);
    for (const l of lines) {
      const t = l.text;
      if (NAMES_CYPHER_SHELL.test(t) && CREDENTIAL_FLAG.test(t)) flag(1, rel, l.n, t, 'a cypher-shell line with -u, -p, --username or --password');
      for (const m of t.matchAll(PASSWORD_TYPE_FLAG)) if (SECRET_VAR(m[3])) flag(2, rel, l.n, t, `${m[2]} before $${m[3]}`);
      for (const m of t.matchAll(PAIR)) if (SECRET_VAR(m[1])) flag(3, rel, l.n, t, `$${m[1]} in a user:password pair`);
      if (INITIAL_PASSWORD.test(t)) flag(5, rel, l.n, t, 'set-initial-password with an expansion');
    }
    for (const cmd of reader.simpleCommands(src, lexed)) {
      const w = cmd.words;
      // Rule 4: a secret expanded, unescaped, in double-quoted program text, over as many lines as the text runs.
      for (let k = 0; k < w.length - 1; k++) {
        const prog = reader.nameOf(w[k]);
        const texts = [];
        if (prog === 'eval' && k === programStart(w)) {
          for (let j = k + 1; j < w.length; j++) texts.push({ word: w[j], via: 'eval' });
        } else {
          const isFlag = inlineFlag(prog);
          if (!isFlag) continue;
          const j = w.findIndex((x, i) => i > k && isFlag(x.v));
          if (j < 0 || !w[j + 1]) continue;
          texts.push({ word: w[j + 1], via: `${prog} ${w[j].v}` });
        }
        for (const { word, via } of texts) {
          if (!word.v.startsWith('"')) continue;
          for (const m of word.v.matchAll(/(\\*)\$\{?([A-Za-z_][A-Za-z0-9_]*)/g)) {
            if (m[1].length % 2 === 1 || !SECRET_VAR(m[2])) continue;
            const n = src.slice(0, word.s + m.index).split('\n').length;
            flag(4, rel, n, m[0], `${m[2]} in the text given to ${via}`);
          }
        }
      }
      // Rule 7: a NAME=value argument that hands another program a secret (env, sudo, docker run -e NAME=…).
      const start = programStart(w);
      if (start < w.length && !DECLARES.has(reader.nameOf(w[start]))) {
        for (let j = start + 1; j < w.length; j++) {
          const m = /^([A-Za-z_][A-Za-z0-9_]*)=([\s\S]*)$/.exec(w[j].v);
          if (!m) continue;
          const expanded = expansions(m[2]);
          if (!expanded.length) continue;
          const secret = SECRET_VAR(m[1]) ? m[1] : expanded.find((x) => x && SECRET_VAR(x));
          if (!secret) continue;
          const n = src.slice(0, w[j].s).split('\n').length;
          flag(7, rel, n, w[j].v, `${m[1]}=… with an expansion given to ${reader.nameOf(w[start])} as an argument (${secret})`);
        }
      }
    }
    // Rule 6: an export of both names before the first line that runs cypher-shell outside docker exec -e.
    const runs = reader.cypherShellCommands(src, lexed)
      .filter((c) => !(c.kind === 'docker' && (dockerExecWithEnv(c.cmd) || authOff(rel, src))));
    if (runs.length) {
      const first = Math.min(...runs.map((c) => c.line));
      const ex = exportsBefore(lines, first);
      if (!ex.user || !ex.password) flag(6, rel, first, '', `runs cypher-shell with no export of ${[!ex.user && 'NEO4J_USERNAME', !ex.password && 'NEO4J_PASSWORD'].filter(Boolean).join(' or ')} before it`);
    }
  }
  return { found, used };
}

/** The index of a command's program: the first word after its leading assignments. */
function programStart(words) {
  let k = 0;
  while (k < words.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(words[k].v)) k++;
  return k;
}

/**
 * The expansions in a word, single-quoted text and escaped dollars left out: each variable's name, or '' for a $( ).
 */
function expansions(word) {
  const out = [];
  const text = word.replace(/'[^']*'/g, "''");
  for (const m of text.matchAll(/(\\*)\$(?:\{?([A-Za-z_][A-Za-z0-9_]*)|(\())/g)) if (m[1].length % 2 === 0) out.push(m[2] || '');
  return out;
}

/** docker exec with -e NEO4J_USERNAME (with or without a value) and -e NEO4J_PASSWORD with no value: the ADR's form. */
const dockerExecWithEnv = (cmd) => {
  const v = cmd.words.map((w) => w.v);
  const e = (re) => v.some((x, i) => x === '-e' && re.test((v[i + 1] || '').replace(/["']/g, '')));
  return v.includes('exec') && e(/^NEO4J_USERNAME(=|$)/) && e(/^NEO4J_PASSWORD$/);
};

/** Whether an export names each credential, on a line of code before line `before`; and the last such line. */
function exportsBefore(lines, before) {
  const out = { user: false, password: false, line: 0 };
  for (const l of lines) {
    if (l.n >= before) break;
    const m = /^\s*export\s+(.*)$/.exec(l.text);
    if (!m) continue;
    const words = m[1].split(/\s+/).map((x) => x.split('=')[0]);
    if (words.includes('NEO4J_USERNAME')) { out.user = true; out.line = l.n; }
    if (words.includes('NEO4J_PASSWORD')) { out.password = true; out.line = l.n; }
  }
  return out;
}

let SWEPT;
const swept = () => (SWEPT = SWEPT || sweep(shellFiles().map((rel) => ({ rel, src: read(rel) }))));

/* ─────────────── running the scripts' own text (AC-3, AC-4) ─────────────── */

const CONF_PATHS = ['/etc/brainstorm/brainstorm.conf', '/etc/brainstorm.conf'];
const KEEP = (text, confVars) => /brainstorm\.conf/.test(text)
  || /\bNEO4J_(USER|USERNAME|PASSWORD|URI)=/.test(text)
  || /^export\b[^\n]*\bNEO4J_/.test(text)
  || confVars.some((v) => new RegExp(`\\$\\{?${v}\\b`).test(text));

/**
 * The program AC-3 runs for one script: its credential section with the conf paths sent to confPath, then each
 * cypher-shell command marked with its site number. { program, sites: [{ line, kind }] }.
 */
function programFor(rel, src, confPath) {
  const { lexed } = readShell(rel, src);
  const cmds = reader.cypherShellCommands(src, lexed).filter((c) => c.kind !== 'docker');
  if (!cmds.length) throw new Error(`${rel}: no cypher-shell command found`);
  const first = Math.min(...cmds.map((c) => c.line));
  const confVars = [];
  const kept = [];
  for (const st of reader.topLevelStatements(src, lexed)) {
    if (st.isFunction || st.line >= first || !KEEP(st.text, confVars)) continue;
    const assigned = /^([A-Za-z_][A-Za-z0-9_]*)=["']?\/etc\/brainstorm(\/brainstorm)?\.conf/.exec(st.text);
    if (assigned) confVars.push(assigned[1]);
    let text = st.text;
    if (/brainstorm\.conf/.test(text)) {
      const before = text;
      for (const p of CONF_PATHS) text = text.split(p).join(confPath);
      if (text === before) throw new Error(`${rel}:${st.line}: a statement names brainstorm.conf at a path the suite does not replace: ${st.text.slice(0, 120)}`);
    }
    kept.push(text);
  }
  const program = [...kept, ...cmds.map((c, k) => `CSI_SITE=${k + 1} ${reader.commandText(src, c.cmd)}`)].join('\n');
  return { program, sites: cmds.map((c) => ({ line: c.line, kind: c.kind })) };
}

const bashQuote = (s) => `'${s.split("'").join("'\\''")}'`;

/** A conf file: exported or plain assignments, with the given password. */
function writeConf(name, password, exported) {
  const p = path.join(tmp(), name);
  const ex = exported ? 'export ' : '';
  fs.writeFileSync(p, `${ex}NEO4J_URI=${bashQuote(URI)}\n${ex}NEO4J_USER=${bashQuote(CONF_USER)}\n${ex}NEO4J_PASSWORD=${bashQuote(password)}\n${ex}BRAINSTORM_LOG_DIR=${bashQuote(path.join(tmp(), 'log'))}\n`);
  return p;
}

let runs = 0;
/** Run a program in bash with the stand-ins first on PATH and no NEO4J_ name in its environment. */
function runBash(program) {
  const dir = path.join(tmp(), `run-${++runs}`);
  const rec = path.join(dir, 'records');
  fs.mkdirSync(rec, { recursive: true });
  const file = path.join(dir, 'program.sh');
  fs.writeFileSync(file, `${program}\n`);
  const env = { PATH: `${BIN}:${process.env.PATH}`, HOME: dir, CSI_RECORD_DIR: rec, LANG: 'C' };
  const r = spawnSync('bash', [file], { cwd: dir, env, encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'pipe'] });
  if (r.error) throw new Error(`bash did not run: ${r.error.message}`);
  return { records: standIns.readRecords(rec), output: `${r.stdout}${r.stderr}`, status: r.status, dir };
}

const VARIANTS = {
  conf: (pw) => writeConf(`conf-exported-${runs}`, pw, true),
  plain: (pw) => writeConf(`conf-plain-${runs}`, pw, false),
  noConf: () => path.join(tmp(), 'no-such-dir', 'brainstorm.conf'),
};

/** One script's run: per site, the cypher-shell call's arguments and environment, and the wrappers' records. */
function runScript(rel, variant, password, src = read(rel)) {
  const { program, sites } = programFor(rel, src, VARIANTS[variant](password));
  const out = runBash(program);
  return { sites: sites.map((s, k) => ({ ...s, calls: out.records.filter((r) => r.site === String(k + 1)) })), output: out.output, records: out.records };
}

const placeholders = (s, pw) => s.split(pw).join('<PASSWORD>').split(CONF_USER).join('<CONF_USER>').split(URI).join('<URI>');
const resolve = (s, pw) => (s === null ? null : s.split('<PASSWORD>').join(pw).split('<CONF_USER>').join(CONF_USER).split('<URI>').join(URI));

/** Split a cypher-shell argument list into the -u and -p values and the rest. */
function credentialArgs(args) {
  const out = { user: null, password: null, rest: [] };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-u' || a === '--username') { out.user = args[++i]; continue; }
    if (a === '-p' || a === '--password') { out.password = args[++i]; continue; }
    out.rest.push(a);
  }
  return out;
}

/** What the scripts as they are hand cypher-shell; the fixture's form. Run against the unchanged scripts. */
function collectBefore() {
  try {
    const scripts = {};
    for (const rel of SCRIPTS) {
      const { src, lexed } = readShell(rel);
      scripts[rel] = { commands: reader.cypherShellCommands(src, lexed).filter((c) => c.kind !== 'docker').map((c) => ({ line: c.line, source: reader.commandSource(src, c.cmd) })) };
      for (const variant of ['conf', ...(DEFAULTS.includes(rel) ? ['noConf'] : [])]) {
        const run = runScript(rel, variant, PLAIN_MARKER);
        scripts[rel][variant] = run.sites.map((s) => {
          const cs = s.calls.filter((c) => c.program === 'cypher-shell');
          if (cs.length !== 1) throw new Error(`${rel} (${variant}) line ${s.line}: ${cs.length} cypher-shell calls recorded\n${run.output}`);
          const c = credentialArgs(cs[0].args.map((a) => placeholders(a, PLAIN_MARKER)));
          return { line: s.line, user: c.user, password: c.password, args: c.rest };
        });
      }
    }
    const setup = read(SETUP);
    return {
      recorded: 'against the scripts before story security-auth-exposure #16, by collectBefore() in test/no-password-on-a-shell-command-line.test.js; commands holds each cypher-shell command as written',
      setupCypherCommand: setup.split('CYPHER_COMMAND="')[1].split('\n"')[0],
      scripts,
    };
  } finally {
    cleanUp();
  }
}

let BEFORE;
const before = () => (BEFORE = BEFORE || JSON.parse(fs.readFileSync(FIXTURE, 'utf8')));

/** Compare one run after the change with the fixture's run before it; a list of problems. */
function compare(rel, variant, run, was, password) {
  const problems = [];
  if (run.sites.length !== was.length) return [`${rel} (${variant}): ${run.sites.length} cypher-shell commands, ${was.length} before`];
  run.sites.forEach((s, k) => {
    const w = was[k];
    const at = `${rel}:${s.line} (${variant})`;
    const cs = s.calls.filter((c) => c.program === 'cypher-shell');
    if (cs.length !== 1) { problems.push(`${at}: ${cs.length} cypher-shell calls recorded`); return; }
    const { env, args } = cs[0];
    const wantUser = resolve(w.user, password);
    const wantPassword = resolve(w.password, password);
    if (env.NEO4J_USERNAME !== wantUser) problems.push(`${at}: NEO4J_USERNAME is ${show(env.NEO4J_USERNAME)}, -u gave ${show(wantUser)}`);
    if (env.NEO4J_PASSWORD !== wantPassword) problems.push(`${at}: NEO4J_PASSWORD is ${show(env.NEO4J_PASSWORD)}, -p gave ${show(wantPassword)}`);
    const flags = args.filter((a) => /^(-[up]|--username|--password)/.test(a));
    if (flags.length) problems.push(`${at}: the arguments hold ${flags.join(', ')}`);
    if (args.some((a) => a.includes(CORE))) problems.push(`${at}: the arguments hold the password`);
    if (wantUser && wantUser !== 'neo4j' && args.includes(wantUser)) problems.push(`${at}: the arguments hold the user`);
    const want = w.args.map((a) => resolve(a, password));
    if (show(args) !== show(want)) problems.push(`${at}: the arguments differ\n          now:    ${show(args)}\n          before: ${show(want)}`);
    for (const c of s.calls) if (c.args.some((a) => a.includes(CORE))) problems.push(`${at}: ${c.program}'s arguments hold the password`);
  });
  if (run.output.includes(CORE)) problems.push(`${rel} (${variant}): the output holds the password`);
  return problems;
}

/* ─────────────── AC-1, AC-2: the scripts ─────────────── */

test('AC-1 no cypher-shell line in a tracked .sh file holds -u, --username, -p or --password', () => {
  const f = swept().found[1];
  assert(f.length === 0, list(f));
});

test('AC-2 every script that runs cypher-shell exports NEO4J_USERNAME and NEO4J_PASSWORD before its first such line', () => {
  const f = swept().found[6];
  assert(f.length === 0, list(f));
});

test('AC-2 no line after the export assigns either name, except in front of a command', () => {
  const problems = [];
  for (const rel of SCRIPTS) {
    const { src, lexed } = readShell(rel);
    const first = Math.min(...reader.cypherShellCommands(src, lexed).map((c) => c.line));
    const ex = exportsBefore(reader.codeLines(src), first);
    if (!ex.line) { problems.push(`${rel}: no export before line ${first}`); continue; }
    for (const cmd of reader.simpleCommands(src, lexed)) {
      if (cmd.line <= ex.line) continue;
      const v = cmd.words.map((w) => w.v);
      let k = 0;
      while (k < v.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(v[k])) k++;
      const assigns = v.slice(0, k).filter((x) => /^NEO4J_(USERNAME|PASSWORD)=/.test(x));
      if (assigns.length && k === v.length) problems.push(`${rel}:${cmd.line} assigns ${assigns.join(' ')}`);
      if (/^(export|local|declare|typeset|readonly|unset)$/.test(v[k] || '') && v.slice(k + 1).some((x) => /^NEO4J_(USERNAME|PASSWORD)(=|$)/.test(x))) {
        problems.push(`${rel}:${cmd.line} ${v[k]} ${v.slice(k + 1).join(' ')}`);
      }
    }
  }
  assert(problems.length === 0, list(problems));
});

test('AC-2 the 54 scripts are the scripts that run cypher-shell, and integration.sh and the auth-off scripts are the ones that run it through docker exec', () => {
  const direct = [];
  const docker = [];
  for (const rel of shellFiles()) {
    const { src, lexed } = readShell(rel);
    const cmds = reader.cypherShellCommands(src, lexed);
    if (cmds.some((c) => c.kind !== 'docker')) direct.push(rel);
    if (cmds.some((c) => c.kind === 'docker')) docker.push(rel);
  }
  assert(SCRIPTS.length === 54, `${SCRIPTS.length} scripts listed`);
  const extra = direct.filter((r) => !SCRIPTS.includes(r));
  const missing = SCRIPTS.filter((r) => !direct.includes(r));
  assert(!extra.length && !missing.length, `run cypher-shell but not listed: ${show(extra)}; listed but run none: ${show(missing)}`);
  assert(show(docker) === show([INTEGRATION, ...Object.keys(AUTH_OFF)]), `through docker exec: ${show(docker)}`);
  const total = SCRIPTS.reduce((n, rel) => n + reader.cypherShellCommands(readShell(rel).src, readShell(rel).lexed).length, 0);
  assert(total === 165, `${total} cypher-shell commands in the 54 scripts, expected 165`);
});

test('AC-2 each auth-off allowance names a script that starts its Neo4j with NEO4J_AUTH=none, and holds only while it does', () => {
  for (const rel of Object.keys(AUTH_OFF)) {
    assert(fs.existsSync(path.join(ROOT, rel)), `${rel} is allowed as auth-off but does not exist`);
    assert(authOff(rel, fs.readFileSync(path.join(ROOT, rel), 'utf8')), `${rel} no longer starts its container with NEO4J_AUTH=none`);
  }
  const rel = Object.keys(AUTH_OFF)[0];
  const on = 'docker run -d --name m -e NEO4J_AUTH=neo4j/secret neo4j:5.26\ndocker exec m cypher-shell "RETURN 1"\n';
  const off = 'docker run -d --name m -e NEO4J_AUTH=none neo4j:5.26\ndocker exec m cypher-shell "RETURN 1"\n';
  assert(authOff(rel, off), 'an auth-off start is not recognised');
  assert(!authOff(rel, on), 'a start with a password is taken for auth off');
  assert(!authOff('scripts/other.sh', off), 'a script not on the list is taken for auth off');
});

/* ─────────────── AC-3: each script gives cypher-shell the credentials it gave before ─────────────── */

for (const rel of SCRIPTS) {
  test(`AC-3 ${rel}: cypher-shell gets the user and password in its environment and the same arguments without -u and -p`, () => {
    const was = before().scripts[rel];
    assert(was, `the fixture has no record of ${rel}`);
    const problems = [
      ...compare(rel, 'conf', runScript(rel, 'conf', MARKER), was.conf, MARKER),
      // A conf that does not export: the script's own export must put the password in cypher-shell's environment.
      ...compare(rel, 'plain', runScript(rel, 'plain', MARKER), was.conf, MARKER),
      // No conf: the scripts that give themselves a default hand cypher-shell that default.
      ...(DEFAULTS.includes(rel) ? compare(rel, 'noConf', runScript(rel, 'noConf', MARKER), was.noConf, MARKER) : []),
    ];
    assert(problems.length === 0, list(problems));
  });
}

/** A command's source with continuation lines joined and runs of spaces made one. */
const flat = (s) => s.replace(/[ \t]*\\\n[ \t]*/g, ' ').replace(/[ \t]+/g, ' ').trim();
/** A command's source as written before, with -u and -p and their values taken out. */
const CREDENTIAL_PAIR = / (?:-u|-p|--username|--password)(?:=| )(?:\\"[^"]*\\"|"[^"]*"|'[^']*'|[^\s"';)]+)(?=[\s;)]|$)/g;
function expectedSource(rel, was) {
  let want = flat(was).replace(CREDENTIAL_PAIR, '');
  if (rel === SETUP) want = want.replace(/^sudo /, '');
  // The setup script's fallbacks gave -p neo4j; they now set the password in front of the command.
  if (/ -p neo4j(?=\s)/.test(flat(was))) want = `NEO4J_PASSWORD=neo4j ${want}`;
  return want;
}

test('AC-3 each cypher-shell command is the command written before with -u and -p taken out, and nothing else changed', () => {
  const problems = [];
  for (const rel of SCRIPTS) {
    const was = before().scripts[rel].commands;
    if (!was) { problems.push(`${rel}: the fixture has no commands; regenerate it from the base with --collect-before`); continue; }
    const { src, lexed } = readShell(rel);
    const now = reader.cypherShellCommands(src, lexed).filter((c) => c.kind !== 'docker');
    if (now.length !== was.length) { problems.push(`${rel}: ${now.length} commands, ${was.length} before`); continue; }
    now.forEach((c, k) => {
      const got = flat(reader.commandSource(src, c.cmd));
      const want = expectedSource(rel, was[k].source);
      if (got !== want) problems.push(`${rel}:${c.line}\n          now:      ${show(got)}\n          expected: ${show(want)}`);
    });
  }
  assert(problems.length === 0, list(problems));
});

test('AC-3 the scripts that give themselves a default password are the eight the story names, and with no conf they hand cypher-shell neo4j', () => {
  const defaulting = SCRIPTS.filter((rel) => /NEO4J_PASSWORD="?(\$\{NEO4J_PASSWORD:-)?neo4j/.test(read(rel)));
  assert(show(defaulting) === show(DEFAULTS), `scripts with a default: ${show(defaulting)}`);
  for (const rel of DEFAULTS) {
    const run = runScript(rel, 'noConf', MARKER);
    for (const s of run.sites) {
      const cs = s.calls.find((c) => c.program === 'cypher-shell');
      assert(cs && cs.env.NEO4J_PASSWORD === 'neo4j', `${rel}:${s.line}: with no conf cypher-shell gets ${show(cs && cs.env.NEO4J_PASSWORD)}`);
    }
  }
});

test("AC-3 the three monitors hand cypher-shell the user neo4j, whatever the conf's NEO4J_USER", () => {
  for (const rel of ['src/manage/healthMonitor/neo4jCrashPatternDetector.sh', 'src/manage/healthMonitor/neo4jStabilityMonitor.sh', MONITOR]) {
    for (const s of runScript(rel, 'conf', MARKER).sites) {
      const cs = s.calls.find((c) => c.program === 'cypher-shell');
      assert(cs && cs.env.NEO4J_USERNAME === 'neo4j', `${rel}:${s.line}: cypher-shell gets the user ${show(cs && cs.env.NEO4J_USERNAME)} with NEO4J_USER=${CONF_USER} in the conf`);
    }
  }
});

test("AC-3 the performance monitor's bash -c text holds no password, and the cypher-shell inside it gets both names", () => {
  const run = runScript(MONITOR, 'conf', MARKER);
  const inline = run.sites.find((s) => s.kind === 'inline');
  assert(inline, 'no bash -c command found in the performance monitor');
  const wrapper = inline.calls.find((c) => c.program === 'timeout');
  assert(wrapper, `the bash -c command did not go through timeout: ${show(inline.calls)}`);
  const text = wrapper.args.join(' ');
  assert(text.includes('cypher-shell') && !text.includes(CORE) && !/-p\s/.test(text), `the text given to timeout and bash: ${show(wrapper.args)}`);
  const cs = inline.calls.find((c) => c.program === 'cypher-shell');
  assert(cs && cs.env.NEO4J_USERNAME === 'neo4j' && cs.env.NEO4J_PASSWORD === MARKER, `the cypher-shell inside got ${show(cs && cs.env)}`);
});

test('AC-3 ensureRawDataCsv.sh, sourced by another script, gives its functions\' cypher-shell both names', () => {
  const dir = path.join(tmp(), 'ensure');
  const csvDir = path.join(dir, 'csv');
  const moduleDir = path.join(dir, 'module');
  fs.mkdirSync(csvDir, { recursive: true });
  fs.mkdirSync(path.join(moduleDir, 'src/utils'), { recursive: true });
  fs.writeFileSync(path.join(moduleDir, 'src/utils/structuredLogging.sh'), 'emit_task_event() { :; }\n');
  const graperank = path.join(dir, 'graperank.conf');
  fs.writeFileSync(graperank, '');
  // The conf does not export, so the names reach cypher-shell only through the helper's own export.
  const conf = writeConf('conf-ensure', MARKER, false);
  fs.appendFileSync(conf, `BRAINSTORM_MODULE_BASE_DIR=${bashQuote(moduleDir)}\n`);
  const swaps = [['/etc/brainstorm.conf', conf], ['/etc/graperank.conf', graperank], ['/var/lib/brainstorm/algos/personalizedGrapeRank/tmp', csvDir]];
  let copy = read(ENSURE);
  for (const [from, to] of swaps) {
    assert(copy.includes(from), `${ENSURE} no longer names ${from}; the suite's replacement matches nothing`);
    copy = copy.split(from).join(to);
  }
  const copyFile = path.join(dir, 'ensureRawDataCsv.sh');
  fs.writeFileSync(copyFile, copy);
  const out = runBash(`source ${bashQuote(copyFile)}\nCSI_SITE=1 _ensure_csv_run_init\necho "init: $?"`);
  const calls = out.records.filter((r) => r.program === 'cypher-shell');
  assert(calls.length === 4, `${calls.length} cypher-shell calls, expected 4\n${out.output}`);
  for (const c of calls) {
    assert(c.env.NEO4J_USERNAME === CONF_USER && c.env.NEO4J_PASSWORD === MARKER, `a call got ${show(c.env)}`);
    assert(!c.args.some((a) => /^(-[up]|--username|--password)/.test(a) || a.includes(CORE)), `a call's arguments: ${show(c.args)}`);
  }
  assert(/init: 0/.test(out.output), `the helper's init did not finish: ${out.output}`);
});

/* ─────────────── AC-4: the setup script ─────────────── */

test('AC-4 the setup script runs cypher-shell without sudo', () => {
  const { src, lexed } = readShell(SETUP);
  const cmds = reader.cypherShellCommands(src, lexed);
  assert(cmds.length === 6, `${cmds.length} cypher-shell commands in ${SETUP}, expected 6`);
  const sudo = cmds.filter((c) => c.cmd.words.some((w) => w.v === 'sudo')).map((c) => c.line);
  assert(sudo.length === 0, `through sudo on lines ${sudo.join(', ')}`);
});

test("AC-4 the setup script's first attempts get the stored password and its fallbacks get neo4j, in the environment only", () => {
  const run = runScript(SETUP, 'conf', MARKER);
  const got = run.sites.map((s) => { const c = s.calls.find((x) => x.program === 'cypher-shell'); return c ? c.env.NEO4J_PASSWORD : '(no call)'; });
  assert(show(got) === show([MARKER, 'neo4j', MARKER, 'neo4j', MARKER, 'neo4j']), `the passwords by line: ${show(got.map((p) => (p === MARKER ? '<stored>' : p)))}`);
  const sudo = run.records.filter((r) => r.program === 'sudo');
  assert(sudo.length === 0, `sudo ran ${sudo.length} times`);
  for (const s of run.sites) {
    const c = s.calls.find((x) => x.program === 'cypher-shell');
    assert(!c.args.includes('neo4j') && !c.args.some((a) => a.includes(CORE)), `${SETUP}:${s.line}: the arguments hold a password: ${show(c.args)}`);
  }
});

test("AC-4 the setup script's CYPHER_COMMAND block is the base's text", () => {
  const now = read(SETUP).split('CYPHER_COMMAND="')[1].split('\n"')[0];
  assert(now === before().setupCypherCommand, 'the CYPHER_COMMAND block differs from the one recorded before the change');
});

/* ─────────────── AC-5: the reconcile scripts and their programs ─────────────── */

test('AC-5 no reconcile script passes --neo4jPassword', () => {
  const hits = [];
  for (const rel of RECONCILE) for (const l of reader.codeLines(read(rel))) if (/--neo4jPassword/.test(l.text)) hits.push(`${rel}:${l.n}`);
  assert(hits.length === 0, list(hits));
});

let preload;
/** Run a reconcile program with neo4j-driver replaced by a recorder that writes what it was given and ends the process. */
function runProgram(rel, args, env) {
  const dir = path.join(tmp(), `program-${++runs}`);
  fs.mkdirSync(dir, { recursive: true });
  if (!preload) {
    preload = path.join(tmp(), 'driver-recorder.js');
    fs.writeFileSync(preload, `
const Module = require('module');
const fs = require('fs');
const load = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'neo4j-driver') {
    return {
      auth: { basic: (user, password) => ({ user, password }) },
      driver: (uri, auth) => { fs.writeFileSync(process.env.CSI_DRIVER_OUT, JSON.stringify({ uri, user: auth.user, password: auth.password })); process.exit(0); },
    };
  }
  return load.apply(this, arguments);
};
`);
  }
  const out = path.join(dir, 'driver.json');
  const base = { PATH: process.env.PATH, HOME: dir, CSI_DRIVER_OUT: out };
  const r = spawnSync(process.execPath, ['-r', preload, path.join(ROOT, rel), `--logFile=${path.join(dir, 'log')}`, `--output=${path.join(dir, 'out.tsv')}`, `--outputDir=${dir}`, ...args],
    { cwd: dir, env: { ...base, ...env }, encoding: 'utf8', timeout: 20000 });
  return { driver: fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, output: `${r.stdout}${r.stderr}`, status: r.status };
}

const FLAG_MARKER = `flag ${CORE}-given`;
for (const rel of PROGRAMS) {
  const name = path.basename(rel);
  test(`AC-5 ${name} signs in with NEO4J_PASSWORD when no flag is given, and with the flag when one is`, () => {
    const fromEnv = runProgram(rel, [`--neo4jUri=${URI}`, `--neo4jUser=${CONF_USER}`], { NEO4J_PASSWORD: MARKER });
    assert(fromEnv.driver, `no driver was made: ${fromEnv.output}`);
    assert(fromEnv.driver.password === MARKER && fromEnv.driver.user === CONF_USER && fromEnv.driver.uri === URI, `with NEO4J_PASSWORD and no flag the driver got ${show({ ...fromEnv.driver, password: fromEnv.driver.password === MARKER ? '<env>' : fromEnv.driver.password })}`);
    const fromFlag = runProgram(rel, [`--neo4jUri=${URI}`, `--neo4jUser=${CONF_USER}`, `--neo4jPassword=${FLAG_MARKER}`], { NEO4J_PASSWORD: MARKER });
    assert(fromFlag.driver && fromFlag.driver.password === FLAG_MARKER, `with the flag the driver got ${show(fromFlag.driver && (fromFlag.driver.password === MARKER ? '<env>' : fromFlag.driver.password))}`);
    assert(!fromEnv.output.includes(CORE), 'with NEO4J_PASSWORD the program printed the password before it signed in');
    assert(!fromFlag.output.includes(CORE), 'with --neo4jPassword the program printed a password before it signed in');
  });
  test(`AC-5 ${name} --help prints no password`, () => {
    for (const args of [['--help'], [`--neo4jPassword=${FLAG_MARKER}`, '--help']]) {
      const r = runProgram(rel, args, { NEO4J_PASSWORD: MARKER });
      assert(/neo4jPassword/.test(r.output), `--help printed no option list: ${r.output.slice(0, 300)}`);
      assert(!r.output.includes(CORE), `--help (${args.join(' ')}) printed a password`);
    }
  });
}

/* ─────────────── AC-6: the sweep ─────────────── */

test('AC-6 no program is given a secret-named variable after a password-type flag', () => {
  const f = swept().found[2];
  assert(f.length === 0, list(f));
});

test('AC-6 no secret-named variable sits in a user:password pair', () => {
  const f = swept().found[3];
  assert(f.length === 0, list(f));
});

test('AC-6 no secret-named variable is expanded into inline program text', () => {
  const f = swept().found[4];
  assert(f.length === 0, list(f));
});

test('AC-6 set-initial-password is given no expansion', () => {
  const f = swept().found[5];
  assert(f.length === 0, list(f));
});

test('AC-6 no secret is handed to another program as a NAME=value argument', () => {
  const f = swept().found[7];
  assert(f.length === 0, list(f));
});

test('AC-6 each allowed line is still in its file, and each allowance is used', () => {
  const { used } = swept();
  const unused = [];
  for (const [rel, entries] of Object.entries(ALLOWED)) {
    assert(fs.existsSync(path.join(ROOT, rel)), `${rel} is gone; drop its allowances`);
    for (const a of entries) if (!used.get(a)) unused.push(`${rel} rule ${a.rule} ${a.text}`);
  }
  assert(unused.length === 0, `allowances that match nothing:${list(unused)}`);
});

const one = (src, rel = 'src/x.sh') => sweep([{ rel, src: `#!/bin/bash\n${src}\n` }]).found;
const count = (found, rule) => found[rule].length;

test('AC-6 each rule catches the spelling the old code used', () => {
  const EXPORTS = 'source /etc/brainstorm.conf\nexport NEO4J_USERNAME="$NEO4J_USER"\nexport NEO4J_PASSWORD\n';
  const cases = [
    [1, 'cypher-shell -a "$NEO4J_URI" -u "$NEO4J_USER" -p "$NEO4J_PASSWORD" "$CYPHER1"'],
    [1, 'cypherResults=$(cypher-shell -a "$NEO4J_URI" -u "$NEO4J_USER" -p "$NEO4J_PASSWORD" "$CYPHER1")'],
    [1, 'cypher-shell -u "$NEO4J_USER" -p "$NEO4J_PASSWORD" -a "$NEO4J_URI" -f "$SCRIPT_DIR/apocCypherCommand1_follows" > /dev/null'],
    [1, 'sudo cypher-shell -a "$NEO4J_URI" -u "$NEO4J_USER" -p neo4j "$CYPHER_COMMAND" >> x.log 2>&1'],
    [1, 'timeout 30 cypher-shell -u neo4j -p "$NEO4J_PASSWORD" "SHOW INDEXES" > /tmp/neo4j_indexes.txt 2>/dev/null'],
    [1, 'cypher-shell -a "$NEO4J_URI" \\\n  -u "$NEO4J_USER" -p "$NEO4J_PASSWORD" \\\n  "$CYPHER1"'],
    [1, 'cypher-shell -a "$NEO4J_URI" -p"$NEO4J_PASSWORD" "$Q"'],
    [1, 'cypher-shell --username neo4j --password="$NEO4J_PASSWORD" "$Q"'],
    [1, 'timeout 10 bash -c "\n  cypher-shell -u neo4j -p \\"$NEO4J_PASSWORD\\" \'RETURN 1 as test;\' > /dev/null 2>&1\n"'],
    [1, 'cypher() { docker exec "$C" cypher-shell -u neo4j -p "$PW" --format plain "$1"; }'],
    [2, 'node "${extractor}" --neo4jUri="${NEO4J_URI}" --neo4jUser="${NEO4J_USER}" --neo4jPassword="${NEO4J_PASSWORD}" \\\n  --logFile="${LOG_FILE}"'],
    [2, 'mysql -u root -p "$DB_PASS" app'],
    [2, 'tool --api-token "$API_TOKEN"'],
    [2, 'signer --nsec=$NSEC'],
    [3, 'curl -u "neo4j:$NEO4J_PASSWORD" http://localhost:7474/'],
    [3, 'curl "http://admin:${ADMIN_PW}@localhost/"'],
    [4, 'node -e "\nconst p = \'${NEO4J_PASSWORD}\';\nconsole.log(p);\n"'],
    [4, 'python3 -c "print(\'$SECRET_KEY\')"'],
    [4, 'python -c "print(\'$NEO4J_PASSWORD\')"'],
    [4, 'su neo4j -c "NEO4J_PASSWORD=$NEO4J_PASSWORD cypher-shell \'RETURN 1\'"'],
    [4, 'runuser -u neo4j -c "x=$NEO4J_PASSWORD"'],
    [4, 'bash -lc "echo $DB_PASS"'],
    [4, 'zsh -c "echo $DB_PASS"'],
    [4, 'perl -e "print \'$NEO4J_PASSWORD\'"'],
    [4, 'ruby -e "puts \'$NEO4J_PASSWORD\'"'],
    [4, 'eval "curl -H \'X-Key: $API_TOKEN\' http://x"'],
    [7, 'docker exec -e NEO4J_USERNAME=neo4j -e NEO4J_PASSWORD="$PW" "$C" cypher-shell --format plain "$1"'],
    [6, 'docker exec -e NEO4J_USERNAME=neo4j -e NEO4J_PASSWORD="$PW" "$C" cypher-shell --format plain "$1"'],
    [7, 'env NEO4J_PASSWORD="$OTHER_PASSWORD" cypher-shell "$Q"'],
    [7, 'sudo NEO4J_PASSWORD="$NEO4J_PASSWORD" cypher-shell "$Q"'],
    [7, 'docker run -e NEO4J_AUTH="neo4j/$NEO4J_PASSWORD" neo4j:5'],
    [7, 'docker run --rm -d --name "$S" \\\n  -e NEO4J_PASSWORD="${NEO4J_PASSWORD:-drill-scratch-pass}" \\\n  "$IMAGE" >/dev/null'],
    [7, 'make deploy DB_PASSWORD=$(cat /run/secret)'],
    [6, '/usr/bin/cypher-shell "$Q"'],
    [6, '"$NEO4J_HOME/bin/cypher-shell" "$Q"'],
    [6, 'nohup cypher-shell "$Q" > /dev/null 2>&1 &'],
    [6, 'exec cypher-shell "$Q"'],
    [6, 'env NEO4J_URI="$NEO4J_URI" cypher-shell "$Q"'],
    [6, 'command cypher-shell "$Q"'],
    [6, 'sudo -u neo4j cypher-shell "$Q"'],
    [6, 'nice -n 10 cypher-shell "$Q"'],
    [6, 'timeout -s KILL 30 cypher-shell "$Q"'],
    [5, 'neo4j-admin dbms set-initial-password "$NEO4J_PASSWORD"'],
    [6, 'cypher-shell -a "$NEO4J_URI" "$CYPHER1"'],
    [6, 'cypher-shell "$Q"\nexport NEO4J_USERNAME="$NEO4J_USER"\nexport NEO4J_PASSWORD'],
    [6, 'export NEO4J_PASSWORD\ncypher-shell "$Q"'],
  ];
  const missed = [];
  for (const [rule, src] of cases) if (count(one(src), rule) === 0) missed.push(`rule ${rule}: ${show(src)}`);
  assert(missed.length === 0, `not caught:${list(missed)}`);
  // The changed forms pass every rule.
  const good = [
    `${EXPORTS}cypher-shell -a "$NEO4J_URI" "$CYPHER1"`,
    `${EXPORTS}NEO4J_PASSWORD=neo4j cypher-shell -a "$NEO4J_URI" "$SHOW_CONSTRAINTS" > /tmp/x 2>&1`,
    `${EXPORTS}timeout 10 bash -c "\n  cypher-shell 'RETURN 1 as test;' > /dev/null 2>&1\n"`,
    'cypher() { NEO4J_PASSWORD="$PW" docker exec -e NEO4J_USERNAME=neo4j -e NEO4J_PASSWORD "$C" cypher-shell --format plain "$1"; }',
    'node "${extractor}" --neo4jUri="${NEO4J_URI}" --neo4jUser="${NEO4J_USER}" --logFile="${LOG_FILE}"',
    'mkdir -p "$TMP_DIR"\ncp -p "$PWD/a" b\ngrep -p "$PATTERN" f',
    'NEO4J_PASSWORD=${NEO4J_PASSWORD:-neo4j}',
    'node -e "console.log(process.env.NEO4J_PASSWORD, \\"\\$NEO4J_PASSWORD\\")"',
    "node -e 'console.log(\"$NEO4J_PASSWORD\")'",
    'NEO4J_PASSWORD="${NEO4J_PASSWORD:-drill-scratch-pass}" docker run --rm -d -e NEO4J_PASSWORD -e DOMAIN_NAME=localhost "$IMAGE"',
    'export NEO4J_PASSWORD="$NEW_PASSWORD"\nlocal PW="$NEO4J_PASSWORD"\ndeclare -x DB_PASS="$X"\nreadonly TOKEN="$Y"',
    "docker run -e NEO4J_AUTH='neo4j/$NEO4J_PASSWORD' -e NEO4J_URI=\"$NEO4J_URI\" -e LOG_DIR=\"$BRAINSTORM_LOG_DIR\" img",
    'env NEO4J_URI="$NEO4J_URI" HOME=/tmp node x.js',
    `${EXPORTS}if command -v cypher-shell > /dev/null; then echo ok; fi`,
    'command -v cypher-shell > /dev/null || exit 1',
    'su neo4j -c "cypher-shell \'RETURN 1\'"',
  ];
  for (const src of good) {
    const f = one(src);
    const all = Object.entries(f).filter(([, v]) => v.length).map(([k, v]) => `rule ${k}: ${v.join('; ')}`);
    assert(all.length === 0, `a changed form was flagged: ${show(src)}${list(all)}`);
  }
});

test('AC-6 the sweep passes comments, joins continuation lines and reads to the end of each file', () => {
  const comments = [
    '# cypher-shell -a "$NEO4J_URI" -u "$NEO4J_USER" -p "$NEO4J_PASSWORD"',
    'echo ok # cypher-shell -u neo4j -p "$NEO4J_PASSWORD"',
    '    # node -e "x=${NEO4J_PASSWORD}"',
    '# neo4j-admin dbms set-initial-password "$NEO4J_PASSWORD" \\\necho next',
  ];
  for (const src of comments) {
    const f = one(src);
    const all = Object.entries(f).filter(([, v]) => v.length).map(([k, v]) => `rule ${k}: ${v.join('; ')}`);
    assert(all.length === 0, `a comment was read as code: ${show(src)}${list(all)}`);
  }
  // A # inside quotes, in ${VAR#prefix} or in $# starts no comment, so the code after it is still read.
  const notComments = [
    'echo "a # b" ; cypher-shell -u neo4j -p "$P" q',
    'x=${VAR#prefix} cypher-shell -u neo4j -p "$P" q',
    'echo $# ; cypher-shell -u neo4j -p "$P" q',
    "echo 'it # is' && cypher-shell -u neo4j -p \"$P\" q",
  ];
  for (const src of notComments) assert(count(one(src), 1) === 1, `the code after a # that is no comment was not read: ${show(src)}`);
  // A line ending in \ inside a comment joins nothing.
  assert(count(one('# a comment \\\ncypher-shell -u neo4j -p "$P" q'), 1) === 1, 'a comment ending in \\ swallowed the next line');
  // The last line of a long file is read.
  const long = `${Array.from({ length: 400 }, (_, i) => `echo "line ${i}" # ' unbalanced "quote" in a comment`).join('\n')}\ncypher-shell -u neo4j -p "$P" q`;
  assert(count(one(long), 1) === 1, 'the last line of a long file was not read');
  // A here-document's text is read as code.
  assert(count(one('cat <<EOF\nneo4j-admin dbms set-initial-password "$NEO4J_PASSWORD"\nEOF'), 5) === 1, "a here-document's text was not read");
  // Every tracked file reads to its end.
  for (const rel of shellFiles()) readShell(rel);
});

/* ─────────────── AC-7: every script parses ─────────────── */

test('AC-7 bash -n passes for every tracked .sh file', () => {
  const bad = [];
  for (const rel of shellFiles()) {
    const r = spawnSync('bash', ['-n', path.join(ROOT, rel)], { encoding: 'utf8' });
    if (r.status !== 0) bad.push(`${rel}: ${(r.stderr || '').trim().split('\n')[0]}`);
  }
  assert(bad.length === 0, list(bad));
});

/* ─────────────── AC-11: the two JavaScript test helpers ─────────────── */

for (const rel of JS_HELPERS) {
  test(`AC-11 ${rel}: docker exec hands cypher-shell the password through -e and the env option, never as an argument`, () => {
    const src = read(rel);
    const lines = src.split('\n').filter((l) => l.includes("'cypher-shell'"));
    assert(lines.length === 1, `${lines.length} lines name 'cypher-shell', expected 1`);
    const line = lines[0];
    assert(!/'-u'|'-p'|'--username'|'--password'/.test(line), `the argument list holds -u or -p: ${line.trim()}`);
    assert(!/\b(password|pw)\b/.test(line.split("'cypher-shell'")[1].replace(/'[^']*'/g, '')), `the argument list holds the password's variable: ${line.trim()}`);
    assert(/'exec', '-i', '-e', 'NEO4J_USERNAME=neo4j', '-e', 'NEO4J_PASSWORD', \w+, 'cypher-shell'/.test(line), `no -e NEO4J_USERNAME=neo4j -e NEO4J_PASSWORD before the container: ${line.trim()}`);
    assert(/execFileSync\('docker',[\s\S]*?env: \{ \.\.\.process\.env, NEO4J_PASSWORD: (password|pw) \}/.test(src), "the execFileSync('docker', …) call passes no env with NEO4J_PASSWORD");
  });
  test(`AC-11 ${rel} passes node --check`, () => {
    const r = spawnSync(process.execPath, ['--check', path.join(ROOT, rel)], { encoding: 'utf8' });
    assert(r.status === 0, r.stderr);
  });
}

/* ─────────────── runner ─────────────── */

function cleanUp() {
  if (TMP) { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* best effort */ } }
  TMP = undefined;
  BIN = undefined;
  preload = undefined;
}

function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nStory security-auth-exposure #16: shell scripts put no password on a command line\n');
  try {
    for (const [name, fn] of tests) {
      try {
        fn();
        console.log(`  PASS  ${name}`);
        pass++;
      } catch (err) {
        console.log(`  FAIL  ${name}\n        ${err.message}`);
        failures.push({ name, message: err.message });
        fail++;
      }
    }
  } finally {
    cleanUp();
  }
  console.log(`\nno-password-on-a-shell-command-line: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  if (process.argv[2] === '--collect-before') {
    fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });
    fs.writeFileSync(FIXTURE, `${JSON.stringify(collectBefore(), null, 2)}\n`);
    console.log(`wrote ${path.relative(ROOT, FIXTURE)}`);
  } else {
    const { fail } = run();
    process.exitCode = fail === 0 ? 0 : 1;
  }
}

module.exports = { run, collectBefore, sweep };
