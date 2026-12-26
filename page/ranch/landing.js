/* Where a creature comes down matters: each kind has its own wrong place, and the pond is wet. */
import { own } from './gestures.js'
import { BODY } from './body.js'
import { clamp, around } from './numbers.js'

const { min, max, hypot, atan2, sin, cos, PI } = Math

export function createLanding(field) {
  const { all, room, paths, bits, roll } = field

  const wet = one => room.water.some(w => hypot(w.x - one.x, w.z - one.z) < w.r * 0.95)

  const dry = one => room.water.every(w => hypot(w.x - one.x, w.z - one.z) > w.r + 0.3)

  function land(one, on = null) {
    const { set } = one
    const hit = -one.vy
    one.bounces = 0
    one.on = on
    one.y = on?.high || 0
    if (on?.kind && hit > 1) field.things.hit(on, hit * 0.4)
    if (!on && !set.swims && wet(one)) return plunge(one, hit)
    if (on?.back) {
      on.back.push += min(4, hit)
      on.back.still = false
    }
    if (set.heavy && hit > 2 && !on?.back) thud(one)
    if (set.swims && wet(one)) {
      bits.splash(one.x, one.z, hit)
      if (one.leap && one.way.home) {
        one.way = []
        one.leap = false
        one.vx = one.vz = one.vy = 0
        field.rest(one, 2.4)
        field.trick(one, 'spout')
        return
      }
    } else if (hit > 1.6 && !on) bits.dust(one.x, one.z, hit)
    one.whirl = 0
    one.push += min(7, hit * 1.25)
    one.vx *= 0.6
    one.vz *= 0.6
    if (one.leap) {
      one.leap = false
      one.vx = one.vz = one.vy = 0
      field.rest(one, 0.5)
      if (one.soaked) shakeOff(one)
      else if (set.swims && dry(one)) {
        one.mode = 'flop'
        one.until = gasp(one)
        one.push += 4.5
        bits.dust(one.x, one.z, 1)
      }
      return
    }
    if (set.rolls && !one.rolled && hypot(one.vx, one.vz) > 0.8) {
      one.rolled = true
      one.vx *= 1.5
      one.vz *= 1.5
      one.vy = 1.5
      one.state.trick = null
      field.trick(one, 'roll', 0.6)
      return
    } // goes on as a ball
    one.rolled = false
    const spring = max(set.spring, on?.bounce || 0)
    if (hit * spring > (on ? 1.5 : 0.9) && !field.calm) {
      one.vy = hit * spring
      return
    }
    one.vy = 0
    field.rest(one, roll(0.8, 1.8))
    if (one.hit) field.answer(one)
    else if (set.kind === 'dig' && hit > 1.5) {
      bits.dust(one.x, one.z, 3)
      field.trick(one, 'dive')
      one.until = max(one.until, 2.8)
    } // under, where it is safe
    else if (one.after) {
      one.aim = atan2(one.after.x - one.x, one.after.z - one.z)
      one.after = null
    } else if (hit > 1.5) {
      one.aim = roll(-0.4, 0.4)
      field.trick(one, set.poke === 'open' ? 'look' : set.poke, 1)
    }
  }

  /** Jumps on towards a spot, around what stands in the way, `long` units at a time. */
  function hopTo(one, x, z, long, up) {
    const off = p => hypot(p.x - one.x, p.z - one.z)
    one.z = max(one.z, one.r * 0.5)
    one.jam = off(one.hopped) < 0.4 ? one.jam + 1 : 0
    one.hopped = { x: one.x, z: one.z }
    const way = paths.route(one, { x, z }, one.r)
    const stuck = one.jam > 1 // the last hops led nowhere: over the roof, straight on
    const next = (!stuck && [way.jump, ...(way.jump ? [] : way)].find(p => p && off(p) > 0.45)) || { x, z }
    if (stuck) {
      one.jam = 0
      ;[long, up] = [4, 4.2]
    }
    const k = min(1, long / (off(next) || 1))
    one.aim = clamp(atan2(next.x - one.x, next.z - one.z), -1.2, 1.2)
    field.hands.leap(one, one.x + (next.x - one.x) * k, one.z + (next.z - one.z) * k, up)
  }

  /** A fish out of water: lies on its side, gasps, slaps the ground with its tail, turns over in the air and lands with a flop. Always towards the pond, and more frantic close to it. */
  function flop(one) {
    const pool = room.water[1]
    const far = hypot(pool.x - one.x, pool.z - one.z)
    bits.dust(one.x, one.z, 2)
    one.push -= 1.6
    one.lies = (one.lies > 0 ? -1 : 1) * roll(1.1, 1.5) // onto its other side
    if (far < pool.r + 2.2) {
      // the last one: high, and in
      one.way = []
      one.way.home = true
      one.lies = 0
      field.hands.leap(one, pool.x, pool.z, 4.4)
    } else hopTo(one, pool.x + roll(-0.15, 0.15) * far, pool.z, clamp(far * 0.24, 0.9, 2.6) * roll(0.75, 1.15), roll(2, 3.4))
    one.aim = clamp(atan2(pool.x - one.x, pool.z - one.z) + roll(-0.5, 0.5), -1.6, 1.6)
  }

  /** How long it lies there before the next hop. */
  const gasp = one => {
    const far = hypot(room.water[1].x - one.x, room.water[1].z - one.z)
    return roll(0.7, 1.3) * clamp(far * 0.07, 0.16, 0.5)
  }

  /** Somebody who can't swim falls into the pond. */
  function plunge(one, hit) {
    const { set } = one
    bits.splash(one.x, one.z, hit)
    if (set.kind === 'walk' && one.id === 'thermoose') {
      field.steam(one)
      field.steam(one)
    } // a fire that gets wet
    Object.assign(one, { vx: 0, vz: 0, vy: 0, whirl: 0, leap: false, hit: null, after: null, goal: null, soaked: true, shore: shore(one) })
    one.push += 2
    if (set.afloat) {
      one.soaked = false
      field.rest(one, 0.3)
      return field.leave(one, true)
    }
    one.mode = 'wade'
    one.until = one.opening < 1 || field.calm ? 0.05 : set.bathes ? 2.2 : 1
    one.drip = 0
  }

  function wade(one, dt) {
    const { x, z } = one.shore
    const far = hypot(x - one.x, z - one.z) || 1
    const speed = min(1.1, far * 2)
    one.x += ((x - one.x) / far) * speed * dt
    one.z += ((z - one.z) / far) * speed * dt
    one.aim = atan2(x - one.x, z - one.z)
    if ((one.drip -= dt) <= 0) {
      one.drip = 0.24
      bits.splash(one.x, one.z, one.set.bathes ? -4 : -2)
    }
    if (one.until > 0) return
    bits.splash(one.x, one.z, 1)
    field.hands.leap(one, x, z, 3)
  }

  /** The closest dry spot with room to stand. */
  function shore(one) {
    const pool = room.water[1]
    const first = atan2(one.x - pool.x, one.z - pool.z)
    for (let i = 0; i < 16; i++) {
      const a = first + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4
      for (let far = 0.5; far < 4; far += 0.15) {
        const [x, z] = [pool.x + sin(a) * far, pool.z + cos(a) * far]
        if (z < 0.5 + one.r || z > room.depth - 0.2) break
        if (room.water.concat(room.solid).every(w => hypot(w.x - x, w.z - z) > w.r + one.r * 0.9 + 0.1)) return { x, z }
      }
    }
    return { x: pool.x - 3, z: pool.z }
  }

  /** Out of the water: shakes itself, or liked it. */
  function shakeOff(one) {
    one.soaked = false
    one.aim = clamp(around(one.state.turn), -0.6, 0.6)
    field.trick(one, one.set.bathes ? own(one.set) : 'shake', 1.4)
    for (let i = 0; i < 12; i++) {
      const a = roll(0, PI * 2)
      bits.add('drop', one.x + sin(a) * one.r * 0.6, one.mover.top * roll(0.4, 0.9), one.z + 0.05, {
        vx: sin(a) * roll(0.8, 1.8),
        vz: cos(a) * 0.5,
        vy: roll(0.6, 1.8),
        fall: 7,
        size: roll(0.8, 1.4),
        life: 0.7,
        age: -i * 0.05
      })
    }
    if (BODY[one.feeling.mood] === 'angry') field.steam(one)
    one.until = 1.9
  }

  /** Who can hover catches itself before it hits the ground. */
  function caught(one) {
    one.vy = one.whirl = 0
    if (wet(one)) field.leave(one, true)
    else field.rest(one, 1.8)
    if (one.hit) field.answer(one)
    else field.trick(one, one.set.poke)
  }

  /** Stone comes down: whoever stands close by jumps. */
  function thud(one) {
    bits.dust(one.x, one.z, 6)
    field.things.quake(one, 2.6)
    for (const o of all) {
      const far = hypot(o.x - one.x, o.z - one.z)
      if (o === one || far > 2.8 || o.cast || o.y > 0.05 || !o.home[2] || o.set.swims || !['rest', 'go'].includes(o.mode) || o.opening < 1)
        continue
      if (o.mode === 'go' && !o.goal.who) o.trip = o.goal
      Object.assign(o, { mode: 'air', goal: null, still: false, dozing: false, vy: (3.6 - far * 0.6) / o.set.weight ** 0.2, after: one })
    }
  }

  return { wet, dry, land, hopTo, flop, wade, caught }
}
