/* The time of day in the meadow. Pure: a Date goes in, and where the server stands when the settings say so. */

const ease = t => (t = Math.min(1, Math.max(0, t))) * t * (3 - 2 * t)

const RAD = Math.PI / 180
/** How high the sun stands, in degrees, below 0 at night. Good to about a hundredth of a degree, so to a few seconds of time. */
export function sunAt(date, { latitude, longitude }) {
  const days = date.getTime() / 86400000 - 10957.5 // since noon of the first day of 2000
  const g = (357.529 + 0.98560028 * days) * RAD
  const along = (280.459 + 0.98564736 * days + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD
  const tilt = (23.439 - 0.00000036 * days) * RAD
  const down = Math.asin(Math.sin(tilt) * Math.sin(along))
  const turned = (280.46062 + 360.98564737 * days + longitude) * RAD - Math.atan2(Math.cos(tilt) * Math.sin(along), Math.cos(along))
  return Math.asin(Math.sin(latitude * RAD) * Math.sin(down) + Math.cos(latitude * RAD) * Math.cos(down) * Math.cos(turned)) / RAD
}
const [LOW, GONE] = [5, -7] // the evening starts when the sun is this low, and is over when it is so far below the ground

/** 0 by day, 1 at night. With `place` = { latitude, longitude } it follows the real sun there, about half and half at sunset.
 * Without one: dusk from 5 to 6:30 PM, dawn from 6 to 7:30 AM. */
export function nightAt(date, place = null) {
  if (place) return ease((LOW - sunAt(date, place)) / (LOW - GONE))
  const h = date.getHours() + date.getMinutes() / 60
  return h < 12 ? 1 - ease((h - 6) / 1.5) : ease((h - 17) / 1.5)
}

/** Colour of the light on everything: white by day, a little orange when the sun is low, blue at night. */
export function lightAt(night) {
  const low = Math.max(0, 1 - Math.abs(night - 0.4) * 2.5)
  return [1 - night * 0.5 + low * 0.08, 1 - night * 0.42 - low * 0.04, 1 - night * 0.12 - low * 0.14]
}

/** The sky at the very top of the screen, behind the clock of an iPhone. Deep enough for white or black words on it. */
export const topAt = night => [0.16 - 0.1 * night, 0.47 - 0.39 * night, 0.8 - 0.57 * night]

/** Turns of the two hands of the clock, in radians. */
export const handsAt = date => {
  const m = date.getMinutes() / 60
  return { hour: (((date.getHours() % 12) + m) / 12) * Math.PI * 2, minute: m * Math.PI * 2 }
}
