/* Where the world is on the screen. x runs along the strip, z from the back (0) to the front (depth). All in points.
 * Things at the back are smaller, and the ground curves away a little toward the hills. */
export const DEPTH = 7.6
const FAR = 0.6 // size at the back
const BEND = 0.22

export function createView(wide, high) {
  const unit = Math.min(96, Math.max(58, Math.min(wide / 4.9, high / 7.5)))
  const horizon = Math.round(Math.max(high * 0.24, 118))
  const back = horizon + unit * 0.22
  const front = high - Math.max(18, unit * 0.3)
  return viewOf({ wide, high, unit, horizon, back, front })
}
/** The sums for a picture of this size, with the ground between the lines `back` and `front`. */
export function viewOf({ wide, high, unit, horizon, back, front, ...more }) {
  const size = z => FAR + ((1 - FAR) * z) / DEPTH
  return {
    ...more,
    wide,
    high,
    unit,
    horizon,
    back,
    front,
    size,
    line(z) {
      const t = z / DEPTH
      return back + (front - back) * t * (1 - BEND + BEND * t)
    },
    /** Which z lies on this line of the screen. */
    deep(y) {
      const v = (y - back) / (front - back)
      const b = 1 - BEND
      return (DEPTH * (Math.sqrt(Math.max(0, b * b + 4 * BEND * v)) - b)) / 2 / BEND
    },
    /** Half the width of the world that fits on the screen, at the front. */
    get half() {
      return wide / 2 / unit
    }
  }
}
/** The same sums for the graphics chip. `see` = [camera x, unit, back, front], `screen` = [width, height]. */
export const SEE = `
uniform vec4 see;
uniform vec2 screen;
float sizeAt(float z) { return ${FAR.toFixed(2)} + ${(1 - FAR).toFixed(2)} * z / ${DEPTH.toFixed(2)}; }
float lineAt(float z) { float t = z / ${DEPTH.toFixed(2)}; return see.z + (see.w - see.z) * t * (${(1 - BEND).toFixed(2)} + ${BEND.toFixed(2)} * t); }
float deepAt(float y) { float v = (y - see.z) / (see.w - see.z); return ${DEPTH.toFixed(2)} * (sqrt(max(0.0, ${((1 - BEND) ** 2).toFixed(4)} + ${(4 * BEND).toFixed(2)} * v)) - ${(1 - BEND).toFixed(2)}) / ${(2 * BEND).toFixed(2)}; }
`
