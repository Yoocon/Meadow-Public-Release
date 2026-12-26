/* The land beyond the ranch, for a big screen that shows more than the strip: grass, the path and the stream going on, the fence, trees at the sides, flowers in front.
 * Nothing new is painted: the plants are copies of ones that stand on the ranch, and the ground is the same sum as in ground.js, done by the graphics chip. */
import { DEPTH } from './view.js'
import { FLOWERS } from './props.js'
import { THINGS, LENGTH, pathAt, shoreAt } from './world.js'
import { TONES } from './ground.js'

const REACH = 34 // units it goes on at both sides
const FRONT = 13 // and so far to the front
const EACH = 11 // numbers for one corner, as in scenery.js: place 3, normal 3, paint 2, where it stands 2, how it bends 1
/** The other side of the stream. */
const farBank = x => 9.05 + 0.12 * Math.sin(x * 1.3 + 2)
const glsl = rgb => `vec3(${rgb.map(v => (v / 255).toFixed(4)).join(', ')})`

/** grown(x, z): the colour of open ground. Only where the painted map ends, softly. */
export const LAND = `
float hash(vec2 p) { return fract(sin(p.x * 127.1 + p.y * 311.7) * 43758.5453); }
float cloth(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
vec3 grown(vec2 w) {
  float n = cloth(vec2(w.x * 0.9 + 7.0, w.y * 0.9)) * 0.6 + cloth(vec2(w.x * 3.1, w.y * 3.1 + 3.0)) * 0.4;
  vec3 c = mix(${glsl(TONES.deep)}, ${glsl(TONES.grass)}, clamp(n * 1.7, 0.0, 1.0));
  c = mix(c, ${glsl(TONES.light)}, clamp((n - 0.5) * 1.6 + (min(w.y, ${DEPTH.toFixed(2)}) / ${DEPTH.toFixed(2)} - 0.4) * 0.35, 0.0, 1.0));
  float wobble = (cloth(vec2(w.x * 2.3, w.y * 2.3 + 40.0)) - 0.5) * 0.28;
  float way = 0.52 + wobble - abs(w.y - (4.35 + sin(w.x * 0.42) * 0.35 + sin(w.x * 0.17 + 1.0) * 0.25));
  c = mix(c, ${glsl(TONES.deep)}, clamp((way + 0.16) / 0.12, 0.0, 1.0) * 0.55);
  c = mix(c, mix(${glsl(TONES.sand2)}, ${glsl(TONES.sand)}, clamp(way * 4.5 + n * 0.5, 0.0, 1.0)), clamp((way + 0.05) / 0.035, 0.0, 1.0));
  float deep = min(w.y - (7.19 + 0.09 * sin(w.x * 1.7) + 0.06 * sin(w.x * 3.1 + 1.0)), 9.05 + 0.12 * sin(w.x * 1.3 + 2.0) - w.y) + wobble * 0.35;
  c = mix(c, mix(${glsl(TONES.sand2)}, ${glsl(TONES.sand)}, n), clamp((deep + 0.2) / 0.05, 0.0, 1.0));
  c = mix(c, mix(${glsl(TONES.wet2)}, ${glsl(TONES.wet)}, clamp(deep * 2.4 + (n - 0.5) * 0.8, 0.0, 1.0)), clamp((deep + 0.03) / 0.04, 0.0, 1.0));
  float line = clamp((abs(sin(w.y * 13.0 + sin(w.x * 2.1) * 1.7 + n * 5.0)) - 0.91) / 0.05, 0.0, 0.75) * clamp((cloth(vec2(w.x * 1.7 + 9.0, w.y * 5.0)) - 0.52) / 0.06, 0.0, 1.0);
  return mix(c, ${glsl(TONES.wet2)}, line * step(0.06, deep));
}`

/** The corners and faces of the first thing of this kind that stands on the ranch, taken out of its stretch. */
function copyOf(plan, id) {
  const { x, z } = THINGS.find(t => t.model.id === id && !t.up)
  for (const { corners, faces } of plan.stretches) {
    const mine = i => Math.hypot(corners[i * EACH + 8] - x, corners[i * EACH + 9] - z) < 0.01 // they are kept rounded
    const some = [...faces].filter(mine)
    if (!some.length) continue
    const order = [...new Set(some)]
    const at = new Map(order.map((i, n) => [i, n]))
    return { corners: order.map(i => corners.slice(i * EACH, i * EACH + EACH)), faces: some.map(i => at.get(i)) }
  }
  throw new Error(`no ${id} on the ranch`)
}

/** Everything that stands out there: [kind, x, z, size]. The same every time. */
export function growth() {
  let seed = 23
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const list = []
  const fences = THINGS.filter(t => t.model.id === 'fence').map(t => t.x)
  for (let x = Math.min(...fences) - 1.2; x > -REACH; x -= 1.2) list.push(['fence', x, 0.12, 1])
  for (let x = Math.max(...fences) + 1.2; x < LENGTH + REACH; x += 1.2) list.push(['fence', x, 0.12, 1])
  const plants = FLOWERS.map(f => f.id).filter(id => THINGS.some(t => t.model.id === id))
  // At both sides: a loose row of trees along the fence, and some standing free, off the path
  for (const [side, from] of [
    [-1, -1.9],
    [1, LENGTH + 1.9]
  ])
    for (let far = 0; far < REACH - 3; far += 1.5 + next() * 1.4) {
      const x = from + side * far
      list.push([['tree', 'bush', 'fruitTree', 'tree', 'bush'][Math.floor(next() * 5)], x, 0.65 + next() * 0.5, 0.85 + next() * 0.3])
      const z = 1.8 + next() * (DEPTH - 2)
      if (Math.abs(z - pathAt(x)) > 1.1)
        list.push([['tree', 'bush', 'rock', 'bush', 'fruitTree'][Math.floor(next() * 5)], x + next(), z, 0.8 + next() * 0.35])
    }
  // The stream: stones and reeds on both banks, lilies on the water. On the ranch itself the near bank is there already
  const painted = x => x > -3 && x < LENGTH + 3
  for (let x = -REACH; x < LENGTH + REACH; x += 0.45) {
    const [a, b] = [next(), next()]
    if (!painted(x))
      list.push([a < 0.7 ? 'pebble' : 'cattail', x, shoreAt(x) + (a < 0.7 ? -0.08 : 0.08), a < 0.7 ? 1 + b * 0.5 : 0.7 + b * 0.25])
    if (b < 0.8) list.push([b < 0.45 ? 'pebble' : b < 0.62 ? 'edge' : 'cattail', x + a * 0.2, farBank(x) + 0.1, 0.65 + a * 0.4])
    if (a > 0.72) list.push([b < 0.3 ? 'lily' : 'lilyPad', x, 8.1 + b * 0.5, 0.8 + b * 0.3])
  }
  // In front: low things only, so nothing hides a creature
  for (let i = 0; i < 46; i++) list.push([i % 4 ? 'bush' : 'rock', -8 + next() * (LENGTH + 16), 9.9 + next() * 2.8, 0.7 + next() * 0.45])
  for (let i = 0; i < 420; i++) {
    const [x, z] = [-REACH + next() * (LENGTH + REACH * 2), 0.6 + next() * (FRONT - 1)]
    if ((x > -1 && x < LENGTH + 1 && z < DEPTH + 0.2) || Math.abs(z - pathAt(x)) < 0.8 || (z > shoreAt(x) - 0.4 && z < farBank(x) + 0.3))
      continue
    list.push([i % 3 ? 'tuft' : plants[Math.floor(next() * plants.length)], x, z, 0.85 + next() * 0.5])
  }
  return list.sort((a, b) => a[2] - b[2])
}

/** Meshes like the stretches of scenery.js, and the soft shades under what is big. `plan` is the baked scenery. */
export function beyond(plan) {
  const copies = {}
  const all = growth()
  const parts = [
    ['left', ([, x, z]) => x < LENGTH / 2 && z < DEPTH + 0.2],
    ['right', ([, x, z]) => x >= LENGTH / 2 && z < DEPTH + 0.2],
    ['front', ([, , z]) => z >= DEPTH + 0.2]
  ]
  const stretches = parts.map(([, here]) => {
    const [corners, faces] = [[], []]
    const some = all.filter(here)
    for (const [id, x, z, size] of some) {
      const copy = (copies[id] ??= copyOf(plan, id))
      const first = corners.length / EACH
      for (const c of copy.corners) corners.push(c[0] * size, c[1] * size, c[2] * size, c[3], c[4], c[5], c[6], c[7], x, z, c[10])
      for (const f of copy.faces) faces.push(first + f)
    }
    if (corners.length / EACH > 65535) throw new Error('too much beyond the ranch')
    const xs = some.map(t => t[1])
    return { corners: Float32Array.from(corners), faces: Uint16Array.from(faces), from: Math.min(...xs) - 2, to: Math.max(...xs) + 2 }
  })
  const shades = all.flatMap(([id, x, z, size]) => {
    const [wide, long] = THINGS.find(t => t.model.id === id).model.shadow
    return wide > 0.3 ? [{ x, z, wide: wide * size, long: long * size }] : []
  })
  return { stretches, shades }
}
