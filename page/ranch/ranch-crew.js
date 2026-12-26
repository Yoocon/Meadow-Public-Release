/* Four of the server ranch, each one showing its job. Thermoose has thermometers for antlers. Duplikit sits in a storage box with a smaller self in a smaller box.
 * Rhinope's horn is a sign that says no. Giragraph has a chart up its neck. How they move: movers.js. */
import { ball, block, pair, part, tube } from './kit.js'
import { EIGHT, FOUR, LEGS, WIDE, eye, loft, low, octagon, paints, stub } from './shapes.js'

/* ---------- Temperature: Thermoose ---------- */

const hide = (x, y, z) => (y < -0.1 ? 'tan' : z > 0.3 && y > 0.12 ? 'mane' : 'bark')
const muzzle = (x, y, z) => {
  if (z > 0.5 && Math.hypot(Math.abs(x) - 0.1, (y + 0.06) * 1.3) < 0.036) return 'line'
  if (z > 0.52 && Math.abs(y + 0.155 - x * x * 1.2) < 0.012 && Math.abs(x) < 0.13) return 'line'
  return z > 0.27 ? 'tan' : 'bark'
}
const MOOSE = loft(
  [
    [-0.2, 0, 0.02, 0.02],
    [-0.2, 0.2, 0.2, -0.17],
    [0.05, 0.25, 0.21, -0.18],
    [0.26, 0.19, 0.09, -0.2],
    [0.5, 0.24, 0.07, -0.25],
    [0.62, 0.19, 0, -0.22],
    [0.62, 0, 0, 0]
  ],
  [0, 0, 0],
  muzzle,
  { axis: 'z', ring: WIDE, edge: 0.6 }
)
/** A glass tube with a red column and marks beside it, along x and seen from the front. */
const degrees = (x, y) => {
  const out = Math.abs(x)
  if (Math.abs(y) < 0.026) return out < 0.4 ? 'hot' : 'glass'
  return y < 0 && out > 0.12 && out < 0.62 && out % 0.1 < 0.022 ? 'line' : 'white'
}
const antler = s => [
  ball([0.115, 0.115, 0.1], [0, 0, 0], 'hot', { sides: 6 }),
  loft(
    [
      [0.04, 0.05, 0.05, -0.05],
      [0.12, 0.075, 0.055, -0.055],
      [0.64, 0.075, 0.055, -0.055],
      [0.72, 0, 0, 0]
    ],
    [0, 0, 0],
    (x, y, z) => degrees(y, x * s, z),
    { ring: FOUR, edge: 0.7, turn: [0, 0, -s * 0.95] }
  ),
  ...[
    [0.2, 0.27, 0.2],
    [0.38, 0.38, 0.23],
    [0.54, 0.46, 0.17]
  ].map(([x, y, high]) =>
    loft(
      [
        [-0.06, 0.06, 0.05, -0.05],
        [high * 0.6, 0.045, 0.035, -0.035],
        [high, 0, 0, 0]
      ],
      [s * x, y - 0.07, 0],
      'white',
      { ring: FOUR, edge: 0.7, turn: [0, 0, s * 0.12] }
    )
  )
]

export const thermoose = {
  id: 'thermoose',
  name: 'Thermoose',
  face: -0.55,
  middle: 0.05,
  shadow: [0.5, 0.78],
  room: 2,
  paints: paints({ bark: '#8a5f45', mane: '#6f4a37', tan: '#dcb98c', hot: '#e5442f', glass: '#d9ecf2' }),
  parts: [
    part(
      'body',
      undefined,
      [0, 0.62, -0.12],
      [
        loft(
          [
            [-0.56, 0, 0, 0],
            [-0.56, 0.2, 0.15, -0.14],
            [-0.2, 0.33, 0.24, -0.25],
            [0.26, 0.36, 0.36, -0.27],
            [0.5, 0.24, 0.28, -0.14],
            [0.5, 0, 0, 0]
          ],
          [0, 0, 0],
          hide,
          { axis: 'z', ring: WIDE, shade: low(-0.3, 0.05, 0.84) }
        )
      ]
    ),
    part('head', 'body', [0, 0.2, 0.5], [MOOSE]),
    ...pair(s => eye(MOOSE, s, 'head', [0.13, 0.115, 0.17], [0.05, 0.062])),
    ...pair((s, side) => part(`antler${side}`, 'head', [s * 0.13, 0.22, -0.08], antler(s))),
    ...pair((s, side) =>
      part(
        `ear${side}`,
        'head',
        [s * 0.21, 0.13, 0.0],
        [
          {
            form: 'leaf',
            edge: 0.6,
            thick: 0.045,
            outline: [
              [0, -0.06],
              [s * 0.16, -0.08],
              [s * 0.27, 0],
              [s * 0.13, 0.06]
            ],
            paint: x => (Math.abs(x) > 0.08 && Math.abs(x) < 0.2 ? 'tan' : 'bark')
          }
        ]
      )
    ),
    ...LEGS.map(([k, s, f]) =>
      part(`leg${k}`, 'body', [s * 0.21, -0.14, f > 0 ? 0.28 : -0.38], [stub(0.1, 0.48, (x, y) => (y < -0.36 ? 'mane' : 'bark'), 0.1)])
    ),
    part(
      'tail',
      'body',
      [0, 0.05, -0.54],
      [
        loft(
          [
            [-0.17, 0, -0.06, -0.06],
            [0, 0.07, 0.03, -0.08],
            [0.06, 0, 0, 0]
          ],
          [0, 0, 0],
          'mane',
          { ring: FOUR }
        )
      ]
    ),
    // Steam, for when it runs warm
    {
      name: 'smoke',
      on: 'body',
      at: [0, 0.98, 0.2],
      group: 'smoke',
      shapes: [
        ball([0.1, 0.09, 0.1], [-0.06, 0, 0], 'white'),
        ball([0.15, 0.125, 0.14], [0.14, 0.25, -0.1], 'white'),
        ball([0.1, 0.09, 0.1], [0.02, 0.21, -0.08], 'white')
      ]
    }
  ]
}

/* ---------- Backups: Duplikit and its copy ---------- */

const tabby = (x, y, z) => {
  if (z < 0.1) return Math.abs(y - 0.02) < 0.035 ? 'smoke' : 'fur'
  if (Math.hypot(x / 0.05, (y + 0.045) / 0.032) < 1 && y < -0.02) return 'nose'
  if (Math.abs(y + 0.125 - Math.abs(Math.abs(x) - 0.055) * 0.7) < 0.012 && Math.abs(x) < 0.11) return 'line'
  if (Math.hypot(x / 0.18, (y + 0.12) / 0.11) < 1) return 'white'
  if (y > 0.13 && (Math.abs(x) < 0.022 || Math.abs(Math.abs(x) - 0.09) < 0.02)) return 'smoke'
  return Math.abs(x) > 0.3 && Math.abs(y + 0.02) < 0.022 ? 'smoke' : 'fur'
}
const carton = (x, y, z) => {
  if (y > 0.2) return Math.abs(x) > 0.41 || Math.abs(z) > 0.43 ? 'card' : 'inside'
  if (y > 0.06) return y < 0.08 ? 'fold' : 'card' // the rim
  if (Math.abs(x) > 0.4 && Math.abs(z) < 0.13 && Math.abs(y + 0.03) < 0.042) return 'inside' // where a hand goes
  if (z < -0.4 && Math.abs(x) < 0.2 && y > -0.17 && y < 0.02) return Math.abs(y + 0.045) < 0.012 && Math.abs(x) < 0.14 ? 'line' : 'white'
  return 'card'
}
const kitten = () => {
  const head = loft(
    [
      [-0.25, 0, 0.03, 0.03],
      [-0.25, 0.22, 0.2, -0.17],
      [-0.1, 0.36, 0.27, -0.2],
      [0.12, 0.35, 0.26, -0.2],
      [0.27, 0.22, 0.14, -0.15],
      [0.27, 0, 0, 0]
    ],
    [0, 0, 0],
    tabby,
    { ring: WIDE, shade: low(-0.32, -0.08, 0.86) }
  )
  return [
    part('body', undefined, [0, 0, 0], []),
    part('box', 'body', [0, 0.41, -0.06], [block([0.47, 0.23, 0.5], [0, 0, 0], carton)]),
    part('head', 'body', [0, 0.62, 0.5], [head]),
    ...pair(s => eye(head, s, 'head', [0.155, 0.045, 0.25], [0.058, 0.075])),
    part(
      'ears',
      'head',
      [0, 0.2, 0],
      pair(s =>
        loft(
          [
            [-0.06, 0.12, 0.06, -0.06],
            [0.2, 0, 0, 0]
          ],
          [s * 0.21, 0, 0],
          (x, y, z) => (z > 0 && Math.abs(x) < 0.055 - y * 0.25 && y < 0.13 ? 'nose' : 'fur'),
          { ring: FOUR, edge: 0.7, turn: [0, 0, -s * 0.22] }
        )
      )
    ),
    ...LEGS.map(([k, s, f]) =>
      part(
        `leg${k}`,
        'body',
        [s * 0.29, 0.2, f > 0 ? 0.27 : -0.36],
        [stub(0.105, 0.2, (x, y, z) => (z > 0.05 || y < -0.13 ? 'white' : 'fur'), 0.12)]
      )
    )
  ]
}

/** The same shapes at another size. A size on a part would dim its light. */
const resize = (shape, k) => {
  const { paint, shade, host } = shape
  const small = f => (typeof f === 'function' ? (x, y, z) => f(x / k, y / k, z / k) : f)
  const own = { ...shape, paint: small(paint), at: shape.at?.map(v => v * k), size: shape.size?.map(v => v * k) }
  if (shade) own.shade = small(shade)
  if (shape.rows) own.rows = shape.rows.map(r => r.map(v => v * k))
  if (host) own.host = resized.get(host)
  else resized.set(shape, own)
  return own
}
const resized = new Map() // a painted eye finds its head among these

/** The copy is made of the very same parts: one part `mini` with box and feet, its head, its eyes and its ears. */
const copyOf = (parts, k, at) => {
  const all = parts.map(p => ({ ...p, at: p.at.map(v => v * k), shapes: p.shapes.map(s => resize(s, k)) }))
  const placed = all.filter(p => p.name === 'box' || p.name.startsWith('leg')).flatMap(p => p.shapes.map(s => ({ ...s, at: p.at })))
  const named = { head: 'miniHead', eyeL: 'miniEyeL', eyeR: 'miniEyeR', ears: 'miniEars' }
  return [
    part('mini', 'body', at, placed),
    ...all.filter(p => named[p.name]).map(p => ({ ...p, name: named[p.name], on: named[p.on] || 'mini' }))
  ]
}
/** How high the copy stands: its feet are just below the rim of the big box. */
export const COPY_AT = 0.6
export const duplikit = {
  id: 'duplikit',
  name: 'Duplikit',
  face: -0.35,
  middle: 0.05,
  shadow: [0.62, 0.74],
  room: 1.75,
  paints: paints({ fur: '#7f93b5', smoke: '#5a6b8e', nose: '#e58f8a', card: '#d2a46c', fold: '#a87b48', inside: '#7d5a38' }),
  parts: [
    ...kitten(),
    part(
      'tail',
      'body',
      [0.14, 0.5, -0.54],
      [
        tube(
          [
            [0, 0, 0.02, 0.07],
            [0.04, 0.14, -0.17, 0.07],
            [0.02, 0.4, -0.16, 0.07],
            [-0.05, 0.56, -0.08, 0.06]
          ],
          (x, y) => (y > 0.45 ? 'white' : (y + 0.05) % 0.18 < 0.07 ? 'smoke' : 'fur')
        )
      ]
    ),
    ...copyOf(kitten(), 0.56, [0, COPY_AT, -0.1])
  ]
}

/* ---------- Ad blocking: Rhinope with the sign ---------- */

const armour = (x, y, z) => {
  if (y < -0.2) return 'pale'
  return Math.abs(z + 0.22 + y * 0.1) < 0.016 || Math.abs(z - 0.2 - y * 0.15) < 0.016 ? 'seam' : 'plum'
}
const RHINO = loft(
  [
    [-0.24, 0, 0.02, 0.02],
    [-0.24, 0.27, 0.24, -0.16],
    [0.04, 0.31, 0.24, -0.17],
    [0.34, 0.24, 0.07, -0.16],
    [0.54, 0.22, 0.05, -0.15],
    [0.62, 0.15, -0.01, -0.12],
    [0.62, 0, 0, 0]
  ],
  [0, 0, 0],
  (x, y, z) =>
    z > 0.55 && Math.hypot(Math.abs(x) - 0.08, y + 0.05) < 0.028
      ? 'line'
      : z > 0.06 &&
          z < 0.3 &&
          y > 0.1 &&
          Math.abs(Math.abs(x) - 0.15) < 0.1 &&
          Math.abs(z - 0.115 - Math.abs(Math.abs(x) - 0.1) * 0.35) < 0.014
        ? 'seam' // a frown over the eyes
        : 'plum',
  { axis: 'z', ring: WIDE, edge: 0.6 }
)
/** The letters of the sign, five rows of dots. */
const LETTERS = ['1001 0110', '1101 1001', '1011 1001', '1001 1001', '1001 0110']
const DOT = 0.052
const sign = (x, y) => {
  if (octagon(x, y) > 0.31) return 'white'
  const [col, row] = [Math.floor(x / DOT + 4.5), Math.floor(2.5 - y / DOT)]
  return LETTERS[row]?.[col] === '1' ? 'white' : 'stop'
}

export const rhinope = {
  id: 'rhinope',
  name: 'Rhinope',
  face: -0.45,
  middle: 0.1,
  shadow: [0.56, 0.86],
  room: 1.95,
  paints: paints({ plum: '#8c7fa8', seam: '#665a82', pale: '#cfc3da', stop: '#d8402f', rose: '#d98d95' }),
  parts: [
    part(
      'body',
      undefined,
      [0, 0.5, -0.2],
      [
        loft(
          [
            [-0.56, 0, 0, 0],
            [-0.56, 0.26, 0.17, -0.18],
            [-0.28, 0.4, 0.29, -0.3],
            [0.22, 0.41, 0.32, -0.31],
            [0.44, 0.3, 0.27, -0.2],
            [0.44, 0, 0, 0]
          ],
          [0, 0, 0],
          armour,
          { axis: 'z', ring: WIDE, shade: low(-0.35, 0, 0.82) }
        )
      ]
    ),
    part('head', 'body', [0, 0.04, 0.5], [RHINO]),
    ...pair(s => eye(RHINO, s, 'head', [0.17, 0.14, 0.21], [0.05, 0.06])),
    ...pair((s, side) =>
      part(
        `ear${side}`,
        'head',
        [s * 0.21, 0.22, -0.13],
        [
          loft(
            [
              [-0.04, 0.045, 0.03, -0.04],
              [0.09, 0.08, 0.03, -0.05],
              [0.2, 0, -0.02, -0.02]
            ],
            [0, 0, 0],
            (x, y, z) => (z > 0 && Math.abs(x) < 0.035 && y > 0 && y < 0.14 ? 'rose' : 'plum'),
            { ring: FOUR, edge: 0.7 }
          )
        ],
        [0, 0, -s * 0.3]
      )
    ),
    part(
      'jaw',
      'head',
      [0, -0.14, 0.02],
      [
        loft(
          [
            [0, 0, 0, 0],
            [0, 0.24, 0, -0.1],
            [0.34, 0.21, 0, -0.11],
            [0.53, 0.15, 0, -0.07],
            [0.53, 0, 0, 0]
          ],
          [0, 0, 0],
          (x, y) => (y > -0.012 ? 'rose' : 'pale'),
          { axis: 'z', ring: WIDE }
        )
      ]
    ),
    // The horn: a post on the nose with the sign on top. It turns around its foot and leans along with every look
    part(
      'crest',
      'head',
      [0, 0.03, 0.42],
      [
        loft(
          [
            [-0.03, 0.09, 0.09, -0.09],
            [0.1, 0.05, 0.05, -0.05],
            [0.5, 0.032, 0.03, -0.03]
          ],
          [0, 0, 0],
          (x, y) => (y < 0.12 ? 'cream' : 'steel'),
          { ring: FOUR, edge: 0.8 }
        ),
        loft(
          [
            [-0.035, 0, 0, 0],
            [-0.035, 0.36, 0.36, -0.36],
            [0.035, 0.36, 0.36, -0.36],
            [0.035, 0, 0, 0]
          ],
          [0, 0.68, 0],
          (x, y, z) => (z > 0.02 ? sign(x, y) : 'steel'),
          { axis: 'z', ring: EIGHT, edge: 0.9 }
        )
      ],
      [-0.08, 0, 0]
    ),
    ...LEGS.map(([k, s, f]) =>
      part(
        `leg${k}`,
        'body',
        [s * 0.27, -0.2, f > 0 ? 0.2 : -0.34],
        [stub(0.135, 0.3, (x, y, z) => (y < -0.21 && z > 0.08 && (Math.abs(x) + 0.028) % 0.1 < 0.072 ? 'pale' : 'plum'), 0.13)]
      )
    ),
    part(
      'tail',
      'body',
      [0, 0.08, -0.54],
      [
        tube(
          [
            [0, 0, 0.03, 0.035],
            [0, -0.05, -0.1, 0.03],
            [0, -0.24, -0.15, 0.045]
          ],
          (x, y) => (y < -0.14 ? 'seam' : 'plum')
        )
      ]
    )
  ]
}

/* ---------- Monitoring: Giragraph with the chart ---------- */

const patches = (x, y, z) => {
  if (y < -0.13) return 'white'
  if (z > 0.24) return 'coat'
  const [a, b] = [Math.floor((z + 1) / 0.13), Math.floor((y + 1) / 0.13)]
  return (a * 5 + b * 3) % 7 < 2 ? 'rust' : 'coat'
}
/** One bar a row, longer and shorter, green to red. */
const BARS = [0.5, 0.8, 0.45, 0.95, 0.7, 1, 0.6]
const chart = (x, y, z) => {
  if (z < -0.02) return 'coat'
  const [row, off] = [Math.floor(y / 0.105), (y / 0.105) % 1]
  if (y < 0.015 || row >= BARS.length || Math.abs(x) > 0.135) return y > 0.74 || y < 0 ? 'coat' : 'panel'
  if (off < 0.32 || x + 0.11 > BARS[row] * 0.22) return 'panel'
  return x < -0.115 ? 'panel' : BARS[row] > 0.9 ? 'high' : BARS[row] > 0.65 ? 'mid' : 'fine'
}
const GIRAFFE = loft(
  [
    [-0.19, 0, 0.02, 0.02],
    [-0.19, 0.17, 0.15, -0.13],
    [0.05, 0.22, 0.17, -0.15],
    [0.24, 0.17, 0.06, -0.15],
    [0.42, 0.17, 0.03, -0.16],
    [0.48, 0.12, -0.02, -0.13],
    [0.48, 0, 0, 0]
  ],
  [0, 0, 0],
  (x, y, z) => {
    if (z > 0.4 && Math.hypot(Math.abs(x) - 0.065, y + 0.03) < 0.024) return 'line'
    if (z > 0.42 && Math.abs(y + 0.095 - x * x * 1.5) < 0.01 && Math.abs(x) < 0.09) return 'line'
    return z > 0.25 ? 'white' : 'coat'
  },
  { axis: 'z', ring: WIDE, edge: 0.6 }
)

export const giragraph = {
  id: 'giragraph',
  name: 'Giragraph',
  face: -0.35,
  middle: 0,
  shadow: [0.44, 0.7],
  room: 2.1,
  paints: paints({ coat: '#f0a860', rust: '#c56f3c', panel: '#2f3650', fine: '#58d06a', mid: '#f4c542', high: '#ea5a45' }),
  parts: [
    part(
      'body',
      undefined,
      [0, 0.66, -0.14],
      [
        loft(
          [
            [-0.44, 0, 0, 0],
            [-0.44, 0.19, 0.12, -0.14],
            [-0.12, 0.28, 0.2, -0.22],
            [0.26, 0.28, 0.25, -0.22],
            [0.42, 0.18, 0.2, -0.12],
            [0.42, 0, 0, 0]
          ],
          [0, 0, 0],
          patches,
          { axis: 'z', ring: WIDE, shade: low(-0.25, 0.05, 0.86) }
        )
      ]
    ),
    part(
      'neck',
      'body',
      [0, 0.1, 0.26],
      [
        loft(
          [
            [-0.1, 0.19, 0.17, -0.16],
            [0.1, 0.17, 0.13, -0.14],
            [0.8, 0.14, 0.09, -0.12]
          ],
          [0, 0, 0],
          chart,
          { ring: WIDE, edge: 0.7 }
        )
      ],
      [0.08, 0, 0]
    ),
    part('head', 'neck', [0, 0.86, 0.02], [GIRAFFE], [-0.04, 0, 0]),
    ...pair(s => eye(GIRAFFE, s, 'head', [0.12, 0.09, 0.15], [0.045, 0.056])),
    // Two small lamps on its head: green, all is well
    part(
      'lamps',
      'head',
      [0, 0.14, -0.04],
      pair(s => [
        tube(
          [
            [s * 0.08, 0, 0, 0.026],
            [s * 0.1, 0.15, 0, 0.024]
          ],
          'rust'
        ),
        ball([0.062, 0.062, 0.062], [s * 0.1, 0.2, 0], 'fine')
      ]).flat()
    ),
    // Its ears, long enough to fan with
    ...pair((s, side) =>
      part(
        `wing${side}`,
        'head',
        [s * 0.17, 0.06, -0.09],
        [
          {
            form: 'leaf',
            edge: 0.6,
            thick: 0.045,
            outline: [
              [0, -0.05],
              [s * 0.18, -0.1],
              [s * 0.36, 0],
              [s * 0.17, 0.08],
              [0, 0.04]
            ],
            paint: (x, y) => (Math.abs(x) > 0.07 && Math.abs(x) < 0.27 && Math.abs(y + 0.01) < 0.035 ? 'white' : 'coat')
          }
        ]
      )
    ),
    ...LEGS.map(([k, s, f]) =>
      part(
        `leg${k}`,
        'body',
        [s * 0.17, -0.12, f > 0 ? 0.24 : -0.3],
        [stub(0.085, 0.54, (x, y) => (y < -0.45 ? 'rust' : y < -0.24 ? 'white' : 'coat'), 0.085)]
      )
    ),
    part(
      'tail',
      'body',
      [0, 0.06, -0.42],
      [
        tube(
          [
            [0, 0, 0.03, 0.03],
            [0, -0.08, -0.09, 0.025],
            [0, -0.32, -0.12, 0.045]
          ],
          (x, y) => (y < -0.22 ? 'rust' : 'coat')
        )
      ]
    )
  ]
}
