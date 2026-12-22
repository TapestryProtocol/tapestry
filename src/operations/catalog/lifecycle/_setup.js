'use strict';
/**
 * The first install, step by step: what lifecycle setup-status and install-setup share.
 *
 *   sources()              where the files are, from the environment: { warp: url or null, wefts: [{ name, url }], packs:
 *                          [the same], texts: [the same] }. A list's entries are in the order they are loaded
 *   current()              the install running in this process, or the last one: { step, pack, phase, percent, running,
 *                          error, code, startedAt, finishedAt }, or null. A restart forgets it: what is installed is read
 *                          from the graph
 *   install({ step, pack, caller })  runs one step to its end → { step, pack, installed: [weft names], nodes, triples }
 *   installWefts(files, texts, caller, load)  its wefts: every file and its text file downloaded and judged, then each given to load
 *   missing(list, loaded)  the entries of a list whose weft isn't in the graph
 *   textUrl(file, texts)   the address of a weft's text file
 *   leftOut(list)          the wefts the app carries that a foundation of several files names no file for, which the
 *                          server's log tells: it is installed all the same, since a graph may do without some. None
 *                          for a list that names none of them, which is taken as one combined file
 *   REFUSALS               what install can refuse with, for the declaration
 *
 * The environment, each file an address the server can GET:
 *   TAPESTRY_SETUP_WARP    the .warp
 *   TAPESTRY_SETUP_WEFTS   the bottom layers, as name=address, separated by commas, each after those it sits on. One
 *                          entry when they are one file, several when they are several
 *   TAPESTRY_SETUP_PACKS   the optional knowledge packs, written the same way
 *   TAPESTRY_SETUP_TEXTS   where the text file of a weft is, its descriptions and schemas, written the same way. Only for one
 *                          that isn't beside its weft: by itself, https://host/dogs.weft?x has it at https://host/dogs.text?x
 *
 * A weft names its text file by hash in its header, so whether there is one to fetch is read from the weft. The two are
 * loaded together, and load-weft refuses a text file that isn't the one named.
 *
 * No address is ever in an answer, an error or the server's log, since one may be unlisted: a failed download says which
 * file by its name. The warp must be the one this app is built for (firmware/v2/fibercode.js holds its sha256). So
 * must a weft the app carries, in the version it carries: a hosted one is changed by giving it a higher version. Any other
 * weft is judged by load-weft alone. Every file of a step
 * is downloaded and read before the first is loaded, and a step that failed halfway goes on from what is missing.
 */

const { refusal } = require('../../refusal');
const S = require('./_seedWarp');
const X = require('./_weft');

const R = (code, status, when) => Object.freeze({ code, status, when });
const NOT_CONFIGURED = R('not-configured', 409, "The instance's environment names no file for this step");
const OUT_OF_ORDER = R('out-of-order', 409, 'An earlier step is not installed yet');
const INSTALLING = R('installing', 409, 'A step of the setup is being installed already');
const DOWNLOAD_FAILED = R('download-failed', 424, 'A file could not be downloaded');
const WRONG_FILE = R('wrong-file', 409, 'A downloaded file is not the one its entry names, or not the firmware this app is built for');
const UNKNOWN_PACK = R('unknown-pack', 404, "No knowledge pack of that name is in the instance's environment");
const own = [NOT_CONFIGURED, OUT_OF_ORDER, INSTALLING, DOWNLOAD_FAILED, WRONG_FILE, UNKNOWN_PACK, S.NOT_V2, S.NOT_EMPTY];
const REFUSALS = Object.freeze([...own, ...X.REFUSALS]);

const TIMEOUT_MS = 120000;
const NAME = /^[a-z][a-z0-9-]*$/;

function listOf(variable) {
  const out = [];
  for (const entry of String(process.env[variable] || '').split(',').map((s) => s.trim()).filter(Boolean)) {
    const at = entry.indexOf('=');
    const name = entry.slice(0, at).trim();
    const url = entry.slice(at + 1).trim();
    if (at < 1 || !NAME.test(name) || !/^https?:\/\//.test(url)) { console.warn(`[setup] ${variable}: left out an entry that isn't name=address`); continue; }
    out.push(Object.freeze({ name, url }));
  }
  return out;
}

function sources() {
  const warp = String(process.env.TAPESTRY_SETUP_WARP || '').trim();
  return { warp: /^https?:\/\//.test(warp) ? warp : null, wefts: listOf('TAPESTRY_SETUP_WEFTS'), packs: listOf('TAPESTRY_SETUP_PACKS'), texts: listOf('TAPESTRY_SETUP_TEXTS') };
}

const missing = (list, loaded) => list.filter((f) => !loaded.some((w) => w.name === f.name));

function textUrl({ name, url }, texts) {
  const told = texts.find((t) => t.name === name);
  if (told) return told.url;
  const at = new URL(url);
  at.pathname = `${at.pathname.replace(/\.weft$/, '')}.text`;
  return at.href;
}

function leftOut(list) {
  const names = require('../../../firmware/v2/fibercode').WEFTS.map((w) => require('path').basename(w.file, '.weft'));
  const lacking = names.filter((n) => !list.some((f) => f.name === n));
  return lacking.length === names.length ? [] : lacking;
}

let job = null;
const current = () => (job ? { ...job } : null);

// How much of the bar each part takes. Nearly all of a load's time goes on building the nodes' JSON, after the write.
const DOWNLOADED = 10;
const PART = { check: [0, 0.02], write: [0.02, 0.1], cache: [0.1, 1] };

/** Move the bar, which never goes back. */
function tell(phase, percent) {
  if (!job) return;
  job.phase = phase;
  job.percent = Math.max(job.percent, Math.min(99, Math.floor(percent)));
}

/** One file's text. onPart(0 to 1) follows its bytes when the host says how many there are. */
async function download({ name, url }, onPart) {
  const failed = (why, log) => {
    console.error(`[setup] downloading ${name} failed: ${String(log || why).split(url).join('its address').split(new URL(url).host).join('its host')}`);
    return refusal(DOWNLOAD_FAILED.code, `The ${name} file couldn't be downloaded: ${why}. Nothing was installed from it.`);
  };
  let res;
  const chunks = [];
  let size = 0;
  try {
    res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok || !res.body) throw failed(`its host answered ${res.status}`);
    const total = Number(res.headers.get('content-length')) || 0;
    for await (const chunk of res.body) {
      size += chunk.length;
      if (size > X.MAX_BYTES) throw failed('it is larger than a file of this kind may be');
      chunks.push(Buffer.from(chunk));
      if (total) onPart(Math.min(1, size / total));
    }
  } catch (err) {
    if (err && err.code === DOWNLOAD_FAILED.code) throw err;
    const late = err && err.name === 'TimeoutError';
    throw failed(late ? 'its host took too long' : "its host didn't answer", (err && err.cause && err.cause.message) || (err && err.message));
  }
  onPart(1);
  return X.textOf([Buffer.concat(chunks)]);
}

async function downloadAll(files) {
  const texts = [];
  for (const [i, f] of files.entries()) texts.push(await download(f, (part) => tell('download', (DOWNLOADED * (i + part)) / files.length)));
  return texts;
}

/** The part of the bar for one file of a step, from `from` to `to`, as the onStep its load is given. */
const stepOf = (from, to) => (phase, done, total) => {
  const [a, b] = PART[phase];
  tell(phase, from + (to - from) * (a + (b - a) * (total ? done / total : 1)));
};

async function installWarp(url, caller) {
  const fibercode = require('../../../firmware/v2/fibercode');
  const [text] = await downloadAll([{ name: 'firmware', url }]);
  const sha256 = fibercode.sha256(text);
  if (sha256 !== fibercode.WARP.sha256) {
    console.error(`[setup] the firmware file has sha256 ${sha256}, and this app is built for ${fibercode.WARP.sha256}`);
    throw refusal(WRONG_FILE.code, "The firmware file isn't the version this app is built for. Nothing was installed.");
  }
  const warp = { text, sha256, ...(await fibercode.read(text)) };
  const woven = { warp, wefts: [], ...(await fibercode.weave(text, [])) };
  const { target } = await S.seed({ woven, caller, operation: 'lifecycle install-setup', onStep: stepOf(DOWNLOADED, 100) });
  return { installed: [], nodes: target.nodes.length, triples: target.links.length };
}

/** One file into the graph, its text file after it: lifecycle load-weft, as the caller. */
const loadOne = (body, { caller, onStep }) => require('./load-weft').run({}, { caller, body: [Buffer.from(body)], onStep });

async function installWefts(files, texts, caller, load = loadOne) {
  const fibercode = require('../../../firmware/v2/fibercode');
  const wefts = await downloadAll(files);
  const { wefts: carried } = await fibercode.load();
  const sizes = [];
  const bodies = [];
  for (const [i, text] of wefts.entries()) {
    let read;
    try { read = await fibercode.read(text); } catch (err) {
      if (!(await fibercode.isFibercodeError(err))) throw err;
      throw refusal(WRONG_FILE.code, `The ${files[i].name} file isn't a .weft: ${err.message}. Nothing was installed.`);
    }
    if (!read.weft || read.weft.name !== files[i].name) throw refusal(WRONG_FILE.code, `The file for ${files[i].name} holds ${read.weft ? `the weft ${read.weft.name}` : 'a .warp'}. Nothing was installed.`);
    if (fibercode.isDraft(read)) throw refusal(WRONG_FILE.code, `The ${files[i].name} file is an old draft, from before json, wot and neo4j were split off it. Nothing was installed.`);
    const ours = carried.find((w) => w.weft.name === read.weft.name);
    if (ours && read.weft.version <= ours.weft.version && fibercode.sha256(text) !== ours.sha256) {
      console.error(`[setup] ${files[i].name} ${read.weft.version} has sha256 ${fibercode.sha256(text)}, and this app carries ${ours.weft.version} as ${ours.sha256}`);
      throw refusal(WRONG_FILE.code, `The ${files[i].name} file says it is version ${read.weft.version}, and isn't the ${files[i].name} ${ours.weft.version} this app is built for. A changed one takes a higher version. Nothing was installed.`);
    }
    const told = read.weft.text ? await download({ name: `${files[i].name} text`, url: textUrl(files[i], texts) }, () => {}) : '';
    if (told && fibercode.sha256(told) !== read.weft.text) throw refusal(WRONG_FILE.code, `The text file for ${files[i].name} isn't the one its weft names: it was changed, or is another version's. Nothing was installed.`);
    bodies.push(text + told);
    sizes.push(read.nodes.size + 20); // a small weft's check and write take a while too
  }
  const whole = sizes.reduce((sum, n) => sum + n, 0);
  const out = { installed: [], nodes: 0, triples: 0 };
  let from = DOWNLOADED;
  for (const [i, body] of bodies.entries()) {
    const to = from + ((100 - DOWNLOADED) * sizes[i]) / whole;
    const got = await load(body, { caller, onStep: stepOf(from, to) });
    out.installed.push(got.weft.name);
    out.nodes += got.nodes;
    out.triples += got.triples;
    from = to;
  }
  return out;
}

async function start({ step, pack, caller }) {
  const W = require('./_warp');
  const graph = require('../../graph');
  const from = sources();
  const read = (cypher, params) => graph.read(cypher, params);
  const none = () => refusal(NOT_CONFIGURED.code, "This instance hasn't been told where the files for this step are. Nothing was installed.");
  if (step === 'firmware') {
    if (!from.warp) throw none();
    return installWarp(from.warp, caller);
  }
  if (!(await W.warpOf(read))) throw refusal(OUT_OF_ORDER.code, 'Install the firmware first. Nothing was installed.');
  if (!from.wefts.length) throw none();
  const loaded = await W.loadedWefts(read);
  const lacking = leftOut(from.wefts);
  if (step === 'foundation' && lacking.length) console.warn(`[setup] TAPESTRY_SETUP_WEFTS names no ${lacking.join(', ')}: the foundation is installed without ${lacking.length === 1 ? 'it' : 'them'}`);
  const base = missing(from.wefts, loaded);
  if (step === 'foundation') return installWefts(base, from.texts, caller);
  if (base.length) throw refusal(OUT_OF_ORDER.code, 'Install the foundation first. Nothing was installed.');
  const wanted = from.packs.find((p) => p.name === pack);
  if (!wanted) throw refusal(UNKNOWN_PACK.code, `This instance has no knowledge pack named ${pack || 'nothing'}. Nothing was installed.`);
  return installWefts(missing([wanted], loaded), from.texts, caller);
}

async function install({ step, pack = null, caller }) {
  if (!require('../../../lib/installedFirmware').isV2()) throw refusal(S.NOT_V2.code, 'This instance runs firmware v1: TAPESTRY_FIRMWARE is not v2. Nothing changed.');
  if (job && job.running) throw refusal(INSTALLING.code, 'Another step is being installed. Wait for it to finish.');
  job = { step, pack, phase: 'download', percent: 0, running: true, error: null, code: null, startedAt: new Date().toISOString(), finishedAt: null };
  try {
    const done = await start({ step, pack, caller });
    job.percent = 100;
    return { step, pack, ...done };
  } catch (err) {
    job.error = (err && err.message) || String(err);
    job.code = (err && err.code) || 'failed';
    throw err;
  } finally {
    job.running = false;
    job.finishedAt = new Date().toISOString();
  }
}

module.exports = { REFUSALS, sources, textUrl, missing, leftOut, current, install, installWefts };
