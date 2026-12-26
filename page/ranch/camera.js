/* Where the view looks along the strip: under a finger, gliding on, on its way to a place, and giving a little at the ends.
 * Pure: it only sees numbers. x and speeds are in units of the world, times in milliseconds. */
const { abs, min, max, exp, sign } = Math

const WEIGHT = 40 // the ground follows the finger this many ms behind, so it feels like ground
const FADE = 1.8 // how fast a glide dies out
const CALM = 13 // a glide faster than this many units a second is braked softly to it first: faster than that nobody sees anything
const BRAKE = 8
const NEAR = [0.75, 1.7] // a glide may fade this much slower or faster to come to rest at a good view
const ENDS = 11 // how quickly the ends pull back
const SOFT = 1.2 // the most they give, in units
/** Seconds for a trip of so many units: when somebody asks for a place, and when the view travels by itself. */
const TRIP = far => 0.5 + 0.065 * far
const STROLL = far => max(1.7, far * 0.2)

/** `ends()` gives the lowest and the highest place it may rest, `views()` the places that look best. */
export function createCamera(ends, views = () => []) {
  let [x, v] = [0, 0]
  let trip = null // { from, v, by, to, long, t }: a way with a soft start and a soft stop
  let fade = FADE
  let chosen = false // whether this glide knows where it ends
  let finger = null // { from, at, news: [[time, dragged]], every, shown }
  const inside = p => {
    const [low, high] = ends()
    return min(high, max(low, p))
  }
  /** Beyond the ends the world follows less and less. */
  const soft = p => {
    const edge = inside(p)
    const over = p - edge
    return edge + sign(over) * SOFT * (1 - 1 / ((abs(over) * 0.55) / SOFT + 1))
  }
  /** Speed of the finger over its last moments, in units a millisecond. */
  const speed = () => {
    const { news } = finger
    const last = news.at(-1)
    const first = news.find(n => last[0] - n[0] <= max(90, finger.every * 2.5)) || news[0]
    return last[0] - first[0] > 4 ? (last[1] - first[1]) / (last[0] - first[0]) : 0
  }
  return {
    get x() {
      return x
    },
    get moving() {
      return !!trip || abs(v) > 0.05 || abs(x - inside(x)) > 0.004
    },
    get gliding() {
      return !finger && (!!trip || abs(v) > 0.4)
    },
    get held() {
      return !!finger
    },
    set(p) {
      x = inside(p)
      v = 0
      trip = null
    },
    push(by) {
      x = inside(x + by)
      v = 0
      trip = null
    },
    go(p, slow = false) {
      const to = inside(p)
      const by = to - x
      trip = { from: x, v, by, to, long: (slow ? STROLL : TRIP)(abs(by)), t: 0 }
    },
    get goal() {
      return trip ? trip.to : null
    },
    stop() {
      v = 0
      trip = null
    },

    /** The finger holds the ground now. */
    grab(time) {
      finger = { from: x, news: [[time, 0]], every: 16, shown: 0, start: time }
      v = 0
      trip = null
    },
    /** It has dragged the ground this far since then. */
    drag(time, by) {
      const { news } = finger
      const gap = time - news.at(-1)[0]
      if (gap < 4) {
        news.at(-1)[1] = by
        return
      } // the same news twice says nothing about how often it comes
      if (gap < 200) finger.every += (gap - finger.every) * (news.length < 4 ? 0.6 : 0.25)
      news.push([time, by])
      if (news.length > 24) news.shift()
    },
    /** It lets go: the field goes on as fast as the finger went, unless that had come to rest. */
    release(time) {
      if (!finger) return
      const still = time - finger.news.at(-1)[0] > max(60, finger.every * 1.6)
      v = still ? 0 : speed() * 1000
      chosen = false
      fade = FADE
      finger = null
    },

    /** One picture. `now` is on the clock of the finger's news. */
    step(seconds, now) {
      if (finger) {
        const [time, by] = finger.news.at(-1)
        const { every } = finger
        // News of the finger never comes in step with the pictures. So it carries on at the finger's speed until the next, and meets that softly
        const old = max(0, now - time)
        const to = by + (old > max(40, every * 2.2) ? 0 : speed() * min(old, every * 1.15))
        finger.shown += (to - finger.shown) * (1 - exp((-seconds * 1000) / (every * 0.45 + WEIGHT)))
        x = soft(finger.from + finger.shown)
        return
      }
      if (trip) {
        const { from, v: v0, by, to, long } = trip
        const t = (trip.t = trip.t + seconds)
        if (t >= long) {
          x = to
          v = 0
          trip = null
          return
        }
        const s = t / long
        const [a, b, c] = [10 * by - 6 * v0 * long, -15 * by + 8 * v0 * long, 6 * by - 3 * v0 * long]
        x = from + v0 * t + ((c * s + b) * s + a) * s ** 3
        v = v0 + (((5 * c * s + 4 * b) * s + 3 * a) * s * s) / long
        return
      }
      const edge = inside(x)
      if (x !== edge) {
        const c = v + ENDS * (x - edge)
        const e = exp(-ENDS * seconds)
        x = edge + (x - edge + c * seconds) * e
        v = (v - ENDS * c * seconds) * e
        if (abs(x - edge) < 0.004 && abs(v) < 0.05) {
          x = edge
          v = 0
        }
        return
      }
      if (!v) return
      if (abs(v) > CALM) v = sign(v) * (CALM + (abs(v) - CALM) * exp(-BRAKE * seconds))
      if (!chosen && abs(v) < CALM * 1.1) {
        // It would stop at x + v / fade. When a good view is about there, it fades just so that it ends on it
        chosen = true
        if (abs(v) > 1.5)
          for (const view of views().map(inside)) {
            const exact = v / (view - x)
            if (exact > FADE * NEAR[0] && exact < FADE * NEAR[1] && (fade === FADE || abs(exact - FADE) < abs(fade - FADE))) fade = exact
          }
      }
      const k = exp(-fade * seconds)
      x += (v * (1 - k)) / fade
      v *= k
      if (abs(v) < 0.03) v = 0
    }
  }
}
