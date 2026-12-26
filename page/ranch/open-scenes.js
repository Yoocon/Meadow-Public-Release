/* Scenes for anybody: the cast is whoever is there, so a map with five creatures sees as many of them as one with forty.
 * How a scene is written: see the top of moments.js. `who` comes from cast() below. They are plain play and say nothing about the server.
 * What the creatures can do together (climb, gather, a ball) is in more-hands.js. */
import { walks, seatOf } from './more-hands.js'

const { hypot, min } = Math
const FREE = ['fine', 'busy', 'resting']
const far = (a, b) => hypot(a.x - b.x, a.z - b.z)

/** Well, awake, and not in the middle of something. */
export const idle = o =>
  FREE.includes(o.feeling.mood) && !o.napTill && !o.on && !o.habit && !o.cast && o.opening === 1 && (o.mode === 'rest' || o.mode === 'go')
/** Fast enough to get there before anybody is bored. */
const comes = (o, to) => walks(o) && far(o, to) / o.set.fast < 5

/** Finds a cast: a first one and the closest others, `least` to `most` in all. Whoever played least goes first.
 *  `first`, `other(o, first)` say who can do it, `near` how far away the others may be. */
export const cast =
  ({ first = () => true, other = () => true, least = 2, most = 2, near = 4.5 }) =>
  here => {
    const some = here.filter(idle)
    if (some.length < least) return null
    for (const one of some.filter(first).sort((a, b) => a.scenes - b.scenes)) {
      const rest = some
        .filter(o => o !== one && far(o, one) < near && other(o, one))
        .sort((a, b) => far(a, one) - far(b, one))
        .slice(0, most - 1)
      if (rest.length + 1 >= least) return [one, ...rest]
    }
    return null
  }
/** One of the two has to be able to go to the other. */
const reach = (o, one) => comes(one, o) || comes(o, one) || far(o, one) < 2.4
/** Whoever can walks over to the other. */
const together = (s, a, b, gap) => (comes(a, b) ? s.meet(a, b, gap) : s.meet(b, a, gap))
const facing = (s, a, b) => {
  s.face(a, b)
  s.face(b, a)
}
const names = list =>
  list.length < 2
    ? list[0].name
    : `${list
        .slice(0, -1)
        .map(o => o.name)
        .join(', ')} and ${list.at(-1).name}`

export const OPEN = [
  {
    id: 'hello',
    place: null,
    when: 'play',
    who: cast({ other: reach }),
    says: ([a, b]) => `${a.name} says hello to ${b.name}`,
    *play(s, a, b) {
      yield together(s, a, b, 0.25)
      facing(s, a, b)
      yield 0.5
      s.cheer(a)
      yield 0.5
      s.cheer(b)
      yield 0.8
      s.own(a)
      yield 1.2
      s.own(b)
      yield 1.8
    }
  },
  {
    id: 'tag',
    place: null,
    when: 'play',
    who: cast({ first: o => walks(o) && o.set.fast >= 1, other: (o, one) => comes(o, one) && o.set.fast >= 0.9, most: 3 }),
    says: list => `${names(list)} play tag`,
    *play(s, ...all) {
      let it = all[0]
      yield s.meet(it, all[1], 0.9, true)
      for (let i = 0; i < 3; i++) {
        const others = all.filter(o => o !== it)
        const next = others[i % others.length]
        for (const o of others) s.face(o, it)
        s.face(it, next)
        s.do(it, 'look', 0.6)
        yield 0.5
        const spot = s.away(next, it, 2.4)
        if (spot) {
          s.go(next, spot.x, spot.z, true)
          s.dust(next)
        }
        yield 0.4
        s.go(it, (spot || next).x + (it.x < (spot || next).x ? -1 : 1) * (it.r + next.r + 0.05), (spot || next).z, true)
        yield s.settled([it, next])
        s.face(it, next)
        s.press(next)
        s.sparkle(next, 4)
        s.show(next, 'bang', 0.7)
        yield 0.7
        it = next
      }
      s.do(it, 'sway', 1.6)
      for (const o of all) if (o !== it) s.cheer(o)
      yield 1.5
    }
  },
  {
    id: 'cuddle',
    place: null,
    when: 'play',
    who: cast({ other: comes, most: 3 }),
    says: list => `${names(list)} have a rest side by side`,
    *play(s, one, ...others) {
      s.face(one, 0.25)
      yield s.gather(others, one, 0.02, false)
      for (const o of others) s.face(o, 0)
      for (let i = 0; i < 2; i++)
        for (const o of [one, ...others]) {
          s.do(o, 'doze', 3.2)
          if (i) s.snore(o)
          yield i ? 0.5 : 0.9
        }
      yield 1.6
      const last = others.at(-1)
      s.do(last, 'hiccup', 0.8)
      s.show(last, 'bang', 0.8)
      yield 0.5
      for (const o of [one, ...others])
        if (o !== last) {
          s.face(o, last)
          s.show(o, 'ask', 1.2)
        }
      yield 1.6
    }
  },
  {
    id: 'share',
    place: null,
    when: 'play',
    who: cast({ other: reach }),
    says: ([a, b]) => `${a.name} gives ${b.name} an apple`,
    *play(s, a, b) {
      yield together(s, a, b, 0.5)
      facing(s, a, b)
      const apple = s.carry('apple', a, 1.6)
      s.do(a, 'nod', 1)
      yield 1.3
      s.drop(apple)
      s.toss('apple', a, b, 0.5, 0.7, 1.6)
      yield 0.75
      for (let i = 0; i < 3; i++) {
        s.do(b, 'sip', 0.8)
        s.crumbs(b)
        yield 0.6
      }
      s.cheer(b)
      yield 0.7
      s.do(a, 'sway', 1.2)
      yield 1.2
    }
  },
  {
    id: 'copycat',
    place: null,
    when: 'play',
    who: cast({ most: 3 }),
    says: ([a, ...others]) => `${names(others)} ${others.length > 1 ? 'copy' : 'copies'} ${a.name}`,
    *play(s, a, ...others) {
      s.face(a, 0.3)
      for (const o of others) s.face(o, a)
      yield 0.6
      for (const move of ['sway', 'circle', 'hop']) {
        const go = o => (move === 'hop' ? s.cheer(o) : s.do(o, move, 1.2))
        go(a)
        yield 0.7
        for (const o of others) {
          go(o)
          yield 0.12
        }
        yield 0.9
      }
      s.own(a)
      yield 1.6
      for (const o of others) {
        s.do(o, 'dizzy', 1.6)
        s.show(o, 'ask', 1.5)
      }
      yield 1.7
    }
  },
  {
    id: 'stage',
    place: null,
    when: 'play',
    who: cast({ other: comes, least: 3, most: 5, near: 5 }),
    says: ([a]) => `${a.name} puts on a show`,
    *play(s, a, ...crowd) {
      s.face(a, 0)
      yield s.gather(crowd, a, 0.6)
      for (const o of crowd) s.face(o, a)
      yield 0.6
      for (let i = 0; i < 2; i++) {
        s.own(a)
        yield 0.9
        s.sparkle(a, 6)
        s.rise('note', a)
        yield 1.2
      }
      for (const o of crowd) {
        s.cheer(o)
        yield 0.2
      }
      yield 0.6
      s.do(a, 'nod', 1.2)
      yield 1.4
    }
  },
  {
    id: 'wave',
    place: null,
    when: 'play',
    who: cast({ least: 3, most: 7, near: 6 }),
    says: 'They do the wave',
    *play(s, ...all) {
      const row = all.sort((a, b) => a.x - b.x)
      for (const o of row) s.face(o, 0.1)
      yield 0.8
      for (let i = 0; i < 3; i++) {
        for (const o of i % 2 ? [...row].reverse() : row) {
          s.cheer(o)
          yield 0.17
        }
        yield 0.75
      }
      yield 0.6
    }
  },

  /* With something to play with */
  {
    id: 'ball',
    place: null,
    when: 'play',
    who: cast({ other: (o, one) => comes(o, one) || far(o, one) < 3, least: 1, most: 4, near: 4 }),
    says: list => (list.length > 1 ? `${names(list)} play ball` : `${list[0].name} plays with a ball`),
    *play(s, ...all) {
      const [one, ...others] = all
      if (others.length) yield s.gather(others, one, 1)
      for (const o of others) s.face(o, one)
      s.face(one, others[0] || 0)
      const ball = s.prop('ball', one.x + 0.3, one.y + one.mover.top + 2.6, one.z + 0.1)
      yield s.throw(ball, one, 0.8)
      let at = one
      for (let i = 0; i < (others.length ? 7 : 5); i++) {
        s.press(at)
        s.sparkle(at, 2)
        const others = all.filter(o => o !== at)
        const next = others.length ? others[Math.floor(s.roll(0, others.length))] : at
        const time = s.throw(ball, next, others.length ? 0.85 + 0.06 * far(at, next) : 0.95)
        s.face(next, at === next ? 0 : at)
        yield 0.25
        if (at !== next) s.face(at, next)
        yield time - 0.25
        at = next
      }
      s.press(at)
      s.throw(ball, { x: at.x + (s.chance(0.5) ? 1.7 : -1.7), z: min(7.2, at.z + 0.9) }, 0.7)
      yield 0.7
      for (const o of all) s.face(o, ball)
      s.show(at, 'ask', 1.3)
      yield 1.6
    }
  },
  {
    id: 'ride',
    place: null,
    when: 'play',
    who: cast({
      first: o => walks(o) && o.set.weight >= 1.4 && o.set.fast >= 0.7 && seatOf(o)[0] < 1.8,
      other: (o, one) => comes(o, one) && rides(o) && o.set.weight < one.set.weight * 0.72 && o.r < one.r * 1.12,
      near: 5
    }),
    says: ([a, b]) => `${b.name} gets a ride on ${a.name}`,
    *play(s, big, small) {
      yield s.meet(small, big, 0.2, true)
      facing(s, small, big)
      s.cheer(small)
      yield 0.8
      s.do(big, 'nod', 1)
      yield 1
      yield s.climb(small, big)
      yield 0.5
      for (let i = 0; i < 3; i++) {
        yield s.pace(big, s.away(big, null, 2.4), 0.75)
        if (i === 1) {
          s.rise('note', small)
          s.do(small, 'sway', 1.2)
        }
        yield 0.3
      }
      s.face(big, 0.2)
      yield 0.7
      yield s.dismount(small)
      facing(s, small, big)
      s.cheer(small)
      s.do(big, 'nod', 1)
      yield 1.4
    }
  },
  {
    id: 'butterfly',
    place: null,
    when: n => !n.night && 'play',
    who: cast({ first: walks, other: comes, least: 1, most: 2 }),
    says: list => `${names(list)} ${list.length > 1 ? 'want' : 'wants'} that butterfly`,
    *play(s, a, b) {
      const fly = s.prop('flutter', a.x + 0.6, 1.3, a.z + 0.6, { size: 1.5, flaps: true, whole: true })
      const list = b ? [a, b] : [a]
      const to = (x, y, z, time) => Object.assign(fly, { vx: (x - fly.x) / time, vy: (y - fly.y) / time, vz: (z - fly.z) / time })
      for (const o of list) s.face(o, fly)
      to(fly.x, 0.9, fly.z, 1)
      s.show(a, 'bang', 0.7)
      yield 1
      for (let i = 0; i < 3; i++) {
        const spot = s.away(a, null, 1.7) || { x: a.x, z: a.z }
        to(spot.x, 0.75 + a.mover.top * 0.5, spot.z, 0.9)
        yield 0.3
        for (const o of list) s.go(o, spot.x + (o === a ? 0 : o.x < spot.x ? -1 : 1), spot.z, true)
        yield 0.6
        to(spot.x, a.mover.top + 0.5, spot.z, 0.6)
        yield s.settled(list)
        for (const o of list) s.hop(o, 2.6)
        to(spot.x + 0.3, a.mover.top + 1.1, spot.z, 0.5)
        yield 0.6
        to(fly.x, fly.y, fly.z, 1)
        yield 0.3
      }
      for (const o of list) s.do(o, 'sway', 1.4)
      s.face(a, 0)
      yield 0.9
      to(a.x, a.mover.top + 0.06, a.z, 1.1)
      yield 1.1 // and then it sits down on the nose of the first
      Object.assign(fly, { vx: 0, vy: 0, vz: 0 })
      if (b) s.face(b, a)
      s.show(b || a, 'ask', 1.6)
      yield 2
      to(fly.x + 2.4, 3.6, fly.z - 1, 2)
      s.do(a, 'look', 1.4)
      yield 1.6
    }
  },

  /* A little help */
  {
    id: 'hurdle',
    place: null,
    when: 'play',
    who: cast({
      first: o => walks(o) && o.set.weight < 2.4 && o.set.fast >= 0.6,
      other: (o, one) => comes(one, o) && o.mover.top < 1.75 && !o.set.swims
    }),
    says: ([a, b]) => `${a.name} jumps over ${b.name}`,
    *play(s, a, b) {
      yield s.meet(a, b, 0.5, true)
      s.face(a, b)
      s.face(b, 0.2)
      s.do(a, 'look', 0.9)
      yield 0.8
      for (let i = 0; i < 2; i++) {
        const side = a.x < b.x ? 1 : -1
        const spot = { x: b.x + side * (a.r + b.r + 0.35), z: b.z + 0.1 }
        if (!s.free(spot.x, spot.z, a.r * 0.9)) {
          s.hop(a, 2.4)
          yield 0.8
          continue
        }
        s.press(a)
        yield 0.25
        const down = s.leap(a, spot.x, spot.z, 3.3 + b.mover.top * 1.7)
        s.do(b, 'sway', 1)
        yield down
        s.dust(a)
        s.face(a, b)
        yield 0.5
      }
      s.show(b, 'tick', 1.2)
      s.cheer(a)
      s.do(b, 'nod', 1)
      yield 1.4
    }
  },
  {
    id: 'push',
    place: null,
    when: 'play',
    who: cast({ first: o => walks(o) && o.set.fast < 1, other: (o, one) => comes(o, one) && o.set.fast >= 1 }),
    says: ([a, b]) => `${b.name} gives ${a.name} a push`,
    *play(s, slow, strong) {
      const goal = s.away(slow, null, 2.2)
      if (!goal) {
        s.own(slow)
        s.own(strong)
        yield 1.6
        return
      }
      const [dx, dz] = [goal.x - slow.x, goal.z - slow.z]
      const long = hypot(dx, dz) || 1
      const back = (slow.r + strong.r + 0.02) / long
      s.do(slow, 'sway', 1.6)
      s.show(slow, 'ask', 1.4)
      yield s.go(strong, slow.x - dx * back, slow.z - dz * back, true)
      s.face(strong, slow)
      s.face(slow, goal)
      yield 0.5
      s.press(strong)
      yield 0.3
      const there = s.pace(slow, goal, 0.6)
      s.pace(strong, { x: goal.x - dx * back, z: goal.z - dz * back }, 0.6)
      for (let i = 0; i < 40 && !there(); i++) {
        if (i % 4 === 0) s.dust(strong)
        yield 0.12
      }
      s.stop(slow)
      s.stop(strong)
      facing(s, slow, strong)
      s.sweat(strong)
      yield 0.6
      s.cheer(slow)
      s.do(strong, 'nod', 1)
      yield 1.4
    }
  },
  {
    id: 'follow',
    place: null,
    when: 'play',
    who: cast({
      first: o => walks(o) && o.set.fast >= 0.7,
      other: (o, one) => comes(o, one) && o.set.fast >= 0.7,
      least: 3,
      most: 5,
      near: 5
    }),
    says: ([a, ...others]) => `${names(others)} follow ${a.name}`,
    *play(s, a, ...others) {
      s.face(a, 0)
      s.own(a)
      yield 1.4
      const list = [a, ...others]
      const spots = []
      let at = a
      for (let i = 0; i < 3; i++) {
        const p = s.away({ ...a, x: at.x, z: at.z }, i ? spots.at(-2) || a : null, 2.6)
        if (p) spots.push((at = p))
      }
      yield* s.file(list, spots, min(0.9, ...list.map(o => o.set.fast)))
      for (const o of list) s.face(o, 0)
      yield 0.5
      for (const o of list) {
        s.cheer(o)
        yield 0.15
      }
      yield 1
    }
  }
]

/** Who can sit on somebody's back: not those who hover, dig, or stay where they are. */
export const rides = o => walks(o) && !o.set.hover && o.set.kind !== 'dig' && !o.set.open
