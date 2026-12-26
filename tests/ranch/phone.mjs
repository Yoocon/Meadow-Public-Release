/* A pretend phone without any drawing, for tests of the camera and the timing */
import { loadArt } from '../../page/ranch/art.js'
import { createMeadow } from '../../page/ranch/meadow.js'
import { MOVERS } from '../../page/ranch/movers.js'

const gl = new Proxy(
  {},
  {
    get: (t, k) =>
      (t[k] ??= /^[A-Z_0-9]+$/.test(k)
        ? k.length
        : k === 'getProgramParameter'
          ? () => 1
          : k === 'getActiveUniform'
            ? () => ({ name: 'x' })
            : k === 'canvas'
              ? { width: 1100, height: 2148 }
              : () => (k.startsWith('create') || k.startsWith('get') ? {} : undefined))
  }
)
const art = await loadArt(MOVERS.map(m => m.model))
export function phone({ even = false, ...more } = {}) {
  let [frames, timers, now, seed] = [[], [], 1000, 5]
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const on = {}
  Object.assign(globalThis, {
    devicePixelRatio: 3,
    document: { hidden: false, addEventListener() {}, createElement: () => ({ getContext: () => ({ drawImage() {}, clearRect() {} }) }) },
    requestAnimationFrame: f => frames.push(f),
    cancelAnimationFrame() {
      frames = []
    },
    setTimeout: (f, ms) => timers.push([f, ms]),
    clearTimeout() {
      timers = []
    }
  })
  const canvas = {
    clientWidth: 440,
    clientHeight: 859,
    width: 0,
    height: 0,
    getContext: () => gl,
    addEventListener(t, f) {
      on[t] = f
    },
    setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0 })
  }
  const meadow = createMeadow({ canvas, movers: MOVERS, art, random: chance, clock: () => new Date(2026, 5, 1, 12, 20), ...more })
  if (even) for (const o of meadow.herd.all) o.z = 1 // nobody under the finger
  meadow.wake()
  const finger = (type, x, y, at) =>
    on[type]({ type, pointerId: 1, clientX: x, clientY: y, timeStamp: at, touches: [{ clientX: x, clientY: y }] })
  const picture = (gap = 1000 / 60) => {
    if (!frames.length && timers.length) timers.pop()[0]()
    now += gap
    frames.shift()?.(now + (chance() - 0.5) * 2)
  }
  return {
    meadow,
    finger,
    picture,
    size: () => canvas.width,
    turn: (w, h) => Object.assign(canvas, { clientWidth: w, clientHeight: h }),
    get now() {
      return now
    },
    chance
  }
}
