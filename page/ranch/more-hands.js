/* More that a scene can ask of a creature: ride on another one, stand around somebody, walk in a file, play with a ball or sit by a fire.
 * hands.js adds these to its own. Everything fits every kind of body: whoever cannot walk stays where it is. */

import { GRAVITY, near, around } from './numbers.js'

const { hypot, sin, cos, abs, min, max, sqrt, sign, atan2, PI } = Math

/** Where somebody can stand on each of them: how high, and how far to the front. Measured on the models. Who is not here carries on its head. */
const SEATS = {
  rackox: [1.05, -0.2],
  thermoose: [0.96, -0.1],
  plattersnail: [0.9, -0.2],
  duplikit: [1.12, -0.05],
  rhinope: [0.8, -0.25],
  giragraph: [0.9, -0.25],
  dashmite: [0.6, 0],
  cameraleon: [0.8, -0.1],
  padillo: [0.88, -0.05],
  hoardle: [1.36, -0.15],
  projelly: [1.42, 0],
  pelipost: [0.78, -0.2],
  dishund: [0.6, -0.15],
  truffind: [0.7, -0.15],
  cratecrab: [1.08, -0.1],
  vacuphant: [1.18, -0.03],
  boacrush: [0.8, 0],
  panelpede: [0.6, -0.2],
  orchestrich: [1.05, -0.1],
  fleavision: [1.05, 0],
  delegoat: [0.88, -0.15],
  molememo: [0.88, 0.1],
  dingbat: [1, -0.03],
  cloakoon: [1.33, 0],
  gawkoyle: [1.32, 0.1],
  anvileetle: [0.8, -0.1],
  roostart: [0.85, -0.05],
  beavolt: [0.7, -0.1],
  stackamel: [1.65, -0.35],
  badgeway: [0.9, 0],
  portcupine: [0.66, 0],
  adeater: [0.8, -0.1],
  meercam: [1.58, 0],
  pagolin: [0.88, 0.1],
  upossum: [0.7, 0],
  parrompt: [1.35, 0],
  macursor: [1, 0.05],
  woolder: [1.05, 0.1],
  ferrelay: [0.7, 0]
}
export const seatOf = one => SEATS[one.id] || [one.mover.top * 0.88, 0]

/** Who can go somewhere by itself. */
export const walks = one => !!one.home[2] && !one.set.swims

export function createMoreHands({ all, room, bits, hands, random }) {
  const roll = (a, b) => a + random() * (b - a)
  const pool = room.water[1]
  const shut = [...room.solid, ...room.water]

  /** Is there room for a circle here? */
  const open = (x, z, r) =>
    x > room.left + r &&
    x < room.right - r &&
    z > 0.5 + r &&
    z < room.depth - r * 0.4 &&
    !shut.some(s => hypot(s.x - x, s.z - z) < s.r + r * 0.9)
  /** Everybody has arrived, or stays where it is. */
  const settled = list => () => list.every(o => o.mode !== 'go' && o.mode !== 'air')
  /** The closest open spot at this angle around somebody, 0 is in front. Around a swimmer that is the shore. */
  function beside(one, center, angle, gap) {
    const wet = center.set?.swims && pool
    const from = wet ? pool : center
    for (let far = (wet ? pool.r + 0.1 : (center.r ?? 0)) + one.r + gap; far < 5.5; far += 0.25) {
      const [x, z] = [from.x + sin(angle) * far * (wet ? 1.25 : 1), from.z + cos(angle) * far]
      if (open(x, z, one.r)) return { x, z }
      if (!wet && far > (center.r ?? 0) + one.r + gap + 0.8) return null
    }
    return null
  }
  const SIDES = [1.4, -1.4, 0.8, -0.8, 2, -2, 0.2, -0.3]
  const go = (one, spot, fast) => {
    hands.go(one, spot.x, spot.z, fast)
  }

  /* A file: everybody walks where the first one walked */
  const lengthOf = (a, b) => hypot(b.x - a.x, b.z - a.z)
  function spotOn(trail, back) {
    // so far behind the end of the trail, and which way it goes there
    for (let i = trail.length - 1; i > 0; i--) {
      const long = lengthOf(trail[i - 1], trail[i])
      if (long >= back || i === 1) {
        const k = min(1, back / (long || 1))
        const [a, b] = [trail[i], trail[i - 1]]
        return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dx: (a.x - b.x) / (long || 1), dz: (a.z - b.z) / (long || 1) }
      }
      back -= long
    }
    return { ...trail[0], dx: 0, dz: 1 }
  }

  const more = {
    seat: seatOf,
    free: open,
    settled,
    /** The owner wants little movement. */
    isCalm: false,

    /** Walks up to somebody, whichever side is free, even to a swimmer. Who cannot walk only looks over. */
    meet(one, other, gap = 0.3, fast = false) {
      if (!walks(one)) return () => true
      const side = sign(one.x - other.x) || 1
      const spot = [1.4, 1, -1.4, -1, 0.4, -0.4, 2, -2].map(a => beside(one, other, a * side, gap)).find(Boolean)
      if (spot) go(one, spot, fast)
      return settled([one])
    },
    /** They come and stand around somebody or something ({ x, z, r }). */
    gather(list, center, gap = 0.35, fast = true) {
      const some = list.filter(walks)
      const spots = []
      for (const a of SIDES) {
        if (spots.length === some.length) break
        const p = some[0] && beside(some[0], center, a, gap)
        if (p && !spots.some(q => lengthOf(p, q) < 0.95)) spots.push(p)
      }
      // From left to right, so nobody has to cross anybody
      const by = (a, b) => a.x - b.x
      spots.sort(by)
      ;[...some].sort(by).forEach((o, i) => {
        if (spots[i]) go(o, spots[i], fast)
      })
      return settled(some)
    },
    /** An open spot for so big a circle, close to here and in the same place. Nobody who can't walk is in it. */
    clearing(near, r, wide = r) {
      const here = room.placeOf(near)
      const rocks = all.filter(o => !walks(o))
      let [best, least] = [null, 1e9]
      for (let dx = -4.5; dx <= 4.5; dx += 0.5)
        for (let z = 2.4; z < room.depth - 1; z += 0.4) {
          const x = near.x + dx
          const far = abs(dx) + abs(z - (near.z ?? 5)) * 0.6
          if (far >= least || x < room.left + wide || x > room.right - wide || z > room.depth - r * 0.8 || room.placeOf({ x }) !== here)
            continue
          if (
            shut.some(s => ((s.x - x) / (wide + s.r)) ** 2 + ((s.z - z) / (r + s.r)) ** 2 < 1) ||
            rocks.some(o => o !== near && ((o.x - x) / wide) ** 2 + ((o.z - z) / r) ** 2 < 1)
          )
            continue
          ;[best, least] = [{ x, z }, far]
        }
      return best
    },
    /** A few steps to somewhere open. `from` = whoever it wants to get away from. */
    away(one, from, long = 2.2) {
      const here = room.placeOf(one)
      let [best, most] = [null, -1]
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * PI * 2
        const [x, z] = [one.x + sin(a) * long, one.z + cos(a) * long * 0.7]
        if (
          !open(x, z, one.r) ||
          room.placeOf({ x }) !== here ||
          all.some(o => o !== one && o !== from && hypot(o.x - x, o.z - z) < o.r + one.r)
        )
          continue
        const far = (from ? hypot(from.x - x, from.z - z) : 2) + random() * 0.8
        if (far > most) [best, most] = [{ x, z }, far]
      }
      return best
    },
    /** Goes there at this speed, whatever its own is. */
    pace(one, spot, tempo) {
      if (!walks(one) || !spot) return () => true
      hands.go(one, spot.x, spot.z)
      one.tempo = tempo
      return settled([one])
    },
    cheer(one) {
      if (hands.isCalm) hands.do(one, 'nod', 1)
      else if (one.set.weight > 5) hands.do(one, one.set.poke)
      else hands.hop(one, 2.2)
    },
    own(one) {
      hands.do(one, one.set.tricks[one.set.tricks.length - 1])
    },

    /* On somebody's back */

    /** Jumps on top of somebody and stays there, also when that one walks. */
    climb(one, below) {
      const [high, front] = seatOf(below)
      const on = { back: below, front, high: below.y + high, r: 0.4, sway: 0 }
      one.aim = around(below.state.turn)
      const { turn } = below.state
      return hands.leap(
        one,
        below.x + sin(turn) * front,
        below.z + cos(turn) * front,
        sqrt(2 * GRAVITY * (max(0, on.high - one.y) + 0.5)),
        on
      )
    },
    dismount(one) {
      const below = one.on?.back
      if (!below) return () => true
      const spot = [1.3, -1.3, 0.5, -0.5].map(a => beside(one, below, a, 0.15)).find(Boolean) || {
        x: below.x,
        z: min(room.depth - 0.3, below.z + 1)
      }
      return hands.leap(one, spot.x, spot.z, 2.2)
    },
    /** The whole pile leans: `lean` in radians, more the higher somebody sits. */
    lean(pile, lean) {
      for (const o of pile) if (o.on?.back) o.on.sway = lean
    },
    /** Down they come, the highest one the furthest. */
    tumble(pile, side) {
      pile.forEach((o, i) => {
        if (!o.on?.back) return
        o.on = null
        o.state.trick = null
        Object.assign(o, {
          mode: 'air',
          leap: false,
          goal: null,
          still: false,
          vx: side * (0.7 + i * 0.75) + roll(-0.3, 0.3),
          vz: roll(-0.2, 0.7),
          vy: roll(0.6, 1.8),
          whirl: hands.isCalm || o.set.glide ? 0 : -side * roll(2.5, 5)
        })
      })
      return () => pile.every(o => o.mode !== 'air')
    },

    /* In a row */

    /** Walks one behind the other to all these spots. `each` hears where the first one is, about ten times a second. */
    *file(list, spots, tempo, each) {
      const lead = list[0]
      let trail = [...list].reverse().map(({ x, z }) => ({ x, z }))
      for (const spot of spots) {
        let wait = 0
        more.pace(lead, spot, tempo)
        while (lead.mode === 'go' && wait < 12 && lengthOf(lead, spot) > 0.4) {
          if (lengthOf(trail.at(-1), lead) > 0.12) trail.push({ x: lead.x, z: lead.z })
          if (trail.length > 260) trail = trail.slice(-200)
          let back = 0
          list.forEach((o, i) => {
            if (!i) return
            back += list[i - 1].r + o.r + 0.32
            const p = spotOn(trail, back)
            const off = (p.x - o.x) * p.dx + (p.z - o.z) * p.dz // how far it is behind its own spot
            if (o.mode === 'air' || o.mode === 'held') return
            if (off < -0.25) {
              hands.stop(o)
              return
            }
            Object.assign(o, {
              mode: 'go',
              still: false,
              way: [],
              fast: false,
              stuck: 0,
              until: 2,
              tempo: tempo * min(1.6, max(0.35, 1 + off * 0.9)),
              goal: { x: p.x + p.dx * 0.8, z: p.z + p.dz * 0.8 }
            })
          })
          each?.(lead)
          wait += 0.1
          yield 0.1
        }
      }
      for (const o of list) hands.stop(o)
    },
    /** Round and round a spot. `part` = how much of a whole round. */
    *ring(list, center, wide, long, tempo, part, each) {
      const angles = list.map(o => atan2((o.x - center.x) / wide, (o.z - center.z) / long))
      const middle = sqrt((wide * wide + long * long) / 2)
      const way = sign(part)
      let done = 0
      while (done < abs(part) * PI * 2) {
        list.forEach((o, i) => {
          if (o.mode === 'air' || o.mode === 'held') return
          const a = angles[i] + way * done
          const spot = k => ({ x: center.x + sin(a + way * k) * wide, z: center.z + cos(a + way * k) * long })
          const [p, q] = [spot(0), spot(0.5)]
          const [dx, dz] = [q.x - p.x, q.z - p.z]
          const off = ((p.x - o.x) * dx + (p.z - o.z) * dz) / (hypot(dx, dz) || 1)
          Object.assign(o, {
            mode: 'go',
            still: false,
            way: [],
            fast: false,
            stuck: 0,
            until: 2,
            tempo: tempo * min(1.7, max(0.4, 1 + off * 1.1)),
            goal: { x: q.x + dx * 0.3, z: q.z + dz * 0.3 }
          })
        })
        each?.()
        done += (tempo / middle) * 0.1
        yield 0.1
      }
      for (const o of list) hands.stop(o)
    },

    /* Things that lie around while a scene plays. They go when it ends */

    prop(kind, x, y, z, set = {}) {
      const b = {
        kind,
        x,
        y,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        fall: 0,
        spin: 0,
        turn: 0,
        size: 1,
        grow: 1,
        life: 99,
        age: 0,
        whole: true,
        prop: true,
        ...set
      }
      bits.list.push(b)
      return b
    },
    /** Over somebody's head from now on. */
    carry(kind, one, size = 1.8) {
      return more.prop(kind, one.x, one.y, one.z, { size, over: one })
    },
    drop(prop) {
      if (prop) prop.life = min(prop.life, prop.age + 0.2)
    },
    /** Throws a ball so that it comes down on somebody, or on a spot, after `time` seconds. */
    throw(ball, to, time = 0.85) {
      const y = to.mover ? to.y + to.mover.top * 0.9 : 0.16
      Object.assign(ball, {
        fall: 9,
        floor: 0.16,
        bounce: 0.55,
        lying: false,
        vx: (to.x - ball.x) / time,
        vz: (to.z + 0.05 - ball.z) / time,
        vy: (y - ball.y) / time + (9 * time) / 2,
        spin: -(to.x - ball.x) * 2.5
      })
      return time
    },
    /** Paper and petals in every colour. */
    confetti(one, n = 22) {
      if (hands.isCalm) return
      const KINDS = ['petal', 'leaf', 'straw', 'spark']
      for (let i = 0; i < n; i++) {
        const a = roll(0, PI * 2)
        bits.add(KINDS[i % 4], one.x, one.y + one.mover.top * 0.8, one.z + 0.15, {
          vx: sin(a) * roll(0.5, 1.7),
          vz: abs(cos(a)) * 0.5,
          vy: roll(2, 3.6),
          fall: 3.4,
          spin: roll(-7, 7),
          size: roll(0.9, 1.5),
          life: roll(1.3, 2)
        })
      }
    },
    crumbs(one) {
      for (let i = 0; i < 4; i++)
        bits.add('petal', one.x, one.y + one.mover.top * 0.4, one.z + 0.2, {
          vx: roll(-0.8, 0.8),
          vy: roll(0.5, 1.1),
          fall: 5,
          size: 0.6,
          life: 0.5
        })
    },
    embers(fire, n = 4) {
      for (let i = 0; i < n; i++)
        bits.add('spark', fire.x + roll(-0.15, 0.15), fire.y + 0.35, fire.z + 0.05, {
          vx: roll(-0.35, 0.35),
          vy: roll(0.8, 1.7),
          spin: roll(-4, 4),
          size: roll(0.35, 0.7),
          grow: 0.2,
          life: roll(0.7, 1.2)
        })
    },
    puffs(spot, n = 4) {
      for (let i = 0; i < n; i++)
        bits.add('smoke', spot.x + roll(-0.15, 0.15), 0.35, spot.z + 0.05, {
          vx: roll(-0.12, 0.12),
          vy: roll(0.4, 0.7),
          size: 0.7,
          grow: 1.9,
          life: 1.4,
          age: -i * 0.16
        })
    },
    chance: k => random() < k,
    placeOf: one => room.placeOf(one),
    land: room.right,
    roll,
    /** Where the path runs. */
    road: x => room.road?.(x) ?? 4.3
  }

  return {
    more,
    /** The end of a scene: its things go, and nobody keeps an odd speed. */
    sweep(cast) {
      for (const b of bits.list) if (b.prop) more.drop(b)
      for (const o of cast) o.tempo = 0
    },
    /** Each beat, for whoever sits on somebody's back. */
    ride(one, dt) {
      const { on } = one
      const { back } = on
      const [high, front] = seatOf(back)
      const { turn } = back.state
      const over = on.sway * (back.on?.back ? 1 : 0.55)
      on.high = back.y + high * back.mover.squash[1] * cos(over) + min(0.3, max(0, (back.mover.root.up || back.state.up) - back.state.up))
      if (one.mode === 'air') return
      // Nobody carries it any more: it falls off
      if (one.mode !== 'rest' || !one.cast || back.mode === 'held' || back.mode === 'air' || !back.cast) {
        one.on = null
        one.state.trick = null
        if (one.mode !== 'held')
          Object.assign(one, { mode: 'air', leap: false, still: false, vx: roll(-0.9, 0.9), vz: roll(0.2, 0.7), vy: 1 })
        return
      }
      one.x = near(one.x, back.x + sin(turn) * front + sin(over) * high, dt, 16)
      one.z = near(one.z, back.z + cos(turn) * front + 0.01, dt, 16)
      one.y = on.high
      one.state.tilt = near(one.state.tilt || 0, -on.sway, dt, 14)
      one.vx = one.vz = one.vy = 0
      if (!on.free) one.aim = around(turn)
      one.still = false
    }
  }
}
