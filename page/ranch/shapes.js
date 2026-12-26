/* The few big flat faces that the creatures of ranch-crew.js, street-crew.js, hill-crew.js and statue.js are made of: rows of corners, eyes and short legs, with painted, hard edges. */
import { DARK, part } from './kit.js'

export const hue = base => ({ colors: [base, base], line: DARK })
/** Colours that several creatures share. */
const PAINT = {
  white: hue('#f6f4ee'),
  cream: hue('#f8dd97'),
  line: { colors: [DARK], line: DARK },
  ink: hue('#20212e'),
  shine: hue('#ffffff'),
  steel: hue('#a9b0c0'),
  dark: hue('#3a3d4f')
}
/** The shared colours and its own: { name: '#rrggbb' }. */
export const paints = own => ({ ...PAINT, ...Object.fromEntries(Object.entries(own).map(([name, c]) => [name, hue(c)])) })

/* Outlines of one row of a loft (solid.js) */
export const FOUR = [
  [1, 1],
  [1, -1],
  [-1, -1],
  [-1, 1]
]
export const EIGHT = [
  [0.414, 1],
  [1, 0.414],
  [1, -0.414],
  [0.414, -1],
  [-0.414, -1],
  [-1, -0.414],
  [-1, 0.414],
  [-0.414, 1]
]
export const WIDE = [
  [0.68, 1],
  [1, 0.45],
  [1, -0.45],
  [0.55, -1],
  [-0.55, -1],
  [-1, -0.45],
  [-1, 0.45],
  [-0.68, 1]
]
export const loft = (rows, at, paint, more) => ({ form: 'loft', rows, at, paint, size: [1, 1, 1], ...more })
/** Darker toward the ground, as if painted in. */
export const low =
  (from, to, dark = 0.72) =>
  (x, y) =>
    dark + (1 - dark) * Math.max(0, Math.min(1, (y - from) / (to - from)))
/** How far out a point is on something with eight sides. */
export const octagon = (x, y) => Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) * 0.707)
/** One round dark eye with one white spot, painted on `host`. */
export const eye = (host, s, on, [x, y, z], [w, h]) =>
  part(
    `eye${s > 0 ? 'L' : 'R'}`,
    on,
    [0, 0, 0],
    [
      {
        form: 'ball',
        size: [w, h, 0.02],
        at: [s * x, y, z],
        host,
        paint: (a, b) => (Math.hypot((a + w * 0.22) / (w * 0.36), (b - h * 0.4) / (h * 0.32)) < 1 ? 'shine' : 'ink')
      }
    ]
  )
/** A short leg with four sides, hanging from its hip. */
export const stub = (w, high, paint, long = w) =>
  loft(
    [
      [-high, 0, 0, 0],
      [-high, w * 1.15, long * 1.35, -long],
      [0, w * 0.8, long * 0.8, -long * 0.8]
    ],
    [0, 0, 0],
    paint,
    { ring: FOUR, edge: 0.7, shade: low(-high, 0) }
  )
export const LEGS = [
  ['FL', 1, 1],
  ['FR', -1, 1],
  ['BL', 1, -1],
  ['BR', -1, -1]
]
