/* Keeps the pictures even. Watches how far apart they come, asks for fewer while the phone cannot keep up, and always tries again later.
 * The sharpness never changes by itself: a new one means a new picture buffer, and that is a hitch of its own. Pure: it only sees numbers. */

/** Dots the map draws for one point of the screen. Many phones have 3: at 1.5 a slide has the shortest waits there, at 2.5 it looks sharper. */
export const SHARP = 1.5
/** The most pictures a second. All the phone gives first, a steady 30 last: it looks better than a wobbling 45. */
const RATES = [120, 60, 30]
const LOOK = 60 // pictures for one check, or fewer when
const ENOUGH = 1500 // so many ms are over
const SIXTY = 1000 / 60
const FIRST = 15000 // ms at a lower rate before it tries more again, twice as long after every time that failed
const LONGEST = 240000
const LIGHT = 4 // ms of work for a picture. With less than this it is not our work that is slow

export function createPace() {
  let level = 0 // in RATES
  let gaps = []
  let spent = 0 // ms in them
  let worked = 0 // ms of our own work in them
  let skip = 30 // the first pictures come while everything still loads
  let slow = 0 // checks in a row that were too slow
  let best = SIXTY // the shortest steady gap this screen ever showed
  let held = false // the phone or the page around us holds the pictures back, as in low power mode
  let [since, wait] = [0, FIRST]
  let up = false // the last change was a try for more
  let why = 'full speed'
  const target = () => Math.max(1000 / RATES[level], held ? 1000 / 30 : best)
  const change = (to, reason) => {
    level = to
    why = reason
    gaps = []
    skip = 20
    slow = since = spent = worked = 0
  }
  return {
    get rate() {
      return RATES[level]
    },
    get limited() {
      return held
    },
    get why() {
      return why
    },
    /** Milliseconds between two pictures it aims for now. */
    get target() {
      return target()
    },
    /** Something else took the time: a card opened, the page came back. The next pictures don't count. */
    rest(pictures = 20) {
      skip = Math.max(skip, pictures)
      gaps = []
      spent = worked = 0
    },
    /** So many milliseconds at a rate of our own choice: they say nothing about the phone, but the next try comes nearer. */
    wait(ms) {
      since += ms
    },
    /** One picture: milliseconds since the last one, and how many of them it took to make. True when the rate changed. */
    tick(ms, work) {
      since += ms
      if (skip > 0) {
        skip--
        return false
      }
      if (ms > 250) return false
      gaps.push(ms)
      spent += ms
      worked += work
      if (gaps.length < LOOK && spent < ENOUGH) return false
      const sorted = gaps.sort((a, b) => a - b)
      const middle = sorted[sorted.length >> 1]
      if (level === 0) best = Math.min(best, Math.max(1000 / 120, sorted[sorted.length >> 2]))
      const goal = target()
      const late = sorted.filter(g => g > goal * 1.4).length / sorted.length
      const light = worked / sorted.length < LIGHT
      gaps = []
      spent = worked = 0
      if (held && middle < 25) {
        held = false
        why = 'full speed'
      } // low power mode is off again
      if (late > 0.15 || middle > goal * 1.25) {
        if (++slow < 2 || RATES[level] === 30) return false
        const wobbles = level === 0 && best <= 12 // a screen for 120 that does not get them: a steady 60 looks better
        if (light && !wobbles) {
          if (middle > 28) {
            held = true
            why = 'the phone holds back'
          }
          slow = 0
          return false
        }
        if (up) wait = Math.min(LONGEST, wait * 2) // the try failed
        up = false
        change(wobbles ? 1 : 2, `${Math.round(late * 100)}% came late`)
        return true
      }
      slow = 0
      if (since < (up ? 5000 : wait) || !level) return false // one try went well: soon the next
      up = true
      change(best > 12 ? 0 : level - 1, 'trying more again')
      return true
    }
  }
}

/** The speed counter in words, from what the meadow tells. */
export const speedLines = ({ fps, aim, slowest, late, of, ms, worst, dots, why, corners, trip, readied }) => [
  `${fps} pictures a second, aims for ${aim}`,
  `Last 10 seconds: ${late} of ${of} came late, longest wait ${Math.round(slowest)} ms`,
  `Work for one picture ${ms.toFixed(1)} ms, at most ${worst.toFixed(1)} ms`,
  `Sharpness ${dots.toFixed(1)}, ${Math.round(corners / 3000)}k triangles, ${why}${readied ? `, ready in ${Math.round(readied)} ms` : ''}`,
  trip.pictures
    ? `Last slide: ${trip.news > 1 ? Math.round(((trip.news - 1) * 1000) / (trip.to - trip.from)) : 0} finger news a second, the view stood still in ${trip.still} of ${trip.pictures} pictures, longest wait ${Math.round(trip.worst)} ms`
    : 'Slide the map to measure that too'
]
