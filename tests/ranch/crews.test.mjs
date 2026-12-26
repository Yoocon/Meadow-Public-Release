/* The nine of ranch-crew.js, street-crew.js and hill-crew.js. */
import assert from 'node:assert/strict'
import { MOVERS } from '../../page/ranch/movers.js'
import { CREWS } from '../../page/ranch/ranch.js'
import { COPY_AT } from '../../page/ranch/ranch-crew.js'
import { prepareSolid } from '../../page/ranch/solid.js'
import { gather } from '../../page/ranch/gather.js'
import { createMover, animate } from '../../page/ranch/motion.js'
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

// Light, few enough parts for the graphics chip, on the ground, and able to do all of their tricks
for (const { id } of CREWS) {
  const { model, tricks, poke, ...set } = of(id)
  const ready = prepareSolid(model)
  assert.ok(ready.faces <= 480 && model.parts.length <= 20, `${id}: ${ready.faces} triangles, ${model.parts.length} parts`)
  assert.ok(gather(ready).lids.length >= 1, `${id} can shut its eyes`)
  const mover = createMover(bones(model), set)
  for (const trick of [...tricks, poke, 'spread'].filter(t => t !== 'open')) {
    if (trick === 'spread' && !mover.pose.wingL) continue
    for (const trickAt of [0, 0.3, 0.7, 1]) {
      animate(mover, { ...still, trick, trickAt })
      assert.ok(
        mover.parts.every(v => Number.isFinite(v)),
        `${id} ${trick}`
      )
    }
  }
}

const lowest = (mover, ready, name) => {
  const i = ready.parts.findIndex(p => p.name === name),
    m = mover.parts.subarray(i * 12, i * 12 + 12)
  let low = 9
  for (const { pos } of ready.parts[i].shapes)
    for (let k = 0; k < pos.length; k += 3) low = Math.min(low, m[4] * pos[k] + m[5] * pos[k + 1] + m[6] * pos[k + 2] + m[7])
  return low
}
{
  // The copy: both shut their eyes, it does what the big one does, and it lands on the grass, not in it
  const { model, ...set } = of('duplikit')
  const ready = prepareSolid(model)
  assert.equal(
    ready.parts
      .filter(p => ['head', 'miniHead'].includes(p.name))
      .flatMap(p => p.shapes)
      .filter(s => s.closed).length,
    2
  )
  const mover = createMover(bones(model), set)
  animate(mover, { ...still, puzzled: 1 })
  assert.deepEqual(mover.pose.miniHead.turn, mover.pose.head.turn)
  for (const side of [1, -1])
    for (const [at, high] of [
      [0, COPY_AT],
      [0.32, 0],
      [0.7, 0],
      [0.999, COPY_AT]
    ]) {
      animate(mover, { ...still, trick: 'copyhop', trickAt: at, side })
      assert.ok(Math.abs(lowest(mover, ready, 'mini') - high) < 0.02, `copy at ${at}: ${lowest(mover, ready, 'mini')}`)
    }
}
{
  // It only jumps down where there is room, on the free side, and never from high up
  const { model, ...set } = of('duplikit')
  const herd = createHerd({ room: { depth: BANK, left: 0, right: LENGTH, solid: [], water: WATER, placeOf }, random: () => 0.7 })
  const [cat, other, third] = [
    herd.add(bones(model), set, [6, 4, 1]),
    ...['thermoose', 'rackox'].map(id => herd.add(bones(of(id).model), of(id), [20, 4, 1]))
  ]
  const jump = () => {
    cat.state.trick = null
    cat.state.turn = 0
    cat.mode = 'rest'
    herd.trick(cat, 'copyhop')
    return [cat.state.trick, cat.state.side]
  }
  assert.deepEqual(jump(), ['copyhop', 1])
  Object.assign(other, { x: 7.1, z: 4.4 })
  assert.deepEqual(jump(), ['copyhop', -1])
  Object.assign(third, { x: 4.9, z: 4.4 })
  assert.equal(jump()[0], 'listen')
  other.x = third.x = 20
  cat.y = 0.6
  assert.equal(jump()[0], 'listen')
}
{
  // The sign tips back in a nap and stands again afterwards
  const rhino = of('rhinope'),
    mover = createMover(bones(rhino.model), rhino)
  animate(mover, { ...still, nap: 1 })
  assert.ok(mover.pose.crest.turn[0] < -0.8)
  animate(mover, { ...still, trick: 'halt', trickAt: 1 })
  assert.ok(Math.abs(mover.pose.crest.turn[0]) < 0.01)
}
{
  // Off, the panda sits with its lamps dark and its eyes shut. On, both change
  const { model, ...set } = of('pandafk')
  const herd = createHerd({ room: { depth: BANK, left: 0, right: LENGTH, solid: [], water: WATER, placeOf }, random: () => 0.7 })
  const panda = herd.add(bones(model), set, [36, 4, 1])
  const wait = () => {
    for (let i = 0; i < 90; i++) herd.step(1 / 60)
    herd.pose()
    return [Boolean(panda.state.shut), Math.round(panda.mover.fold)]
  }
  herd.trick(panda, 'open')
  assert.deepEqual(wait(), [true, 1])
  herd.trick(panda, 'open')
  Object.assign(panda, { still: false, blink: 9 })
  assert.deepEqual(wait(), [false, 0])
}
console.log('crews ok')
