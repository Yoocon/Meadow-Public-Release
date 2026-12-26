/* Boards with words on them that stand in the world: a signpost for every place, small ones between two places, and a name next to each building.
 * The words come from the hub's settings, so the boards are painted here and not baked. What stands where is in world.js (SIGNS, LABELS). */
import { bones, placeParts, placeRoot } from './rig.js'

const { min, max, ceil } = Math
const FINE = 132 // dots of paint for one unit
const HIGH = 0.43 // of a board
const STEP = 0.465 // from one board to the next
const WIDEST = 2.05 // a line of words, in units
const LETTERS = 0.25 // size of the words, in units
const EDGE = 0.15 // free wood at both ends of the words
const TIP = 0.2 // the point of an arrow
const [DEEP, BACK] = [0.07, 0.085] // how thick a board is, and how far its middle lies before the middle of the pole
const TILT = 0.3 // how far the camera looks down, as in rig.js
const READ = 55 // points for one unit: a signpost never gets smaller than this, however far away
const [NEAR, FAR] = [36, 28] // between these sizes of one unit the arrows fold away, only the name stays
const SHORTEST = 2.2 // from the ground to its name, at the least
const ALOFT = 4.1 // from far away the name hangs this high over the ground, above all roofs
const PLAIN = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif'

const WOOD = { back: '#dba56d', grain: '#c98f58', edge: '#8a5a37', ink: '#33200f' }
const LOOK = {
  way: WOOD,
  label: { back: '#f3e6c4', grain: '#e8d7ad', edge: '#8a5a37', ink: '#33200f' },
  here: { back: '#3b4a2c', grain: '#445534', edge: '#26321c', ink: '#ffffff' },
  help: { back: '#c93a26', grain: '#bf3421', edge: '#7e2013', ink: '#ffffff' }
}
const POLE = '#7a4f31'

/** One flat piece of wood: its outline as seen from the front, counter clockwise. Adds corners and faces, `spot(x, y)` is the place in the paint. */
function plank(to, outline, middle, thick, part, spot, side) {
  const [front, rear] = [middle + thick / 2, middle - thick / 2]
  const add = (x, y, z, n, uv) => to.corners.push(x, y, z, ...n, ...uv, part) / 9 - 1
  const face = outline.map(([x, y]) => add(x, y, front, [0, 0, 1], spot(x, y)))
  for (let i = 2; i < face.length; i++) to.faces.push(face[0], face[i - 1], face[i])
  outline.forEach(([x, y], i) => {
    const [a, b] = outline[(i + 1) % outline.length]
    const long = Math.hypot(a - x, b - y)
    const n = [(b - y) / long, (x - a) / long, 0]
    const [p, q, r, s] = [
      [x, y, front],
      [x, y, rear],
      [a, b, rear],
      [a, b, front]
    ].map(c => add(...c, n, side))
    to.faces.push(p, q, r, p, r, s)
  })
}

/** Paints and builds one signpost. `boards` = [{ words, more, kind, way (-1, 0, 1), help }], from the top down. Gives what gpu.js loads. */
function build({ boards, top, pole, front = 0 }, pen) {
  const { canvas } = pen
  const font = (size, weight = 800) => `${weight} ${(size * FINE).toFixed(1)}px ${PLAIN}`
  const rows = boards.map(board => {
    const words = `${board.help ? '! ' : ''}${board.words}`
    /** The size of its letters and its width: a very long line gets smaller letters. */
    const line = (text, size, weight) => {
      pen.font = font(size, weight)
      const wide = pen.measureText(text).width / FINE
      const fits = min(1, WIDEST / wide)
      return [size * fits, wide * fits]
    }
    const [size, long] = line(words, board.more ? 0.2 : LETTERS)
    const [small, longMore] = board.more ? line(board.more, 0.165, 600) : [0, 0]
    return {
      ...board,
      words,
      size,
      small,
      wide: max(long, longMore) + EDGE * 2 + (board.way ? TIP * 0.7 : 0),
      high: board.more ? 0.5 : HIGH
    }
  })
  const [w, h] = [ceil(max(0.5, ...rows.map(r => r.wide)) * FINE) + 4, rows.reduce((sum, r) => sum + ceil(r.high * FINE) + 4, 0) + 8]
  canvas.width = w
  canvas.height = h
  let y = 0
  for (const r of rows) {
    const { back, grain, edge, ink } = LOOK[r.help ? 'help' : r.kind]
    const [wide, high] = [r.wide * FINE, r.high * FINE]
    r.from = y
    pen.fillStyle = edge
    pen.fillRect(0, y, w, high + 4)
    const line = 0.028 * FINE
    outlineOf(r, line / FINE).forEach(([a, b], i) => {
      const at = [(a + r.wide / 2) * FINE, y + (r.high / 2 - b) * FINE]
      i ? pen.lineTo(...at) : (pen.beginPath(), pen.moveTo(...at))
    })
    pen.fillStyle = back
    pen.fill()
    pen.save()
    pen.clip()
    pen.fillStyle = grain
    for (let i = 0; i < 4; i++)
      pen.fillRect(
        ((i * 0.37 + r.wide * 1.7) % 1) * wide - wide * 0.2,
        y + high * (0.2 + i * 0.21),
        wide * (0.3 + ((i * 0.23) % 0.4)),
        FINE * 0.014
      )
    pen.restore()
    pen.fillStyle = ink
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    const middle = wide / 2 - r.way * TIP * 0.35 * FINE
    pen.font = font(r.size)
    pen.fillText(r.words, middle, y + high * (r.more ? 0.33 : 0.53))
    if (r.more) {
      pen.font = font(r.small, 600)
      pen.globalAlpha = 0.8
      pen.fillText(r.more, middle, y + high * 0.71)
      pen.globalAlpha = 1
    }
    y += ceil(high) + 4
  }
  // One spot of plain colour for the sides of each kind, and for the pole
  const plain = [...Object.values(LOOK).map(l => l.edge), POLE]
  plain.forEach((color, i) => {
    pen.fillStyle = color
    pen.fillRect(i * 8, h - 8, 8, 8)
  })
  const swatch = i => [(i * 8 + 4) / w, (h - 4) / h]
  const sideOf = r => swatch(Object.keys(LOOK).indexOf(r.help ? 'help' : r.kind))

  const to = { corners: [], faces: [] }
  const parts = [{ name: 'pole', at: [0, 0, 0] }]
  if (pole)
    for (const x of rows[0]?.more ? [-0.34, 0.34] : [0])
      plank(
        to,
        [
          [x - 0.05, 0],
          [x + 0.05, 0],
          [x + 0.045, pole],
          [x - 0.045, pole]
        ],
        0,
        0.1,
        0,
        () => swatch(plain.length - 1),
        swatch(plain.length - 1)
      )
  let down = top
  rows.forEach((r, i) => {
    parts.push({
      name: `board${i}`,
      at: [r.way * 0.07, down, front + BACK],
      turn: [0, 0, r.more ? 0 : [0.012, -0.02, 0.018, -0.012, 0.015][i % 5]]
    })
    plank(to, outlineOf(r), 0, DEEP, i + 1, (x, v) => [((x + r.wide / 2) * FINE) / w, (r.from + (r.high / 2 - v) * FINE) / h], sideOf(r))
    down -= STEP
  })
  return {
    rows,
    model: bones({ parts }),
    art: {
      paint: { data: new Uint8Array(pen.getImageData(0, 0, w, h).data.buffer), w, h },
      corners: Float32Array.from(to.corners),
      faces: Uint16Array.from(to.faces),
      folds: false,
      wide: 9,
      top,
      lids: []
    }
  }
}
/** Corners of a board, `less` smaller all around. The arrow points where `way` says. */
function outlineOf({ wide, high, way }, less = 0) {
  const [a, b] = [wide / 2 - less, high / 2 - less]
  if (!way)
    return [
      [-a, -b],
      [a, -b],
      [a, b],
      [-a, b]
    ]
  const right = [
    [-a, -b],
    [a - TIP, -b],
    [a, 0],
    [a - TIP, b],
    [-a, b]
  ]
  return way > 0 ? right : right.map(([x, y]) => [-x, y]).reverse()
}

/** How a signpost looks when one unit has the size `unit` there and `room` points are free above its foot:
 * how much bigger it is drawn, how far its arrows are open, and how high the first board hangs then. */
function shape(sign, unit, room) {
  if (!sign.home) return { grown: sign.size || 1, open: 1, top: sign.top }
  const [grown, open] = [max(1, READ / unit), min(1, max(0, (unit - FAR) / (NEAR - FAR)))]
  const free = (room - 4) / (unit * grown * Math.cos(TILT)) - HIGH / 2 - 0.03 // on a low screen it is shorter, so its name stays in view. Close up it leaves the screen like everything else
  return { grown, open, top: min(max(free, SHORTEST), sign.top + (min(sign.top, ALOFT / grown) - sign.top) * (1 - open)) }
}
/** How many points above the foot of its signpost the middle of a board is seen. */
export function heightOf(sign, row, unit, room = Infinity) {
  const { grown, top } = shape(sign, unit, room)
  return ((top - row * STEP) * Math.cos(TILT) - ((sign.front || 0) + BACK) * Math.sin(TILT)) * unit * grown
}

/** `signs` and `labels` are what world.js says, `order` the ids of the places from left to right. */
export function createSigns(stage, { signs, labels, order }) {
  let all = []
  let told = ''
  let bar = 0
  const pen = globalThis.document?.createElement?.('canvas')?.getContext?.('2d', { willReadFrequently: true })
  return {
    get all() {
      return all
    },
    /** What the boards say. `places` = [{ id, name, help }] without the empty ones, `names` = { house: [name, what for] } or nothing, `whole` adds a board for all of the ranch. */
    write({ places, names, whole }) {
      const now = JSON.stringify([places, names, whole])
      if (now === told || !pen?.getImageData) return
      told = now
      for (const { mesh } of all) stage.unload(mesh)
      const of = id => places.find(p => p.id === id)
      const arrow = (id, from) => {
        const p = of(id)
        return p && { words: p.name, help: p.help, kind: 'way', way: Math.sign(order.indexOf(id) - from), go: id }
      }
      const plans = signs.flatMap(sign => {
        const here = order.indexOf(sign.home || sign.between[0]) + (sign.home ? 0 : 0.5)
        const boards = (sign.home ? order.filter(id => id !== sign.home) : sign.between).map(id => arrow(id, here)).filter(Boolean)
        if (sign.between) return [{ ...sign, boards }] // creatures walk around these and scratch at them, so they are always there
        const own = places.length > 1 && of(sign.home) // where nobody lives nobody needs to go
        return own
          ? [
              {
                ...sign,
                boards: [
                  { words: own.name, help: own.help, kind: 'here', way: 0, go: own.id },
                  ...boards,
                  ...(whole ? [{ words: 'Whole ranch', kind: 'way', way: 0, go: 'all' }] : [])
                ]
              }
            ]
          : []
      })
      for (const label of labels)
        if (names?.[label.house])
          plans.push({
            ...label,
            top: 0.44,
            pole: 0.42,
            boards: [{ words: names[label.house][0], more: names[label.house][1], kind: 'label', way: 0 }]
          })
      all = plans.map(plan => {
        const { rows, model, art } = build(plan, pen)
        return { ...plan, rows, mesh: stage.load(model, art), pressed: -1, give: 0 }
      })
    },
    /** Points at the top of the screen that are not free. */
    set bar(points) {
      bar = points
    },
    /** How it is drawn at this spot of the screen, from at() in meadow.js. `lean` while somebody scratches an itch on it. */
    pose(sign, { y, unit }, lean = 0) {
      const { grown, open, top } = shape(sign, unit, y - bar)
      const pose = { pole: { size: [1, top / sign.top, 1] } }
      sign.rows.forEach((r, i) => {
        pose[`board${i}`] = {
          move: [0, top - sign.top, 0],
          size: Array(3).fill((i ? max(0.001, open) : 1) * (i === sign.pressed ? 1 - sign.give * 0.07 : 1))
        }
      })
      return {
        unit: unit * grown,
        parts: placeParts(sign.mesh.model, pose),
        root: placeRoot(sign.mesh.model, { turn: sign.turn || 0, flip: -lean })
      }
    },
    /** The board at this spot of the screen: { sign, row, go }. */
    find(px, py, at) {
      for (const sign of all) {
        const { x, y, unit } = at(sign.x, sign.z)
        const { grown, open } = shape(sign, unit, y - bar)
        const size = unit * grown
        let best = null
        sign.rows.forEach((r, row) => {
          if (!r.go || (row && open < 0.5)) return
          const away = Math.abs(py - y + heightOf(sign, row, unit, y - bar))
          if (Math.abs(px - x - r.way * 0.07 * size) < (r.wide / 2) * size + 8 && away < (r.high / 2) * size + 9 && !(best?.away < away))
            best = { sign, row, go: r.go, away }
        })
        if (best) return best
      }
      return null
    },
    press({ sign, row }) {
      sign.pressed = row
      sign.held = true
    },
    release() {
      for (const s of all) s.held = false
    },
    step(seconds) {
      for (const s of all) {
        s.give += ((s.held ? 1 : 0) - s.give) * (1 - Math.exp(-(s.held ? 26 : 12) * seconds))
        if (s.give < 0.01 && !s.held) s.give = 0
      }
    },
    get busy() {
      return all.some(s => s.give)
    }
  }
}
