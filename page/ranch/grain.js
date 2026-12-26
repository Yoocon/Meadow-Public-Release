/* The fine picture that lies over the painted ground, so grass looks like grass right in front of us: it repeats every four units.
 * Red = short strokes of grass, green = sand and small stones. The middle, 128, changes nothing. */
const { max, min, floor, round, hypot } = Math

export function paintGrain(size = 512) {
  const layers = [0, 1].map(() => new Float32Array(size * size))
  let seed = 77
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const unit = size / 4
  const put = (layer, x, y, v, a) => {
    const i = (((floor(y) % size) + size) % size) * size + (((floor(x) % size) + size) % size)
    layer[i] += (v - layer[i]) * a
  }
  /** A stroke that gets thinner toward its tip. */
  const stroke = (layer, x, y, dx, dy, thick, from, to) => {
    const long = hypot(dx, dy)
    for (let t = 0; t <= 1; t += 0.5 / long) {
      const r = thick * (1 - t * 0.85)
      const [cx, cy] = [x + dx * t, y + dy * t + (1 - t) * t * 2]
      for (let b = floor(-r - 1); b <= r + 1; b++)
        for (let a = floor(-r - 1); a <= r + 1; a++) {
          const over = min(1, max(0, r + 0.5 - hypot(a, b)))
          if (over) put(layer, cx + a, cy + b, from + (to - from) * t, over * 0.75)
        }
    }
  }
  const spot = (layer, x, y, r, flat, v, a) => {
    for (let q = floor(-r); q <= r; q++)
      for (let p = floor(-r / flat); p <= r / flat; p++) {
        const over = min(1, max(0, (1 - hypot(p * flat, q) / r) * 3))
        if (over) put(layer, x + p, y + q, v, over * a)
      }
  }
  // Soft patches first, then tufts: some dark ones below, light ones on top
  for (let i = 0; i < 46; i++)
    spot(layers[0], next() * size, next() * size, (0.12 + next() * 0.2) * unit, 0.6, next() < 0.5 ? -0.34 : 0.26, 0.55)
  for (const [many, from, to] of [
    [300, -0.75, -0.2],
    [360, -0.35, 0.6],
    [150, -0.1, 1]
  ])
    for (let i = 0; i < many; i++) {
      const [x, y, high] = [next() * size, next() * size, (0.06 + next() * 0.075) * unit]
      for (const lean of [-0.55, -0.1, 0.35, 0.7].slice(floor(next() * 2)))
        stroke(layers[0], x + lean * 4, y, lean * high * 0.8, -high * (1 - lean * lean * 0.5), 1.7, from, to)
    }
  for (let i = 0; i < 190; i++) {
    const r = (0.012 + next() ** 3 * 0.035) * unit
    const [x, y] = [next() * size, next() * size]
    spot(layers[1], x + 1, y + r * 0.5, r * 1.2, 0.8, -0.75, 0.7)
    spot(layers[1], x, y, r, 0.8, 0.55 + next() * 0.4, 0.95)
  }
  for (let i = 0; i < 60; i++)
    spot(layers[1], next() * size, next() * size, (0.1 + next() * 0.15) * unit, 0.4, next() < 0.5 ? -0.3 : 0.25, 0.5)
  const data = new Uint8Array(size * size * 4).fill(255)
  for (let i = 0; i < size * size; i++) for (let c = 0; c < 2; c++) data[i * 4 + c] = max(0, min(255, 128 + round(layers[c][i] * 16) * 8)) // in steps of 8, which packs in half the room
  return { data, w: size, h: size }
}
