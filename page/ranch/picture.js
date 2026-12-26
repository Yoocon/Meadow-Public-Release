/* One picture of the meadow: the sky, the land, who is in view, their signs and the lights of the night. It reads `ranch` and changes nothing in it. */
import { placeRoot, placeParts, bones } from './rig.js'
import { DEPTH } from './view.js'
import { PLACES, LENGTH, LIGHTS } from './world.js'
import { lightAt, topAt } from './hours.js'
import { leanOf } from './things.js'
import { BITS } from './bits.js'

const { min, max, abs, sin } = Math
const SHINE = 0.55 // so much of the dark falls on the signposts: their words stay easy to read at night
const FLIES = 26 // fireflies
const BALLOON = 48 // points

/** `turning` = the things that turn by themselves, like the wheel. `art` = what was painted before, for the bits. */
export function createPicture(ranch, turning, art) {
  const { stage, herd, houses, signs } = ranch
  const bits = Object.fromEntries(Object.entries(BITS).map(([k, model]) => [k, stage.load(bones(model), art[k])]))
  const flat = placeParts(bits.dust.model, {})
  const bitRoot = new Float32Array(12)

  /** Where something stands on the screen, in points. */
  const at = (x, z) => {
    const { view, look } = ranch
    const s = view.size(z) * view.unit
    return { x: view.wide / 2 + (x - look) * s, y: view.line(z), unit: s }
  }
  const deep = z => 0.8 - (1.6 * z) / DEPTH
  const dot = p => ({ x: p.x * ranch.dots, y: p.y * ranch.dots, unit: p.unit * ranch.dots })
  const within = ({ x, z }, more) => abs(at(x, z).x - ranch.view.wide / 2) < ranch.view.wide / 2 + more

  const visible = one => within(one, one.reach * 1.6 * ranch.view.unit)
  const visibleBit = b => within(b, 40)

  /** A small flat picture that always looks at us. `up` = how much bigger than its place says. */
  const sprite = (mesh, p, size, depth, flip) =>
    stage.draw(mesh, { ...dot({ ...p, unit: p.unit * size }), deep: depth, parts: flat, root: placeRoot(mesh.model, { flip }, bitRoot) })

  function draw() {
    const { view, look, dots, night, wide } = ranch
    const shown = herd.all.filter(visible).map(one => ({ one, p: at(one.x, one.z) }))
    herd.pose(shown.map(s => s.one))
    stage.begin(ranch.canvas.width, ranch.canvas.height)
    stage.back(view, look, dots, { rainbow: ranch.well ? 1 - night : 0, night, bar: ranch.bar, roof: topAt(night) })
    if (wide) landShadows()
    creatureShadows(shown)
    stage.things(
      view,
      look,
      herd.time,
      shown.map(s => s.one).filter(o => o.y < 0.4 && o.home[2]),
      herd.things.shakes.map(s => ({ ...s, lean: leanOf(s) }))
    )
    const near = t => abs(t.x - look) < view.half * 2
    turning.filter(near).forEach(drawThing)
    houses.all.filter(h => near(h) && (h.id !== 'barnInside' || houses.byId('barn').open)).forEach(drawHouse)
    stage.day = lightAt(night * SHINE)
    signs.all.filter(near).forEach(drawSignpost)
    stage.day = lightAt(night)
    lights()
    shown.forEach(drawCreature)
    shown.forEach(drawSign)
    for (const b of herd.bits.list) if (b.age >= 0 && visibleBit(b)) drawBit(b)
    stage.day = lightAt(night * SHINE)
    for (const { lean, ...p } of balloons()) sprite(bits.help, p, 1, -0.9, lean)
    stage.day = lightAt(night)
    return shown
  }

  function landShadows() {
    const { view, shades } = ranch
    stage.shadows(
      shades
        .filter(s => within(s, 60) && view.line(s.z) < view.high + 30)
        .map(s => ({ ...dot(at(s.x, s.z)), wide: s.wide, long: s.long, turn: 0, dark: 0.5 }))
    )
  }

  function creatureShadows(shown) {
    stage.shadows(
      shown.map(({ one: { mover }, p }) => {
        const k = 1 / (1 + max(0, mover.root.up) * 0.35)
        return { ...dot(p), wide: mover.model.shadow[0] * k, long: mover.model.shadow[1] * k, turn: mover.root.turn, dark: 0.55 * k * k }
      })
    )
  }

  function drawThing(t) {
    if (t.model.id === 'wheel') t.pose.all.turn[2] = herd.time * 0.6
    const { model } = t.mesh
    stage.draw(t.mesh, {
      ...dot(at(t.x, t.z)),
      deep: deep(t.z),
      parts: placeParts(model, t.pose),
      root: placeRoot(model, { turn: t.turn })
    })
  }

  function drawHouse(h) {
    const { pose, squash } = houses.pose(h, herd.time)
    const { model } = h.mesh
    const p = dot(at(h.x, h.z))
    stage.draw(h.mesh, {
      ...p,
      unit: p.unit * h.size,
      deep: deep(h.z),
      parts: placeParts(model, pose),
      root: placeRoot(model, { turn: h.turn }),
      squash
    })
  }

  function drawSignpost(s) {
    const p = at(s.x, s.z)
    const shake = s.between && herd.things.shakes.find(q => abs(q.x - s.x) < 0.1 && abs(q.z - s.z) < 0.1)
    const { unit, parts, root } = signs.pose(s, p, shake ? leanOf(shake) : 0)
    stage.draw(s.mesh, { ...dot({ ...p, unit }), deep: deep(s.z), parts, root })
  }

  /** Eyes that are lamps at night: right after their creature, so whoever stands in front hides them. */
  function lanterns({ mover: { model, parts, rootRows: r, squash } }, { x, y, unit }) {
    if (r[8] ** 2 > 0.7 || r[10] < 0) return // it looks away
    const head = model.parts.findIndex(p => p.name === 'head') * 12
    const row = (m, i, v) => m[i] * v[0] + m[i + 1] * v[1] + m[i + 2] * v[2] + m[i + 3]
    const eye = side => {
      const v = [0, 1, 2].map(i => row(parts, head + i * 4, [side, 0.055, 0.32]) * squash[i])
      const color = [0.6, 0.41, 0.12].map(c => c * ranch.night)
      return { x: x + row(r, 0, v) * unit, y: y - row(r, 4, v) * unit, unit, wide: 0.27, color }
    }
    stage.glows([eye(0.185), eye(-0.185)])
  }

  function drawCreature({ one, p }) {
    const { mover, state } = one
    stage.draw(one.mesh, {
      ...dot(p),
      deep: deep(one.z),
      parts: mover.parts,
      root: placeRoot(mover.model, mover.root, (mover.rootRows ??= new Float32Array(12))),
      squash: mover.squash,
      wave: mover.wave,
      fold: mover.fold,
      sinks: mover.set.sinks || state.wade > 0,
      faded: state.gone,
      shut: state.shut
    })
    if (ranch.night > 0.15 && mover.set.stony && !state.shut) lanterns(one, dot(p))
  }

  /** The sign over its head. Who is down keeps one for as long as it lasts. */
  function drawSign({ one, p }) {
    const { sign, feeling, mover } = one
    if (!sign && (!feeling.down || one.mode === 'held')) return
    const age = sign ? sign.age : 9
    const size = (sign ? min(1, age * 7) * min(1, sign.left * 6) : 1) * (1.15 + 0.25 * max(0, 0.25 - age) * 4)
    const y = p.y - (max(0, mover.root.up) + mover.top * mover.squash[1] + 0.32) * p.unit
    sprite(bits[sign ? sign.kind : 'bang'], { ...p, y }, size, deep(one.z) - 0.01, sign ? sin(age * 5) * 0.1 : 0)
  }

  function drawBit(b) {
    const t = b.age / b.life
    const size = b.size * (1 + (b.grow - 1) * t) * (b.whole ? min(1, (b.life - b.age) * 5) : min(1, (1 - t) * 4) * min(1, t * 9 + 0.3))
    const p = at(b.x, b.z)
    sprite(bits[b.kind], { ...p, y: p.y - b.y * p.unit }, size, deep(b.z) - 0.004, b.turn)
  }

  /** Lamps, windows, fires, and fireflies that wander a little. */
  function lights() {
    const { night } = ranch
    if (night < 0.15) return
    const list = []
    const add = (x, z, up, wide, color, flat = false) => {
      if (!within({ x, z }, wide * at(x, z).unit)) return
      const p = at(x, z)
      list.push({ ...dot({ ...p, y: p.y - up * p.unit }), wide, color, flat })
    }
    const times = (color, k) => color.map(c => c * k)
    for (const { x, z, up, wide, pool, color = [0.62, 0.46, 0.2] } of LIGHTS) {
      add(x, z, up, wide, times(color, night))
      if (pool) add(x, z + 0.25, 0, pool, times(color, night * 0.57), true)
    }
    for (const b of herd.bits.list)
      if (b.burns) {
        const k = night * min(1, (b.life - b.age) * 5) * (0.9 + sin(b.age * 13) * 0.1)
        add(b.x, b.z, 0.35, 1.5, times([0.95, 0.55, 0.18], k))
        add(b.x, b.z + 0.1, 0, 2.6, times([0.6, 0.32, 0.1], k), true)
      }
    const { time } = herd
    for (let i = 0; i < FLIES; i++) {
      const glow = max(0, sin(time * 0.9 + i * 2.4)) * night
      if (glow <= 0.05) continue
      const x = (i * 1.618 + sin(time * 0.21 + i) * 0.7) % LENGTH
      const z = 1.2 + ((i * 2.7) % 5.6) + sin(time * 0.33 + i * 2) * 0.3
      add(x, z, 0.5 + (i % 4) * 0.22 + sin(time * 0.8 + i) * 0.12, 0.17, times([0.75, 0.95, 0.3], glow))
    }
    stage.glows(list)
  }

  /** A red balloon for every place where somebody needs help. It hangs in the sky above whoever it is, and at the edge of the screen while that is further on. */
  function balloons() {
    const { view, look, bar, calm, calls } = ranch
    const room = BALLOON * 0.36 + 9
    return calls.map(({ id, one }, i) => {
      const spot = one ? at(one.x, one.z) : at(PLACES.find(p => p.id === id)?.look ?? look, 1)
      const x = min(view.wide - room, max(room, spot.x))
      const sway = calm ? 0 : sin(herd.time * 1.1 + i * 2)
      // It comes down to its creature as that comes into view, and never lies before the signpost
      const near = one ? max(0, min(1, (min(spot.x, view.wide - spot.x) - room) / 60)) : 0
      const sky = bar + 58 + (i % 3) * 46
      const head = one ? spot.y - (one.y + one.mover.top + 1.3) * spot.unit : 0
      const y = sky + (max(sky, head) - sky) * near * near * (3 - 2 * near) + sway * 2.5
      return {
        id,
        one,
        x,
        y: min(y, max(sky, view.high - room)),
        unit: BALLOON,
        lean: sway * 0.06 + max(-1, min(1, (spot.x - x) / 60)) * -0.22
      }
    })
  }

  /** Where the names hang, as { one, x, y }: at the feet. On somebody's back they hang beside it, left and right in turn, or they would all lie on each other. */
  const feet = shown =>
    shown.map(({ one, p }) => {
      if (!one.on?.back) return { one, x: p.x, y: p.y }
      let storey = 0
      for (let o = one; o?.on?.back; o = o.on.back) storey++
      return { one, x: p.x + (storey % 2 ? 1.15 : -1.15) * p.unit, y: p.y - (one.y + 0.35) * p.unit }
    })

  return { draw, at, feet, balloons, visible, visibleBit }
}
