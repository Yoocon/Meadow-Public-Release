/* The view travels by itself while nobody touches the field: to where something is going on, next to where friends play, then on to another place.
 * Pure: it decides, the meadow does. A touch ends it at once, because `alone` starts again at 0. */

const STARTS = 10 // seconds without a touch
const ENDS = 190 // then everybody calms down and the phone may rest
const LINGER = 6 // after a scene, before it moves on
const LONGEST = 12 // seconds on the way, then it begins with whoever is there
const CLOSE = 1.5 // units: near enough to begin without going on
const REPEAT = 12 // scenes to go by before the same one is worth a trip again

/** `options()` lists what could play now: { id, place, x, why }, where why is 'news' for something that just happened and 'play' for plain play.
 *  `play(id, place)` starts one and says whether it could. `go(x)` sends the view there. `random` gives 0 to 1. */
export function createTour({ options, play, go, random }) {
  let state = 'off'
  let next = null
  let clock = 0
  const seen = []
  const visits = {}
  /** What happened comes first, then what is true about the server, then play. Among those the place that was shown least, and never the same one twice in a row. */
  function choose(only) {
    const list = options().filter(o => !only || o.place === only)
    const news = list.find(o => o.why === 'news')
    if (news) return news
    const fresh = list.filter(o => !seen.includes(o.id))
    const real = fresh.filter(o => o.why !== 'play')
    const from = real.length && random() < 0.7 ? real : fresh
    const least = place => (visits[place] || 0) + (place === next?.place ? 1 : 0)
    const low = Math.min(...from.map(o => least(o.place)))
    const best = from.filter(o => least(o.place) === low)
    return best[Math.floor(random() * best.length)]
  }
  function set(to) {
    state = to
    clock = 0
  }
  function begin() {
    if (!play(next.id, next.place)) return false
    seen.push(next.id)
    if (seen.length > REPEAT) seen.shift()
    visits[next.place] = (visits[next.place] || 0) + 1
    set('watching')
    return true
  }
  return {
    get on() {
      return state !== 'off'
    },
    get state() {
      return state
    },
    /** `alone` = seconds since the last touch, `allowed` = the field is open and may move, `playing` = a scene runs, `there` = the view has arrived. */
    step(seconds, { alone, allowed, playing, there }) {
      if (!allowed || alone < STARTS || alone > ENDS) {
        if (state !== 'off') set('off')
        return
      }
      clock += seconds
      if (state === 'off') {
        set(playing ? 'watching' : 'choosing')
        return
      }
      if (state === 'watching') {
        if (!playing) set('lingering')
        return
      }
      if (state === 'lingering') {
        if (clock > LINGER) set('choosing')
        return
      }
      if (state === 'choosing') {
        if (clock < 0.4) return
        clock = 0
        const found = choose()
        if (!found) return
        next = found
        go(next.x)
        set('going')
        return
      }
      if (!there && clock < LONGEST) return
      // They may have walked on meanwhile: after them
      const now = options().find(o => o.id === next.id && o.place === next.place)
      if (now && clock < LONGEST && Math.abs(now.x - next.x) > CLOSE) {
        next = now
        go(now.x)
        return
      }
      // Whoever was to play may have other plans by now: then something else in the same place, or on we go
      if (begin()) return
      const other = choose(next.place)
      if (!other) {
        set('choosing')
        return
      }
      const close = Math.abs(other.x - next.x) < CLOSE
      next = other
      if (close && begin()) return
      go(next.x)
      set('going')
    }
  }
}
