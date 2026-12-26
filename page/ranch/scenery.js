/* Turns the world into what the graphics chip needs. Painted once and kept in baked.js: one picture for all things, a mesh for every kind of thing, the ground, the hills and the clouds.
 * Put together on the phone, since that is quick and would be a lot to load: one mesh for every stretch of land. */
import { prepareSolid } from './solid.js'
import { pack } from './gather.js'
import { FLOWERS } from './props.js'
import { THINGS } from './world.js'
import { paintGround } from './ground.js'
import { paintGrain } from './grain.js'

const STRETCH = 3.5 // units of land in one mesh: only those in view are drawn
const [OWN, EACH] = [8, 11] // numbers for one corner: place 3, normal 3, paint 2, and in a stretch also where its thing stands 2, how it bends 1
/** How much a thing gives way to wind and feet; anything else stands firm. */
const BENDS = { tuft: 1, reeds: 0.7, tree: 0.05, fruitTree: 0.05, bush: 0.08 }
const bends = ({ id, bend }) => bend ?? BENDS[id] ?? (FLOWERS.some(f => f.id === id) ? 0.9 : 0)
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const mix = (a, b, t) => a.map((v, d) => v + (b[d] - v) * Math.max(0, Math.min(1, t)))

/** Everything that has to be painted. `moving` things are not part of the still scenery. */
export function paintScenery({ moving = [] } = {}) {
  const kinds = [...new Set(THINGS.map(t => t.model))].filter(m => !moving.includes(m.id))
  const shapes = kinds.map(m => prepareSolid(m).parts.flatMap(p => p.shapes))
  const { places, ...paint } = pack(shapes.flat().map(s => s.texture))
  let n = 0
  const models = Object.fromEntries(
    kinds.map((model, i) => {
      const [corners, faces] = [[], []]
      for (const { pos, nor, uv, tri, texture } of shapes[i]) {
        const [first, place] = [corners.length / OWN, places[n++]]
        for (let k = 0; k < pos.length / 3; k++)
          corners.push(
            ...pos.slice(k * 3, k * 3 + 3),
            ...nor.slice(k * 3, k * 3 + 3),
            (place[0] + 0.5 + uv[k * 2] * (texture.w - 1)) / paint.w,
            (place[1] + 0.5 + uv[k * 2 + 1] * (texture.h - 1)) / paint.h
          )
        for (const t of tri) faces.push(first + t)
      }
      return [model.id, { corners: Float32Array.from(corners), faces: Uint16Array.from(faces) }]
    })
  )
  return {
    paint: { data: paint.data, w: paint.w, h: paint.h },
    models,
    ground: paintGround(),
    grain: paintGrain(),
    far: paintHills(),
    clouds: paintClouds()
  }
}

/* The camera only slides along the strip, so what faces away from it is never seen, and those faces are left out. What bends or trembles may turn a little toward us, so it keeps some more. */
const [TILT_C, TILT_S] = [Math.cos(0.3), Math.sin(0.3)]
const [FIRM, SOFT] = [-0.03, -0.3]
function faces2us(at, a, b, c, least) {
  const ux = at[b] - at[a],
    uy = at[b + 1] - at[a + 1],
    uz = at[b + 2] - at[a + 2]
  const vx = at[c] - at[a],
    vy = at[c + 1] - at[a + 1],
    vz = at[c + 2] - at[a + 2]
  const nx = uy * vz - uz * vy,
    ny = uz * vx - ux * vz,
    nz = ux * vy - uy * vx
  return TILT_S * ny + TILT_C * nz > least * Math.sqrt(nx * nx + ny * ny + nz * nz)
}

/** The painted scenery with everything in its place: `stretches` of { corners, faces, from, to }, from left to right. */
export function layOut(scenery) {
  const rows = []
  for (const t of THINGS) if (scenery.models[t.model.id]) (rows[Math.max(0, Math.floor(t.x / STRETCH) + 2)] ||= []).push(t)
  const stretches = rows.filter(Boolean).map(here => {
    const many = here.reduce((sum, t) => sum + scenery.models[t.model.id].corners.length / OWN, 0)
    if (many > 65535) throw new Error('too much on one stretch')
    const corners = new Float32Array(many * EACH)
    const faces = []
    let [first, from, to] = [0, Infinity, -Infinity]
    for (const { model, x, z, turn, size, up = 0 } of here) {
      const { corners: own, faces: all } = scenery.models[model.id]
      const [s, c, soft] = [Math.sin(turn), Math.cos(turn), bends(model)]
      for (let k = 0, o = first * EACH; k < own.length; k += OWN, o += EACH) {
        const a = own[k],
          d = own[k + 2],
          na = own[k + 3],
          nd = own[k + 5]
        corners[o] = (a * c + d * s) * size
        corners[o + 1] = own[k + 1] * size + up
        corners[o + 2] = (d * c - a * s) * size
        corners[o + 3] = na * c + nd * s
        corners[o + 4] = own[k + 4]
        corners[o + 5] = nd * c - na * s
        corners[o + 6] = own[k + 6]
        corners[o + 7] = own[k + 7]
        corners[o + 8] = x
        corners[o + 9] = z
        corners[o + 10] = soft
        const side = x + corners[o]
        if (side < from) from = side
        if (side > to) to = side
      }
      for (let i = 0; i < all.length; i += 3) {
        const a = first + all[i],
          b = first + all[i + 1],
          d = first + all[i + 2]
        if (faces2us(corners, a * EACH, b * EACH, d * EACH, soft ? SOFT : FIRM)) faces.push(a, b, d)
      }
      first += own.length / OWN
    }
    return { corners, faces: Uint16Array.from(faces), from, to }
  })
  return { ...scenery, stretches }
}

/** Round hills with small trees, in a picture that repeats sideways. */
function paintHills() {
  const [w, h] = [1100, 110]
  const data = new Uint8Array(w * h * 4)
  const rows = [
    { tall: [62, 20, 11, 0.4], top: '#a8dcb4', low: '#86c79a' },
    { tall: [38, 13, 8, 2.1], top: '#9bd77a', low: '#74bd5c' },
    { tall: [17, 8, 4, 4.4], top: '#83cb58', low: '#5fae47' }
  ].map(r => ({ ...r, top: rgb(r.top), low: rgb(r.low) }))
  const ridge = ({ tall: [base, a, b, at] }, x) => {
    const u = (x / w) * Math.PI * 2
    return base + a * Math.sin(u * 3 + at) + b * Math.sin(u * 7 + at * 2)
  }
  const trees = [...Array(26)].map((_, i) => {
    const x = (i * 67.3 + (i % 5) * 13) % w
    const row = rows[1 + (i % 2)]
    return { x, y: h - ridge(row, x) - 5, r: 6 + ((i * 7) % 6), row }
  })
  for (let x = 0; x < w; x++)
    for (let y = 0; y < h; y++) {
      let [c, a] = [[134, 199, 154], 0]
      for (const row of rows) {
        const over = ridge(row, x) - (h - y)
        for (const t of trees)
          if (t.row === row)
            for (const wrap of [-w, 0, w]) {
              const [u, v] = [x - t.x + wrap, y - t.y]
              const angle = Math.atan2(v, u)
              const edge = (Math.cos(Math.PI / 7) / Math.cos(((angle + 9) % ((Math.PI * 2) / 7)) - Math.PI / 7)) * t.r - Math.hypot(u, v)
              if (edge > 0) {
                c = mix(rgb('#7cc65a'), rgb('#4b9b49'), 0.5 + ((u * 0.4 + v) / t.r) * 0.5)
                a = Math.max(a, Math.min(1, edge))
              }
            }
        if (over > 0) {
          c = mix(row.top, row.low, over / 30)
          a = Math.max(a, Math.min(1, over))
        }
      }
      data.set([...c, a * 255], (y * w + x) * 4)
    }
  return { data, w, h }
}

function paintClouds() {
  const [w, h] = [450, 120] // half size, clouds are soft anyway
  const data = new Uint8Array(w * h * 4)
  const puffs = [
    [40, 0.52, 1],
    [150, 0.28, 1.25],
    [255, 0.6, 0.85],
    [350, 0.36, 1.1],
    [428, 0.7, 0.6]
  ].flatMap(([x, y, s]) =>
    [
      [-19, 3, 9],
      [-8, -3, 13],
      [7, -5, 15],
      [20, 2, 11]
    ].map(([a, b, r]) => [x + a * s, h * y + b * s, r * s])
  )
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let [c, a] = [[255, 255, 255], 0]
      for (const [cx, cy, r] of puffs)
        for (const wrap of [-w, 0, w]) {
          const d = Math.hypot(x - cx + wrap, (y - cy) * 1.15)
          if (d < r) {
            const e = Math.min(1, (r - d) / 1.6)
            c = mix(c, mix([255, 255, 255], [206, 229, 244], (y - cy + r * 0.2) / r), e)
            a = Math.max(a, e)
          }
        }
      data.set([...c, a * 255], (y * w + x) * 4)
    }
  return { data, w, h }
}
