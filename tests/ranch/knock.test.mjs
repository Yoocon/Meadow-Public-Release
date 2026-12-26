/* A creature in the hand knocks into others */
import assert from 'node:assert/strict'
import { createHerd } from '../../page/ranch/herd.js'
import { MOVERS } from '../../page/ranch/movers.js'
import { BANK, HOMES, SOLID, WATER, LENGTH, placeOf } from '../../page/ranch/world.js'
import { bones } from '../../page/ranch/rig.js'

const mood = (mood, more = {}) => ({ mood, pace: 1, heavy: 0, puzzled: false, proud: false, down: false, ...more })
function field(seed = 11) {
  const herd = createHerd({
    room: { depth: BANK, left: 0, right: LENGTH, solid: SOLID, water: WATER, placeOf },
    random: () => (seed = (seed * 16807) % 2147483647) / 2147483647
  })
  for (const set of MOVERS) herd.add(bones(set.model), set, HOMES[set.model.id])
  const who = Object.fromEntries(herd.all.map(o => [o.id, o]))
  const live = (seconds, each) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      herd.step(1 / 60)
      herd.pose()
      for (const o of herd.all)
        assert.ok(
          [o.x, o.y, o.z, ...o.mover.parts, ...Object.values(o.state).filter(v => typeof v === 'number')].every(Number.isFinite) &&
            o.x > 0 &&
            o.x < LENGTH &&
            o.z >= 0 &&
            o.z <= BANK + 0.01 &&
            o.y >= 0 &&
            o.y < 9,
          `${o.name} is lost: ${[o.x, o.y, o.z, o.mode, o.vx, o.vz]}`
        )
      each?.()
    }
  }
  /** Everybody else far away and calm, these ones at a spot in the open. */
  const only = (...spots) => {
    herd.all.forEach((o, i) => {
      o.until = 99
      if (o.home[2] && !spots.some(s => s[0] === o))
        Object.assign(o, { x: 1.2 + (i % 8) * 1.6, z: 0.8 + Math.floor(i / 8) * 1.7, mode: 'rest', goal: null })
    })
    for (const [o, x, z] of spots) Object.assign(o, { x, z, y: 0, vx: 0, vz: 0, mode: 'rest', goal: null, until: 99, aim: 0 })
  }
  /** Carries it from one spot to another at some speed, calling `each` at every step. */
  const carry = (one, from, to, speed, each) => {
    herd.pick(one, from)
    Object.assign(one, { x: from[0], y: from[1], z: from[2], from: [from[0], from[2]] })
    live(0.2)
    const far = Math.hypot(to[0] - from[0], to[2] - from[2])
    for (let go = 0; go < far; go += speed / 60) {
      const t = go / far
      one.hand = from.map((v, i) => v + (to[i] - v) * t)
      live(1 / 60, each)
    }
    one.hand = to
  }
  return { herd, who, live, only, carry }
}
const Z = 5
const feels = (one, m) => {
  one.feeling = mood(m)
}

// A nudge: it looks, or does something of its own, and stays on the ground
{
  const { who, only, carry, live } = field()
  only([who.orchestrich, 24, Z])
  let [high, tricks] = [0, new Set()]
  const see = () => {
    high = Math.max(high, who.orchestrich.y)
    if (who.orchestrich.state.trick) tricks.add(who.orchestrich.state.trick)
  }
  carry(who.dishund, [21, 0.5, Z], [23.6, 0.5, Z], 0.8, see)
  live(0.4, see)
  assert.ok(high < 0.05 && tricks.size, `a nudge: ${high.toFixed(2)} up, ${[...tricks]}`)
  assert.ok(who.orchestrich.x > 24.02, 'it gives way')
  // Leaning on it: after a while it walks off
  let walked = false
  live(2.5, () => {
    walked ||= who.orchestrich.mode === 'go'
  })
  assert.ok(walked, 'it steps aside')
}

// A hard swing: off its feet, away from the blow, on its feet again
const thrown = (id, by, speed) => {
  const { who, only, carry, live } = field()
  only([who[id], 21, Z])
  let [high, far, turned, answers, signs] = [0, 0, 0, [], new Set()]
  const o = who[id]
  const see = () => {
    high = Math.max(high, o.y)
    far = Math.max(far, o.x - 21)
    turned = Math.max(turned, Math.abs(o.state.tumble))
    if (o.state.trick && answers.at(-1) !== o.state.trick) answers.push(o.state.trick)
    if (o.sign) signs.add(o.sign.kind)
  }
  carry(who[by], [18, 0.4, Z], [21.6, 0.4, Z], speed, see)
  live(2.5, see)
  assert.ok(o.mode !== 'air' && o.state.tumble === 0, `${id} stands again`)
  return { high, far, turned, answers, signs, held: who[by] }
}
const light = thrown('orchestrich', 'rackox', 9)
assert.ok(
  light.high > 0.25 && light.far > 0.8 && light.turned > 1,
  `orchestrich: ${light.high.toFixed(2)} up, ${light.far.toFixed(2)} away, turned ${light.turned.toFixed(2)}`
)
assert.ok(light.answers.includes('dizzy') && light.signs.has('ask'))
const heavy = thrown('rackox', 'orchestrich', 9)
assert.ok(heavy.far < light.far * 0.75 && heavy.high < light.high, `weight counts: ${heavy.far.toFixed(2)} and ${light.far.toFixed(2)}`)
const soft = thrown('orchestrich', 'rackox', 2.5)
assert.ok(soft.far < light.far, 'speed counts')

// Too high or too far behind: no touch
for (const [y, z] of [
  [2.4, Z],
  [0.5, Z - 2.4]
]) {
  const { who, only, carry } = field()
  only([who.orchestrich, 24, Z])
  carry(who.dishund, [21, y, z], [27, y, z], 6)
  assert.ok(
    !who.orchestrich.state.trick && who.orchestrich.y === 0 && who.orchestrich.x === 24 && !who.orchestrich.push,
    `no touch at ${y}, ${z}`
  )
}

// So quick that it is on the other side within a few steps
{
  const { who, only, live, herd } = field()
  only([who.orchestrich, 24, Z])
  let high = 0
  herd.pick(who.dishund, [21, 0.5, Z])
  Object.assign(who.dishund, { x: 21, y: 0.5, z: Z })
  live(0.2)
  who.dishund.hand = [31, 0.5, Z]
  live(0.6, () => {
    high = Math.max(high, who.orchestrich.y)
  })
  assert.ok(high > 0.2, 'nobody is passed through')
}

// One swing through three of them: each takes it once
{
  const { who, only, carry, live } = field()
  only([who.orchestrich, 23, Z], [who.vacuphant, 24.6, Z], [who.pelipost, 26.2, Z])
  const three = [who.orchestrich, who.vacuphant, who.pelipost]
  const blows = new Map(three.map(o => [o, 0]))
  const flying = new Map()
  const see = () => {
    for (const o of three) {
      if (o.mode === 'air' && !flying.get(o)) blows.set(o, blows.get(o) + 1)
      flying.set(o, o.mode === 'air')
    }
  }
  carry(who.rackox, [21, 0.4, Z], [27.5, 0.4, Z], 7, see)
  live(0.3, see)
  assert.ok(
    [...blows.values()].every(n => n >= 1),
    [...blows.values()].join()
  )
}

// Staying in touch: no second reaction, no shaking
{
  const { who, only, carry, live } = field()
  only([who.gawkoyle, ...HOMES.gawkoyle])
  const [x, , z] = [who.gawkoyle.x, 0, who.gawkoyle.z]
  carry(who.delegoat, [x - 2.2, 0.4, z], [x - 0.4, 0.4, z], 5)
  live(1.6)
  let dents = 0
  live(2, () => {
    if (Math.abs(who.gawkoyle.push) > 0.5) dents++
  })
  assert.equal(dents, 0)
  assert.equal(who.gawkoyle.x, x, 'the statue stays')
}

// Moods: an angry one hits back, a sleeping one opens its eyes and sleeps on
{
  const { who, only, carry, live } = field()
  only([who.orchestrich, 24, Z])
  feels(who.orchestrich, 'trouble')
  live(1)
  const seen = new Set()
  const see = () => {
    if (who.orchestrich.state.trick) seen.add(who.orchestrich.state.trick)
  }
  who.orchestrich.until = 99
  who.orchestrich.state.trick = null
  carry(who.dishund, [21, 0.4, Z], [23.7, 0.4, Z], 2, see)
  live(1.5, see)
  assert.ok(seen.has('snarl'), [...seen].join())
}
{
  const { who, only, carry, live } = field()
  only([who.orchestrich, 24, Z])
  feels(who.orchestrich, 'asleep')
  live(1)
  who.orchestrich.until = 99
  assert.ok(who.orchestrich.state.shut)
  let open = false
  carry(who.dishund, [21, 0.4, Z], [23.6, 0.4, Z], 1)
  live(0.4, () => {
    open ||= !who.orchestrich.state.shut
  })
  assert.ok(open, 'opens its eyes')
  who.dishund.hand = [20, 0.5, Z]
  live(5)
  assert.ok(who.orchestrich.state.shut, 'and sleeps on')
}

// The one in the hand feels it too
{
  const { who, only, carry } = field()
  only([who.rackox, 24, Z])
  let [dent, swing] = [0, 0]
  carry(who.orchestrich, [21, 0.4, Z], [23.8, 0.4, Z], 5, () => {
    if (who.orchestrich.touching.size) {
      dent = Math.max(dent, who.orchestrich.state.press)
      swing = Math.max(swing, Math.abs(who.orchestrich.state.swing))
    }
  })
  assert.ok(dent > 0.02 && swing > 0.2, `${dent.toFixed(2)} ${swing.toFixed(2)}`)
}

// A scene ends when one of its cast is hit, and nobody stays in it
{
  const { who, carry, live, herd } = field(5)
  const said = []
  const director = herd.direct(m => said.push(m?.id || null))
  live(1)
  for (let t = 0; t < 10 && !director.play('song', 'media'); t += 0.1) live(0.1)
  assert.equal(director.now?.id, 'song')
  live(0.5)
  const o = who.orchestrich
  const side = o.x > 21.5 ? -1 : 1
  carry(who.dishund, [o.x + side * 2, 0.4, o.z], [o.x, 0.4, o.z], 5)
  assert.equal(director.now, null)
  assert.equal(said.at(-1), null)
  assert.ok(herd.all.every(q => !q.cast))
}

// Wild shaking all over the field, for everybody: nobody gets lost, all calm down again
{
  const { herd, who, live } = field(9)
  let seed = 3
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  let slowest = 0
  for (const id of ['rackox', 'pinchfly', 'narwave', 'pandafk', 'slowtome', 'padillo']) {
    const one = who[id]
    herd.pick(one, [one.x, 0.5, one.z])
    for (let i = 0; i < 40; i++) {
      one.hand = [one.home[0] + (random() - 0.5) * 9, random() * 0.8, random() * BANK]
      const from = performance.now()
      live(0.12)
      slowest = Math.max(slowest, (performance.now() - from) / 8)
    }
    herd.drop(one, 1)
  }
  live(4)
  assert.ok(herd.all.every(o => ((o.y < 1.5 || o.on) && o.touching.size === 0) || o.mode === 'held')) // who has climbed on a roof since stays there
  console.log(`knock ok, a step with posing of all takes up to ${slowest.toFixed(1)} ms here`)
}
