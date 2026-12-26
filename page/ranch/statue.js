/* Page watch: a gargoyle, a statue whose eyes light up. How it moves: movers.js. */
import { pair, part, block, DARK, INKS } from './kit.js'
import { FOUR, WIDE, hue, loft, low } from './shapes.js'

const LINE = { colors: [DARK], line: DARK }

const lips = (x, y) => Math.abs(y + 0.185 - x * x * 1.1 - Math.max(0, x) * 0.12) < 0.014 && Math.abs(x) < 0.21
const fang = (x, y) => y > -0.175 && y < -0.175 + (0.035 - Math.abs(x - 0.095)) * 2.1
const stone = (x, y, z) => {
  if (z > 0.1 && lips(x, y)) return 'line'
  if (z > 0.1 && fang(x, y)) return 'white'
  if (y > 0.235 + Math.sin(x * 19) * 0.03 + Math.max(0, x) * 0.42) return 'moss'
  return z > 0.1 && y < -0.075 && Math.abs(x) < 0.3 ? 'pale' : 'stone'
}
const HEAD = loft(
  [
    [-0.3, 0, 0.05, 0.05],
    [-0.3, 0.26, 0.24, -0.18],
    [-0.12, 0.47, 0.33, -0.25],
    [0.18, 0.46, 0.3, -0.25],
    [0.34, 0.28, 0.16, -0.18],
    [0.35, 0, 0, 0]
  ],
  [0, 0, 0],
  stone,
  { ring: WIDE, shade: low(-0.4, -0.1, 0.85) }
)
/** Lit from inside: gold around a dark, tall pupil. */
const lamp = s => (x, y) => {
  if (Math.hypot(x / 0.15, y / 0.165) > 0.86) return 'line'
  if (Math.hypot(x + 0.045, y - 0.055) < 0.03) return 'shine'
  if (Math.hypot((x + s * 0.01) / 0.052, (y - 0.01) / 0.08) < 1) return 'ink'
  return Math.hypot(x / 0.1, (y - 0.01) / 0.115) < 1 ? 'light' : 'amber'
}

export const gawkoyle = {
  id: 'gawkoyle',
  name: 'Gawkoyle',
  face: -0.35,
  middle: 0,
  shadow: [0.68, 0.52],
  paints: {
    stone: hue('#98a1b8'),
    rock: hue('#6f7893'),
    pale: hue('#ccd2de'),
    moss: hue('#7fb65a'),
    white: hue('#f6f4ee'),
    line: LINE,
    ink: hue('#20212e'),
    shine: hue('#ffffff'),
    amber: hue('#ffc63a'),
    light: hue('#ffe48a'),
    navy: INKS.navy
  },
  parts: [
    part(
      'ledge',
      undefined,
      [0, 0.13, 0],
      [
        block(
          [0.52, 0.13, 0.4],
          [0, 0, 0],
          (x, y, z) =>
            y > 0.09
              ? 'pale'
              : z > 0.3 && Math.abs(y - x * 0.4 + 0.1) < 0.018 && x > 0.1 && x < 0.34
                ? 'line'
                : x < -0.3 && y > 0.03 + Math.sin(x * 23) * 0.03
                  ? 'moss'
                  : 'rock',
          { top: 0.92 }
        )
      ]
    ),
    part(
      'body',
      undefined,
      [0, 0.26, 0],
      [
        loft(
          [
            [0, 0.34, 0.28, -0.28],
            [0.18, 0.38, 0.3, -0.3],
            [0.5, 0.24, 0.18, -0.2],
            [0.5, 0, 0, 0]
          ],
          [0, 0, 0],
          (x, y, z) => (z > 0.12 && Math.abs(x) < 0.17 ? 'pale' : 'stone'),
          { ring: WIDE, shade: low(-0.05, 0.25, 0.8) }
        )
      ]
    ),
    part('head', 'body', [0, 0.74, 0.1], [HEAD]),
    ...pair((s, side) =>
      part(
        `eye${side}`,
        'head',
        [0, 0, 0],
        [{ form: 'ball', size: [0.15, 0.165, 0.02], at: [s * 0.185, 0.055, 0.29], host: HEAD, paint: lamp(s) }]
      )
    ),
    ...pair((s, side) =>
      part(
        `horn${side}`,
        'head',
        [s * 0.27, 0.25, -0.02],
        [
          loft(
            [
              [-0.06, 0.09, 0.08, -0.08],
              [0.12, 0.06, 0.05, -0.05],
              [0.3, 0, -0.02, -0.02]
            ],
            [0, 0, 0],
            (x, y) => (y > 0.1 ? 'white' : 'pale'),
            { ring: FOUR, edge: 0.7 }
          )
        ],
        [0, 0, -s * 0.35]
      )
    ),
    ...pair((s, side) =>
      part(
        `ear${side}`,
        'head',
        [s * 0.43, 0.03, -0.03],
        [
          {
            form: 'leaf',
            edge: 0.6,
            thick: 0.05,
            outline: [
              [0, -0.1],
              [s * 0.27, 0.12],
              [0, 0.1]
            ],
            paint: 'rock'
          }
        ]
      )
    ),
    ...pair((s, side) =>
      part(
        `wing${side}`,
        'body',
        [s * 0.24, 0.46, -0.16],
        [
          loft(
            [
              [-0.52, 0, -0.06, -0.06],
              [-0.2, 0.09, 0.09, -0.15],
              [0.1, 0.11, 0.06, -0.17],
              [0.3, 0.02, -0.06, -0.12]
            ],
            [0, 0, 0],
            (x, y, z) => (Math.abs(z + 0.03 + y * 0.12) < 0.02 && y < 0.1 ? 'stone' : 'rock'),
            { ring: FOUR, edge: 0.8 }
          )
        ],
        [0.12, s * 0.35, s * 0.2]
      )
    ),
    ...pair((s, side) =>
      part(
        `leg${side}`,
        'body',
        [s * 0.24, 0.08, 0.2],
        [
          loft(
            [
              [-0.08, 0.14, 0.2, -0.12],
              [0.1, 0.12, 0.1, -0.12],
              [0.16, 0, 0, 0]
            ],
            [0, 0, 0],
            (x, y, z) => (z > 0.1 && y < 0 && Math.abs(x) % 0.09 < 0.062 ? 'white' : 'stone'),
            { ring: FOUR, edge: 0.7 }
          )
        ],
        [0, s * 0.2, 0]
      )
    ),
    part(
      'tail',
      'body',
      [0.16, 0.08, -0.22],
      [
        loft(
          [
            [0, 0.08, 0.08, -0.08],
            [0.3, 0.06, 0.05, -0.05],
            [0.5, 0.05, 0.1, 0.02],
            [0.52, 0.12, 0.15, -0.03],
            [0.7, 0, 0.18, 0.18]
          ],
          [0, 0, 0],
          (x, y, z) => (z > 0.5 ? 'rock' : 'stone'),
          { axis: 'z', ring: FOUR, edge: 0.7, turn: [0, Math.PI / 2, 0] }
        )
      ],
      [0, 0.35, 0]
    )
  ]
}
