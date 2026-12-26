/* Everything on the field that stands still, in the same low poly form as the creatures. Our own scenery.
 * The buildings you can tap are in houses.js. */
import { pair, fade, ball, tube, drum, block, leaf } from './kit.js'

const PAINTS = Object.fromEntries(
  Object.entries({
    white: '#f7f4ea',
    shade: '#c9d3d8',
    wood: '#b57c4c',
    dark: '#7a4f31',
    plank: '#d49a62',
    barn: '#b9573f',
    barn2: '#9d4634',
    roof: '#4a6a94',
    roof2: '#3d587d',
    slate: '#4a526b',
    stone: '#c3c1b6',
    stone2: '#a19f97',
    stone3: '#dcd9cd',
    leaf: '#5fae47',
    leaf2: '#86cb5c',
    deep: '#3f8a3c',
    stem: '#4c9440',
    soil: '#8a5f3e',
    red: '#e2483d',
    pink: '#f08fa8',
    yellow: '#fbc93f',
    orange: '#f2913a',
    purple: '#8f6fcf',
    blue: '#4a90dd',
    cream: '#fdeebd',
    glass: '#a9ddf2',
    lamp: '#ffe9a0',
    line: '#33364a',
    teal: '#4fa79b',
    plum: '#80486e',
    plum2: '#6e3b5e',
    moss: '#5d8f6b',
    moss2: '#4e7c5c',
    grape: '#8a6fc4',
    grape2: '#735aac',
    hay: '#e8c35a',
    hay2: '#c99f3e'
  }).map(([n, c]) => [n, { colors: [c], line: '#33364a' }])
)
export const prop = (id, shapes, more) => ({
  id,
  name: id,
  middle: 0,
  shadow: [0.3, 0.3],
  paints: PAINTS,
  ...more,
  parts: [{ name: 'all', at: [0, 0, 0], shapes }]
})
export const planks =
  (a, b, gap = 0.16) =>
  x =>
    Math.abs(x / gap - Math.round(x / gap)) < 0.07 ? b : a
export const bricks =
  (a, b, high = 0.16, long = 0.34) =>
  (x, y, z) => {
    const row = Math.floor(y / high)
    const u = (Math.abs(x) > Math.abs(z) ? z : x) + (row % 2 ? long / 2 : 0)
    return Math.abs(y - row * high) < 0.02 || Math.abs(u / long - Math.round(u / long)) * long < 0.018 ? b : a
  }

/* ---------- Small things ---------- */
const stalk = high => [
  tube(
    [
      [0, 0, 0, 0.022],
      [0, high, 0, 0.018]
    ],
    'stem'
  ),
  leaf(
    [
      [0, 0],
      [0.1, 0.06],
      [0.2, 0.05],
      [0.11, -0.02]
    ],
    [0, 0.05, 0.01],
    'leaf',
    { thick: 0.012 }
  ),
  leaf(
    [
      [0, 0],
      [-0.1, 0.07],
      [-0.2, 0.07],
      [-0.11, -0.02]
    ],
    [0, 0.09, 0.01],
    'deep',
    { thick: 0.012 }
  )
]
const rose = c =>
  prop(`rose-${c}`, [
    ...stalk(0.26),
    ball(
      [0.125, 0.115, 0.125],
      [0, 0.35, 0],
      (x, y, z) => {
        const r = Math.hypot(x, z)
        const t = r / 0.05 - Math.atan2(z, x) / Math.PI / 2
        return y > 0.02 && Math.abs(t - Math.round(t)) < 0.16 ? { red: 'plum', pink: 'red', yellow: 'orange' }[c] : c
      },
      { taper: -0.12, sides: 7 }
    ),
    ball([0.08, 0.05, 0.08], [0, 0.25, 0], 'leaf', { sides: 5 })
  ])
const tulip = c =>
  prop(`tulip-${c}`, [
    ...stalk(0.28),
    ball([0.095, 0.13, 0.095], [0, 0.38, 0], (x, y) => fade(c, 'cream', y, 0.02, 0.2), { taper: 0.2, sides: 6 })
  ])
const pansy = (c, d) =>
  prop(`pansy-${c}`, [
    ...stalk(0.18),
    {
      ...drum(
        0.14,
        0.02,
        [0, 0.26, 0.02],
        (x, y, z) => {
          const r = Math.hypot(x, z)
          return r < 0.03 ? 'yellow' : r < 0.075 ? d : c
        },
        { sides: 5 }
      ),
      turn: [0.95, 0, 0]
    }
  ])
export const FLOWERS = [
  rose('red'),
  rose('pink'),
  rose('yellow'),
  tulip('orange'),
  tulip('purple'),
  tulip('red'),
  pansy('blue', 'line'),
  pansy('yellow', 'plum'),
  pansy('white', 'purple')
]

export const tuft = prop(
  'tuft',
  [-0.5, 0, 0.5].map(a =>
    leaf(
      [
        [-0.035, 0],
        [0, 0.2 - Math.abs(a) * 0.08],
        [0.035, 0]
      ],
      [a * 0.12, 0, 0],
      a ? 'leaf' : 'leaf2',
      { turn: [0, 0, -a * 0.7], thick: 0.012 }
    )
  ),
  { shadow: [0.09, 0.07] }
)
export const fence = prop('fence', [
  block([0.07, 0.4, 0.05], [0, 0.4, 0], 'white', { top: 0.9 }),
  ball([0.09, 0.06, 0.07], [0, 0.82, 0], 'white', { sides: 6 }),
  ...[0.28, 0.58].map(y => block([0.6, 0.06, 0.025], [0.6, y, 0], (x, v) => (v < -0.03 ? 'shade' : 'white')))
])
export const bush = prop(
  'bush',
  [
    ball([0.42, 0.34, 0.34], [0, 0.26, 0], (x, y) => fade('deep', 'leaf2', y, -0.2, 0.3)),
    ball([0.3, 0.26, 0.28], [0.36, 0.2, 0.04], (x, y) => fade('deep', 'leaf', y, -0.2, 0.22))
  ],
  { shadow: [0.62, 0.42] }
)
export const tree = prop(
  'tree',
  [
    tube(
      [
        [0, 0, 0, 0.2],
        [0, 0.3, 0, 0.13],
        [0, 0.95, 0, 0.12]
      ],
      x => (Math.sin(x * 60) > 0.75 ? 'dark' : 'wood')
    ),
    ball([0.78, 0.66, 0.7], [0, 1.45, 0], (x, y) => fade('deep', 'leaf2', y + x * -0.2, -0.45, 0.6)),
    ball([0.5, 0.44, 0.46], [0.3, 1.95, 0.08], (x, y) => fade('leaf', 'leaf2', y, -0.3, 0.3)),
    ball([0.42, 0.36, 0.4], [-0.42, 1.8, 0.1], (x, y) => fade('leaf', 'leaf2', y, -0.3, 0.3))
  ],
  { shadow: [0.85, 0.75] }
)
export const fruitTree = {
  ...tree,
  id: 'fruitTree',
  parts: [
    {
      ...tree.parts[0],
      shapes: [
        ...tree.parts[0].shapes,
        ...[
          [-0.5, 1.35, 0.5],
          [0.15, 1.2, 0.66],
          [0.55, 1.6, 0.45],
          [-0.1, 1.72, 0.62]
        ].map(at => ball([0.11, 0.11, 0.11], at, 'red', { sides: 6 }))
      ]
    }
  ]
}
export const lampPost = prop(
  'lampPost',
  [
    drum(0.16, 0.05, [0, 0.05, 0], 'slate', { sides: 8 }),
    tube(
      [
        [0, 0.05, 0, 0.05],
        [0, 1.55, 0, 0.04]
      ],
      'slate'
    ),
    { ...ball([0.17, 0.19, 0.17], [0, 1.72, 0], 'lamp', { sides: 6 }) },
    drum(0.1, 0.05, [0, 1.94, 0], 'slate', { sides: 6, base: 1.9 }),
    drum(0.13, 0.03, [0, 1.55, 0], 'slate', { sides: 6 })
  ],
  { shadow: [0.22, 0.2] }
)
export const hay = prop(
  'hay',
  [
    {
      ...drum(
        0.42,
        0.34,
        [0, 0.42, 0],
        (x, y, z) => {
          const r = Math.hypot(x, z)
          return Math.abs(y) > 0.33
            ? Math.abs(r / 0.09 - Math.round(r / 0.09)) < 0.17
              ? 'hay2'
              : 'hay'
            : Math.abs(Math.abs(y) - 0.16) < 0.02
              ? 'dark'
              : Math.sin(y * 70) > 0.8
                ? 'hay2'
                : 'hay'
        },
        { sides: 10 }
      ),
      turn: [0, 0, Math.PI / 2]
    }
  ],
  { shadow: [0.5, 0.48] }
)
export const trough = prop(
  'trough',
  [
    block([0.62, 0.17, 0.26], [0, 0.22, 0], planks('wood', 'dark')),
    block([0.55, 0.02, 0.19], [0, 0.385, 0], (x, y, z) => (Math.sin(x * 14 + z * 20) > 0.8 ? 'white' : 'blue')),
    ...pair(s => block([0.05, 0.05, 0.28], [s * 0.48, 0.05, 0], 'dark'))
  ],
  { shadow: [0.7, 0.36] }
)
export const crate = prop(
  'crate',
  [
    block([0.24, 0.22, 0.24], [0, 0.22, 0], (x, y, z) => {
      const u = Math.abs(z) > 0.239 ? x : z
      return Math.max(Math.abs(u) / 0.24, Math.abs(y) / 0.22) > 0.78
        ? 'dark'
        : Math.abs(y * 14 - Math.round(y * 14)) < 0.07
          ? 'dark'
          : 'plank'
    })
  ],
  { shadow: [0.32, 0.3] }
)
export const nest = prop(
  'nest',
  [...Array(9)].map((_, i) => {
    const a = (i / 9) * Math.PI * 2
    return ball(
      [0.3, 0.15, 0.17],
      [Math.sin(a) * 0.72, 0.1, Math.cos(a) * 0.62],
      (x, y) => (Math.sin((x + y) * 50 + i) > 0.6 ? 'hay2' : 'hay'),
      { turn: [0, a, 0.12] }
    )
  }),
  { shadow: [0.98, 0.86] }
)
export const mailbox = prop(
  'mailbox',
  [
    tube(
      [
        [0, 0, 0, 0.055],
        [0, 0.6, 0, 0.05]
      ],
      'dark'
    ),
    block([0.17, 0.1, 0.27], [0, 0.7, 0], (x, y, z) => (z > 0.26 && Math.abs(y - 0.03) < 0.02 && Math.abs(x) < 0.11 ? 'line' : 'red')),
    { ...drum(0.17, 0.27, [0, 0.8, 0], 'red', { sides: 10 }), turn: [Math.PI / 2, 0, 0] },
    block([0.015, 0.11, 0.05], [0.22, 0.86, -0.05], 'yellow')
  ],
  { shadow: [0.26, 0.3] }
)
export const edge = prop('edge', [
  ball([0.21, 0.13, 0.14], [0, 0.05, 0], (x, y) => fade('stone2', 'stone3', y, -0.02, 0.12), { box: 2.8, sides: 6 })
])
export const reeds = prop(
  'reeds',
  [-0.12, 0, 0.1].flatMap((x, i) => [
    tube(
      [
        [x, 0, 0, 0.018],
        [x * 1.4, 0.5 + i * 0.12, 0, 0.012]
      ],
      'stem'
    ),
    ball([0.035, 0.11, 0.035], [x * 1.4, 0.55 + i * 0.12, 0], 'dark', { sides: 5 })
  ])
)
export const pad = prop('pad', [
  drum(0.26, 0.02, [0, 0.02, 0], (x, y, z) => (Math.abs(Math.atan2(x, z)) < 0.25 ? 'deep' : 'leaf2'), { sides: 9 }),
  ball([0.07, 0.07, 0.07], [0.06, 0.08, 0], 'pink', { sides: 5 })
])

/* ---------- The server ranch ---------- */
export const mill = prop(
  'mill',
  [
    ...[
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1]
    ].map(([a, b]) =>
      tube(
        [
          [a * 0.4, 0, b * 0.4, 0.045],
          [a * 0.1, 2.6, b * 0.1, 0.035]
        ],
        'white'
      )
    ),
    ...[0.7, 1.5].map(y => block([0.36 - y * 0.11, 0.03, 0.36 - y * 0.11], [0, y, 0], 'shade')),
    ball([0.16, 0.14, 0.24], [0, 2.7, 0], 'slate'),
    leaf(
      [
        [0, 0.02],
        [0.5, 0.2],
        [0.5, -0.2],
        [0, -0.02]
      ],
      [0, 2.7, -0.2],
      'red',
      { turn: [0, Math.PI / 2, 0], thick: 0.02 }
    )
  ],
  { shadow: [0.6, 0.55] }
)
/** The wheel of the mill turns by itself, so it is a thing of its own. */
export const wheel = prop(
  'wheel',
  [...Array(8)]
    .map((_, i) =>
      leaf(
        [
          [-0.03, 0.1],
          [-0.17, 0.72],
          [0.12, 0.76],
          [0.05, 0.1]
        ],
        [0, 0, 0],
        i % 2 ? 'cream' : 'white',
        { turn: [0, 0, (i / 8) * Math.PI * 2], thick: 0.02 }
      )
    )
    .concat(ball([0.1, 0.1, 0.08], [0, 0, 0.02], 'red', { sides: 6 }))
)
wheel.parts[0].at = [0, 2.7, 0.28]

/* ---------- The rose garden ---------- */
export const roseArch = prop(
  'roseArch',
  [
    ...pair(s =>
      tube(
        [
          [s * 0.72, 0, 0, 0.055],
          [s * 0.72, 1.35, 0, 0.05],
          [s * 0.45, 1.85, 0, 0.05],
          [0, 2.02, 0, 0.05]
        ],
        'white'
      )
    ),
    ...[...Array(11)].flatMap((_, i) => {
      const a = (i / 10) * Math.PI
      const y = 0.55 + Math.max(0, Math.sin(a)) * 1.5
      const x = -Math.cos(a) * 0.78
      return [
        ball([0.17, 0.15, 0.15], [x, y, (i % 2) * 0.05], i % 2 ? 'leaf' : 'deep', { sides: 6 }),
        ball([0.085, 0.085, 0.085], [x + 0.05, y + 0.06, 0.13], ['red', 'pink', 'cream'][i % 3], { sides: 6 })
      ]
    })
  ],
  { shadow: [0.95, 0.3] }
)
export const can = prop(
  'can',
  [
    drum(0.16, 0.15, [0, 0.16, 0], 'teal', { sides: 8, base: 1.1 }),
    tube(
      [
        [0.12, 0.12, 0, 0.035],
        [0.3, 0.32, 0, 0.03],
        [0.34, 0.33, 0, 0.055]
      ],
      'teal'
    ),
    tube(
      [
        [-0.13, 0.28, 0, 0.022],
        [-0.26, 0.24, 0, 0.022],
        [-0.15, 0.08, 0, 0.022]
      ],
      'slate'
    )
  ],
  { shadow: [0.3, 0.2] }
)

/* ---------- Main street ---------- */
export const clock = prop(
  'clock',
  [
    block([0.36, 0.16, 0.36], [0, 0.16, 0], 'stone', { top: 0.9 }),
    block([0.24, 0.95, 0.24], [0, 1.2, 0], bricks('stone3', 'stone2', 0.2, 0.3)),
    block([0.34, 0.32, 0.34], [0, 2.4, 0], (x, y, z) => {
      const u = Math.abs(z) > 0.339 ? x : z
      const r = Math.hypot(u, y)
      return r < 0.23
        ? r > 0.15 && r < 0.2 && Math.abs(Math.atan2(u, y) / (Math.PI / 6) - Math.round(Math.atan2(u, y) / (Math.PI / 6))) < 0.16
          ? 'line'
          : 'white'
        : r < 0.27
          ? 'yellow'
          : 'teal'
    }),
    block([0.44, 0.24, 0.44], [0, 2.95, 0], 'roof', { top: 0.12 }),
    ball([0.06, 0.09, 0.06], [0, 3.24, 0], 'yellow', { sides: 6 })
  ],
  { shadow: [0.5, 0.45] }
)
export const hands = {
  ...prop('hands', []),
  parts: [
    {
      name: 'hour',
      at: [0, 2.4, 0.35],
      shapes: [
        leaf(
          [
            [-0.022, -0.02],
            [-0.016, 0.115],
            [0.016, 0.115],
            [0.022, -0.02]
          ],
          [0, 0, 0],
          'line',
          { thick: 0.012 }
        )
      ]
    },
    {
      name: 'minute',
      at: [0, 2.4, 0.362],
      shapes: [
        leaf(
          [
            [-0.015, -0.03],
            [-0.01, 0.175],
            [0.01, 0.175],
            [0.015, -0.03]
          ],
          [0, 0, 0],
          'red',
          { thick: 0.012 }
        )
      ]
    }
  ]
}
export const bench = prop(
  'bench',
  [
    block([0.55, 0.035, 0.17], [0, 0.32, 0], planks('plank', 'dark', 0.3)),
    block([0.55, 0.11, 0.03], [0, 0.56, -0.17], 'plank'),
    ...pair(s => block([0.04, 0.17, 0.16], [s * 0.43, 0.16, 0], 'slate')),
    ...pair(s => block([0.03, 0.2, 0.025], [s * 0.43, 0.47, -0.19], 'slate'))
  ],
  { shadow: [0.62, 0.3] }
)

export const rock = prop(
  'rock',
  [ball([0.34, 0.24, 0.28], [0, 0.14, 0], (x, y) => fade('stone2', 'stone3', y, -0.1, 0.2), { box: 2.6, sides: 7 })],
  { shadow: [0.42, 0.34] }
)
