/* Creatures designed for this ranch, one for each kind of app.
 * Not overly cute: small plain eyes, most of them a little odd, tired or grumpy. */
import { pair, decal, fade, ball, tube, drum, block, leaf, part, side } from './kit.js'
import { make, four, eyes, mouth } from './designs.js'
import { gawkoyle } from './statue.js'

/* 1. The server */
const OX = { at: [0, 0, 0], size: [0.27, 0.25, 0.28] }
const rack = (x, y, z) => {
  if (Math.abs(x) < 0.37 || Math.abs(z) > 0.5) return 'navy'
  const row = Math.abs(y) - 0.17
  if (Math.abs(row) > 0.125) return 'dark'
  const v = row
  if (Math.hypot(z - 0.36, v) < 0.045) return y > 0 ? 'red' : 'yellow'
  if (Math.hypot(z - 0.22, v) < 0.035) return 'green'
  return Math.abs(v) < 0.025 && z > -0.4 && z < 0.08 ? 'line' : 'gray'
}
const rackox = make('rackox', 'Rackox', { face: -0.9, middle: 0.06, shadow: [0.56, 0.95] }, [
  part(
    'body',
    null,
    [0, 0.72, -0.12],
    [
      block([0.41, 0.36, 0.6], [0, 0, 0], rack, { top: 0.94 }),
      ball([0.36, 0.3, 0.3], [0, -0.02, 0.5], 'navy'),
      ball([0.36, 0.3, 0.24], [0, -0.04, -0.5], 'navy')
    ]
  ),
  part(
    'head',
    'body',
    [0, -0.1, 0.84],
    [
      ball(OX.size, OX.at, 'gray'),
      ball([0.19, 0.13, 0.13], [0, -0.11, 0.2], (x, y, z) =>
        z > 0.05 && Math.hypot(Math.abs(x) - 0.07, y - 0.03) < 0.025 ? 'line' : 'white'
      )
    ]
  ),
  ...eyes(OX, 0.62, 0.22, 0.05, 'tired'),
  ...pair((s, k) =>
    part(
      `horn${k}`,
      'head',
      [s * 0.18, 0.16, -0.04],
      [
        tube(
          [
            [0, 0, 0, 0.07],
            [s * 0.17, 0.05, 0.02, 0.055],
            [s * 0.24, 0.24, 0.05, 0.012]
          ],
          'cream'
        )
      ]
    )
  ),
  ...pair((s, k) => part(`ear${k}`, 'head', [s * 0.24, 0.05, -0.08], [ball([0.11, 0.05, 0.05], [s * 0.05, -0.02, 0], 'gray')])),
  ...four(0.25, 0.4, -0.42, (k, x, z) =>
    part(
      `leg${k}`,
      'body',
      [x, -0.28, z],
      [
        tube(
          [
            [0, 0, 0, 0.14],
            [0, -0.3, 0, 0.12]
          ],
          (_, y) => (y < -0.24 ? 'line' : 'navy')
        )
      ]
    )
  ),
  part(
    'tail',
    'body',
    [0, 0.1, -0.7],
    [
      tube(
        [
          [0, 0, 0, 0.03],
          [0, -0.1, -0.12, 0.025],
          [0, -0.32, -0.14, 0.05]
        ],
        (_, y) => (y < -0.22 ? 'line' : 'navy')
      )
    ]
  )
])

/* 2. Drive box */
const SNAIL = { at: [0, 0, 0], size: [0.18, 0.17, 0.18] }
const plattersnail = make('plattersnail', 'Plattersnail', { face: -0.9, middle: 0.05, shadow: [0.5, 0.9] }, [
  part(
    'body',
    null,
    [0, 0.1, 0],
    [
      tube(
        [
          [0, 0.12, 0.62, 0.17, 0.15],
          [0, 0.0, 0.4, 0.26, 0.11],
          [0, 0, -0.35, 0.29, 0.1],
          [0, -0.05, -0.8, 0.05, 0.04]
        ],
        (x, y) => (y < -0.03 ? 'white' : 'cream')
      )
    ]
  ),
  part(
    'head',
    'body',
    [0, 0.3, 0.68],
    [
      tube(
        [
          [0, -0.2, -0.04, 0.15],
          [0, 0, 0, 0.14]
        ],
        'cream'
      ),
      ball(SNAIL.size, SNAIL.at, 'cream'),
      mouth(SNAIL, -0.35, 0.07, 'line', 6)
    ]
  ),
  ...pair((s, k) =>
    part(
      `eye${k}`,
      'head',
      [s * 0.09, 0.1, 0.02],
      [
        tube(
          [
            [0, 0, 0, 0.035],
            [s * 0.07, 0.24, 0.04, 0.03]
          ],
          'cream'
        ),
        ball(
          [0.085, 0.085, 0.085],
          [s * 0.08, 0.3, 0.05],
          (x, y, z) =>
            z > 0 && y > 0.02 - x * s * 0.6 && y < 0.05 - x * s * 0.6
              ? 'line'
              : z > 0 && y > 0.04 - x * s * 0.6
                ? 'cream'
                : z > 0 && Math.hypot(x, y + 0.01) < 0.045
                  ? 'line'
                  : 'white',
          { sides: 8 }
        )
      ]
    )
  ),
  part(
    'shell',
    'body',
    [0, 0.1, -0.14],
    [
      [0.52, 'gray'],
      [0.5, 'white'],
      [0.45, 'gray'],
      [0.38, 'white']
    ].flatMap(([r, c], i) => [
      drum(
        r,
        0.062,
        [0, 0.08 + i * 0.185, 0],
        (x, y, z) =>
          c === 'gray' && Math.abs(y) < 0.05 && Math.hypot(x, z) > r * 0.9 && Math.abs(Math.atan2(x, z) - 1.2) < 0.09
            ? 'green'
            : i === 3 && y > 0.05 && Math.hypot(x, z) < 0.12
              ? 'navy'
              : c,
        { sides: 12 }
      ),
      ...(i < 3 ? [drum(r * 0.6, 0.04, [0, 0.172 + i * 0.185, 0], 'dark', { sides: 8 })] : [])
    ]),
    [-0.1, 0, 0.06]
  )
])

/* 3. MySpeed */
const MITE = { at: [0, 0, 0], size: [0.19, 0.15, 0.17] }
const dashmite = make('dashmite', 'Dashmite', { face: -0.65, middle: -0.02, shadow: [0.62, 0.72] }, [
  part(
    'body',
    null,
    [0, 0.5, -0.05],
    [ball([0.24, 0.14, 0.45], [0, 0, 0], (x, y) => (y < -0.04 ? 'white' : Math.abs(x) < 0.03 ? 'sky' : 'blue'))]
  ),
  part('head', 'body', [0, 0.03, 0.5], [ball(MITE.size, MITE.at, 'white')]),
  ...eyes(MITE, 0.6, 0.15, 0.05),
  ...pair((s, k) =>
    part(
      `feeler${k}`,
      'head',
      [s * 0.07, 0.12, 0.04],
      [
        tube(
          [
            [0, 0, 0, 0.018],
            [s * 0.05, 0.16, -0.04, 0.016],
            [s * 0.12, 0.24, -0.2, 0.014]
          ],
          'line'
        )
      ]
    )
  ),
  ...pair((s, k) =>
    [0.24, 0, -0.24].map((z, i) =>
      part(
        `leg${'FMB'[i]}${k}`,
        'body',
        [s * 0.17, 0, z],
        [
          tube(
            [
              [0, 0, 0, 0.032],
              [s * 0.26, 0.17, z * 0.7, 0.028],
              [s * 0.46, -0.48, z * 1.7, 0.022]
            ],
            'line'
          )
        ]
      )
    )
  ).flat(),
  part(
    'tail',
    'body',
    [0, 0.05, -0.4],
    [
      leaf(
        [
          [-0.09, 0],
          [-0.44, 0.16],
          [-0.42, 0.42],
          [-0.22, 0.6],
          [0, 0.66],
          [0.22, 0.6],
          [0.42, 0.42],
          [0.44, 0.16],
          [0.09, 0]
        ],
        [0, 0, 0],
        (x, y) => {
          const [r, a] = [Math.hypot(x, y), Math.atan2(x, y)]
          if (Math.abs(a - 0.75) < 0.022 / Math.max(r, 0.05) && r < 0.5) return 'red'
          if (r < 0.1) return 'red'
          if (r > 0.44 && r < 0.56 && Math.abs(a / 0.375 - Math.round(a / 0.375)) < 0.05) return 'line'
          return r > 0.57 ? (a > 0.6 ? 'red' : 'blue') : 'white'
        }
      )
    ],
    [-0.35, 0, 0]
  )
])

/* 5. Vaultwarden */
const DILLO = { at: [0, 0, 0], size: [0.21, 0.19, 0.25] }
const padillo = make('padillo', 'Padillo', { face: -0.95, middle: 0.08, shadow: [0.52, 0.8] }, [
  part(
    'body',
    null,
    [0, 0.5, -0.08],
    [
      ball(
        [0.44, 0.38, 0.55],
        [0, 0, 0],
        (x, y, z) => {
          if (y < -0.2) return 'cream'
          if (Math.abs(x) > 0.2 && (Math.hypot(y - 0.05, z) < 0.075 || (Math.abs(z) < 0.035 + (0.05 - y) * 0.12 && y < 0.05 && y > -0.14)))
            return 'line'
          return [-0.36, -0.2, 0.2, 0.36].some(a => Math.abs(z - a) < 0.016) ? 'bark' : 'yellow'
        },
        { box: 2.5 }
      )
    ]
  ),
  part(
    'tail',
    'body',
    [0, 0.12, -0.42],
    [
      tube(
        [
          [0, 0, 0, 0.1],
          [0, 0.42, 0.0, 0.09],
          [0, 0.72, 0.16, 0.085],
          [0, 0.8, 0.42, 0.085],
          [0, 0.72, 0.68, 0.085],
          [0, 0.42, 0.82, 0.08],
          [0, 0.22, 0.82, 0.075]
        ],
        'gray'
      )
    ]
  ),
  part(
    'head',
    'body',
    [0, -0.12, 0.62],
    [
      ball(DILLO.size, DILLO.at, 'cream'),
      tube(
        [
          [0, -0.03, 0.14, 0.12],
          [0, -0.07, 0.36, 0.05]
        ],
        (x, y, z) => (z > 0.34 ? 'line' : 'cream')
      ),
      ball([0.2, 0.14, 0.18], [0, 0.1, -0.06], 'yellow')
    ]
  ),
  ...eyes(DILLO, 0.62, 0.12, 0.05, 'cross'),
  ...pair((s, k) =>
    part(
      `ear${k}`,
      'head',
      [s * 0.13, 0.17, -0.06],
      [
        leaf(
          side(
            [
              [-0.05, 0],
              [0.01, 0.2],
              [0.09, 0.02]
            ],
            s
          ),
          [0, 0, 0],
          'cream'
        )
      ]
    )
  ),
  ...four(0.27, 0.34, -0.36, (k, x, z) =>
    part(
      `leg${k}`,
      'body',
      [x, -0.28, z],
      [
        tube(
          [
            [0, 0.02, 0, 0.12],
            [0, -0.13, 0.03, 0.1]
          ],
          (_, y) => (y < -0.12 ? 'line' : 'cream')
        )
      ]
    )
  )
])

/* 6. Firefly III */
const FLY = { at: [0, 0, 0], size: [0.24, 0.22, 0.21] }
const coin = (x, y, z) => {
  const r = Math.hypot(x, z)
  if (Math.abs(y) < 0.06) return 'bark'
  if (r > 0.27 && r < 0.3) return 'bark'
  return (Math.abs(z) < 0.028 && Math.abs(x) < 0.19) || (Math.abs(Math.abs(x) - 0.06) < 0.024 && Math.abs(z) < 0.13)
    ? 'bark'
    : r < 0.27
      ? 'cream'
      : 'yellow'
}
const pinchfly = make('pinchfly', 'Pinchfly', { face: -1.05, middle: -0.05, shadow: [0.4, 0.8] }, [
  part('body', null, [0, 0.56, 0.1], [ball([0.2, 0.19, 0.32], [0, 0, 0], 'navy')]),
  part('head', 'body', [0, 0.06, 0.42], [ball(FLY.size, FLY.at, 'red'), mouth(FLY, -0.35, 0.09)]),
  ...eyes(FLY, 0.55, 0.12, 0.06, 'tired'),
  ...pair((s, k) =>
    part(
      `feeler${k}`,
      'head',
      [s * 0.08, 0.18, 0.04],
      [
        tube(
          [
            [0, 0, 0, 0.02],
            [s * 0.05, 0.16, 0.08, 0.018],
            [s * 0.12, 0.2, 0.2, 0.016]
          ],
          'line'
        )
      ]
    )
  ),
  part('coin', 'body', [0, 0, -0.54], [{ ...drum(0.37, 0.07, [0, 0, 0], coin, { sides: 12 }), turn: [0, 0, Math.PI / 2] }]),
  ...pair((s, k) =>
    part(
      `wing${k}`,
      'body',
      [s * 0.07, 0.15, 0.04],
      [
        leaf(
          [
            [-0.03, 0],
            [-0.2, 0.34],
            [-0.12, 0.56],
            [0.1, 0.52],
            [0.13, 0.26],
            [0.04, 0]
          ],
          [0, 0, 0],
          (x, y, d) => (d > 0.88 ? 'gray' : 'white'),
          { thick: 0.02 }
        )
      ],
      [-0.35, s * 1.15, -s * 0.3]
    )
  ),
  ...pair((s, k) =>
    [0.18, 0, -0.16].map((z, i) =>
      part(
        `leg${'FMB'[i]}${k}`,
        'body',
        [s * 0.12, -0.1, z],
        [
          tube(
            [
              [0, 0, 0, 0.03],
              [s * 0.15, -0.12, z * 0.3, 0.026],
              [s * 0.2, -0.43, z * 0.6, 0.022]
            ],
            'line'
          )
        ]
      )
    )
  ).flat()
])

/* 7. Karakeep */
const RAT = { at: [0, 0, 0], size: [0.24, 0.22, 0.25] }
const hoardle = make('hoardle', 'Hoardle', { face: -0.85, middle: 0, shadow: [0.5, 0.78] }, [
  part('body', null, [0, 0.36, 0], [ball([0.31, 0.28, 0.42], [0, 0, 0], (x, y) => (y < -0.12 ? 'cream' : 'brown'))]),
  part(
    'head',
    'body',
    [0, 0.1, 0.48],
    [
      ball(RAT.size, RAT.at, 'brown'),
      tube(
        [
          [0, -0.04, 0.14, 0.14],
          [0, -0.06, 0.32, 0.055]
        ],
        (x, y, z) => (z > 0.31 ? 'line' : 'cream')
      ),
      block([0.05, 0.05, 0.015], [0, -0.17, 0.27], 'white')
    ]
  ),
  ...eyes(RAT, 0.7, 0.22, 0.045),
  ...pair((s, k) =>
    part(
      `ear${k}`,
      'head',
      [s * 0.17, 0.17, -0.06],
      [
        {
          ...drum(0.14, 0.025, [s * 0.04, 0.08, 0], (x, y, z) => (y > 0.02 && Math.hypot(x, z) < 0.1 ? 'rose' : 'brown'), { sides: 8 }),
          turn: [Math.PI / 2, 0, 0]
        }
      ],
      [0, s * 0.3, 0]
    )
  ),
  part(
    'bundle',
    'body',
    [0, 0.26, -0.2],
    [
      ball(
        [0.5, 0.48, 0.46],
        [0, 0.32, -0.02],
        (x, y, z) => {
          const [u, v] = [Math.atan2(x, z) * 1.6, y * 4]
          const [i, j] = [Math.floor(u), Math.floor(v + (Math.floor(u) % 2) * 0.5)]
          const edge = Math.min(u - i, 1 - u + i) < 0.05 || Math.min(v + (i % 2) * 0.5 - j, 1 - v - (i % 2) * 0.5 + j) < 0.05
          return edge ? 'gray' : ['white', 'cream', 'blue', 'white', 'rose', 'white', 'yellow'][(((i * 3 + j * 5) % 7) + 7) % 7]
        },
        { box: 2.4 }
      ),
      ...[
        [0.22, 0.74, 0.1, 0.3],
        [-0.2, 0.76, -0.05, -0.35],
        [0.02, 0.8, -0.2, 0.1]
      ].map(([x, y, z, a], i) =>
        leaf(
          [
            [-0.11, -0.1],
            [-0.11, 0.16],
            [0.11, 0.16],
            [0.11, -0.1]
          ],
          [x, y, z],
          (u, v) => (Math.abs(Math.abs(v - 0.04) - 0.04) < 0.012 && Math.abs(u) < 0.07 ? 'line' : ['white', 'sky', 'cream'][i]),
          { turn: [-0.2, a, a], thick: 0.012 }
        )
      )
    ]
  ),
  ...four(0.2, 0.26, -0.24, (k, x, z) =>
    part(
      `leg${k}`,
      'body',
      [x, -0.2, z],
      [
        tube(
          [
            [0, 0.02, 0, 0.09],
            [0, -0.1, 0.05, 0.07]
          ],
          (_, y) => (y < -0.08 ? 'rose' : 'brown')
        )
      ]
    )
  ),
  part(
    'tail',
    'body',
    [0, -0.12, -0.38],
    [
      tube(
        [
          [0, 0, 0, 0.05],
          [0.1, -0.12, -0.2, 0.035],
          [0.3, -0.16, -0.3, 0.026],
          [0.44, -0.1, -0.2, 0.015]
        ],
        'rose'
      )
    ]
  )
])

/* 8. Boox notes */
const SLUG = { at: [0, 0, 0], size: [0.23, 0.21, 0.22] }
const nibslug = make('nibslug', 'Nibslug', { face: -0.95, middle: 0.0, shadow: [0.45, 0.85] }, [
  part(
    'body',
    null,
    [0, 0.14, 0],
    [
      tube(
        [
          [0, 0.24, 0.5, 0.2, 0.18],
          [0, 0.08, 0.32, 0.27, 0.19],
          [0, 0.04, -0.1, 0.29, 0.18],
          [0, 0.0, -0.45, 0.19, 0.13],
          [0, 0.04, -0.62, 0.1, 0.09]
        ],
        (x, y) => (y < -0.03 ? 'gray' : 'navy')
      )
    ]
  ),
  part('head', 'body', [0, 0.42, 0.52], [ball(SLUG.size, SLUG.at, 'navy'), mouth(SLUG, -0.28, 0.09, 'white', -3)]),
  ...pair((s, k) =>
    part(
      `eye${k}`,
      'head',
      [s * 0.1, 0.14, 0.03],
      [
        tube(
          [
            [0, 0, 0, 0.04],
            [s * 0.07, 0.26, 0.03, 0.03]
          ],
          'navy'
        ),
        ball(
          [0.085, 0.085, 0.085],
          [s * 0.08, 0.32, 0.04],
          (x, y, z) => (z > 0 && Math.hypot(x, y) < 0.036 ? 'line' : y > 0.03 ? 'navy' : 'cream'),
          { sides: 8 }
        )
      ]
    )
  ),
  part(
    'tail',
    'body',
    [0, 0.04, -0.6],
    [
      leaf(
        [
          [-0.09, -0.06],
          [-0.17, 0.2],
          [-0.1, 0.44],
          [0, 0.72],
          [0.1, 0.44],
          [0.17, 0.2],
          [0.09, -0.06]
        ],
        [0, 0, 0],
        (x, y) =>
          Math.hypot(x, y - 0.2) < 0.04 || (Math.abs(x) < 0.012 && y > 0.2) ? 'line' : y > 0.58 ? 'blue' : y < 0.02 ? 'yellow' : 'stone',
        { thick: 0.07 }
      )
    ],
    [-0.85, 0, 0]
  ),
  part(
    'ink',
    'body',
    [0, -0.12, -0.3],
    [
      tube(
        [
          [0, 0, -0.2, 0.06, 0.02],
          [0.12, 0, -0.36, 0.05, 0.02],
          [-0.1, 0, -0.5, 0.045, 0.02],
          [0.08, 0, -0.62, 0.035, 0.015]
        ],
        'blue'
      )
    ]
  )
])

/* 9. Wiki */
const SLOTH = { at: [0, 0, 0], size: [0.3, 0.26, 0.24] }
const slowtome = make('slowtome', 'Slowtome', { face: -0.35, middle: 0, shadow: [0.75, 0.35] }, [
  part(
    'perch',
    null,
    [0, 0, -0.04],
    [
      tube(
        [
          [-0.74, 1.56, 0, 0.055],
          [0.74, 1.56, 0, 0.055]
        ],
        'bark'
      ),
      ...pair(s =>
        tube(
          [
            [s * 0.64, 0, 0, 0.06],
            [s * 0.64, 1.6, 0, 0.05]
          ],
          'bark'
        )
      )
    ]
  ),
  part(
    'body',
    null,
    [0, 0.72, 0],
    [ball([0.36, 0.42, 0.3], [0, -0.06, 0], (x, y, z) => (z > 0 && Math.hypot(x, (y + 0.06) * 0.8) < 0.2 ? 'cream' : 'brown'))]
  ),
  part(
    'head',
    'body',
    [0, 0.36, 0.1],
    [
      ball([0.34, 0.3, 0.26], [0, 0.02, -0.04], 'brown'),
      ball(SLOTH.size, SLOTH.at, (x, y, z) => {
        if (z > 0.1 && Math.hypot((Math.abs(x) - 0.13) * 0.8, y - 0.02 + (Math.abs(x) - 0.13) * 0.5) < 0.075) return 'bark'
        return Math.hypot(x, y) < 0.26 && y < 0.13 ? 'cream' : 'brown'
      }),
      ball([0.055, 0.04, 0.04], [0, -0.05, 0.235], 'line'),
      mouth(SLOTH, -0.55, 0.09, 'line', -4)
    ]
  ),
  ...eyes(SLOTH, 0.46, 0.08, 0.045, 'tired'),
  ...pair((s, k) =>
    part(
      `arm${k}`,
      'body',
      [s * 0.27, 0.18, 0],
      [
        tube(
          [
            [0, 0, 0, 0.1],
            [s * 0.15, 0.32, 0, 0.085],
            [s * 0.1, 0.66, 0, 0.075]
          ],
          'brown'
        ),
        tube(
          [
            [s * 0.1, 0.66, 0, 0.07],
            [s * 0.09, 0.72, 0.09, 0.05],
            [s * 0.09, 0.63, 0.12, 0.03]
          ],
          'line'
        )
      ]
    )
  ),
  ...pair((s, k) =>
    part(
      `leg${k}`,
      'body',
      [s * 0.2, -0.36, 0.08],
      [
        tube(
          [
            [0, 0, 0, 0.12],
            [s * 0.05, -0.04, 0.22, 0.09],
            [s * 0.03, 0.04, 0.32, 0.05]
          ],
          (x, y, z) => (z > 0.28 ? 'line' : 'brown')
        )
      ]
    )
  ),
  part(
    'book',
    'body',
    [0, -0.16, 0.36],
    pair(s =>
      block(
        [0.17, 0.2, 0.025],
        [s * 0.16, 0, 0.02],
        (x, y, z) =>
          z < 0 && Math.abs(x) < 0.15 && Math.abs(y) < 0.17
            ? 'white'
            : Math.abs(x) < 0.11 && Math.abs(Math.abs(y - 0.03) - 0.05) < 0.014
              ? 'white'
              : 'blue',
        { turn: [0, s * 0.35, 0] }
      )
    )
  )
])

/* 10. Jellyfin */
const BELL = { at: [0, 0, 0], size: [0.56, 0.48, 0.5] }
const projelly = make('projelly', 'Projelly', { face: -0.35, middle: 0, shadow: [0.5, 0.45] }, [
  part(
    'body',
    null,
    [0, 1.02, 0],
    [
      ball(BELL.size, BELL.at, (x, y) => (y < 0.05 ? 'purple' : fade('purple', 'white', y, 0.24, 0.55)), { cut: -0.08 }),
      decal(BELL, 0, 0.32, [0.36, 0.27], (x, y) => {
        if (Math.abs(x) > 0.25 || Math.abs(y) > 0.165 || Math.abs(x) + Math.abs(y) > 0.36) return null
        if (Math.abs(x) > 0.225 || Math.abs(y) > 0.14 || Math.abs(x) + Math.abs(y) > 0.33) return 'line'
        return x > -0.06 && x < 0.1 && Math.abs(y) < (0.1 - x) * 0.62 ? 'yellow' : 'white'
      })
    ]
  ),
  part('head', 'body', [0, 0, 0], []),
  ...eyes(BELL, 0.95, 0.06, 0.05),
  ...[
    [-0.32, 0.12],
    [-0.12, 0.24],
    [0.12, 0.24],
    [0.32, 0.12],
    [0.2, -0.2],
    [-0.2, -0.2]
  ].map(([x, z], i) =>
    part(
      `strip${i}`,
      'body',
      [x, -0.04, z],
      [
        tube(
          [
            [0, 0, 0, 0.075, 0.035],
            [0.03, -0.3, 0.02, 0.07, 0.035],
            [-0.03, -0.58, -0.02, 0.065, 0.035],
            [0.02, -0.82, 0.03, 0.055, 0.025]
          ],
          (a, y) => (Math.abs(Math.abs(a) - 0.042) < 0.014 && Math.sin(y * 62) > 0 ? 'white' : 'dark')
        )
      ]
    )
  )
])

/* 11. Seerr */
const PELI = { at: [0, 0, 0], size: [0.18, 0.18, 0.2] }
const pelipost = make('pelipost', 'Pelipost', { face: -1.05, middle: 0.08, shadow: [0.36, 0.6] }, [
  part('body', null, [0, 0.56, -0.14], [ball([0.27, 0.27, 0.42], [0, 0, 0], 'white', { turn: [-0.25, 0, 0] })]),
  part(
    'neck',
    'body',
    [0, 0.1, 0.26],
    [
      tube(
        [
          [0, -0.08, -0.02, 0.18],
          [0, 0.18, 0.08, 0.11],
          [0, 0.44, 0.06, 0.1]
        ],
        'white'
      )
    ]
  ),
  part('head', 'neck', [0, 0.52, 0.1], [ball(PELI.size, PELI.at, 'white')]),
  ...eyes(PELI, 0.95, 0.18, 0.045, 'cross'),
  part(
    'beak',
    'head',
    [0, 0, 0.12],
    [
      tube(
        [
          [0, 0.02, 0, 0.11, 0.06],
          [0, -0.03, 0.32, 0.09, 0.035],
          [0, -0.1, 0.62, 0.045, 0.03]
        ],
        'yellow'
      )
    ]
  ),
  part(
    'jaw',
    'beak',
    [0, -0.04, 0],
    [ball([0.12, 0.2, 0.32], [0, -0.14, 0.24], (x, y) => (y > 0.1 ? 'line' : 'cream'), { cut: -0.3 })],
    [0.18, 0, 0]
  ),
  part(
    'letter',
    'beak',
    [0, 0.06, 0.24],
    [
      leaf(
        [
          [-0.13, -0.08],
          [-0.13, 0.13],
          [0.13, 0.13],
          [0.13, -0.08]
        ],
        [0, 0.03, 0],
        (x, y) =>
          (Math.abs(y - 0.06) < 0.012 && Math.abs(x) < 0.09) || (Math.abs(y - 0.01) < 0.012 && x < 0.04 && x > -0.09) ? 'line' : 'white',
        { turn: [0, Math.PI / 2, 0.15], thick: 0.012 }
      )
    ]
  ),
  ...pair((s, k) =>
    part(
      `wing${k}`,
      'body',
      [s * 0.25, 0.08, 0.12],
      [
        leaf(
          [
            [0.1, 0.04],
            [-0.3, 0.1],
            [-0.62, -0.04],
            [-0.42, -0.14],
            [-0.12, -0.2],
            [0.08, -0.12]
          ],
          [0, 0, 0],
          'gray',
          { turn: [0, -Math.PI / 2, 0], thick: 0.05 }
        )
      ],
      [0, 0, -s * 0.12]
    )
  ),
  part(
    'tail',
    'body',
    [0, -0.06, -0.38],
    [
      tube(
        [
          [0, 0, 0.05, 0.13, 0.07],
          [0, -0.02, -0.18, 0.1, 0.03]
        ],
        'gray'
      )
    ]
  ),
  ...pair((s, k) =>
    part(
      `leg${k}`,
      'body',
      [s * 0.12, -0.22, 0.08],
      [
        tube(
          [
            [0, 0, 0, 0.032],
            [0, -0.32, 0, 0.028]
          ],
          'yellow'
        ),
        leaf(
          [
            [-0.03, -0.05],
            [-0.1, 0.16],
            [0, 0.13],
            [0.1, 0.16],
            [0.03, -0.05]
          ],
          [0, -0.32, 0.02],
          'yellow',
          { turn: [Math.PI / 2, 0, 0], thick: 0.02 }
        )
      ]
    )
  )
])

/* 12. Sonarr */
const WHALE = { at: [0, 0, 0], size: [0.42, 0.35, 0.52] }
const loop = r =>
  tube(
    [...Array(9)].map((_, i) => [Math.cos((i / 8) * Math.PI * 2) * r, Math.sin((i / 8) * Math.PI * 2) * r, 0, 0.024]),
    'sky'
  )
const narwave = make('narwave', 'Narwave', { face: -0.85, middle: 0.02, shadow: [0.5, 0.85] }, [
  part(
    'body',
    null,
    [0, 0.36, 0],
    [
      ball(WHALE.size, WHALE.at, (x, y, z) =>
        y < -0.12 + Math.max(0, z) * 0.12
          ? 'white'
          : Math.hypot(Math.abs(x) - 0.2, z + 0.1) < 0.07 || Math.hypot(Math.abs(x) - 0.12, z + 0.3) < 0.05
            ? 'navy'
            : 'blue'
      ),
      mouth(WHALE, -0.22, 0.17, 'line', 0.5)
    ]
  ),
  part('head', 'body', [0, 0, 0], []),
  ...eyes(WHALE, 0.75, 0.05, 0.045),
  part(
    'horn',
    'body',
    [0, 0.2, 0.42],
    [
      tube(
        [
          [0, 0, 0, 0.075],
          [0, 0.3, 0.2, 0.045],
          [0, 0.6, 0.4, 0.01]
        ],
        (x, y, z) => (Math.sin((y + z) * 26 + Math.atan2(x, z - y * 0.67)) > 0.55 ? 'bark' : 'cream')
      )
    ]
  ),
  part('rings', 'horn', [0, 0.6, 0.4], [loop(0.14), { ...loop(0.24), at: [0, 0.1, 0.07] }], [-0.98, 0, 0]),
  part(
    'tail',
    'body',
    [0, 0.02, -0.4],
    [
      tube(
        [
          [0, 0, 0.08, 0.26, 0.24],
          [0, 0.04, -0.2, 0.14, 0.12],
          [0, 0.18, -0.38, 0.07, 0.06]
        ],
        'blue'
      ),
      ...pair(s =>
        leaf(
          side(
            [
              [0, -0.05],
              [0.12, 0.1],
              [0.36, 0.16],
              [0.28, -0.04],
              [0.1, -0.12]
            ],
            s
          ),
          [0, 0.22, -0.42],
          'blue',
          { turn: [-1.0, 0, 0], thick: 0.05 }
        )
      )
    ]
  ),
  ...pair((s, k) =>
    part(
      `fin${k}`,
      'body',
      [s * 0.36, -0.12, 0.16],
      [
        leaf(
          side(
            [
              [0, 0.08],
              [0.26, -0.1],
              [0.3, -0.24],
              [0.1, -0.16],
              [0, -0.08]
            ],
            s
          ),
          [0, 0, 0],
          'navy',
          { thick: 0.045 }
        )
      ],
      [0.3, s * 0.4, 0]
    )
  )
])

/* 13. Radarr */
const HOUND = { at: [0, 0, 0], size: [0.22, 0.21, 0.23] }
const dishund = make('dishund', 'Dishund', { face: -1.0, middle: 0.06, shadow: [0.36, 0.95] }, [
  part(
    'body',
    null,
    [0, 0.42, -0.1],
    [
      tube(
        [
          [0, 0.02, 0.5, 0.2],
          [0, 0, 0.2, 0.23],
          [0, 0, -0.35, 0.22],
          [0, 0, -0.62, 0.18]
        ],
        (x, y) => (y < -0.12 ? 'cream' : 'brown')
      )
    ]
  ),
  part(
    'head',
    'body',
    [0, 0.28, 0.66],
    [
      tube(
        [
          [0, -0.24, -0.14, 0.15],
          [0, 0, 0, 0.14]
        ],
        'brown'
      ),
      ball(HOUND.size, HOUND.at, 'brown'),
      tube(
        [
          [0, -0.04, 0.12, 0.14, 0.12],
          [0, -0.07, 0.42, 0.075, 0.065]
        ],
        (x, y) => (y < -0.09 ? 'cream' : 'brown')
      ),
      ball([0.055, 0.045, 0.05], [0, -0.03, 0.47], 'line')
    ]
  ),
  ...eyes(HOUND, 0.62, 0.25, 0.05, 'tired'),
  part(
    'dish',
    'head',
    [0.15, 0.16, -0.04],
    [
      tube(
        [
          [0, 0, 0, 0.05],
          [0.06, 0.12, 0, 0.04]
        ],
        'gray'
      ),
      {
        ...drum(
          0.27,
          0.055,
          [0.1, 0.28, 0.03],
          (x, y, z) => (y > 0.05 ? (Math.hypot(x, z) > 0.225 ? 'gray' : Math.hypot(x, z) < 0.05 ? 'line' : 'white') : 'gray'),
          { base: 0.45, sides: 12 }
        ),
        turn: [1.15, 0, -0.35]
      },
      tube(
        [
          [0.11, 0.3, 0.08, 0.016],
          [0.16, 0.38, 0.27, 0.016]
        ],
        'line'
      ),
      ball([0.045, 0.045, 0.045], [0.165, 0.39, 0.29], 'red', { sides: 6 })
    ]
  ),
  part(
    'earR',
    'head',
    [-0.18, 0.12, -0.03],
    [
      leaf(
        [
          [0.02, 0.06],
          [-0.08, 0.02],
          [-0.14, -0.2],
          [-0.08, -0.34],
          [0, -0.28],
          [0.04, -0.06]
        ],
        [0, 0, 0],
        'bark',
        { thick: 0.045 }
      )
    ],
    [0, 0.5, 0]
  ),
  ...four(0.14, 0.4, -0.46, (k, x, z) =>
    part(
      `leg${k}`,
      'body',
      [x, -0.14, z],
      [
        tube(
          [
            [0, 0.02, 0, 0.09],
            [0, -0.18, 0.02, 0.075]
          ],
          (_, y) => (y < -0.17 ? 'line' : 'brown')
        )
      ]
    )
  ),
  part(
    'tail',
    'body',
    [0, 0.1, -0.62],
    [
      tube(
        [
          [0, 0, 0, 0.06],
          [0, 0.16, -0.12, 0.045],
          [0, 0.42, -0.2, 0.015]
        ],
        'brown'
      )
    ]
  )
])

/* 14. qBittorrent */
const CRAB = { at: [0, 0, 0], size: [0.46, 0.26, 0.34] }
const cratecrab = make('cratecrab', 'Cratecrab', { face: -0.35, middle: 0, shadow: [0.72, 0.5] }, [
  part('body', null, [0, 0.42, 0], [ball(CRAB.size, CRAB.at, (x, y) => (y < -0.1 ? 'cream' : 'red')), mouth(CRAB, -0.12, 0.13)]),
  part('head', 'body', [0, 0, 0], []),
  ...pair((s, k) =>
    part(
      `eye${k}`,
      'body',
      [s * 0.13, 0.18, 0.24],
      [
        tube(
          [
            [0, 0, 0, 0.035],
            [0, 0.18, 0.03, 0.03]
          ],
          'red'
        ),
        ball(
          [0.075, 0.085, 0.075],
          [0, 0.24, 0.03],
          (x, y, z) => (z > 0 && Math.hypot(x, y) < 0.034 ? 'line' : y > 0.035 ? 'red' : 'white'),
          { sides: 8 }
        )
      ]
    )
  ),
  part(
    'crate',
    'body',
    [0, 0.46, -0.1],
    [
      block([0.3, 0.25, 0.25], [0, 0, 0], (x, y, z) => {
        const [a, b] = Math.abs(z) > 0.249 ? [x / 0.3, y / 0.25] : Math.abs(x) > 0.299 ? [z / 0.25, y / 0.25] : [x / 0.3, z / 0.25]
        return Math.max(Math.abs(a), Math.abs(b)) > 0.78
          ? 'bark'
          : Math.abs(a - b) < 0.13
            ? 'bark'
            : Math.abs(b * 2.5 - Math.round(b * 2.5)) < 0.06
              ? 'line'
              : 'brown'
      })
    ],
    [0, 0.12, 0.05]
  ),
  part(
    'clawL',
    'body',
    [0.4, 0.02, 0.14],
    [
      tube(
        [
          [0, 0, 0, 0.07],
          [0.2, -0.04, 0.12, 0.06]
        ],
        'red'
      ),
      ball([0.12, 0.11, 0.1], [0.27, 0.0, 0.17], 'red'),
      tube(
        [
          [0.3, 0.04, 0.2, 0.06],
          [0.36, 0.14, 0.24, 0.045],
          [0.3, 0.22, 0.27, 0.012]
        ],
        'red'
      ),
      tube(
        [
          [0.24, 0.05, 0.2, 0.045],
          [0.21, 0.14, 0.24, 0.012]
        ],
        'cream'
      )
    ]
  ),
  part(
    'clawR',
    'body',
    [-0.4, 0.04, 0.12],
    [
      tube(
        [
          [0, 0, 0, 0.08],
          [-0.2, 0.06, 0.1, 0.08]
        ],
        'red'
      ),
      ball([0.24, 0.23, 0.15], [-0.34, 0.2, 0.14], 'red'),
      tube(
        [
          [-0.46, 0.3, 0.14, 0.12, 0.1],
          [-0.5, 0.52, 0.16, 0.09, 0.08],
          [-0.36, 0.72, 0.18, 0.015]
        ],
        'red'
      ),
      tube(
        [
          [-0.24, 0.34, 0.16, 0.085],
          [-0.18, 0.5, 0.18, 0.05],
          [-0.26, 0.62, 0.2, 0.012]
        ],
        'cream'
      )
    ]
  ),
  ...pair((s, k) =>
    [0.16, -0.02, -0.2].map((z, i) =>
      part(
        `leg${'FMB'[i]}${k}`,
        'body',
        [s * 0.34, -0.08, z],
        [
          tube(
            [
              [0, 0, 0, 0.045],
              [s * 0.2, 0.06, z * 0.5, 0.04],
              [s * 0.3, -0.34, z * 0.9, 0.018]
            ],
            'red'
          )
        ]
      )
    )
  ).flat()
])

/* 15. Tdarr */
const BOA = { at: [0, 0, 0], size: [0.19, 0.15, 0.25] }
const coil = (r, y, from, to, n, thick) =>
  [...Array(n)].map((_, i) => {
    const a = from + ((to - from) * i) / (n - 1)
    return [Math.sin(a) * r, y(i / (n - 1)), Math.cos(a) * r, thick]
  })
const boacrush = make('boacrush', 'Boacrush', { face: -0.4, middle: 0, shadow: [0.62, 0.6] }, [
  part(
    'video',
    null,
    [0, 0.42, 0],
    [
      block(
        [0.28, 0.4, 0.28],
        [0, 0, 0],
        (x, y, z) => {
          const u = Math.abs(z) > Math.abs(x) ? x : z
          if (y > 0.39 || y < -0.39) return 'gray'
          if (Math.abs(u) > 0.235) return Math.abs(y * 9 - Math.round(y * 9)) < 0.22 ? 'white' : 'dark'
          return y > 0.12 && u > -0.07 && u < 0.09 && Math.abs(y - 0.245) < (0.09 - u) * 0.6 ? 'line' : 'white'
        },
        { top: 1.1 }
      )
    ]
  ),
  part(
    'body',
    null,
    [0, 0, 0],
    [
      tube(
        [
          [0.1, 0.06, 0.72, 0.03],
          [0.36, 0.09, 0.56, 0.09],
          ...coil(0.45, t => 0.13 + t * 0.44, 1.1, 1.1 + Math.PI * 3.1, 16, 0.125),
          [-0.52, 0.72, -0.1, 0.115],
          [-0.5, 0.98, 0.08, 0.105],
          [-0.36, 1.14, 0.24, 0.1]
        ],
        (x, y, z) => (Math.abs(Math.sin(Math.atan2(x, z) * 4)) > 0.86 ? 'cream' : 'green')
      )
    ]
  ),
  part('head', 'body', [-0.28, 1.16, 0.36], [ball(BOA.size, BOA.at, (x, y) => (y < -0.05 ? 'cream' : 'green'))], [0, 0.35, 0]),
  ...eyes(BOA, 0.8, 0.32, 0.045, 'tired'),
  part(
    'tongue',
    'head',
    [0, -0.05, 0.22],
    [
      tube(
        [
          [0, 0, 0, 0.016, 0.01],
          [0, -0.01, 0.14, 0.014, 0.01],
          [0.05, -0.02, 0.2, 0.01]
        ],
        'red'
      ),
      tube(
        [
          [0, -0.01, 0.14, 0.014, 0.01],
          [-0.05, -0.02, 0.2, 0.01]
        ],
        'red'
      )
    ]
  )
])

/* 16. Komga */
const PEDE = { at: [0, 0, 0], size: [0.27, 0.26, 0.24] }
const page = n => (x, y, z) => {
  const u = Math.abs(x) > 0.219 ? z / 0.13 : x / 0.22
  const v = y / 0.23
  if (Math.abs(u) > 0.86 || Math.abs(v) > 0.88) return 'white'
  if (
    Math.abs(v - (n % 2 ? 0.2 : -0.15)) < 0.045 ||
    (v < (n % 2 ? 0.2 : -0.15) && Math.abs(u - 0.1) < 0.06) ||
    Math.abs(u) > 0.76 ||
    Math.abs(v) > 0.8
  )
    return 'line'
  return (
    v > (n % 2 ? 0.2 : -0.15)
      ? ['white', 'gray', 'white', 'yellow']
      : u > 0.1
        ? ['navy', 'white', 'red', 'gray']
        : ['white', 'white', 'gray', 'navy']
  )[n % 4]
}
const panelpede = make('panelpede', 'Panelpede', { face: -0.95, middle: -0.12, shadow: [0.4, 1.0] }, [
  part('body', null, [0, 0.4, 0.28], [block([0.22, 0.23, 0.13], [0, 0, 0], page(0))]),
  ...[1, 2, 3].map(i =>
    part(
      `page${i}`,
      i === 1 ? 'body' : `page${i - 1}`,
      [0, 0, -0.16],
      [block([0.22, 0.23, 0.13], [0, 0, -0.14], page(i))],
      [0, i === 2 ? -0.3 : 0.24, 0]
    )
  ),
  part(
    'head',
    'body',
    [0, 0.12, 0.34],
    [
      ball(PEDE.size, PEDE.at, 'navy'),
      decal(PEDE, 0, -0.4, [0.14, 0.06], (x, y) => (Math.abs(y - 0.022 * Math.sin(x * 60)) < 0.012 && Math.abs(x) < 0.12 ? 'white' : null))
    ]
  ),
  ...eyes(PEDE, 0.48, 0.12, 0.085, 'cross', 'white'),
  ...pair((s, k) =>
    part(
      `feeler${k}`,
      'head',
      [s * 0.1, 0.2, 0.02],
      [
        tube(
          [
            [0, 0, 0, 0.024],
            [s * 0.08, 0.24, 0.02, 0.02],
            [s * 0.22, 0.4, 0.1, 0.014]
          ],
          'line'
        )
      ]
    )
  ),
  ...['body', 'page1', 'page2', 'page3'].flatMap((on, i) =>
    pair((s, k) =>
      part(
        `leg${i}${k}`,
        on,
        [s * 0.18, -0.18, i ? -0.14 : 0],
        [
          tube(
            [
              [0, 0, 0, 0.045],
              [s * 0.1, -0.08, 0, 0.04],
              [s * 0.12, -0.2, 0.03, 0.028]
            ],
            'navy'
          )
        ]
      )
    )
  )
])

/* 17. BlockTV */
/** Its face is on the screen. Asleep the screen is off, with one thin line left. */
const television = on => (x, y, z) => {
  if (z < 0.24)
    return Math.abs(x) > 0.42 && Math.abs(y) < 0.16 && Math.abs(z) < 0.16 && Math.abs(y * 12 - Math.round(y * 12)) < 0.2 ? 'line' : 'purple'
  if (Math.hypot(x - 0.36, y - 0.14) < 0.045 || Math.hypot(x - 0.36, y - 0.01) < 0.045) return 'yellow'
  if (x > 0.3 && Math.abs(y + 0.16) < 0.09 && Math.abs(y * 26 - Math.round(y * 26)) < 0.2) return 'line'
  const u = x + 0.09
  if (Math.abs(u) > 0.32 || Math.abs(y) > 0.26) return 'purple'
  if (Math.abs(u) > 0.295 || Math.abs(y) > 0.235) return 'line'
  if (!on) return Math.abs(y - 0.02) < 0.012 && Math.abs(u) < 0.16 ? 'white' : 'navy'
  for (const s of [1, -1]) {
    const [a, b] = [(u - s * 0.12) * s, y - 0.05]
    if (Math.hypot(a, b) < 0.085 && b < 0.035 + a * 0.6) return Math.hypot(a, b) < 0.036 ? 'line' : 'cream'
  }
  return Math.abs(y + 0.13) < 0.013 && Math.abs(u) < 0.09 ? 'white' : 'navy'
}
const fleavision = make('fleavision', 'Fleavision', { face: -0.4, middle: 0, shadow: [0.55, 0.5] }, [
  part('body', null, [0, 0.72, 0], [block([0.45, 0.32, 0.26], [0, 0, 0], television(true), { asleep: television(false), top: 0.95 })]),
  part('head', 'body', [0, 0, 0], []),
  ...pair((s, k) =>
    part(
      `feeler${k}`,
      'body',
      [s * 0.1, 0.3, 0],
      [
        tube(
          [
            [0, 0, 0, 0.022],
            [s * 0.22, 0.42, 0, 0.018]
          ],
          'line'
        ),
        ball([0.055, 0.055, 0.055], [s * 0.23, 0.45, 0], 'red', { sides: 6 })
      ]
    )
  ),
  ...pair((s, k) =>
    part(
      `legB${k}`,
      'body',
      [s * 0.42, -0.2, -0.08],
      [
        tube(
          [
            [0, 0, 0, 0.075],
            [s * 0.2, 0.22, -0.16, 0.065],
            [s * 0.2, -0.36, -0.08, 0.05],
            [s * 0.2, -0.47, 0.12, 0.05]
          ],
          'dark'
        )
      ]
    )
  ),
  ...pair((s, k) =>
    part(
      `legF${k}`,
      'body',
      [s * 0.24, -0.28, 0.12],
      [
        tube(
          [
            [0, 0, 0, 0.055],
            [s * 0.04, -0.14, 0.1, 0.045],
            [s * 0.04, -0.39, 0.16, 0.035]
          ],
          'dark'
        )
      ]
    )
  )
])

/* 18. Note search */
const MOLE = { at: [0, 0, 0], size: [0.38, 0.36, 0.34] }
const molememo = make('molememo', 'Molememo', { face: -0.5, middle: 0.02, shadow: [0.74, 0.66] }, [
  part(
    'hill',
    null,
    [0, 0, 0],
    [ball([0.72, 0.24, 0.62], [0, 0, 0], (x, y, z) => (Math.sin(x * 23) * Math.cos(z * 19) > 0.7 ? 'brown' : 'bark'), { cut: 0 })]
  ),
  part('body', null, [0, 0.36, 0], [ball([0.4, 0.42, 0.36], [0, 0, 0], 'navy')]),
  part(
    'head',
    'body',
    [0, 0.26, 0.08],
    [
      ball(MOLE.size, MOLE.at, 'navy'),
      ball([0.24, 0.18, 0.16], [0, -0.08, 0.24], 'gray'),
      tube(
        [
          [0, -0.05, 0.32, 0.12],
          [0, -0.02, 0.52, 0.075],
          [0, 0.01, 0.62, 0.055]
        ],
        'rose'
      )
    ]
  ),
  ...pair((s, k) =>
    part(
      `eye${k}`,
      'head',
      [0, 0, 0],
      [decal(MOLE, s * 0.5, 0.26, [0.08, 0.05], (x, y) => (Math.abs(y - x * s * 0.25) < 0.015 && Math.abs(x) < 0.06 ? 'white' : null), 0.1)]
    )
  ),
  part(
    'whiskers',
    'head',
    [0, 0.0, 0.58],
    [...Array(6)].map((_, i) => {
      const a = (i / 6) * Math.PI * 2 + 0.5
      return tube(
        [
          [Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0.02, 0.02],
          [Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.09, 0.014]
        ],
        'rose'
      )
    })
  ),
  ...pair((s, k) =>
    part(
      `hand${k}`,
      'body',
      [s * 0.32, -0.06, 0.22],
      [
        ball([0.13, 0.12, 0.08], [s * 0.04, -0.04, 0.12], 'rose'),
        ...[-1, 0, 1].map(t =>
          tube(
            [
              [s * 0.04 + t * 0.07, -0.1, 0.17, 0.035],
              [s * 0.05 + t * 0.09, -0.2, 0.22, 0.01]
            ],
            'white'
          )
        )
      ]
    )
  ),
  part(
    'note',
    'handL',
    [0.1, 0.06, 0.2],
    [
      leaf(
        [
          [-0.13, -0.16],
          [-0.13, 0.18],
          [0.13, 0.18],
          [0.13, -0.16]
        ],
        [0.02, 0.06, 0.02],
        (x, y) => ([0.1, 0.03, -0.04].some(a => Math.abs(y - a) < 0.012) && Math.abs(x) < 0.085 ? 'line' : 'white'),
        { thick: 0.014, turn: [-0.2, 0, -0.25] }
      )
    ]
  )
])

/* 19. SearXNG */
const COON = { at: [0, 0, 0], size: [0.27, 0.23, 0.18] }
const mask = awake => (x, y) => {
  const [u, v] = [Math.abs(x) - 0.105, y - 0.045]
  const m = Math.hypot((u - 0.015) * 0.75, v + 0.005 + (u - 0.015) * 0.4)
  if (awake && Math.hypot(u, v) < 0.034) return Math.hypot(u, v) < 0.013 ? 'line' : 'yellow'
  if (!awake && Math.abs(u) < 0.036 && Math.abs(v + 0.012 - u * u * 14) < 0.008) return 'yellow'
  return m < 0.082 ? 'line' : Math.abs(x) < 0.05 && y > 0 ? 'gray' : 'white'
}
const cloakoon = make('cloakoon', 'Cloakoon', { face: -0.4, middle: 0, shadow: [0.55, 0.5] }, [
  part(
    'body',
    null,
    [0, 0.5, 0],
    [
      drum(0.2, 0.44, [0, -0.04, 0], (x, y, z) => (Math.abs(x) < 0.014 && z > 0 ? 'line' : y < -0.36 ? 'dark' : 'navy'), {
        base: 2.4,
        sides: 10
      })
    ]
  ),
  part(
    'head',
    'body',
    [0, 0.42, 0.04],
    [
      ball([0.38, 0.38, 0.33], [0, 0.03, -0.05], 'navy'),
      tube(
        [
          [0, 0.26, -0.1, 0.24],
          [0, 0.46, -0.2, 0.12],
          [0, 0.54, -0.36, 0.03]
        ],
        'navy'
      ),
      ball([0.31, 0.27, 0.16], [0, -0.01, 0.14], 'line'),
      ball([COON.size[0], COON.size[1], 0.18], [0, -0.02, 0.19], mask(true), { asleep: mask(false) }),
      tube(
        [
          [0, -0.07, 0.32, 0.07],
          [0, -0.08, 0.42, 0.035]
        ],
        (x, y, z) => (z > 0.41 ? 'line' : 'white')
      )
    ]
  ),
  part(
    'tail',
    'body',
    [0.3, -0.32, -0.26],
    [
      tube(
        [
          [0, 0, 0, 0.1],
          [0.2, 0.02, -0.06, 0.13],
          [0.42, 0.16, -0.04, 0.12],
          [0.5, 0.36, 0, 0.04]
        ],
        (x, y) => (Math.sin((x + y) * 22) > 0.1 ? 'gray' : 'line')
      )
    ]
  ),
  part(
    'glass',
    'body',
    [-0.34, 0.02, 0.26],
    [
      ball([0.09, 0.08, 0.08], [0, -0.08, 0], 'gray'),
      tube(
        [
          [0, -0.1, 0.02, 0.03],
          [-0.06, 0.12, 0.06, 0.028]
        ],
        'bark'
      ),
      {
        ...drum(
          0.17,
          0.03,
          [-0.1, 0.28, 0.08],
          (x, y, z) => (Math.abs(y) > 0.028 && Math.hypot(x, z) < 0.13 ? (Math.abs(x - z - 0.04) < 0.02 ? 'light' : 'sky') : 'yellow'),
          { sides: 10 }
        ),
        turn: [Math.PI / 2, 0, 0]
      }
    ]
  )
])

/* 21. Forgejo */
const BEETLE = { at: [0, 0, 0], size: [0.27, 0.23, 0.23] }
const anvileetle = make('anvileetle', 'Anvileetle', { face: -0.8, middle: 0.0, shadow: [0.55, 0.8] }, [
  part(
    'body',
    null,
    [0, 0.46, -0.16],
    [
      ball([0.42, 0.34, 0.52], [0, 0, 0], (x, y, z) =>
        y < -0.1 ? 'dark' : Math.abs(x) < 0.016 || Math.abs(z - 0.27 - x * x * 0.4) < 0.018 ? 'line' : 'red'
      )
    ]
  ),
  part('head', 'body', [0, -0.02, 0.56], [ball(BEETLE.size, BEETLE.at, 'navy'), mouth(BEETLE, -0.42, 0.09, 'white')]),
  ...eyes(BEETLE, 0.52, 0.1, 0.075, 'cross', 'white'),
  part(
    'anvil',
    'head',
    [0, 0.2, 0.04],
    [
      block([0.17, 0.035, 0.15], [0, 0.03, 0], 'gray', { top: 0.85 }),
      block([0.09, 0.09, 0.1], [0, 0.14, 0], 'gray'),
      block([0.15, 0.075, 0.24], [0, 0.29, -0.02], (x, y) => (y > 0.07 ? 'stone' : 'gray')),
      tube(
        [
          [0, 0.3, 0.2, 0.11, 0.065],
          [0, 0.32, 0.46, 0.02]
        ],
        'stone'
      )
    ]
  ),
  ...pair((s, k) =>
    [0.28, 0, -0.26].map((z, i) =>
      part(
        `leg${'FMB'[i]}${k}`,
        'body',
        [s * 0.3, -0.12, z],
        [
          tube(
            [
              [0, 0, 0, 0.055],
              [s * 0.22, 0.02, z * 0.4, 0.045],
              [s * 0.28, -0.32, z * 0.8, 0.025]
            ],
            'dark'
          )
        ]
      )
    )
  ).flat()
])

/* 22. UpSnap */
const COCK = { at: [0, 0, 0], size: [0.2, 0.21, 0.2] }
const CHEST = { at: [0, 0, 0], size: [0.34, 0.33, 0.38] }
const roostart = make('roostart', 'Roostart', { face: -0.55, middle: -0.02, shadow: [0.42, 0.55] }, [
  part(
    'body',
    null,
    [0, 0.58, 0],
    [
      ball(CHEST.size, CHEST.at, 'white'),
      decal(CHEST, 0, 0.0, [0.19, 0.19], (x, y) => {
        const r = Math.hypot(x, y)
        if (r > 0.17) return null
        if (r > 0.15) return 'line'
        return (Math.abs(x) < 0.016 && y > 0 && y < 0.105) || (Math.abs(r - 0.08) < 0.016 && !(y > 0 && Math.abs(x) < 0.042))
          ? 'white'
          : 'green'
      })
    ]
  ),
  part(
    'neck',
    'body',
    [0, 0.2, 0.1],
    [
      tube(
        [
          [0, -0.06, -0.04, 0.24],
          [0, 0.18, 0.02, 0.17],
          [0, 0.32, 0.03, 0.15]
        ],
        'white'
      )
    ]
  ),
  part('head', 'neck', [0, 0.4, 0.05], [ball(COCK.size, COCK.at, 'white')]),
  ...eyes(COCK, 0.68, 0.18, 0.06, 'cross'),
  part(
    'beak',
    'head',
    [0, -0.02, 0.17],
    [
      tube(
        [
          [0, 0.01, 0, 0.075, 0.06],
          [0, -0.03, 0.2, 0.012]
        ],
        'yellow'
      )
    ]
  ),
  part('wattle', 'head', [0, -0.12, 0.17], [ball([0.05, 0.1, 0.04], [0, -0.04, 0], 'red')]),
  part(
    'comb',
    'head',
    [0, 0.16, 0.12],
    [
      leaf(
        [
          [0, 0],
          [0.0, 0.16],
          [0.09, 0.1],
          [0.13, 0.24],
          [0.2, 0.12],
          [0.3, 0.2],
          [0.32, -0.02],
          [0.16, -0.08]
        ],
        [0, 0, 0],
        'red',
        { turn: [0, Math.PI / 2, 0], thick: 0.05 }
      )
    ]
  ),
  ...pair((s, k) =>
    part(
      `wing${k}`,
      'body',
      [s * 0.32, 0.08, 0.08],
      [
        leaf(
          [
            [0.06, 0.06],
            [-0.2, 0.1],
            [-0.48, 0.02],
            [-0.34, -0.1],
            [-0.12, -0.2],
            [0.05, -0.12]
          ],
          [0, 0, 0],
          x => (x < -0.26 ? 'navy' : 'stone'),
          { turn: [0, -Math.PI / 2, 0], thick: 0.05 }
        )
      ],
      [0, 0, -s * 0.1]
    )
  ),
  part(
    'tail',
    'body',
    [0, 0.1, -0.28],
    [-0.45, 0, 0.45].map((a, i) =>
      leaf(
        [
          [0.04, -0.08],
          [-0.16, 0.2],
          [-0.2, 0.52],
          [-0.38, 0.6],
          [-0.44, 0.38],
          [-0.3, 0.06],
          [-0.1, -0.14]
        ],
        [0, 0, 0],
        i === 1 ? 'navy' : 'dark',
        { turn: [0, -Math.PI / 2 + a, 0], thick: 0.05 }
      )
    )
  ),
  ...pair((s, k) =>
    part(
      `leg${k}`,
      'body',
      [s * 0.14, -0.28, 0],
      [
        tube(
          [
            [0, 0, 0, 0.04],
            [0, -0.27, 0, 0.032]
          ],
          'yellow'
        ),
        ...[-0.5, 0, 0.5].map(a =>
          tube(
            [
              [0, -0.27, 0, 0.03],
              [Math.sin(a) * 0.17, -0.28, Math.cos(a) * 0.17, 0.018]
            ],
            'yellow'
          )
        )
      ]
    )
  )
])

/* 23. Hermes */
const GOAT = { at: [0, 0, 0], size: [0.2, 0.21, 0.24] }
const slip = (at, turn, color, k) =>
  leaf(
    [
      [-0.15, -0.12],
      [-0.14, 0.13],
      [0.15, 0.11],
      [0.14, -0.13]
    ],
    at,
    (x, y) => ([0.045, -0.02].some((h, i) => Math.abs(y - h) < 0.013 && Math.abs(x) < 0.09 - i * 0.03) ? 'line' : color),
    { turn, thick: 0.014, ...k }
  )
const delegoat = make('delegoat', 'Delegoat', { face: -0.8, middle: 0.05, shadow: [0.42, 0.78] }, [
  part(
    'body',
    null,
    [0, 0.6, -0.08],
    [
      ball([0.32, 0.31, 0.5], [0, 0, 0], (x, y, z) => (y < -0.16 - 0.05 * Math.sin(z * 26) ? 'stone' : 'white'), { box: 2.3 }),
      tube(
        [
          [0, 0.06, 0.34, 0.22],
          [0, 0.28, 0.5, 0.15]
        ],
        'white'
      )
    ]
  ),
  part(
    'bag',
    'body',
    [0, 0.02, -0.1],
    [
      ...pair(s =>
        block([0.08, 0.17, 0.2], [s * 0.36, -0.04, 0], (x, y, z) =>
          Math.abs(z) < 0.03 && Math.abs(y + 0.03) < 0.035
            ? 'yellow'
            : Math.abs(y + 0.03 - Math.abs(z) * 0.5) < 0.012
              ? 'line'
              : y > -0.03 + Math.abs(z) * 0.5
                ? 'bark'
                : 'brown'
        )
      ),
      ball([0.345, 0.335, 0.11], [0, -0.005, 0.01], 'bark', { box: 2.4, sides: 10 })
    ]
  ),
  part(
    'head',
    'body',
    [0, 0.42, 0.58],
    [
      ball(GOAT.size, GOAT.at, 'white'),
      tube(
        [
          [0, -0.04, 0.12, 0.13, 0.12],
          [0, -0.1, 0.34, 0.095, 0.085]
        ],
        (x, y, z) => (z > 0.36 ? (Math.hypot(Math.abs(x) - 0.035, y + 0.06) < 0.02 ? 'line' : 'gray') : 'white')
      )
    ]
  ),
  part(
    'jaw',
    'head',
    [0, -0.15, 0.16],
    [
      tube(
        [
          [0, 0, 0, 0.08, 0.04],
          [0, -0.03, 0.18, 0.065, 0.035]
        ],
        'gray'
      ),
      tube(
        [
          [0, -0.04, 0.14, 0.07, 0.05],
          [0, -0.17, 0.13, 0.055, 0.045],
          [0, -0.33, 0.1, 0.008]
        ],
        'stone'
      )
    ]
  ),
  ...pair((s, k) =>
    part(
      `eye${k}`,
      'head',
      [0, 0, 0],
      [
        decal(
          GOAT,
          s * 0.82,
          0.18,
          [0.085, 0.075],
          (x, y) =>
            y > 0.022 && y < 0.045 && Math.abs(x) < 0.08
              ? 'line'
              : y > 0.022 || Math.hypot(x, y) > 0.058
                ? null
                : Math.abs(y + 0.006) < 0.011 && Math.abs(x) < 0.036
                  ? 'line'
                  : 'yellow',
          0.1
        )
      ]
    )
  ),
  ...pair((s, k) =>
    part(
      `horn${k}`,
      'head',
      [s * 0.09, 0.16, -0.02],
      [
        tube(
          [
            [0, 0, 0, 0.075],
            [s * 0.05, 0.22, -0.02, 0.06],
            [s * 0.1, 0.4, -0.12, 0.045],
            [s * 0.13, 0.5, -0.27, 0.012]
          ],
          (x, y) => (Math.sin(y * 46) > 0.55 ? 'bark' : 'cream')
        )
      ]
    )
  ),
  part(
    'noteL',
    'hornL',
    [0.07, 0.3, -0.05],
    [slip([0, 0, 0], [-0.25, 0.1, 0.12], 'yellow'), slip([0.03, 0.09, -0.07], [-0.4, 0.2, -0.25], 'white')]
  ),
  part('noteR', 'hornR', [-0.07, 0.28, -0.05], [slip([0, 0, 0], [-0.25, -0.1, -0.16], 'sky')]),
  ...pair((s, k) =>
    part(
      `ear${k}`,
      'head',
      [s * 0.18, 0.05, -0.06],
      [
        leaf(
          side(
            [
              [0, 0.05],
              [0.24, 0.02],
              [0.3, -0.06],
              [0.02, -0.07]
            ],
            s
          ),
          [0, 0, 0],
          (x, y) => (Math.abs(y + 0.01) < 0.018 && Math.abs(x) > 0.05 ? 'rose' : 'white')
        )
      ]
    )
  ),
  ...four(0.17, 0.3, -0.32, (k, x, z) =>
    part(
      `leg${k}`,
      'body',
      [x, -0.2, z],
      [
        tube(
          [
            [0, 0.02, 0, 0.105],
            [0, -0.18, 0, 0.075],
            [0, -0.35, 0.01, 0.075]
          ],
          (_, y) => (y < -0.3 ? 'line' : 'white')
        )
      ]
    )
  ),
  part(
    'tail',
    'body',
    [0, 0.16, -0.46],
    [
      tube(
        [
          [0, 0, 0, 0.07, 0.05],
          [0, 0.16, -0.12, 0.05, 0.04],
          [0, 0.26, -0.14, 0.01]
        ],
        'white'
      )
    ]
  )
])

/* 26. Immich */
const LIZARD = { at: [0, 0, 0], size: [0.18, 0.22, 0.3] }
const PICTURES = [
  [0.02, 0.24, 'blue'],
  [-0.1, -0.06, 'rose'],
  [0.06, -0.34, 'yellow']
]
const cameraleon = make('cameraleon', 'Cameraleon', { face: -1.0, middle: 0.0, shadow: [0.34, 0.95] }, [
  part(
    'body',
    null,
    [0, 0.56, -0.05],
    [
      ball([0.24, 0.32, 0.55], [0, 0, 0], (x, y, z) => {
        if (y < -0.2) return 'cream'
        if (Math.abs(x) > 0.12)
          for (const [h, at, c] of PICTURES) {
            const [u, v] = [Math.abs(z - at), Math.abs(y - h)]
            if (u < 0.085 && v < 0.085) return c
            if (u < 0.115 && v < 0.115) return 'white'
          }
        return Math.sin(z * 17 + y * 5) > 0.72 ? 'deep' : 'teal'
      })
    ]
  ),
  part(
    'crest',
    'body',
    [0, 0.24, 0],
    [0.34, 0.16, -0.02, -0.2, -0.36].map(z =>
      leaf(
        [
          [-0.09, -0.02],
          [0, 0.15 - Math.abs(z) * 0.12],
          [0.09, -0.02]
        ],
        [0, 0.06 - z * z * 0.8, z],
        'yellow',
        { turn: [0, Math.PI / 2, 0], thick: 0.045 }
      )
    )
  ),
  part(
    'head',
    'body',
    [0, 0.14, 0.6],
    [
      ball(LIZARD.size, LIZARD.at, (x, y, z) =>
        Math.abs(y + 0.07 - Math.max(0, z - 0.1) * 0.15) < 0.012 && z > -0.08 ? 'line' : y < -0.07 ? 'cream' : 'teal'
      ),
      tube(
        [
          [0, 0.08, 0.02, 0.15, 0.12],
          [0, 0.24, -0.14, 0.09, 0.1],
          [0, 0.4, -0.3, 0.015]
        ],
        (x, y) => (y > 0.32 ? 'yellow' : 'teal')
      )
    ]
  ),
  ...pair((s, k) =>
    part(
      `eye${k}`,
      'head',
      [s * 0.13, 0.07, 0.08],
      [
        ball([0.13, 0.13, 0.13], [0, 0, 0], 'deep'),
        {
          ...drum(
            0.115,
            0.045,
            [s * 0.11, 0, 0.0],
            (x, y, z) => {
              const r = Math.hypot(x, z)
              return y < 0.035
                ? 'gray'
                : Math.hypot(x + 0.02, z + 0.02) < 0.014
                  ? 'light'
                  : r < 0.032
                    ? 'line'
                    : r < 0.06
                      ? 'blue'
                      : r < 0.09
                        ? 'line'
                        : 'gray'
            },
            {
              sides: 10,
              asleep: (x, y, z) =>
                y < 0.035 || Math.hypot(x, z) > 0.09 ? 'gray' : Math.abs(-s * x + 0.02 - z * z * 6) < 0.016 ? 'line' : 'deep'
            }
          ),
          turn: [0, 0, (-s * Math.PI) / 2]
        }
      ],
      [0, -s * 0.35, 0]
    )
  ),
  part(
    'tongue',
    'head',
    [0, -0.09, 0.24],
    [
      tube(
        [
          [0, 0, 0, 0.03],
          [0, 0, 0.04, 0.045]
        ],
        'rose'
      )
    ]
  ),
  ...four(0.14, 0.3, -0.3, (k, x, z, s) =>
    part(
      `leg${k}`,
      'body',
      [x, -0.14, z],
      [
        tube(
          [
            [0, 0, 0, 0.09],
            [s * 0.15, -0.12, 0, 0.065],
            [s * 0.13, -0.34, 0.02, 0.055]
          ],
          'teal'
        ),
        ...[-0.5, 0.5].map(a =>
          tube(
            [
              [s * 0.13, -0.36, 0.02, 0.05],
              [s * 0.13 + Math.sin(a) * 0.1, -0.385, 0.02 + Math.cos(a) * 0.13, 0.035]
            ],
            'deep'
          )
        )
      ]
    )
  ),
  part(
    'tail',
    'body',
    [0, 0.0, -0.48],
    [
      tube(
        [
          [0, 0, 0.06, 0.15],
          [0, -0.08, -0.12, 0.1],
          [0, -0.06, -0.2, 0.08]
        ],
        'teal'
      ),
      {
        ...drum(
          0.27,
          0.075,
          [0, 0.0, -0.38],
          (x, y, z) => {
            const r = Math.hypot(x, z)
            if (Math.abs(y) < 0.06)
              return Math.abs(Math.atan2(x, z) * 4 - Math.round(Math.atan2(x, z) * 4)) < 0.22 && Math.abs(Math.abs(y) - 0.035) < 0.014
                ? 'white'
                : 'dark'
            if (r < 0.07) return 'line'
            return r < 0.13
              ? 'gray'
              : [0, 1, 2, 3, 4].some(i => Math.hypot(x - Math.sin(i * 1.2566) * 0.185, z - Math.cos(i * 1.2566) * 0.185) < 0.04)
                ? 'line'
                : 'gray'
          },
          { sides: 12 }
        ),
        turn: [0, 0, Math.PI / 2]
      }
    ]
  )
])

export const OURS = [
  rackox,
  plattersnail,
  dashmite,
  padillo,
  pinchfly,
  hoardle,
  nibslug,
  slowtome,
  projelly,
  pelipost,
  narwave,
  dishund,
  cratecrab,
  boacrush,
  panelpede,
  fleavision,
  molememo,
  cloakoon,
  gawkoyle,
  anvileetle,
  roostart,
  delegoat,
  cameraleon
]
