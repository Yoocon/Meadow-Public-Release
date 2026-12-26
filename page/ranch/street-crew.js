/* Three of main street, each one showing its job. Truffind has an arrow for a nose and digs up downloads. Vacuphant is a vacuum cleaner with a plug for a tail.
 * Orchestrich carries a horn. The old films that Vacuphant sweeps up are parts of the model, too small to see until the trick `sweep` needs them. How they move: movers.js. */
import { ball, block, pair, part, tube } from './kit.js'
import { EIGHT, FOUR, LEGS, WIDE, eye, loft, low, octagon, paints, stub } from './shapes.js'

/* ---------- Finding downloads: Truffind ---------- */

const spotted = (x, y, z) =>
  Math.hypot(x - 0.2, y - 0.16, z + 0.12) < 0.2 ||
  Math.hypot(x + 0.26, y - 0.1, z - 0.12) < 0.15 ||
  Math.hypot(x + 0.12, y - 0.1, z + 0.46) < 0.15
    ? 'cocoa'
    : y < -0.17
      ? 'pale'
      : 'pink'
const PIG = loft(
  [
    [-0.24, 0, 0.02, 0.02],
    [-0.24, 0.26, 0.24, -0.2],
    [0.02, 0.36, 0.28, -0.24],
    [0.18, 0.31, 0.21, -0.22],
    [0.28, 0.19, 0.1, -0.17],
    [0.28, 0, 0, 0]
  ],
  [0, 0, 0],
  (x, y, z) =>
    z > 0 && y < -0.13 && Math.abs(y + 0.185 - x * x * 1.6) < 0.012 && Math.abs(x) < 0.17
      ? 'line'
      : x > 0.13 && y > 0.02
        ? 'cocoa'
        : 'pink',
  { axis: 'z', ring: WIDE, edge: 0.6 }
)
/** Its nose: an arrow that points down, as on a download button. */
const arrow = (x, y, z) => {
  if (z < 0.1) return 'rose'
  if (octagon(x, y / 0.82) > 0.145) return 'rose'
  if (Math.abs(x) < 0.026 && y < 0.085 && y > -0.03) return 'line'
  return y < 0.012 && y > -0.085 && Math.abs(x) < y + 0.088 ? 'line' : 'blush'
}

export const truffind = {
  id: 'truffind',
  name: 'Truffind',
  face: -0.45,
  middle: 0,
  shadow: [0.5, 0.7],
  paints: paints({ pink: '#eda59c', pale: '#f8d3c6', rose: '#d9807c', blush: '#f7bfb4', cocoa: '#8a5a48' }),
  parts: [
    part(
      'body',
      undefined,
      [0, 0.42, -0.14],
      [
        loft(
          [
            [-0.5, 0, 0, 0],
            [-0.5, 0.22, 0.17, -0.16],
            [-0.2, 0.36, 0.29, -0.26],
            [0.2, 0.36, 0.29, -0.26],
            [0.36, 0.26, 0.2, -0.18],
            [0.36, 0, 0, 0]
          ],
          [0, 0, 0],
          spotted,
          { axis: 'z', ring: WIDE, shade: low(-0.3, 0, 0.85) }
        )
      ]
    ),
    part('head', 'body', [0, 0.12, 0.42], [PIG]),
    ...pair(s => eye(PIG, s, 'head', [0.165, 0.075, 0.2], [0.05, 0.064])),
    part(
      'snout',
      'head',
      [0, -0.03, 0.24],
      [
        loft(
          [
            [0, 0.17, 0.14, -0.14],
            [0.13, 0.18, 0.15, -0.15],
            [0.13, 0, 0, 0]
          ],
          [0, 0, 0],
          arrow,
          { axis: 'z', ring: EIGHT, edge: 0.8 }
        )
      ]
    ),
    ...pair((s, side) =>
      part(
        `ear${side}`,
        'head',
        [s * 0.2, 0.22, 0],
        [
          {
            form: 'leaf',
            edge: 0.6,
            thick: 0.05,
            outline: [
              [-s * 0.08, 0],
              [s * 0.1, 0.05],
              [s * 0.24, -0.08],
              [s * 0.16, -0.24],
              [s * 0.02, -0.14]
            ],
            paint: x => (s > 0 ? 'cocoa' : Math.abs(x) > 0.1 ? 'rose' : 'pink')
          }
        ],
        [0.35, s * 0.35, s * 0.35]
      )
    ),
    ...LEGS.map(([k, s, f]) =>
      part(`leg${k}`, 'body', [s * 0.2, -0.2, f > 0 ? 0.2 : -0.3], [stub(0.1, 0.22, (x, y) => (y < -0.15 ? 'cocoa' : 'pink'), 0.1)])
    ),
    part(
      'tail',
      'body',
      [0, 0.08, -0.48],
      [
        tube(
          [
            [0, 0, 0.02, 0.04],
            [0.02, 0.06, -0.08, 0.042],
            [0.1, 0.15, -0.1, 0.04],
            [0, 0.22, -0.12, 0.038],
            [-0.09, 0.14, -0.13, 0.034],
            [0, 0.08, -0.17, 0.026]
          ],
          'rose'
        )
      ]
    )
  ]
}

/* ---------- Tidying up: Vacuphant ---------- */

/** What it has swept up so far shows through a window on each side. */
const canister = (x, y, z) => {
  if (z < 0.24 && z > -0.3 && Math.abs(x) > 0.3 && y > 0.36 && y < 0.92) {
    if (z > 0.2 || z < -0.26 || y < 0.4 || y > 0.88) return 'dark'
    return y < 0.56 + Math.sin(z * 17) * 0.035 ? 'dust' : 'sky'
  }
  if (z > 0.2 && Math.abs(y - 0.45 - x * x * 0.9) < 0.013 && Math.abs(x) > 0.13 && Math.abs(x) < 0.25) return 'line'
  if (y > 1.05) return 'mint'
  return y < 0.27 ? 'deep' : y < 0.31 ? 'dark' : 'mint'
}
const TANK = loft(
  [
    [0.14, 0, 0, 0],
    [0.14, 0.45, 0.36, -0.42],
    [0.3, 0.53, 0.44, -0.5],
    [0.92, 0.5, 0.42, -0.48],
    [1.1, 0.36, 0.28, -0.35],
    [1.18, 0.2, 0.12, -0.2],
    [1.18, 0, 0, 0]
  ],
  [0, 0, 0],
  canister,
  { ring: WIDE, shade: low(0.05, 0.4, 0.86) }
)
const reel = (x, y, z) => {
  const d = octagon(x, z)
  return d > 0.165
    ? 'steel'
    : [0, 1, 2, 3, 4].some(i => Math.hypot(x - Math.cos(i * 1.257) * 0.095, z - Math.sin(i * 1.257) * 0.095) < 0.04)
      ? 'dark'
      : 'coral'
}
const NONE = [0.001, 0.001, 0.001]
const film = (name, shape) => ({ ...part(name, undefined, [0, 0, 0], [shape]), size: NONE })
/** Where the hose turns, and how far from there its mouth lies on the grass. */
export const HOSE = { y: 0.6, z: 0.36, reach: 0.62 }

export const vacuphant = {
  id: 'vacuphant',
  name: 'Vacuphant',
  face: -0.95,
  middle: 0.05,
  shadow: [0.62, 0.62],
  room: 2.2,
  aside: -0.12,
  paints: paints({
    mint: '#7fc4a8',
    deep: '#4f9c84',
    dust: '#b9a58c',
    sky: '#cdeaf2',
    coral: '#ee6f52',
    rose: '#f2b6a6',
    hose: '#5d6278'
  }),
  parts: [
    part('body', undefined, [0, 0, 0], [TANK]),
    part('head', 'body', [0, 0, 0], []),
    ...pair(s => eye(TANK, s, 'body', [0.2, 0.8, 0.42], [0.07, 0.092])),
    ...pair((s, side) =>
      part(
        `ear${side}`,
        'body',
        [s * 0.44, 0.93, 0.12],
        [
          {
            form: 'leaf',
            edge: 0.6,
            thick: 0.05,
            outline: [
              [0, 0.08],
              [s * 0.2, 0.2],
              [s * 0.44, 0.1],
              [s * 0.46, -0.2],
              [s * 0.22, -0.42],
              [0, -0.16]
            ],
            paint: (x, y) => (Math.hypot((Math.abs(x) - 0.24) / 0.15, (y + 0.08) / 0.2) < 1 ? 'rose' : 'mint')
          }
        ],
        [0, s * 0.45, 0]
      )
    ),
    // It turns around its root at the face, so the mouth stays on the ground
    part(
      'trunk',
      'body',
      [0, HOSE.y, HOSE.z],
      [
        tube(
          [
            [0, 0.02, -0.02, 0.13],
            [0, 0, 0.14, 0.115],
            [0, -0.12, 0.3, 0.1],
            [0, -0.3, 0.38, 0.09],
            [0, -0.46, 0.48, 0.085]
          ],
          (x, y, z) => ((z - y * 0.8 + 1) % 0.1 < 0.045 ? 'hose' : 'steel')
        ),
        loft(
          [
            [-HOSE.y + 0.01, 0, 0, 0],
            [-HOSE.y + 0.01, 0.27, 0.14, -0.12],
            [-HOSE.y + 0.1, 0.23, 0.1, -0.1],
            [-HOSE.y + 0.17, 0.09, 0.03, -0.09]
          ],
          [0, 0, HOSE.reach],
          (x, y) => (y < -HOSE.y + 0.04 ? 'dark' : 'coral'),
          { ring: FOUR, edge: 0.8 }
        )
      ]
    ),
    ...LEGS.map(([k, s, f]) =>
      part(
        `leg${k}`,
        'body',
        [s * 0.29, 0.2, f > 0 ? 0.22 : -0.28],
        [stub(0.13, 0.2, (x, y, z) => (y < -0.1 && z > 0.1 && (Math.abs(x) + 0.03) % 0.1 < 0.07 ? 'white' : 'deep'), 0.13)]
      )
    ),
    // A cord with a plug
    part(
      'tail',
      'body',
      [0, 0.5, -0.47],
      [
        tube(
          [
            [0, 0, 0.04, 0.03],
            [0, 0.02, -0.12, 0.028],
            [0.03, 0.16, -0.2, 0.028],
            [0, 0.3, -0.2, 0.028]
          ],
          'dark'
        ),
        block([0.075, 0.07, 0.045], [0, 0.36, -0.2], 'white', { top: 1.15 }),
        ...pair(s => block([0.012, 0.045, 0.018], [s * 0.038, 0.47, -0.2], 'steel'))
      ]
    ),
    film(
      'filmA',
      loft(
        [
          [-0.05, 0.2, 0.2, -0.2],
          [0.05, 0.2, 0.2, -0.2],
          [0.05, 0, 0, 0]
        ],
        [0, 0.05, 0],
        reel,
        { ring: EIGHT, edge: 0.9 }
      )
    ),
    film(
      'filmB',
      block([0.17, 0.05, 0.11], [0, 0.05, 0], (x, y, z) => (y > 0.04 && Math.abs(x) < 0.12 && Math.abs(z) < 0.065 ? 'white' : 'dark'))
    ),
    film(
      'filmC',
      loft(
        [
          [-0.2, 0.075, 0.05, 0.02],
          [-0.07, 0.075, 0.01, -0.02],
          [0.07, 0.075, 0.06, 0.03],
          [0.2, 0.075, 0.01, -0.02]
        ],
        [0, 0.03, 0],
        (x, y, z) => (Math.abs(x) > 0.055 || (z + 1) % 0.1 < 0.025 ? 'dark' : 'sky'),
        { axis: 'z', ring: FOUR, edge: 0.8 }
      )
    )
  ]
}

/* ---------- Music: Orchestrich ---------- */

const plumes = (x, y, z) => {
  if (Math.abs(x) > 0.3 && y < 0.02 - (z + 0.3) * 0.25) return y < -0.13 ? 'white' : 'night'
  return y < -0.24 ? 'fluff' : 'night'
}
const BIRD = loft(
  [
    [-0.17, 0, 0.01, 0.01],
    [-0.17, 0.12, 0.13, -0.1],
    [0.02, 0.18, 0.16, -0.12],
    [0.16, 0.13, 0.08, -0.1],
    [0.16, 0, 0, 0]
  ],
  [0, 0, 0],
  (x, y, z) => (z < -0.02 && y > 0.06 ? 'fluff' : 'skin'),
  { axis: 'z', ring: WIDE, edge: 0.6 }
)

export const orchestrich = {
  id: 'orchestrich',
  name: 'Orchestrich',
  face: -0.7,
  middle: -0.05,
  shadow: [0.46, 0.66],
  room: 2.05,
  paints: paints({ night: '#4b3f63', fluff: '#c9bcd8', skin: '#f0b9a0', gold: '#f2b632', brass: '#c98a1e', beak: '#ee8b46' }),
  parts: [
    part(
      'body',
      undefined,
      [0, 0.78, -0.06],
      [
        loft(
          [
            [-0.46, 0, 0, 0],
            [-0.46, 0.17, 0.16, -0.1],
            [-0.16, 0.38, 0.28, -0.28],
            [0.18, 0.36, 0.27, -0.3],
            [0.4, 0.17, 0.2, -0.12],
            [0.4, 0, 0, 0]
          ],
          [0, 0, 0],
          plumes,
          { axis: 'z', ring: WIDE, shade: low(-0.35, 0, 0.86) }
        )
      ]
    ),
    part(
      'neck',
      'body',
      [0, 0.12, 0.3],
      [
        loft(
          [
            [-0.08, 0.13, 0.12, -0.12],
            [0.08, 0.085, 0.1, -0.06],
            [0.34, 0.07, 0.09, -0.05],
            [0.6, 0.075, 0.1, -0.05]
          ],
          [0, 0, 0],
          (x, y) => (y < 0.05 ? 'fluff' : 'skin'),
          { ring: EIGHT, edge: 0.6 }
        )
      ]
    ),
    part(
      'head',
      'neck',
      [0, 0.64, 0.05],
      [
        BIRD,
        loft(
          [
            [0.12, 0.09, 0.05, -0.07],
            [0.24, 0.085, 0, -0.06],
            [0.33, 0.045, -0.03, -0.05]
          ],
          [0, 0, 0],
          (x, y) => (Math.abs(y + 0.034) < 0.008 ? 'line' : 'beak'),
          { axis: 'z', ring: FOUR, edge: 0.7 }
        )
      ]
    ),
    ...pair(s => eye(BIRD, s, 'head', [0.1, 0.055, 0.09], [0.045, 0.058])),
    part(
      'crest',
      'head',
      [0, 0.13, -0.06],
      [-0.5, 0, 0.5].map(a =>
        loft(
          [
            [-0.03, 0.035, 0.03, -0.03],
            [0.1, 0.05, 0.03, -0.03],
            [0.22 - Math.abs(a) * 0.08, 0, 0, 0]
          ],
          [a * 0.09, 0, 0],
          'night',
          { ring: FOUR, edge: 0.7, turn: [-0.25, 0, -a] }
        )
      )
    ),
    // The horn: it opens to the back and up
    part(
      'tail',
      'body',
      [0, 0.14, -0.36],
      [
        loft(
          [
            [-0.08, 0.05, 0.05, -0.05],
            [0.2, 0.07, 0.07, -0.07],
            [0.42, 0.15, 0.15, -0.15],
            [0.56, 0.33, 0.33, -0.33],
            [0.5, 0, 0, 0]
          ],
          [0, 0, 0],
          (x, y, z) => {
            const d = octagon(x, y)
            return z > 0.5 - 0.02 && d < 0.27 ? (d < 0.12 ? 'dark' : 'brass') : z > 0.53 ? 'cream' : (z + 1) % 0.2 < 0.03 ? 'brass' : 'gold'
          },
          { axis: 'z', ring: EIGHT, edge: 0.7, turn: [-0.62, Math.PI, 0] }
        )
      ]
    ),
    ...pair((s, side) =>
      part(
        `leg${side}`,
        'body',
        [s * 0.17, -0.22, 0],
        [
          loft(
            [
              [-0.5, 0.045, 0.045, -0.045],
              [-0.26, 0.045, 0.05, -0.04],
              [-0.06, 0.09, 0.1, -0.09],
              [0.06, 0.1, 0.1, -0.1]
            ],
            [0, 0, 0],
            'skin',
            { ring: FOUR, edge: 0.6 }
          ),
          loft(
            [
              [-0.56, 0, 0, 0],
              [-0.56, 0.1, 0.2, -0.08],
              [-0.47, 0.05, 0.06, -0.06]
            ],
            [0, 0, 0],
            (x, y, z) => (z > 0.13 ? 'white' : 'beak'),
            { ring: FOUR, edge: 0.7 }
          )
        ],
        [0, s * 0.12, 0]
      )
    )
  ]
}
