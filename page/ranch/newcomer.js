/* A creature as it steps onto the field: who it is, where it lives, and everything about it that changes. */
import { createMover } from './motion.js'

/** How it feels until the first report comes, see feelingOf in status.js. */
const FINE = { mood: 'fine', pace: 1, misses: [], down: false, puzzled: false, proud: false, heavy: 0, line: '' }

/** `home` = [x, z, how far it strolls], `top` = how tall it stands. */
export function newcomer(model, set, home, top, roll) {
  const [x, z] = home
  const mover = createMover(model, set, top)
  const place = { x, z, y: 0, vx: 0, vy: 0, vz: 0, from: [x, z] }

  // `mode` is rest, go, held, air, flop or wade, `until` the seconds before it wants something else
  const plan = { mode: 'rest', until: roll(0.3, 2.5), goal: null, way: [], tempo: 0, jam: 0, hopped: { x: 0, z: 0 } }
  const habits = { on: null, using: null, habit: null, wanted: 0, scenes: 0 }
  const sleep = { napTill: 0, napAgain: 0, dozing: false, still: false, awake: 0 }
  const blows = {
    push: 0,
    spin: 0,
    whirl: 0,
    falling: 0,
    lies: 0,
    bounces: 0,
    rolled: false,
    hit: null,
    touching: new Map(),
    brushed: null
  }
  const water = { soaked: false, shore: null }

  // What motion.js makes a pose of
  const turn = roll(-0.8, 0.8)
  const walk = { turn, phase: 0, go: 0, run: 0, fly: 0, air: 0, up: 0, held: 0, wade: 0, flop: 0, lies: 0, slap: 0 }
  const bend = { press: 0, swing: 0, tumble: 0, tilt: 0 }
  const act = { time: roll(0, 9), alive: 1, open: 1, shut: false, trick: null, trickAt: 0, side: 1 }
  const looks = { angry: 0, tired: 0, puzzled: 0, sad: 0, heavy: 0, gone: 0, nap: 0 }

  return {
    mover,
    set: mover.set,
    id: model.id,
    name: model.name,
    home,
    r: ((model.shadow[0] + model.shadow[1]) / 2) * 0.8,
    reach: Math.max(...model.shadow) * 1.05,
    aim: turn,
    ...place,
    ...plan,
    ...habits,
    ...sleep,
    ...blows,
    ...water,
    state: { ...walk, ...bend, ...act, ...looks },
    opening: 1,
    blink: roll(1, 6),
    feeling: FINE,
    sign: null,
    pals: []
  }
}
