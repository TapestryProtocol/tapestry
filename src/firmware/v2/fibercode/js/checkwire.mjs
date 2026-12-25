// The check wire in JavaScript: the same Datalog language and semantics as ../checkwire.py,
// reading the same rules.dl. No dependencies; Node 18+ or any modern browser.
//
//   import { check } from './checkwire.mjs'
//   check(nodes, triples, rulesSource, { consts })  ->  [[rule, node], ...] sorted
//
// nodes: iterable of node keys (numbers or strings). triples: iterable of [a, b, c].
// consts (optional): { name: key } overrides #const values, so an app can bind the rules'
// names (concept, HAS_ELEMENT, ...) to its own keys without editing rules.dl.

const TOKEN = /\s*(?:(:-)|(!=)|([(),.=])|(\d+)|([A-Za-z_][A-Za-z0-9_]*)|(#const))/y

export class DatalogError extends Error {}

const isVar = t => typeof t === 'string' && t[0] === '\u0000'
const varName = t => '\u0000' + t   // variables are tagged so string node keys can't look like one

function tokenize (src) {
  src = src.replace(/\/\/[^\n]*/g, '')
  const out = []
  let i = 0
  while (i < src.length) {
    if (src.slice(i).trim() === '') break
    TOKEN.lastIndex = i
    const m = TOKEN.exec(src)
    if (!m || TOKEN.lastIndex === i) throw new DatalogError(`can't read near ${JSON.stringify(src.slice(i, i + 30))}`)
    i = TOKEN.lastIndex
    out.push(m.slice(1).find(g => g !== undefined))
  }
  return out
}

export function parse (src, overrides = {}) {
  const toks = tokenize(src)
  let p = 0
  let anon = 0
  const consts = {}
  const rules = []
  const peek = () => toks[p]
  const take = expect => {
    const t = toks[p++]
    if (expect !== undefined && t !== expect) throw new DatalogError(`expected ${expect}, found ${t}`)
    return t
  }
  const term = () => {
    const t = take()
    if (Object.hasOwn(consts, t)) return consts[t]
    if (/^\d+$/.test(t)) return Number(t)
    if (t === '_') return varName('_' + (++anon))
    if (/^[A-Z_]/.test(t)) return varName(t)
    return t
  }
  const atom = () => {
    const name = take()
    const args = []
    if (peek() === '(') {
      take('(')
      args.push(term())
      while (peek() === ',') { take(','); args.push(term()) }
      take(')')
    }
    return [name, args]
  }
  const literal = () => {
    if (peek() === 'not') { take(); return ['not', ...atom()] }
    if (toks[p + 1] === '=' || toks[p + 1] === '!=') { const a = term(); const op = take(); const b = term(); return [op, a, b] }
    return ['pos', ...atom()]
  }
  while (peek() !== undefined) {
    if (peek() === '#const') {
      take(); const name = take(); take('='); const val = take(); take('.')
      if (!/^\d+$/.test(val)) throw new DatalogError(`#const ${name} must be a number`)
      consts[name] = Object.hasOwn(overrides, name) ? overrides[name] : Number(val)
      continue
    }
    const head = atom()
    const body = []
    if (peek() === ':-') {
      take()
      body.push(literal())
      while (peek() === ',') { take(','); body.push(literal()) }
    }
    take('.')
    rules.push([head, orderBody(head, body)])
  }
  return { consts, rules }
}

function orderBody (head, body) {
  const pos = body.filter(l => l[0] === 'pos')
  const tests = body.filter(l => l[0] !== 'pos')
  const bound = new Set(pos.flatMap(l => l[2].filter(isVar)))
  const named = t => isVar(t) && !t.startsWith('\u0000_')
  for (const l of tests) {
    const args = l[0] === 'not' ? l[2] : l.slice(1)
    if (!args.filter(named).every(v => bound.has(v))) throw new DatalogError(`unsafe rule: ${head[0]}`)
  }
  if (!head[1].filter(isVar).every(v => bound.has(v))) throw new DatalogError(`unsafe head: ${head[0]}`)
  return [...pos, ...tests]
}

function strata (rules) {
  const heads = new Set(rules.map(([h]) => h[0]))
  const deps = new Map([...heads].map(h => [h, []]))
  for (const [h, body] of rules) {
    for (const l of body) if ((l[0] === 'pos' || l[0] === 'not') && heads.has(l[1])) deps.get(h[0]).push([l[1], l[0] === 'not'])
  }
  const level = new Map([...heads].map(h => [h, 0]))
  let settled = false
  for (let k = 0; k <= heads.size; k++) {
    let changed = false
    for (const r of heads) {
      for (const [d, neg] of deps.get(r)) {
        const need = level.get(d) + (neg ? 1 : 0)
        if (need > level.get(r)) { level.set(r, need); changed = true }
      }
    }
    if (!changed) { settled = true; break }
  }
  if (!settled || [...level.values()].some(v => v > heads.size)) throw new DatalogError("negation through recursion: the rules can't be stratified")
  const out = new Map()
  for (const r of rules) {
    const lv = level.get(r[0][0])
    if (!out.has(lv)) out.set(lv, [])
    out.get(lv).push(r)
  }
  return [...out.keys()].sort((a, b) => a - b).map(k => out.get(k))
}

const keyOf = f => JSON.stringify(f)

// A relation's facts, with an index per argument position (value -> facts), kept up to date as
// facts are added, so a lookup with any bound argument doesn't scan the whole relation.
class Rel {
  constructor () { this.rows = new Map(); this.index = [] }
  add (f) {
    const k = keyOf(f)
    if (this.rows.has(k)) return false
    this.rows.set(k, f)
    f.forEach((v, i) => {
      if (!this.index[i]) this.index[i] = new Map()
      const m = this.index[i]
      if (!m.has(v)) m.set(v, [])
      m.get(v).push(f)
    })
    return true
  }
  has (f) { return this.rows.has(keyOf(f)) }
  candidates (args, env) {
    let best = null
    args.forEach((a, i) => {
      const v = isVar(a) ? env[a] : a
      if (v === undefined) return
      const rows = (this.index[i] && this.index[i].get(v)) || []
      if (best === null || rows.length < best.length) best = rows
    })
    return best === null ? [...this.rows.values()] : best
  }
  * [Symbol.iterator] () { yield * this.rows.values() }
}

function unify (args, fact, env) {
  if (args.length !== fact.length) return null
  const e = { ...env }
  for (let i = 0; i < args.length; i++) {
    const a = args[i]; const v = fact[i]
    if (isVar(a)) {
      if (Object.hasOwn(e, a)) { if (e[a] !== v) return null } else e[a] = v
    } else if (a !== v) return null
  }
  return e
}

function * solve (body, db, env = {}, i = 0) {
  if (i === body.length) { yield env; return }
  const l = body[i]
  if (l[0] === 'pos') {
    const r = db.get(l[1])
    for (const f of r ? r.candidates(l[2], env) : []) { const e = unify(l[2], f, env); if (e) yield * solve(body, db, e, i + 1) }
  } else if (l[0] === 'not') {
    let any = false
    const r = db.get(l[1])
    for (const f of r ? r.candidates(l[2], env) : []) if (unify(l[2], f, env)) { any = true; break }
    if (!any) yield * solve(body, db, env, i + 1)
  } else {
    const [op, a, b] = l
    const va = isVar(a) ? env[a] : a
    const vb = isVar(b) ? env[b] : b
    if ((va === vb) === (op === '=')) yield * solve(body, db, env, i + 1)
  }
}

export function run (rules, facts) {
  const db = new Map()
  const rel = name => { if (!db.has(name)) db.set(name, new Rel()); return db.get(name) }
  for (const [name, rows] of Object.entries(facts)) for (const f of rows) rel(name).add(f)
  for (const stratum of strata(rules)) {
    for (;;) {
      const fresh = []
      for (const [[name, args], body] of stratum) {
        for (const env of solve(body, db)) {
          const f = args.map(a => isVar(a) ? env[a] : a)
          if (!rel(name).has(f)) fresh.push([name, f])
        }
      }
      if (!fresh.length) break
      for (const [name, f] of fresh) rel(name).add(f)
    }
  }
  return db
}

export function check (nodes, triples, rulesSource, { consts = {} } = {}) {
  const { rules } = parse(rulesSource, consts)
  const db = run(rules, { node: [...nodes].map(n => [n]), triple: [...triples].map(t => [...t]) })
  return [...(db.get('finding') || [])].sort((x, y) => {
    const a = x.map(String); const b = y.map(String)
    return a < b ? -1 : a > b ? 1 : 0
  })
}
