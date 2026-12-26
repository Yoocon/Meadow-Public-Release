/* Does the view travel to the scenes when nobody is here, and stop at a touch */
import assert from 'node:assert/strict'
import { phone } from './phone.mjs'
import { createSample } from './sample.js'
import { feelings, allWell, eventsOf } from '../../page/ranch/status.js'
import { placeOf } from '../../page/ranch/world.js'

const said = []
const p = phone({ oncaption: words => said.push(words) })
const { meadow } = p
const { herd, tour } = meadow
const sample = createSample()
let before = null
const tell = () => {
  const now = sample.residents()
  meadow.feel(feelings(now), allWell(now), before ? eventsOf(before, now) : [])
  before = now
}
tell()
const run = (seconds, each) => {
  for (let i = 0; i < seconds * 60; i++) {
    p.picture()
    each?.()
  }
}

// Nothing for the first ten seconds, then from scene to scene
p.finger('pointerdown', 5, 300, p.now)
p.finger('pointerup', 5, 300, p.now + 30)
run(8)
assert.ok(!tour.on)
const trips = []
let [last, was, fastest] = [null, meadow.look, 0]
run(172, () => {
  const now = herd.scene
  if (now && now !== last) {
    const cast = herd.cast
    const x = cast.reduce((s, o) => s + o.x, 0) / cast.length
    if (tour.on) trips.push({ id: now.id, place: placeOf({ x }), off: Math.abs(x - meadow.look), at: p.now })
  }
  last = now
  fastest = Math.max(fastest, Math.abs(meadow.look - was) * 60)
  was = meadow.look
})
console.log(trips.map(t => `${t.id} (${t.place})`).join(', '))
assert.ok(trips.length >= 6, `${trips.length} scenes in three minutes`)
assert.equal(new Set(trips.map(t => t.id)).size, trips.length, 'none twice')
assert.equal(new Set(trips.map(t => t.place)).size, 4, 'all four places')
assert.ok(
  trips.every(t => t.off < meadow.half),
  'every scene begins in view'
)
assert.ok(fastest < 14, `calm trips, at most ${fastest.toFixed(1)} units a second`)
assert.ok(said.filter(Boolean).length >= trips.length - 1)

// Something happens: that comes first, wherever it is
p.finger('pointerdown', 5, 300, p.now)
p.finger('pointerup', 5, 300, p.now + 30)
run(1)
assert.ok(!tour.on, 'a touch ends it')
assert.equal(said.at(-1), '')
run(12)
assert.ok(tour.on)
sample.set('pc', 'off')
tell()
run(20)
sample.set('pc', 'fine')
tell()
let found = null
run(45, () => {
  if (!found && herd.scene?.id === 'wake') found = meadow.look
})
assert.ok(found !== null && placeOf({ x: found }) === 'workshop', 'the PC wakes up and the view is there')

// A touch in the middle of a trip: the view stays where it is
for (let i = 0; tour.state !== 'going'; i++) {
  assert.ok(i < 9000)
  p.picture()
}
run(0.7)
const here = meadow.look
p.finger('pointerdown', 220, 60, p.now)
p.picture()
p.finger('pointerup', 220, 60, p.now + 20)
run(3)
assert.ok(Math.abs(meadow.look - here) < 0.35, 'no jump')
assert.ok(!tour.on)

// Not while a card is open, and not for ever
meadow.tours = false
run(20)
assert.ok(!tour.on, 'a card is open')
meadow.tours = true
run(200)
assert.ok(!tour.on, 'it ends by itself')
// Not for someone who wants little motion
const calm = phone()
calm.meadow.calm = true
for (let i = 0; i < 1500; i++) calm.picture()
assert.ok(!calm.meadow.tour.on)
console.log(`tour ok, ${trips.length} scenes, fastest ${fastest.toFixed(1)} units a second`)
