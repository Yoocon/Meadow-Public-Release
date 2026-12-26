/* How the drawing goes, for the speed counter: all pictures of the last ten seconds, and the script time of each. */
const LONG = 10000
const OFTEN = 500
const sum = list => list.reduce((a, b) => a + b, 0)

export function createCounter() {
  const book = [] // [when, ms since the picture before, ms of work, whether it came late]
  let told = 0
  const counter = {
    /** The last time the view was moved: pictures, how many of them stood still, the longest wait, and the news of the finger. */
    trip: null,
    begin(now) {
      counter.trip = { pictures: 0, still: 0, worst: 0, news: 0, from: now, to: now }
    },
    /** A picture of a moving view. */
    slide(stood, wait) {
      counter.trip.pictures++
      if (stood) counter.trip.still++
      counter.trip.worst = Math.max(counter.trip.worst, wait)
    },
    /** The finger reported something. */
    heard(time) {
      if (time <= counter.trip.to) return
      counter.trip.news++
      counter.trip.to = time
    },
    clear() {
      book.length = 0
    },
    /** Notes one picture. Twice a second it gives back the sums, else null. */
    note(now, gap, ms, goal) {
      book.push([now, gap, ms, gap > goal * 1.5])
      if (now - told < OFTEN) return null
      told = now
      while (book[0][0] < now - LONG) book.shift()
      const [gaps, costs] = [1, 2].map(k => book.map(b => b[k]))
      const recent = gaps.slice(-30)
      return {
        fps: Math.round((1000 * recent.length) / sum(recent)),
        slowest: Math.max(...gaps),
        late: book.filter(b => b[3]).length,
        of: gaps.length,
        ms: sum(costs) / costs.length,
        worst: Math.max(...costs),
        aim: Math.round(1000 / goal),
        trip: counter.trip
      }
    }
  }
  counter.begin(0)
  return counter
}
