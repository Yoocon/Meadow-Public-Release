/* Finger and mouse on the canvas: tap or carry a creature, press a board or a house, drag the ground, zoom on a big screen. */
import { DEPTH } from './view.js'
import { clamp } from './numbers.js'
import { BANK } from './world.js'

const { max, abs, hypot } = Math
const SLIP = 8 // points a finger may move and it is still a tap
const PRESS = 700 // ms a press on a house or a board may last
/** How far beside a creature still counts, in points: a finger is thicker than a mouse. */
const [FINGER, MOUSE] = [12, 4]
/** Points for one line and one page of a wheel. */
const WHEEL = [1, 33, 400]

/** `onpoke(one)` hears a tap on a creature, or on nothing with null, `onhouse(id)` on a building, `onsign({ go, one })` on a signpost or a balloon,
 * `onhover(what)` what lies under the mouse. `at` and `balloons` come from picture.js. */
export function createFingers(ranch, { at, balloons, counter, onpoke, onhouse, onsign, onhover }) {
  const { canvas, herd, houses, signs, camera, lens, wake } = ranch
  let held = null // the creature under the finger: { one, id, from, time, last, lifted, … }
  let panning = null // the ground under the finger: { id, start, at, … }
  let pinch = null // two fingers on a big screen: { ids, spots, apart }
  let mouse = null // where the mouse is, when it is over the field
  let over = null // what onhover heard last

  const point = e => {
    const box = canvas.getBoundingClientRect()
    return [e.clientX - box.left, e.clientY - box.top]
  }
  const find = (px, py, near) =>
    herd.all
      .map(one => {
        const { x, y, unit } = at(one.x, one.z)
        const tall = (one.set.tall || 1) * unit
        const middle = y - one.y * unit - tall / 2
        return { one, d: max(abs(px - x) / (one.r * unit + near), abs(py - middle) / (tall / 2 + near)) - one.z * 0.02 }
      })
      .filter(f => f.d < 1)
      .sort((a, b) => a.d - b.d)[0]?.one

  /** Where the finger is in the world, with the creature hanging from it. Its shade shows where it will land. */
  const hand = () => {
    const { view, look } = ranch
    const [px, py] = held.last
    const feet = py + held.grab // where its feet are on the screen
    const z = clamp(view.deep(feet + 0.5 * view.unit), 0.5, BANK)
    const s = view.size(z) * view.unit
    return [look + (px - view.wide / 2) / s, max(0, (view.line(z) - feet) / s), z]
  }

  /** The board or the balloon at this spot: { go }, with the board to press. A balloon hangs in front of the boards, but only a finger right on it is meant for it there. */
  function pointer(px, py) {
    const near = balloons()
      .map(({ id, one, x, y }) => ({ go: id, one, d: hypot(px - x, py - y) }))
      .sort((a, b) => a.d - b.d)[0]
    if (near?.d < 18) return near
    return signs.find(px, py, at) || (near?.d < 26 ? near : undefined)
  }

  /** What lies under the mouse. It may walk away by itself, so this is asked for every picture. */
  function hover() {
    const looks = mouse && !panning
    const sign = !held && looks && pointer(...mouse)
    const one = held?.one || (looks && find(...mouse, sign ? 0 : MOUSE))
    const house = !one && !sign && looks && houses.find(...mouse, at)
    const cursor = held?.lifted || panning ? 'grabbing' : one || house || sign ? 'pointer' : 'grab'
    if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor
    let what = null
    if (!held?.lifted && one) what = { one, tall: one.set.tall || 1, up: one.y, ...at(one.x, one.z) }
    else if (house) what = { house: house.id, tall: houses.tall(house), up: 0, ...at(house.x, house.z) }
    if (what || over) onhover?.(what)
    over = what
  }

  /** Boards and houses let go of the finger. */
  const release = () => {
    houses.release()
    signs.release()
  }

  /** Two fingers: how far apart they are is the zoom, the spot between them moves the ground. */
  function pinched(e) {
    pinch.spots[pinch.ids.indexOf(e.pointerId)] = point(e)
    const [a, b] = pinch.spots
    const apart = max(20, hypot(a[0] - b[0], a[1] - b[1]))
    const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    if (pinch.apart) lens.pinch(apart / pinch.apart, x, y, ranch.look)
    pinch.apart = apart
    wake()
  }

  /** The finger drags the ground. Its news comes when the phone likes; the camera makes an even move of it. */
  function drag(p, time, kind) {
    // A phone may report one move twice, as a pointer and as a touch, each with its own time. The first kind leads, the other only takes over when that falls silent
    if (kind !== panning.kind && panning.kind && time - panning.heard < 150) return
    Object.assign(panning, { kind, heard: time })
    const by = p[0] - panning.start[0]
    if (panning.tap && hypot(by, p[1] - panning.start[1]) > SLIP) {
      Object.assign(panning, { tap: false, house: null, sign: null })
      release()
    }
    counter.heard(time)
    if (ranch.wide) {
      const moved = p[1] - (panning.at || panning.start)[1]
      const pause = max(1, time - (panning.moved || panning.time))
      panning.up = (panning.up || 0) * 0.6 + (moved / pause) * 0.4
      Object.assign(panning, { at: p, moved: time })
      lens.drag(moved)
    }
    camera.drag(time, -by / panning.unit)
  }

  function down(e) {
    if (ranch.wide && panning && !pinch && e.pointerType === 'touch' && e.pointerId !== panning.id) {
      pinch = { ids: [panning.id, e.pointerId], spots: [panning.at || panning.start, point(e)] }
      camera.release(e.timeStamp) // the first finger does not slide the ground any more
      camera.stop()
      lens.release()
      release()
      panning = null
      canvas.setPointerCapture(e.pointerId)
      return
    }
    if (held || panning || pinch || e.button) return
    herd.touch()
    const p = point(e)
    const [id, time] = [e.pointerId, e.timeStamp]
    const sliding = camera.gliding
    const sign = !sliding && pointer(...p) // a finger that stops the view presses nothing
    const one = find(...p, sign ? 0 : ranch.wide && e.pointerType === 'mouse' ? MOUSE : FINGER) // on a board only a creature right in front of it counts
    camera.stop()
    if (one) {
      const { y, unit } = at(one.x, one.z)
      held = { one, id, time, from: p, last: p, grab: y - one.y * unit - p[1], up: 0, lifted: false }
    } else {
      if (sign?.sign) signs.press(sign)
      const house = !sliding && !sign && houses.find(...p, at)
      if (house) houses.press(house)
      const { view } = ranch
      panning = { house, sign, id, time, start: p, tap: true, unit: view.unit * view.size(clamp(view.deep(p[1]), 0, DEPTH)) }
      camera.grab(time)
      if (ranch.wide) lens.grab()
      counter.begin(time)
    }
    canvas.setPointerCapture(id)
    wake()
  }

  function move(e) {
    if (e.pointerType === 'mouse') {
      mouse = point(e)
      if (ranch.wide) {
        if (herd.alone > 1) herd.touch()
        if (ranch.asleep) wake()
      }
    }
    if (pinch?.ids.includes(e.pointerId)) pinched(e)
    else if (e.pointerId === panning?.id) drag(point(e), e.timeStamp, 'pointer')
    else if (e.pointerId === held?.id) carry(point(e), e.timeStamp)
  }

  function carry(p, time) {
    held.up = held.up * 0.6 + ((held.last[1] - p[1]) / max(1, time - (held.at || held.time))) * 0.4
    held.at = time
    held.last = p
    if (!held.lifted && hypot(p[0] - held.from[0], p[1] - held.from[1]) > SLIP) {
      held.lifted = true
      herd.pick(held.one, hand())
    }
    if (held.lifted) held.one.hand = hand()
  }

  function up(e) {
    const [two, ground, one] = [pinch?.ids.includes(e.pointerId), e.pointerId === panning?.id, e.pointerId === held?.id]
    if (!two && !ground && !one) return
    herd.touch() // nobody has touched it since now, not since the finger came
    if (two) {
      // The finger that stays does nothing until it is lifted too
      pinch = null
      lens.release()
    } else if (ground) letGo(e)
    else drop(e)
    wake()
  }

  /** The finger leaves the ground, a board or a house. */
  function letGo(e) {
    const { house, sign, tap, time, up, moved } = panning
    const pressed = e.type === 'pointerup' && e.timeStamp - time < PRESS
    camera.release(e.timeStamp)
    if (ranch.wide) lens.release(e.timeStamp - moved < 60 ? up : 0)
    panning = null
    release()
    if (sign && pressed) {
      camera.stop()
      onsign(sign)
    } else if (house && pressed) {
      camera.stop()
      houses.tap(house)
      onhouse?.(house.id)
    } else if (tap) onpoke?.(null)
  }

  /** The finger leaves a creature. */
  function drop(e) {
    const { one, lifted, up, at: moved } = held
    held = null
    if (lifted) herd.drop(one, e.timeStamp - moved < 90 ? ((up * 1000) / ranch.view.unit) * 0.6 : 0)
    else if (e.type === 'pointerup') {
      herd.poke(one)
      onpoke?.(one)
    }
  }

  function wheel(e) {
    if (!ranch.wide) return
    e.preventDefault() // else the browser zooms the page, or goes back to the last one
    if (held || panning) return
    const [across, down] = [e.deltaX, e.deltaY].map(v => v * (WHEEL[e.deltaMode] ?? 1))
    herd.touch()
    if (abs(across) > abs(down)) camera.push(across / ranch.view.unit)
    else {
      camera.stop()
      lens.zoom(Math.exp(-clamp(down, -240, 240) * (e.ctrlKey ? 0.01 : 0.0019)), ...point(e), ranch.look)
    }
    wake()
  }

  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('pointerleave', () => {
    if (!mouse) return
    mouse = null
    if (ranch.asleep) wake()
  })
  canvas.addEventListener('wheel', wheel, { passive: false })
  // The app around the page may want sideways drags for itself. They are the field's
  for (const type of ['touchstart', 'touchmove'])
    canvas.addEventListener(
      type,
      e => {
        if (e.cancelable) e.preventDefault()
        if (type === 'touchmove' && panning && e.touches?.length === 1) drag(point(e.touches[0]), e.timeStamp, 'touch')
      },
      { passive: false }
    )

  return {
    hover,
    /** A finger or a mouse button is down on a creature, or on the ground. */
    get held() {
      return !!held
    },
    get panning() {
      return !!panning
    },
    /** Where the creature in the hand is on the screen, from left to right; null when nothing is lifted. */
    get carries() {
      return held?.lifted ? held.last[0] : null
    },
    /** The world moved under the creature in the hand. */
    follow() {
      held.one.hand = hand()
    },
    /** Lets go of whoever leaves the field. */
    forget(gone) {
      if (gone.includes(held?.one)) held = null
    },
    /** The screen became a big one, or a phone's. */
    reset() {
      pinch = mouse = null
    }
  }
}
