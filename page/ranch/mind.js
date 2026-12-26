/* What a creature does next: stroll, nap, visit a friend, or show how its app is. */
import { own } from './gestures.js'
import { LONG } from './motion.js'
import { MOST, LIVELY } from './lively.js'
import { clamp, around } from './numbers.js'

const { abs, min, max, hypot, atan2, sin, cos, PI } = Math
const NAPS = 3 // so many at a place may have curled up, and never more than half of them
const NEAR = 3.8 // who is this close counts together, see lively.js
const EASY = 0.65 // ordinary walks, as a part of the speed in a scene
const TOP = 0.7 // and never faster than this
const SLOW = 1.4 // ordinary gestures take longer than in a scene

export function createMind(field) {
  const { all, room, paths, bits, roll, random } = field

  const napping = () => field.spell < 0

  /** A break, shorter the livelier it is. */
  const pause = (a, b) => roll(a, b) / LIVELY

  /** Stops, half turned to us so its face can be read. */
  function rest(one, long) {
    one.mode = 'rest'
    one.goal = null
    one.tempo = 0
    one.aim = clamp(around(one.state.turn), -0.8, 0.8)
    one.until = long ?? (one.feeling.mood === 'busy' && !field.calm ? pause(2, 5) : pause(4, 10))
  }

  /** How much room there is around a spot, from 0 (on top of somebody) to 1. Who is on the way counts where it is going. */
  const roomAt = (one, x, z) =>
    all.reduce((least, o) => {
      if (o === one) return least
      const to = o.goal || o
      return min(least, hypot(to.x - x, to.z - z) / (one.r + o.r + 0.9))
    }, 1)

  function leave(one, hurry = false) {
    const [hx, hz, wide] = one.home
    if (!wide) return rest(one)
    const blocked = one.set.swims ? [] : room.solid.concat(room.water)
    let [goal, best] = [null, 0]
    for (let i = 0; i < 12 && best < 1; i++) {
      const a = roll(0, PI * 2)
      const far = wide * 1.2 * random() ** 0.5
      const [x, z] = [
        clamp(hx + sin(a) * far, room.left + one.reach, room.right - one.reach),
        clamp(hz + cos(a) * far, 0.5 + one.r, room.depth - one.r * 0.4)
      ]
      if (blocked.some(s => hypot(s.x - x, s.z - z) < s.r + one.r)) continue
      const free = roomAt(one, x, z)
      if (free > best) [goal, best] = [{ x, z }, free]
    }
    if (!goal) return rest(one)
    setOff(one, goal, !field.calm && hurry)
  }

  /** Starts walking, around what stands in the way. */
  function setOff(one, goal, fast) {
    const way = one.set.swims ? [] : paths.route(one, goal, one.r)
    if (way.jump) {
      field.hands.leap(one, way.jump.x, way.jump.z, 4.2)
      one.trip = goal.who ? null : goal
      return
    } // jumps out of its corner
    let far = 0
    way.concat(goal).reduce((a, b) => {
      far += hypot(b.x - a.x, b.z - a.z)
      return b
    }, one)
    Object.assign(one, { mode: 'go', goal, way, fast, tempo: 0, stuck: 0, until: 4 + (far / speedOf(one, fast)) * 1.5 }) // gives up after that
  }

  /** Only scenes are quick; the rest of the day is a stroll. */
  const speedOf = (one, fast) => (fast ? one.set.fast : one.cast ? one.set.speed : min(TOP, one.set.speed * EASY))

  /** How many others close by are up to something. */
  const stirring = one =>
    all.reduce(
      (sum, o) =>
        sum +
        (o !== one && abs(o.x - one.x) < NEAR && (o.cast || o.habit || o.mode === 'go' || (o.state.trick && o.state.trick !== 'doze'))
          ? 1
          : 0),
      0
    )

  const gesture = (one, name) => field.trick(one, name, (LONG[name] || 1.4) * SLOW)

  /** What to do next. A mood changes the odds, the settings of the creature do the rest. */
  function think(one) {
    // The sloth and the statue cannot walk. Carried away, they are back in their place when nobody looks
    if (
      !one.home[2] &&
      hypot(one.x - one.home[0], one.z - one.home[1]) > 0.3 &&
      ![one, { x: one.home[0] }].some(p => room.placeOf(p) === field.place)
    ) {
      ;[one.x, one.z] = one.home
      one.on = null
      one.y = 0
    }
    const { feeling: f, set } = one
    one.dozing = false
    if (one.cast || one.habit) {
      one.until = 0.5
      return
    } // a moment or a habit tells it what to do
    if (one.on?.back) {
      one.until = 0.3
      return
    }
    if (one.on && one.home[2]) return field.things.down(one)
    if (set.hopsHome && hypot(one.x - one.home[0], one.z - one.home[1]) > 0.3 && !field.calm)
      return field.hopTo(one, one.home[0], one.home[1], 1.1, 2)
    if (napping()) {
      one.until = -field.spell + roll(0, 5)
      return
    }
    if (f.mood === 'asleep' || f.mood === 'unknown') {
      if (set.open && one.opening && f.mood === 'asleep') {
        field.trick(one, 'open')
        return
      }
      if (f.mood === 'asleep') {
        field.trick(one, 'doze', 3.4)
        field.zed(one)
      }
      one.until = roll(5, 9)
      return
    }
    if (one.opening === 0) {
      field.trick(one, 'open')
      one.until = 1.5
      return
    }
    if (one.trip) {
      const { trip } = one
      one.trip = null
      return setOff(one, trip, false)
    }
    const luck = random()
    if (one.news) {
      one.news = false
      field.trick(one, 'hooray', 1.3)
      field.show(one, 'tick', 2.4)
      bits.sparks(one.x, one.mover.top * 0.8, one.z, 9)
      one.until = 2.6
      return
    }
    if (f.mood === 'trouble' && luck < 0.45) {
      field.trick(one, 'stomp', 1.4)
      field.steam(one)
      one.until = roll(3, 6)
      return
    }
    if (f.mood === 'trouble' && luck < 0.75 && snap(one)) return
    if (f.mood === 'full' && luck < 0.5) {
      field.trick(one, 'stomp', 1.3)
      field.show(one, 'box', 2.4)
      one.until = roll(4, 7)
      return
    }
    if (f.mood === 'shaky' && luck < 0.5) {
      field.trick(one, 'hiccup', 1.2)
      field.show(one, 'bang', 1.6)
      one.until = roll(4, 7)
      return
    }
    if (f.mood === 'hot' && luck < 0.7) {
      field.drip(one)
      one.until = roll(2, 4)
      return
    }
    if (f.mood === 'worried' && luck < 0.7) {
      const sick = all.find(o => f.misses.includes(o.id))
      if (sick && visit(one, sick, 'worry')) return
      if (sick) {
        rest(one, roll(2, 3))
        one.aim = atan2(sick.x - one.x, sick.z - one.z)
        field.trick(one, 'look', 1.6)
        field.show(one, 'ask', 1.6)
        return
      }
    } // too far away: looks over there
    if (nap(one)) return
    if (f.mood === 'resting' && luck < 0.6) {
      field.trick(one, 'doze', 3.4)
      field.zed(one)
      one.until = roll(4, 8)
      return
    }
    if (field.night > 0.6 && !set.nocturnal && luck < 0.55) {
      field.trick(one, 'doze', 3.4)
      if (random() < 0.5) field.zed(one)
      one.until = roll(5, 10)
      return
    }
    if (f.puzzled && luck < 0.45) {
      field.trick(one, 'ponder', 3)
      field.show(one, 'ask', 3)
      one.until = roll(5, 9)
      return
    }
    const others = stirring(one)
    if (one.home[2] && roomAt(one, one.x, one.z) < 0.6 && others <= MOST) return leave(one) // too close to somebody
    if (others >= MOST) {
      one.until = pause(2.5, 6)
      if (others === MOST && luck < 0.12 * LIVELY) gesture(one, 'look')
      return
    } // enough going on here: only looks around
    if (f.mood === 'busy') {
      if (random() < 0.5) field.drip(one)
      return leave(one)
    }
    if (!field.calm && random() < 0.35 && field.things.begin(one)) {
      one.until = 0.5
      return
    }
    if (one.pals.length && luck > 0.86) {
      const pal = one.pals[Math.floor(random() * one.pals.length)]
      if (visit(one, pal, 'greet')) return
    }
    if (luck < 0.3) {
      gesture(one, random() < 0.3 ? own(set) : set.tricks[Math.floor(random() * set.tricks.length)])
      one.until = max(one.trickLong, 2) + pause(3, 8)
    } else if (luck < 0.65) leave(one)
    else one.until = pause(4, 9)
  }

  /* Its app was quiet all day: it curls up and sleeps for a while, gets up, looks around and lies down again. Never more than a few at a field.place */
  const here = one => all.filter(o => room.placeOf(o) === room.placeOf(one))

  function nap(one) {
    if (one.napTill) {
      if (one.feeling.nap && field.clock < one.napTill) {
        if (random() < 0.4)
          bits.add('zed', one.x + 0.2, one.mover.top * 0.6, one.z, { vx: 0.12, vy: 0.26, size: 0.6, grow: 1.5, life: 2.2 })
        one.until = roll(4, 7)
      } else rouse(one)
      return true
    }
    if (!one.feeling.nap || field.calm || field.clock < one.napAgain) return false
    const near = here(one)
    if (near.filter(o => o.napTill).length >= min(NAPS, Math.ceil(near.length / 2))) return false
    one.napTill = field.clock + roll(45, 90)
    one.aim = clamp(around(one.state.turn), -0.6, 0.6)
    one.until = 4
    return true
  }

  function rouse(one) {
    if (!one.napTill) return
    one.napTill = 0
    one.napAgain = field.clock + roll(35, 80)
    one.still = false
    if (one.mode === 'rest') {
      field.trick(one, 'shake', 1.3)
      one.until = 2.4
    }
  }

  /** In a bad mood: snaps at whoever stands closest, who hops back and walks off. */
  function snap(one) {
    const near = o => hypot(o.x - one.x, o.z - one.z)
    const other = all
      .filter(o => o !== one && o.mode === 'rest' && !o.set.swims && o.opening === 1 && near(o) < 2.4)
      .sort((a, b) => near(a) - near(b))[0]
    if (!other) return false
    one.aim = atan2(other.x - one.x, other.z - one.z)
    field.trick(one, 'snarl', 0.8)
    one.until = roll(1.4, 2.4)
    const far = max(0.3, near(other))
    field.startle(other, one, 0.8)
    other.vx += ((other.x - one.x) / far) * 1.3
    other.vz += ((other.z - one.z) / far) * 0.9
    return true
  }

  /** Walks over to somebody. False when that is not possible right now. */
  function visit(one, other, why) {
    if (
      one.set.swims ||
      !one.home[2] ||
      other === one ||
      other.cast ||
      hypot(other.x - one.home[0], other.z - one.home[1]) > 7 ||
      !['rest', 'go'].includes(other.mode) ||
      one.opening < 1
    )
      return false
    setOff(one, { x: other.x, z: other.z, who: other, why }, false)
    return true
  }

  /** Two that belong together stand face to face. */
  function meet(one, other, why) {
    rest(one, 2.6)
    one.aim = atan2(other.x - one.x, other.z - one.z)
    if (why === 'worry') {
      field.trick(one, 'look', 2)
      return
    }
    if (other.cast || other.mode !== 'rest' || other.state.trick || other.opening < 1 || ['asleep', 'unknown'].includes(other.feeling.mood))
      return
    other.still = false
    if (!other.set.swims) other.aim = atan2(one.x - other.x, one.z - other.z)
    other.until = max(other.until, 2.4)
    field.trick(one, one.set.poke === 'open' ? 'look' : one.set.poke, 1.4)
    field.trick(other, other.set.poke === 'open' ? 'look' : other.set.poke, 1.4)
  }

  return { napping, pause, rest, leave, setOff, speedOf, think, rouse, meet }
}
