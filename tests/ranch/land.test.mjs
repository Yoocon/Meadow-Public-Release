/* The stream and everything new on the land: nobody gets wet feet, the way stays free, and a phone never gets too much of it. */
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { phone } from './phone.mjs'
import { layOut } from '../../page/ranch/scenery.js'
import { loadArt, TURNING } from '../../page/ranch/art.js'
import { createHerd } from '../../page/ranch/herd.js'
import { MOVERS } from '../../page/ranch/movers.js'
import { bones } from '../../page/ranch/rig.js'
import { createView } from '../../page/ranch/view.js'
import {
  BANK,
  HOMES,
  SOLID,
  WATER,
  BLOOMS,
  BEDS,
  POND,
  STEPS,
  LENGTH,
  PLACES,
  THINGS,
  placeOf,
  pathAt,
  pondAt,
  shoreAt
} from '../../page/ranch/world.js'

// The bank: dry land in front of every bed and of the pond, and the water in view on every phone
for (let x = -3; x <= LENGTH + 3; x += 0.05) {
  assert.ok(shoreAt(x) > BANK + 0.05, `the water comes too close at ${x.toFixed(2)}`)
  assert.ok(shoreAt(x) < 7.65, `no water in view at ${x.toFixed(2)}`)
  if (BEDS.some(b => b.z > 5 && Math.abs(x - b.x) < b.wide / 2 + 0.1))
    assert.ok(shoreAt(x) > 7.28, `the stream washes a flower bed away at ${x.toFixed(2)}`)
  if (Math.abs(x - POND.x) < 1) assert.ok(shoreAt(x) > POND.z + POND.long + 0.4, `the stream runs into the pond at ${x.toFixed(2)}`)
}
for (const [wide, high] of [
  [375, 570],
  [390, 700],
  [402, 777],
  [440, 859]
]) {
  const view = createView(wide, high)
  assert.ok(view.high - view.line(7.5) > 12, `${wide}x${high} shows water`)
}

// The path and the doors stay free, and nothing new stands in somebody's home
for (const s of SOLID) assert.ok(Math.abs(s.z - pathAt(s.x)) > s.r + 0.3 || s.kind === 'signpost', `${s.kind} stands on the path at ${s.x}`)
for (const { model, x, z } of THINGS)
  if (model.id === 'cattail' || model.id === 'lily' || model.id === 'lilyPad')
    assert.ok(z > shoreAt(x) - 0.02 || pondAt(x, z) < 1.35, `${model.id} stands on dry land at ${x.toFixed(1)}, ${z.toFixed(1)}`)
for (const s of STEPS.filter(s => s.z > 7))
  assert.ok(!THINGS.some(t => t.model.id.startsWith('lily') && Math.hypot(t.x - s.x, t.z - s.z) < 0.35), 'a lily lies on a stone')

// A quarter of an hour of life with a hand that throws them to the front: everybody ends on the ground, and only the bathers in the pond are wet
let seed = 11
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const herd = createHerd({
  room: { depth: BANK, left: 0, right: LENGTH, solid: SOLID, water: WATER, blooms: BLOOMS, placeOf, road: pathAt },
  random
})
for (const set of MOVERS) herd.add(bones(set.model), set, HOMES[set.model.id])
let [closest, throws] = [9, 0]
for (let t = 0; t < 900; t += 1 / 30) {
  herd.step(1 / 30)
  if (random() < 1 / 120) {
    const one = herd.all[Math.floor(random() * herd.all.length)]
    herd.pick(one, [random() * LENGTH, 1, 5 + random() * 3])
    for (let i = 0; i < 20; i++) herd.step(1 / 30)
    one.vz += random() * 5
    herd.drop(one)
    throws++
  }
  for (const o of herd.all) {
    const dry = shoreAt(o.x) - o.z
    if (dry < closest) closest = dry
    assert.ok(dry > 0.05, `${o.name} stands in the stream`)
  }
}
assert.ok(throws > 150)

// A finger that pulls one all the way down: it stays on the bank, and lands there
{
  const { meadow, finger, picture } = phone()
  const one = meadow.herd.all.find(o => o.id === 'rackox')
  meadow.look = one.x
  picture()
  const view = createView(440, 859)
  const spot = [220, view.line(one.z) - view.unit * 0.5]
  finger('pointerdown', ...spot, 0)
  for (let i = 1; i <= 40; i++) {
    finger('pointermove', spot[0], spot[1] + (840 - spot[1]) * Math.min(1, i / 25), i * 16)
    picture()
  }
  assert.equal(one.mode, 'held')
  assert.ok(one.z <= BANK + 0.001, `${one.z}`)
  finger('pointerup', spot[0], 840, 700)
  for (let i = 0; i < 90; i++) picture()
  assert.ok(one.mode !== 'held' && one.z <= BANK && one.y < 0.6)
}

// What a phone has to draw and to load
const { scenery } = await loadArt(MOVERS.map(m => m.model))
const { stretches } = layOut(scenery)
assert.ok(
  TURNING.every(id => !scenery.models[id]),
  'what moves is not in the still scenery'
)
assert.equal(new Set(THINGS.map(t => t.model)).size, new Set(THINGS.map(t => t.model.id)).size, 'two models with one name')
const half = createView(440, 859).half / 0.6
const most = Math.max(
  ...PLACES.map(p => p.look)
    .concat([18, 28.6, 31])
    .map(x => stretches.filter(s => s.to > x - half && s.from < x + half).reduce((sum, s) => sum + s.faces.length / 3, 0))
)
assert.ok(most < 13000, `${most} triangles of scenery in one picture`)
const size = statSync(new URL('../../page/ranch/baked.js', import.meta.url)).size / 1e6
assert.ok(size < 1.91, `baked.js has ${size.toFixed(2)} MB, more than before the land got richer`)
console.log(
  `land ok, ${throws} throws, nobody closer than ${closest.toFixed(2)} to the water, at most ${Math.round(most)} triangles of scenery, ${size.toFixed(2)} MB to load`
)
