'use strict';
/**
 * Shared in-memory state helper for the graph stand-ins (test/helpers/graphFake.js and
 * test/helpers/cypherGraphFake.js). Keeps the parsed state and held read log lines in memory
 * between writes and checks the state file's stat signature before re-reading or flushing.
 */

const fs = require('fs');
const copy = (x) => JSON.parse(JSON.stringify(x));

function statSig(file) {
  const st = fs.statSync(file, { bigint: true });
  return { size: st.size, ino: st.ino, mtimeNs: st.mtimeNs };
}
function sameStat(a, b) {
  return !!a && !!b && a.size === b.size && a.ino === b.ino && a.mtimeNs === b.mtimeNs;
}
function cloneValue(v) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(cloneValue);
  const proto = Object.getPrototypeOf(v);
  if (proto === Object.prototype || proto === null) {
    const out = proto === null ? Object.create(null) : {};
    for (const [k, x] of Object.entries(v)) out[k] = cloneValue(x);
    return out;
  }
  return v;
}
function makeHeldState(stateFile) {
  let mem = null;
  let lastStat = null;
  let heldLines = [];
  const freezeMark = (obj) => {
    Object.defineProperty(obj, '_frozenForRead', { value: true, enumerable: false });
    return obj;
  };
  const syncFromDisk = () => {
    if (mem === null) {
      const text = fs.readFileSync(stateFile, 'utf8');
      lastStat = statSig(stateFile);
      mem = freezeMark(JSON.parse(text));
      heldLines = [];
      return mem;
    }
    const now = statSig(stateFile);
    if (!sameStat(now, lastStat)) {
      if (heldLines.length > 0) {
        throw new Error(`the fake graph state file changed from outside while ${heldLines.length} held read log ${heldLines.length === 1 ? 'line was' : 'lines were'} in memory (${stateFile})`);
      }
      const text = fs.readFileSync(stateFile, 'utf8');
      lastStat = statSig(stateFile);
      mem = freezeMark(JSON.parse(text));
      heldLines = [];
    }
    return mem;
  };
  const writeAndCache = (nextState) => {
    const text = JSON.stringify(nextState);
    fs.writeFileSync(stateFile, text);
    lastStat = statSig(stateFile);
    mem = freezeMark(JSON.parse(text));
    heldLines = [];
  };
  const flush = () => {
    if (!heldLines.length) return;
    const now = statSig(stateFile);
    if (!sameStat(now, lastStat)) {
      throw new Error(`the fake graph state file changed from outside while ${heldLines.length} held read log ${heldLines.length === 1 ? 'line was' : 'lines were'} in memory (${stateFile})`);
    }
    writeAndCache({ ...mem, log: [...(mem.log || []), ...heldLines] });
  };
  return {
    syncFromDisk,
    writeAndCache,
    flush,
    snapshotWithHeld: () => copy({ ...syncFromDisk(), log: [...(mem.log || []), ...heldLines] }),
    holdLine: (entry) => heldLines.push(entry),
    mem: () => mem,
    heldCount: () => heldLines.length,
  };
}

module.exports = { cloneValue, makeHeldState };
