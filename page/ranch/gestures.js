/* Small things a creature does on the spot: its tricks, the sign over its head, and what flies off it. */
import { LONG } from './motion.js'

/** The one trick that is all its own. */
export const own = set => set.tricks[set.tricks.length - 1]

const { sin, cos, max, hypot } = Math
/** Tricks that need room next to them: how far to the side, how far to the front, how wide, on which sides they work, and which ways it may turn for it. */
const NEEDS = { copyhop: [1, 0.42, 0.35, [1, -1], []], sweep: [0, 1, 0.45, [1], [0, -0.5, 0.5, -1, 1, -1.5]] }

export function createGestures(field) {
  const { all, room, bits, roll, random } = field

  /** On which side there is room for it: 1 or -1, or 0 when somebody or something is in the way, or it stands on something itself. */
  function sideFor(one, [out, front, wide, sides, ways]) {
    if (one.y > 0.05 || all.some(o => o.on?.back === one)) return 0
    const free = (side, turn) => {
      const [c, s] = [cos(turn), sin(turn)]
      const [x, z] = [one.x + c * side * out + s * front, one.z - s * side * out + c * front]
      return (
        x > 0.5 &&
        x < room.right - 0.5 &&
        z > 0.5 &&
        z < room.depth - 0.3 &&
        ![...room.solid, ...room.water].some(t => hypot(t.x - x, t.z - z) < t.r + wide) &&
        !all.some(o => o !== one && hypot(o.x - x, o.z - z) < o.r + wide)
      )
    }
    const first = random() < 0.5 ? -1 : 1
    const side = [first, -first].find(side => sides.includes(side) && free(side, one.state.turn))
    if (side) return side
    const way = ways.find(turn => free(sides[0], turn))
    if (way === undefined) return 0
    one.aim = way
    return sides[0]
  }

  const trick = (one, name, long) => {
    if (one.state.trick && name !== 'open') return
    const side = NEEDS[name] ? sideFor(one, NEEDS[name]) : false
    if (side === 0) name = one.set.tricks.findLast(t => !NEEDS[t])
    long ??= LONG[name] || 1.4
    if (name === 'open') {
      one.opening = one.opening ? 0 : 1
      one.until = max(one.until, 1.6)
      if (!one.opening) {
        one.mode = 'rest'
        one.until = roll(5, 9)
      }
      return
    }
    if (one.opening < 1) return
    Object.assign(one.state, { trick: name, trickAt: 0, side: side || (random() < 0.5 ? -1 : 1) })
    one.trickLong = long
    one.dozing = name === 'doze'
  }

  /** What flies off during a trick, and how far into it. */
  const FLIES = {
    spout: [0.3, one => bits.fountain(one.x, one.y + one.mover.top * 0.75, one.z)],
    clang: [0.32, one => bits.sparks(one.x, one.mover.top * 0.85, one.z, 7)],
    roll: [0.9, one => bits.dust(one.x, one.z, 1)],
    sweep: [
      0.3,
      one => {
        const { turn } = one.state
        bits.dust(one.x + sin(turn), one.z + cos(turn), 2)
      }
    ],
    rear: [0.85, one => bits.dust(one.x, one.z, 2)],
    flip: [0.5, one => bits.sparks(one.x, one.y + one.mover.top * 1.3, one.z, 5)],
    dive: [0.12, one => bits.dust(one.x, one.z, 3)]
  }
  /** Lets go of it when the trick is that far, `from` is how far it was a step ago. */
  function shed(one, from) {
    const [when, fly] = FLIES[one.state.trick] || []
    if (fly && from < when && one.state.trickAt >= when) fly(one)
  }

  /** A sign over the head for a moment. */
  function show(one, kind, long) {
    one.sign = { kind, left: long, age: 0 }
  }

  const zed = one => {
    for (let i = 0; i < 3; i++)
      bits.add('zed', one.x + 0.15 + i * 0.05, one.mover.top * 0.85, one.z, {
        vx: 0.16,
        vy: 0.34,
        size: 0.5 + i * 0.2,
        grow: 1.6,
        life: 1.7 + i * 0.5,
        age: -i * 0.55
      })
  }

  /** Two puffs out of the ears. */
  const steam = one => {
    for (const s of [-1, 1])
      for (let i = 0; i < 2; i++)
        bits.add('smoke', one.x + s * one.r * 0.55, one.mover.top * 0.82, one.z, {
          vx: s * roll(0.7, 1),
          vy: roll(0.25, 0.5),
          size: 0.45 + i * 0.15,
          grow: 1.9,
          life: 0.75,
          age: -i * 0.18
        })
  }

  const drip = one => {
    for (const s of [-1, 1])
      bits.add('drop', one.x + s * one.r * 0.6, one.mover.top * 0.8, one.z + 0.05, {
        vx: s * roll(0.5, 0.9),
        vy: roll(1, 1.6),
        fall: 6,
        size: 1.2,
        life: 0.6
      })
  }

  return { trick, shed, show, zed, steam, drip }
}
