/* Everything that has to be painted before the first picture: creatures, small bits and the scenery.
 * Painting takes a few seconds, so it is done once with `npm run bake` and kept in baked.js. Without that file the phone paints by itself. */
import { prepareSolid } from './solid.js'
import { gather } from './gather.js'
import { paintScenery } from './scenery.js'
import { THINGS } from './world.js'
import { BITS } from './bits.js'

/** Things of the world that move, so they are not part of the still scenery. */
export const HOUSES = ['barn', 'barnInside', 'gallery', 'cinema', 'shop', 'post', 'board']
export const TURNING = ['wheel', 'hands', ...HOUSES]
const FINE = 4096 // corners are kept to 1/4096 of a unit, which packs far better
const KINDS = { Uint8Array, Uint8ClampedArray, Uint16Array, Float32Array }

/** Paints it all: { creatures, bits, things, scenery }. */
export function paintArt(models) {
  const all = list => Object.fromEntries(list.map(model => [model.id, gather(prepareSolid(model))]))
  return {
    creatures: all(models),
    bits: all(Object.values(BITS)),
    things: all(THINGS.filter(t => TURNING.includes(t.model.id)).map(t => t.model)),
    scenery: paintScenery({ moving: TURNING })
  }
}

/** Art to one row of bytes: its plan as text, then all lists of numbers. Pictures as steps from dot to dot. */
export function writeArt(art) {
  const lists = []
  let size = 0
  const plan = JSON.stringify(art, (key, value) => {
    if (!ArrayBuffer.isView(value)) return value
    const list = value.slice()
    if (list instanceof Float32Array)
      list.forEach((v, i) => {
        list[i] = Math.round(v * FINE) / FINE
      })
    if (list.BYTES_PER_ELEMENT === 1) for (let i = list.length - 1; i > 3; i--) list[i] = (value[i] - value[i - 4]) & 255
    const from = size
    size += Math.ceil(list.byteLength / 4) * 4
    lists.push([from, list])
    return { kind: value.constructor.name, from, long: value.length }
  })
  const words = new TextEncoder().encode(plan)
  const start = 4 + Math.ceil(words.length / 4) * 4
  const out = new Uint8Array(start + size)
  new Uint32Array(out.buffer, 0, 1)[0] = words.length
  out.set(words, 4)
  for (const [from, list] of lists) out.set(new Uint8Array(list.buffer), start + from)
  return out
}

export function readArt(bytes) {
  const long = new Uint32Array(bytes.buffer, 0, 1)[0]
  const start = 4 + Math.ceil(long / 4) * 4
  return JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + long)), (key, value) => {
    if (!value?.kind || !KINDS[value.kind]) return value
    const list = new KINDS[value.kind](bytes.buffer, start + value.from, value.long)
    if (list.BYTES_PER_ELEMENT === 1) for (let i = 4; i < list.length; i++) list[i] += list[i - 4]
    return list
  })
}

/** From baked.js when it is there. */
export async function loadArt(models) {
  try {
    const { default: text } = await import('./baked.js')
    const packed = Uint8Array.from(atob(text), c => c.charCodeAt(0))
    const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
    return readArt(new Uint8Array(await new Response(stream).arrayBuffer()))
  } catch (error) {
    console.warn('No ready art, painting it now', error)
    return paintArt(models)
  }
}
