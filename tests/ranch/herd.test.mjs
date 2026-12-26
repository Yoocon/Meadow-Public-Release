/* The rules of the field, without any drawing. */
import assert from 'node:assert/strict'
import { createHerd } from '../../page/ranch/herd.js'
import { MOVERS } from '../../page/ranch/movers.js'
import { BANK, HOMES, SOLID, WATER, LENGTH, POND, placeOf } from '../../page/ranch/world.js'
import { bones } from '../../page/ranch/rig.js'

let seed = 11
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const herd = createHerd({ room: { depth: BANK, left: 0, right: LENGTH, solid: SOLID, water: WATER, placeOf }, random })
for (const set of MOVERS) herd.add(bones(set.model), set, HOMES[set.model.id])
const who = Object.fromEntries(herd.all.map(o => [o.mover.model.id, o]))
assert.equal(herd.all.length, 44)
const inWater = o => WATER.some(w => Math.hypot(w.x - o.x, w.z - o.z) < w.r * 0.9)
function live(seconds, each) {
  for (let t = 0; t < seconds; t += 1 / 60) {
    herd.step(1 / 60)
    herd.pose()
    for (const o of herd.all) {
      assert.ok(
        [o.x, o.y, o.z, ...o.mover.parts, ...Object.values(o.state).filter(v => typeof v === 'number')].every(Number.isFinite),
        `${o.name}: a number broke`
      )
      assert.ok(o.y >= 0 && o.z >= 0 && o.z <= BANK + 0.01 && o.x > 0 && o.x < LENGTH, `${o.name} left the world`)
    }
    each?.()
  }
}
live(3)

// Falling from high up: it bounces, gets a dent and ends upright and quiet
const hog = who.dingbat
herd.pick(hog, [35.2, 2.2, 5.8])
live(0.8)
assert.ok(hog.y > 1.9 && hog.state.held > 0.9)
herd.drop(hog)
let [hits, up, dent] = [0, true, 0]
live(3, () => {
  if (up && hog.y === 0) hits++
  up = hog.y > 0
  dent = Math.max(dent, hog.state.press)
})
assert.ok(hits >= 2 && dent > 0.08, `bounced ${hits}, dent ${dent.toFixed(2)}`)

// Thrown sideways: it tumbles, then stands again
herd.pick(hog, [34, 1.5, 5.8])
live(0.5)
for (let x = 34; x < 35.6; x += 0.09) {
  hog.hand = [x, 1.5, 5.8]
  live(1 / 60)
}
herd.drop(hog, 3)
let most = 0
live(0.6, () => {
  most = Math.max(most, Math.abs(hog.state.tumble))
})
assert.ok(most > 1.5, `tumbles (${most.toFixed(2)})`)
live(3)
assert.equal(hog.state.tumble, 0)

// Into the pond: a splash, and out again
herd.pick(hog, [POND.x + 0.2, 1.6, POND.z])
live(1.2)
herd.drop(hog)
let drops = 0
live(0.7, () => {
  drops = Math.max(drops, herd.bits.list.filter(b => b.kind === 'drop').length)
})
live(3)
assert.ok(drops > 6 && !inWater(hog), 'out of the water')
// The narwhal stays in
live(20)
assert.ok(inWater(who.narwave) && Math.hypot(who.narwave.x - POND.x, who.narwave.z - POND.z) < 1.9)

// Down on somebody's head
const ox = who.rackox
herd.pick(who.orchestrich, [ox.x, 2.6, ox.z])
live(1, () => {
  who.orchestrich.hand = [ox.x, 2.6, ox.z]
})
herd.drop(who.orchestrich)
let bounced = false
live(1, () => {
  if (who.orchestrich.vy > 1 && who.orchestrich.y > 0.4) bounced = true
})
assert.ok(bounced, 'bounces off the ox')

// Carried far away, everybody finds the way home, and nobody gets stuck for good
herd.pick(who.dishund, [8, 1, 6])
live(1)
herd.drop(who.dishund)
live(240)
const home = HOMES.dishund
assert.ok(Math.hypot(who.dishund.x - home[0], who.dishund.z - home[1]) < home[2] + 3, `Dishund is at ${who.dishund.x.toFixed(1)}`)
// The herd rests together now and then
let [asleep, all] = [0, 0]
while (all < 400) {
  const q = herd.quiet()
  if (q > 0.05) {
    asleep += q
    all += q
    herd.skip(q)
  } else {
    herd.step(1 / 60)
    all += 1 / 60
  }
}
console.log(`herd ok, everyone still ${Math.round((asleep / all) * 100)}% of the time`)
