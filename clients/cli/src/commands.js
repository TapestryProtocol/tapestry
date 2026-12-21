'use strict';
/**
 * The CLI's own commands, global flags, environment variables and exit codes, as data (ADR
 * graph-operations-foundation/0006 Decisions 1 and 2). The help is printed from these tables, and the skill's test
 * (test/external-cli.test.js SK3) holds skill/SKILL.md to them, so the two can't drift apart unnoticed.
 *
 * Every other first word is an operation group, taken from the instance's own list of operations.
 */

const COMMANDS = Object.freeze([
  { words: ['whoami'], usage: 'tapestry whoami', summary: 'Who this key is on the instance: owner, admin or neither' },
  { words: ['login'], usage: 'tapestry login', summary: 'Sign in now, afresh' },
  { words: ['logout'], usage: 'tapestry logout', summary: 'Sign out of the instance, and forget the sign-in' },
  { words: ['use'], usage: 'tapestry use <url>', summary: 'Make <url> the default instance' },
  { words: ['key', 'new'], flags: ['--file', '--profile'], usage: 'tapestry key new [--file <path> | --profile <name>]', summary: 'Make a new key, readable only by you, and print its npub' },
  { words: ['key', 'show'], usage: 'tapestry key show', summary: 'Where the key comes from, and its npub and hex' },
  { words: ['key', 'list'], usage: 'tapestry key list', summary: "The home's profiles, each with its key's npub and hex" },
  { words: ['help'], usage: 'tapestry help', summary: 'The operations you may call here, or how to set up' },
]);

/** Global flags, which come before the command words, each with a value. */
const GLOBAL_FLAGS = Object.freeze(['--instance', '--key-file', '--profile']);

/** What each global flag's value is, as its help and its "needs a value" message write it. */
const FLAG_VALUES = Object.freeze({ '--instance': 'url', '--key-file': 'path', '--profile': 'name' });

/**
 * The paging flags, which come before the command words too (ADR graph-operations-first-slice/0129 Decision 1):
 * `--all-pages` follows an operation's cursor to its last page and takes no value; `--max-pages <n>` goes with it and
 * bounds the pages read. They change how one call runs, so they are not GLOBAL_FLAGS, which choose the instance and key.
 */
const PAGING = Object.freeze({ all: '--all-pages', max: '--max-pages', maxValue: 'n', maxDefault: 1000 });

/**
 * The file-transfer flags, which come before the command words too (ADR graph-operations-first-slice/0130):
 * `--file-body <path>` streams a file (or `-` for standard input) as an operation's file body; `--output <path>`
 * streams an operation's file answer to a file (or `-` for standard output); `--overwrite` goes with `--output` to
 * replace an existing file.
 */
const FILES = Object.freeze({
  body: '--file-body',
  bodyValue: 'path',
  output: '--output',
  outputValue: 'path',
  overwrite: '--overwrite',
  stdin: '-',
  stdout: '-',
});

const ENV = Object.freeze([
  'TAPESTRY_HOME',
  'TAPESTRY_INSTANCE',
  'TAPESTRY_KEY_FILE',
  'TAPESTRY_SECRET_KEY',
  'TAPESTRY_SIGNER',
  'TAPESTRY_PUBKEY',
  'TAPESTRY_PROFILE',
  'TAPESTRY_TIMEOUT',
]);

/**
 * Settings of the instance that the CLI names in its messages and never reads (ADR graph-operations-first-slice/0090
 * Decision 9). The skill may name them too (test/external-cli.test.js SK3).
 */
const INSTANCE_SETTINGS = Object.freeze(['TAPESTRY_LOCAL_TRUST']);

/**
 * The file form of an operation's input (ADR graph-operations-first-slice/0115 Decisions 1 and 15): --<input>-file <path>
 * gives the input's value as the text of that file, and --<input>-file - as the text on standard input. The help line
 * is printed from it, and the skill's test (test/external-cli.test.js SK3) holds skill/SKILL.md to it.
 */
const FILE_FORM = Object.freeze({ suffix: '-file', stdin: '-' });

/** The internal command's exit codes (src/operations/cli.js), so an agent learns one set. */
const EXIT_CODES = Object.freeze({ 0: 'answered', 1: 'refused', 2: 'usage', 3: 'failed' });
const EXIT = Object.freeze({ ANSWERED: 0, REFUSED: 1, USAGE: 2, FAILED: 3 });

/** First words the CLI keeps for itself; an operation group of one of these names can't be reached. */
const RESERVED = Object.freeze(new Set(COMMANDS.map((c) => c.words[0])));

module.exports = { COMMANDS, GLOBAL_FLAGS, FLAG_VALUES, PAGING, FILES, ENV, INSTANCE_SETTINGS, FILE_FORM, EXIT_CODES, EXIT, RESERVED };
