// Weave a warp and its wefts into the whole concept graph, matching tools/weave.py: warp nodes
// keep their numbers, a weft's own nodes are named `name#number`, a stratum beneath must be woven
// at its least version or later, and no two wefts along a stratum may share a number block. What a
// weft marks retired is left out, except a retired node that another weft still names.
import { read, readAny, sha256, blockOf, WEFT_FIRST, FibercodeError } from './fibercode.mjs'

// Which retired nodes stay, and who names them: see still_named in tools/weave.py.
function stillNamed (retired, stated) {
  const hangs = []
  for (const [name, t] of stated) {
    const ks = new Set(t.filter(k => retired.has(k)))
    if (ks.size) hangs.push({ name, ks: [...ks], own: [...ks].filter(k => k.startsWith(name + '#')) })
  }
  const stays = new Set()
  const found = hangs.filter(h => !h.own.length).flatMap(h => h.ks)
  const ties = new Map() // a retired node -> the triples of its own weft that name it
  for (const h of hangs) {
    for (const k of h.own) {
      if (!ties.has(k)) ties.set(k, [])
      ties.get(k).push(h.ks)
    }
  }
  while (found.length) {
    const k = found.pop()
    if (stays.has(k)) continue
    stays.add(k)
    for (const ks of ties.get(k) || []) for (const x of ks) if (!stays.has(x)) found.push(x)
  }
  const named = new Map()
  for (const h of hangs) if (h.ks.every(k => stays.has(k))) for (const k of h.ks) if (!h.own.includes(k)) named.set(JSON.stringify([k, h.name]), [k, h.name])
  return { stays, named: [...named.values()].sort((a, b) => (String(a) < String(b) ? -1 : 1)) }
}

// Returns { nodes, triples, named }: named lists each retired node a weft still names, as
// [node, the weft naming it].
export function weave (warpText, weftTexts) {
  const warp = read(warpText)
  const warpHash = sha256(warpText)
  const nodes = new Map(warp.nodes)
  const triples = new Map(warp.triples.map(t => [JSON.stringify(t), t]))
  const wefts = new Map()
  for (const text of weftTexts) {
    const { weft, nodes: wn, triples: wt } = readAny(text)
    if (!weft) throw new FibercodeError('only one .warp at a time; the other files must be .weft')
    if (weft.warp !== warpHash) throw new FibercodeError(`weft ${weft.name} is woven onto warp ${weft.warp.slice(0, 12)}…, not this one (${warpHash.slice(0, 12)}…)`)
    if (wefts.has(weft.name)) throw new FibercodeError(`two wefts are named ${weft.name}`)
    wefts.set(weft.name, { version: weft.version, beneath: weft.beneath, out: new Set(weft.retired.map(String)), wn, wt })
  }
  const owners = new Map()
  const reach = (name, path = []) => {
    if (path.includes(name)) throw new FibercodeError(`strata loop: ${[...path, name].join(' -> ')}`)
    if (owners.has(name)) return owners.get(name)
    const { beneath, wn } = wefts.get(name)
    const own = new Map([...wn.keys()].map(n => [n, name]))
    const blocks = new Map(wn.size ? [[blockOf(Math.min(...wn.keys())), name]] : [])
    for (const [under, least] of beneath) {
      if (!wefts.has(under)) throw new FibercodeError(`weft ${name} sits on ${under}, which isn't woven`)
      if (wefts.get(under).version < least) throw new FibercodeError(`weft ${name} needs ${under} version ${least} or later, but ${under} is version ${wefts.get(under).version}`)
      const u = reach(under, [...path, name])
      for (const [b, o] of u.blocks) {
        if (blocks.has(b) && blocks.get(b) !== o) throw new FibercodeError(`block ${b} belongs to both ${blocks.get(b)} and ${o}, beneath ${name}`)
        blocks.set(b, o)
      }
      for (const [n, o] of u.own) own.set(n, o)
    }
    const r = { own, blocks }
    owners.set(name, r)
    return r
  }
  const retired = new Set()
  const stated = [] // [weft, triple by key] for every triple that isn't retired
  for (const [name, { wn, wt, out }] of wefts) {
    const { own } = reach(name)
    const key = n => {
      if (n < WEFT_FIRST) {
        if (!warp.nodes.has(n)) throw new FibercodeError(`weft ${name} names ${n}, which this warp does not define`)
        return n
      }
      if (!own.has(n)) throw new FibercodeError(`weft ${name} names ${n}, which neither it nor the strata beneath it define`)
      return `${own.get(n)}#${n}`
    }
    for (const [n, c] of wn) {
      nodes.set(key(n), c)
      if (out.has(String(n))) retired.add(key(n))
    }
    for (const t of wt) {
      const k = t.map(key)
      if (!out.has(String(t))) stated.push([name, k])
    }
  }
  const { stays, named } = stillNamed(retired, stated)
  for (const k of retired) if (!stays.has(k)) nodes.delete(k)
  for (const [, k] of stated) if (k.every(x => nodes.has(x))) triples.set(JSON.stringify(k), k)
  return { nodes, triples: [...triples.values()], named }
}
