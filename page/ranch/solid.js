/* The low poly look: few big faces, soft shading, small painted textures, no outline.
 * This turns the data of a model (kit.js) into meshes and their textures. No library. */
import { bones } from './rig.js'
import { matrix, smooth } from './forms.js'

const TEXEL = 0.017 // size of one dot of paint on the model
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = v => {
  const l = Math.hypot(...v) || 1
  return v.map(n => n / l)
}

/* Each form gives: spot(u, v) = the smooth point, and which u and v the few corners sit on. */
const range = n => [...Array(n + 1)].map((_, i) => i / n)
const FINE = 0.011 // finer where a face is painted on
const FORMS = {
  ball({ size, box = 2, axis, taper = 0, cut = -9, sides }) {
    const big = Math.max(...size)
    const around = sides || (big > 0.55 ? 10 : big > 0.13 ? 8 : big > 0.08 ? 6 : 4)
    const rows = big > 0.3 ? 5 : big > 0.13 ? 4 : big > 0.08 ? 3 : 2
    const spot = (u, v) => {
      const [up, a] = [Math.PI * v, Math.PI * 2 * u]
      const d = [Math.sin(up) * Math.cos(a), Math.cos(up), Math.sin(up) * Math.sin(a)]
      const sum =
        axis === 'x'
          ? Math.abs(d[0]) ** box + Math.hypot(d[1], d[2]) ** box
          : Math.abs(d[0]) ** box + Math.abs(d[1]) ** box + Math.abs(d[2]) ** box
      const k = sum ** (-1 / box)
      const slim = 1 - taper * d[1] * k
      return [d[0] * k * size[0] * slim, Math.max(cut, d[1] * k * size[1]), d[2] * k * size[2] * slim]
    }
    return {
      spot,
      us: range(around),
      vs: range(rows),
      long: [Math.PI * 2 * Math.max(size[0], size[2]), Math.PI * Math.max(size[1], size[2])]
    }
  },
  tube({ points }) {
    const STEPS = 6
    const path = smooth(
      points.map(p => [p[0], p[1], p[2], p[3], p[4] ?? p[3]]),
      STEPS,
      false
    )
    const n = path.length
    const tip = (end, near) => {
      const o = norm([0, 1, 2].map(d => path[end][d] - path[near][d]))
      return [...[0, 1, 2].map(d => path[end][d] + o[d] * path[end][3] * 0.75), 1e-4, 1e-4]
    }
    const rings = [tip(0, 1), ...path, tip(n - 1, n - 2)]
    let held = null // carried along the path, so the tube never twists
    const frames = rings.map((p, i) => {
      const [a, b] = [rings[Math.max(0, i - 1)], rings[Math.min(rings.length - 1, i + 1)]]
      const t = norm([0, 1, 2].map(d => b[d] - a[d]))
      if (!held) held = cross(Math.abs(t[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], t)
      const along = held[0] * t[0] + held[1] * t[1] + held[2] * t[2]
      const side = (held = norm(held.map((v, d) => v - t[d] * along)))
      return { p, side, up: cross(t, side) }
    })
    const last = rings.length - 1
    const spot = (u, v) => {
      const at = Math.min(last - 1e-6, v * last)
      const [i, f] = [Math.floor(at), at % 1]
      const [c, s] = [Math.cos(Math.PI * 2 * u), Math.sin(Math.PI * 2 * u)]
      const on = k => {
        const { p, side, up } = frames[k]
        return [0, 1, 2].map(d => p[d] + side[d] * c * p[3] + up[d] * s * p[4])
      }
      const [a, b] = [on(i), on(i + 1)]
      return a.map((q, d) => q + (b[d] - q) * f)
    }
    const thick = Math.max(...points.map(p => p[3]))
    const length = points.slice(1).reduce((sum, p, i) => sum + Math.hypot(...[0, 1, 2].map(d => p[d] - points[i][d])), 0)
    return {
      spot,
      us: range(thick < 0.035 ? 3 : thick < 0.07 ? 3 : thick < 0.2 ? 5 : 8),
      vs: [0, ...points.map((_, i) => (i * STEPS + 1) / last), 1],
      long: [Math.PI * 2 * thick, length + thick]
    }
  }
}

/** A round slab with a flat top and bottom: size = [radius, half its height]. `base` widens or narrows the bottom. */
FORMS.drum = ({ size: [r, h], base = 1, sides = 10 }) => ({
  spot: (u, v) => {
    const wide = v < 1 / 3 ? v * 3 : v < 2 / 3 ? 1 + (base - 1) * (v * 3 - 1) : base * (3 - v * 3)
    const y = v < 1 / 3 ? h : v < 2 / 3 ? h * (3 - v * 6) : -h
    return [Math.cos(Math.PI * 2 * u) * r * wide, y, Math.sin(Math.PI * 2 * u) * r * wide]
  },
  us: range(sides),
  vs: range(3),
  long: [Math.PI * 2 * r, r * 3]
})

/** A block with six flat sides. `top` makes the upper side smaller. All sides share one picture, two rows of three. */
function blockMesh({ size, top = 1 }, paint) {
  const SIDES = [
    [0, 1, 2],
    [0, 1, -2],
    [2, 1, 0],
    [2, 1, -0.5],
    [0, 2, 1],
    [0, 2, -1]
  ] // across, up, looking along
  const spot = (f, u, v) => {
    const p = [0, 0, 0]
    const [a, b, c] = SIDES[f]
    const axis = c === -0.5 ? 0 : Math.abs(c)
    p[a] = (u * 2 - 1) * size[a]
    p[b] = (v * 2 - 1) * size[b]
    p[axis] = (c < 0 ? -1 : 1) * size[axis]
    const slim = 1 + ((top - 1) * (p[1] / size[1] + 1)) / 2
    return [p[0] * slim, p[1], p[2] * slim]
  }
  const cell = Math.min(90, Math.ceil((Math.max(...size) * 2) / 0.013))
  const [w, h] = [cell * 3, cell * 2]
  const texture = bake(w, h, (u, v) => {
    const [x, y] = [Math.round(u * (w - 1)), Math.round(v * (h - 1))]
    return paint(spot(Math.floor(y / cell) * 3 + Math.floor(x / cell), (x % cell) / (cell - 1), (y % cell) / (cell - 1)))
  })
  const pos = []
  const uv = []
  const tri = []
  for (let f = 0; f < 6; f++) {
    const at = pos.length
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1]
    ]) {
      pos.push(spot(f, u, v))
      uv.push([((f % 3) * cell + u * (cell - 1)) / (w - 1), (Math.floor(f / 3) * cell + v * (cell - 1)) / (h - 1)])
    }
    const middle = spot(f, 0.5, 0.5)
    const n = cross(
      [0, 1, 2].map(d => pos[at + 1][d] - pos[at][d]),
      [0, 1, 2].map(d => pos[at + 2][d] - pos[at][d])
    )
    const out = n[0] * middle[0] + n[1] * middle[1] + n[2] * middle[2] > 0
    tri.push(
      ...(out
        ? [
            [at, at + 1, at + 2],
            [at, at + 2, at + 3]
          ]
        : [
            [at, at + 2, at + 1],
            [at, at + 3, at + 2]
          ])
    )
  }
  return { pos, uv, tri, texture }
}

/** A flat leaf: a front and a back that meet in the outline. */
function leafMesh(shape, paint) {
  const { outline, thick = 0.03, grain = TEXEL } = shape
  const n = outline.length
  const c = [0, 1].map(d => outline.reduce((s, p) => s + p[d], 0) / n)
  const [low, high] = [Math.min, Math.max].map(f => [0, 1].map(d => f(...outline.map(p => p[d]))))
  const uv = p => [0, 1].map(d => (p[d] - low[d]) / (high[d] - low[d]))
  const pos = [[c[0], c[1], thick], [c[0], c[1], -thick], ...outline.map(p => [p[0], p[1], 0])]
  const tri = []
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    tri.push([0, 2 + i, 2 + j], [1, 2 + j, 2 + i])
  }
  const reach = (x, y) => {
    // how close to the edge, 0 in the middle
    const [dx, dy] = [x - c[0], y - c[1]]
    let s = 0
    for (let i = 0; i < n; i++) {
      const [a, b] = [outline[i], outline[(i + 1) % n]]
      const [ex, ey, ax, ay] = [b[0] - a[0], b[1] - a[1], a[0] - c[0], a[1] - c[1]]
      const den = ax * ey - ay * ex
      if (den) s = Math.max(s, (dx * ey - dy * ex) / den)
    }
    return Math.min(1, s)
  }
  const [w, h] = [0, 1].map(d => Math.max(4, Math.ceil((high[d] - low[d]) / grain)))
  const texture = bake(
    w,
    h,
    (u, v) => {
      const [x, y] = [low[0] + u * (high[0] - low[0]), low[1] + v * (high[1] - low[1])]
      return paint([x, y, reach(x, y)])
    },
    shape.grain
  )
  return { pos, uv: pos.map(uv), tri, texture, edge: shape.edge }
}

/** Shaped by hand: rows of corners. `rows` are [along, half its width, front or top, back or bottom]; `ring` is the outline of one row, x and depth from -1 to 1.
 * Runs up the body, or with axis 'z' from back to front. Every side is truly flat, so a painted edge can follow a real one. */
const RING = [
  [0.45, 1],
  [1, 0.4],
  [1, -0.4],
  [0.45, -1],
  [-0.45, -1],
  [-1, -0.4],
  [-1, 0.4],
  [-0.45, 1]
]
function loftMesh({ rows, ring = RING, axis = 'y', edge = 0.5, grain = FINE }, paint) {
  const n = ring.length
  const corner = (r, k) => {
    const [along, wide, front, back] = rows[r]
    const [x, d] = ring[k % n]
    const deep = (front + back) / 2 + (d * (front - back)) / 2
    return axis === 'y' ? [x * wide, along, deep] : [x * wide, deep, along]
  }
  const same = (p, q) => Math.hypot(...p.map((v, d) => v - q[d])) < 1e-4
  const flats = []
  for (let r = 0; r < rows.length - 1; r++) {
    // A row that closes to a point on the same level is a lid: one flat side with many corners
    const lid = [r, r + 1].find(q => rows[q][1] === 0 && Math.abs(rows[r][0] - rows[r + 1][0]) < 1e-4)
    if (lid !== undefined) {
      flats.push(ring.map((_, k) => corner(lid === r ? r + 1 : r, lid === r ? n - 1 - k : k)))
      continue
    }
    for (let k = 0; k < n; k++) {
      const left = ring[k][0] + ring[(k + 1) % n][0] < 0 // both halves are cut the same way
      const four = [corner(r, k), corner(r, k + 1), corner(r + 1, k + 1), corner(r + 1, k)]
      const turned = left ? [...four.slice(1), four[0]] : four
      const real = turned.filter((p, i) => !same(p, turned[(i + 1) % 4]))
      if (real.length > 2) flats.push(real)
    }
  }
  return { ...flatMesh(flats, paint, grain), edge }
}

/** Flat sides, each with its own piece of one picture, seen straight on: what is painted there stays where it belongs. */
function flatMesh(flats, paint, dot) {
  const pieces = flats.map(list => {
    let n = [0, 0, 0]
    for (let i = 1; i < list.length - 1; i++)
      n = cross(
        [0, 1, 2].map(d => list[i][d] - list[0][d]),
        [0, 1, 2].map(d => list[i + 1][d] - list[0][d])
      ).map((v, d) => v + n[d])
    n = norm(n)
    const across = norm(cross(Math.abs(n[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], n))
    const up = cross(n, across)
    const middle = [0, 1, 2].map(d => list.reduce((t, p) => t + p[d], 0) / list.length)
    const on = list.map(p => [across, up].map(a => a.reduce((t, v, d) => t + v * (p[d] - middle[d]), 0)))
    const [x0, y0, x1, y1] = [
      Math.min(...on.map(p => p[0])),
      Math.min(...on.map(p => p[1])),
      Math.max(...on.map(p => p[0])),
      Math.max(...on.map(p => p[1]))
    ]
    return { list, on, across, up, middle, x0, y0, w: Math.ceil((x1 - x0) / dot) + 3, h: Math.ceil((y1 - y0) / dot) + 3 }
  })
  const order = [...pieces].sort((a, b) => b.h - a.h)
  const wide = Math.max(...pieces.map(p => p.w), Math.ceil(Math.sqrt(pieces.reduce((t, p) => t + p.w * p.h, 0)) * 1.1))
  let [x, y, row] = [0, 0, 0]
  for (const p of order) {
    if (x + p.w > wide) {
      x = 0
      y += row
      row = 0
    }
    p.x = x
    p.y = y
    x += p.w
    row = Math.max(row, p.h)
  }
  const high = y + row
  const data = new Float32Array(wide * high * 3)
  const [pos, uv, tri] = [[], [], []]
  for (const p of pieces) {
    const place = (c, r) => {
      const [a, b] = [p.x0 + (c - 1) * dot, p.y0 + (r - 1) * dot]
      return paint(p.middle.map((v, d) => v + p.across[d] * a + p.up[d] * b))
    }
    for (let r = 0; r < p.h; r++)
      for (let c = 0; c < p.w; c++) {
        const four = [
          [-0.25, -0.25],
          [0.25, -0.25],
          [-0.25, 0.25],
          [0.25, 0.25]
        ].map(([a, b]) => place(c + a, r + b)) // soft edges of the paint
        for (let d = 0; d < 3; d++) data[((p.y + r) * wide + p.x + c) * 3 + d] = (four[0][d] + four[1][d] + four[2][d] + four[3][d]) / 4
      }
    const at = pos.length
    p.list.forEach((q, i) => {
      pos.push(q)
      uv.push([(p.x + 1 + (p.on[i][0] - p.x0) / dot) / (wide - 1), (p.y + 1 + (p.on[i][1] - p.y0) / dot) / (high - 1)])
    })
    for (let i = 1; i < p.list.length - 1; i++) tri.push([at, at + i, at + i + 1])
  }
  return { pos, uv, tri, texture: { data, w: wide, h: high } }
}

function bake(w, h, color, soft) {
  const data = new Float32Array(w * h * 3)
  if (soft) {
    const plain = color
    color = (u, v) => {
      const four = [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1]
      ].map(([a, b]) => plain(u + (a * 0.25) / (w - 1), v + (b * 0.25) / (h - 1)))
      return [0, 1, 2].map(d => (four[0][d] + four[1][d] + four[2][d] + four[3][d]) / 4)
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(color(w > 1 ? x / (w - 1) : 0, h > 1 ? y / (h - 1) : 0), (y * w + x) * 3)
  return { data, w, h }
}

function gridMesh(shape, paint, dot) {
  const { spot, us, vs, long } = FORMS[shape.form](shape)
  const pos = []
  const uv = []
  const tri = []
  for (const v of vs)
    for (const u of us) {
      pos.push(spot(u, v))
      uv.push([u, v])
    }
  const row = us.length
  for (let r = 0; r < vs.length - 1; r++)
    for (let i = 0; i < row - 1; i++) {
      const [a, b, c, d] = [r * row + i, r * row + i + 1, (r + 1) * row + i, (r + 1) * row + i + 1]
      if (r > 0) tri.push([a, b, c])
      if (r < vs.length - 2) tri.push([b, d, c])
    }
  const [w, h] = long.map(l => Math.max(4, Math.min(300, Math.ceil(l / dot))))
  const mesh = { pos, uv, tri, texture: bake(w, h, (u, v) => paint(spot(u, v))) }
  if (shape.folded) {
    // the same corners in a second place, for something that folds (gpu.js moves between them)
    const other = shape.folded.spot || FORMS.tube(shape.folded).spot
    mesh.folded = { pos: mesh.uv.map(([u, v]) => other(u, v)), uv, tri, texture: bake(w, h, (u, v) => shape.folded.color(other(u, v))) }
  }
  return mesh
}

/** Put it in its place, turn all faces outward and give shared corners one soft normal. */
function finish(mesh, shape, turned) {
  const m = matrix(shape.at, shape.turn)
  const pos = mesh.pos.map(p => [0, 4, 8].map(r => m[r] * p[0] + m[r + 1] * p[1] + m[r + 2] * p[2] + m[r + 3]))
  let volume = 0
  const face = mesh.tri.map(([a, b, c]) => {
    const n = cross(
      [0, 1, 2].map(d => pos[b][d] - pos[a][d]),
      [0, 1, 2].map(d => pos[c][d] - pos[a][d])
    )
    volume += pos[a][0] * n[0] + pos[a][1] * n[1] + pos[a][2] * n[2]
    return n
  })
  const flip = turned || (volume < 0 ? -1 : 1)
  if (mesh.edge !== undefined) return halfCrisp(mesh, pos, face, flip)
  if (shape.form === 'drum' || shape.form === 'block') return crisp(mesh, pos, face, flip)
  const key = p => p.map(v => Math.round(v * 1e3)).join()
  const sum = new Map()
  mesh.tri.forEach((t, i) =>
    t.forEach(k => {
      const q = sum.get(key(pos[k])) || [0, 0, 0]
      for (let d = 0; d < 3; d++) q[d] += face[i][d] * flip
      sum.set(key(pos[k]), q)
    })
  )
  return {
    pos: Float32Array.from(pos.flat()),
    uv: Float32Array.from(mesh.uv.flat()),
    texture: mesh.texture,
    flip,
    nor: Float32Array.from(pos.flatMap(p => norm(sum.get(key(p)) || [0, 1, 0]))),
    tri: Uint16Array.from(mesh.tri.flatMap(([a, b, c]) => (flip < 0 ? [a, c, b] : [a, b, c])))
  }
}

/** Between flat and round: every side shows, and still the shade runs softly over it. `edge` 0 is round, 1 is flat. */
function halfCrisp(mesh, pos, face, flip) {
  const key = p => p.map(v => Math.round(v * 1e3)).join()
  const sum = new Map()
  mesh.tri.forEach((t, i) => {
    for (const k of new Set(t.map(k => key(pos[k])))) {
      const q = sum.get(k) || [0, 0, 0]
      face[i].forEach((v, d) => {
        q[d] += v * flip
      })
      sum.set(k, q)
    }
  })
  const all = { pos: [], uv: [], nor: [], tri: [], seen: new Map() }
  mesh.tri.forEach((t, i) =>
    (flip < 0 ? [t[0], t[2], t[1]] : t).forEach(k => {
      const own = norm(face[i].map(v => v * flip))
      const nor = norm(norm(sum.get(key(pos[k]))).map((v, d) => v * (1 - mesh.edge) + own[d] * mesh.edge))
      const id = k + ':' + key(nor)
      if (!all.seen.has(id)) {
        all.seen.set(id, all.pos.length)
        all.pos.push(pos[k])
        all.uv.push(mesh.uv[k])
        all.nor.push(nor)
      }
      all.tri.push(all.seen.get(id))
    })
  )
  return {
    pos: Float32Array.from(all.pos.flat()),
    uv: Float32Array.from(all.uv.flat()),
    nor: Float32Array.from(all.nor.flat()),
    tri: Uint16Array.from(all.tri),
    texture: mesh.texture
  }
}

/** Slabs and blocks keep their edges: a corner is only soft between sides that nearly line up. */
function crisp(mesh, pos, face, flip) {
  const out = face.map(n => norm(n.map(v => v * flip)))
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-3
  const all = { pos: [], uv: [], nor: [], tri: [] }
  mesh.tri.forEach((t, i) =>
    (flip < 0 ? [t[0], t[2], t[1]] : t).forEach(k => {
      const sum = [0, 0, 0]
      mesh.tri.forEach((o, j) => {
        if (out[i][0] * out[j][0] + out[i][1] * out[j][1] + out[i][2] * out[j][2] > 0.6 && o.some(q => near(pos[q], pos[k])))
          for (let d = 0; d < 3; d++) sum[d] += out[j][d]
      })
      all.tri.push(all.pos.length)
      all.pos.push(pos[k])
      all.uv.push(mesh.uv[k])
      all.nor.push(norm(sum))
    })
  )
  return {
    pos: Float32Array.from(all.pos.flat()),
    uv: Float32Array.from(all.uv.flat()),
    nor: Float32Array.from(all.nor.flat()),
    tri: Uint16Array.from(all.tri),
    texture: mesh.texture
  }
}

/** Paint names become colours; a colour that fades in dots elsewhere is a smooth blend here. */
function painter(model, shape, stuck) {
  const base = Object.fromEntries(Object.entries(model.paints).map(([n, p]) => [n, rgb(p.colors[Math.min(1, p.colors.length - 1)])]))
  const mix = name => (typeof name === 'string' ? base[name] : base[name[0]].map((v, d) => v + (base[name[1]][d] - v) * name[2]))
  const plain = p => mix(typeof shape.paint === 'function' ? shape.paint(...p) || 'line' : shape.paint)
  const own = shape.shade
    ? p => {
        const k = shape.shade(...p)
        return plain(p).map(v => v * k)
      }
    : plain
  if (!stuck.length) return own
  return p => {
    // eyes and mouths are painted onto the head itself
    const q = p.map((v, d) => v + (shape.at?.[d] || 0))
    for (const { m, size, paint } of stuck) {
      const r = q.map((v, d) => v - m[d * 4 + 3])
      const [x, y, z] = [0, 1, 2].map(c => m[c] * r[0] + m[c + 4] * r[1] + m[c + 8] * r[2])
      if (Math.abs(z) > 0.12 || Math.hypot(x / size[0], y / size[1]) > 1) continue
      const name = paint(x, y, 0)
      if (name) return mix(name)
    }
    return own(p)
  }
}

const make = (shape, paint, fine) =>
  shape.form === 'loft'
    ? loftMesh(shape, paint)
    : shape.form === 'leaf'
      ? leafMesh(shape, paint)
      : shape.form === 'block'
        ? blockMesh(shape, paint)
        : gridMesh(shape, paint, fine)

/* Closed eyes: the same meshes with a line where the eye was. Eyes are painted on a head, or balls of their own. */
const EYE = /^(mini)?eye[LR]$/i
const dark = ([r, g, b]) => r * 0.3 + g * 0.55 + b * 0.15 < 90
const lash = (x, y, w, h) => Math.abs(x) < w * 0.72 && Math.abs(y + h * 0.18 - (x / w) ** 2 * h * 0.62) < Math.max(0.012, h * 0.1)
function lids(model, shape, stuck, own) {
  if (shape.asleep) return painter(model, { ...shape, paint: shape.asleep }, stuck)
  const line = rgb(model.paints.line.colors[0])
  if (stuck.some(d => d.eye)) {
    const rest = painter(
      model,
      shape,
      stuck.filter(d => !d.eye)
    )
    const pale = rgb((model.paints.white || model.paints.cream || { colors: ['#ffffff'] }).colors.at(-1))
    return p => {
      const base = rest(p)
      const q = p.map((v, d) => v + (shape.at?.[d] || 0))
      for (const { m, size, eye } of stuck)
        if (eye) {
          const t = q.map((v, d) => v - m[d * 4 + 3])
          const [x, y, z] = [0, 1, 2].map(c => m[c] * t[0] + m[c + 4] * t[1] + m[c + 8] * t[2])
          if (Math.abs(z) < 0.12 && lash(x, y, size[0], size[1])) return dark(base) ? pale : line
        }
      return base
    }
  }
  if (shape.form !== 'ball' || typeof shape.paint !== 'function') return null
  // A ball of an eye: the skin comes down over it
  const skin = own([0, shape.size[1] * 0.95, 0])
  return p => (p[2] > 0 && lash(p[0], p[1], shape.size[0] * 0.8, shape.size[1] * 0.7) ? line : p[2] > 0 ? skin : own(p))
}

export function prepareSolid(model) {
  const decals = model.parts.flatMap(p => p.shapes.map(s => ({ ...s, eye: EYE.test(p.name) }))).filter(s => s.host)
  let faces = 0
  const parts = bones(model).parts.map(part => ({
    ...part,
    shapes: part.shapes
      .filter(s => !s.host)
      .map(shape => {
        const stuck = decals.filter(d => d.host === shape || d.host.size === shape.size).map(d => ({ ...d, m: matrix(d.at, d.turn) }))
        const paint = painter(model, shape, stuck)
        if (shape.folded) shape = { ...shape, folded: { ...shape.folded, color: painter(model, shape.folded, []) } }
        const fine = stuck.length ? FINE : TEXEL
        const plain = make(shape, paint, fine)
        const mesh = finish(plain, shape)
        if (plain.folded) {
          mesh.folded = finish(plain.folded, {}, mesh.flip)
          if (shape.folded.look) mesh.folded.nor = Float32Array.from(plain.uv.flatMap(([u, v]) => shape.folded.look(u, v)))
        }
        const closed = (shape.asleep || EYE.test(part.name) || stuck.some(d => d.eye)) && lids(model, shape, stuck, paint)
        if (closed) mesh.closed = make(shape, closed, fine).texture
        faces += mesh.tri.length / 3
        return mesh
      })
  }))
  return { ...model, parts, faces }
}
