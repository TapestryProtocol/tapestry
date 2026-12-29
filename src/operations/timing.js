'use strict';
/**
 * Where an operation's time went, measured on the server and answered in the standard Server-Timing header, so a caller
 * can take it off what it waited and see how much was the network.
 *
 *   measure(name, work)     runs work() for one call and answers { result, header }: header is the Server-Timing value
 *   span(name, work)        times one part of the call. A part inside another counts in both. Outside a measured call it
 *                           only runs work
 *   statement(cypher, work)  one statement: its wait, and what Neo4j says of its own time
 *
 * The parts: `firmware` reads the installed-firmware list; `check-before` and `check-after` read the whole graph for the
 * check wire; `check-judge` runs its rules; `work` is the write itself; `formats` its last look; `commit` Neo4j's commit;
 * `after-commit` the work after it. `db` is every statement as the app waited for it, the parts' own included, and
 * `db-server` what Neo4j says it spent on them, so db less db-server is mostly rows on their way and being read.
 *
 * With TAPESTRY_TIMING=log each call also logs one line, with its slowest statements: their text, never their values.
 */

const { AsyncLocalStorage } = require('async_hooks');

const calls = new AsyncLocalStorage();
const SLOWEST = 5;
const now = () => performance.now();
const round = (ms) => Math.round(ms * 10) / 10;

function add(call, name, ms) {
  const had = call.parts.get(name) || { ms: 0, count: 0 };
  call.parts.set(name, { ms: had.ms + ms, count: had.count + 1 });
}

async function span(name, work) {
  const call = calls.getStore();
  if (!call) return work();
  const from = now();
  try { return await work(); } finally { add(call, name, now() - from); }
}

/**
 * One statement: its wait as `db`, and Neo4j's own time as `db-server`. work is given `seen`, which it hands the
 * driver's result to and which answers that result.
 */
async function statement(cypher, work) {
  const call = calls.getStore();
  if (!call) return work((r) => r);
  const from = now();
  let result;
  try { return await work((r) => { result = r; return r; }); } finally {
    const ms = now() - from;
    add(call, 'db', ms);
    const s = result && result.summary;
    if (s) add(call, 'db-server', Number(s.resultAvailableAfter || 0) + Number(s.resultConsumedAfter || 0));
    if (call.statements) call.statements.push({ ms: round(ms), rows: result && result.records ? result.records.length : null, cypher: String(cypher).replace(/\s+/g, ' ').slice(0, 160) });
  }
}

async function measure(name, work) {
  const call = { parts: new Map(), statements: process.env.TAPESTRY_TIMING === 'log' ? [] : null };
  const from = now();
  const result = await calls.run(call, work);
  const total = now() - from;
  const header = [`total;dur=${round(total)}`, ...[...call.parts].map(([part, p]) => `${part};dur=${round(p.ms)}${p.count > 1 ? `;desc="${p.count} times"` : ''}`)].join(', ');
  if (call.statements) {
    const slowest = call.statements.sort((a, b) => b.ms - a.ms).slice(0, SLOWEST);
    console.log(`[timing] ${name} ${JSON.stringify({ total: round(total), parts: Object.fromEntries([...call.parts].map(([k, p]) => [k, { ms: round(p.ms), count: p.count }])), slowest })}`);
  }
  return { result, header };
}

module.exports = { measure, span, statement };
