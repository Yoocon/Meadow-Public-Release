/* Who runs into whom: a nudge, a landing on somebody's head, and what the hand knocks over. */
import { own } from './gestures.js'
import { BODY } from './body.js'
import { clamp } from './numbers.js'

const { min, max, hypot, atan2, sin, cos, sign, PI } = Math

export function createBumps(field) {
  const { all, bits, roll, random } = field

  /** Being hit: a dent, a small hop and a look at who did it. */
  function startle(one, other, hard) {
    one.push += min(3.2, hard * 1.6)
    one.still = false // even one that rests feels it at once
    if (one.mode === 'held' || one.opening < 1) return
    if (one.mode === 'go' && !one.goal.who) one.trip = one.goal // goes on with its walk after that
    if (one.mode !== 'air') one.vy = max(one.vy, min(2.6, 0.7 + hard * 0.7) / one.set.weight ** 0.5)
    one.mode = 'air'
    one.aim = atan2(other.x - one.x, other.z - one.z)
    one.after = other
  }

  /** Coming down on somebody's head: one gets a dent, the other a trampoline. */
  function onto(top, below) {
    const hard = min(6, -top.vy)
    below.push += hard * 1.3
    below.still = false
    if (below.mode === 'go') field.rest(below, 1.5)
    top.vy = max(2.6, hard * (0.35 + below.set.spring * 0.5))
    top.y = max(top.y, 0.5)
    const a = roll(0, PI * 2)
    const out = 1 + top.bounces++ * 0.5 // further each time, or two who stand close together keep it up there for good
    top.vx += sin(a) * 0.9 * out
    top.vz += cos(a) * 0.6 * out
    below.aim = atan2(top.vx, top.vz)
    bits.sparks((top.x + below.x) / 2, below.set.tall * 0.9, max(top.z, below.z) + 0.05, 5)
  }

  function bump() {
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) {
        const [a, b] = [all[i], all[j]]
        if (a.mode === 'held' || b.mode === 'held' || a.leap || b.leap) continue
        const [dx, dz] = [b.x - a.x, b.z - a.z]
        const d = hypot(dx, dz) || 0.001
        const over = a.r + b.r - d
        if (over <= 0) continue
        const [top, below] = a.y > b.y ? [a, b] : [b, a]
        const gap = top.y - below.y
        if (top.mode === 'air' && top.vy < -1.5 && gap > 0.25 && gap < below.set.tall * 0.95 && over > 0.12) {
          onto(top, below)
          continue
        }
        if (gap > 0.75 || a.on || b.on) continue
        const [nx, nz] = [dx / d, dz / d]
        // The lighter one gives way, and everybody makes room for a scene
        const [ma, mb] = [a, b].map(o => o.set.weight * (o.cast ? 15 : 1))
        const [wa, wb] = [mb / (ma + mb), ma / (ma + mb)]
        a.x -= nx * over * wa
        a.z -= nz * over * wa
        b.x += nx * over * wb
        b.z += nz * over * wb
        const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz
        if (closing <= 0.05) continue
        const kick = closing * 1.45
        a.vx -= nx * kick * wa
        a.vz -= nz * kick * wa
        b.vx += nx * kick * wb
        b.vz += nz * kick * wb
        if (closing > 1.3) bits.sparks(a.x + dx / 2, 0.5 + a.y, max(a.z, b.z) + 0.1, 4)
        if (closing > 0.35) {
          if (!a.cast && !a.habit) startle(a, b, closing * wa)
          if (!b.cast && !b.habit) startle(b, a, closing * wb)
        }
      }
  }

  /** What is in the hand knocks into the others. Each of them answers once, until the two were apart or the next blow is much harder. */
  function knock(one, dt) {
    const [bx, bz] = one.from
    const [mx, mz] = [one.x - bx, one.z - bz]
    const speed = hypot(one.vx, one.vz)
    for (const o of all) {
      if (o === one || o.mode === 'held') continue
      // Where it came closest on the way here: a quick hand goes far in one step. Depth counts less, as on the screen
      const t = clamp(((o.x - bx) * mx + (o.z - bz) * mz) / (mx * mx + mz * mz || 1), 0, 1)
      let [dx, dz] = [o.x - bx - mx * t, (o.z - bz - mz * t) * 0.75]
      const d = hypot(dx, dz)
      const touch = one.touching.get(o)
      const over = (one.r + o.r) * (touch ? 1.12 : 0.95) - d
      if (over <= 0 || one.y > o.y + o.mover.top * 0.95 || o.y > one.y + one.mover.top) {
        one.touching.delete(o)
        continue
      }
      if (d < 0.15 && speed > 0.3) [dx, dz] = [one.vx, one.vz] // right through the middle: on in the same direction
      const far = hypot(dx, dz) || 0.001
      const [nx, nz] = [dx / far, dz / far]
      const closing = max(0, (one.vx - o.vx) * nx + (one.vz - o.vz) * nz)
      if (!touch || (touch.age > 0.35 && closing > touch.hard + 1.5)) {
        one.touching.set(o, { age: 0, hard: closing, moved: false })
        strike(one, o, nx, nz, closing)
        continue
      }
      touch.age += dt
      // Leaning on it: it gives way, and after a while it goes somewhere else
      if (!o.home[2] || o.mode === 'air' || o.opening < 1) continue
      o.still = false
      o.x += nx * over * 5 * dt
      o.z += nz * over * 5 * dt
      if (touch.age > 0.9 && !touch.moved && o.mode === 'rest' && !o.set.swims && !['asleep', 'unknown'].includes(o.feeling.mood)) {
        touch.moved = true
        field.leave(o, true)
      }
    }
  }

  /** One blow. From a nudge, below 1.2 units a second, to a swing that sends it head over heels. */
  function strike(one, o, nx, nz, hard) {
    if (o.cast) field.director?.stop() // the scene is over, it has other things on its mind
    const share = one.set.weight / (one.set.weight + o.set.weight)
    const blow = min(6, hard * (0.5 + share))
    field.rouse(o)
    Object.assign(o, { still: false, dozing: false, awake: 2.6, leap: false, tempo: 0 })
    o.push += 0.8 + blow * 0.7
    if (hard > 1.2)
      bits.sparks((one.x + o.x) / 2, max(one.y, o.y) + min(one.mover.top, o.mover.top) * 0.5, max(one.z, o.z) + 0.1, hard > 3 ? 8 : 4)
    // The one in the hand swings back from it, and has its own say
    one.push += 0.6 + hard * 0.4
    one.spin -= sign(nx || 1) * min(9, hard * 2.2 * (1 - share) + 0.8)
    one.aim = atan2(nx, nz)
    one.awake = 2.6
    if (hard > 1.2) {
      if (BODY[one.feeling.mood] === 'angry') field.trick(one, 'snarl', 0.8)
      else field.trick(one, one.set.poke === 'open' ? 'look' : one.set.poke, 1)
    }

    if (o.opening < 1) {
      o.spin += nx * min(8, blow * 2)
      o.state.swing += nx * 0.05
      return
    } // asleep it only wobbles
    o.hit = { by: one, hard: blow }
    if (hard <= 1.2 || !o.home[2] || o.set.swims) {
      // a nudge, or somebody who does not leave its place
      if (o.set.swims && field.wet(o) && hard > 1.2) bits.splash(o.x, o.z, 2)
      if (o.mode === 'go') field.rest(o)
      if (o.mode === 'air') return
      if (o.home[2] && !o.set.swims) {
        o.vx += nx * (0.5 + blow)
        o.vz += nz * (0.5 + blow)
      }
      answer(o)
      return
    }
    if (o.mode === 'go' && !o.goal.who) o.trip = o.goal // goes on with its walk after that
    const fly = min(5, 0.8 + blow * 1.1)
    Object.assign(o, {
      mode: 'air',
      goal: null,
      after: null,
      vx: nx * fly,
      vz: nz * fly,
      vy: min(3.6, 1 + blow * 0.75) / o.set.weight ** 0.3
    })
    o.whirl = blow > 2.6 && !o.set.glide && !field.calm ? (-sign(nx || 1) * min(9, blow * 2)) / o.set.weight ** 0.4 : 0
    o.state.trick = null
  }

  /** On its feet again after a blow: everybody takes it in its own way. */
  function answer(one) {
    const { by, hard } = one.hit
    const { mood, puzzled } = one.feeling
    one.hit = one.after = null
    one.aim = atan2(by.x - one.x, by.z - one.z)
    if (BODY[mood] === 'angry') {
      // hits back
      field.trick(one, 'snarl', 0.8)
      field.steam(one)
      field.show(one, 'bang', 1.2)
      if (by.mode === 'held' && hypot(by.x - one.x, by.z - one.z) < one.r + by.r + 0.7) {
        by.push += 1.6
        by.spin += sign(by.x - one.x || 1) * 5
      }
    } else if (['asleep', 'unknown'].includes(mood))
      field.show(one, 'ask', 1.6) // opens its eyes, and sleeps on
    else if (mood === 'worried' || mood === 'shaky') {
      field.trick(one, 'hiccup', 1.2)
      field.show(one, 'bang', 1.2)
    } else if (hard > 2.6) {
      field.trick(one, 'dizzy', 1.8)
      field.show(one, 'ask', 1.6)
      bits.sparks(one.x, one.mover.top, one.z, 5)
    } // dizzy
    else if (hard > 1) {
      field.trick(one, one.set.poke === 'open' ? 'wave' : one.set.poke)
      field.show(one, 'bang', 0.9)
    } else field.trick(one, random() < 0.5 && !puzzled ? own(one.set) : 'look')
    if (one.mode === 'rest') one.until = max(one.until, (one.state.trick ? one.trickLong : 1) + 0.3)
  }

  return { startle, bump, knock, answer }
}
