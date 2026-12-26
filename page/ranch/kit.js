/* What all creatures share: colours, faces and the shape of the data.
 *
 * A model:  { id, name, middle, shadow, paints, parts }     middle = what it turns around, shadow = half its width and length, room = how much a portrait shows, when the usual cuts something off, aside = how far to its left the middle of that picture is
 * A paint:  { colors: [shade, base, light, shine], line, glow?, vote? }   vote above 1 keeps tiny things visible
 * A part:   { name, on?, at, turn?, group?, shapes: [...] }               `on` is the part it hangs from
 * A shape may say `flat`: the way it looks, for things that lie on the face
 * A shape may say `asleep`: its paint when the eyes are shut, where the eyes are no parts of their own
 * A paint function gives a paint name, or [from, to, how far] for a colour that fades in dots
 *
 * x is their left (our right when they face us), y is up, z is forward. The floor is y = 0.
 * Every creature has a body, a head, an eyeL and eyeR and a tail or wings, plus the parts of its gear.
 * Legs are legFL, legFR, legBL, legBR. The movement system only needs these names: a part turns around its `at`. */

const glint = { colors: ['#ffffff'], line: '#ffffff', glow: true, vote: 4 }

/** Both sides at once: `make(1, 'L')` and `make(-1, 'R')`. */
export const pair = make => [make(1, 'L'), make(-1, 'R')]

/** A spot on a round head: `around` and `up` are angles seen from its middle. Things put there lie flat on it. */
export function onHead({ at, size }, around, up, sink = 0) {
  const d = [Math.sin(around) * Math.cos(up), Math.sin(up), Math.cos(around) * Math.cos(up)]
  const n = d.map((v, i) => v / size[i])
  const l = Math.hypot(...n)
  return {
    look: n.map(v => v / l),
    at: d.map((v, i) => at[i] + v * size[i] - (n[i] / l) * sink),
    turn: [-Math.asin(n[1] / l), Math.atan2(n[0], n[2]), 0]
  }
}

export const DARK = '#2c2e3d'
export const INKS = {
  navy: { colors: ['#2f3448', '#454c63', '#5a627b', '#7b849b'], line: DARK },
  white: { colors: ['#c9cfdd', '#f2f0ea', '#fffdf6', '#ffffff'], line: DARK },
  cream: { colors: ['#dcb56c', '#f8dd97', '#ffebb8', '#fff6da'], line: DARK },
  green: { colors: ['#5c9457', '#86bd6c', '#a8d688', '#c9ebaa'], line: DARK },
  ink: { colors: [DARK], line: DARK, vote: 2.2 },
  glint
}
/** From `a` to `b` while `v` runs from `start` to `end`, in dots. */
export const fade = (a, b, v, start, end) => {
  const t = (v - start) / (end - start)
  return t <= 0 ? a : t >= 1 ? b : [a, b, t]
}
export const arc = (wide, deep, thick) => [
  [-wide, deep, 0, thick],
  [0, -deep, 0.012, thick],
  [wide, deep, 0, thick]
]

/** Something flat on a round head. Where its paint gives null the head shows through. */
export function decal(head, around, up, [w, h], paint, limit = 0.32) {
  const { look, ...place } = onHead(head, around, up, -0.012)
  return { form: 'ball', size: [w, h, 0.02], ...place, paint, flat: [...look, limit], host: head }
}

/** Is this point on a curl with its middle at 0, 0? `gap` = distance between two turns. */
export const curl = (x, y, gap, reach, thick, start = 0) => {
  const r = Math.hypot(x, y)
  const t = r / gap - Math.atan2(y, x) / Math.PI / 2 + start
  return r < reach && Math.abs(t - Math.round(t)) * gap < thick
}

/* Short words for the forms. `side` mirrors an outline to one side. */
export const ball = (size, at, paint, more) => ({ form: 'ball', size, at, paint, ...more })
export const tube = (points, paint, more) => ({ form: 'tube', points, paint, ...more })
export const drum = (r, h, at, paint, more) => ({ form: 'drum', size: [r, h], at, paint, ...more })
export const block = (size, at, paint, more) => ({ form: 'block', size, at, paint, ...more })
export const leaf = (outline, at, paint, more) => ({ form: 'leaf', sharp: true, thick: 0.035, outline, at, paint, ...more })
export const part = (name, on, at, shapes, turn) => ({ name, on, at, turn, shapes })
export const side = (outline, s) => outline.map(([x, y]) => [x * s, y])
