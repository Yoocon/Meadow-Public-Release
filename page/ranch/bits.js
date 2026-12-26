/* The small things that fly around for a moment: dust, drops, sparks, and the signs over a head. Low poly like the rest. */
import { ball, tube, leaf, block, drum } from './kit.js'

const PAINTS = Object.fromEntries(
  Object.entries({
    white: '#ffffff',
    dust: '#e9dcc0',
    water: '#6fc4f0',
    spark: '#ffd24a',
    red: '#e8473a',
    blue: '#3f8fe0',
    ink: '#33364a',
    gray: '#8d93a6',
    green: '#5fae47',
    paper: '#fff8e2',
    smoke: '#d5d9e4',
    gold: '#f7bf45',
    bark: '#a8703f',
    pink: '#f08fa8',
    flame: '#ff8a2b'
  }).map(([n, c]) => [n, { colors: [c], line: '#33364a' }])
)
const bit = (id, shapes) => ({ id, name: id, middle: 0, shadow: [0, 0], paints: PAINTS, parts: [{ name: 'all', at: [0, 0, 0], shapes }] })
/** A sign in one colour with a pale edge, so it reads on grass and on sky. */
const sign = (strokes, color) => [
  ...strokes.map(points =>
    tube(
      points.map(([x, y, t]) => [x, y, -0.03, t + 0.035, 0.03]),
      'white'
    )
  ),
  ...strokes.map(points =>
    tube(
      points.map(([x, y, t]) => [x, y, 0.02, t, 0.035]),
      color
    )
  )
]
const star = (n, r, inner) =>
  [...Array(n * 2)].map((_, i) => {
    const a = (i / n) * Math.PI
    const k = i % 2 ? inner : r
    return [Math.sin(a) * k, Math.cos(a) * k]
  })

/* The two letters on an ad, as lines from here to there */
const AD = [
  [-0.12, -0.085, -0.075, 0.03],
  [-0.075, 0.03, -0.03, -0.085],
  [-0.1, -0.05, -0.05, -0.05],
  [0.03, -0.085, 0.03, 0.03],
  [0.03, 0.03, 0.085, 0.005],
  [0.085, 0.005, 0.085, -0.06],
  [0.085, -0.06, 0.03, -0.085]
]
const near = (x, y, [a, b, c, d]) => {
  const t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2)))
  return Math.hypot(x - a - (c - a) * t, y - b - (d - b) * t)
}

export const BITS = {
  dust: bit('dust', [ball([0.1, 0.09, 0.1], [0, 0, 0], 'dust', { sides: 6 })]),
  smoke: bit('smoke', [ball([0.12, 0.11, 0.12], [0, 0, 0], 'smoke', { sides: 6 })]),
  drop: bit('drop', [ball([0.045, 0.07, 0.045], [0, 0, 0], 'water', { taper: 0.5, sides: 5 })]),
  spark: bit('spark', [leaf(star(4, 0.13, 0.035), [0, 0, 0], 'spark', { thick: 0.03 })]),
  bang: bit(
    'bang',
    sign(
      [
        [
          [0, 0.02, 0.035],
          [0, 0.26, 0.055]
        ],
        [
          [0, -0.12, 0.045],
          [0, -0.1, 0.045]
        ]
      ],
      'red'
    )
  ),
  // A red balloon that says from afar where somebody needs help
  help: bit('help', [
    ball(
      [0.36, 0.4, 0.36],
      [0, 0, 0],
      (x, y, z) =>
        z > 0 && ((Math.abs(x) < 0.03 + Math.max(0, y) * 0.09 && y > -0.05 && y < 0.24) || Math.hypot(x, y + 0.16) < 0.05)
          ? 'white'
          : 'red',
      { taper: -0.1, sides: 9 }
    ),
    ball([0.06, 0.05, 0.06], [0, -0.42, 0], 'red', { sides: 5 }),
    tube(
      [
        [0, -0.44, 0, 0.012],
        [0.05, -0.62, 0, 0.012],
        [-0.03, -0.8, 0, 0.012],
        [0.02, -0.98, 0, 0.01]
      ],
      'white'
    )
  ]),
  ask: bit(
    'ask',
    sign(
      [
        [
          [-0.1, 0.17, 0.035],
          [-0.03, 0.27, 0.035],
          [0.09, 0.23, 0.035],
          [0.08, 0.12, 0.035],
          [0, 0.06, 0.035],
          [0, -0.01, 0.035]
        ],
        [
          [0, -0.13, 0.04],
          [0, -0.11, 0.04]
        ]
      ],
      'blue'
    )
  ),
  zed: bit(
    'zed',
    sign(
      [
        [
          [-0.09, 0.1, 0.022],
          [0.09, 0.1, 0.022]
        ],
        [
          [0.09, 0.1, 0.022],
          [-0.09, -0.09, 0.022]
        ],
        [
          [-0.09, -0.09, 0.022],
          [0.09, -0.09, 0.022]
        ]
      ],
      'blue'
    )
  ),
  tick: bit('tick', [
    {
      ...drum(0.2, 0.03, [0, 0.03, 0], (x, y, z) => (Math.hypot(x, z) < 0.165 ? 'green' : 'white'), { sides: 10 }),
      turn: [Math.PI / 2, 0, 0]
    },
    tube(
      [
        [-0.09, 0.03, 0.05, 0.028],
        [-0.02, -0.04, 0.05, 0.028],
        [0.1, 0.11, 0.05, 0.028]
      ],
      'white'
    )
  ]),
  note: bit('note', [
    ...sign(
      [
        [
          [0.02, -0.08, 0.018],
          [0.02, 0.18, 0.018],
          [0.12, 0.12, 0.02]
        ]
      ],
      'ink'
    ),
    ball([0.06, 0.045, 0.04], [-0.02, -0.09, 0.03], 'ink', { sides: 6 })
  ]),
  apple: bit('apple', [
    ball([0.11, 0.105, 0.11], [0, 0, 0], 'red', { sides: 6 }),
    tube(
      [
        [0, 0.08, 0, 0.014],
        [0.02, 0.17, 0, 0.01]
      ],
      'bark'
    )
  ]),
  leaf: bit('leaf', [
    leaf(
      [
        [-0.09, 0],
        [0, 0.045],
        [0.1, 0],
        [0, -0.045]
      ],
      [0, 0, 0],
      'green',
      { thick: 0.012 }
    )
  ]),
  petal: bit('petal', [
    leaf(
      [
        [-0.05, 0],
        [0, 0.045],
        [0.055, 0],
        [0, -0.04]
      ],
      [0, 0, 0],
      'pink',
      { thick: 0.012 }
    )
  ]),
  straw: bit('straw', [
    tube(
      [
        [-0.1, 0, 0, 0.013],
        [0.1, 0.02, 0, 0.011]
      ],
      'gold'
    )
  ]),
  flutter: bit('flutter', [
    leaf(
      [
        [0, -0.03],
        [-0.13, 0.12],
        [-0.16, 0.02],
        [-0.07, -0.1]
      ],
      [0, 0, 0],
      'spark',
      { thick: 0.012 }
    ),
    leaf(
      [
        [0, -0.03],
        [0.13, 0.12],
        [0.16, 0.02],
        [0.07, -0.1]
      ],
      [0, 0, 0],
      'spark',
      { thick: 0.012 }
    ),
    tube(
      [
        [0, -0.08, 0.01, 0.014],
        [0, 0.07, 0.01, 0.014]
      ],
      'ink'
    )
  ]),
  letter: bit('letter', [
    block([0.15, 0.1, 0.015], [0, 0, 0], (x, y) => (Math.abs(y - Math.abs(x) * 0.65 + 0.03) < 0.012 ? 'gray' : 'paper')),
    ball([0.03, 0.03, 0.015], [0, -0.03, 0.02], 'red', { sides: 6 })
  ]),
  box: bit('box', [
    block([0.13, 0.12, 0.13], [0, 0, 0], (x, y, z) => {
      const u = Math.abs(z) > 0.129 ? x : z
      return Math.max(Math.abs(u) / 0.13, Math.abs(y) / 0.12) > 0.76 ? 'bark' : 'gold'
    })
  ]),
  popup: bit('popup', [
    block([0.19, 0.14, 0.012], [0, 0, 0], (x, y) =>
      y > 0.065
        ? Math.abs(Math.abs(x - 0.14) - Math.abs(y - 0.1)) < 0.012 && Math.abs(x - 0.14) < 0.028
          ? 'white'
          : 'red'
        : Math.abs(x) > 0.172 || y < -0.122
          ? 'ink'
          : AD.some(line => near(x, y, line) < 0.0165)
            ? 'ink'
            : 'white'
    )
  ]),
  photo: bit('photo', [
    block([0.12, 0.14, 0.01], [0, 0, 0], (x, y) =>
      Math.abs(x) < 0.09 && y > -0.07 && y < 0.11 ? (y < -0.01 + Math.sin(x * 30) * 0.02 ? 'green' : 'water') : 'white'
    )
  ]),
  coin: bit('coin', [
    { ...drum(0.1, 0.02, [0, 0, 0], (x, y, z) => (Math.hypot(x, z) < 0.07 ? 'spark' : 'gold'), { sides: 9 }), turn: [Math.PI / 2, 0, 0] }
  ]),
  // For the scenes: a ball, a fire of a few logs, a flag to walk behind
  ball: bit('ball', [
    ball(
      [0.16, 0.16, 0.16],
      [0, 0, 0],
      (x, y) => {
        const a = (Math.atan2(y, x) / Math.PI) * 3 + 9
        return Math.hypot(x, y) < 0.045 ? 'white' : ['red', 'white', 'water'][Math.floor(a) % 3]
      },
      { sides: 9 }
    )
  ]),
  fire: bit('fire', [
    ...[-1, 1].map(s =>
      tube(
        [
          [-0.3 * s, 0.05, 0.06, 0.055],
          [0.3 * s, 0.09, -0.02, 0.05]
        ],
        'bark'
      )
    ),
    tube(
      [
        [-0.05, 0.05, 0.2, 0.055],
        [0.03, 0.12, -0.12, 0.05]
      ],
      'bark'
    ),
    ...[0, 1, 2, 3, 4, 5, 6].map(i => {
      const a = (i / 7) * Math.PI * 2
      return ball([0.075, 0.06, 0.075], [Math.sin(a) * 0.36, 0.03, Math.cos(a) * 0.3], 'gray', { sides: 5 })
    }),
    ball([0.19, 0.34, 0.15], [0, 0.4, 0], 'flame', { taper: 0.85, sides: 6 }),
    ball([0.11, 0.2, 0.1], [-0.13, 0.3, 0.05], 'flame', { taper: 0.85, sides: 5 }),
    ball([0.1, 0.18, 0.1], [0.14, 0.27, 0.05], 'flame', { taper: 0.85, sides: 5 }),
    ball([0.11, 0.2, 0.1], [0, 0.27, 0.12], 'spark', { taper: 0.8, sides: 5 })
  ]),
  flag: bit('flag', [
    tube(
      [
        [0, -0.42, 0, 0.02],
        [0, 0.34, 0, 0.018]
      ],
      'bark'
    ),
    leaf(
      [
        [0, 0.34],
        [0.4, 0.22],
        [0, 0.08]
      ],
      [0, 0, 0.01],
      x => (x < 0.14 ? 'white' : 'red'),
      { thick: 0.015 }
    )
  ]),
  shield: bit('shield', [
    leaf(
      [
        [-0.13, 0.12],
        [0, 0.17],
        [0.13, 0.12],
        [0.11, -0.06],
        [0, -0.17],
        [-0.11, -0.06]
      ],
      [0, 0, 0],
      (x, y, d) => (d > 0.78 ? 'white' : x > 0 ? 'blue' : 'water'),
      { thick: 0.03 }
    )
  ])
}

/** Keeps the flying bits. All plain numbers; the picture is drawn by meadow.js. */
export function createBits(random = Math.random) {
  const list = []
  const roll = (a, b) => a + random() * (b - a)
  /** kind, where, how it flies and for how long. `size` grows to `grow` times by the end. */
  const add = (kind, x, y, z, more = {}) => {
    if (list.length < 90)
      list.push({ kind, x, y, z, vx: 0, vy: 0, vz: 0, fall: 0, spin: 0, turn: 0, size: 1, grow: 1, life: 1, age: 0, ...more })
  }
  return {
    list,
    add,
    dust(x, z, hard) {
      for (let i = 0; i < Math.min(9, 3 + hard * 1.4); i++) {
        const a = roll(0, 6.3)
        const v = roll(0.5, 1) * (0.5 + hard * 0.22)
        add('dust', x + Math.sin(a) * 0.25, 0.05, z + Math.cos(a) * 0.2, {
          vx: Math.sin(a) * v,
          vz: Math.cos(a) * v * 0.6,
          vy: roll(0.4, 1),
          fall: 1.2,
          size: roll(0.6, 1.1),
          grow: 1.7,
          life: roll(0.4, 0.7)
        })
      }
    },
    splash(x, z, hard) {
      for (let i = 0; i < 10 + hard * 2; i++) {
        const a = roll(0, 6.3)
        add('drop', x + Math.sin(a) * 0.3, 0.05, z + Math.cos(a) * 0.25, {
          vx: Math.sin(a) * roll(0.4, 1.6),
          vz: Math.cos(a) * roll(0.2, 0.9),
          vy: roll(1.6, 2.4 + hard * 0.4),
          fall: 9,
          size: roll(0.8, 1.6),
          life: roll(0.5, 0.8)
        })
      }
    },
    fountain(x, y, z) {
      for (let i = 0; i < 14; i++) {
        const a = roll(0, 6.3)
        add('drop', x, y + i * 0.02, z, {
          vx: Math.sin(a) * roll(0.2, 0.8),
          vz: Math.cos(a) * roll(0.2, 0.5),
          vy: roll(2.2, 3.4),
          fall: 6.5,
          size: roll(0.7, 1.2),
          life: 1
        })
      }
    },
    sparks(x, y, z, n = 6) {
      for (let i = 0; i < n; i++) {
        const a = roll(0, 6.3)
        add('spark', x, y, z + 0.1, {
          vx: Math.sin(a) * roll(0.6, 1.6),
          vy: Math.cos(a) * roll(0.6, 1.6) + 0.6,
          fall: 3,
          spin: roll(-7, 7),
          size: roll(0.5, 1),
          grow: 0.2,
          life: roll(0.4, 0.75)
        })
      }
    },
    step(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i]
        if ((b.age += dt) >= b.life) {
          list.splice(i, 1)
          continue
        }
        if (b.age < 0) continue // comes a little later
        if (b.lying) continue
        if (b.over) {
          const o = b.over
          b.x = o.x
          b.y = o.y + o.mover.top * o.mover.squash[1] + 0.3
          b.z = o.z + 0.02
          b.turn = Math.sin(b.age * 5) * 0.08
          continue
        } // carried over a head
        if (b.burns) {
          b.size = b.burns * (1 + Math.sin(b.age * 17) * 0.05 + Math.sin(b.age * 11.3) * 0.05)
          b.turn = Math.sin(b.age * 7) * 0.03
          continue
        }
        b.vy -= b.fall * dt
        b.x += b.vx * dt
        b.y += b.vy * dt
        b.z += b.vz * dt
        b.turn += b.spin * dt
        if (b.flaps) b.turn = Math.sin(b.age * 26) * 0.35
        if (b.flit) {
          b.x += Math.sin(b.age * 5) * 0.5 * dt
          b.turn = Math.sin(b.age * 26) * 0.35
        }
        const { floor = 0.02 } = b
        if (b.y < floor && b.vy < -1.2 && b.bounce) {
          b.y = floor
          b.vy *= -b.bounce
          b.vx *= 0.8
          b.vz *= 0.8
        }
        if (b.y < floor && b.fall) {
          b.y = floor
          b.vy = 0
          b.vx *= 0.8
          b.vz *= 0.8
          b.spin *= 0.8
          if (Math.abs(b.vx) + Math.abs(b.vz) < 0.02) b.lying = true
        }
      }
    }
  }
}
