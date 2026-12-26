/* Pictures of single creatures and buildings, for cards and lists. All of one size are drawn together, on the big canvas and before anybody sees it,
 * and copied once: a copy from the graphics chip makes everything wait. */
import { placeRoot, placeParts } from './rig.js'
import { HOUSES } from './art.js'
import { frameOf } from './houses.js'

const { max, floor, ceil } = Math
const LIVED = HOUSES.filter(id => !id.startsWith('barn'))

/** `movers` = every creature there is, `meshOf(set)` its mesh, `lives(id)` whether it lives here now.
 * `onused()` hears that the big canvas was painted over, so the field has to be drawn again. */
export function createAlbums({ stage, houses, movers, meshOf, lives, onused }) {
  const albums = new Map()

  /** Everything that belongs on the page: each creature awake and asleep, then the buildings. */
  function sitters(who) {
    const creature = (set, asleep) => {
      const mesh = meshOf(set)
      const { model, top } = mesh
      const { id, face, shadow, aside = 0, room: least = 0 } = model
      const room = max(1.5, top * 1.12, max(...shadow) * 2.05, least)
      return { key: asleep ? `${id} asleep` : id, mesh, asleep, turn: face, shadow, aside, room }
    }
    const building = ({ id, mesh }) => {
      const { middle, room } = frameOf(id)
      return { key: id, mesh, pose: houses.calm(id), turn: -0.12, shadow: mesh.model.shadow, aside: middle, room }
    }
    return [
      ...who.map(set => creature(set, false)),
      ...who.map(set => creature(set, true)),
      ...houses.all.filter(h => LIVED.includes(h.id)).map(building)
    ]
  }

  function album(size, who) {
    const big = stage.gl.canvas
    const [cols, rows] = [big.width, big.height].map(v => max(1, floor(v / size)))
    const list = sitters(who)
    const spots = new Map()
    const page = cols * rows
    const copy = document.createElement('canvas')
    copy.width = cols * size
    copy.height = ceil(list.length / cols) * size
    const pen = copy.getContext('2d')
    stage.day = [1, 1, 1]
    for (let from = 0; from < list.length; from += page) {
      const some = list.slice(from, from + page)
      stage.begin(big.width, big.height)
      some.forEach(({ key, mesh, asleep, shadow, turn, pose = {}, aside, room }, i) => {
        const [col, row] = [i % cols, floor(i / cols)]
        const unit = size / room
        const spot = { x: (col + 0.5) * size - aside * unit, y: (row + 0.92) * size, unit }
        spots.set(key, [col * size, (row + from / cols) * size])
        stage.inside(col * size, row * size, size, size)
        stage.shadows([{ ...spot, wide: shadow[0], long: shadow[1], turn, dark: 0.55 }])
        stage.draw(mesh, { ...spot, parts: placeParts(mesh.model, pose), root: placeRoot(mesh.model, { turn }), shut: asleep })
      })
      stage.inside()
      const high = ceil(some.length / cols) * size
      pen.drawImage(big, 0, 0, cols * size, high, 0, (from / cols) * size, cols * size, high)
    }
    onused()
    return { copy, spots }
  }

  const make = (size, who) => albums.set(size, album(size, who))
  /** One of everybody who lives here. */
  const ofHere = size =>
    make(
      size,
      movers.filter(m => lives(m.model.id))
    )

  /** Draws `id`, a creature or a building, on this canvas. Whoever does not live here is only drawn when somebody asks: then all of them at once, for the list to pick from. */
  function portrait(id, canvas, asleep = false) {
    const size = canvas.width
    if (!albums.has(size) && (lives(id) || LIVED.includes(id))) ofHere(size)
    if (!albums.get(size)?.spots.has(id)) make(size, movers)
    const { copy, spots } = albums.get(size)
    const [x, y] = (asleep && spots.get(`${id} asleep`)) || spots.get(id)
    const pen = canvas.getContext('2d')
    pen.clearRect(0, 0, size, size)
    pen.drawImage(copy, x, y, size, size, 0, 0, size, size)
  }
  return { portrait, ready: ofHere }
}
