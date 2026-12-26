/* What grows and lies on the land, and small things for its four places. Low poly like props.js, our own shapes.
 * `bend` = how easily it gives way to wind and feet; what has none stands firm. */
import { pair, fade, ball, tube, drum, block, leaf } from './kit.js'
import { prop, planks } from './props.js'

const { sin, cos, abs, hypot, floor, round, atan2, PI } = Math
const MORE = Object.fromEntries(
  Object.entries({
    petal: '#fde4ec',
    bark: '#6d5140',
    bark2: '#584032',
    moss3: '#7fa650',
    fern: '#5fae4c',
    fern2: '#86cb62',
    terra: '#c9682f'
  }).map(([name, colour]) => [name, { colors: [colour], line: '#33364a' }])
)
/** Like prop(), with the colours above as well. */
const plant = (id, shapes, more) => {
  const made = prop(id, shapes, more)
  return { ...made, paints: { ...made.paints, ...MORE } }
}
/** `n` points around a middle: around(5, (sin, cos, i) => ...). */
const around = (n, f) => [...Array(n)].map((_, i) => f(sin((i / n) * PI * 2), cos((i / n) * PI * 2), i))

/* ---------- Grass and what flowers in it ---------- */
/** One blade of grass, from its foot to where its tip hangs over. */
const blade = (x, z, high, lean, wide, [low, top], turn = 0) =>
  leaf(
    [
      [-wide, 0],
      [wide, 0],
      [wide * 0.6 + lean * 0.33, high * 0.55],
      [lean, high]
    ],
    [x, 0, z],
    (u, v) => fade(low, top, v, high * 0.1, high * 0.85),
    { thick: 0.012, turn: [0, turn, 0] }
  )
/** A clump of tall grass. */
const clump = (id, seed, many, high, [often, top, rare]) => {
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return plant(
    id,
    [...Array(many)].map((_, i) => {
      const t = i / (many - 1) - 0.5
      const tall = high * (1 - abs(t) * 0.6) * (0.75 + next() * 0.4)
      return blade(
        t * 0.42 + (next() - 0.5) * 0.06,
        (next() - 0.5) * 0.14,
        tall,
        t * 0.5 * high + (next() - 0.5) * 0.14,
        0.035 + next() * 0.012,
        [i % 3 ? often : rare, top],
        (next() - 0.5) * 0.7
      )
    }),
    { shadow: [0.3, 0.14], bend: 0.9 }
  )
}
export const tallGrass = clump('tallGrass', 9, 7, 0.46, ['leaf', 'leaf2', 'deep'])
export const lowGrass = clump('lowGrass', 21, 6, 0.34, ['deep', 'leaf2', 'leaf'])
/** A flat round leaf that lies back by `tilt`. */
const disc = (n, r, at, paint, tilt) => ({
  ...leaf(
    around(n, (s, c) => [s * r, c * r]),
    at,
    paint,
    { thick: 0.012 }
  ),
  turn: [-tilt, 0, 0]
})
export const clover = plant(
  'clover',
  [
    ...[...Array(8)].map((_, i) => {
      const [a, r] = [i * 2.4, 0.05 + i * 0.026]
      return disc(
        5,
        0.058 + (i % 3) * 0.009,
        [cos(a) * r, 0.05 + (i % 2) * 0.035, sin(a) * r * 0.8],
        (x, y) => (hypot(x, y) < 0.024 ? 'leaf2' : i % 2 ? 'deep' : 'leaf'),
        0.95
      )
    }),
    ...[
      [0.03, 0.15, 0.02],
      [-0.1, 0.13, 0.05]
    ].map(at => disc(6, 0.034, at, 'white', 0.3))
  ],
  { bend: 0.7, shadow: [0.17, 0.13] }
)
export const daisies = plant(
  'daisies',
  [
    [-0.09, 0],
    [0.07, 0.06],
    [0.02, -0.08]
  ].map(([x, z], i) => ({
    ...leaf(
      around(10, (s, c, k) => [s, c].map(v => v * (k % 2 ? 0.03 : 0.06))),
      [x, i ? 0.08 : 0.07, z],
      (u, v) => (hypot(u, v) < 0.0216 ? 'yellow' : 'white'),
      { thick: 0.016 }
    ),
    turn: [-0.9, 0, 0]
  })),
  { bend: 0.6, shadow: [0.05, 0.05] }
)
export const fern = plant(
  'fern',
  [-1.05, -0.62, -0.25, 0.12, 0.5, 0.95].map((a, i) =>
    leaf(
      [
        [0, 0],
        [0.06, 0.12],
        [0.1, 0.26],
        [0.09, 0.42],
        [0.02, 0.56],
        [-0.05, 0.42],
        [-0.08, 0.26],
        [-0.05, 0.12]
      ],
      [0, 0, (i % 2) * 0.05],
      (x, y) => (abs(x - 0.005) < 0.012 || (floor(y / 0.055) % 2 && abs(x) > 0.03) ? 'fern' : 'fern2'),
      { turn: [0.25 - abs(a) * 0.25, 0, -a], thick: 0.014 }
    )
  ),
  { bend: 0.6, shadow: [0.42, 0.2] }
)
const cap = (x, z, high, r) => [
  tube(
    [
      [x, 0, z, 0.03],
      [x, high, z, 0.026]
    ],
    'cream'
  ),
  ball(
    [r, r * 0.62, r],
    [x, high + 0.01, z],
    (a, b, d) =>
      b < -0.01
        ? 'cream'
        : [
              [0.3, 0.4],
              [-0.45, 0.2],
              [0.05, 0.75],
              [-0.1, -0.3],
              [0.6, 0]
            ].some(([u, v]) => hypot(a / r - u, d / r - v) < 0.17)
          ? 'white'
          : 'red',
    { cut: -r * 0.12, sides: 8 }
  )
]
export const mushrooms = plant('mushrooms', [...cap(0, 0, 0.17, 0.13), ...cap(0.19, 0.06, 0.1, 0.085), ...cap(-0.15, 0.08, 0.08, 0.07)], {
  shadow: [0.26, 0.16]
})

/* ---------- Stone ---------- */
const stone = (r, high, at) =>
  ball(
    [r, high, r * 0.8],
    at,
    (x, y) => (y > high * 0.55 && x < r * 0.3 ? 'moss3' : fade('stone2', 'stone3', y, -high * 0.4, high * 0.8)),
    { box: 2.6, sides: 7 }
  )
export const boulders = plant(
  'boulders',
  [
    stone(0.4, 0.3, [0, 0.16, 0]),
    stone(0.24, 0.18, [0.42, 0.09, 0.08]),
    ball([0.16, 0.11, 0.13], [-0.4, 0.06, 0.1], 'stone3', { box: 2.6, sides: 6 })
  ],
  { shadow: [0.66, 0.34] }
)
export const pebble = plant(
  'pebble',
  [ball([0.13, 0.07, 0.1], [0, 0.03, 0], (x, y) => fade('stone2', 'stone3', y, -0.02, 0.06), { box: 2.6, sides: 6 })],
  { shadow: [0.14, 0.1] }
)

/* ---------- At and on the water ---------- */
export const cattail = plant(
  'cattail',
  [
    ...[-0.16, -0.04, 0.1, 0.2].flatMap((x, i) => {
      const high = 0.62 + (i % 2) * 0.16 - i * 0.03
      return [
        leaf(
          [
            [x - 0.016, 0],
            [x + 0.016, 0],
            [x * 1.35 + 0.0112, high],
            [x * 1.35 - 0.0112, high]
          ],
          [0, 0, -0.01],
          'stem',
          { thick: 0.008 }
        ),
        ball([0.042, 0.12, 0.04], [x * 1.35, high + 0.04, 0], 'bark', { sides: 5 })
      ]
    }),
    blade(-0.24, 0.02, 0.6, -0.2, 0.035, ['deep', 'leaf2']),
    blade(0.02, 0.05, 0.7, 0.1, 0.035, ['leaf', 'leaf2']),
    blade(0.26, 0.02, 0.55, 0.22, 0.035, ['deep', 'leaf2'])
  ],
  { bend: 0.6, shadow: [0.3, 0.12] }
)
const floating = (r, high, rim) =>
  drum(r, high, [0, 0.02, 0], (x, y, z) => (abs(atan2(x, z)) < 0.28 ? 'deep' : hypot(x, z) > rim ? 'leaf' : 'leaf2'), { sides: 9 })
export const lilyPad = plant('lilyPad', [floating(0.24, 0.018, 0.2)])
export const lily = plant('lily', [
  floating(0.3, 0.02, 0.26),
  ...around(5, (s, c, i) =>
    ball([0.045, 0.07, 0.03], [0.05 + s * 0.05, 0.1, c * 0.05], i % 2 ? 'petal' : 'pink', { sides: 5, turn: [c * 0.5, 0, -s * 0.5] })
  ),
  ball([0.03, 0.03, 0.03], [0.05, 0.12, 0], 'yellow', { sides: 5 })
])

/* ---------- The server ranch ---------- */
/** A flat leaf at a stalk, to the right (1) or the left (-1). */
const side = (y, s, wide) =>
  leaf(
    [
      [0, 0],
      [s * wide * 0.5, 0.07],
      [s * wide, 0.05],
      [s * wide * 0.55, -0.02]
    ],
    [0, y, 0.01],
    s > 0 ? 'leaf' : 'deep',
    { thick: 0.01 }
  )
export const sunflower = plant(
  'sunflower',
  [
    tube(
      [
        [0, 0, 0, 0.03],
        [0.02, 0.6, 0, 0.028],
        [0, 1.15, 0.02, 0.022]
      ],
      'stem'
    ),
    side(0.35, 1, 0.3),
    side(0.55, -1, 0.32),
    side(0.75, 1, 0.24),
    {
      ...leaf(
        around(20, (s, c, i) => [s, c].map(v => v * (i % 2 ? 0.17 : 0.25))),
        [0, 1.2, 0.05],
        'yellow',
        { thick: 0.02 }
      ),
      turn: [-0.12, 0, 0]
    },
    {
      ...drum(0.125, 0.03, [0, 1.2, 0.08], (x, y, z) => (sin(x * 90) * sin(z * 90) > 0.2 ? 'dark' : 'bark2'), { sides: 10 }),
      turn: [PI / 2 - 0.12, 0, 0]
    }
  ],
  { bend: 0.25, shadow: [0.2, 0.14] }
)
export const milkCan = plant(
  'milkCan',
  [
    drum(0.17, 0.22, [0, 0.22, 0], (x, y) => (abs(y - 0.12) < 0.02 ? 'stone2' : 'stone'), { sides: 9 }),
    drum(0.1, 0.07, [0, 0.5, 0], 'stone2', { sides: 9, base: 1.6 }),
    drum(0.13, 0.03, [0, 0.58, 0], 'stone', { sides: 9 })
  ],
  { shadow: [0.24, 0.2] }
)
export const bucket = plant(
  'bucket',
  [
    drum(0.13, 0.12, [0, 0.12, 0], (x, y) => (y > 0.08 ? 'stone2' : 'blue'), { sides: 8, base: 0.78 }),
    tube(
      [
        [-0.13, 0.22, 0, 0.012],
        [0, 0.36, 0, 0.012],
        [0.13, 0.22, 0, 0.012]
      ],
      'slate'
    )
  ],
  { shadow: [0.18, 0.15] }
)
const rings = (x, z) => {
  const r = hypot(x, z) / 0.055
  return abs(r - round(r)) < 0.2 ? 'plank' : 'hay'
}
export const woodpile = plant(
  'woodpile',
  [
    [-0.36, 0.13, 0],
    [-0.1, 0.13, 0.02],
    [0.16, 0.13, 0],
    [0.42, 0.13, 0.01],
    [-0.23, 0.35, 0.01],
    [0.03, 0.35, 0],
    [0.29, 0.35, 0.02],
    [-0.1, 0.57, 0],
    [0.16, 0.57, 0.01]
  ].map(at => ({
    ...drum(0.13, 0.34, at, (x, y, z) => (abs(y) > 0.33 ? rings(x, z) : sin(x * 40 + z * 30) > 0.5 ? 'bark2' : 'bark'), { sides: 7 }),
    turn: [PI / 2, 0, 0]
  })),
  { shadow: [0.68, 0.4] }
)

/* ---------- The rose garden ---------- */
export const flowerPot = plant(
  'flowerPot',
  [
    drum(0.17, 0.13, [0, 0.13, 0], 'orange', { sides: 8, base: 0.72 }),
    drum(0.19, 0.03, [0, 0.27, 0], 'terra', { sides: 8 }),
    ball([0.2, 0.15, 0.19], [0, 0.38, 0], (x, y) => fade('deep', 'leaf2', y, -0.1, 0.12), { sides: 7 }),
    ...[
      [-0.1, 0.44, 0.12, 'pink'],
      [0.09, 0.47, 0.11, 'red'],
      [0, 0.37, 0.18, 'white'],
      [0.15, 0.37, 0.1, 'pink'],
      [-0.02, 0.53, 0.05, 'red']
    ].map(([x, y, z, colour]) => ball([0.05, 0.045, 0.05], [x, y, z], colour, { sides: 5 }))
  ],
  { shadow: [0.26, 0.2] }
)
export const topiary = plant(
  'topiary',
  [
    drum(0.15, 0.12, [0, 0.12, 0], 'stone3', { sides: 8, base: 0.8 }),
    tube(
      [
        [0, 0.2, 0, 0.035],
        [0, 0.45, 0, 0.03]
      ],
      'bark'
    ),
    ball([0.24, 0.23, 0.23], [0, 0.6, 0], (x, y) => fade('deep', 'leaf2', y, -0.18, 0.2), { sides: 8 }),
    ball([0.14, 0.13, 0.13], [0, 0.92, 0], (x, y) => fade('leaf', 'leaf2', y, -0.1, 0.1), { sides: 7 })
  ],
  { shadow: [0.28, 0.22] }
)
export const birdBath = plant(
  'birdBath',
  [
    drum(0.17, 0.04, [0, 0.04, 0], 'stone', { sides: 8 }),
    drum(0.075, 0.2, [0, 0.27, 0], 'stone3', { sides: 8, base: 1.4 }),
    drum(
      0.3,
      0.055,
      [0, 0.51, 0],
      (x, y, z) => (y < 0.05 || hypot(x, z) > 0.24 ? 'stone3' : hypot(x + 0.07, z + 0.04) < 0.07 ? 'glass' : 'blue'),
      { sides: 10, base: 0.55 }
    )
  ],
  { shadow: [0.3, 0.24] }
)

/* ---------- Main street ---------- */
export const planter = plant(
  'planter',
  [
    block([0.42, 0.13, 0.16], [0, 0.13, 0], planks('plank', 'dark', 0.21)),
    ...[-0.28, 0, 0.27].map((x, i) => ball([0.19, 0.13, 0.15], [x, 0.32, 0], i % 2 ? 'leaf' : 'deep', { sides: 7 })),
    ...[
      [-0.33, 0.42, 'yellow'],
      [-0.2, 0.38, 'red'],
      [-0.05, 0.43, 'yellow'],
      [0.09, 0.38, 'red'],
      [0.22, 0.43, 'yellow'],
      [0.35, 0.37, 'red']
    ].map(([x, y, colour]) => ball([0.055, 0.05, 0.05], [x, y, 0.11], colour, { sides: 5 }))
  ],
  { shadow: [0.5, 0.24] }
)
export const barrel = plant(
  'barrel',
  [drum(0.2, 0.27, [0, 0.27, 0], (x, y) => (abs(abs(y) - 0.17) < 0.028 ? 'slate' : sin(x * 45) > 0.8 ? 'dark' : 'wood'), { sides: 9 })],
  { shadow: [0.27, 0.22] }
)
export const cafeTable = plant(
  'cafeTable',
  [
    drum(0.2, 0.025, [0, 0.03, 0], 'slate', { sides: 8 }),
    tube(
      [
        [0, 0.03, 0, 0.028],
        [0, 1.45, 0, 0.022]
      ],
      'white'
    ),
    drum(0.34, 0.025, [0, 0.46, 0], 'white', { sides: 10 }),
    drum(0.06, 0.05, [0.14, 0.53, 0.12], 'red', { sides: 6 }),
    drum(0.055, 0.045, [-0.13, 0.52, 0.14], 'yellow', { sides: 6 }),
    ball([0.72, 0.3, 0.66], [0, 1.33, 0], (x, y, z) => (floor((atan2(z, x) + PI) / (PI / 4)) % 2 ? 'red' : 'cream'), { cut: 0, sides: 8 }),
    ball([0.05, 0.05, 0.05], [0, 1.65, 0], 'yellow', { sides: 5 })
  ],
  { shadow: [0.62, 0.46] }
)

/* ---------- The workshop hill ---------- */
export const sawhorse = plant(
  'sawhorse',
  [
    ...pair(s =>
      [0.17, -0.17].map(z =>
        tube(
          [
            [s * 0.34, 0, z, 0.03],
            [s * 0.3, 0.46, 0, 0.03]
          ],
          'dark'
        )
      )
    ).flat(),
    block([0.42, 0.04, 0.04], [0, 0.48, 0], 'dark'),
    block([0.62, 0.03, 0.12], [0.08, 0.55, 0], 'hay', { turn: [0, 0.1, 0] }),
    leaf(
      [
        [-0.2, 0],
        [0.12, 0],
        [0.12, 0.11],
        [-0.2, 0.05]
      ],
      [-0.08, 0.6, 0.06],
      'stone3',
      { thick: 0.012 }
    ),
    block([0.06, 0.06, 0.02], [0.09, 0.66, 0.06], 'red')
  ],
  { shadow: [0.55, 0.3] }
)
