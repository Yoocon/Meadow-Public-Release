/* Where every part of a creature is: turns a pose into one matrix per part, plus one for the whole creature. */
import { matrix, multiply } from './forms.js'

const TILT = 0.3 // how far the camera looks down, as in solid.js
const NONE = {}
const ZERO = [0, 0, 0]

/** A model whose parts know the number of the part they hang on. */
export const bones = model => ({
  ...model,
  parts: model.parts.map(part => ({ ...part, parent: part.on ? model.parts.findIndex(p => p.name === part.on) : -1 }))
})

/** Fills `out` with three rows of four numbers for each part. `pose = { head: { turn, move, size } }`. */
export function placeParts(model, pose, out = new Float32Array(model.parts.length * 12)) {
  const placed = []
  model.parts.forEach((part, i) => {
    const { move = ZERO, turn = ZERO, size = part.size } = pose[part.name] || NONE
    const [at, own] = [part.at || ZERO, part.turn || ZERO]
    const m = matrix([at[0] + move[0], at[1] + move[1], at[2] + move[2]], [own[0] + turn[0], own[1] + turn[1], own[2] + turn[2]], size)
    placed[i] = part.parent < 0 ? m : multiply(placed[part.parent], m)
    out.set(placed[i], i * 12)
  })
  return out
}

const CAMERA = matrix(ZERO, [TILT, 0, 0])
/** Heading, plus leaning forward and sideways. `up` is the height off the ground.
 * `flip` turns it like a wheel as we see it, whichever way it looks: for swinging and tumbling, around the height `pivot`. */
export function placeRoot(model, { turn = 0, lean = 0, roll = 0, up = 0, flip = 0, pivot = 0 }, out = new Float32Array(12)) {
  const tilt =
    lean || roll ? multiply(matrix(ZERO, [lean, 0, roll]), matrix([0, 0, -(model.middle || 0)])) : matrix([0, 0, -(model.middle || 0)])
  const stand = multiply(matrix(ZERO, [0, turn, 0]), tilt)
  const whole = flip
    ? multiply(matrix([0, up + pivot, 0], [0, 0, flip]), multiply(matrix([0, -pivot, 0]), stand))
    : multiply(matrix([0, up, 0]), stand)
  out.set(multiply(CAMERA, whole))
  return out
}
