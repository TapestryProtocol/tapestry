// Weave a warp and its wefts into the whole concept graph, matching tools/weave.py: warp nodes
// keep their numbers, a weft's own nodes are named `name#number`, a stratum beneath must be woven
// at its least version or later, and no two wefts along a stratum may share a number block.
import { read, readAny, sha256, blockOf, WEFT_FIRST, FibercodeError } from './fibercode.mjs'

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
    wefts.set(weft.name, { version: weft.version, beneath: weft.beneath, wn, wt })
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
  for (const [name, { wn, wt }] of wefts) {
    const { own } = reach(name)
    const key = n => {
      if (n < WEFT_FIRST) {
        if (!warp.nodes.has(n)) throw new FibercodeError(`weft ${name} names ${n}, which this warp does not define`)
        return n
      }
      if (!own.has(n)) throw new FibercodeError(`weft ${name} names ${n}, which neither it nor the strata beneath it define`)
      return `${own.get(n)}#${n}`
    }
    for (const [n, c] of wn) nodes.set(key(n), c)
    for (const t of wt) { const k = t.map(key); triples.set(JSON.stringify(k), k) }
  }
  return { nodes, triples: [...triples.values()] }
}
