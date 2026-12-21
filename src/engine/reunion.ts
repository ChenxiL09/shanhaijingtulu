import { parts } from '../data'
import { returningStories } from '../data/journey'
import type { Memorial } from './legacy'
import type { JourneyState, RouteNode } from './journey'
import { pick, randInt } from './rng'

export type Visitor = { memory: Memorial; gift: string; act: number }
// Decide a visitor before the first battle. Same-run promotions cannot leak into the event.
export function inviteVisitor(seed: number, archive: Record<string, Memorial> = {}): Visitor | undefined {
  const memories = Object.values(archive).filter(
    (m) => m.isPromoted && m.partIds?.length === 3 && m.partIds.every((id) => parts[id]),
  )
  const rng = { seed: seed ^ 0x4e0927 }
  if (!memories.length || randInt(rng, 100) >= 55) return
  const memory = pick(rng, memories)
  const gifts = memory.partIds.flatMap((id) => {
    const part = parts[id]
    if (part.tier === 'evolved' || part.tier === 'rare') return [id]
    return part.evolutions?.map((e) => e.targetPartId) ?? []
  })
  if (!gifts.length) return
  return { memory: structuredClone(memory), gift: pick(rng, gifts), act: 1 + randInt(rng, 3) }
}
// Prefer a shared stop. Never displace a promised sequel or a first-volume traveller.
export function placeVisitor(j: JourneyState) {
  const v = j.visitor
  if (!v || v.act !== j.act) return
  const nodes = j.map
    .flat()
    .filter(
      (n) =>
        n.kind === 'event' &&
        n.story != null &&
        !j.echoes?.includes(n.story) &&
        !(j.act === 1 && returningStories[n.story] != null),
    )
  const node = nodes.find((n) => n.lane == null) ?? nodes[0]
  if (node) node.reunion = true
  else if (j.act < 3) j.visitor = { ...v, act: j.act + 1 }
}
export function meeting(n: RouteNode, v?: Visitor) {
  return n.reunion && v ? v : undefined
}
