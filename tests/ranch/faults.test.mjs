/* Faults that were found once, so they stay fixed */
import assert from 'node:assert/strict'
import { createHerd } from '../../page/ranch/herd.js'
import { MOVERS } from '../../page/ranch/movers.js'
import { BANK, HOMES, SOLID, WATER, LENGTH, placeOf } from '../../page/ranch/world.js'
import { bones } from '../../page/ranch/rig.js'
import { prepareSolid } from '../../page/ranch/solid.js'

function field(seed) {
  const herd = createHerd({
    room: { depth: BANK, left: 0, right: LENGTH, solid: SOLID, water: WATER, placeOf },
    random: () => (seed = (seed * 16807) % 2147483647) / 2147483647
  })
  for (const set of MOVERS) herd.add(bones(set.model), set, HOMES[set.model.id])
  return herd
}
const run = (herd, seconds) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    herd.step(1 / 60)
    herd.pose()
  }
}

// Pandafk dozes off at the first tap and opens again by itself
{
  const herd = field(3)
  const one = herd.all.find(o => o.id === 'pandafk')
  run(herd, 0.1)
  herd.poke(one)
  assert.ok(Number.isFinite(one.until) && one.opening === 0)
  let time = 0
  while (!one.opening && time < 30) {
    run(herd, 0.5)
    time += 0.5
  }
  assert.ok(time < 15, `shut for ${time} s`)
}
// Somebody at rest moves with the very first step after a bump
{
  const herd = field(5)
  const one = herd.all.find(o => o.id === 'rackox')
  for (const o of herd.all) o.quiet = true
  for (let i = 0; i < 1200 && !one.still; i++) run(herd, 0.1)
  assert.ok(one.still)
  one.until = 5
  const other = herd.all.find(o => o.id === 'orchestrich')
  Object.assign(other, { mode: 'air', still: false, x: one.x - one.r - other.r + 0.02, z: one.z, y: 0, vx: 5, vy: 1, vz: 0 })
  herd.step(1 / 60)
  assert.equal(one.mode, 'air')
  const { y } = one
  herd.step(1 / 60)
  assert.ok(one.y > y, 'it hangs for a while before it moves')
}
// Everybody has a picture with shut eyes
for (const { model } of MOVERS)
  assert.ok(
    prepareSolid(model).parts.some(p => p.shapes.some(s => s.closed)),
    `${model.id} sleeps with open eyes`
  )

// A card that opened before the drawing was ready holds the view all the same
{
  const element = () => ({
    style: {},
    classList: { add() {}, remove() {} },
    after() {},
    append() {},
    remove() {},
    setAttribute() {},
    addEventListener() {},
    getContext: () => ({ drawImage() {}, clearRect() {} })
  })
  const gl = new Proxy(
    {},
    {
      get: (t, k) =>
        (t[k] ??= /^[A-Z_0-9]+$/.test(k)
          ? k.length
          : k === 'getProgramParameter'
            ? () => 1
            : k === 'getActiveUniform'
              ? () => ({ name: 'x' })
              : k === 'canvas'
                ? { width: 880, height: 1718 }
                : () => (k.startsWith('create') || k.startsWith('get') ? {} : undefined))
    }
  )
  let frames = []
  let resized = null
  Object.assign(globalThis, {
    devicePixelRatio: 2,
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    requestAnimationFrame: f => frames.push(f),
    cancelAnimationFrame() {
      frames = []
    },
    ResizeObserver: class {
      constructor(f) {
        resized = f
      }
      observe() {}
    },
    document: { hidden: false, addEventListener() {}, createElement: element }
  })
  const { createStage } = await import('../../page/ranch/hub-stage.js')
  const canvas = {
    ...element(),
    clientWidth: 440,
    clientHeight: 859,
    width: 0,
    height: 0,
    getContext: () => gl,
    setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0 })
  }
  const said = []
  const stage = createStage({ canvas, onTap() {}, onMove() {}, onSay: words => said.push(words) })
  stage.hold(true)
  for (let i = 0; i < 100 && !frames.length; i++) await new Promise(r => setTimeout(r, 50))
  assert.ok(frames.length, 'the drawing got ready')
  let now = 1000
  const live = seconds => {
    for (let i = 0; i < seconds * 60; i++) {
      if (!frames.length) return
      now += 1000 / 60
      for (const f of frames.splice(0)) f(now)
    }
  }
  live(60)
  assert.deepEqual(said.filter(Boolean), [], 'the view travels under an open card')
  // The phone was turned: the picture gets the new shape
  const { SHARP } = await import('../../page/ranch/pace.js')
  Object.assign(canvas, { clientWidth: 859, clientHeight: 440 })
  resized()
  assert.deepEqual(
    [canvas.width, canvas.height],
    [859, 440].map(v => Math.round(v * SHARP)),
    'the map is stretched on a turned phone'
  )
}

// A picture that comes late and the next that hurries after it: the field takes even steps, and its clock stays right
{
  const { phone } = await import('./phone.mjs')
  const p = phone()
  for (let i = 0; i < 5; i++) p.picture()
  const [at, time] = [p.now, p.meadow.herd.time]
  const steps = []
  for (const gap of Array(30)
    .fill([1000 / 60, 26, 1000 / 30 - 26, 1000 / 60])
    .flat()) {
    const from = p.meadow.herd.time
    p.picture(gap)
    steps.push(Math.round((p.meadow.herd.time - from) * 60))
  }
  assert.ok(
    steps.every(s => s === 1),
    `steps of ${steps.join(' ')}`
  )
  assert.ok(Math.abs(p.meadow.herd.time - time - (p.now - at) / 1000) < 0.03, 'the clock of the field runs away')
  const from = p.meadow.herd.time
  p.picture(1000 / 30)
  assert.equal(Math.round((p.meadow.herd.time - from) * 60), 2, 'a picture that never came is made up for')
}

// Whatever slows the phone down, the picture keeps its size: a new one is a hitch of its own
{
  const { phone } = await import('./phone.mjs')
  for (const costly of [false, true]) {
    const p = phone({ even: true })
    const real = performance.now
    let clock = 0
    performance.now = () => (clock += costly ? 12 : 0) // every look at the clock takes so long: light or heavy work
    const size = p.size()
    for (let round = 0; round < 16; round++) {
      const way = round % 2 ? 25 : -25
      let x = round % 2 ? 40 : 400
      p.finger('pointerdown', x, 840, p.now)
      for (let i = 0; i < 14; i++) {
        if (i < 11) x += way
        p.finger('pointermove', x, 840, p.now + 8)
        p.picture(1000 / 30)
        assert.equal(p.size(), size)
      }
      p.finger('pointerup', x, 840, p.now + 4)
      for (let i = 0; i < 9; i++) {
        p.picture(1000 / 30)
        assert.equal(p.size(), size)
      }
    }
    performance.now = real
  }
  // Turned in the middle of a slide: the new shape waits for its end
  const p = phone({ even: true })
  p.finger('pointerdown', 400, 840, p.now)
  p.finger('pointermove', 300, 840, p.now + 8)
  p.picture()
  const before = p.size()
  p.turn(859, 440)
  p.meadow.fit()
  p.picture()
  assert.equal(p.size(), before)
  p.finger('pointerup', 300, 840, p.now + 200)
  for (let i = 0; i < 400; i++) p.picture()
  assert.notEqual(p.size(), before)
}

// Only what really happens calls somebody away from a habit, never a scene that is just play now
{
  const { createDirector } = await import('../../page/ranch/moments.js')
  for (const [why, calls] of [
    ['play', false],
    [true, true]
  ]) {
    const one = { id: 'a', mode: 'rest', on: {}, habit: {}, y: 0, opening: 1, feeling: { mood: 'fine' } }
    let wanted = 0
    const director = createDirector({
      all: [one],
      hands: {
        want: () => {
          wanted++
        }
      },
      placeOf: () => 'daily',
      random: () => 0.5,
      moments: [{ id: 'photo', place: 'daily', who: ['a'], when: () => why }]
    })
    for (let i = 0; i < 20; i++) director.step(1, 'daily', false)
    assert.equal(wanted > 0, calls, `why: ${why}`)
  }
}
console.log('review ok')
process.exit()
