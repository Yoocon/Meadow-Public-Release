/* Where a creature lands matters */
import assert from 'node:assert/strict'
import { createHerd } from '../../page/ranch/herd.js'
import { MOVERS } from '../../page/ranch/movers.js'
import { BANK, HOMES, SOLID, WATER, LENGTH, POND, placeOf } from '../../page/ranch/world.js'
import { bones } from '../../page/ranch/rig.js'

function field(seed = 11) {
  const herd = createHerd({
    room: { depth: BANK, left: 0, right: LENGTH, solid: SOLID, water: WATER, placeOf },
    random: () => (seed = (seed * 16807) % 2147483647) / 2147483647
  })
  for (const set of MOVERS) herd.add(bones(set.model), set, HOMES[set.model.id])
  const who = Object.fromEntries(herd.all.map(o => [o.id, o]))
  const live = (seconds, each) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      herd.step(1 / 60)
      herd.pose()
      for (const o of herd.all)
        assert.ok(
          [o.x, o.y, o.z, ...o.mover.parts, ...Object.values(o.state).filter(v => typeof v === 'number')].every(Number.isFinite) &&
            o.x > 0 &&
            o.x < LENGTH &&
            o.z >= 0 &&
            o.z <= BANK + 0.01 &&
            o.y >= 0 &&
            o.y < 9,
          `${o.name} is lost: ${[o.x, o.y, o.z, o.mode]}`
        )
      if (each?.(t) === false) return t
    }
    return seconds
  }
  /** Lets it go at a spot, `up` high. */
  const drop = (one, x, z, y = 1.2) => {
    herd.pick(one, [x, y, z])
    Object.assign(one, { x, y, z, from: [x, z] })
    live(0.3)
    herd.drop(one)
  }
  return { herd, who, live, drop }
}
const wet = o => WATER.some(w => Math.hypot(w.x - o.x, w.z - o.z) < w.r)

// Sonarr's whale: flops back from anywhere, quicker than the same way on its feet, around houses, and stays in
const times = []
for (const [x, z] of [
  [26, 6.4],
  [24, 2.4],
  [30.5, 1.6],
  [20, 6.5],
  [33, 4.2],
  [12, 4.5],
  [2, 1.2],
  [LENGTH - 1, 7]
]) {
  const { herd, who, live, drop } = field()
  const whale = who.narwave
  for (const o of herd.all) if (o !== whale && Math.hypot(o.x - x, o.z - z) < 2) o.x += o.x > 30 ? -4 : 4 // nobody to land on
  drop(whale, x, z)
  let [slaps, side, heights] = [0, 0, []]
  let top = 0
  const took = live(40, () => {
    if (whale.mode === 'flop') {
      slaps++
      side = Math.max(side, Math.abs(whale.state.lies))
      if (top > 0.05) heights.push(top)
      top = 0
    } else top = Math.max(top, whale.y)
    return wet(whale) && whale.y === 0 ? false : undefined
  })
  assert.ok(wet(whale) && slaps > 2, `from ${x}, ${z}: ${whale.x.toFixed(1)}, ${whale.z.toFixed(1)}`)
  const far = Math.hypot(x - POND.x, z - POND.z)
  assert.ok(took < 5 + far * 0.8, `${took.toFixed(1)} s for ${far.toFixed(1)}`)
  assert.ok(side > 1, 'lies on its side')
  if (heights.length > 2) assert.ok(Math.max(...heights) > Math.min(...heights) * 1.15, 'no two hops alike')
  live(8, () => {
    assert.ok(Math.hypot((whale.x - POND.x) / POND.wide, (whale.z - POND.z) / POND.long) < 1.5, 'stays in')
  })
  assert.equal(whale.state.flop, 0)
  times.push(`${far.toFixed(0)} units in ${took.toFixed(1)} s`)
}

// Everybody else gets out of the pond by itself, dry again and on its way
for (const {
  model: { id },
  swims
} of MOVERS) {
  if (swims) continue
  const { who, live, drop, herd } = field()
  const one = who[id]
  drop(one, POND.x + 0.3, POND.z + 0.1, 0.8)
  let [deep, left, sprays] = [0, 0, 0]
  live(6, t => {
    deep = Math.max(deep, one.state.wade)
    if (wet(one) && one.y < 0.05) left = t
    sprays = Math.max(sprays, herd.bits.list.filter(b => b.kind === 'drop').length)
  })
  assert.ok(left < 4 && (one.set.hover || !wet(one)), `${id} sits in the pond after ${left.toFixed(1)} s`)
  if (!one.set.hover) assert.ok(deep > 0.8 && sprays > 8 && !one.soaked && one.state.wade === 0, `${id}: ${deep} ${sprays}`)
}

// Who hovers catches itself, others come down
{
  const { who, live, drop } = field()
  for (const id of ['pinchfly', 'projelly']) {
    const one = who[id]
    drop(one, one.home[0], one.home[1], 2.6)
    let low = 9
    live(1.2, () => {
      low = Math.min(low, one.y)
    })
    assert.ok(low > 0.1 && one.mode !== 'air', `${id} came down to ${low.toFixed(2)}`)
  }
}
// The heavy statue makes the others jump
{
  const { who, live, drop } = field()
  who.delegoat.x = who.gawkoyle.home[0] - 1.8
  who.delegoat.z = 3.4
  Object.assign(who.delegoat, { mode: 'rest', until: 99 })
  Object.assign(who.roostart, { x: 32, z: 6.8, mode: 'rest', until: 99 })
  drop(who.gawkoyle, who.gawkoyle.home[0], 3.4, 2.6)
  let up = 0
  live(1.5, () => {
    up = Math.max(up, who.delegoat.y)
  })
  assert.ok(up > 0.1, 'the ground shakes')
}
// The sloth gets home in small jumps, also while somebody looks
{
  const { who, live, drop, herd } = field()
  herd.place = 'daily'
  drop(who.slowtome, 14.5, 4.6)
  let jump = 0
  let was = who.slowtome.x
  live(25, () => {
    jump = Math.max(jump, Math.abs(who.slowtome.x - was))
    was = who.slowtome.x
  })
  assert.ok(
    Math.hypot(who.slowtome.x - who.slowtome.home[0], who.slowtome.z - who.slowtome.home[1]) < 0.35,
    `${who.slowtome.x} ${who.slowtome.z}`
  )
  assert.ok(jump < 0.2, 'no sudden change of place')
}
// Thrown along the ground, Padillo goes on as a ball. The mole goes under
{
  const { herd, who, live, drop } = field()
  herd.pick(who.padillo, [11, 0.6, 5])
  live(0.4)
  for (let x = 11; x < 12.4; x += 0.08) {
    who.padillo.hand = [x, 0.6, 5]
    live(1 / 60)
  }
  herd.drop(who.padillo)
  let rolled = false
  live(1.5, () => {
    rolled ||= who.padillo.state.trick === 'roll'
  })
  assert.ok(rolled)
  drop(who.molememo, 34, 5.2)
  let under = false
  live(2, () => {
    under ||= who.molememo.state.trick === 'dive'
  })
  assert.ok(under)
}
console.log('places ok, the whale:', times.join(', '))
