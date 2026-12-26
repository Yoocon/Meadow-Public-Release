/* More of them, for apps that many home servers run. */
import { pair, onHead, decal, curl, ball, tube, drum, block, leaf, part, side } from './kit.js'
import { make, four, eyes } from './designs.js'

/* Home Assistant: a beaver whose flat tail is a light switch */
const BEAVER = { at: [0, 0, 0], size: [0.27, 0.23, 0.26] }
const PADDLE = [
  [-0.1, 0],
  [-0.3, 0.2],
  [-0.35, 0.55],
  [-0.25, 0.86],
  [0, 0.95],
  [0.25, 0.86],
  [0.35, 0.55],
  [0.3, 0.2],
  [0.1, 0]
]
const beavolt = make('beavolt', 'Beavolt', { face: -0.75, middle: 0.02, shadow: [0.46, 0.8] }, [
  part('body', null, [0, 0.4, -0.02], [ball([0.36, 0.33, 0.46], [0, 0, 0], (x, y) => (y < -0.14 ? 'brown' : 'bark'))]),
  part(
    'head',
    'body',
    [0, 0.12, 0.46],
    [
      ball(BEAVER.size, BEAVER.at, 'bark'),
      ball([0.17, 0.12, 0.12], [0, -0.07, 0.2], (x, y, z) => (y > 0.04 && z > 0.03 && Math.abs(x) < 0.05 ? 'line' : 'brown')),
      block([0.055, 0.065, 0.018], [0, -0.2, 0.27], x => (Math.abs(x) < 0.007 ? 'line' : 'yellow'))
    ]
  ),
  ...eyes(BEAVER, 0.6, 0.3, 0.062, 'tired', 'cream'),
  ...pair((s, k) =>
    part(
      `ear${k}`,
      'head',
      [s * 0.19, 0.17, -0.06],
      [ball([0.075, 0.075, 0.04], [0, 0.02, 0], (x, y, z) => (z > 0.01 && Math.hypot(x, y) < 0.045 ? 'rose' : 'bark'))]
    )
  ),
  ...four(0.23, 0.26, -0.24, (k, x, z) =>
    part(
      `leg${k}`,
      'body',
      [x, -0.22, z],
      [
        tube(
          [
            [0, 0.03, 0, 0.11],
            [0, -0.13, 0.05, 0.08]
          ],
          (_, y) => (y < -0.09 ? 'line' : 'bark')
        )
      ]
    )
  ),
  part(
    'tail',
    'body',
    [0, 0.0, -0.4],
    [
      leaf(
        PADDLE,
        [0, 0, 0],
        (x, y, edge) => {
          if (edge > 0.93 || y < 0.2) return 'line'
          const [u, v] = [x, y - 0.56]
          if (Math.abs(u) > 0.185 || Math.abs(v) > 0.27)
            return Math.abs(((u + v) * 9) % 1) < 0.14 || Math.abs(((u - v) * 9) % 1) < 0.14 ? 'line' : 'navy'
          if (Math.min(0.185 - Math.abs(u), 0.27 - Math.abs(v)) < 0.016) return 'stone'
          if (Math.hypot(u, Math.abs(v) - 0.2) < 0.02) return 'gray'
          return Math.abs(u) < 0.055 && Math.abs(v) < 0.12 ? 'dark' : 'white'
        },
        { thick: 0.05 }
      )
    ],
    [-0.22, 0, 0]
  ),
  part('toggle', 'tail', [0, 0.56, 0.03], [block([0.036, 0.05, 0.08], [0, 0, 0.07], 'yellow')], [-0.5, 0, 0])
])

/* Nextcloud: a sheep whose wool is a cloud, with files stuck in it */
const EWE = { at: [0, 0, 0], size: [0.17, 0.2, 0.2] }
const puff = (x, y) => (y < -0.1 ? 'stone' : 'white')
const file = (at, turn, color, lines) =>
  leaf(
    [
      [-0.15, -0.16],
      [-0.15, 0.15],
      [-0.13, 0.19],
      [-0.03, 0.19],
      [-0.01, 0.15],
      [0.15, 0.15],
      [0.15, -0.16]
    ],
    at,
    (x, y) =>
      lines && Math.abs(Math.abs(y - 0.03) - 0.04) < 0.012 && Math.abs(x) < 0.09 ? 'line' : y > 0.105 && y < 0.122 ? 'line' : color,
    { turn, thick: 0.02 }
  )
const woolder = make('woolder', 'Woolder', { face: -0.8, middle: 0.02, shadow: [0.54, 0.8] }, [
  part('body', null, [0, 0.66, -0.04], [ball([0.44, 0.3, 0.54], [0, 0, 0], puff, { cut: -0.2, sides: 9 })]),
  part(
    'wool',
    'body',
    [0, 0.04, 0],
    [
      ball([0.27, 0.25, 0.26], [0.2, 0.16, 0.16], 'white', { sides: 7 }),
      ball([0.3, 0.28, 0.28], [-0.14, 0.2, -0.14], 'white', { sides: 7 }),
      ball([0.2, 0.18, 0.2], [0.24, 0.08, -0.3], 'white', { sides: 6 }),
      ball([0.19, 0.17, 0.2], [-0.3, 0.06, 0.22], 'white', { sides: 6 })
    ]
  ),
  part(
    'files',
    'wool',
    [0, 0.32, 0],
    [
      file([0.02, 0.16, 0.1], [-0.15, 0.1, -0.2], 'yellow'),
      file([-0.02, 0.24, -0.08], [-0.15, -0.1, 0.14], 'blue'),
      file([0.26, 0.1, -0.08], [-0.2, 0.25, -0.5], 'cream', true)
    ]
  ),
  part('head', 'body', [0, 0.02, 0.6], [ball(EWE.size, EWE.at, 'dark'), ball([0.17, 0.12, 0.15], [0, 0.19, -0.04], 'white', { sides: 6 })]),
  part(
    'jaw',
    'head',
    [0, -0.1, 0.1],
    [
      ball([0.12, 0.09, 0.1], [0, 0, 0.04], (x, y, z) =>
        z > 0.03 && Math.hypot(Math.abs(x) - 0.04, y - 0.02) < 0.016
          ? 'line'
          : z > 0.03 && Math.abs(y + 0.03) < 0.01 && Math.abs(x) < 0.06
            ? 'line'
            : 'navy'
      )
    ]
  ),
  ...eyes(EWE, 0.6, 0.16, 0.055, 'tired', 'cream'),
  ...pair((s, k) =>
    part(`ear${k}`, 'head', [s * 0.15, 0.07, -0.04], [ball([0.12, 0.045, 0.06], [s * 0.08, -0.03, 0], 'dark')], [0, 0, -s * 0.3])
  ),
  ...four(0.22, 0.3, -0.3, (k, x, z) =>
    part(
      `leg${k}`,
      'body',
      [x, -0.16, z],
      [
        tube(
          [
            [0, 0, 0, 0.07],
            [0, -0.43, 0, 0.06]
          ],
          (_, y) => (y < -0.36 ? 'line' : 'dark')
        )
      ]
    )
  ),
  part('tail', 'body', [0, 0.04, -0.56], [ball([0.13, 0.12, 0.13], [0, 0, 0], 'white', { sides: 6 })])
])

/* Paperless: a pangolin whose scales are sheets of paper */
const PANG = { at: [0, 0, 0], size: [0.17, 0.16, 0.2] }
const BACK = { at: [0, 0.02, 0], size: [0.36, 0.34, 0.56] }
const sheet = (host, around, up, w, h, color = 'white', tilt = 0.24) => {
  const { at, turn } = onHead(host, around, up, -0.02)
  return leaf(
    [
      [-w, -h],
      [-w, h],
      [w, h],
      [w, -h]
    ],
    at,
    (x, y) =>
      Math.abs(x) > w * 0.9 || y < -h * 0.9
        ? 'gray'
        : Math.abs(x) < w * 0.62 && y < h * 0.3 && Math.abs((((y + h) / 0.062) % 1) - 0.5) < 0.16
          ? 'gray'
          : color,
    { turn: [turn[0] - tilt, turn[1], turn[2]], thick: 0.012 }
  )
}
const pagolin = make('pagolin', 'Pagolin', { face: -0.95, middle: -0.12, shadow: [0.46, 0.98] }, [
  part(
    'body',
    null,
    [0, 0.5, 0],
    [
      ball(BACK.size, BACK.at, (x, y) => (y < -0.12 ? 'rose' : 'stone')),
      ...pair(s => [0.35, 0.95, 1.57, 2.2, 2.8].map((a, i) => sheet(BACK, s * a, 0.12, 0.15, 0.15, i === 3 ? 'cream' : 'white'))).flat(),
      ...pair(s => [0.65, 1.4, 2.2].map((a, i) => sheet(BACK, s * a, 0.72, 0.17, 0.14, i === 1 && s > 0 ? 'yellow' : 'white'))).flat()
    ]
  ),
  part(
    'sheets',
    'body',
    [0, 0.35, 0],
    [
      [0.24, 0.12],
      [0, 0.03],
      [-0.25, -0.2]
    ].map(([z, t]) =>
      leaf(
        [
          [-0.15, -0.15],
          [-0.15, 0.15],
          [0.15, 0.15],
          [0.15, -0.15]
        ],
        [0, 0.03 - z * z * 0.7, z],
        (x, y) =>
          Math.abs(x) > 0.135 || Math.abs(y) > 0.135 || (Math.abs(x) < 0.09 && Math.abs(((y / 0.062 + 9) % 1) - 0.5) < 0.16)
            ? 'gray'
            : 'white',
        { turn: [-1.45 + t, 0, 0], thick: 0.012 }
      )
    )
  ),
  part(
    'head',
    'body',
    [0, 0.0, 0.6],
    [
      ball(PANG.size, PANG.at, 'rose'),
      tube(
        [
          [0, -0.02, 0.1, 0.11],
          [0, -0.08, 0.36, 0.045]
        ],
        (x, y, z) => (z > 0.35 ? 'line' : 'rose')
      ),
      sheet(PANG, 0, 1.0, 0.12, 0.12, 'white', 0.1)
    ]
  ),
  ...eyes(PANG, 0.7, 0.16, 0.042),
  ...four(0.22, 0.32, -0.28, (k, x, z) =>
    part(
      `leg${k}`,
      'body',
      [x, -0.2, z],
      [
        tube(
          [
            [0, 0, 0, 0.11],
            [0, -0.23, 0.05, 0.08]
          ],
          (_, y) => (y < -0.18 ? 'line' : 'rose')
        )
      ]
    )
  ),
  part(
    'tail',
    'body',
    [0, -0.04, -0.5],
    [
      tube(
        [
          [0, 0.04, 0.04, 0.23, 0.18],
          [0, -0.1, -0.3, 0.19, 0.12],
          [0.05, -0.2, -0.54, 0.13, 0.08],
          [0.16, -0.24, -0.74, 0.05, 0.04]
        ],
        'stone'
      ),
      ...[
        [0, 0.12, -0.12, 0.17, 0.35],
        [0.01, 0.03, -0.34, 0.15, 0.42],
        [0.05, -0.08, -0.5, 0.12, 0.35],
        [0.1, -0.14, -0.64, 0.08, 0.2]
      ].map(([x, y, z, w, t], i) =>
        leaf(
          [
            [-w, -0.13],
            [-w, 0.13],
            [w, 0.13],
            [w, -0.13]
          ],
          [x, y, z],
          (a, b) =>
            Math.abs(a) > w * 0.9 || b < -0.115 || (Math.abs(a) < w * 0.6 && Math.abs(((b / 0.062 + 9) % 1) - 0.5) < 0.16)
              ? 'gray'
              : i === 2
                ? 'sky'
                : 'white',
          { turn: [-1.57 + t, Math.PI, 0], thick: 0.012 }
        )
      )
    ]
  )
])

/* Cameras (Frigate): a meerkat on guard with a security camera on its head */
const KAT = { at: [0, 0, 0], size: [0.21, 0.19, 0.2] }
const meercam = make('meercam', 'Meercam', { face: -0.6, middle: 0, shadow: [0.42, 0.5] }, [
  part(
    'body',
    null,
    [0, 0.55, 0],
    [
      tube(
        [
          [0, -0.3, -0.02, 0.27, 0.25],
          [0, -0.02, 0, 0.25, 0.22],
          [0, 0.34, 0.03, 0.14, 0.13]
        ],
        (x, y, z) => (z > 0.09 && Math.abs(x) < 0.15 ? 'cream' : z < 0 && Math.abs(((y * 6 + 9) % 1) - 0.5) < 0.14 ? 'bark' : 'brown')
      )
    ]
  ),
  part(
    'head',
    'body',
    [0, 0.52, 0.05],
    [
      ball(KAT.size, KAT.at, (x, y) => (y < -0.04 ? 'cream' : 'brown')),
      tube(
        [
          [0, -0.05, 0.12, 0.1],
          [0, -0.08, 0.3, 0.045]
        ],
        (x, y, z) => (z > 0.29 ? 'line' : 'cream')
      ),
      ...pair(s =>
        decal(
          KAT,
          s * 0.6,
          0.12,
          [0.085, 0.075],
          (x, y) => (Math.hypot(x, y) > 0.044 && Math.hypot(x / 0.08, y / 0.068) < 1 ? 'line' : null),
          0.1
        )
      )
    ]
  ),
  ...eyes(KAT, 0.6, 0.12, 0.046, 'plain', 'yellow'),
  ...pair((s, k) => part(`ear${k}`, 'head', [s * 0.2, 0.04, -0.05], [ball([0.05, 0.06, 0.04], [0, 0, 0], 'line')])),
  part(
    'camera',
    'head',
    [0, 0.2, -0.02],
    [
      block([0.05, 0.05, 0.07], [0, 0, 0], 'gray'),
      block([0.14, 0.12, 0.27], [0, 0.16, 0.02], (x, y, z) =>
        z > 0.25
          ? Math.hypot(x, y) < 0.045
            ? 'blue'
            : Math.hypot(x, y) < 0.09
              ? 'line'
              : Math.hypot(x - 0.105, y + 0.09) < 0.02
                ? 'red'
                : 'navy'
          : Math.abs(z + 0.14) < 0.012
            ? 'gray'
            : 'white'
      ),
      block([0.165, 0.015, 0.33], [0, 0.295, 0.07], 'white')
    ],
    [0.12, 0, 0]
  ),
  ...pair((s, k) =>
    part(
      `arm${k}`,
      'body',
      [s * 0.17, 0.16, 0.08],
      [
        tube(
          [
            [0, 0, 0, 0.065],
            [s * 0.05, -0.16, 0.08, 0.055],
            [-s * 0.06, -0.24, 0.17, 0.045]
          ],
          (x, y) => (y < -0.22 ? 'line' : 'brown')
        )
      ]
    )
  ),
  ...pair((s, k) =>
    part(
      `leg${k}`,
      'body',
      [s * 0.17, -0.42, 0.04],
      [ball([0.13, 0.15, 0.15], [0, 0.06, 0], 'brown'), ball([0.09, 0.05, 0.17], [s * 0.02, -0.08, 0.12], 'brown')]
    )
  ),
  part(
    'tail',
    'body',
    [0, -0.36, -0.2],
    [
      tube(
        [
          [0, 0, 0, 0.07],
          [0.12, -0.1, -0.2, 0.055],
          [0.38, -0.12, -0.26, 0.045],
          [0.6, -0.06, -0.1, 0.03]
        ],
        x => (x > 0.48 ? 'line' : 'brown')
      )
    ]
  )
])

/* Docker and Portainer: a camel whose humps are shipping containers */
const CAMEL = { at: [0, 0, 0], size: [0.16, 0.15, 0.2] }
const box = color => (x, y, z) => {
  if (Math.abs(x) > 0.27) return Math.abs(z) < 0.01 || Math.abs(Math.abs(z) - 0.09) < 0.012 ? 'line' : Math.abs(y) > 0.16 ? 'line' : color
  return Math.abs(y) > 0.165 ? 'line' : Math.abs(((x * 11 + 9) % 1) - 0.5) < 0.13 ? 'line' : color
}
const stackamel = make('stackamel', 'Stackamel', { face: -0.85, middle: 0.1, shadow: [0.46, 0.86] }, [
  part('body', null, [0, 0.72, -0.08], [ball([0.29, 0.24, 0.52], [0, 0, 0], (x, y) => (y < -0.12 ? 'cream' : 'brown'))]),
  part(
    'humps',
    'body',
    [0, 0.2, 0],
    [
      block([0.3, 0.2, 0.19], [0, 0.17, 0.2], box('red')),
      block([0.3, 0.2, 0.19], [0, 0.17, -0.21], box('blue')),
      ...[0.2, -0.21].map(z =>
        tube(
          [
            [-0.31, -0.09, z, 0.035],
            [0, 0, z, 0.035],
            [0.31, -0.09, z, 0.035]
          ],
          'bark'
        )
      )
    ]
  ),
  part('top', 'humps', [0.03, 0.38, -0.15], [block([0.3, 0.2, 0.19], [0, 0.2, 0], box('yellow'))], [0, 0.16, 0]),
  part(
    'head',
    'body',
    [0, 0.46, 0.84],
    [
      tube(
        [
          [0, -0.5, -0.4, 0.17, 0.16],
          [0, -0.5, -0.16, 0.13],
          [0, -0.24, -0.02, 0.1],
          [0, -0.02, -0.02, 0.1]
        ],
        'brown'
      ),
      ball(CAMEL.size, CAMEL.at, 'brown'),
      ball([0.09, 0.07, 0.09], [0, 0.14, -0.05], 'bark')
    ]
  ),
  part(
    'jaw',
    'head',
    [0, -0.05, 0.14],
    [
      ball([0.13, 0.11, 0.15], [0, 0, 0.06], (x, y, z) =>
        z > 0.06 && Math.hypot(Math.abs(x) - 0.05, y - 0.03) < 0.018
          ? 'line'
          : z > 0 && Math.abs(y + 0.03 - Math.abs(x) * 0.2) < 0.011
            ? 'line'
            : 'cream'
      )
    ]
  ),
  ...eyes(CAMEL, 0.75, 0.24, 0.05, 'tired', 'white'),
  ...pair((s, k) =>
    part(
      `ear${k}`,
      'head',
      [s * 0.12, 0.1, -0.09],
      [
        leaf(
          side(
            [
              [-0.03, -0.02],
              [0.03, 0.12],
              [0.09, 0.1],
              [0.06, -0.03]
            ],
            s
          ),
          [0, 0, 0],
          'brown'
        )
      ]
    )
  ),
  ...four(0.17, 0.32, -0.32, (k, x, z) =>
    part(
      `leg${k}`,
      'body',
      [x, -0.12, z],
      [
        tube(
          [
            [0, 0, 0, 0.1],
            [0, -0.28, 0.02, 0.06],
            [0, -0.53, 0, 0.075]
          ],
          (_, y) => (y < -0.48 ? 'line' : 'brown')
        )
      ]
    )
  ),
  part(
    'tail',
    'body',
    [0, 0.06, -0.5],
    [
      tube(
        [
          [0, 0, 0, 0.03],
          [0, -0.16, -0.08, 0.025],
          [0, -0.3, -0.08, 0.045]
        ],
        (_, y) => (y < -0.22 ? 'line' : 'brown')
      )
    ]
  )
])

/* The front door (Nginx Proxy Manager, Caddy, Traefik): a porcupine with a castle gate for quills */
const PORC = { at: [0, 0, 0], size: [0.24, 0.21, 0.23] }
const bars = (z, lean, wide, high, n, color) =>
  [...Array(n)].map((_, i) => {
    const a = (i / (n - 1)) * 2 - 1
    const h = high * Math.sqrt(1 - a * a * 0.55)
    return tube(
      [
        [a * wide * 0.72, 0, z, 0.034],
        [a * wide, h * 0.8, z - lean * 0.8, 0.034],
        [a * wide * 1.09, h, z - lean, 0.006]
      ],
      (x, y) => (y > h * 0.82 ? 'white' : color)
    )
  })
const rail = (z, y, wide, sag) =>
  tube(
    [
      [-wide, y - sag, z, 0.03],
      [0, y, z, 0.03],
      [wide, y - sag, z, 0.03]
    ],
    'gray'
  )
const portcupine = make('portcupine', 'Portcupine', { face: -0.55, middle: 0, shadow: [0.52, 0.74] }, [
  part('body', null, [0, 0.36, -0.04], [ball([0.38, 0.31, 0.48], [0, 0, 0], (x, y) => (y < -0.12 ? 'purple' : 'navy'))]),
  part(
    'quills',
    'body',
    [0, 0.1, 0],
    [
      ...bars(0.06, 0.12, 0.5, 0.92, 6, 'navy'),
      rail(0.05, 0.36, 0.45, 0.02),
      rail(0.01, 0.62, 0.5, 0.06),
      ...bars(-0.24, 0.3, 0.32, 0.72, 3, 'dark'),
      block([0.1, 0.09, 0.045], [0, 0.48, 0.1], (x, y) =>
        Math.hypot(x, y - 0.015) < 0.027 || (Math.abs(x) < 0.012 && y < 0.015 && y > -0.055) ? 'line' : 'yellow'
      )
    ]
  ),
  part(
    'head',
    'body',
    [0, -0.02, 0.48],
    [
      ball(PORC.size, PORC.at, 'purple'),
      ball([0.13, 0.1, 0.12], [0, -0.06, 0.18], (x, y, z) =>
        y > 0.02 && z > 0.05 && Math.abs(x) < 0.05 ? 'line' : z > 0 && Math.abs(y + 0.045) < 0.01 && Math.abs(x) < 0.07 ? 'line' : 'white'
      )
    ]
  ),
  ...eyes(PORC, 0.6, 0.24, 0.055, 'cross', 'white'),
  ...pair((s, k) => part(`ear${k}`, 'head', [s * 0.18, 0.13, -0.05], [ball([0.06, 0.06, 0.035], [0, 0, 0], 'navy')])),
  ...four(0.24, 0.26, -0.26, (k, x, z) =>
    part(
      `leg${k}`,
      'body',
      [x, -0.18, z],
      [
        tube(
          [
            [0, 0.02, 0, 0.11],
            [0, -0.13, 0.04, 0.085]
          ],
          (_, y) => (y < -0.1 ? 'line' : 'purple')
        )
      ]
    )
  ),
  part(
    'tail',
    'body',
    [0, 0, -0.46],
    [
      tube(
        [
          [0, 0, 0, 0.1],
          [0, 0.02, -0.2, 0.03]
        ],
        'navy'
      )
    ]
  )
])

/* Letters and signs on small things: rows of a picture, # is ink */
const stamp = (rows, x, y, dot) =>
  rows[Math.floor(((rows.length * dot) / 2 - y) / dot)]?.[Math.floor((x + (rows[0].length * dot) / 2) / dot)] === '#'

/* Pi-hole: an anteater that eats ads, with the hole they vanish into on its side */
const ANT = { at: [0, 0, 0], size: [0.16, 0.16, 0.2] }
const adeater = make('adeater', 'Adeater', { face: -0.95, middle: 0.14, shadow: [0.44, 1.0] }, [
  part(
    'body',
    null,
    [0, 0.54, -0.06],
    [
      ball([0.32, 0.31, 0.52], [0, 0, 0], (x, y, z) => {
        if (Math.abs(x) > 0.12 && Math.hypot(y - 0.02, z + 0.04) < 0.2)
          return curl(z + 0.04, y - 0.02, 0.09, 0.19, 0.017) ? 'purple' : 'line'
        return z > 0.22 && Math.abs(y - 0.3 + z * 0.75) < 0.06 ? 'white' : y < -0.18 ? 'dark' : 'gray'
      })
    ]
  ),
  part(
    'head',
    'body',
    [0, 0.04, 0.58],
    [
      tube(
        [
          [0, -0.04, -0.2, 0.2],
          [0, 0, 0, 0.16]
        ],
        'gray'
      ),
      ball(ANT.size, ANT.at, 'gray'),
      tube(
        [
          [0, 0, 0.1, 0.13],
          [0, -0.1, 0.32, 0.085],
          [0, -0.25, 0.54, 0.05]
        ],
        (x, y, z) => (z > 0.54 ? 'line' : 'stone')
      )
    ]
  ),
  part(
    'tongue',
    'head',
    [0, -0.27, 0.56],
    [
      tube(
        [
          [0, 0, 0, 0.022],
          [0, -0.09, 0.1, 0.02],
          [0, -0.06, 0.2, 0.018]
        ],
        'red'
      ),
      ...pair(s =>
        leaf(
          [
            [-0.19, -0.14],
            [-0.19, 0.14],
            [0.19, 0.14],
            [0.19, -0.14]
          ],
          [s * 0.12, 0.06, 0.13],
          (x, y) =>
            stamp(['.#..##.', '#.#.#.#', '###.#.#', '#.#.#.#', '#.#.##.'], x, y, 0.036)
              ? 'red'
              : Math.abs(x) > 0.172 || Math.abs(y) > 0.122
                ? 'red'
                : 'white',
          { thick: 0.014, turn: [0, s * 0.9, 0] }
        )
      )
    ]
  ),
  ...eyes(ANT, 0.85, 0.2, 0.042),
  ...pair((s, k) => part(`ear${k}`, 'head', [s * 0.11, 0.12, -0.05], [ball([0.05, 0.06, 0.03], [0, 0, 0], 'dark')])),
  ...four(0.2, 0.3, -0.3, (k, x, z) =>
    part(
      `leg${k}`,
      'body',
      [x, -0.2, z],
      [
        tube(
          [
            [0, 0, 0, 0.11],
            [0, -0.27, 0.03, 0.085]
          ],
          (_, y) => (y < -0.21 ? 'line' : z > 0 ? 'white' : 'dark')
        )
      ]
    )
  ),
  part(
    'tail',
    'body',
    [0, 0.06, -0.46],
    [
      leaf(
        [
          [-0.1, 0.02],
          [-0.02, 0.2],
          [0.24, 0.34],
          [0.62, 0.26],
          [0.78, -0.06],
          [0.56, -0.34],
          [0.36, -0.2],
          [0.14, -0.14]
        ],
        [0, 0, 0],
        (x, y) => (Math.abs(((x * 0.8 - y) * 7) % 1) < 0.2 ? 'line' : 'dark'),
        { thick: 0.09 }
      )
    ],
    [0, Math.PI / 2, 0]
  )
])

/* Uptime Kuma: a possum, because possums play dead. It wears a heart monitor */
const POSS = { at: [0, 0, 0], size: [0.2, 0.18, 0.2] }
const beat = z => {
  const t = (z * 2.1 + 9) % 1
  return t < 0.3 ? 0 : t < 0.4 ? (t - 0.3) * 1.3 : t < 0.55 ? 0.13 - (t - 0.4) * 1.6 : t < 0.65 ? -0.11 + (t - 0.55) * 1.1 : 0
}
const upossum = make('upossum', 'Upossum', { face: -0.95, middle: 0, shadow: [0.42, 0.82] }, [
  part(
    'body',
    null,
    [0, 0.44, -0.04],
    [
      ball([0.31, 0.29, 0.48], [0, 0, 0], (x, y, z) => {
        if (Math.abs(z) > 0.31) return 'stone'
        if (Math.abs(z) > 0.28) return 'white'
        return Math.abs(x) > 0.1 && Math.abs(y - 0.02 - beat(z)) < 0.027 ? 'green' : 'dark'
      })
    ]
  ),
  part(
    'head',
    'body',
    [0, 0.08, 0.52],
    [
      ball(POSS.size, POSS.at, 'white'),
      tube(
        [
          [0, -0.03, 0.1, 0.13],
          [0, -0.07, 0.36, 0.035]
        ],
        (x, y, z) => (z > 0.34 ? 'rose' : Math.abs(y + 0.09 - z * 0.05) < 0.012 && z > 0.16 ? 'line' : 'white')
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
          POSS,
          s * 0.62,
          0.2,
          [0.1, 0.09],
          (x, y) =>
            Math.hypot(x + 0.014, y - 0.014) < 0.015
              ? 'light'
              : Math.hypot(x, y) < 0.05
                ? 'line'
                : Math.hypot(x / 0.08, y / 0.068) < 1
                  ? 'stone'
                  : null,
          0.1
        )
      ]
    )
  ),
  ...pair((s, k) =>
    part(
      `ear${k}`,
      'head',
      [s * 0.14, 0.13, -0.05],
      [{ ...drum(0.1, 0.02, [s * 0.03, 0.06, 0], (x, y, z) => (z < -0.05 ? 'rose' : 'line'), { sides: 7 }), turn: [Math.PI / 2, 0, 0] }],
      [0, s * 0.3, 0]
    )
  ),
  ...four(0.2, 0.26, -0.26, (k, x, z) =>
    part(
      `leg${k}`,
      'body',
      [x, -0.18, z],
      [
        tube(
          [
            [0, 0, 0, 0.09],
            [0, -0.2, 0.05, 0.06]
          ],
          (_, y) => (y < -0.14 ? 'rose' : 'stone')
        )
      ]
    )
  ),
  part(
    'tail',
    'body',
    [0, 0.06, -0.42],
    [
      tube(
        [
          [0, 0, 0, 0.06],
          [0, 0.04, -0.24, 0.05],
          [0, 0.32, -0.36, 0.042],
          [0, 0.56, -0.2, 0.036],
          [0, 0.46, -0.02, 0.03],
          [0, 0.32, -0.12, 0.02]
        ],
        (x, y, z) => (y < 0.06 && z > -0.14 ? 'line' : 'rose')
      )
    ]
  )
])

/* Ollama: a parrot, it talks back. A prompt on its belly, a speech bubble for a crest */
const POLL = { at: [0, 0, 0], size: [0.24, 0.22, 0.22] }
const parrompt = make('parrompt', 'Parrompt', { face: -0.55, middle: 0, shadow: [0.44, 0.46] }, [
  part(
    'body',
    null,
    [0, 0.5, 0],
    [
      ball([0.31, 0.36, 0.28], [0, 0, 0], 'teal'),
      block(
        [0.2, 0.16, 0.05],
        [0, -0.03, 0.25],
        (x, y, z) =>
          Math.abs(x) > 0.175 || Math.abs(y) > 0.135 || z < 0
            ? 'stone'
            : stamp(['#......', '.#.....', '..#....', '.#.....', '#..###.'], x + 0.02, y, 0.04)
              ? 'green'
              : 'line',
        { turn: [-0.12, 0, 0] }
      )
    ]
  ),
  part(
    'head',
    'body',
    [0, 0.45, 0.04],
    [
      ball(POLL.size, POLL.at, (x, y, z) => (z > 0.06 && y < 0.08 && y > -0.12 && Math.abs(x) > 0.05 ? 'white' : 'teal')),
      tube(
        [
          [0, 0.04, 0.14, 0.1],
          [0, 0.03, 0.29, 0.075],
          [0, -0.12, 0.34, 0.012]
        ],
        'yellow'
      )
    ]
  ),
  part('jaw', 'head', [0, -0.06, 0.14], [ball([0.06, 0.05, 0.08], [0, -0.03, 0.06], 'line')]),
  ...eyes(POLL, 0.72, 0.1, 0.046, 'tired'),
  part(
    'crest',
    'head',
    [0, 0.18, -0.04],
    [
      leaf(
        [
          [-0.24, 0.12],
          [-0.3, 0.18],
          [-0.3, 0.42],
          [-0.24, 0.48],
          [0.24, 0.48],
          [0.3, 0.42],
          [0.3, 0.18],
          [0.24, 0.12]
        ],
        [0, 0, 0],
        (x, y, e) => (e > 0.9 || [-0.15, 0, 0.15].some(d => Math.hypot(x - d, y - 0.3) < 0.042) ? 'line' : 'white'),
        { thick: 0.04 }
      ),
      leaf(
        [
          [-0.02, -0.03],
          [-0.13, 0.14],
          [0.05, 0.14]
        ],
        [0, 0, 0],
        'line'
      )
    ],
    [-0.08, 0, 0]
  ),
  ...pair((s, k) =>
    part(
      `wing${k}`,
      'body',
      [s * 0.27, 0.16, -0.02],
      [
        leaf(
          side(
            [
              [-0.08, 0.06],
              [0.04, 0.08],
              [0.16, -0.1],
              [0.17, -0.34],
              [0.08, -0.54],
              [-0.04, -0.3]
            ],
            s
          ),
          [0, 0, 0],
          (x, y) => (y < -0.36 ? 'blue' : y < -0.16 ? 'yellow' : 'deep'),
          { thick: 0.05 }
        )
      ],
      [0, s * 0.9, s * 0.18]
    )
  ),
  part(
    'tail',
    'body',
    [0, -0.22, -0.2],
    [-1, 0, 1].map(i =>
      leaf(
        [
          [-0.07, 0.04],
          [0.07, 0.04],
          [0.06, -0.4],
          [0, -0.5],
          [-0.06, -0.4]
        ],
        [i * 0.07, 0, i ? 0 : 0.02],
        ['yellow', 'red', 'blue'][i + 1],
        { turn: [0.95, 0, i * 0.22], thick: 0.02 }
      )
    )
  ),
  ...pair((s, k) =>
    part(
      `leg${k}`,
      'body',
      [s * 0.14, -0.32, 0.04],
      [
        tube(
          [
            [0, 0.02, 0, 0.07],
            [0, -0.12, 0, 0.04]
          ],
          'teal'
        ),
        ...[-1, 1].map(t =>
          tube(
            [
              [0, -0.14, 0, 0.035],
              [t * 0.07, -0.15, 0.15, 0.022]
            ],
            'line'
          )
        )
      ]
    )
  )
])

/* RustDesk: a monkey with its hands on another computer, a mouse pointer at the end of its tail */
const MAC = { at: [0, 0, 0], size: [0.24, 0.22, 0.21] }
const HEAD = [
  [0, 0],
  [0, -0.52],
  [0.38, -0.36]
]
const macursor = make('macursor', 'Macursor', { face: -0.6, middle: -0.05, shadow: [0.5, 0.6] }, [
  part(
    'body',
    null,
    [0, 0.42, -0.04],
    [ball([0.28, 0.35, 0.26], [0, 0, 0], (x, y, z) => (z > 0.12 && Math.abs(x) < 0.16 ? 'cream' : 'yellow'))]
  ),
  part(
    'head',
    'body',
    [0, 0.44, 0.08],
    [
      ball(MAC.size, MAC.at, (x, y, z) =>
        z > 0.03 && (Math.hypot(Math.abs(x) - 0.09, y - 0.04) < 0.1 || Math.hypot(x / 1.3, y + 0.08) < 0.12) ? 'sky' : 'yellow'
      ),
      ball([0.13, 0.09, 0.09], [0, -0.08, 0.17], (x, y, z) =>
        (z > 0.03 && Math.hypot(Math.abs(x) - 0.03, y - 0.045) < 0.014) || (z > 0 && Math.abs(y + 0.015) < 0.01 && Math.abs(x) < 0.08)
          ? 'line'
          : 'sky'
      )
    ]
  ),
  ...eyes(MAC, 0.42, 0.2, 0.046, 'plain'),
  ...pair((s, k) =>
    part(`ear${k}`, 'head', [s * 0.24, 0, -0.03], [ball([0.06, 0.08, 0.04], [0, 0, 0], (x, y, z) => (z > 0 ? 'sky' : 'yellow'))])
  ),
  part(
    'screen',
    'body',
    [0, -0.03, 0.42],
    [
      block([0.23, 0.16, 0.03], [0, 0, 0], (x, y, z) =>
        z < 0
          ? 'stone'
          : Math.abs(x) > 0.205 || Math.abs(y) > 0.135
            ? 'line'
            : y > 0.09
              ? 'white'
              : x < -0.02 && x > -0.17 && y < 0.05 && y > -0.08
                ? 'white'
                : Math.hypot(x - 0.1, y + 0.02) < 0.045
                  ? 'red'
                  : 'blue'
      )
    ],
    [-0.3, 0, 0]
  ),
  ...pair((s, k) =>
    part(
      `arm${k}`,
      'body',
      [s * 0.24, 0.14, 0.04],
      [
        tube(
          [
            [0, 0, 0, 0.075],
            [s * 0.1, -0.2, 0.14, 0.06],
            [s * 0.0, -0.17, 0.38, 0.055]
          ],
          (x, y, z) => (z > 0.32 ? 'sky' : 'yellow')
        )
      ]
    )
  ),
  ...pair((s, k) =>
    part(
      `leg${k}`,
      'body',
      [s * 0.2, -0.26, 0.04],
      [ball([0.13, 0.13, 0.19], [0, 0.02, 0.04], 'yellow'), ball([0.08, 0.05, 0.15], [s * 0.05, -0.1, 0.22], 'sky')]
    )
  ),
  part(
    'tail',
    'body',
    [0, -0.18, -0.2],
    [
      tube(
        [
          [0, 0, 0, 0.05],
          [0.2, 0.0, -0.2, 0.045],
          [0.46, 0.22, -0.2, 0.04],
          [0.48, 0.56, -0.12, 0.036],
          [0.56, 0.76, -0.1, 0.034]
        ],
        'yellow'
      )
    ]
  ),
  part(
    'pointer',
    'tail',
    [0.56, 0.76, -0.1],
    [
      leaf(HEAD, [-0.14, 0.48, 0.02], (x, y, e) => (e > 0.76 ? 'line' : 'white'), { thick: 0.045 }),
      leaf(
        [
          [-0.05, 0.1],
          [0.07, 0.05],
          [0.14, -0.13],
          [0.03, -0.17]
        ],
        [0.01, 0.04, 0.02],
        (x, y, e) => (e > 0.72 ? 'line' : 'white')
      )
    ]
  )
])

/* n8n: a ferret, long enough to run cable. Every block of its back does one step and hands on to the next */
const FERR = { at: [0, 0, 0], size: [0.17, 0.15, 0.19] }
const step = (n, z, y, color, sign) =>
  part(
    `step${n}`,
    'body',
    [0, y, z],
    [
      block([0.23, 0.2, 0.19], [0, 0, 0], (a, b, c) => {
        if (Math.abs(a) < 0.19 || Math.abs(c) > 0.16 || Math.abs(b) > 0.17) return color
        return stamp(sign, a > 0 ? -c : c, b, 0.04) ? 'white' : color
      })
    ]
  )
const wire = (z, y) =>
  pair(s =>
    tube(
      [
        [s * 0.13, y, z + 0.12, 0.034],
        [s * 0.15, y + 0.05, z, 0.034],
        [s * 0.13, y, z - 0.12, 0.034]
      ],
      'line'
    )
  )
const ferrelay = make('ferrelay', 'Ferrelay', { face: -1.05, middle: -0.12, shadow: [0.36, 1.08] }, [
  part(
    'body',
    null,
    [0, 0.46, 0],
    [
      ...wire(0.12, 0.04),
      ...wire(-0.36, 0.04),
      tube(
        [
          [0, 0.02, 0.5, 0.16],
          [0, 0.03, -0.7, 0.13]
        ],
        'brown'
      )
    ]
  ),
  step(1, 0.36, 0, 'red', ['..##.', '.##..', '####.', '..##.', '.##..', '.#...']),
  step(2, -0.12, 0.08, 'teal', ['.....', '#####', '.....', '#####', '.....', '#####']),
  step(3, -0.6, 0, 'purple', ['.....', '....#', '...##', '#.##.', '###..', '.#...']),
  part(
    'head',
    'body',
    [0, 0.16, 0.66],
    [
      tube(
        [
          [0, -0.12, -0.16, 0.14],
          [0, 0, 0, 0.13]
        ],
        'cream'
      ),
      ball(FERR.size, FERR.at, (x, y, z) => (z > 0 && Math.abs(y - 0.035) < 0.05 && Math.abs(x) > 0.03 ? 'bark' : 'cream')),
      tube(
        [
          [0, -0.03, 0.1, 0.1],
          [0, -0.05, 0.25, 0.05]
        ],
        (x, y, z) => (z > 0.25 ? 'rose' : 'white')
      )
    ]
  ),
  ...eyes(FERR, 0.72, 0.22, 0.04, 'plain', 'white'),
  ...pair((s, k) => part(`ear${k}`, 'head', [s * 0.12, 0.12, -0.06], [ball([0.055, 0.055, 0.03], [0, 0, 0], 'bark')])),
  ...four(0.17, 0.38, -0.6, (k, x, z) =>
    part(
      `leg${k}`,
      'body',
      [x, -0.16, z],
      [
        tube(
          [
            [0, 0, 0, 0.09],
            [0, -0.24, 0.04, 0.07]
          ],
          (_, y) => (y < -0.2 ? 'line' : 'bark')
        )
      ]
    )
  ),
  part(
    'tail',
    'body',
    [0, 0.04, -0.8],
    [
      tube(
        [
          [0, 0, 0, 0.07],
          [0, 0.06, -0.16, 0.06],
          [0, 0.26, -0.26, 0.035]
        ],
        'bark'
      ),
      block([0.075, 0.06, 0.06], [0, 0.34, -0.28], 'line'),
      ...pair(s => block([0.014, 0.05, 0.022], [s * 0.035, 0.44, -0.28], 'stone'))
    ]
  )
])

/* Tailscale and WireGuard: a badger that lives in its own tunnel, and lets nobody in without a badge */
const BADGE = { at: [0, 0, 0], size: [0.22, 0.19, 0.24] }
const pipe = (x, y, z) => {
  const r = Math.hypot(x, z)
  if (Math.abs(y) > 0.39 && r < 0.4) return r < 0.32 ? 'line' : 'gray'
  const ring = Math.floor((y + 0.4) / 0.2)
  return Math.abs(((y + 0.4) / 0.2) % 1) < 0.1 || Math.abs((Math.atan2(x, z) * 1.6 + ring * 0.5 + 9) % 1) < 0.05 ? 'gray' : 'stone'
}
const badgeway = make('badgeway', 'Badgeway', { face: -0.85, middle: 0, shadow: [0.54, 0.76] }, [
  part('body', null, [0, 0.5, -0.1], [{ ...drum(0.44, 0.4, [0, 0, 0], pipe, { sides: 10 }), turn: [Math.PI / 2, 0, 0] }]),
  part('chest', 'body', [0, 0, 0], [ball([0.29, 0.27, 0.3], [0, -0.04, 0.34], (x, y) => (y < -0.1 ? 'line' : 'navy'))]),
  part(
    'head',
    'body',
    [0, 0.04, 0.68],
    [
      ball(BADGE.size, BADGE.at, x => (Math.abs(x) > 0.06 && Math.abs(x) < 0.155 ? 'line' : 'white')),
      tube(
        [
          [0, -0.04, 0.14, 0.12],
          [0, -0.07, 0.32, 0.055]
        ],
        (x, y, z) => (z > 0.31 ? 'line' : 'white')
      )
    ]
  ),
  ...eyes(BADGE, 0.55, 0.2, 0.05, 'cross', 'yellow'),
  ...pair((s, k) =>
    part(`ear${k}`, 'head', [s * 0.17, 0.13, -0.08], [ball([0.055, 0.06, 0.035], [0, 0, 0], (x, y) => (y > 0.02 ? 'white' : 'line'))])
  ),
  part(
    'badge',
    'chest',
    [0.0, -0.2, 0.64],
    [
      {
        ...drum(0.09, 0.02, [0, 0, 0], (x, y, z) => (Math.hypot(x, z) < 0.035 ? 'line' : 'yellow'), { sides: 6 }),
        turn: [Math.PI / 2 - 0.2, 0, 0]
      }
    ]
  ),
  ...four(0.24, 0.4, -0.3, (k, x, z) =>
    part(
      `leg${k}`,
      'body',
      [x, -0.28, z],
      [
        tube(
          [
            [0, 0.02, 0, 0.12],
            [0, -0.13, 0.05, 0.1]
          ],
          'navy'
        ),
        ...(z > 0
          ? [-1, 0, 1].map(t =>
              tube(
                [
                  [t * 0.05, -0.16, 0.1, 0.025],
                  [t * 0.055, -0.19, 0.2, 0.008]
                ],
                'white'
              )
            )
          : [])
      ]
    )
  ),
  part(
    'tail',
    'body',
    [0, -0.06, -0.38],
    [
      tube(
        [
          [0, 0, 0, 0.1],
          [0, -0.04, -0.2, 0.03]
        ],
        'white'
      )
    ]
  )
])

export const MORE = [beavolt, woolder, pagolin, meercam, stackamel, portcupine, adeater, upossum, parrompt, macursor, ferrelay, badgeway]
