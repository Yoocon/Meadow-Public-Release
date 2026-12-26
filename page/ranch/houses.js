/* The buildings that answer a tap, with their moving pieces. Front at z = 0. Our own designs, no app's logo.
 * Each one is drawn by itself, so it can give a little under the finger. What hangs, swings; what opens, turns on its hinge.
 * Each says in one glance what it is for: a prompt over the barn door, a camera, the words on the cinema and the shop, somebody speaking, an i for information. */
import { pair, tube, block, leaf, ball, drum } from './kit.js'
import { prop, planks, bricks } from './props.js'

const { abs, hypot, sin, PI, atan2, max, min, round, floor, exp } = Math
const within = (x, y, w, h) => max(abs(x) / w, abs(y) / h)
/** `still` is the building, `pieces` = [name, where its hinge is, shapes]. */
const house = (id, still, pieces, more) => {
  const made = prop(id, still, more)
  made.parts.push(...pieces.map(([name, at, shapes]) => ({ name, at, shapes })))
  return made
}
/** A board on two short chains under an arm that sticks out of the wall at `at`. `picture(x, y)` paints it. */
const sign = ([x, y, z], [w, h], picture, frame = 'dark') => ({
  arm: [
    tube(
      [
        [x - w - 0.08, y, z, 0.025],
        [x + w + 0.08, y, z, 0.025]
      ],
      'slate'
    ),
    ...pair(s =>
      tube(
        [
          [x + s * (w + 0.02), y, z, 0.02],
          [x + s * (w + 0.02), y + 0.02, z - 0.16, 0.02]
        ],
        'slate'
      )
    )
  ],
  board: [
    'sign',
    [x, y, z],
    [
      ...pair(s =>
        tube(
          [
            [s * w * 0.7, 0, 0, 0.014],
            [s * w * 0.7, -0.1, 0, 0.014]
          ],
          'slate'
        )
      ),
      block([w, h, 0.03], [0, -h - 0.09, 0], (u, v, d) => (abs(d) < 0.029 || within(u, v, w, h) > 0.88 ? frame : picture(u, v)))
    ]
  ]
})

/** Letters of small squares, five rows each. */
const ABC = {
  A: ['0110', '1001', '1111', '1001', '1001'],
  E: ['111', '100', '110', '100', '111'],
  G: ['0111', '1000', '1011', '1001', '0111'],
  I: ['1', '1', '1', '1', '1'],
  M: ['10001', '11011', '10101', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001'],
  O: ['0110', '1001', '1001', '1001', '0110'],
  S: ['0111', '1000', '0110', '0001', '1110'],
  V: ['10001', '10001', '01010', '01010', '00100']
}
/** Tells whether a spot is ink of the word, with the middle of the word at 0, 0 and squares of this size. */
const word = (text, size) => {
  const rows = [0, 1, 2, 3, 4].map(r => [...text].map(c => ABC[c][r]).join('0'))
  return (x, y) => rows[floor(2.5 - y / size)]?.[floor(x / size + rows[0].length / 2)] === '1'
}
const [MOVIES, MANGA] = [word('MOVIES', 0.062), word('MANGA', 0.042)]

/** A print with a white edge: a hill under the sun. It hangs from its upper edge. */
const print = (w, h, sky, land = 'leaf') => [
  block([0.025, 0.045, 0.03], [0, 0, 0.012], 'wood'),
  block([w, h, 0.014], [0, -h, 0], (x, y) => {
    const [u, v] = [x / w, y / h]
    if (abs(u) > 0.8 || v > 0.84 || v < -0.6) return 'white'
    return hypot((u - 0.32) * w, (v - 0.42) * h) < w * 0.19 ? 'yellow' : v < -0.1 + sin(u * 3 + 1) * 0.22 ? land : sky
  })
]

/* ---------- The barn, and what is in it ---------- */
const HOLE = [0.62, 1.44] // half its width, its height
const wood = x => planks('barn', 'barn2', 0.2)(x)
const DOOR = 0.31
export const barn = house(
  'barn',
  [
    block([1.5, 0.95, 0.6], [0, 0.95, -1.6], (x, y, z) => (z > 0.59 ? 'line' : planks('barn', 'barn2', 0.2)(abs(z) > 0.59 ? x : z))),
    ...pair(s =>
      block([0.44, 0.95, 0.5], [s * 1.06, 0.95, -0.5], (x, y, z) => (x * s < -0.439 ? 'line' : wood(abs(z) > 0.49 ? x + s * 1.06 : z)))
    ),
    block([HOLE[0], 0.23, 0.5], [0, 1.67, -0.5], (x, y) => (y < -0.229 ? 'line' : wood(x))),
    leaf(
      [
        [-1.5, 0],
        [-1.28, 0.75],
        [0, 1.35],
        [1.28, 0.75],
        [1.5, 0]
      ],
      [0, 1.88, -0.03],
      planks('barn', 'barn2', 0.2),
      { thick: 0.04 }
    ),
    ...pair(s => block([0.42, 0.05, 1.28], [s * 1.46, 2.24, -1.1], 'moss', { turn: [0, 0, -s * 1.27] })),
    ...pair(s =>
      block([0.78, 0.05, 1.28], [s * 0.66, 2.98, -1.1], (x, y, z) => (abs(z / 0.32 - round(z / 0.32)) < 0.06 ? 'moss2' : 'moss'), {
        turn: [0, 0, -s * 0.44]
      })
    ),
    // Its loft window is a rack with little lights
    block([0.4, 0.33, 0.05], [0, 2.3, 0.04], (x, y) => {
      if (abs(x) > 0.34 || abs(y) > 0.27) return 'white'
      const row = round(y / 0.18)
      const v = y - row * 0.18
      if (abs(v) > 0.07) return 'line'
      if (hypot(x - 0.24, v) < 0.035) return 'leaf2'
      if (hypot(x - 0.13, v) < 0.035) return row ? 'leaf2' : 'yellow'
      return abs(v) < 0.02 && x < 0.05 ? 'line' : 'stone2'
    }),
    // Over the door the sign of a terminal: a prompt
    block([0.34, 0.17, 0.035], [0, 1.68, 0.035], (x, y) =>
      within(x, y, 0.34, 0.17) > 0.86
        ? 'white'
        : (abs(x + 0.14 + abs(y) * 0.8 - 0.05) < 0.026 && abs(y) < 0.085) || (x > 0.02 && x < 0.18 && abs(y + 0.08) < 0.02)
          ? 'leaf2'
          : 'line'
    ),
    tube(
      [
        [0, 3.3, -0.3, 0.035],
        [0, 3.85, -0.3, 0.025]
      ],
      'line'
    ),
    leaf(
      [
        [-0.3, 0],
        [-0.2, 0.07],
        [0.18, 0.05],
        [0.18, 0.13],
        [0.36, 0],
        [0.18, -0.13],
        [0.18, -0.05],
        [-0.2, -0.07]
      ],
      [0, 3.75, -0.3],
      'yellow',
      { thick: 0.025 }
    )
  ],
  pair((s, side) => [
    `door${side}`,
    [s * HOLE[0], 0.72, 0.03],
    [
      block([DOOR, 0.72, 0.045], [-s * DOOR, 0, 0], (x, y) => {
        const [u, v] = [abs(x + s * DOOR), abs(y)]
        return u > 0.55 || v > 0.65 || u < 0.03 ? 'white' : abs(u / 0.55 - v / 0.65) < 0.09 ? 'white' : 'barn2'
      })
    ]
  ]),
  { shadow: [1.75, 0.75] }
)

/** Only drawn while the doors are open. */
const TEXT = [0.62, 0.35, 0.8, 0.5, 0.28]
const screen = (x, y) => {
  if (within(x, y, 0.42, 0.33) > 0.93) return 'slate'
  const row = floor((0.26 - y) / 0.095)
  const v = (0.26 - y) / 0.095 - row
  if (row < 0 || row > 4 || v < 0.25 || v > 0.72 || x < -0.34) return 'tube'
  const long = -0.34 + TEXT[row] * 0.62
  return x < long && !(abs(x * 13 + row * 1.7 - round(x * 13 + row * 1.7)) < 0.13) ? 'glow' : 'tube'
}
const rack = s =>
  block([0.115, 0.62, 0.1], [s * 0.5, 0.64, -0.66], (x, y) => {
    const v = (y + 0.62) / 0.155
    const f = v - floor(v)
    return abs(x) > 0.1 || f < 0.12 ? 'line' : 'slate'
  })
const lights = (which, paint) =>
  pair(s =>
    [0, 1, 2, 3, 4, 5, 6]
      .filter(i => (i + (s > 0 ? 1 : 0)) % 2 === which)
      .map(i => block([0.018, 0.018, 0.01], [s * 0.5 + ((i % 3) - 1) * 0.05, 0.14 + i * 0.155, -0.55], paint))
  ).flat()
export const barnInside = house(
  'barnInside',
  [
    block([HOLE[0], 0.012, 0.5], [0, 0.012, -0.5], 'line'),
    rack(1),
    rack(-1),
    block([0.4, 0.03, 0.14], [0, 0.42, -0.72], 'dark'),
    ...pair(s => block([0.03, 0.2, 0.1], [s * 0.3, 0.2, -0.72], 'dark')),
    block([0.42, 0.33, 0.06], [0, 0.82, -0.78], (x, y, z) => (z > 0.059 ? screen(x, y) : 'slate'))
  ],
  [
    ['cursor', [-0.31, 0.6, -0.71], [block([0.03, 0.024, 0.008], [0, 0, 0], 'glow')]],
    ['lightsA', [0, 0, 0], lights(0, 'glow')],
    ['lightsB', [0, 0, 0], lights(1, 'yellow')]
  ],
  { shadow: [0, 0] }
)
for (const [name, color] of [
  ['tube', '#101b16'],
  ['glow', '#8dfb8a']
])
  barnInside.paints = { ...barnInside.paints, [name]: { colors: [color], line: color, glow: true } }
/** The middle of its screen: how high and how far back. */
export const SCREEN = { up: 0.82, back: -0.72, half: 0.42 }

/* ---------- The photo gallery ---------- */
export const gallery = house(
  'gallery',
  [
    block([1.6, 0.98, 0.8], [0, 0.98, -0.8], (x, y) => (y < -0.86 ? 'stone' : 'cream')),
    block([1.72, 0.12, 0.92], [0, 2.06, -0.8], 'white'),
    leaf(
      [
        [-1.72, 0],
        [0, 0.62],
        [1.72, 0]
      ],
      [0, 2.17, 0.02],
      'teal',
      { thick: 0.1 }
    ),
    // A camera on the front
    block([0.36, 0.2, 0.08], [0, 2.42, 0.12], (x, y) => (y > 0.1 ? 'stone3' : abs(x) > 0.3 ? 'slate' : 'line')),
    block([0.12, 0.05, 0.07], [0, 2.66, 0.12], 'stone3'),
    block([0.05, 0.03, 0.05], [0.25, 2.64, 0.12], 'red'),
    {
      ...drum(
        0.165,
        0.05,
        [0, 2.4, 0.24],
        (x, y, z) => {
          const r = hypot(x, z)
          return hypot(x + 0.045, z + 0.045) < 0.03 ? 'white' : r < 0.1 ? 'blue' : r < 0.125 ? 'line' : 'stone3'
        },
        { sides: 12 }
      ),
      turn: [PI / 2, 0, 0]
    },
    ...pair(s => block([0.88, 0.04, 0.82], [s * 0.86, 2.48, -0.8], 'moss', { turn: [0, 0, -s * 0.345] })),
    ...pair(s =>
      tube(
        [
          [s * 0.34, 0, 0.12, 0.09],
          [s * 0.34, 1.95, 0.12, 0.08]
        ],
        'white',
        { sides: 8 }
      )
    ),
    block([0.25, 0.62, 0.04], [0, 0.62, 0.02], (x, y) =>
      abs(x) > 0.2 || y > 0.55 ? 'white' : hypot(x - 0.13, y + 0.03) < 0.045 ? 'yellow' : 'teal'
    ),
    ...pair(s => block([0.2, 0.05, 0.16], [s * 0.98, 1.88, 0.12], 'slate', { turn: [0.5, 0, 0] })),
    // Photos dry on a line next to it, under a red lamp
    tube(
      [
        [2.75, 0, 0.1, 0.055],
        [2.75, 1.7, 0.1, 0.045]
      ],
      'dark'
    ),
    tube(
      [
        [1.62, 1.6, 0.06, 0.016],
        [2.18, 1.47, 0.08, 0.016],
        [2.75, 1.6, 0.1, 0.016]
      ],
      'cream'
    ),
    block([0.13, 0.03, 0.13], [2.75, 2.03, 0.1], 'line', { top: 0.6 }),
    ball([0.1, 0.12, 0.1], [2.75, 1.87, 0.1], (x, y) => (y > 0.04 && x < 0 ? 'pink' : 'red'), { sides: 6 })
  ],
  [
    [
      'picL',
      [-0.98, 1.74, 0.04],
      [
        block([0.52, 0.6, 0.04], [0, -0.62, 0], 'yellow'),
        block([0.43, 0.51, 0.03], [0, -0.62, 0.04], (x, y) =>
          hypot(x - 0.18, y - 0.26) < 0.1
            ? 'cream'
            : y < -0.18 + sin(x * 7) * 0.08
              ? 'blue'
              : y < 0.02 + sin(x * 5 + 1) * 0.12
                ? 'purple'
                : 'orange'
        )
      ]
    ],
    [
      'picR',
      [0.98, 1.74, 0.04],
      [
        block([0.52, 0.6, 0.04], [0, -0.62, 0], 'yellow'),
        block([0.43, 0.51, 0.03], [0, -0.62, 0.04], (x, y) => {
          const r = hypot(x, y - 0.12)
          return r < 0.08
            ? 'yellow'
            : r < 0.17 + abs(sin(atan2(x, y - 0.12) * 2.5)) * 0.09
              ? 'pink'
              : abs(x) < 0.03 && y < 0
                ? 'deep'
                : 'glass'
        })
      ]
    ],
    ['dry1', [1.87, 1.54, 0.09], print(0.15, 0.18, 'orange', 'purple')],
    ['dry2', [2.21, 1.48, 0.1], print(0.15, 0.18, 'glass')],
    ['dry3', [2.54, 1.54, 0.11], print(0.15, 0.18, 'pink', 'teal')]
  ],
  { shadow: [1.8, 0.7] }
)

/* ---------- The cinema ---------- */
const clapper = sign(
  [0.98, 2.16, 0.2],
  [0.34, 0.25],
  (x, y) =>
    y > 0.1
      ? floor((x + y * 0.8) / 0.11) % 2
        ? 'white'
        : 'line'
      : abs(y + 0.03) < 0.014 || (abs(y + 0.13) < 0.014 && x < 0.12)
        ? 'white'
        : 'line',
  'yellow'
)
export const cinema = house(
  'cinema',
  [
    block([1.45, 1.15, 0.7], [0, 1.15, -0.7], (x, y, z) => {
      if (z < 0.69) return bricks('plum', 'plum2')(x, y, z)
      if (y < -0.35 && abs(x) < 0.42) return abs(x) < 0.02 || abs(x) > 0.38 ? 'yellow' : y > -0.5 ? 'yellow' : 'glass'
      for (const c of [-0.95, 0.95]) {
        const w = within(x - c, y + 0.62, 0.3, 0.36)
        if (w < 1) return w > 0.84 ? 'yellow' : ['orange', 'teal'][c > 0 ? 1 : 0]
      }
      return bricks('plum', 'plum2')(x, y, 0)
    }),
    block([1.2, 0.24, 0.3], [0, 1.18, 0.24], (x, y) =>
      abs(y) > 0.17 || abs(x) > 1.13 ? (abs(x / 0.15 - round(x / 0.15)) < 0.2 ? 'lamp' : 'red') : MOVIES(x, y) ? 'line' : 'white'
    ),
    block([0.3, 0.62, 0.12], [-0.35, 2.3, 0.02], (x, y) =>
      within(x, y, 0.3, 0.62) > 0.86
        ? 'yellow'
        : x > -0.1 && x < 0.16 && abs(y - 0.25) < (0.16 - x) * 0.65
          ? 'white'
          : abs(y + 0.15) < 0.03 || abs(y + 0.32) < 0.03
            ? 'white'
            : 'red'
    ),
    block([1.52, 0.07, 0.78], [0, 2.33, -0.7], 'yellow'),
    ...clapper.arm
  ],
  [
    clapper.board,
    ['clap', [0.68, 2.08, 0.24], [block([0.32, 0.045, 0.02], [0.32, 0.045, 0], x => (floor((x + 0.33) / 0.11) % 2 ? 'line' : 'white'))]],
    [
      'bulbs',
      [0, 1.18, 0.55],
      [...Array(9)].flatMap((_, i) => [0.2, -0.2].map(y => ball([0.05, 0.05, 0.04], [(i - 4) * 0.28, y, 0], 'lamp', { sides: 5 })))
    ]
  ],
  { shadow: [1.65, 0.55] }
)

/* ---------- The book shop ---------- */
const pages = (x, y) => {
  const [u, v] = [abs(x), y - 0.02 - abs(sin(abs(x) * 9)) * 0.035]
  if (u > 0.25 || abs(v) > 0.13) return 'teal'
  if (u < 0.018) return 'slate'
  return u > 0.06 && u < 0.21 && [0.07, 0.01, -0.05].some(k => abs(v - k) < 0.013) ? 'stone2' : 'white'
}
const books = sign([0.62, 1.86, 0.34], [0.36, 0.23], pages)
const SPINES = ['red', 'yellow', 'blue', 'orange', 'purple', 'white']
const spine = (x, gap = 0.09) => SPINES[((round(x / gap) % 6) + 6) % 6]
export const shop = house(
  'shop',
  [
    block([1.05, 0.95, 0.65], [0, 0.95, -0.65], (x, y, z) => {
      if (z < 0.64) return planks('teal', 'slate', 0.24)(abs(x) > 1.04 ? z : x)
      const w = within(x + 0.32, y + 0.25, 0.52, 0.38)
      if (w < 1) {
        if (w > 0.88) return 'white'
        const v = y + 0.25
        const row = v > 0 ? v : v + 0.33
        return row < 0.02 ? 'dark' : row < 0.21 + ((round(x / 0.09) * 7) % 3) * 0.025 ? spine(x + (v > 0 ? 0.27 : 0)) : 'glass'
      }
      if (abs(x - 0.66) < 0.22 && y < 0.02) return abs(x - 0.66) > 0.17 || y > -0.04 ? 'white' : 'dark'
      return planks('teal', 'slate', 0.24)(x)
    }),
    block([1.12, 0.03, 0.3], [0, 1.18, 0.24], x => (round(x / 0.22) % 2 ? 'cream' : 'red'), { turn: [0.45, 0, 0] }),
    leaf(
      [
        [-1.1, 0],
        [-1.1, 0.28],
        [-0.45, 0.32],
        [-0.3, 0.5],
        [0.3, 0.5],
        [0.45, 0.32],
        [1.1, 0.28],
        [1.1, 0]
      ],
      [0, 1.88, -0.02],
      (x, y) => (MANGA(x, y - 0.21) ? 'slate' : 'cream'),
      { thick: 0.05 }
    ),
    // A pile of books on the roof
    ...[
      ['red', 0.42, 0.02],
      ['blue', 0.36, -0.05],
      ['yellow', 0.3, 0.05]
    ].map(([c, w, x], i) =>
      block(
        [w, 0.085, 0.24],
        [-0.38 + x, 2.06 + i * 0.17 + 0.34, -0.45],
        (u, v, d) => (abs(v) < 0.06 && (u > w - 0.01 || abs(d) < 0.239) ? 'white' : c),
        { turn: [0, [0.1, -0.16, 0.2][i], 0] }
      )
    ),
    block([1.08, 0.05, 0.7], [0, 1.92, -0.68], 'slate'),
    ...books.arm
  ],
  [books.board, ['page', [0.62, 1.55, 0.385], [block([0.115, 0.125, 0.006], [0.12, 0, 0], x => (x > 0.1 ? 'stone3' : 'white'))]]],
  { shadow: [1.25, 0.5] }
)

/* ---------- The post office ---------- */
const slots = (x, y) => {
  const [a, b] = [(x + 0.66) / 0.264, (y + 0.45) / 0.225]
  const [i, j] = [floor(a), floor(b)]
  const [u, v] = [a - i, b - j]
  if (abs(x) > 0.66 || abs(y) > 0.45 || u < 0.09 || u > 0.91 || v < 0.1 || v > 0.9) return 'wood'
  const full = [3, 0, 2, 0, 1, 0, 2, 0, 3, 1, 2, 1, 0, 2, 0, 0, 3, 1, 0, 2][i + j * 5]
  if (!full || v > 0.22 + full * 0.14 || u < 0.2 || u > 0.82) return 'dark'
  return abs(v / 0.14 - round(v / 0.14)) < 0.14 ? 'stone2' : ['white', 'cream', 'glass'][(i + j) % 3]
}
const feathers = s =>
  [0, 1, 2].map(i =>
    leaf(
      [
        [0, -0.07],
        [s * 0.1, 0.06],
        [s * (0.5 - i * 0.1), 0.2 - i * 0.05],
        [s * (0.44 - i * 0.1), 0.06 - i * 0.04]
      ],
      [0, 0.03 - i * 0.075, -0.012 * i],
      i ? 'cream' : 'white',
      { thick: 0.02 }
    )
  )
export const post = house(
  'post',
  [
    block([1.2, 0.9, 0.75], [0, 0.9, -0.75], (x, y, z) => {
      if (y < -0.72) return 'stone'
      if (z > 0.74 && abs(abs(x) - 1.12) < 0.08) return 'stone3'
      return y > 0.78 ? 'yellow' : bricks('barn', 'barn2', 0.17, 0.4)(x, y, z)
    }),
    block([1.32, 0.07, 0.88], [0, 1.86, -0.75], 'stone3'),
    block([1.24, 0.36, 0.8], [0, 2.26, -0.75], (x, y) => (abs(y / 0.18 - round(y / 0.18)) < 0.1 ? 'roof2' : 'roof'), { top: 0.42 }),
    // The door on the left, the wall of slots on the right with a counter below
    block([0.25, 0.6, 0.04], [-0.8, 0.6, 0.02], (x, y) =>
      abs(x) > 0.2 || y > 0.53
        ? 'cream'
        : within(x, y - 0.24, 0.13, 0.17) < 1
          ? 'lamp'
          : hypot(x - 0.13, y + 0.1) < 0.035
            ? 'yellow'
            : 'roof'
    ),
    block([0.7, 0.49, 0.05], [0.34, 1.12, 0.04], (x, y, z) => (z > 0.049 ? slots(x, y) : 'dark')),
    block([0.76, 0.045, 0.2], [0.34, 0.58, 0.17], 'plank'),
    ...pair(s => block([0.05, 0.27, 0.05], [0.34 + s * 0.62, 0.27, 0.25], 'dark')),
    block([0.17, 0.1, 0.12], [0.78, 0.72, 0.17], (x, y) => (abs(x) < 0.02 || abs(y) < 0.02 ? 'dark' : 'hay')),
    // Somebody speaks, with wings: the messenger of the gods
    ...pair(s =>
      tube(
        [
          [s * 0.2, 1.9, 0.12, 0.025],
          [s * 0.2, 2.1, 0.12, 0.025]
        ],
        'slate'
      )
    ),
    leaf(
      [
        [-0.2, 0.05],
        [-0.24, -0.4],
        [0.02, 0.05]
      ],
      [0, 2.36, 0.12],
      'white',
      { thick: 0.04 }
    ),
    block([0.38, 0.24, 0.04], [0, 2.36, 0.14], (x, y) => ([-0.17, 0, 0.17].some(c => hypot(x - c, y) < 0.055) ? 'blue' : 'white'))
  ],
  [
    ['wingL', [0.36, 2.36, 0.11], feathers(1)],
    ['wingR', [-0.36, 2.36, 0.11], feathers(-1)],
    [
      'letter',
      [0.2, 0.95, 0.02],
      [
        block([0.16, 0.11, 0.012], [0, 0, 0], (x, y) =>
          abs(y - (0.1 - (0.15 - abs(x)) * 0.72)) < 0.016 ? 'stone2' : hypot(x, y + 0.02) < 0.03 ? 'red' : 'white'
        )
      ]
    ]
  ],
  { shadow: [1.4, 0.65] }
)

/* ---------- The notice board ---------- */
const NOTES = [
  [-0.5, 0.18, 'yellow'],
  [-0.16, 0.2, 'white'],
  [0.54, 0.2, 'pink'],
  [-0.42, -0.17, 'white'],
  [-0.05, -0.16, 'yellow'],
  [0.36, -0.18, 'white']
]
const paper = (u, v, c) => (hypot(u, v - 0.1) < 0.025 ? 'red' : abs(abs(v + 0.03) - 0.035) < 0.014 && abs(u) < 0.08 ? 'line' : c)
export const board = house(
  'board',
  [
    ...pair(s =>
      tube(
        [
          [s * 0.82, 0, 0, 0.06],
          [s * 0.82, 1.62, 0, 0.055]
        ],
        'dark'
      )
    ),
    block([0.8, 0.42, 0.04], [0, 1.0, 0], (x, y) => {
      if (abs(x) > 0.74 || abs(y) > 0.37) return 'dark'
      for (const [a, b, c] of NOTES) if (abs(x - a) < 0.13 && abs(y - b) < 0.14) return paper(x - a, y - b, c)
      return 'plank'
    }),
    ...pair(s => block([0.52, 0.03, 0.17], [s * 0.45, 1.6, 0], 'roof', { turn: [0, 0, -s * 0.3] })),
    {
      ...drum(
        0.21,
        0.035,
        [0, 1.96, 0.03],
        (x, y, z) =>
          hypot(x, z) > 0.175
            ? 'white'
            : (abs(x) < 0.024 && z > -0.13 && z < 0.024) || (abs(z) < 0.024 && x > 0 && x < 0.1)
              ? 'white'
              : 'blue',
        { sides: 12 }
      ),
      turn: [PI / 2, 0, 0]
    }
  ],
  [
    ['note', [0.22, 1.29, 0.05], [block([0.13, 0.14, 0.008], [0, -0.14, 0], (x, y) => paper(x, y, 'glass'))]],
    [
      'sign',
      [0, 0.58, 0],
      [
        ...pair(s =>
          tube(
            [
              [s * 0.22, 0, 0, 0.014],
              [s * 0.22, -0.08, 0, 0.014]
            ],
            'slate'
          )
        ),
        block([0.32, 0.15, 0.025], [0, -0.22, 0], (x, y) => {
          if (within(x, y, 0.32, 0.15) > 0.88) return 'dark'
          const [u, v] = [abs(x), y - 0.01 - abs(sin(abs(x) * 11)) * 0.025]
          return u < 0.2 && abs(v) < 0.09
            ? u < 0.016
              ? 'slate'
              : u > 0.05 && u < 0.17 && [0.045, 0, -0.045].some(k => abs(v - k) < 0.011)
                ? 'stone2'
                : 'white'
            : 'roof'
        })
      ]
    ]
  ],
  { shadow: [1.0, 0.25] }
)

/* ---------- How they move ---------- */
const swell = t => (t <= 0 || t >= 1 ? 0 : sin(t * PI))
const ring = (t, speed, calm) => (t <= 0 ? 0 : sin(t * speed) * exp(-t * calm))
/** What each one does after a tap. `t` is in seconds, `time` runs on: a sign in the wind says that somebody may knock. */
const MOVES = {
  gallery: (t, time) => ({
    picL: { turn: [0, 0, ring(t, 9, 1.9) * 0.24] },
    picR: { turn: [0, 0, ring(t - 0.12, 8, 1.9) * -0.16] },
    ...Object.fromEntries(
      [1, 2, 3].map(i => [
        `dry${i}`,
        { turn: [sin(time * 1.7 + i) * 0.1, 0, sin(time * 1.3 + i * 1.8) * 0.07 + ring(t - i * 0.07, 11, 2) * 0.4] }
      ])
    )
  }),
  cinema: (t, time) => ({
    sign: { turn: [0, 0, wind(time, 0) + ring(t - 0.3, 9, 2.4) * 0.1] },
    clap: { turn: [0, 0, wind(time, 0) + (t < 0.16 ? t / 0.16 : t < 0.3 ? 1 - (t - 0.16) / 0.14 : 0) * 0.62 * (t > 0)] },
    bulbs: { size: Array(3).fill(t > 0 && t < 1.8 ? 1 + 0.5 * (floor(t * 7) % 2) : 0.8) }
  }),
  shop: (t, time) => {
    const swing = wind(time, 2) + ring(t, 8, 2) * 0.13
    return {
      sign: { turn: [0, 0, swing] },
      page: { move: [swing * 0.31, 0, 0], turn: [0, -PI * min(1, max(0, t * 2.2)), 0], size: Array(3).fill(t > 0 && t < 0.46 ? 1 : 0.001) }
    }
  },
  post: (t, time) => {
    const flap = 0.12 * sin(time * 1.5) + (t < 1.3 ? sin(t * 17) * 0.55 * swell(t / 1.3) : 0)
    const k = min(1, t / 1.2)
    return {
      wingL: { turn: [0, 0, flap] },
      wingR: { turn: [0, 0, -flap] },
      letter: {
        move: [k * 0.5, sin(k * PI * 0.62) * 1.5, k * 0.7],
        turn: [k * 2.2, k * 5, 0],
        size: Array(3).fill(t > 0 && t < 1.2 ? min(1, t * 8, (1.2 - t) * 6) : 0.001)
      }
    }
  },
  board: (t, time) => ({
    note: { turn: [-max(0, sin(time * 2.1) * 0.12 + 0.06) - abs(ring(t, 9, 2)) * 1.3, 0, 0] },
    sign: { turn: [0, 0, wind(time, 4) * 0.8 + ring(t, 9, 2.2) * 0.16] }
  }),
  barn: (t, time, open) => ({ doorL: { turn: [0, open * 1.9, 0] }, doorR: { turn: [0, -open * 1.9, 0] } }),
  barnInside: (t, time) => ({
    cursor: { size: Array(3).fill((time * 1.7) % 1 < 0.6 ? 1 : 0.001) },
    lightsA: { size: Array(3).fill(floor(time * 6) % 3 ? 1 : 0.001) },
    lightsB: { size: Array(3).fill(floor(time * 4.3) % 4 ? 1 : 0.001) }
  })
}
/** Now and then a breath of wind in the signs, never all at once. */
const wind = (time, shift) => sin(time * 2.3 + shift) * (0.02 + 0.07 * max(0, sin(time * 0.35 + shift)) ** 3)

/** How far from its middle and how high a tap counts. */
const SIZE = {
  barn: [-1.6, 1.6, 3.2],
  gallery: [-1.7, 2.85, 2.8],
  cinema: [-1.5, 1.5, 2.9],
  shop: [-1.15, 1.15, 2.7],
  post: [-1.35, 1.35, 2.7],
  board: [-1, 1, 2.2]
}
/** For its picture on a card: its middle, and how much room it needs. */
export const frameOf = id => {
  const [left, right, tall] = SIZE[id]
  return { middle: (left + right) / 2, room: max(right - left, tall + 0.35) * 1.06 }
}
const LASTS = 2 // seconds until the last swing is over

/** The state of all buildings. `list` are their places in the world. */
export function createHouses(list) {
  const all = list.map(t => ({ ...t, id: t.model.id, pressed: 0, give: 0, tapped: 99, open: 0, opens: false }))
  const byId = id => all.find(h => h.id === id)
  return {
    all,
    byId,
    /** Which one is at this spot of the screen, the nearest first. `at(x, z)` gives its feet and its size there. */
    find(px, py, at) {
      return all
        .filter(h => SIZE[h.id])
        .sort((a, b) => b.z - a.z)
        .find(h => {
          const { x, y, unit } = at(h.x, h.z)
          const [left, right, tall] = SIZE[h.id].map(v => v * unit * h.size)
          return px > x + left && px < x + right && py < y + 6 && py > y - tall
        })
    },
    /** How high it is, in units. */
    tall: h => SIZE[h.id][2] * h.size,
    press(h) {
      h.pressed = 1
    },
    release() {
      for (const h of all) h.pressed = 0
    },
    /** A creature comes to it ('use') or crashes into it ('hit'). */
    nudge(id, how) {
      const h = all.find(q => q.id === id)
      if (!h) return
      if (how === 'hit') h.give = 1
      else if (h.id !== 'barn' && h.tapped > 3) h.tapped = 0
    },
    tap(h) {
      h.pressed = 0
      if (h.id !== 'barn') h.tapped = 0
    },
    door(open) {
      byId('barn').opens = open
    },
    step(seconds) {
      for (const h of all) {
        h.tapped += seconds
        h.give += (h.pressed - h.give) * (1 - exp(-(h.pressed ? 26 : 12) * seconds))
        if (h.give < 0.002) h.give = 0
        h.open = min(1, max(0, h.open + (h.opens ? 1 / 0.42 : -1 / 0.5) * seconds))
      }
    },
    /** Something still moves that is not just the wind. */
    get busy() {
      return all.some(h => h.tapped < LASTS || h.give || h.pressed || (h.opens ? h.open < 1 : h.open > 0))
    },
    /** Its pose when nothing goes on. */
    calm: id => MOVES[id](-1, 0, 0),
    /** The pose of its parts, and how it gives under the finger. */
    pose(h, time) {
      const open = byId('barn').open
      return {
        pose: MOVES[h.id](h.tapped < LASTS ? h.tapped : -1, time, open * open * (3 - 2 * open)),
        squash:
          h.id === 'barnInside'
            ? [1, 1, 1]
            : [1 + h.give * 0.018, 1 - h.give * 0.045 + (h.tapped < 0.6 ? ring(h.tapped, 17, 6) * 0.05 : 0), 1]
      }
    }
  }
}
