/* What grows and lies on the land around the buildings: the bank of the stream, stones along the paths, clover where everybody walks, and small things of its own for each place.
 * Pure: world.js says where its paths, beds and places are, and takes in what comes back: { model, x, z, turn, size, solid }. All of it stands still. */
import { FLOWERS, edge, tuft } from './props.js'
import * as N from './plants.js'

const { sin, cos, hypot, floor, max, PI } = Math
const chance = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647
/** Calls `plan(put)` and gives back all that was put down. */
const list = plan => {
  const out = []
  plan((model, x, z, turn = 0, size = 1, solid) => out.push({ model, x, z, turn, size, solid }))
  return out
}

/** Something of its own for each of the four places. `solid` is the radius nobody walks through. */
export const belongings = pond =>
  list(put => {
    // Server ranch: sunflowers at the fence, milk cans at the barn, wood for the stove
    for (const [x, size] of [
      [4.55, 0.95],
      [4.95, 1.1],
      [6.45, 1.05],
      [6.85, 0.9],
      [8.5, 1.1],
      [8.85, 0.95]
    ])
      put(N.sunflower, x, 0.38, 0, size)
    put(N.milkCan, 1.2, 2.2, 0, 0.95, 0.2)
    put(N.milkCan, 1.55, 2.4, 0, 0.8, 0.18)
    put(N.bucket, 1.98, 2.3, 0.3, 0.95)
    put(N.woodpile, 6.45, 1.05, -0.1, 0.85, 0.38)
    // Rose garden: flowers at the gallery's door, a bath for the birds, two trees cut round
    put(N.flowerPot, 10.72, 1.75, 0, 0.95)
    put(N.flowerPot, 11.92, 1.78, 1, 0.95)
    put(N.birdBath, 13.95, 1.75, 0, 1.05, 0.3)
    put(N.topiary, 15.35, 0.6, 0, 1.05, 0.25)
    put(N.topiary, 13.75, 0.55, 0, 0.9, 0.22)
    // Main street: flower boxes, barrels, a table under a parasol
    put(N.planter, 20.55, 2.0, 0, 0.95)
    put(N.planter, 22.68, 1.95, 0, 0.9)
    put(N.planter, 27.0, 1.95, 0, 0.9)
    put(N.barrel, 19.55, 1.6, 0, 1, 0.22)
    put(N.barrel, 19.95, 1.75, 1, 0.85, 0.2)
    put(N.cafeTable, 29.25, 2.55, 0, 1, 0.45)
    // The pond: more cattails and lilies, and mossy rocks
    for (const [a, size] of [
      [-0.95, 1],
      [-0.62, 0.85],
      [1.35, 1],
      [1.75, 0.8]
    ])
      put(N.cattail, pond.x + sin(a) * pond.wide * 1.12, pond.z - cos(a) * pond.long * 1.12, 0, size)
    for (const [model, x, z, turn, size] of [
      [N.lily, 0.6, -0.6, 1, 0.9],
      [N.lily, -0.85, 0.55, 3, 0.8],
      [N.lilyPad, 0.25, -0.82, 2, 0.8],
      [N.lilyPad, -1.2, 0.1, 4, 0.7]
    ])
      put(model, pond.x + x, pond.z + z, turn, size)
    put(N.boulders, pond.x + 2.15, pond.z - 0.3, 0, 0.75, 0.3)
    // Workshop hill: a saw horse, rocks and ferns, mushrooms under the trees
    put(N.sawhorse, 32.95, 2.6, 0.2, 0.95, 0.42)
    put(N.woodpile, 32.6, 0.75, 0.1, 0.8, 0.4)
    put(N.boulders, 39.3, 0.75, 0.3, 0.9, 0.4)
    put(N.flowerPot, 35.0, 2.1, 0, 0.8)
    for (const [x, z, size] of [
      [38.95, 1.35, 0.8],
      [39.75, 1.1, 0.7],
      [31.6, 0.6, 0.85],
      [37.3, 0.55, 0.85],
      [40.8, 0.65, 0.85]
    ])
      put(N.fern, x, z, 0, size)
    put(N.mushrooms, 32.25, 1.35, 0, 0.9)
    put(N.mushrooms, 40.55, 1.35, 1, 0.8)
  })

/** Stones, reeds and lilies along the stream. `shoreAt(x)` is where its water begins, `edgeOf(x)` is 0 in the middle of a picture and 1 at its corners: what is tall stands there. The `steps` stay free. */
export const banks = ({ from, to, shoreAt, edgeOf, steps }) =>
  list(put => {
    const next = chance(63)
    for (let x = from; x < to; x += 0.27) {
      const [a, b] = [next(), next()]
      if (a < 0.72) put(b < 0.5 ? N.pebble : edge, x + a * 0.1, shoreAt(x) - 0.1 + b * 0.05, a * 6, b < 0.5 ? 0.9 + a * 0.5 : 0.5 + a * 0.3)
    }
    for (let x = from; x < to; x += 0.5) {
      const [a, b, c, k] = [next(), next(), next(), edgeOf(x)]
      if (a < 0.1 + 0.5 * k) put(N.cattail, x + b * 0.3, shoreAt(x) + 0.05 + c * 0.1, 0, 0.6 + 0.22 * k + b * 0.1)
      if (b < 0.5 * k) put(N.tallGrass, x + c * 0.3, shoreAt(x) - 0.12, 0, 0.75)
      const [u, v] = [x + a * 0.3, max(shoreAt(x) + 0.3, 7.6 + b * 0.18)]
      if (c < 0.42 && steps.every(s => hypot(s.x - u, s.z - v) > s.r + 0.3)) put(c < 0.16 ? N.lily : N.lilyPad, u, v, a * 6, 0.8 + b * 0.3)
    }
  })

/** Stones along both sides of the path, with a gap where another one goes off. `bare(x, z)` = no stones here. */
export const curbs = ({ from, to, pathAt, bare }) =>
  list(put => {
    const next = chance(117)
    for (const side of [-1, 1])
      for (let x = from; x < to; x += 0.3) {
        const [a, b] = [next(), next()]
        const z = pathAt(x) + side * (0.6 + a * 0.05)
        if (a > 0.86 || bare(x, z, side)) continue
        put(N.pebble, x + b * 0.08, z, a * 6, b < 0.7 ? 0.68 + b * 0.57 : 1 + a * 0.4)
        if (b > 0.82) put(tuft, x + 0.16, z + side * 0.1, a * 6, 0.9)
      }
  })

const PATCHES = [
  [N.clover, N.daisies, tuft],
  [tuft, N.lowGrass, tuft],
  [N.daisies, tuft, N.daisies],
  [N.clover, N.clover, tuft]
]
/** Low clover, daisies and tufts in small patches. `free(x, z, room)` = open grass. */
export const undergrowth = ({ length, free }) =>
  list(put => {
    const next = chance(101)
    for (let i = 0; i < 150; i++) {
      const [x, z, a, b] = [next() * length, 1.3 + next() ** 0.75 * 5.7, next(), next()]
      if (!free(x, z, 0.3)) continue
      const kinds = PATCHES[floor(b * 5)] || [tuft, FLOWERS[6 + floor(a * 3)], N.clover]
      for (let k = 0; k < 4 + floor(a * 4); k++) {
        const [u, v] = [x + cos(k * 2.4 + a * 6) * (0.1 + k * 0.075), z + sin(k * 2.4 + a * 6) * (0.08 + k * 0.05)]
        const model = kinds[k % 3]
        if (free(u, v, 0.12)) put(model, u, v, k * 1.3, model === N.lowGrass ? 0.55 : 0.85 + ((k * 0.37 + b) % 1) * 0.4)
      }
    }
  })

/** Flat stones to step on, painted on the ground: toward each door, and out into the stream. */
export function steps({ ways, looks, pathAt, shoreAt }) {
  const next = chance(19)
  const out = []
  for (const [x, back] of ways)
    for (let z = back + 0.5, i = 0; z < pathAt(x) - 0.5; z += 0.36, i++)
      out.push({ x: x + (i % 2 ? 0.1 : -0.1) + (next() - 0.5) * 0.06, z, r: 0.2 + next() * 0.035, turn: next() * PI * 2 })
  for (const look of looks)
    for (let i = 0; i < 3; i++) out.push({ x: look + 0.3 + (i % 2) * 0.24, z: shoreAt(look + 0.4) + 0.06 + i * 0.25, r: 0.17, turn: i * 2 })
  return out
}
/** Spots where the grass is darker. */
export function shadyGrass(length) {
  const next = chance(7)
  return [...Array(60)].map(() => ({ x: next() * length, z: 1.2 + next() * 6, wide: 0.35 + next() * 0.6, long: 0.2 + next() * 0.3 }))
}
