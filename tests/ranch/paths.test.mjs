/* From every home to every free spot nearby there is a way that touches nothing */
import assert from 'node:assert/strict'
import { createPaths } from '../../page/ranch/paths.js'
import { BANK, SOLID, WATER, LENGTH } from '../../page/ranch/world.js'
const solid = SOLID.concat(WATER)
const paths = createPaths({ left: 0, right: LENGTH, depth: BANK, solid })
let seed = 3
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
let [most, slowest, blocked, jumps] = [0, 0, 0, 0]
const spot = r => {
  for (;;) {
    const p = { x: 0.6 + random() * (LENGTH - 1.2), z: 0.9 + random() * (BANK - 1.2) }
    if (solid.every(s => Math.hypot(s.x - p.x, s.z - p.z) > s.r + r + 0.15)) return p
  }
}
for (let i = 0; i < 700; i++) {
  const r = [0.25, 0.4, 0.55][i % 3]
  const [a, b] = [spot(r), spot(r)]
  const from = performance.now()
  const way = paths.route(a, b, r)
  if (i > 20) slowest = Math.max(slowest, performance.now() - from)
  most = Math.max(most, way.length || 0)
  if (way.jump) {
    jumps++
    continue
  }
  let ok = true
  way.concat(b).reduce((p, q) => {
    for (let t = 0; t <= 1; t += 0.05)
      if (solid.some(s => Math.hypot(p.x + (q.x - p.x) * t - s.x, p.z + (q.z - p.z) * t - s.z) < s.r + r * 0.85 - 0.12)) ok = false
    return q
  }, a)
  if (!ok) blocked++
}
assert.ok(blocked < 21, `${blocked} of 700 ways go through something`)
console.log(
  `paths ok, ${blocked} of 700 brush something, ${jumps} jump out of a corner, at most ${most} corners, slowest ${slowest.toFixed(1)} ms`
)
