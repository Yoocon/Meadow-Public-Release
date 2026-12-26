/* What Vacuphant sweeps up, and the statue. */
import assert from 'node:assert/strict'
import { MOVERS } from '../../page/ranch/movers.js'
import { prepareSolid } from '../../page/ranch/solid.js'
import { gather } from '../../page/ranch/gather.js'
import { createMover, animate, TRICKS } from '../../page/ranch/motion.js'
import { createHerd } from '../../page/ranch/herd.js'
import { bones } from '../../page/ranch/rig.js'
import { BANK, LENGTH, WATER, placeOf } from '../../page/ranch/world.js'

const of = id => MOVERS.find(m => m.model.id === id)
const still = {
  turn: 0,
  phase: 0,
  go: 0,
  run: 0,
  fly: 0,
  time: 0,
  alive: 1,
  held: 0,
  air: 0,
  press: 0,
  swing: 0,
  tumble: 0,
  up: 0,
  open: 1,
  trick: null,
  trickAt: 0,
  side: 1,
  angry: 0,
  tired: 0,
  puzzled: 0,
  sad: 0,
  heavy: 0,
  gone: 0,
  wade: 0,
  flop: 0,
  lies: 0,
  slap: 0,
  nap: 0,
  tilt: 0,
  breath: 0
}

for (const [id, before] of [
  ['vacuphant', 480],
  ['gawkoyle', 456]
]) {
  const { model, tricks, poke } = of(id),
    ready = prepareSolid(model)
  assert.ok(ready.faces <= before && model.parts.length <= 20, `${id}: ${ready.faces} triangles, ${model.parts.length} parts`)
  assert.ok(gather(ready).lids.length >= 1, `${id} can shut its eyes`)
  for (const t of [...tricks, poke, 'spread']) assert.ok(TRICKS[t], t)
}

const reach = (mover, ready, name) => {
  // the lowest point of a part, how big it is, and where it stands
  const i = ready.parts.findIndex(p => p.name === name),
    m = mover.parts.subarray(i * 12, i * 12 + 12)
  const all = ready.parts[i].shapes.flatMap(({ pos }) =>
    Array.from({ length: pos.length / 3 }, (_, k) =>
      [0, 1, 2].map(r => m[r * 4] * pos[k * 3] + m[r * 4 + 1] * pos[k * 3 + 1] + m[r * 4 + 2] * pos[k * 3 + 2] + m[r * 4 + 3])
    )
  )
  const [low, high] = [0, 1, 2].reduce(
    ([a, b], d) => [
      [...a, Math.min(...all.map(p => p[d]))],
      [...b, Math.max(...all.map(p => p[d]))]
    ],
    [[], []]
  )
  return { low: low[1], wide: Math.max(...high.map((v, d) => v - low[d])), x: (low[0] + high[0]) / 2, z: (low[2] + high[2]) / 2 }
}
{
  // The hose stays on the grass on its way, the films lie on it too, each one is gone once the mouth has passed, and none is there before and after
  const { model, ...set } = of('vacuphant'),
    ready = prepareSolid(model),
    mover = createMover(bones(model), set)
  const at = t => {
    animate(mover, { ...still, trick: 'sweep', trickAt: t })
    return name => reach(mover, ready, name)
  }
  for (const t of [0.12, 0.2, 0.3, 0.45, 0.6, 0.7]) assert.ok(Math.abs(at(t)('trunk').low) < 0.03, `hose at ${t}: ${at(t)('trunk').low}`)
  for (const [film, there, gone] of [
    ['filmA', 0.28, 0.39],
    ['filmB', 0.42, 0.53],
    ['filmC', 0.56, 0.67]
  ]) {
    animate(mover, still)
    assert.ok(reach(mover, ready, film).wide < 0.01, `${film} hides`)
    for (const t of [0, gone, 0.999]) assert.ok(at(t)(film).wide < 0.01, `${film} at ${t}`)
    const f = at(there)(film)
    assert.ok(f.wide > 0.15 && f.low > -0.02 && f.low < 0.04, `${film} at ${there}: ${JSON.stringify(f)}`)
    assert.ok(f.z > 0.6, `${film} lies in front of it`)
  }
}
{
  // It turns to where there is room, and does something else where there is none
  const { model, ...set } = of('vacuphant')
  const herd = createHerd({ room: { depth: BANK, left: 0, right: LENGTH, solid: [], water: WATER, placeOf }, random: () => 0.7 })
  const [sweeper, ...others] = [
    herd.add(bones(model), set, [6, 4, 1]),
    ...['thermoose', 'rackox', 'dashmite', 'padillo'].map(id => herd.add(bones(of(id).model), of(id), [20, 4, 1]))
  ]
  const sweep = () => {
    sweeper.state.trick = null
    sweeper.state.turn = sweeper.aim = 0
    sweeper.mode = 'rest'
    herd.trick(sweeper, 'sweep')
    return [sweeper.state.trick, sweeper.aim]
  }
  assert.deepEqual(sweep(), ['sweep', 0])
  Object.assign(others[0], { x: 6.2, z: 5.2 })
  {
    const [trick, aim] = sweep()
    assert.equal(trick, 'sweep')
    assert.notEqual(aim, 0)
  }
  ;[
    [6, 5.1],
    [7.1, 4.6],
    [5, 4.7],
    [4.9, 3.9]
  ].forEach(([x, z], i) => Object.assign(others[i], { x, z }))
  assert.equal(sweep()[0], 'perk')
}
{
  // The statue: eyes shut while all is well, open when it wakes, when somebody touches it, and when its app is at work or in trouble
  const { model, ...set } = of('gawkoyle')
  const herd = createHerd({ room: { depth: BANK, left: 0, right: LENGTH, solid: [], water: WATER, placeOf }, random: () => 0.7 })
  const statue = herd.add(bones(model), set, [6, 4, 0])
  const eyes = change => {
    Object.assign(statue, { mode: 'rest', still: false, until: 9, blink: 3, awake: 0, sign: null }, change)
    statue.state.trick = change?.trick || null
    statue.state.trickAt = change?.at || 0
    statue.trickLong = 3.4
    herd.step(1 / 60)
    return !statue.state.shut
  }
  const mood = lead => ({ feeling: { ...statue.feeling, mood: lead } })
  assert.equal(eyes(mood('fine')), false)
  assert.equal(eyes({ ...mood('fine'), trick: 'wake', at: 0.5 }), true)
  assert.equal(eyes({ ...mood('fine'), trick: 'wake', at: 0.01 }), false)
  assert.equal(eyes({ ...mood('fine'), trick: 'stare', at: 0.5 }), true)
  assert.equal(eyes({ ...mood('fine'), awake: 2 }), true)
  for (const lead of ['busy', 'trouble', 'shaky', 'worried']) assert.equal(eyes(mood(lead)), true, lead)
  assert.equal(eyes(mood('asleep')), false)
}
console.log('sweep ok')
