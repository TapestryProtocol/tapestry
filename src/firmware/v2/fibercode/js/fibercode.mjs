// Fibercode v1 in JavaScript: strict reader, writer and hash, matching tools/fibercode.py.
// Node 18+ (uses node:crypto for SHA-256).
import { createHash } from 'node:crypto'

export const HEADER = 'fibercode 1'
export const TEXT_HEADER = 'fibercode-text 1'
export const WEFT_FIRST = 100000
export const BLOCK = 100000
export const blockOf = n => Math.floor(n / BLOCK)
const WEFT_NAME = /^[a-z][a-z0-9-]{0,62}$/
const HASH = /^[0-9a-f]{64}$/
const PLAIN = /^(0|[1-9][0-9]{0,15})$/
const DEPTH = 100 // how deep contents may nest

export class FibercodeError extends Error {}

// RFC 8785 for the values v1 allows: objects, arrays, strings, integers, booleans, null.
export function canon (v, depth = 0) {
  if (v !== null && typeof v === 'object' && depth === DEPTH) throw new FibercodeError(`fibercode v1 contents may not nest past ${DEPTH} deep`)
  if (typeof v === 'number') {
    if (!Number.isInteger(v)) throw new FibercodeError('fibercode v1 contents may not hold floats')
    if (!Number.isSafeInteger(v)) throw new FibercodeError(`fibercode v1 contents may not hold integers past ${Number.MAX_SAFE_INTEGER}`)
    return String(v)
  }
  if (typeof v === 'string' && /\p{Surrogate}/u.test(v)) throw new FibercodeError('a string holds half a surrogate pair')
  if (v === null || typeof v !== 'object') return JSON.stringify(v)
  if (Array.isArray(v)) return '[' + v.map(x => canon(x, depth + 1)).join(',') + ']'
  const keys = Object.keys(v).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  return '{' + keys.map(k => canon(k) + ':' + canon(v[k], depth + 1)).join(',') + '}'
}

export const sha256 = text => createHash('sha256').update(text, 'utf8').digest('hex')

// The number a file spells, or null: no leading zero, and nothing JavaScript would round.
const plainInt = text => (PLAIN.test(text) && Number.isSafeInteger(Number(text)) ? Number(text) : null)

function plainTriple (text, i) {
  const t = text.split(' ').map(plainInt)
  if (t.length !== 3 || t.includes(null)) throw new FibercodeError(`line ${i}: a triple is three plain integers`)
  return t
}

// Is mark or triple x after y? Retired marks run node numbers first, then triples.
function after (x, y) {
  if (Array.isArray(x) !== Array.isArray(y)) return Array.isArray(x)
  if (!Array.isArray(x)) return x > y
  const i = x.findIndex((v, j) => v !== y[j])
  return i >= 0 && x[i] > y[i]
}

function plainContents (body, i) {
  let contents
  try { contents = JSON.parse(body) } catch (e) { throw new FibercodeError(`line ${i}: contents are not JSON`) }
  if (contents === null || typeof contents !== 'object' || Array.isArray(contents) || canon(contents) !== body) throw new FibercodeError(`line ${i}: contents are not a canonical JSON object`)
  return contents
}

// Returns { weft, nodes, triples }: weft is null for a .warp, else
// { name, version, warp, beneath: [[name, leastVersion]], retired: [number or [a, b, c]], text: sha256 or null };
// retired nodes and triples are in `nodes` and `triples` like any other;
// nodes is a Map number -> contents; triples an array of [a, b, c].
export function readAny (text) {
  if (text.includes('\r')) throw new FibercodeError('CR found; lines end with LF only')
  if (!text.endsWith('\n')) throw new FibercodeError('file must end with a newline')
  const lines = text.slice(0, -1).split('\n')
  if (lines[0] !== HEADER) throw new FibercodeError(`line 1 must be ${HEADER}`)
  let weft = null
  let first = 2
  if (lines.length > 1 && lines[1].startsWith('weft ')) {
    if (lines.length < 3 || !lines[2].startsWith('warp ')) throw new FibercodeError('line 3 of a weft must be: warp <sha256>')
    const head = lines[1].split(' '); const warp = lines[2].slice(5)
    if (head.length !== 3 || !WEFT_NAME.test(head[1]) || !plainInt(head[2])) throw new FibercodeError('line 2 of a weft must be: weft <name> <version from 1>')
    if (!HASH.test(warp)) throw new FibercodeError('bad warp hash')
    const name = head[1]; const version = Number(head[2])
    const beneath = []
    first = 4
    while (lines.length >= first && lines[first - 1].startsWith('on ')) {
      const p = lines[first - 1].split(' ')
      if (p.length !== 3 || !WEFT_NAME.test(p[1]) || !plainInt(p[2]) || p[1] === name) throw new FibercodeError(`line ${first}: expected on <weft name> <least version>`)
      const prev = beneath[beneath.length - 1]
      if (prev && p[1] <= prev[0]) throw new FibercodeError(`line ${first}: 'on' lines out of order or repeated`)
      beneath.push([p[1], Number(p[2])])
      first++
    }
    let told = null
    if (lines.length >= first && lines[first - 1].startsWith('text ')) {
      told = lines[first - 1].slice(5)
      if (!HASH.test(told)) throw new FibercodeError(`line ${first}: bad text hash`)
      first++
    }
    weft = { name, version, warp, beneath, retired: [], text: told }
  }
  const nodes = new Map()
  const triples = []
  let phase = 'n'
  let stated = null
  let last = null
  let minNode = null
  for (let i = first; i <= lines.length; i++) {
    const line = lines[i - 1]
    const sp = line.indexOf(' ')
    const kind = sp < 0 ? line : line.slice(0, sp)
    const rest = sp < 0 ? '' : line.slice(sp + 1)
    if (kind === 'n') {
      if (phase !== 'n') throw new FibercodeError(`line ${i}: node after triples`)
      const sp2 = rest.indexOf(' ')
      const num = rest.slice(0, sp2); const body = rest.slice(sp2 + 1)
      const n = plainInt(num)
      if (n === null) throw new FibercodeError(`line ${i}: bad node number ${num.slice(0, 20)}`)
      if (weft && n < WEFT_FIRST) throw new FibercodeError(`line ${i}: a weft numbers its own nodes from ${WEFT_FIRST}`)
      if (weft && minNode !== null && blockOf(n) !== blockOf(minNode)) throw new FibercodeError(`line ${i}: a weft's own nodes all sit in one block of ${BLOCK}`)
      if (last !== null && n <= last) throw new FibercodeError(`line ${i}: node ${n} out of order or repeated`)
      nodes.set(n, plainContents(body, i))
      last = n
      if (minNode === null) minNode = n
    } else if (kind === 't') {
      if (phase === 'r') throw new FibercodeError(`line ${i}: triple after retired marks`)
      phase = 't'
      const t = plainTriple(rest, i)
      const prev = triples[triples.length - 1]
      if (prev && !after(t, prev)) throw new FibercodeError(`line ${i}: triple out of order or repeated`)
      triples.push(t)
    } else if (kind === 'r' && weft) {
      phase = 'r'
      stated ||= new Set(triples.map(String))
      const x = rest.includes(' ') ? plainTriple(rest, i) : plainInt(rest)
      if (!(Array.isArray(x) ? stated.has(String(x)) : nodes.has(x))) throw new FibercodeError(`line ${i}: ${rest} isn't one of this weft's own nodes or triples`)
      const prev = weft.retired[weft.retired.length - 1]
      if (prev !== undefined && !after(x, prev)) throw new FibercodeError(`line ${i}: retired mark out of order or repeated`)
      weft.retired.push(x)
    } else {
      throw new FibercodeError(`line ${i}: unknown line kind ${kind}`)
    }
  }
  return { weft, nodes, triples }
}

export function read (text) {
  const r = readAny(text)
  if (r.weft) throw new FibercodeError('this is a .weft, not a .warp')
  return r
}

// Strict parse of a .text file: { name, nodes, triples }, where name is its weft's, nodes a Map
// number -> contents, and triples an array of [[a, b, c], contents].
export function readText (text) {
  if (text.includes('\r') || !text.endsWith('\n')) throw new FibercodeError('lines end with LF only, the last one too')
  const lines = text.slice(0, -1).split('\n')
  if (lines[0] !== TEXT_HEADER) throw new FibercodeError(`line 1 must be ${TEXT_HEADER}`)
  const name = lines.length > 1 && lines[1].startsWith('of ') ? lines[1].slice(3) : ''
  if (!WEFT_NAME.test(name)) throw new FibercodeError('line 2 must be: of <weft name>')
  const nodes = new Map()
  const triples = []
  let last
  for (let i = 3; i <= lines.length; i++) {
    const m = /^(?:n ([^ ]+)|t ([^ ]+ [^ ]+ [^ ]+)) (.*)$/s.exec(lines[i - 1])
    if (!m) throw new FibercodeError(`line ${i}: expected n <number> <contents> or t <a> <b> <c> <contents>`)
    const x = m[1] ? plainInt(m[1]) : plainTriple(m[2], i)
    if (x === null) throw new FibercodeError(`line ${i}: bad node number ${m[1].slice(0, 20)}`)
    if (last !== undefined && !after(x, last)) throw new FibercodeError(`line ${i}: ${m[1] || m[2]} out of order or repeated`)
    const contents = plainContents(m[3], i)
    if (!Object.keys(contents).length) throw new FibercodeError(`line ${i}: an entry with nothing in it`)
    if (m[1]) nodes.set(x, contents)
    else triples.push([x, contents])
    last = x
  }
  return { name, nodes, triples }
}

// Problems that stop `text` being the text of this weft, an empty array when it is: see
// check_text in tools/fibercode.py.
export function checkText (weftText, text) {
  const { weft, nodes, triples } = readAny(weftText)
  const told = readText(text)
  if (!weft) return ['a .warp has no text']
  const out = []
  if (weft.text !== sha256(text)) out.push(`weft ${weft.name} names ${weft.text ? `the text ${weft.text.slice(0, 12)}…` : 'no text'}, and this one is ${sha256(text).slice(0, 12)}…`)
  if (told.name !== weft.name) out.push(`this is the text of ${told.name}, not of ${weft.name}`)
  const own = new Set(triples.map(String))
  const stray = [...[...told.nodes.keys()].filter(n => !nodes.has(n)), ...told.triples.map(([t]) => t).filter(t => !own.has(String(t)))]
  if (stray.length) out.push(`${stray.length} entries for what isn't a node or triple of ${weft.name}, e.g. ${stray.slice(0, 3).map(x => String(x).replaceAll(',', ' ')).join(', ')}`)
  return out
}
