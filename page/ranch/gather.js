/* Prepared models as plain lists of numbers, the way the graphics chip wants them. */
import { placeParts } from './rig.js'

/** All the paint of one creature side by side in one picture, tallest first. */
export function pack(textures) {
  const order = textures.map((t, i) => i).sort((a, b) => textures[b].h - textures[a].h)
  const wide = Math.max(128, ...textures.map(t => t.w), Math.ceil(Math.sqrt(textures.reduce((sum, t) => sum + t.w * t.h, 0)) * 1.06))
  const places = []
  let [x, y, row] = [0, 0, 0]
  for (const i of order) {
    const { w, h } = textures[i]
    if (x + w > wide) {
      x = 0
      y += row
      row = 0
    }
    places[i] = [x, y]
    x += w
    row = Math.max(row, h)
  }
  const [w, h] = [wide, y + row]
  const data = new Uint8Array(w * h * 4).fill(255)
  textures.forEach((t, i) => {
    for (let r = 0; r < t.h; r++)
      for (let c = 0; c < t.w; c++)
        for (let d = 0; d < 3; d++) {
          data[((places[i][1] + r) * w + places[i][0] + c) * 4 + d] = Math.round(t.data[(r * t.w + c) * 3 + d])
        }
  })
  return { data, w, h, places }
}

/** One list of corners for the whole creature: place, normal, spot in the picture, number of the part. */
export function gather(model) {
  const meshes = model.parts.flatMap((p, part) => p.shapes.map(mesh => ({ ...mesh, part })))
  const folds = meshes.some(m => m.folded)
  const wide = folds ? 17 : 9 // numbers per corner
  const paint = pack([...meshes.map(m => m.texture), ...meshes.flatMap(m => (m.folded ? [m.folded.texture] : []))])
  const inside = ({ w, h }, place, u, v) => [(place[0] + 0.5 + u * (w - 1)) / paint.w, (place[1] + 0.5 + v * (h - 1)) / paint.h]
  const corners = new Float32Array(meshes.reduce((n, m) => n + m.pos.length / 3, 0) * wide)
  const faces = new Uint16Array(meshes.reduce((n, m) => n + m.tri.length, 0))
  let [c, f, second] = [0, 0, meshes.length]
  meshes.forEach(({ pos, nor, uv, tri, part, texture, folded }, i) => {
    const three = (list, k) => list.subarray(k * 3, k * 3 + 3)
    faces.set(
      tri.map(k => k + c),
      f
    )
    f += tri.length
    for (let k = 0; k < pos.length / 3; k++, c++) {
      corners.set(
        [
          ...three(pos, k),
          ...three(nor, k),
          ...inside(texture, paint.places[i], uv[k * 2], uv[k * 2 + 1]),
          part,
          ...(!folds
            ? []
            : folded
              ? [
                  ...three(folded.pos, k),
                  ...three(folded.nor, k),
                  ...inside(folded.texture, paint.places[second], uv[k * 2], uv[k * 2 + 1])
                ]
              : [0, 0, 0, 0, 0, 0, -1, -1])
        ],
        c * wide
      )
    }
    if (folded) second++
  })
  return {
    paint: { data: paint.data, w: paint.w, h: paint.h },
    corners,
    faces,
    folds,
    wide,
    top: heightOf(model),
    lids: meshes.flatMap((m, i) => (m.closed ? patch(m.texture, m.closed, paint.places[i]) : []))
  }
}

/** What has to be painted over for closed eyes: the smallest box with all the dots that differ. */
function patch(open, closed, [left, up]) {
  const { w, h } = open
  let [x0, y0, x1, y1] = [w, h, -1, -1]
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3
      if ([0, 1, 2].every(d => Math.abs(open.data[i + d] - closed.data[i + d]) < 2)) continue
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
    }
  if (x1 < 0) return []
  const [wide, high] = [x1 - x0 + 1, y1 - y0 + 1]
  const data = new Uint8Array(wide * high * 4).fill(255)
  for (let y = 0; y < high; y++)
    for (let x = 0; x < wide; x++)
      for (let d = 0; d < 3; d++) data[(y * wide + x) * 4 + d] = Math.round(closed.data[((y0 + y) * w + x0 + x) * 3 + d])
  return [{ x: left + x0, y: up + y0, w: wide, h: high, data }]
}

/** The highest point of a prepared model, for the signs over its head. */
function heightOf(model) {
  const rows = placeParts(model, {})
  let top = 0
  model.parts.forEach(({ shapes, size }, i) => {
    if (size?.[0] === 0.001) return // folded away
    const [a, b, c, up] = rows.subarray(i * 12 + 4, i * 12 + 8)
    for (const { pos } of shapes)
      for (let k = 0; k < pos.length; k += 3) top = Math.max(top, a * pos[k] + b * pos[k + 1] + c * pos[k + 2] + up)
  })
  return top
}
