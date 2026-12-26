/* The bit of maths the models need: a place with a turn, two of those after each other, and a smooth curve. */

/** Euler turn (x, then y, then z, in radians) plus a move, as a 3 x 4 matrix. */
export function matrix(at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]) {
  const [a, b, c] = turn
  const [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)]
  return [
    cc * cb * size[0],
    (cc * sb * sa - sc * ca) * size[1],
    (cc * sb * ca + sc * sa) * size[2],
    at[0],
    sc * cb * size[0],
    (sc * sb * sa + cc * ca) * size[1],
    (sc * sb * ca - cc * sa) * size[2],
    at[1],
    -sb * size[0],
    cb * sa * size[1],
    cb * ca * size[2],
    at[2]
  ]
}

export function multiply(m, n) {
  const out = []
  for (let r = 0; r < 12; r += 4) {
    for (let c = 0; c < 4; c++) out.push(m[r] * n[c] + m[r + 1] * n[c + 4] + m[r + 2] * n[c + 8] + (c === 3 ? m[r + 3] : 0))
  }
  return out
}

/** Smooth curve through points; works for any number of values per point. */
export function smooth(points, steps, closed) {
  const n = points.length
  const pick = i => points[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]
  const out = []
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p, q, r, s] = [pick(i - 1), pick(i), pick(i + 1), pick(i + 2)]
    for (let k = 0; k < steps; k++) {
      const t = k / steps
      out.push(q.map((v, d) => v + 0.5 * t * (r[d] - p[d] + t * (2 * p[d] - 5 * v + 4 * r[d] - s[d] + t * (3 * (v - r[d]) + s[d] - p[d])))))
    }
  }
  if (!closed) out.push(points[n - 1])
  return out
}
