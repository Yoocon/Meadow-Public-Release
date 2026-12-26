/* Zoom, and up and down when it is close: only for a big screen. The phone's picture never comes here.
 * Pure: it only sees numbers. k = 1 is the size a phone shows, y how far the picture is pushed down, in points. */
import { createView, viewOf, DEPTH } from './view.js'
const { min, max, abs, exp, log, hypot } = Math

const SMALL = 26 // points for one unit of the world, at the least
const CLOSE = 0.37 // one unit fills this share of the height, at the most
const EASE = 0.085 // seconds a zoom takes to follow
const [FOLLOW, COAST] = [0.045, 0.2] // the same for up and down: under the pointer, and after it let go
const [SKY, SPREAD] = [0.46, 1.25] // from far away: where the hills start, and how much more the ground is seen from above
const blend = (a, b, t) => a + (b - a) * t

/** `length` of the strip of land in units. */
export function createLens(length) {
  let base = createView(400, 700)
  let [k, to] = [1, 1]
  let [y, yTo] = [0, 0]
  let pin = null // the spot under the pointer that has to stay there: { px, py, x, z, by }
  let pulled = false // the pinned spot has another place on the screen
  let fingers = false // two fingers hold the ground, also while they rest
  let held = false
  let now = null
  const least = () => min(1, max(SMALL, base.wide / (length + 1)) / base.unit)
  const most = () => max(1.5, (base.high * CLOSE) / base.unit)
  const inside = v => min(most(), max(least(), v))
  const edge = (v, size = k) => (size <= 1 ? 0 : min(0, max(base.high * (1 - size), v)))
  function look() {
    const { wide, high, unit: one, horizon, back, front } = base
    const unit = one * k
    if (k >= 1) return viewOf({ far: true, sky: k, wide, high, unit, horizon: horizon * k + y, back: back * k + y, front: front * k + y })
    const t = (1 - k) / max(0.001, 1 - least())
    // On a very wide screen the ground stays high: then less sky, and less from above
    const ground = (front - back) * least()
    const spread = min(SPREAD, max(1, (front - back) / ground))
    const line = blend(horizon, max(horizon, min(high * SKY, front - ground * spread - unit * 0.22)), t * (2 - t))
    const start = line + unit * 0.22
    return viewOf({
      far: true,
      sky: 1,
      wide,
      high,
      unit,
      horizon: line,
      back: start,
      front: start + (front - back) * k * blend(1, spread, t)
    })
  }
  const redo = () => {
    now = look()
  }
  redo()
  function pinned(px, py, x) {
    const z = min(DEPTH, max(0, now.deep(py)))
    const ground = py > now.back
    pin = {
      px,
      py,
      z,
      x: x + (px - base.wide / 2) / (now.size(z) * now.unit),
      by: ground ? base.line(z) + (py > now.front ? (py - now.front) / k : 0) : base.horizon - (now.horizon - py) / now.sky
    }
  }
  return {
    get view() {
      return now
    },
    get k() {
      return k
    },
    get goal() {
      return to
    },
    get least() {
      return least()
    },
    get most() {
      return most()
    },
    get moving() {
      return k !== to || pulled || abs(yTo - y) > 0.3
    },
    /** Half of the world that will fit on the screen once it has come to rest. */
    get half() {
      return base.wide / 2 / (base.unit * to)
    },
    /** All of the land is in view, or as much as fits. */
    get whole() {
      return to < 0.999 && to <= least() * 1.02
    },
    /** The picture has another size. Who sees all of it goes on seeing all of it. */
    size(wide, high) {
      const all = this.whole
      base = createView(wide, high)
      k = to = all ? least() : inside(to)
      y = yTo = edge(yTo)
      pin = null
      redo()
    },
    /** Zooms by this factor around a spot of the screen. `x` is where the camera looks. */
    zoom(factor, px, py, x) {
      if (!pin || hypot(px - pin.px, py - pin.py) > 6) pinned(px, py, x)
      to = inside(to * factor)
    },
    /** Two fingers: the ground between them stays between them, wherever they go. */
    pinch(factor, px, py, x) {
      if (pin) Object.assign(pin, { px, py })
      else pinned(px, py, x)
      pulled = fingers = true
      to = inside(to * factor)
    },
    /** To this size by itself, while the camera finds its own way. */
    go(size) {
      to = inside(size)
      pin = null
      yTo = 0
    },
    grab() {
      held = true
      yTo = y
      to = k
      pin = null
    },
    drag(by) {
      yTo = edge(yTo + by)
    },
    /** Lets go: it goes on a little, `speed` in points a millisecond. */
    release(speed = 0) {
      held = fingers = false
      yTo = edge(yTo + speed * 160)
    },
    /** One picture. Gives the camera's x that keeps the pinned spot where it is, or null when the camera is free. */
    step(seconds) {
      if (!this.moving) return null
      if (k !== to || pulled) {
        pulled = false
        k *= exp(log(to / k) * (1 - exp(-seconds / EASE)))
        if (abs(log(to / k)) < 0.002) k = to
        if (pin) y = yTo = edge(pin.py - pin.by * k)
        else y = edge(y)
      }
      if (!pin) {
        y += (edge(yTo) - y) * (1 - exp(-seconds / (held ? FOLLOW : COAST)))
        if (k <= 1) y = yTo = 0
        if (abs(yTo - y) <= 0.3) y = yTo
      }
      redo()
      const x = pin && pin.x - (pin.px - base.wide / 2) / (now.size(pin.z) * now.unit)
      if (!this.moving && !fingers) pin = null // it has arrived: the ground is free again
      return x
    }
  }
}
