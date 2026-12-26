/* The scenes with an open cast. Give it a number and a count to run only that part   `0 4`, `1 4`, ... at the same time are quicker than all in one go.
 * Each one plays to its end with many handfuls of creatures, at 60 and at 30 pictures a second, by day and by night. Nobody breaks, gets stuck, stays in the air or keeps a toy. */
import assert from 'node:assert/strict'
import { createHerd } from '../../page/ranch/herd.js'
import { MOVERS } from '../../page/ranch/movers.js'
import { OPEN } from '../../page/ranch/open-scenes.js'
import { GROUPS } from '../../page/ranch/group-scenes.js'
import { BANK, HOMES, SOLID, WATER, LENGTH, PLACES, placeOf, pathAt } from '../../page/ranch/world.js'
import { bones } from '../../page/ranch/rig.js'

const TOPS = Object.fromEntries(
  await (async () => {
    const { loadArt } = await import('../../page/ranch/art.js')
    const art = await loadArt(MOVERS.map(m => m.model))
    return MOVERS.map(m => [m.model.id, art.creatures[m.model.id].top])
  })()
)
const chance = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647
export const FINE = { mood: 'fine', pace: 1, misses: [], down: false, puzzled: false, proud: false, heavy: 0, nap: false, line: '' }
/** A field with these creatures, all of them at one place when `at` is given. */
export function field(ids, { seed = 3, at = null, fps = 60 } = {}) {
  const random = chance(seed)
  const herd = createHerd({ room: { depth: BANK, left: 0, right: LENGTH, solid: SOLID, water: WATER, placeOf, road: pathAt }, random })
  const homes = PLACES.map(p => ({ ...p, spots: MOVERS.map(m => HOMES[m.model.id]).filter(h => h[2] && placeOf({ x: h[0] }) === p.id) }))
  ids.forEach((id, i) => {
    const set = MOVERS.find(m => m.model.id === id)
    let home = HOMES[id]
    const there = homes.find(p => p.id === at)
    if (there && home[2] && !set.swims && placeOf({ x: home[0] }) !== at) {
      const [x, z] = there.spots[i % there.spots.length]
      home = [x + random() - 0.5, z, 1.6]
    }
    herd.add(bones(set.model), set, home, TOPS[id])
  })
  const director = herd.direct()
  const feel = (moods = {}, events = [], well = Object.keys(moods).length === 0) =>
    herd.feel(
      new Map(herd.all.map(o => [o.id, { id: o.id, app: o.name, does: '', needs: [], feeling: { ...FINE, ...moods[o.id] } }])),
      events,
      well
    )
  feel()
  let n = 0
  const step = (seconds, until = () => false) => {
    let t = 0
    for (; t < seconds && !until(); t += 1 / fps) {
      herd.step(1 / fps)
      if (n++ % 3) continue
      herd.pose()
      for (const o of herd.all)
        assert.ok(
          [o.x, o.y, o.z, o.state.turn, ...o.mover.parts, ...o.mover.squash, o.mover.root.up].every(Number.isFinite) &&
            o.x > 0 &&
            o.x < LENGTH &&
            o.y >= 0 &&
            o.y < 9,
          `${director.now?.id}: ${o.name} ${o.x} ${o.y} ${o.z}`
        )
      assert.ok(
        herd.bits.list.length < 110 && herd.bits.list.every(b => Number.isFinite(b.x + b.y + b.z)),
        `${director.now?.id}: ${herd.bits.list.length} bits`
      )
    }
    return t
  }
  return { herd, director, feel, step, random, place: placeOf }
}
export const ALL = MOVERS.map(m => m.model.id)
/** What has to have happened. */
const NEWS = {
  parade: h => [{ what: 'backup', id: h.all[0].id }],
  present: h => [{ what: 'updated', id: h.all[0].id }],
  handover: h => (h.all.length > 1 ? [{ what: 'handover', id: h.all[0].id, to: h.all[1].id, thing: 'request' }] : [])
}

/** Plays it once and says how long it took and who was in it, or null when it cannot be with these. */
export function run(m, f, at, wait = 12) {
  const { herd, director, feel, step } = f
  herd.place = at
  director.led = true
  if (m.id === 'fire') herd.night = 1
  step(1.5)
  feel({}, NEWS[m.id]?.(herd) || [])
  let begun = false
  step(wait, () => (begun = director.play(m.id, at)))
  if (!begun) return null
  const who = director.cast.map(o => o.id)
  const from = Object.fromEntries(director.cast.map(o => [o.id, [o.x, o.z]]))
  let high = 0
  const long = step(90, () => {
    high = Math.max(high, ...director.cast.map(o => o.y))
    return director.now?.id !== m.id
  })
  assert.ok(
    long < (m.id === 'parade' ? 75 : m.id === 'fire' || m.id === 'totem' ? 50 : 32),
    `${m.id} takes ${long.toFixed(0)} s with ${who}`
  )
  assert.ok(
    herd.all.every(o => !o.cast && !o.on?.back),
    `${m.id}: somebody is left over`
  )
  const cast = herd.all.filter(o => who.includes(o.id))
  step(2.5)
  assert.ok(
    cast.every(o => !o.tempo && (o.on || o.set.swims || o.y < (o.set.hover || 0) + 1.2)),
    `${m.id}: ${cast.filter(o => o.tempo || o.y > 1.2).map(o => `${o.id} ${o.y} ${o.tempo}`)}`
  )
  assert.ok(!herd.bits.list.some(b => b.prop), `${m.id}: a toy is left`)
  return { long, who, high, from }
}

if (process.argv[1]?.endsWith('scenes.test.mjs')) {
  const [part = 0, of = 1] = process.argv.slice(2).map(Number)
  const SCENES = [...OPEN, ...GROUPS]
  for (const m of SCENES.filter((_, i) => i % of === part)) {
    const seen = { played: 0, tried: 0, long: 0, who: new Set() }
    const random = chance(11)
    const some = n => [...ALL].sort(() => random() - 0.5).slice(0, n)
    const crowds = [
      ALL,
      ALL.slice(0, 32),
      some(5),
      some(5),
      some(5),
      some(5),
      some(9),
      some(9),
      some(14),
      some(3),
      some(2),
      some(1),
      ['slowtome', 'gawkoyle', 'narwave'],
      ['plattersnail', 'boacrush', 'nibslug', 'rackox', 'orchestrich']
    ]
    crowds.forEach((ids, i) => {
      const all = ids.length > 20
      for (const at of all ? PLACES.map(p => p.id) : [PLACES[i % 4].id]) {
        const f = field(ids, { seed: 5 + i, at: all ? null : at, fps: i % 2 ? 30 : 60 })
        const got = run(m, f, at, all ? 12 : 6)
        seen.tried++
        if (!got) continue
        seen.played++
        seen.long = Math.max(seen.long, got.long)
        got.who.forEach(id => seen.who.add(id))
      }
    })
    assert.ok(seen.played > 0, `${m.id} never plays`)
    console.log(`${m.id}: ${seen.played} of ${seen.tried} crowds, ${seen.who.size} different creatures, at most ${seen.long.toFixed(0)} s`)
  }
}
