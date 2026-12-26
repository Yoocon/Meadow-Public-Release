/* Ways around houses, flower beds and the pond. Pure: circles go in, a short list of corners comes out. */

const CELL = 0.35
const { hypot, ceil, floor, min, max } = Math

/** `solid` = [{ x, z, r }]. */
export function createPaths({ left, right, depth, solid }) {
  const [wide, long] = [ceil((right - left) / CELL), ceil(depth / CELL)]
  const maps = new Map() // one map for each width of walker
  const middle = i => ({ x: left + ((i % wide) + 0.5) * CELL, z: (floor(i / wide) + 0.5) * CELL })
  const cellAt = ({ x, z }) => min(long - 1, max(0, floor(z / CELL))) * wide + min(wide - 1, max(0, floor((x - left) / CELL)))
  const room = r => ceil((r * 0.85) / 0.1) * 0.1 + 0.04

  function mapFor(r) {
    const key = room(r)
    if (!maps.has(key))
      maps.set(
        key,
        Uint8Array.from({ length: wide * long }, (_, i) => {
          const p = middle(i)
          return p.z < r * 0.5 || p.x < left + r * 1.2 || p.x > right - r * 1.2 || solid.some(s => hypot(s.x - p.x, s.z - p.z) < s.r + key)
            ? 0
            : 1
        })
      )
    return maps.get(key)
  }
  /** Is the straight line free? */
  function free(a, b, r) {
    const [dx, dz] = [b.x - a.x, b.z - a.z]
    const far = dx * dx + dz * dz || 1e-6
    return !solid.some(s => {
      const t = max(0, min(1, ((s.x - a.x) * dx + (s.z - a.z) * dz) / far))
      return hypot(a.x + dx * t - s.x, a.z + dz * t - s.z) < s.r + r * 0.85
    })
  }
  /** The free cell closest to a spot. */
  function near(map, p) {
    let [best, least] = [-1, 1e9]
    for (let i = 0; i < map.length; i++)
      if (map[i]) {
        const q = middle(i)
        const d = hypot(q.x - p.x, q.z - p.z)
        if (d < least) [best, least] = [i, d]
      }
    return best
  }

  return {
    /** Gets the map for this width ready, so nobody waits for it later. */
    prepare: r => {
      mapFor(r)
    },
    /** Corners between `from` and `to`; empty when it can walk straight there. From a corner without a way out: { jump }, the closest spot to go on from. */
    route(from, to, r) {
      const map = mapFor(r)
      if (solid.some(s => hypot(s.x - from.x, s.z - from.z) < s.r + r * 0.85 - 0.05)) return { jump: middle(near(map, from)) }
      if (free(from, to, r)) return []
      const [start, end] = [map[cellAt(from)] ? cellAt(from) : near(map, from), map[cellAt(to)] ? cellAt(to) : near(map, to)]
      const before = new Int32Array(map.length).fill(-1)
      const cost = new Float32Array(map.length).fill(1e9)
      before[end] = end
      cost[end] = 0
      // From the goal back to the walker, nearest cells first
      const rings = [[end]] // cells by whole steps from the goal
      search: for (let step = 0; step < rings.length; step++)
        for (const at of rings[step] || []) {
          if (at === start) break search
          if (floor(cost[at]) < step) continue // was reached sooner another way
          const [x, z] = [at % wide, floor(at / wide)]
          for (let dz = -1; dz <= 1; dz++)
            for (let dx = -1; dx <= 1; dx++) {
              const [u, v] = [x + dx, z + dz]
              if ((!dx && !dz) || u < 0 || v < 0 || u >= wide || v >= long) continue
              const next = v * wide + u
              const sum = cost[at] + (dx && dz ? 1.414 : 1)
              if (!map[next] || sum >= cost[next] - 1e-4) continue
              before[next] = at
              cost[next] = sum
              ;(rings[floor(sum)] ||= []).push(next)
            }
        }
      if (before[start] < 0)
        return {
          jump: middle(
            near(
              before.map(b => (b >= 0 ? 1 : 0)),
              from
            )
          )
        }
      // Only the corners that are needed
      const cells = []
      for (let i = start; i !== end; i = before[i]) cells.push(middle(i))
      cells.push(middle(end))
      const way = []
      let here = from
      for (let i = 0; i < cells.length;) {
        let j = cells.length - 1
        while (j > i && !free(here, cells[j], r)) j--
        way.push((here = cells[j]))
        if (free(here, to, r)) break
        i = j + 1
      }
      return way
    }
  }
}
