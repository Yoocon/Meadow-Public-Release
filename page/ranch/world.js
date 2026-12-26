/* The world: one strip of land with four places next to each other, a path through all of them and a stream along the front.
 * This file only says what stands where. ground.js paints the ground. */
import * as P from './props.js'
import * as H from './houses.js'
import { belongings, banks, curbs, undergrowth, steps, shadyGrass } from './land.js'
import { MORE_HOMES } from './more-moves.js'

/** The four groups of the hub, in the order of the server map. `look` is what the view turns to, with the buildings whole; without it the middle. */
export const PLACES = [
  { id: 'base', name: 'Server ranch', x: 0, wide: 9.5, look: 4.35 },
  { id: 'daily', name: 'Rose garden', x: 9.5, wide: 9, look: 13.35 },
  { id: 'media', name: 'Main street', x: 18.5, wide: 12.5, look: 23.6 },
  { id: 'workshop', name: 'Workshop hill', x: 31, wide: 10, look: 35.6 }
]
export const LENGTH = 41
export const placeOf = ({ x }) => (PLACES.find(p => x < p.x + p.wide) || PLACES.at(-1)).id
export const POND = { x: 28.6, z: 5.6, wide: 1.75, long: 1.25 }
export const NEST = { x: 38.7, z: 5.5 }
/** Nobody walks further to the front than this: there the bank of the stream begins. */
export const BANK = 6.95
/** Paths that go off to a door or a signpost: at which x, and how far back. */
export const WAYS = [
  [2.8, 1.5],
  [14.6, 0.6],
  [34.1, 1.8],
  [36.7, 1.5]
]

// A fixed list of chance numbers, so the world looks the same every time
const chance = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const things = []
const put = (model, x, z, turn = 0, size = 1, solid) => things.push({ model, x, z, turn, size, solid })
/** `solid` is the radius nobody walks through. */
export const THINGS = things
export const BEDS = []

/** The signposts (signs.js): one with all places where the view comes to rest, and one with the two neighbours between places.
 * `top` is how high the first board hangs, `pole` the height of its own pole, `size` makes one that stands in front smaller; the one on main street hangs on the clock tower. */
export const SIGNS = [
  { home: 'base', x: 5.85, z: 0.62, top: 3.16, pole: 3.44 },
  { between: ['base', 'daily'], x: 8.95, z: 3.35, top: 1.32, pole: 1.62 },
  { home: 'daily', x: 14.6, z: 0.62, top: 3.16, pole: 3.44 },
  { between: ['daily', 'media'], x: 18.8, z: 5.9, top: 1.32, pole: 1.62, size: 0.8 },
  { home: 'media', x: 24.05, z: 1.25, top: 1.82, front: 0.27 },
  { between: ['media', 'workshop'], x: 31.05, z: 3.3, top: 1.32, pole: 1.62 },
  { home: 'workshop', x: 37.85, z: 0.62, top: 3.16, pole: 3.44 }
]
/** A small board at the foot of each building with its name, when the settings ask for it. */
export const LABELS = [
  { house: 'barn', x: 3.55, z: 1.95 },
  { house: 'gallery', x: 12.35, z: 1.6 },
  { house: 'cinema', x: 21.8, z: 1.85 },
  { house: 'shop', x: 26.05, z: 1.75 },
  { house: 'post', x: 33.35, z: 2.0 },
  { house: 'board', x: 36.75, z: 1.6 }
]

/* The server ranch */
put(H.barn, 2.6, 1.5, 0.12, 1, 1.75)
put(H.barnInside, 2.6, 1.5, 0.12)
put(P.mill, 7.6, 0.9, 0.2, 1, 0.6)
put(P.wheel, 7.6, 0.96, 0.2)
put(P.hay, 5.0, 1.0, 0.7, 1, 0.5)
put(P.hay, 5.75, 0.8, -0.4, 0.9, 0.45)
put(P.trough, 7.9, 3.0, -0.25, 1, 0.6)
put(P.tree, 0.35, 0.75, 0, 0.95, 0.4)
put(P.crate, 4.65, 1.75, 0.3, 1, 0.3)

/* The rose garden: rows of flowers with room to walk between them */
const bed = (x, z, wide, kinds, seed) => {
  const next = chance(seed)
  BEDS.push({ x, z, wide, long: 0.42 })
  for (let i = 0; i < Math.round(wide / 0.26); i++)
    for (const row of [-0.2, 0.16]) {
      put(
        P.FLOWERS[kinds[(i + (row > 0 ? 1 : 0)) % kinds.length]],
        x - wide / 2 + 0.16 + i * 0.26 + (next() - 0.5) * 0.08,
        z + row + (next() - 0.5) * 0.06,
        next() * 6,
        1.05 + next() * 0.3
      )
    }
  for (let i = 0; i <= Math.round(wide / 0.4); i++)
    put(P.edge, x - wide / 2 + i * (wide / Math.round(wide / 0.4)), z + 0.44, next() * 0.4, 0.8 + next() * 0.2)
}
put(H.gallery, 11.35, 1.35, 0.06, 0.88, 1.4)
put(P.roseArch, 16.55, 0.62, 0, 1.1)
bed(16.6, 1.15, 2.6, [0, 1, 0, 2], 11)
bed(11.6, 2.75, 2.6, [3, 4, 5], 12)
bed(16.4, 2.75, 2.4, [6, 7, 8], 13)
bed(11.4, 6.6, 2.6, [1, 0, 1, 2], 14)
bed(16.3, 6.6, 2.6, [4, 3, 5], 15)
put(P.can, 13.35, 2.6, 0.5, 1, 0.25)
put(P.bench, 14.6, 2.45, 0, 1, 0.55)
put(P.fruitTree, 9.35, 0.7, 0, 0.9, 0.4)
put(P.fruitTree, 18.25, 0.75, 1, 0.92, 0.4)

/* Main street */
put(H.cinema, 21.4, 1.35, 0.06, 1, 1.6)
put(P.clock, 24.05, 1.25, 0, 1, 0.45)
put(P.hands, 24.05, 1.25)
put(H.shop, 26.3, 1.3, -0.08, 1, 1.25)
for (const x of [19.4, 23.1, 25.0, 28.1]) put(P.lampPost, x, 2.45, 0, 1, 0.18)
put(P.bench, 24.05, 2.35, 0, 1, 0.55)
put(P.mailbox, 19.6, 3.2, 0.3, 1, 0.25)
put(P.crate, 28.15, 1.2, 0.2, 1, 0.3)
put(P.crate, 28.6, 1.05, -0.3, 1, 0.3)
put(P.crate, 28.35, 1.12, 0.1, 0.9)
things.at(-1).up = 0.44
put(P.tree, 30.2, 0.8, 2, 1, 0.4)
for (const [a, d] of [
  [-0.4, 1.12],
  [0.35, 1.1],
  [2.2, 1.1],
  [3.6, 1.12]
])
  put(P.reeds, POND.x + Math.sin(a) * POND.wide * d, POND.z - Math.cos(a) * POND.long * d, a, 1)
put(P.pad, POND.x + 1.05, POND.z + 0.45, 0.4)
put(P.pad, POND.x - 1.15, POND.z - 0.35, 2, 0.8)
for (let i = 0; i < 15; i++) {
  const a = (i / 15) * Math.PI * 2 + 0.1
  put(P.edge, POND.x + Math.sin(a) * POND.wide * 1.08, POND.z + Math.cos(a) * POND.long * 1.1, a, 0.75 + (i % 3) * 0.12)
}

/* The workshop hill */
put(H.post, 34.0, 1.6, -0.08, 1, 1.35)
put(H.board, 36.7, 1.35, -0.12, 1, 0.8)
put(P.nest, NEST.x, NEST.z, 0, 1.15)
put(P.tree, 31.9, 0.85, 1, 0.9, 0.4)
put(P.fruitTree, 40.3, 0.8, 0.5, 1, 0.4)
put(P.rock, 38.6, 1.2, 0.4, 1.2, 0.45)
put(P.rock, 31.75, 5.85, 1.4, 1, 0.38)
put(P.lampPost, 35.55, 2.6, 0, 0.95, 0.18)

/* Along the whole strip */
const FRONTS = [...BEDS.filter(b => b.z > 5).map(b => [b.x - b.wide / 2, b.x + b.wide / 2]), [POND.x - 1.2, POND.x + 1.2]] // what lies close to the stream, from x to x
things.push(...belongings(POND))
const POSTS = SIGNS.filter(s => s.between).map(({ x, z }) => ({ x, z, solid: 0.2 }))
for (let x = -6.9; x < LENGTH + 6; x += 1.2) put(P.fence, x, 0.12) // past both ends, so its end is never in view
{
  const next = chance(5)
  for (const x of [6.7, 9.1, 13.6, 19.1, 29.4, 33.0, 37.8, 39.4])
    put(P.bush, x + next() * 0.3, 0.55 + next() * 0.2, next() * 0.8 - 0.4, 0.8 + next() * 0.3, 0.4)
  // Loose flowers and grass
  for (let i = 0; i < 130; i++) {
    const [x, z] = [next() * LENGTH, 0.5 + next() * 6.9]
    if (free(x, z, 0.15)) put(i % 3 ? P.tuft : P.FLOWERS[[6, 7, 8, 5][i % 4]], x, z, next() * 6, i % 3 ? 0.8 + next() * 0.5 : 0.85)
  }
}
/** What ground.js paints flat on the ground. */
export const STEPS = steps({ ways: WAYS, looks: PLACES.map(p => p.look), pathAt, shoreAt })
export const SHADY = shadyGrass(LENGTH)
{
  const [from, to] = [-3, LENGTH + 3] // as far as the ground is painted
  things.push(
    ...undergrowth({ length: LENGTH, free }),
    ...curbs({
      from,
      to,
      pathAt,
      bare: (x, z, side) => (side < 0 && WAYS.some(([w]) => Math.abs(x - w) < 0.5)) || paved(x, z) > 0 || pondAt(x, z) < 1.25
    }),
    ...banks({ from, to, shoreAt, edgeOf, steps: STEPS })
  )
}

/** What shines at night: where, how high, how wide, and whether it lights the ground too. */
export const LIGHTS = [
  ...things.filter(t => t.model.id === 'lampPost').map(t => ({ x: t.x, z: t.z, up: 1.72 * t.size, wide: 1.1, pool: 1.7 })),
  { x: 33.2, z: 1.75, up: 0.95, wide: 0.6, pool: 0.9 },
  { x: 34.35, z: 1.75, up: 1.15, wide: 1 }, // post office
  { x: 21.4, z: 2.4, up: 1.6, wide: 2, pool: 1.8 },
  { x: 26.2, z: 2.3, up: 1.45, wide: 1.3, pool: 1.3 }, // cinema and shop
  { x: 10.5, z: 1.5, up: 1.2, wide: 0.9, pool: 0.9 },
  { x: 12.2, z: 1.45, up: 1.2, wide: 0.9, pool: 0.9 }, // the pictures of the gallery
  { x: 13.77, z: 1.3, up: 1.65, wide: 0.75, pool: 0.8, color: [0.85, 0.16, 0.12] }, // its red lamp
  { x: 2.6, z: 2.6, up: 3.1, wide: 0.75 } // the lights in the barn
]

export const SOLID = things
  .filter(t => t.solid)
  .map(({ model, x, z, size, solid }) => ({
    x,
    z,
    r: solid,
    kind: model.id,
    size,
    loaded: things.some(t => t.up && Math.hypot(t.x - x, t.z - z) < 0.5)
  }))
  .concat(POSTS.map(({ x, z, solid }) => ({ x, z, r: solid, kind: 'signpost', size: 1, loaded: false })))
  .concat(
    BEDS.flatMap(b =>
      [...Array(Math.round(b.wide / 0.6))].map((_, i, all) => ({
        x: b.x - b.wide / 2 + ((i + 0.5) * b.wide) / all.length,
        z: b.z,
        r: 0.38,
        kind: 'bed'
      }))
    )
  )
/** Loose flowers, away from the beds. */
export const BLOOMS = things
  .filter(t => P.FLOWERS.includes(t.model) && !BEDS.some(b => Math.abs(t.x - b.x) < b.wide / 2 && Math.abs(t.z - b.z) < b.long))
  .map(({ x, z }) => ({ x, z }))
/** Only the swimmer goes in. */
export const WATER = [-0.75, 0, 0.75].map(k => ({ x: POND.x + k * POND.wide * 0.8, z: POND.z, r: POND.long * (k ? 0.72 : 1) }))

/** The path winds through the middle of the strip. */
export function pathAt(x) {
  return 4.35 + Math.sin(x * 0.42) * 0.35 + Math.sin(x * 0.17 + 1) * 0.25
}
/** Above 0 on the paved square of main street. */
export function paved(x, z) {
  return Math.min(x - 19.2, 27.9 - x, z - 0.9, 3.6 - z)
}
/** 0 in the middle of the pond, 1 where its water ends. */
export function pondAt(x, z) {
  return Math.hypot((x - POND.x) / POND.wide, (z - POND.z) / POND.long)
}
/** 0 where a place has the middle of the screen, 1 at the corners of the screen and beyond. */
function edgeOf(x) {
  return Math.min(1, ...PLACES.map(p => Math.abs(x - p.look) / 1.9))
}
/** The z where the water of the stream begins. It comes closest at the corners of the screen, and stays back where a bed or the pond lies at the front. */
export function shoreAt(x) {
  const room = Math.min(1, ...FRONTS.map(([from, to]) => Math.max(from - x, x - to, 0)))
  return 7.42 - 0.23 * edgeOf(x) * room + (0.4 + 0.6 * room) * (0.09 * Math.sin(x * 1.7) + 0.06 * Math.sin(x * 3.1 + 1))
}
/** Open grass with `room` around it: no path, bed, pond, nest or stream, and nothing that stands there. */
function free(x, z, room) {
  return (
    Math.abs(z - pathAt(x)) > 0.6 + room &&
    !(paved(x, z) > -room) &&
    pondAt(x, z) > 1.2 + room &&
    z < shoreAt(x) - 0.2 - room &&
    Math.hypot(x - NEST.x, z - NEST.z) > 1.05 + room &&
    !WAYS.some(([w, back]) => z > back && z < 4.6 && Math.abs(x - w) < 0.4 + room) &&
    !BEDS.some(b => Math.abs(x - b.x) < b.wide / 2 + 0.05 + room && Math.abs(z - b.z) < 0.45 + room) &&
    ![...things, ...POSTS].some(t => t.solid && Math.hypot(t.x - x, t.z - z) < t.solid + room)
  )
}

/** Where each creature is at home: x, z and how far it strolls. */
export const HOMES = {
  ...MORE_HOMES,
  rackox: [4.6, 3.0, 1.6],
  thermoose: [1.2, 5.6, 1.6],
  plattersnail: [6.4, 6.4, 1.2],
  duplikit: [3.4, 6.0, 1.5],
  rhinope: [6.2, 4.6, 2.4],
  giragraph: [7.0, 2.2, 1.6],
  dashmite: [2.4, 4.4, 3.4],
  cameraleon: [13.6, 4.3, 2.4],
  padillo: [10.4, 4.6, 1.5],
  pinchfly: [13.9, 6.4, 2.2],
  hoardle: [17.4, 4.2, 1.6],
  nibslug: [13.8, 5.4, 1.4],
  slowtome: [18.0, 2.4, 0],
  projelly: [21.4, 3.3, 1.6],
  pelipost: [19.9, 4.3, 1.8],
  narwave: [28.6, 5.6, 0.7],
  dishund: [25.6, 3.4, 2.2],
  truffind: [26.2, 6.7, 1.6],
  cratecrab: [22.8, 6.4, 2.2],
  vacuphant: [20.2, 6.6, 1.6],
  boacrush: [24.4, 5.2, 1.0],
  panelpede: [23.4, 3.5, 2.2],
  orchestrich: [21.6, 5.0, 1.8],
  fleavision: [30.4, 3.3, 1.6],
  delegoat: [36.4, 2.9, 2.2],
  molememo: [33.0, 5.6, 0.8],
  dingbat: [35.2, 5.4, 2.6],
  cloakoon: [32.6, 3.8, 1.4],
  gawkoyle: [39.6, 2.3, 0],
  anvileetle: [37.2, 6.6, 1.6],
  roostart: [39.6, 3.8, 1.4],
  pandafk: [38.7, 5.5, 1.8]
}
