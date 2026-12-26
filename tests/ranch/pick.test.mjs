/* Who lives on the ranch: nobody without a pick, and coming and going in the middle of everything. */
import assert from 'node:assert/strict'
import { APPS_WITH_THEIR_OWN, pairUp, suits } from '../../page/ranch/cast.js'
import { ROSTER, who } from '../../page/ranch/roster.js'
import { creatureOf, eventsOf, feelings, LIVES } from '../../page/ranch/status.js'
import { MOVERS } from '../../page/ranch/movers.js'
import { createHerd } from '../../page/ranch/herd.js'
import { bones } from '../../page/ranch/rig.js'
import { inItsWords } from '../../page/ranch/moments.js'
import { BANK, HOMES, LENGTH, SOLID, WATER, BLOOMS, placeOf } from '../../page/ranch/world.js'

const known = ROSTER.map(c => c.id)
const thing = (title, more = {}) => ({ source: title, kind: 'docker', name: title, app: null, title, does: '', ...more })

// A pick is what counts. A name nobody knows, or none, is no creature and no error
assert.equal(creatureOf({ id: 'plex', creature: 'woolder', source: 'docker/plex' }), 'woolder')
for (const creature of ['none', 'dragon', '', undefined, null, 7, '__proto__'])
  assert.equal(creatureOf({ id: 'jellyfin', creature, source: 'docker/jellyfin' }), null)
assert.equal(creatureOf(undefined), null)
assert.equal(creatureOf({ id: 'constructor' }), null)
assert.equal(feelings([{ id: 'x', source: 'x', creature: 'dragon', mood: 'ok' }]).size, 0)
assert.deepEqual(
  eventsOf([{ id: 'x', source: 'x', creature: 'dragon', mood: 'ok' }], [{ id: 'x', source: 'x', creature: 'dragon', mood: 'trouble' }]),
  []
)
for (const id of Object.values(LIVES)) assert.ok(who(id), id)

// The list to pick from
assert.equal(ROSTER.length, MOVERS.length)
for (const c of ROSTER) assert.ok(c.name && c.for && c.place, c.id)
assert.deepEqual(new Set(Object.values(APPS_WITH_THEIR_OWN)), new Set(known), 'every creature suits some app')

// Suggestions
assert.deepEqual(suits(thing('x', { app: 'jellyfin' })), ['projelly'])
assert.deepEqual(suits(thing('Home Assistant')), ['beavolt'])
assert.equal(suits(thing('x1', { does: 'Scans and keeps documents' }))[0], 'pagolin')
assert.equal(suits(thing('home', { kind: 'node' }))[0], 'rackox')
assert.ok(!suits(thing('x3', { does: 'Reads the address book' })).includes('adeater'), 'only whole words count')
for (const odd of ['zzz', '', '__proto__', 'constructor', '<b>x</b>', 'ü 🐳']) assert.deepEqual(suits(thing(odd)), [], odd)
assert.deepEqual(suits({}), [])
const pairs = pairUp(
  [thing('plex'), thing('jellyfin'), thing('zzz'), thing('immich')],
  known.filter(id => id !== 'cameraleon')
)
assert.equal(pairs.size, new Set(pairs.values()).size, 'nobody twice')
assert.deepEqual([...pairs], [['plex', 'projelly']])

// The scenes speak of the app that is connected
assert.equal(inItsWords('Jellyfin is playing something', [{ id: 'projelly', app: 'Plex' }]), 'Plex is playing something')
assert.equal(inItsWords('Jellyfin is playing something', [{ id: 'projelly', app: '$& <b>' }]), '$& <b> is playing something')

// Coming and going for ten minutes of life, scenes and habits included
let seed = 5
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const herd = createHerd({ room: { depth: BANK, left: 0, right: LENGTH, solid: SOLID, water: WATER, blooms: BLOOMS, placeOf }, random })
const settle = m => herd.add(bones(m.model), m, HOMES[m.model.id], 1)
let scenes = 0
herd.direct(m => {
  if (m) scenes++
})
let [came, left, inScene, inHabit] = [0, 0, 0, 0]
for (let t = 0; t < 600 * 4; t++) {
  herd.place = ['base', 'daily', 'media', 'workshop'][Math.floor(t / 240) % 4]
  if (t % 8 === 0) {
    const out = MOVERS.filter(m => !herd.all.some(o => o.id === m.model.id))
    if (out.length && (herd.all.length < 12 || random() < 0.5)) {
      settle(out[Math.floor(random() * out.length)])
      came++
    } else {
      const one = (random() < 0.5 && herd.cast[0]) || herd.all.find(o => o.habit) || herd.all[Math.floor(random() * herd.all.length)]
      if (one.cast) inScene++
      if (one.habit) inHabit++
      herd.remove(one)
      left++
      assert.ok(!herd.all.includes(one) && !herd.cast.includes(one))
      assert.ok(herd.all.every(o => !o.touching.has(one) && o.goal?.who !== one && !o.pals.includes(one)))
    }
    if (t % 80 === 0) herd.touch()
  }
  herd.step(0.25)
  herd.pose()
  for (const o of herd.all) assert.ok([o.x, o.y, o.z, o.state.turn].every(Number.isFinite), o.id)
}
assert.ok(inScene > 3 && inHabit > 3 && scenes > 5, `${inScene} ${inHabit} ${scenes}`)
for (const one of [...herd.all]) herd.remove(one)
herd.step(1)
assert.equal(herd.all.length, 0)
console.log(`pick: all good. ${came} came, ${left} left, ${inScene} of them out of a scene and ${inHabit} out of a habit`)
