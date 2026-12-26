/* Two of the workshop hill. Dingbat wears a bell and rings it when there is news. Pandafk is away from the keyboard until the gaming PC is on: then its headset lights up. How they move: movers.js. */
import { ball, block, pair, part, tube } from './kit.js'
import { EIGHT, FOUR, WIDE, eye, loft, low, paints } from './shapes.js'

/* ---------- Alerts: Dingbat ---------- */

const pelt = (x, y, z) => {
  if (z > 0.18 && Math.hypot(x / 0.052, (y - 0.665) / 0.034) < 1) return 'line'
  if (z > 0.18 && Math.abs(y - 0.585 - x * x * 1.3) < 0.013 && Math.abs(x) < 0.16) return 'line'
  if (z > 0.18 && y < 0.585 && y > 0.585 - (0.03 - Math.abs(Math.abs(x) - 0.095)) * 2) return 'white'
  if (z > 0.12 && Math.hypot(x / 0.36, (y - 0.7) / 0.24) < 1) return 'sand'
  return y < 0.5 && y > 0.4 ? 'ruff' : y < 0.4 ? 'umber' : 'ruff'
}
const BAT = loft(
  [
    [0.12, 0, 0, 0],
    [0.12, 0.26, 0.2, -0.22],
    [0.38, 0.4, 0.31, -0.32],
    [0.48, 0.46, 0.36, -0.37],
    [0.84, 0.44, 0.32, -0.34],
    [1.0, 0.24, 0.14, -0.2],
    [1.0, 0, 0, 0]
  ],
  [0, 0, 0],
  pelt,
  { ring: WIDE, shade: low(0, 0.35, 0.86) }
)

export const dingbat = {
  id: 'dingbat',
  name: 'Dingbat',
  face: -0.25,
  middle: 0,
  shadow: [0.56, 0.44],
  room: 1.8,
  paints: paints({
    ruff: '#d98242',
    umber: '#6b4a4e',
    sand: '#f3cf9f',
    wing: '#574050',
    inner: '#e8a08c',
    gold: '#f5bd3a',
    brass: '#c98a1e'
  }),
  parts: [
    part('body', undefined, [0, 0, 0], [BAT]),
    part('head', 'body', [0, 0, 0], []),
    ...pair(s => eye(BAT, s, 'body', [0.17, 0.77, 0.33], [0.062, 0.078])),
    ...pair((s, side) =>
      part(
        `ear${side}`,
        'body',
        [s * 0.24, 0.92, -0.03],
        [
          loft(
            [
              [-0.08, 0.1, 0.05, -0.08],
              [0.14, 0.17, 0.05, -0.08],
              [0.34, 0.11, 0.02, -0.06],
              [0.46, 0, -0.02, -0.02]
            ],
            [0, 0, 0],
            (x, y, z) => (z > 0 && y > 0 && y < 0.36 && Math.abs(x) < 0.1 - Math.abs(y - 0.13) * 0.28 ? 'inner' : 'umber'),
            { ring: FOUR, edge: 0.7 }
          )
        ],
        [0, s * 0.2, -s * 0.34]
      )
    ),
    // Folded at its sides, open when it tries to fly
    ...pair((s, side) =>
      part(
        `wing${side}`,
        'body',
        [s * 0.4, 0.56, -0.06],
        [
          {
            form: 'leaf',
            edge: 0.6,
            thick: 0.045,
            outline: [
              [0, 0.1],
              [s * 0.16, 0.24],
              [s * 0.3, 0.08],
              [s * 0.27, -0.34],
              [s * 0.18, -0.2],
              [s * 0.1, -0.36],
              [s * 0.02, -0.18]
            ],
            paint: (x, y) => (Math.abs(Math.abs(x) - 0.16 + y * 0.05) < 0.014 || y > 0.13 ? 'umber' : 'wing')
          }
        ],
        [0, -s * 0.5, 0]
      )
    ),
    // The bell hangs from its collar and swings along
    part(
      'bell',
      'body',
      [0, 0.45, 0.37],
      [
        loft(
          [
            [-0.27, 0, 0, 0],
            [-0.27, 0.17, 0.17, -0.12],
            [-0.21, 0.13, 0.13, -0.09],
            [-0.08, 0.1, 0.1, -0.07],
            [0, 0.05, 0.05, -0.04],
            [0, 0, 0, 0]
          ],
          [0, 0, 0],
          (x, y, z) => (y < -0.22 ? 'brass' : x < -0.03 && x > -0.065 && y < -0.05 && z > 0 ? 'shine' : 'gold'),
          { ring: EIGHT, edge: 0.5 }
        ),
        ball([0.045, 0.045, 0.045], [0, -0.29, 0.02], 'line')
      ]
    ),
    ...pair((s, side) =>
      part(
        `leg${side}`,
        'body',
        [s * 0.16, 0.16, 0.04],
        [
          loft(
            [
              [-0.16, 0, 0, 0],
              [-0.16, 0.12, 0.2, -0.09],
              [-0.08, 0.08, 0.09, -0.08],
              [0.02, 0.07, 0.07, -0.07]
            ],
            [0, 0, 0],
            (x, y, z) => (z > 0.1 && (Math.abs(x) + 0.03) % 0.08 < 0.055 ? 'white' : 'umber'),
            { ring: FOUR, edge: 0.7 }
          )
        ],
        [0, s * 0.2, 0]
      )
    )
  ]
}

/* ---------- A gaming PC: Pandafk ---------- */

const fur = (x, y, z) => {
  const patch = Math.hypot((Math.abs(x) - 0.17 - (0.03 - y) * 0.25) / 0.105, (y - 0.02) / 0.13)
  if (z > 0.08 && patch < 1) return 'coal'
  if (z > 0.15 && Math.hypot(x / 0.05, (y + 0.1) / 0.034) < 1) return 'coal'
  return z > 0.15 && Math.abs(y + 0.18 - Math.abs(Math.abs(x) - 0.05) * 0.6) < 0.012 && Math.abs(x) < 0.1 ? 'line' : 'white'
}
const PANDA = loft(
  [
    [-0.31, 0, 0.03, 0.03],
    [-0.31, 0.26, 0.21, -0.19],
    [-0.14, 0.44, 0.32, -0.26],
    [0.14, 0.42, 0.29, -0.26],
    [0.32, 0.24, 0.13, -0.17],
    [0.32, 0, 0, 0]
  ],
  [0, 0, 0],
  fur,
  { ring: WIDE, shade: low(-0.4, -0.12, 0.86) }
)
/** The same shape twice: lit, and dark while the PC is off. Both are drawn, one fades into the other (`fold` in motion.js). */
const lamp = (points, on, off) => tube(points, on, { folded: { points, paint: off } })
const cup = s =>
  lamp(
    [
      [s * 0.4, 0, -0.02, 0.15],
      [s * 0.5, 0, -0.02, 0.15],
      [s * 0.54, 0, -0.02, 0.09]
    ],
    x => (Math.abs(x) > 0.545 ? 'glow' : Math.abs(x) > 0.47 && Math.abs(x) < 0.51 ? 'glow' : 'case'),
    x => (Math.abs(x) > 0.545 ? 'off' : Math.abs(x) > 0.47 && Math.abs(x) < 0.51 ? 'off' : 'case')
  )
const arm = s =>
  loft(
    [
      [-0.32, 0, 0, 0],
      [-0.32, 0.1, 0.1, -0.09],
      [-0.12, 0.12, 0.12, -0.11],
      [0.06, 0.08, 0.08, -0.08],
      [0.06, 0, 0, 0]
    ],
    [0, 0, 0],
    'coal',
    { ring: FOUR, edge: 0.6, turn: [-1.05, -s * 0.5, 0] }
  )

export const pandafk = {
  id: 'pandafk',
  name: 'Pandafk',
  face: -0.35,
  middle: 0,
  shadow: [0.54, 0.5],
  room: 1.8,
  paints: paints({ coal: '#33343f', case: '#4d5470', glow: '#3fe0c5', off: '#6d7389', pad: '#5b62d6', gold: '#f5bd3a' }),
  parts: [
    part(
      'body',
      undefined,
      [0, 0.12, 0],
      [
        loft(
          [
            [0, 0, 0, 0],
            [0, 0.34, 0.28, -0.3],
            [0.22, 0.42, 0.34, -0.36],
            [0.46, 0.34, 0.27, -0.29],
            [0.62, 0.24, 0.17, -0.2],
            [0.62, 0, 0, 0]
          ],
          [0, 0, 0],
          (x, y) => (y > 0.4 ? 'coal' : 'white'),
          { ring: WIDE, shade: low(-0.1, 0.25, 0.84) }
        )
      ]
    ),
    part('head', 'body', [0, 0.84, 0.05], [PANDA]),
    ...pair(s => eye(PANDA, s, 'head', [0.155, 0.03, 0.3], [0.055, 0.068])),
    ...pair((s, side) =>
      part(`ear${side}`, 'head', [s * 0.27, 0.3, -0.06], [ball([0.13, 0.12, 0.07], [0, 0, 0], 'coal')], [0, 0, -s * 0.3])
    ),
    part(
      'headset',
      'head',
      [0, 0, 0],
      [
        tube(
          [
            [0.45, 0.08, -0.02, 0.045],
            [0.37, 0.32, -0.02, 0.045],
            [0, 0.42, -0.02, 0.05],
            [-0.37, 0.32, -0.02, 0.045],
            [-0.45, 0.08, -0.02, 0.045]
          ],
          'case'
        ),
        cup(1),
        cup(-1),
        tube(
          [
            [0.45, -0.1, 0.04, 0.026],
            [0.36, -0.22, 0.22, 0.026],
            [0.2, -0.24, 0.35, 0.036]
          ],
          x => (x < 0.24 ? 'line' : 'case')
        )
      ]
    ),
    ...pair((s, side) => part(`arm${side}`, 'body', [s * 0.32, 0.46, 0.06], [arm(s)])),
    part(
      'pad',
      'body',
      [0, 0.3, 0.42],
      [
        block([0.17, 0.05, 0.09], [0, 0, 0], (x, y, z) => {
          if (y < 0.03) return 'pad'
          if (Math.hypot(x - 0.1, z) < 0.03) return 'gold'
          return (Math.abs(x + 0.1) < 0.012 && Math.abs(z) < 0.04) || (Math.abs(z) < 0.012 && Math.abs(x + 0.1) < 0.04) ? 'white' : 'pad'
        }),
        ...pair(s => block([0.05, 0.045, 0.1], [s * 0.18, -0.02, -0.05], 'pad', { turn: [0, s * 0.3, 0] }))
      ],
      [0.75, 0, 0]
    ),
    ...pair((s, side) =>
      part(
        `leg${side}`,
        'body',
        [s * 0.22, 0.02, 0.1],
        [
          loft(
            [
              [-0.14, 0, 0, 0],
              [-0.14, 0.14, 0.26, -0.14],
              [0, 0.13, 0.2, -0.14],
              [0.1, 0.08, 0.06, -0.08]
            ],
            [0, 0, 0],
            (x, y, z) => (z > 0.2 && Math.hypot(x, y + 0.075) < 0.045 ? 'off' : 'coal'),
            { ring: FOUR, edge: 0.6 }
          )
        ],
        [0, s * 0.25, 0]
      )
    ),
    part('tail', 'body', [0, 0.12, -0.35], [ball([0.1, 0.09, 0.08], [0, 0, -0.02], 'white')])
  ]
}
