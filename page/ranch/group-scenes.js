/* The big ones, for whoever is there: a totem pole, a dance around a fire, a parade over all of the land. They are rare on purpose.
 * And two that tell news about any app: the party after its update, and work that one app hands to another.
 * How a scene is written: see the top of moments.js. */
import { walks, seatOf } from './more-hands.js'
import { idle, rides } from './open-scenes.js'

const { hypot, min, max, sin, cos, PI } = Math
const far = (a, b) => hypot(a.x - b.x, a.z - b.z)
const NOW = ['fine', 'busy', 'resting']
const well = o => NOW.includes(o.feeling.mood) && !o.on && o.opening === 1
const appOf = o => o.app || o.name

const TALL = 4.8 // as high as a pile may get
/** The heaviest at the bottom, and only as many as the sky has room for. */
function pile(here) {
  const some = here.filter(o => idle(o) && !o.set.swims && (rides(o) || (!o.set.hover && o.set.kind !== 'dig' && !o.set.open)))
  for (const base of [...some].sort((a, b) => a.scenes - b.scenes || b.set.weight - a.set.weight)) {
    const others = some
      .filter(o => o !== base && rides(o) && o.set.weight <= base.set.weight && far(o, base) < 5 && far(o, base) / o.set.fast < 6)
      .sort((a, b) => far(a, base) - far(b, base))
      .slice(0, 4)
      .sort((a, b) => b.set.weight - a.set.weight)
    let high = seatOf(base)[0]
    const up = others.filter(o => {
      if (high + o.mover.top > TALL) return false
      high += seatOf(o)[0]
      return true
    })
    if (up.length >= 2) return [base, ...up]
  }
  return null
}

export const GROUPS = [
  {
    id: 'parade',
    place: null,
    group: true,
    once: 'backup',
    leads: ([lead]) => lead.x + (lead.mode === 'go' ? Math.sin(lead.state.turn) * -1.1 : 0),
    says: 'The backup is done, so they parade',
    who(here) {
      const some = here.filter(o => well(o) && walks(o) && o.set.fast >= 0.95 && !o.cast)
      return some.length >= 3 ? some.sort((a, b) => b.set.weight - a.set.weight).slice(0, 5) : null
    },
    *play(s, ...list) {
      const lead = list[0]
      const flag = s.carry('flag', lead, 1.7)
      const boxes = []
      const load = o => {
        if (list.indexOf(o) % 2) boxes.push([s.carry('box', o, 1.7), o])
      }
      list.forEach(load)
      // They line up on the path, then go to the end that is further away
      const way = lead.x < s.land / 2 ? 1 : -1
      const start = min(s.land - 3, max(3, lead.x))
      yield s.settled(
        list.map((o, i) => {
          const x = min(s.land - 1, max(1, start - way * i * 1.1))
          s.go(o, x, s.road(x), true)
          return o
        })
      )
      s.face(lead, 0)
      s.own(lead)
      s.rise('note', lead)
      yield 1
      const spots = []
      for (let x = lead.x + way * 1.6; way > 0 ? x < s.land - 2.2 : x > 2.2; x += way * 1.6) spots.push({ x, z: s.road(x) })
      let [place, beat] = [s.placeOf(lead), 0]
      yield* s.file(list, spots, 0.95, () => {
        if (++beat % 14 === 0) s.rise('note', list[Math.floor(beat / 14) % list.length])
        const here = s.placeOf(lead)
        if (here === place) return
        place = here // in every new place some more fall in behind
        if (list.length < 8)
          for (const o of s.recruit(o => walks(o) && o.set.fast >= 0.95 && s.placeOf(o) === here && far(o, lead) < 5, 2)) {
            list.push(o)
            load(o)
          }
      })
      yield s.gather(list.slice(1), lead, 0.35)
      s.face(lead, 0)
      for (const o of list.slice(1)) s.face(o, lead)
      yield 0.5
      for (const [box, o] of boxes) {
        s.drop(box)
        s.toss('box', o, lead, 0.9)
        yield 0.35
      }
      yield 0.6
      s.drop(flag)
      s.dent(lead, 1.2)
      s.show(lead, 'shield', 2.6)
      s.confetti(lead)
      for (const o of list) {
        s.cheer(o)
        yield 0.14
      }
      yield 1.6
    }
  },
  {
    id: 'totem',
    place: null,
    group: true,
    rare: 0.05,
    when: 'play',
    who: pile,
    says: 'Everything runs well, so they build a totem pole',
    *play(s, base, ...up) {
      const spot = walks(base) && s.clearing(base, 1.3)
      if (spot) yield s.go(base, spot.x, spot.z, true)
      s.face(base, 0)
      yield s.gather(up, base, 0.45)
      for (const o of up) s.face(o, base)
      s.do(base, 'nod', 1)
      yield 0.9
      let [below, clock] = [base, 0]
      let wild = 0.02
      const done = []
      const swing = function* (long) {
        for (let t = 0; t < long; t += 0.05) {
          clock += 0.05
          s.lean(done, s.isCalm ? 0 : sin(clock * 3.1) * wild)
          yield 0.05
        }
      }
      for (const o of up) {
        s.press(o)
        yield* swing(0.3)
        const there = s.climb(o, below)
        for (let i = 0; i < 40 && !there(); i++) yield* swing(0.05)
        done.push(o)
        s.dust(base)
        wild += 0.018
        below = o
        yield* swing(0.8)
      }
      s.own(below)
      s.show(below, 'tick', 2)
      s.sparkle(below, 10)
      yield* swing(2)
      for (let i = 0; i < 6; i++) {
        wild += 0.028
        if (i === 3) for (const o of done) s.show(o, 'bang', 1)
        yield* swing(0.32)
      }
      yield* swing(0.2)
      const side = sin(clock * 3.1) > 0 ? 1 : -1
      yield s.tumble(done, side)
      for (const o of done) {
        s.do(o, 'dizzy', 1.6)
        s.sparkle(o, 3)
      }
      s.do(base, 'sway', 1.4)
      yield 1.7
      for (const o of [base, ...done]) {
        s.face(o, base === o ? 0 : base)
        s.cheer(o)
        yield 0.15
      }
      yield 1.3
    }
  },
  {
    id: 'fire',
    place: null,
    group: true,
    rare: 0.05,
    when: n => n.night && 'play',
    says: 'A fire for the evening',
    who(here) {
      const some = here.filter(o => idle(o) && walks(o) && o.set.fast >= 0.6)
      for (const one of [...some].sort((a, b) => a.scenes - b.scenes)) {
        const list = [one, ...some.filter(o => o !== one && far(o, one) < 5).sort((a, b) => far(a, one) - far(b, one))]
        if (list.length >= 3 || list.length === some.length) return list.slice(0, 7)
      }
      return null
    },
    *play(s, ...list) {
      const middle = { x: list.reduce((sum, o) => sum + o.x, 0) / list.length, z: 5.2 }
      const dance = list.length > 2
      const spot = s.clearing({ ...list[0], ...middle }, dance ? 1.35 : 0.8, dance ? 1.9 : 1) || s.clearing(list[0], 0.8)
      if (!spot) {
        for (const o of list) s.own(o)
        yield 2
        return
      }
      const [wide, long] = dance ? [1.55, 1.05] : [1.1, 0.7]
      // Logs first, then it burns
      const fire = s.prop('fire', spot.x, 0, spot.z, { burns: 0.35 })
      s.puffs(spot, 3)
      const row = [...list].sort((a, b) => a.x - b.x)
      const slot = (i, n) => {
        const a = n < 3 ? [1.35, -1.35][i] : PI * 1.5 + ((i + 0.5) / n) * PI * 2
        return { x: spot.x + sin(a) * wide, z: spot.z + cos(a) * long }
      }
      const free = list.map((_, i) => slot(i, list.length)).sort((a, b) => a.x - b.x)
      row.forEach((o, i) => s.go(o, free[i].x, free[i].z, true))
      for (let i = 0; i < 10; i++) {
        fire.burns = 0.35 + i * 0.075
        yield 0.08
      }
      yield s.settled(list)
      for (const o of list) s.face(o, fire)
      s.embers(fire, 6)
      yield 0.7
      if (dance) {
        const speed = min(0.9, ...list.map(o => o.set.fast))
        let beat = 0
        const sing = () => {
          if (++beat % 9 === 0) s.rise('note', list[(beat / 9) % list.length])
          if (beat % 5 === 0) s.embers(fire, 2)
        }
        yield* s.ring(list, spot, wide, long, speed, 1.1, sing)
        for (const o of list) {
          s.face(o, fire)
          s.cheer(o)
        }
        yield 0.9
        yield* s.ring(list, spot, wide, long, speed, -0.6, sing)
        for (const o of list) s.face(o, fire)
        yield 0.4
        fire.burns = 1.5
        s.embers(fire, 12)
        for (const o of list) s.cheer(o)
        yield 0.5
        fire.burns = 1.05
        yield 0.6
      }
      for (let i = 0; i < 2; i++) {
        for (const o of list) s.do(o, i ? 'doze' : 'sway', 2.6)
        s.embers(fire, 4)
        yield 2.4
      }
      for (let i = 0; i < 8; i++) {
        fire.burns *= 0.86
        yield 0.1
      }
      s.puffs(spot, 5)
      s.drop(fire)
      yield 0.9
    }
  },

  /* News about any app */
  {
    id: 'present',
    place: null,
    once: 'updated',
    says: ([one]) => `${appOf(one)} got its update`,
    who(here, n) {
      const one = here.find(o => o.id === n.about('updated', here))
      if (!one || !well(one)) return null
      return [
        one,
        ...here
          .filter(o => o !== one && idle(o) && walks(o) && far(o, one) < 5.5 && far(o, one) / o.set.fast < 4)
          .sort((a, b) => far(a, one) - far(b, one))
          .slice(0, 5)
      ]
    },
    *play(s, one, ...friends) {
      s.face(one, 0)
      s.fall('box', one, 2.6)
      yield 0.62
      s.dent(one, 1.5)
      const box = s.carry('box', one, 2.6)
      s.show(one, 'tick', 1.4)
      yield s.gather(friends, one, 0.4)
      for (const o of friends) s.face(o, one)
      s.do(one, 'nod', 0.9)
      yield 0.7
      s.drop(box)
      s.confetti(one)
      s.sparkle(one, 12)
      s.do(one, s.isCalm ? 'nod' : 'hooray', 1.3)
      yield 0.35
      for (let i = 0; i < 2; i++) {
        for (const o of friends) {
          s.cheer(o)
          yield 0.13
        }
        yield 0.7
        s.rise('note', friends[i % friends.length] || one)
      }
      s.confetti(one, 12)
      s.show(one, 'tick', 2)
      s.cheer(one)
      yield 1.8
    }
  },
  {
    id: 'handover',
    place: null,
    once: 'handover',
    says: ([a, b], n) => {
      const { thing } = n.story('handover', [a]) || {}
      return `${appOf(a)} ${{ request: 'sends a request to', download: 'sends a download to', film: 'has something new for' }[thing] || 'hands work to'} ${appOf(b)}`
    },
    who(here, n) {
      const told = n.story('handover', here)
      const [a, b] = [told?.id, told?.to].map(id => here.find(o => o.id === id))
      return a && b && a !== b && well(a) && well(b) && (walks(a) || walks(b) || far(a, b) < 5) ? [a, b] : null
    },
    *play(s, a, b) {
      s.own(a)
      s.show(a, 'bang', 0.8)
      yield 1.2
      const letter = s.carry('letter', a, 2.2)
      const time = o => (walks(o) ? far(a, b) / o.set.fast : 99)
      yield time(a) < 4 || time(a) <= time(b) ? s.meet(a, b, 0.4, true) : s.meet(b, a, 0.4, true)
      s.face(a, b)
      s.face(b, a)
      yield 0.4
      s.drop(letter)
      s.toss('letter', a, b, 0.7, 0.75 + far(a, b) * 0.05, 2.2)
      yield 0.85
      s.dent(b, 0.9)
      s.show(b, 'tick', 1.5)
      s.own(b)
      yield 1.4
      s.do(a, 'nod', 1)
      yield 1.1
    }
  }
]
