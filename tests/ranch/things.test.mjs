/* Things answer a knock, and every habit plays through */
import assert from 'node:assert/strict'
import { createHerd } from '../../page/ranch/herd.js'
import { MOVERS } from '../../page/ranch/movers.js'
import { HABITS, LIKES } from '../../page/ranch/things.js'
import { BANK, HOMES, SOLID, WATER, BLOOMS, LENGTH, PLACES, placeOf } from '../../page/ranch/world.js'
import { bones } from '../../page/ranch/rig.js'

function field(seed = 7, night = 0, only) {
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const herd = createHerd({ room: { depth: BANK, left: 0, right: LENGTH, solid: SOLID, water: WATER, blooms: BLOOMS, placeOf }, random })
  for (const set of MOVERS) if (!only || only === set.model.id) herd.add(bones(set.model), set, HOMES[set.model.id])
  herd.night = night
  herd.live = (seconds, each) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      herd.step(1 / 60)
      each?.()
    }
  }
  return herd
}
const ids = MOVERS.map(m => m.model.id)
for (const [id, list] of Object.entries(LIKES)) {
  assert.ok(ids.includes(id), id)
  for (const h of list) assert.ok(HABITS[h], h)
}
for (const h of Object.keys(HABITS))
  assert.ok(
    Object.values(LIKES).some(l => l.includes(h)),
    `nobody likes ${h}`
  )

// Everybody plays each of its habits to the end, and stands on the ground again
let [played, tried, slowest] = [0, 0, 0]
for (const [id, list] of Object.entries(LIKES))
  for (const habit of list) {
    let [done, why] = [0, 'nothing free']
    for (const seed of [3, 8, 21, 40]) {
      const herd = field(seed, HABITS[habit].only === 'night' ? 1 : 0, id)
      const one = herd.all.find(o => o.id === id)
      let top = 0
      if (!herd.things.begin(one, habit)) continue
      let time = 0
      let stage = null
      while (one.habit?.id === habit && time < 60) {
        herd.live(0.1)
        time += 0.1
        top = Math.max(top, one.y)
        if (one.using) stage = one.using
      }
      assert.ok(time < 60, `${id} ${habit} does not end`)
      slowest = Math.max(slowest, time)
      assert.equal(one.using, null)
      assert.equal(one.on, null, `${id} still stands on something after ${habit}`)
      const mounts = ['lookout', 'nap', 'sit', 'ride'].includes(habit)
      if (time > 4 && (!mounts || top > 0.35)) done++
      else why = `${time.toFixed(1)} s, ${top.toFixed(2)} up`
    }
    tried++
    if (done) played++
    else console.log('never:', id, habit, why)
  }
assert.equal(played, tried)

// Thrown against things: each kind answers
const answers = { fruitTree: 'apple', tree: 'leaf', bush: 'leaf', bed: 'petal', trough: 'drop', lampPost: 'spark', mailbox: 'letter' }
for (const [kind, bit] of Object.entries(answers)) {
  const herd = field(5)
  const one = herd.all.find(o => o.id === 'orchestrich')
  for (const o of herd.all) {
    o.quiet = true
    if (o !== one) o.x = 40
  }
  const t = SOLID.find(s => s.kind === kind)
  herd.pick(one, [t.x - 1.6, 0.3, t.z + 0.25])
  herd.live(0.6)
  Object.assign(one, { mode: 'air', vx: 4.6, vz: 0, vy: 1.4 })
  let seen = false
  let shook = false
  herd.live(1, () => {
    seen ||= herd.bits.list.some(b => b.kind === bit)
    shook ||= herd.things.shakes.length > 0
  })
  assert.ok(seen && shook, `${kind} answers with ${bit}`)
}
// Dropped on the hay it lands there, bounces, stays a while and comes down by itself
{
  const herd = field(9)
  const one = herd.all.find(o => o.id === 'orchestrich')
  const hay = SOLID.find(s => s.kind === 'hay')
  herd.pick(one, [hay.x, 1.8, hay.z + 0.05])
  herd.live(1)
  herd.drop(one)
  one.vx = one.vz = 0
  let [on, straw] = [false, false]
  herd.live(3, () => {
    on ||= !!one.on && one.y > 0.7
    straw ||= herd.bits.list.some(b => b.kind === 'straw')
  })
  assert.ok(on && straw)
  herd.live(20)
  assert.ok(!one.on || one.habit, 'came down')
}
// Fruit lies still, does not pile up, and goes away
{
  const herd = field(4)
  for (const o of herd.all) o.quiet = true
  const tree = herd.things.list.find(s => s.kind === 'fruitTree')
  for (let i = 0; i < 9; i++) {
    herd.things.hit(tree, 4)
    herd.live(1)
  }
  const lying = herd.bits.list.filter(b => b.kind === 'apple')
  assert.ok(lying.length > 2 && lying.length <= 6)
  herd.live(2)
  assert.ok(lying.every(b => b.lying))
  herd.live(46)
  assert.ok(!herd.bits.list.some(b => b.kind === 'apple'))
}
// Left alone for ten minutes: habits happen, but do not take over, and nobody is stuck on top of something
{
  const herd = field(12)
  const count = {}
  let [busy, all, perched] = [0, 0, new Map()]
  const had = new Map()
  herd.live(600, () => {
    for (const o of herd.all) {
      all++
      if (o.habit) busy++
      if (o.habit && had.get(o) !== o.habit) count[o.habit.id] = (count[o.habit.id] || 0) + 1
      had.set(o, o.habit)
      perched.set(o, o.on ? (perched.get(o) || 0) + 1 / 60 : 0)
      assert.ok(perched.get(o) < 45, `${o.id} stays up there`)
    }
  })
  assert.ok(busy / all > 0.03 && busy / all < 0.45, `habits take ${busy / all}`)
  assert.ok(Object.keys(count).length >= 10, JSON.stringify(count))
  // As scenes for the travelling view
  let found = 0
  for (const m of herd.things.moments)
    for (const p of PLACES) {
      const cast = m.who(herd.all.filter(o => placeOf(o) === p.id))
      if (cast) {
        found++
        assert.ok(m.says(cast).includes(cast[0].name))
      }
    }
  assert.ok(found > 8)
  console.log(
    `things ok, ${played} habits of ${ids.length} creatures, the longest takes ${slowest.toFixed(0)} s, ${Math.round((busy / all) * 100)}% of the time,`,
    JSON.stringify(count)
  )
}
