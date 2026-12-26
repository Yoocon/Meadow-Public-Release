/* The herd on its field: who is there and what happens to all of them in one step. Plain numbers, no screen and no clock of its own.
 * x runs across, z from the back (0) to the front (depth), y is the height off the ground. One unit is about one creature.
 * What one creature does is in mind.js, body.js, gestures.js, bumps.js and landing.js. They share `field` and call each other through it. */
import { createDirector, MOMENTS } from './moments.js'
import { createPaths } from './paths.js'
import { animate } from './motion.js'
import { createBits } from './bits.js'
import { createThings } from './things.js'
import { newcomer } from './newcomer.js'
import { createGestures, own } from './gestures.js'
import { createMind } from './mind.js'
import { createBody } from './body.js'
import { createBumps } from './bumps.js'
import { createLanding } from './landing.js'
import { createHands } from './hands.js'
import { LIVELY } from './lively.js'
import { clamp, around } from './numbers.js'

const ALONE = 90 // seconds without a touch until everybody naps longer
const { min, max, hypot, sign } = Math

/** `room` = { depth, left, right, solid: [{ x, z, r }], water: [...] }. `random` can be fixed for a test. */
export function createHerd({ room, random = Math.random }) {
  const all = []
  const bits = createBits(random)
  const paths = createPaths({ ...room, solid: room.solid.concat(room.water) })
  const roll = (a, b) => a + random() * (b - a)
  const field = {
    all,
    room,
    bits,
    paths,
    random,
    roll,
    beat: 1 / 60, // the even steps everything moves in
    clock: 0, // seconds of life so far
    spell: 16, // the herd is lively for a while, then all rest together, so the phone can too. Below 0 they rest
    night: 0,
    place: '',
    calm: false,
    director: null
  }
  for (const part of [createGestures, createMind, createBody, createBumps, createLanding, createHands]) Object.assign(field, part(field))
  const { hands } = field
  const things = (field.things = createThings({ room, paths, all, bits, hands, random }))
  field.obstacles = things.list.concat(room.water)

  let left = 0 // seconds that wait for the next whole step
  let alone = 0 // seconds since anybody touched something
  let touring = false

  function add(model, set, home, top) {
    const one = newcomer(model, set, home, top, roll)
    paths.prepare(one.r)
    all.push(one)
    return one
  }

  function pass(dt) {
    const before = field.spell
    const later = alone > ALONE ? 2.5 : 1 // nobody plays: longer naps, that saves the battery
    alone += dt
    field.clock += dt
    field.spell -= dt
    if (before >= 0 && field.spell < 0) field.spell = -field.pause(5, 9) * (field.calm ? 2.5 : later)
    else if (touring) field.spell = max(field.spell, 2)
    else if (before < 0) {
      field.spell = before + dt
      if (field.spell >= 0) field.spell = roll(14, 24) * LIVELY * (field.calm ? 0.6 : 1 / later ** 0.4)
    }
  }

  return {
    all,
    bits,
    add,
    trick: field.trick,
    things,
    /** Takes somebody off the field, and out of whatever the others had in mind with it. */
    remove(one) {
      if (!all.includes(one)) return
      if (one.cast) field.director?.stop()
      if (one.habit) things.end(one)
      one.using = null
      all.splice(all.indexOf(one), 1)
      for (const o of all) {
        o.touching.delete(one)
        if (o.after === one) o.after = null
        if (o.hit?.by === one) o.hit = null
        if (o.goal?.who === one) field.rest(o)
        o.pals = o.pals.filter(p => p !== one)
        o.still = false
      }
    },
    /** Everybody is there: from now on moments happen. `onchange(moment)` tells which one begins, or null at its end. */
    direct(onchange) {
      field.director = createDirector({ all, hands, placeOf: room.placeOf, random, onchange, moments: MOMENTS.concat(things.moments) })
      return field.director
    },
    /** The place on the screen, moments only happen there. */
    set place(v) {
      field.place = v
    },
    set calm(v) {
      field.calm = hands.isCalm = v
    },
    /** The view travels from scene to scene: nobody naps meanwhile. */
    set touring(v) {
      touring = v
    },
    /** The scene that plays, and who is in it. */
    get scene() {
      return field.director?.now || null
    },
    get cast() {
      return field.director?.cast || []
    },
    /** Takes a new status report: Map from feelings() in status.js, what just happened, from eventsOf(), and whether all apps are well, also those without a creature. */
    feel(report, events = [], well = true) {
      field.director?.news.tell(report, events, Date.now() / 1000, well)
      for (const one of all) {
        const entry = report.get(one.id)
        if (!entry) continue
        const before = one.feeling
        const f = (one.feeling = entry.feeling)
        one.app = entry.app
        one.pals = entry.needs.map(id => all.find(o => o.id === id)).filter(Boolean)
        if (
          f.mood === before.mood &&
          f.nap === before.nap &&
          f.proud === before.proud &&
          f.puzzled === before.puzzled &&
          f.heavy === before.heavy
        )
          continue
        one.still = false
        if (f.mood !== before.mood) one.sign = null
        if (!f.nap) field.rouse(one) // somebody uses the app again
        if (f.proud && !before.proud) one.news = true
        if (one.mode !== 'held' && one.mode !== 'air') {
          if (one.mode === 'go') field.rest(one)
          one.until = roll(0.1, 0.5)
        }
      }
    },
    /** Moves everything on by `seconds`, in even steps. */
    step(seconds) {
      left = min(left + seconds, field.beat * 5)
      while (left > field.beat * 0.5) {
        left -= field.beat
        pass(field.beat)
        for (const one of all)
          if (!one.still || one.until <= field.beat) {
            one.still = false
            field.move(one, field.beat)
          } else one.until -= field.beat
        field.bump()
        for (const one of all)
          if (one.mode === 'held') {
            field.knock(one, field.beat)
            things.brush(one)
          } else if (one.on?.back) field.ride(one, field.beat)
          else things.carry(one, field.beat)
        // A crowd pushes nobody out
        for (const one of all) {
          one.x = clamp(one.x, room.left + one.r * 0.5, room.right - one.r * 0.5)
          one.z = clamp(one.z, 0, room.depth)
        }
        bits.step(field.beat)
        things.step(field.beat)
        field.director?.step(field.beat, field.place, field.calm || field.napping())
      }
    },
    pose(some = all) {
      for (const one of some) {
        one.state.breath = field.clock * 1.6 + one.home[0]
        animate(one.mover, one.state)
      }
    },
    /** Seconds until one of them wants something; 0 while one moves. `some` are the ones on the screen: who is out of sight may wait. */
    quiet(some = all) {
      return some.every(o => o.still)
        ? some.reduce((least, o) => max(0, min(least, o.habit ? (o.habit.test ? 0 : o.habit.wait) : o.until)), 5)
        : 0
    },
    skip(seconds) {
      pass(seconds)
      for (const one of all)
        if (one.still) {
          one.until -= seconds
          if (one.habit) one.habit.wait -= seconds
        }
    },
    /** Somebody is here. */
    touch() {
      alone = 0
    },
    leave() {
      alone = max(alone, 7)
    },
    get alone() {
      return alone
    },
    /** Seconds of life so far. */
    get time() {
      return field.clock
    },
    /** 0 by day to 1 at night: most of them sleep more then. */
    set night(v) {
      field.night = v
      things.night = v > 0.6
      if (field.director) field.director.news.night = v > 0.6
    },
    /** 60 or 120 even steps a second. */
    set rate(v) {
      field.beat = 1 / v
    },
    /** Something good happened to it. */
    cheer(id) {
      const one = all.find(o => o.id === id)
      if (one) {
        one.news = true
        one.still = false
        one.until = min(one.until, 0.1)
      }
    },
    pick(one, hand) {
      field.rouse(one)
      Object.assign(one, {
        mode: 'held',
        tempo: 0,
        leap: false,
        hand,
        vx: 0,
        vy: 0,
        vz: 0,
        still: false,
        goal: null,
        after: null,
        hit: null,
        soaked: false,
        rolled: false,
        on: null,
        brushed: null,
        way: [],
        from: [one.x, one.z]
      })
      one.touching.clear()
      one.state.trick = null
    },
    drop(one, up = 0) {
      one.touching.clear()
      const fast = hypot(one.vx, one.vz)
      const limit = min(1, 5 / (fast || 1))
      Object.assign(one, {
        mode: 'air',
        vx: one.vx * limit,
        vz: one.vz * limit,
        vy: clamp(up, -2, 4),
        whirl: fast > 2.4 && !one.set.glide ? (-sign(one.vx) * min(9, fast * 1.7)) / one.set.weight ** 0.4 : 0
      })
    },
    /** A tap: it looks at us and does its own thing. */
    poke(one) {
      one.dozing = false
      one.still = false
      field.rouse(one)
      if (one.mode === 'go') field.rest(one)
      if (one.opening) one.aim = clamp(around(one.state.turn), -0.5, 0.5)
      one.push += 2.2
      const { mood, puzzled } = one.feeling
      const [kind, act] =
        {
          trouble: ['bang', 'stomp'],
          full: ['box', 'stomp'],
          hot: ['drop', 'doze'],
          shaky: ['bang', 'hiccup'],
          worried: ['bang', 'look'],
          asleep: ['zed', 'doze'],
          unknown: ['ask', 'doze']
        }[mood] || (puzzled ? ['ask', 'ponder'] : [])
      if (kind) field.show(one, kind, 2)
      field.trick(one, act || (random() < 0.4 && !one.opening ? own(one.set) : one.set.poke))
      one.until = max(one.until, 1.8, (one.trickLong || 0) + 0.2)
    }
  }
}
