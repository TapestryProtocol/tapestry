// Fibercode v1 in JavaScript: strict reader, writer and hash, matching tools/fibercode.py.
// Node 18+ (uses node:crypto for SHA-256).
import { createHash } from 'node:crypto'

export const HEADER = 'fibercode 1'
export const WEFT_FIRST = 100000
export const BLOCK = 100000
export const blockOf = n => Math.floor(n / BLOCK)
const WEFT_NAME = /^[a-z][a-z0-9-]{0,62}$/
const HASH = /^[0-9a-f]{64}$/
const PLAIN = /^(0|[1-9][0-9]*)$/
const PLAIN_POS = /^[1-9][0-9]*$/

export class FibercodeError extends Error {}

// RFC 8785 for the values v1 allows: objects, arrays, strings, integers, booleans, null.
export function canon (v) {
  if (typeof v === 'number') {
    if (!Number.isInteger(v)) throw new FibercodeError('fibercode v1 node contents may not hold floats')
    return String(v)
  }
  if (v === null || typeof v !== 'object') return JSON.stringify(v)
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']'
  const keys = Object.keys(v).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  return '{' + keys.map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}'
}

export const sha256 = text => createHash('sha256').update(text, 'utf8').digest('hex')

// Returns { weft, nodes, triples }: weft is null for a .warp, else
// { name, version, warp, beneath: [[name, leastVersion]] };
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
    if (head.length !== 3 || !WEFT_NAME.test(head[1]) || !PLAIN_POS.test(head[2])) throw new FibercodeError('line 2 of a weft must be: weft <name> <version from 1>')
    if (!HASH.test(warp)) throw new FibercodeError('bad warp hash')
    const name = head[1]; const version = Number(head[2])
    const beneath = []
    first = 4
    while (lines.length >= first && lines[first - 1].startsWith('on ')) {
      const p = lines[first - 1].split(' ')
      if (p.length !== 3 || !WEFT_NAME.test(p[1]) || !PLAIN_POS.test(p[2]) || p[1] === name) throw new FibercodeError(`line ${first}: expected on <weft name> <least version>`)
      const prev = beneath[beneath.length - 1]
      if (prev && p[1] <= prev[0]) throw new FibercodeError(`line ${first}: 'on' lines out of order or repeated`)
      beneath.push([p[1], Number(p[2])])
      first++
    }
    weft = { name, version, warp, beneath }
  }
  const nodes = new Map()
  const triples = []
  let phase = 'n'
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
      if (!PLAIN.test(num)) throw new FibercodeError(`line ${i}: bad node number ${num}`)
      const n = Number(num)
      if (weft && n < WEFT_FIRST) throw new FibercodeError(`line ${i}: a weft numbers its own nodes from ${WEFT_FIRST}`)
      if (weft && minNode !== null && blockOf(n) !== blockOf(minNode)) throw new FibercodeError(`line ${i}: a weft's own nodes all sit in one block of ${BLOCK}`)
      if (last !== null && n <= last) throw new FibercodeError(`line ${i}: node ${n} out of order or repeated`)
      let contents
      try { contents = JSON.parse(body) } catch (e) { throw new FibercodeError(`line ${i}: contents are not JSON`) }
      if (contents === null || typeof contents !== 'object' || Array.isArray(contents) || canon(contents) !== body) throw new FibercodeError(`line ${i}: contents are not a canonical JSON object`)
      nodes.set(n, contents)
      last = n
      if (minNode === null) minNode = n
    } else if (kind === 't') {
      phase = 't'
      const p = rest.split(' ')
      if (p.length !== 3 || !p.every(x => PLAIN.test(x))) throw new FibercodeError(`line ${i}: a triple is three plain integers`)
      const t = p.map(Number)
      const prev = triples[triples.length - 1]
      if (prev && !(t[0] > prev[0] || (t[0] === prev[0] && (t[1] > prev[1] || (t[1] === prev[1] && t[2] > prev[2]))))) throw new FibercodeError(`line ${i}: triple out of order or repeated`)
      triples.push(t)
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
