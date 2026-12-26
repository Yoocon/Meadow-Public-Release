/* What a scene (moments.js) or a habit (things.js) may ask of a creature. `to` may be a creature or a spot { x, z }. */
import { createMoreHands } from './more-hands.js'
import { GRAVITY, clamp } from './numbers.js'

const { max, hypot, atan2 } = Math

export function createHands(field) {
  const { all, room, bits, roll, random } = field

  /** Seconds from one height to another. */
  const leapTime = (up, from = 0, to = 0) => (up + max(0, up * up + 2 * GRAVITY * (from - to)) ** 0.5) / GRAVITY

  const high = o => (o.mover ? o.y + o.mover.top * 0.75 : (o.top ?? 0.1))

  const hands = {
    stop(one) {
      if (one.mode === 'go') field.rest(one)
    },
    /** A scene that is true wants it: it leaves its habit and starts no other for a while. */
    want(one) {
      one.wanted = 4
    },
    /** Walks to a spot. Gives back whether it is there. */
    go(one, x, z, fast = false) {
      if (!one.home[2] || one.mode === 'held') return () => true
      field.setOff(
        one,
        { x: clamp(x, room.left + one.reach, room.right - one.reach), z: clamp(z, 0.5 + one.r, room.depth - one.r * 0.4) },
        fast
      )
      return () => one.mode !== 'go'
    },
    /** Walks up to somebody, stopping `gap` beside it on the near side. */
    to(one, other, gap = 0.3, fast) {
      const side = one.x < other.x ? -1 : 1
      return hands.go(one, other.x + side * (one.r + other.r + gap), other.z + 0.12, fast)
    },
    beside(one, other, side, gap) {
      return hands.go(one, other.x + side * (one.r + other.r + gap), other.z + 0.1, true)
    },
    face(one, to) {
      one.still = false
      if (one.home[2] && one.mode === 'rest') one.aim = typeof to === 'number' ? to : atan2(to.x - one.x, to.z - one.z)
    },
    do(one, name, long) {
      one.still = false
      if (one.mode === 'rest') {
        one.state.trick = null
        field.trick(one, name, long)
      }
    },
    show: field.show,
    steam: field.steam,
    sweat: field.drip,
    snore: field.zed,
    /** A few puffs of air from one to the other. */
    breeze(from, to) {
      for (let i = 0; i < 3; i++)
        bits.add('smoke', from.x, 0.35 + i * 0.22, from.z + 0.1, {
          vx: (to.x - from.x) * 1.3,
          vz: (to.z - from.z) * 1.3,
          size: 0.4,
          grow: 1.6,
          life: 0.7,
          age: -i * 0.1
        })
    },
    dust: one => bits.dust(one.x, one.z, 2),
    splash: one => bits.splash(one.x, one.z, 2),
    sparkle: (one, n = 9, up = 0.8) => bits.sparks(one.x, one.y + one.mover.top * up, one.z, n),
    flash(one) {
      bits.add('spark', one.x, one.mover.top * 0.6, one.z + 0.4, { size: 4, grow: 0.4, life: 0.3 })
    },
    dent(one, hard) {
      one.push += hard * 1.6
      one.still = false
    },
    press(one) {
      one.push += 3
      one.still = false
    },
    open(one) {
      if (!one.opening) field.trick(one, 'open')
    },
    startle: (one, other) => field.startle(one, other, 0.9),
    hop(one, up) {
      if (one.mode === 'rest') hands.leap(one, one.x, one.z, up, one.on)
    },
    /** One jump that ends exactly there, or up on something. */
    leap(one, x, z, up, on = null) {
      const time = leapTime(up, one.y, on?.high) / (one.set.glide ? 0.8 : 1)
      Object.assign(one, {
        mode: 'air',
        leap: true,
        vy: up,
        vx: (x - one.x) / time,
        vz: (z - one.z) / time,
        whirl: 0,
        goal: null,
        still: false,
        on
      })
      return () => one.mode !== 'air'
    },
    /** A small thing flies in a curve from one to the other. */
    toss(kind, from, to, up = 0.7, time = 0.75, size = 1.8) {
      const [a, b, g] = [high(from), high(to), (8 * up) / time ** 2]
      bits.add(kind, from.x, a, from.z + 0.2, {
        vx: (to.x - from.x) / time,
        vz: (to.z - from.z) / time,
        vy: (b - a) / time + (g * time) / 2,
        fall: g,
        spin: 4,
        size,
        life: time * 1.05,
        whole: true
      })
    },
    /** A small thing drops onto somebody from above. */
    fall(kind, one, size = 1.8) {
      const [from, time] = [high(one) + 2.4, 0.6]
      bits.add(kind, one.x + roll(-0.15, 0.15), from, one.z + 0.05, {
        fall: 4.8 / time ** 2,
        spin: roll(-3, 3),
        size,
        life: time,
        whole: true
      })
    },
    /** A small thing floats up from its head. */
    rise(kind, one) {
      bits.add(kind, one.x + roll(-0.1, 0.25), high(one) + 0.2, one.z, { vx: roll(-0.15, 0.3), vy: 0.7, size: 1.3, grow: 1.3, life: 1.5 })
    },
    /** Who stands close by, nearest first. */
    around: (one, n) =>
      all
        .filter(o => o !== one && !o.set.swims && hypot(o.x - one.x, o.z - one.z) < 5)
        .sort((a, b) => hypot(a.x - one.x, a.z - one.z) - hypot(b.x - one.x, b.z - one.z))
        .slice(0, n)
  }

  const { more, sweep, ride } = createMoreHands({ all, room, bits, hands, random })
  Object.assign(hands, more, { sweep, rouse: field.rouse })
  return { hands, ride }
}
