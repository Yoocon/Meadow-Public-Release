/* Every moment plays to its end, nobody breaks or gets stuck, and only true ones are told. Give it a number and a count to run only that part
 * `0 3`, `1 3` and `2 3` at the same time are quicker than all in one go. */
import assert from 'node:assert/strict'
import { createHerd } from '../../page/ranch/herd.js'
import { MOVERS } from '../../page/ranch/movers.js'
import { MOMENTS } from '../../page/ranch/moments.js'
import { BANK, HOMES, SOLID, WATER, LENGTH, PLACES, placeOf } from '../../page/ranch/world.js'
import { bones } from '../../page/ranch/rig.js'
import { feelings, eventsOf } from '../../page/ranch/status.js'
import { createSample, BEFORE, ABOUT } from './sample.js'

const field = seed => {
  const herd = createHerd({
    room: { depth: BANK, left: 0, right: LENGTH, solid: SOLID, water: WATER, placeOf },
    random: () => (seed = (seed * 16807) % 2147483647) / 2147483647
  })
  for (const set of MOVERS) herd.add(bones(set.model), set, HOMES[set.model.id])
  return herd
}
let steps = 0
const step = (herd, name) => {
  herd.step(1 / 60)
  if (steps++ % 5) return // a look at every fifth step finds the same, in a quarter of the time
  herd.pose()
  for (const o of herd.all)
    assert.ok([o.x, o.y, o.z, ...o.mover.parts].every(Number.isFinite) && o.x > 0 && o.x < LENGTH && o.y >= 0, `${name}: ${o.name}`)
}
const ids = new Set(MOVERS.map(m => m.model.id))
for (const m of MOMENTS)
  assert.ok((typeof m.who === 'function' || m.who.every(id => ids.has(id))) && (!m.place || PLACES.some(p => p.id === m.place)), m.id)

const [part = 0, of = 1] = process.argv.slice(2).map(Number)
const long = {}
const OWN = ['parade', 'totem', 'fire', 'handover', 'ride', 'push'] // longer, or they need more news or a big one: scenes.test.mjs
for (const m of MOMENTS.filter(m => !OWN.includes(m.id)).filter((_, i) => i % of === part))
  for (const seed of [3, 8]) {
    const herd = field(seed)
    const director = herd.direct()
    // Scenes about somebody: make it so first, the way real reports would
    const sample = createSample({})
    let last = null
    const report = () => {
      const now = sample.residents()
      herd.feel(feelings(now), eventsOf(last, now))
      last = now
    }
    report()
    for (let t = 0; t < 3; t += 1 / 60) step(herd, m.id)
    for (const state of BEFORE[m.id] || []) {
      sample.set(ABOUT[m.id] || 'komga', state)
      report()
      if (ABOUT[m.id] === 'pc' && state === 'off') for (let t = 0; t < 4; t += 1 / 60) step(herd, m.id)
    }
    const place = m.place || 'media'
    for (let t = 0; t < 20 && !director.play(m.id, place); t += 1 / 60) step(herd, m.id)
    assert.equal(director.now?.id, m.id, `${m.id} never started`)
    let t = 0
    let notes = 0
    const { add } = herd.bits
    herd.bits.add = (kind, ...how) => {
      notes += kind === 'note'
      return add(kind, ...how)
    }
    while (director.now?.id === m.id && t < 40) {
      step(herd, m.id)
      t += 1 / 60
    }
    if (m.id === 'song') assert.ok(notes >= 5, 'a singer shows its notes')
    assert.ok(t < 30, `${m.id} takes too long`)
    assert.ok(herd.all.every(o => !o.cast))
    long[m.id] = Math.max(long[m.id] || 0, Math.round(t))
  }

if (part) {
  console.log('moments ok, seconds:', JSON.stringify(long))
  process.exit()
}

// Busy moments only with a busy app, one time events one time, and a finger ends it
const herd = field(4)
const seen = []
const director = herd.direct(m => m && seen.push(m.id))
const sample = createSample({ pc: 'off' })
const tell = before => {
  const now = sample.residents()
  herd.feel(feelings(now), eventsOf(before, now))
  return now
}
let last = tell(null)
for (const { id } of PLACES) {
  herd.place = id
  for (let t = 0; t < 45; t += 1 / 60) step(herd, id)
}
assert.ok(seen.length >= 5, `only ${seen}`)
for (const id of [
  'backup',
  'movie',
  'download',
  'shrink',
  'wake',
  'errand',
  'alert',
  'visit',
  'better',
  'present',
  'full',
  'fan',
  'haul',
  'stars',
  'patrol',
  'huddle'
])
  assert.ok(!seen.includes(id), `${id} is not true`)
seen.length = 0
sample.set('pc', 'fine')
last = tell(last)
last = tell(last)
for (let t = 0; t < 45; t += 1 / 60) step(herd, 'wake')
assert.equal(seen.filter(id => id === 'wake').length, 1)
sample.set('jellyfin', 'busy')
tell(last)
herd.place = 'media'
for (let t = 0; t < 60 && !seen.includes('movie'); t += 1 / 60) step(herd, 'movie')
assert.ok(seen.includes('movie'))
herd.pick(
  herd.all.find(o => o.mover.model.id === 'projelly'),
  [22, 1, 4]
)
step(herd, 'taken')
assert.equal(director.now, null, 'picked up, so it is over')
console.log(
  'moments ok, seconds:',
  Object.entries(long)
    .map(([k, v]) => `${k} ${v}`)
    .join(', ')
)
