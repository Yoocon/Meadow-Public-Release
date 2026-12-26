/* What the creatures of ours.js and more.js share: their colours, the frame of a model, four legs, and eyes with a temper. */
import { pair, decal, DARK, part } from './kit.js'

const PAINTS = Object.fromEntries(
  Object.entries({
    navy: '#4a526b',
    dark: '#343a50',
    gray: '#949cad',
    stone: '#a9aeb6',
    white: '#f4f1e8',
    cream: '#f8dd97',
    red: '#e8573a',
    blue: '#3aa6d8',
    sky: '#8fd0ee',
    yellow: '#f7bf45',
    brown: '#c18a57',
    bark: '#93643f',
    purple: '#a883c9',
    green: '#7fb863',
    rose: '#dd9a8c',
    teal: '#62b8a8',
    deep: '#3f8f84',
    line: DARK,
    light: '#ffffff'
  }).map(([name, c]) => [name, { colors: [c], line: DARK }])
)

export const make = (id, name, more, parts) => ({ id, name, middle: 0, face: -0.6, paints: PAINTS, ...more, parts })
/** `build(name, x, z, side)` for each leg. */
export const four = (x, zFront, zBack, build) =>
  [
    ['FL', 1, zFront],
    ['FR', -1, zFront],
    ['BL', 1, zBack],
    ['BR', -1, zBack]
  ].map(([k, s, z]) => build(k, s * x, z, s))

/* Eyes are painted on. `kind` sets the temper, `white` puts a pale eye behind it for dark heads. */
const LOOKS = {
  plain: () => true,
  tired: (x, y, r) => y < r * 0.15,
  cross: (x, y, r, s) => y < r * 0.35 + x * s * 0.75
}
const eye = (r, kind, s, white) => (x, y) => {
  const open = LOOKS[kind](x, y, r, s)
  const lid = kind !== 'plain' && !open && LOOKS[kind](x, y - r * 0.5, r, s) && Math.abs(x) < r * 1.35
  if (lid) return 'line'
  if (!open) return null
  const d = Math.hypot(x, y)
  if (!white) return Math.hypot(x + r * 0.3, y - r * 0.3) < r * 0.3 && kind === 'plain' ? 'light' : d < r ? 'line' : null
  return d < r * 0.42 ? 'line' : d < r ? white : null
}
export const eyes = (host, around, up, r, kind = 'plain', white) =>
  pair((s, k) => part(`eye${k}`, 'head', [0, 0, 0], [decal(host, s * around, up, [r * 1.5, r * 1.5], eye(r, kind, s, white), 0.1)]))
export const mouth = (host, up, wide, color = 'line', bow = 0) =>
  decal(host, 0, up, [wide * 1.1, 0.05], (x, y) => (Math.abs(y + bow * x * x) < 0.013 && Math.abs(x) < wide ? color : null))
