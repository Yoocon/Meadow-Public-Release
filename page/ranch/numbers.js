/* The small sums that everything on the field shares. */
export const GRAVITY = 13
export const clamp = (v, low, high) => Math.max(low, Math.min(high, v))
/** A little closer, the same for every length of step. */
export const near = (from, to, dt, rate) => from + (to - from) * (1 - Math.exp(-rate * dt))
/** The same angle between -PI and PI. */
export const around = a => a - Math.PI * 2 * Math.round(a / Math.PI / 2)
