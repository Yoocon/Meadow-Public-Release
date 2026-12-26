/* Paints the ground of world.js, seen straight from above: grass, paths, the square, flower beds, the pond and the stream, flat stones, and the shade of all that stands on it.
 * It is painted once (bake.mjs). Fine blades and grains come on top of it on the phone: grain.js, `laid` in gpu.js. */
import { DEPTH } from './view.js'
import { THINGS, LENGTH, BEDS, WAYS, STEPS, SHADY, pathAt, shoreAt, pondAt, paved } from './world.js'

const { abs, min, max, floor, round, hypot, sin, cos, atan2 } = Math
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const mix = (a, b, t) => {
  t = t < 0 ? 0 : t > 1 ? 1 : t
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}
const [DEEP, GRASS, LIGHT, SAND, SAND2, PAVE, PAVE2, SOIL, SOIL2, WET, WET2, SHINE] = [
  '#4c9e3c',
  '#66b647',
  '#8ccf5a',
  '#ead2a0',
  '#d6b67f',
  '#d9d2c4',
  '#bfb7a8',
  '#94683f',
  '#7b5433',
  '#4aa3dc',
  '#9bdcf0',
  '#f0ece2'
].map(rgb)
/** The colours of open ground, for beyond.js. */
export const TONES = { deep: DEEP, grass: GRASS, light: LIGHT, sand: SAND, sand2: SAND2, wet: WET, wet2: WET2 }
const hash = (x, y) => {
  const n = sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - floor(n)
}
const cloth = (x, y) => {
  const [i, j] = [floor(x), floor(y)]
  let [u, v] = [x - i, y - j]
  u = u * u * (3 - 2 * u)
  v = v * v * (3 - 2 * v)
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v
}

/** What a spot is, in the fourth number of its dot: gpu.js lays blades of grass or grains of sand over it, or nothing. */
const KIND = { grass: 255, path: 128, plain: 0 }
const PAD = 3 // some more land at both ends
const STEP = 4 // colours in steps of so much: half the size to load, and nobody sees it under the blades

/** The colour of one spot, and what it is. */
function spotAt(x, z) {
  const n = cloth(x * 0.9 + 7, z * 0.9) * 0.6 + cloth(x * 3.1, z * 3.1 + 3) * 0.4
  const wobble = (cloth(x * 2.3, z * 2.3 + 40) - 0.5) * 0.28
  let kind = KIND.grass
  let c = mix(mix(DEEP, GRASS, n * 1.7), LIGHT, (n - 0.5) * 1.6 + (z / DEPTH - 0.4) * 0.35)
  // The winding path and those to the doors. The grass is darker where it ends
  const way = max(0.52 + wobble - abs(z - pathAt(x)), ...WAYS.map(([a, back]) => (z > back && z < 4.5 ? 0.36 + wobble - abs(x - a) : -1)))
  if (way > -0.16) c = mix(c, DEEP, ((way + 0.16) / 0.12) * 0.55)
  if (way > -0.05) c = mix(c, mix(SAND2, SAND, way * 4.5 + n * 0.5), (way + 0.05) / 0.035)
  if (way > -0.02) kind = KIND.path
  const square = paved(x, z)
  if (square > 0) {
    const row = floor(z / 0.42)
    const u = x / 0.62 + (row % 2) * 0.5
    const gap = min(z / 0.42 - row, 1 - z / 0.42 + row, (u - floor(u)) * 1.4, (1 - u + floor(u)) * 1.4)
    kind = KIND.plain
    c = mix(c, gap < 0.06 ? PAVE2 : mix(PAVE, PAVE2, hash(floor(u), row) * 0.45), square / 0.06)
  }
  for (const b of BEDS) {
    const e = min(b.wide / 2 + 0.08 - abs(x - b.x), b.long - abs(z - b.z))
    if (e > 0) {
      c = mix(c, sin((z - b.z) * 34) > 0.4 ? SOIL2 : SOIL, e / 0.05)
      kind = KIND.plain
    }
  }
  if (kind === KIND.grass)
    for (const p of SHADY) {
      const e = 1 - hypot((x - p.x) / p.wide, (z - p.z) / p.long) + wobble * 2
      if (e > 0) c = mix(c, DEEP, min(0.42, e / 0.9))
    }
  const pond = 1 - pondAt(x, z)
  if (pond > -0.12) c = mix(c, SAND, (pond + 0.12) / 0.08)
  if (pond > -0.02) c = mix(c, mix(WET2, WET, pond * 2.6 + (n - 0.5) * 0.5), (pond + 0.02) / 0.04)
  if (pond > -0.05) kind = KIND.plain
  const deep = z - shoreAt(x) + wobble * 0.35
  if (deep > -0.2) {
    c = mix(c, mix(SAND2, SAND, n), (deep + 0.2) / 0.05)
    kind = KIND.path
  }
  if (deep > -0.03) {
    c = mix(c, mix(WET2, WET, deep * 2.4 + (n - 0.5) * 0.8), (deep + 0.03) / 0.04)
    kind = KIND.plain
  }
  if (deep > 0.06)
    c = mix(
      c,
      WET2,
      min(0.75, (abs(sin(z * 13 + sin(x * 2.1) * 1.7 + n * 5)) - 0.91) / 0.05) * min(1, max(0, (cloth(x * 1.7 + 9, z * 5) - 0.52) / 0.06))
    ) // lines of light on the water
  // Flat stones: painted, because the ground is seen from higher up than what stands on it
  for (const s of STEPS) {
    const [u, v] = [(x - s.x) / s.r, (z - s.z) / s.r / 0.72]
    if (u * u + v * v > 1.7) continue
    const a = atan2(v, u) + s.turn
    const e = (0.94 + 0.07 * sin(a * 3) + 0.05 * sin(a * 5 + 1) - hypot(u, v)) * s.r
    if (e > -0.05 && v > -0.5)
      c = mix(
        c,
        c.map(q => q * 0.62),
        (e + 0.05) / 0.05
      )
    if (e <= 0) continue
    c = mix(c, mix(PAVE2, PAVE, e / 0.05 + n * 0.5), e / 0.025)
    if (e > 0.05 && v < -0.25) c = mix(c, SHINE, 0.45)
    kind = KIND.plain
  }
  return [c, kind]
}

/** The whole picture. `fine` = dots for one unit. */
export function paintGround(fine = 56) {
  const [w, h] = [round((LENGTH + PAD * 2) * fine), round((DEPTH + 1) * fine)]
  const data = new Uint8Array(w * h * 4)
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      const [c, kind] = spotAt(px / fine - PAD, py / fine)
      data.set([...c, kind], (py * w + px) * 4)
    }
  // The shade of everything that stands still is part of the picture
  for (const { model, x, z, turn, size, up } of THINGS) {
    if (model.shadow[0] <= 0.05 || up || ['wheel', 'hands', 'barnInside'].includes(model.id)) continue
    const [a, b] = model.shadow.map(v => v * size * (model.shadow[0] < 0.31 ? 0.45 : 1))
    const [s, c] = [sin(turn), cos(turn)]
    const reach = max(a, b) * 1.2
    for (let py = max(0, floor((z - reach) * fine)); py < min(h, (z + reach) * fine); py++)
      for (let px = max(0, floor((x - reach + PAD) * fine)); px < min(w, (x + reach + PAD) * fine); px++) {
        const [u, v] = [px / fine - PAD - x, py / fine - z]
        const d = hypot((u * c - v * s) / a, (u * s + v * c) / b)
        if (d > 1.12) continue
        const at = (py * w + px) * 4
        const k = 1 - min(1, (1.12 - d) / 0.35) * 0.36
        for (let q = 0; q < 3; q++) data[at + q] *= k
      }
  }
  for (let i = 0; i < data.length; i++) if (i % 4 < 3) data[i] = min(255, round(data[i] / STEP) * STEP)
  return { data, w, h, pad: PAD, fine }
}
