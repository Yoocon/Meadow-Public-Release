/* Status to feelings, and whether the herd acts on them */
import assert from 'node:assert/strict'
import { feelingOf, feelings, allWell } from '../../page/ranch/status.js'
import { createSample, STATES, WHO } from './sample.js'
import { createHerd } from '../../page/ranch/herd.js'
import { MOVERS } from '../../page/ranch/movers.js'
import { BANK, HOMES, SOLID, WATER, LENGTH, placeOf } from '../../page/ranch/world.js'
import { bones } from '../../page/ranch/rig.js'

const base = { id: 'komga', mood: 'ok', stats: { cpu: 0.04, disk: 0.4 }, usual: { cpu: 0.04 }, needs: [], lately: {}, failing: 0 }
const mood = (more, all = []) => feelingOf({ ...base, ...more }, all, 1000)
assert.equal(mood({}).mood, 'fine')
assert.equal(mood({ mood: 'trouble' }).mood, 'trouble')
assert.equal(mood({ mood: 'trouble', stats: { disk: 0.95 } }).mood, 'full')
assert.equal(mood({ mood: 'trouble', stats: {}, limits: { hot: 88 } }).mood, 'hot')
assert.equal(mood({ mood: 'warn', failing: 0.3 }).mood, 'shaky')
assert.equal(mood({ needs: ['drives'] }, [{ id: 'drives', creature: 'plattersnail', mood: 'trouble' }]).mood, 'worried')
assert.deepEqual(mood({ needs: ['drives'] }, [{ id: 'drives', creature: 'plattersnail', mood: 'trouble' }]).misses, ['plattersnail'])
assert.equal(mood({ update: { to: '2' } }).puzzled, true)
assert.equal(mood({ lately: { restart: 900 } }).proud, true)
assert.equal(mood({ lately: { restart: 900 }, mood: 'trouble' }).proud, false)
assert.equal(mood({ mood: 'unknown', stats: {}, usual: {} }).pace, 1, 'nothing measured, nothing guessed')

const sample = createSample({})
assert.equal(feelings(sample.residents()).size, 32)
assert.ok(allWell(sample.residents()))
sample.set('drives', 'down')
assert.ok(!allWell(sample.residents()))

// Every state on every creature: nothing breaks, and the ones that should show something do
let seed = 5
const herd = createHerd({
  room: { depth: BANK, left: 0, right: LENGTH, solid: SOLID, water: WATER, placeOf },
  random: () => (seed = (seed * 16807) % 2147483647) / 2147483647
})
for (const set of MOVERS) herd.add(bones(set.model), set, HOMES[set.model.id])
const signs = {}
for (const s of STATES) {
  for (const id of Object.keys(WHO)) if (sample.residents().some(r => r.id === id)) sample.set(id, s.id)
  herd.feel(feelings(sample.residents()))
  for (let t = 0; t < 15; t += 1 / 60) {
    herd.step(1 / 60)
    herd.pose()
    for (const o of herd.all) {
      if (o.sign) (signs[s.id] ||= new Set()).add(o.sign.kind)
      assert.ok([o.x, o.y, o.z, o.state.turn, ...o.mover.squash].every(Number.isFinite), `${o.name} ${s.id}`)
    }
  }
}
assert.ok(signs.update?.has('ask'))
assert.ok(signs.updated.has('tick'))
assert.ok(signs.full.has('box'))
assert.ok(signs.shaky.has('bang'))
assert.ok(!signs.fine && !signs.off, 'nothing to say when all is well')

// Apps that rely on each other look each other up, and the worried ones go and look
sample.reset()
sample.set('drives', 'down')
herd.feel(feelings(sample.residents()))
let visits = 0
for (let t = 0; t < 90 && !visits; t += 1 / 60) {
  herd.step(1 / 60)
  visits += herd.all.some(o => o.goal?.why === 'worry')
}
assert.ok(visits, 'nobody went to look')
console.log(
  'moods ok',
  Object.entries(signs)
    .map(([k, v]) => `${k}: ${[...v]}`)
    .join(', ')
)
