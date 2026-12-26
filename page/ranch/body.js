/* How a creature moves: one small step after another, with the springs and shades that motion.js turns into a pose. */
import { paceOf, strideOf } from './motion.js'
import { GRAVITY, clamp, near, around } from './numbers.js'

const { abs, min, max, hypot, atan2, cos, sin, PI, exp } = Math

/** What a mood does to a body. */
export const BODY = { trouble: 'angry', full: 'angry', hot: 'tired', asleep: 'tired', worried: 'sad', shaky: 'sad', unknown: 'tired' }
/** How much colour is gone: no data looks faded, turned off only a little. */
const GONE = { unknown: 0.8, asleep: 0.3 }

/** True for a shade that has come to rest, on or off. */
const settled = v => v === 0 || v === 1
/** Closer to on or off, and there at last. */
const shade = (from, to, dt, rate) => {
  const v = near(from, to, dt, rate)
  return v < 0.004 ? 0 : v > 0.996 ? 1 : v
}

export function createBody(field) {
  const { all, room, roll, random } = field

  const awake = one => one.mode !== 'rest' || !(field.napping() || one.napTill)

  function move(one, dt) {
    live(one, dt)
    decide(one, dt)
    const wish = steer(one, dt)
    const ground = one.on?.high || 0
    const hover = one.set.hover * (1 - one.state.nap)
    travel(one, dt, wish, ground, hover)
    step(one, dt, wish)
    shades(one, dt)
    springs(one, dt)
    one.still = settles(one, wish, ground, hover)
  }

  /** Its own time, its trick and its cover. */
  function live(one, dt) {
    const { state: s, set } = one
    // Who floats is never quite still, except when the whole herd rests
    if (set.afloat) {
      s.alive = near(s.alive, awake(one) ? 1 : 0, dt, 2)
      if (s.alive < 0.01) s.alive = 0
    }
    s.time += dt * s.alive
    one.until -= dt
    if (one.awake > 0) one.awake -= dt
    if (s.trick) {
      const from = s.trickAt
      s.trickAt += dt / one.trickLong
      field.shed(one, from)
      if (s.trickAt >= 1) s.trick = null
    }
    if (s.open !== one.opening) s.open = one.opening ? min(1, s.open + dt / 1.15) : max(0, s.open - dt / 0.8)
    s.nap = shade(s.nap, one.napTill && one.mode === 'rest' ? 1 : 0, dt, one.napTill ? 2.2 : 5)
    if (s.tilt && !one.on?.back) s.tilt = abs(s.tilt) < 0.004 ? 0 : near(s.tilt, 0, dt, 9)
  }

  function decide(one, dt) {
    if (one.set.swims && ['rest', 'go'].includes(one.mode) && !field.calm && field.dry(one)) {
      Object.assign(one, { mode: 'flop', until: 0.5, lies: random() < 0.5 ? 1.3 : -1.3, goal: null, way: [] })
      field.show(one, 'bang', 0.9)
    }
    if (one.mode === 'flop' && one.until <= 0) field.flop(one)
    if (one.mode === 'wade') field.wade(one, dt)
    if (one.mode === 'rest' && one.until <= 0 && !one.quiet) field.think(one)
  }

  /** Where its legs want to take it: { x, z } in units a second, and `run` when it hurries. */
  function steer(one) {
    const wish = { x: 0, z: 0, run: 0 }
    if (one.mode !== 'go') return wish
    const { who, why } = one.goal
    if (who) Object.assign(one.goal, { x: who.x, z: who.z })
    if (one.way.length && hypot(one.way[0].x - one.x, one.way[0].z - one.z) < 0.22) one.way.shift()
    const next = one.way[0] || one.goal
    const last = next === one.goal
    const [dx, dz] = [next.x - one.x, next.z - one.z]
    const far = hypot(dx, dz) - (who && last ? who.r + one.r + 0.12 : 0)
    if (who && last && far < 0.1) field.meet(one, who, why)
    else if ((last && far < 0.12) || one.until <= 0) field.rest(one)
    else {
      const { state: s, set } = one
      const way = atan2(dx, dz) + (one.fast || one.tempo ? 0 : aside(one, dx, dz, who))
      // A crab goes sideways, with its face to us as far as it can
      one.aim = set.sideways ? [way + PI / 2, way - PI / 2].sort((a, b) => cos(b) - cos(a))[0] : way
      const off = abs(around(one.aim - s.turn))
      const speed =
        (one.tempo || field.speedOf(one, one.fast) * one.feeling.pace * (1 - s.tired * 0.4)) *
        max(0, 1 - off / 0.9) *
        (last ? min(1, far / 0.35 + 0.25) : 1)
      Object.assign(wish, { x: sin(way) * speed, z: cos(way) * speed, run: one.fast ? 1 : 0 })
    }
    return wish
  }

  /** Whoever strolls walks around the others; whoever runs does not look. How much to turn, in radians. */
  function aside(one, dx, dz, who) {
    const far = hypot(dx, dz) || 1
    let turn = 0
    for (const o of all) {
      if (o === one || o === who || o.y > 0.6) continue
      const [ox, oz] = [o.x - one.x, o.z - one.z]
      const gap = hypot(ox, oz) - one.r - o.r
      if (gap > 0.5 || hypot(ox, oz) > far + o.r) continue
      if ((ox * dx + oz * dz) / far < 0.1) continue // not in front
      const cross = (ox * dz - oz * dx) / far // on which side it stands
      turn += (cross > 0 ? -1 : 1) * (1 - max(0, gap) / 0.5) * 1.1
    }
    return clamp(turn, -1.3, 1.3)
  }

  /** In a hand, in the air or on its feet: where it is after this step. */
  function travel(one, dt, wish, ground, hover) {
    if (one.mode === 'held') return follow(one, dt)
    const { state: s, set } = one
    const wings = set.hover && one.opening // it can stay in the air
    if (one.mode === 'air') fall(one, dt, wings)
    else {
      // The push of a bump wears off, the wish to go comes on
      const pace = paceOf(one.mover, s.phase)
      const grip = one.y <= ground + 0.001 || wings ? 9 : 2
      one.vx = near(one.vx, wish.x * pace, dt, grip)
      one.vz = near(one.vz, wish.z * pace, dt, grip)
      const goes = one.mode === 'go'
      if (wings) one.y = near(one.y, max(ground, goes || set.afloat ? hover : 0), dt, goes ? 3 : 2.4)
      if (one.y < ground + 0.004) one.y = ground
      if (set.afloat && !one.on && abs(one.y - hover) < 0.004) one.y = hover
    }
    one.x += one.vx * dt
    one.z += one.vz * dt
    walls(one)
  }

  /** Hangs from a hand. */
  function follow(one, dt) {
    const [hx, ty, hz] = one.hand
    const [tx, tz] = [clamp(hx, room.left + one.reach, room.right - one.reach), clamp(hz, one.r * 0.5, room.depth)]
    const [bx, bz] = (one.from = [one.x, one.z])
    one.x = near(one.x, tx, dt, 22)
    one.y = near(one.y, ty, dt, 22)
    one.z = near(one.z, tz, dt, 22)
    one.vx = near(one.vx, (one.x - bx) / dt, dt, 18)
    one.vz = near(one.vz, (one.z - bz) / dt, dt, 18)
    one.aim = clamp(around(one.aim), -0.7, 0.7)
  }

  function fall(one, dt, wings) {
    const { state: s, set } = one
    one.falling = one.vy < 0 && !one.leap ? one.falling + dt : 0
    if (set.flaps && one.falling > 0.08 && one.y > 0.5) {
      if (!s.trick) field.trick(one, 'flap', 0.5) // no flyer, but it tries
      one.vy = max(one.vy, -2.4)
    }
    one.vy -= GRAVITY * dt * (set.glide && one.vy < 0 && one.y > 0.5 ? 0.45 : 1)
    if (set.glide) one.vy = max(one.vy, -3.4)
    one.y += one.vy * dt
    one.whirl *= exp(-0.4 * dt)
    s.tumble += one.whirl * dt
    const below = one.leap ? one.on : one.vy < 0 ? field.things.under(one) : null
    if (one.y <= (below?.high || 0) && one.vy < 0) field.land(one, below)
    else if (wings && set.glide && one.falling > 0.22 && one.y < set.hover + 0.7) field.caught(one)
  }

  function walls(one) {
    const [low, high] = [room.left + one.reach, room.right - one.reach]
    if (one.x < low || one.x > high) {
      one.x = clamp(one.x, low, high)
      one.vx *= -0.5
      if (one.mode === 'go') one.until = 0
    }
    if (one.z < one.r * 0.5 || one.z > room.depth) {
      one.z = clamp(one.z, one.r * 0.5, room.depth)
      one.vz *= -0.5
    }
    const flies = one.mode === 'air'
    if (one.leap || (one.on && !flies) || (!one.home[2] && !flies)) return
    for (const s of one.set.swims || flies ? field.things.list : field.obstacles) {
      const [dx, dz] = [one.x - s.x, one.z - s.z]
      const d = hypot(dx, dz) || 0.001
      const over = s.r + one.r * 0.85 - d
      if (over <= 0 || (flies && s.high && one.y > s.high - 0.12)) continue // over the top of it
      const [nx, nz] = [dx / d, dz / d]
      one.x += nx * over
      one.z = max(0, one.z + nz * over)
      const into = one.vx * nx + one.vz * nz
      if (into < -1.1 && flies && one.y < s.tall) field.things.hit(s, -into)
      if (into < 0) {
        const back = flies ? 1.5 : 1
        one.vx -= nx * into * back
        one.vz -= nz * into * back
      }
      // Walks around it; when that takes too long it changes its mind
      if (one.mode === 'go') {
        const way = nx * one.vz - nz * one.vx < 0 ? 1 : -1
        one.x += nz * way * 0.012
        one.z -= nx * way * 0.012
        if ((one.stuck += field.beat) > 1.6) one.until = 0
      }
    }
    one.x = clamp(one.x, low, high)
  }

  /** Turns, and moves its legs as fast as that and the way ahead ask for. Turning on the spot also takes steps. */
  function step(one, dt, wish) {
    const { state: s, set } = one
    const turn = around(one.aim - s.turn)
    const by = clamp(turn * 9, -5.5, 5.5) * dt
    if (one.mode !== 'air' || set.glide) s.turn = around(s.turn + by)
    let steps = 0
    if (one.mode === 'wade') steps = set.fast * 1.4
    else if (one.mode === 'go') steps = max(hypot(wish.x, wish.z), (abs(by) / dt) * 0.12)
    else if (one.mode === 'rest' && abs(turn) > 0.05) steps = (abs(by) / dt) * 0.14
    s.go = near(s.go, steps > 0.02 ? 1 : 0, dt, steps > 0.02 ? 9 : 7)
    s.run = near(s.run, wish.run, dt, 5)
    if (s.go < 0.004) {
      s.go = 0
      if (!steps) s.phase = 0
    } else s.phase += (max(steps, s.go * 0.25) / strideOf(one.mover, s.run)) * PI * 2 * dt
    if (set.kind === 'hop' && !steps && s.go > 0) s.go = near(s.go, 0, dt, 10)
  }

  /** Does it beat its wings? */
  const flies = ({ mode, opening, y, set, state }) =>
    set.beat &&
    ((set.hover && opening && (mode === 'go' || y > 0.12)) ||
      (set.wings && state.open >= 1 && (mode === 'air' || mode === 'held')) ||
      (set.hover && mode === 'held'))

  /** Everything about it that comes and goes softly: how it is held, its mood, its sign and its eyes. */
  function shades(one, dt) {
    const { state: s, set, mode, feeling } = one
    s.held = near(s.held, mode === 'held' ? 1 : 0, dt, 14)
    s.air = near(s.air, mode === 'air' ? 1 : 0, dt, 14)
    s.fly = near(s.fly, flies(one) ? 1 : 0, dt, 12)
    s.wade = near(s.wade, mode === 'wade' ? 1 : 0, dt, mode === 'wade' ? 14 : 20)
    s.flop = near(s.flop, set.swims && mode !== 'held' && field.dry(one) ? 1 : 0, dt, 14)
    s.lies = near(s.lies, s.flop ? one.lies : 0, dt, mode === 'air' ? 9 : 14)
    s.slap = near(s.slap, mode === 'flop' && one.until < 0.16 ? 1 : 0, dt, mode === 'flop' ? 22 : 34) // the tail goes up, and down hard
    if (abs(s.lies) < 0.01) s.lies = 0
    for (const k of ['held', 'air', 'fly', 'run', 'wade', 'flop', 'slap']) if (s[k] < 0.004) s[k] = 0
    s.up = one.y

    for (const k of ['angry', 'tired', 'sad']) s[k] = shade(s[k], BODY[feeling.mood] === k ? 1 : 0, dt, 2.5)
    s.puzzled = near(s.puzzled, one.sign?.kind === 'ask' ? 1 : 0, dt, 6)
    if (s.puzzled < 0.004) s.puzzled = 0
    for (const [k, to] of [
      ['gone', GONE[feeling.mood] || 0],
      ['heavy', feeling.heavy]
    ]) {
      s[k] = near(s[k], to, dt, 2)
      if (abs(s[k] - to) < 0.004) s[k] = to
    }
    if (one.sign) {
      one.sign.age += dt
      if ((one.sign.left -= dt) <= 0) one.sign = null
    }

    // Shut while it sleeps, and a blink now and then
    if ((one.blink -= dt) < -0.13) one.blink = roll(2, 6.5)
    s.shut =
      one.blink < 0 ||
      (feeling.mood === 'asleep' && one.awake <= 0) ||
      (one.dozing && one.mode === 'rest') ||
      (s.nap > 0.6 && one.awake <= 0) ||
      s.open < 0.5 ||
      (one.set.stony && one.awake <= 0 && stone(one))
  }

  /** A statue: its eyes only open for a trick, and while its app is at work or in trouble. */
  function stone({ sign, feeling, mode, state: { trick, trickAt } }) {
    if (sign || !['fine', 'resting'].includes(feeling.mood)) return false
    return trick ? trick === 'wake' && (trickAt < 0.08 || trickAt > 0.92) : mode === 'rest'
  }

  /** The dent after a landing or a bump, and the swing while it hangs from a finger. */
  function springs(one, dt) {
    const { state: s } = one
    const held = one.mode === 'held'
    one.push += (-280 * s.press - 15 * one.push) * dt
    s.press = clamp(s.press + one.push * dt, -0.25, 0.42)
    const hang = held ? clamp(-one.vx * 0.16, -0.9, 0.9) : 0
    one.spin += ((hang - s.swing) * 70 - one.spin * 6) * dt
    s.swing += one.spin * dt
    if (!held) {
      s.swing = near(s.swing, 0, dt, 9)
      one.spin = near(one.spin, 0, dt, 9)
    }
    if (one.mode !== 'air' && s.tumble) {
      s.tumble = near(around(s.tumble), 0, dt, 11)
      if (abs(s.tumble) < 0.01) s.tumble = 0
    }
    if (abs(s.press) < 0.002 && abs(one.push) < 0.03) s.press = one.push = 0
    if (!held && abs(s.swing) < 0.003) s.swing = one.spin = 0
  }

  /** Nothing about it moves any more: it needs no steps until it wants something. */
  function settles(one, wish, ground, hover) {
    const { state: s, set, feeling } = one
    if (abs(one.vx) < 0.004 && !wish.x) one.vx = 0
    if (abs(one.vz) < 0.004 && !wish.z) one.vz = 0
    const moving = [s.puzzled, s.tilt, s.go, s.trick, s.press, s.swing, s.tumble, s.held, s.air, s.fly, s.wade, s.flop, one.vx, one.vz]
    return (
      one.mode === 'rest' &&
      one.blink > 0 &&
      one.awake <= 0 &&
      !one.sign &&
      !moving.some(Boolean) &&
      [s.angry, s.tired, s.sad, s.nap].every(settled) &&
      s.heavy === feeling.heavy &&
      s.gone === (GONE[feeling.mood] || 0) &&
      one.y === max(ground, set.afloat ? hover : 0) &&
      (!set.afloat || !s.alive) &&
      s.open === one.opening &&
      abs(around(one.aim - s.turn)) < 0.05
    )
  }

  return { move }
}
