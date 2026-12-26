/* Puts the herd and the world on the screen: one canvas, one loop. It sleeps when nobody moves or the page is hidden.
 * Drag the ground to look along the strip, on a big screen (`wide`) also zoom. picture.js draws, fingers.js hears the finger and the mouse;
 * they share `ranch`, which says what the view is now. */
import { createStage } from './gpu.js'
import { bones } from './rig.js'
import { createHerd } from './herd.js'
import { createView } from './view.js'
import { createCamera } from './camera.js'
import { createLens } from './lens.js'
import { beyond } from './beyond.js'
import { layOut } from './scenery.js'
import { createTour } from './tour.js'
import { createPace, SHARP } from './pace.js'
import { createCounter } from './counter.js'
import { createAlbums } from './album.js'
import { createPicture } from './picture.js'
import { createFingers } from './fingers.js'
import { PLACES, LENGTH, BANK, HOMES, SOLID, WATER, THINGS, BLOOMS, SIGNS, LABELS, placeOf, pathAt } from './world.js'
import { nightAt, lightAt, handsAt, topAt } from './hours.js'
import { createSigns } from './signs.js'
import { TURNING, HOUSES } from './art.js'
import { createHouses, SCREEN } from './houses.js'

const { min, max, abs } = Math
const REST = 0.4 // seconds of rest before the picture is made anew
const IDS = PLACES.map(p => p.id)
/** Where creatures are is worked out this often a second, or twice as often on a quick screen. */
const BEATS = 60

/** `onframe(list)` gets who is on the screen after every picture, with the spot of their feet.
 * `cast` = ids of the ones that live here at first, all when left out; `live(ids)` changes that later.
 * `art` holds everything that was painted before (art.js). `onplace(id)` tells which place is in the middle, `onfps` how the drawing goes,
 * `onhover(what)` what lies under the mouse, after every picture: { one } or { house }, with x, y and unit of its feet, or null.
 * `onpoke(one)` hears a tap on a creature, or on nothing with null, `onhouse(id)` on a building, `onsign(id)` on the signpost or red balloon of a place.
 * `ontop(color)` gets the colour of the sky at the top, `oncaption(words)` what the view travelled to, '' when there is nothing to say. */
export function createMeadow({
  canvas,
  movers,
  cast,
  art,
  onfps,
  onplace,
  onpoke,
  onhouse,
  onmoment,
  onsign,
  ontop,
  oncaption,
  onframe,
  onhover,
  random,
  clock = () => new Date()
}) {
  const stage = createStage(canvas)
  if (!stage) return null
  const scenery = layOut(art.scenery)
  stage.scenery = scenery

  const herd = createHerd({
    room: { depth: BANK, left: 0, right: LENGTH, solid: SOLID, water: WATER, blooms: BLOOMS, placeOf, road: pathAt },
    random
  })
  const things = THINGS.filter(t => TURNING.includes(t.model.id)).map(t => ({
    ...t,
    mesh: stage.load(bones(t.model), art.things[t.model.id]),
    pose: { all: { turn: [0, 0, 0] } }
  }))
  const isHouse = t => HOUSES.includes(t.model.id)
  const turning = things.filter(t => !isHouse(t))
  const houses = createHouses(things.filter(isHouse))
  herd.things.onuse = houses.nudge
  const signs = createSigns(stage, { signs: SIGNS, labels: LABELS, order: IDS })
  const lens = createLens(LENGTH)
  const pace = createPace()
  const counter = createCounter()

  let ahead = 0 // half of the world on the screen where a trip ends, while it is planned
  const camera = createCamera(
    () => {
      const edge = min((ahead || ranch.view.half) * 0.94, LENGTH / 2)
      return [edge, LENGTH - edge]
    },
    () => PLACES.map(p => p.look)
  )

  const ranch = {
    canvas,
    stage,
    herd,
    houses,
    signs,
    camera,
    lens,
    wake,
    view: null,
    look: 0, // the camera's x, as of this picture
    dots: 1, // of the screen for one point
    wide: false, // a big screen: it zooms, and shows the land beyond the ranch
    shades: null, // of what stands beyond the ranch
    night: 0, // 0 by day to 1 at night
    bar: 0, // points at the top that belong to the phone's own clock
    well: true, // all apps are: there is a rainbow
    calls: [], // where somebody needs help: [{ id of the place, one }], the first of each place. An app that no creature stands for has no `one`
    calm: false,
    asleep: false // no picture is on its way until somebody wakes up
  }
  const picture = createPicture(ranch, turning, art.bits)
  const { at, visible, visibleBit } = picture
  const fingers = createFingers(ranch, {
    at,
    balloons: picture.balloons,
    counter,
    onpoke,
    onhouse,
    onhover,
    onsign(sign) {
      onsign?.(sign.go)
      if (sign.one) visit(sign.one)
      else go(sign.go)
    }
  })

  // Who lives here

  const meshes = new Map() // loaded when somebody first needs them
  const meshOf = ({ model }) => {
    if (!meshes.has(model.id)) meshes.set(model.id, stage.load(bones(model), art.creatures[model.id]))
    return meshes.get(model.id)
  }
  const settle = set => {
    const mesh = meshOf(set)
    const one = herd.add(mesh.model, set, HOMES[set.model.id], mesh.top)
    one.mesh = mesh
    return one
  }
  for (const set of movers) if (!cast || cast.includes(set.model.id)) settle(set)
  const lives = id => herd.all.some(o => o.id === id)

  const albums = createAlbums({
    stage,
    houses,
    movers,
    meshOf,
    lives,
    onused() {
      stage.day = lightAt(ranch.night)
      if (!paused) draw()
      pace.rest()
    }
  })

  // The view

  function fit() {
    const size = [canvas.clientWidth || 402, canvas.clientHeight || 700]
    if (ranch.wide) lens.size(...size)
    const view = (ranch.view = ranch.wide ? lens.view : createView(...size))
    const dots = (ranch.dots = min(globalThis.devicePixelRatio || 1, SHARP))
    const [w, h] = [Math.round(view.wide * dots), Math.round(view.high * dots)]
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h]
  }
  function setLook(x) {
    camera.set(x)
    ranch.look = camera.x
  }
  let refit = false // the canvas has another size, the picture not yet
  /** Makes the picture anew, in the size that counts now. That takes the phone a moment, so only while the view rests. */
  function reshape() {
    refit = false
    fit()
    setLook(camera.x) // the ends of the field may be elsewhere now
    pace.rest()
  }
  fit()
  setLook(PLACES[0].look)

  let spot = null // where the server stands, for the sun
  let minute = -1
  /** The light and the clock on the square follow the real time. */
  function tellTime() {
    const date = clock()
    if (Math.floor(date / 60000) === minute) return
    minute = Math.floor(date / 60000)
    const night = (herd.night = ranch.night = nightAt(date, spot))
    stage.day = lightAt(night)
    ontop?.(topAt(night))
    const { hour, minute: long } = handsAt(date)
    for (const t of turning) if (t.model.id === 'hands') t.pose = { hour: { turn: [0, 0, -hour] }, minute: { turn: [0, 0, -long] } }
  }

  let place = ''
  let heard = '' // what onplace heard last: the place, or 'all' when all of the ranch is in view
  function draw() {
    tellTime()
    const shown = picture.draw()
    onframe?.(picture.feet(shown))
    const now = PLACES.find(p => ranch.look < p.x + p.wide) || PLACES.at(-1)
    if (now.id !== place) herd.place = place = now.id
    const told = ranch.wide && lens.whole ? 'all' : place
    if (told !== heard) onplace?.((heard = told))
    if (ranch.wide) fingers.hover()
  }

  // Where the view goes by itself

  let said = ''
  const director = herd.direct(moment => {
    said = moment && moment.says
    onmoment?.(moment)
  })
  let mayTour = true
  const tour = createTour({
    options: () => director.options(IDS),
    play: (id, where) => director.play(id, where),
    go: x => camera.go(x, true),
    random: random || Math.random
  })
  const middle = cast => cast.reduce((sum, o) => sum + o.x, 0) / cast.length

  /** Close up or far away the view stays where it was put. */
  const roams = () => lens.k < 1.6 && ranch.view.half * 2 < LENGTH * 0.7

  let trailing = false // the view walks along with a parade
  /** Nobody touched the meadow for a while: the view follows what is going on. */
  function follow(seconds) {
    trailing = false
    if (!mayTour || (ranch.wide && !roams())) return
    const cast = director.now && !fingers.panning && !camera.moving && herd.alone > 6 && director.cast
    if (!cast) return
    const leader = director.leads()
    trailing = leader !== null
    if (trailing)
      camera.set(ranch.look + (leader - ranch.look) * (1 - Math.exp(-1.4 * seconds))) // a little behind the first one
    else if (abs(middle(cast) - ranch.look) > 0.9) camera.go(middle(cast), true)
  }

  let caption = ''
  /** Nobody is here: the view goes to see who is up to something (tour.js). */
  function travel(seconds) {
    tour.step(seconds, {
      alone: herd.alone,
      allowed: mayTour && (!ranch.wide || lens.k < 1.6) && !ranch.calm && !fingers.held && !fingers.panning && !pace.limited,
      playing: !!director.now,
      there: camera.goal === null || abs(camera.goal - ranch.look) < 0.8
    })
    director.led = herd.touring = tour.on
    const words = tour.on && director.now ? said : ''
    if (words !== caption) oncaption?.((caption = words))
  }

  /** A creature carried to the edge takes the view along. True while it does. */
  function push(x, seconds) {
    const { wide } = ranch.view
    const edge = min(56, wide * 0.15)
    const by = x < edge ? (x - edge) / edge : x > wide - edge ? (x - wide + edge) / edge : 0
    if (!by) return false
    camera.push(by * 5 * seconds)
    ranch.look = camera.x
    fingers.follow()
    return true
  }

  /** The view for this picture. True while it moves. */
  function slide(seconds, now) {
    if (fingers.carries !== null) return push(fingers.carries, seconds)
    const before = ranch.look
    follow(seconds)
    camera.step(seconds, now)
    const zooming = ranch.wide && lens.moving
    if (zooming) {
      const x = lens.step(seconds)
      ranch.view = lens.view
      if (x !== null) camera.set(x)
    }
    ranch.look = camera.x
    if (onfps && (fingers.panning || camera.moving)) counter.slide(ranch.look === before, now - last)
    return camera.moving || zooming
  }

  // One loop

  let paused = false
  let rate = 'auto' // how often it draws: 'auto' as often as the screen shows, but 30 while nobody touches it or a card lies over it; 60 always as often as the screen shows, 30 never more than that
  let resting = 0 // seconds since the view, the finger or a carried creature moved
  let worked = 0 // ms of work in the last picture
  let owed = 0 // seconds that have passed and are not shown yet
  let gentle = false // the last picture was one of the slow ones
  let readied = 0 // ms it took to get everything ready at the start
  let [frame, timer, last] = [0, 0, 0]

  const touched = () => fingers.held || fingers.panning

  /** Whether thirty pictures a second will do now. The creatures are as fast as ever, only the steps between two pictures are longer. */
  function easy() {
    if (rate === 30) return true
    if (touched() || trailing) return false
    return ranch.calm || (rate === 'auto' && !camera.moving && !lens.moving && (herd.alone > 10 || !mayTour))
  }

  /** How many seconds the field moves on in this picture. Always whole steps, so everything moves the same way from picture to picture even when they come a little early or late. */
  function stepOf(passed, beat) {
    herd.rate = 1 / beat
    // What is left of the time goes to the next picture: one that comes late and one that hurries after it make two even steps, not a leap and a step
    owed = last ? min(0.1, owed + passed / 1000) : beat
    // A screen with 75 or 144 pictures a second gets ahead of the time. As soon as that is a whole step, life waits for one picture; the view goes on
    const seconds = max(owed < 0 ? 0 : 1, Math.floor(owed / beat + 0.25)) * beat
    owed = max(-beat, owed - seconds)
    if (owed < 0) owed = min(0, owed + beat * 0.03) // the little that a clock is off is forgiven
    return seconds
  }

  /** Seconds until something moves again, 0 while something does. */
  function idle(sliding) {
    const busy = touched() || tour.on || sliding || houses.busy || signs.busy || herd.things.shakes.length
    return busy || herd.bits.list.some(b => !b.lying && visibleBit(b)) ? 0 : herd.quiet(herd.all.filter(visible))
  }

  function loop(now) {
    frame = 0
    if (document.hidden || paused) return
    const { calm } = ranch
    const eased = easy()
    const gap = eased ? 1000 / 30 : 1000 / pace.rate
    if (last && now - last < gap - 3) {
      frame = requestAnimationFrame(loop)
      return
    }
    const passed = last ? now - last : 0
    const since = gentle ? 0 : passed
    gentle = false
    if (since && eased)
      pace.wait(since) // while we hold back ourselves the phone is not slow
    else if (since && gap < 1000 / 28 && !calm) pace.tick(since, worked)
    resting = touched() || camera.moving || lens.moving ? 0 : resting + passed / 1000
    if (refit && resting > REST) reshape() // never in a slide, nor in the moment between two
    const beat = pace.target < 12 && !calm ? 1 / (2 * BEATS) : 1 / BEATS
    const seconds = stepOf(passed, beat)
    const from = performance.now()
    if (seconds) {
      herd.step(seconds)
      houses.step(seconds)
      signs.step(seconds)
      travel(seconds)
    }
    const sliding = slide(seconds || beat, now)
    last = now
    draw()
    worked = performance.now() - from
    if (onfps && since) report(now, since, eased ? max(gap, pace.target) : pace.target)
    next(idle(sliding))
  }

  /** The next picture: at once, a little later while they only breathe, or when somebody wants something. */
  function next(wait) {
    if (wait > 0.05 && (ranch.calm || herd.alone > 90)) sleep(wait)
    else if (wait > 0.05) {
      gentle = true
      timer = setTimeout(() => {
        if (!frame && !paused && !document.hidden) frame = requestAnimationFrame(loop)
      }, 40)
    } else frame = requestAnimationFrame(loop)
  }

  function report(now, gap, goal) {
    const sums = counter.note(now, gap, worked, goal)
    const { calls, corners } = stage.count
    if (sums) onfps({ ...sums, calls, corners, dots: ranch.dots, why: pace.why, limited: pace.limited, readied })
  }

  function sleep(wait) {
    last = 0
    ranch.asleep = true
    if (!Number.isFinite(wait)) return
    timer = setTimeout(() => {
      herd.skip(wait)
      wake()
    }, wait * 1000)
  }
  function wake() {
    ranch.asleep = false
    clearTimeout(timer)
    if (frame || document.hidden || paused) return
    last = 0
    pace.rest(4)
    frame = requestAnimationFrame(loop)
  }
  function stop() {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    frame = 0
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : wake()))
  stage.onrestore(wake)

  // Where somebody sends the view

  /** Somebody did something: everything is awake. */
  function touch() {
    herd.touch()
    wake()
  }
  /** Goes to x, where the lens will show as much as it is on its way to. */
  function trip(x) {
    if (ranch.wide) ahead = lens.half
    camera.go(x)
    ahead = 0
    touch()
  }
  /** Slides to one of the four places, or shows all of the ranch. */
  function go(id) {
    const all = id === 'all'
    const p = all ? { look: LENGTH / 2 } : PLACES.find(q => q.id === id)
    if (!p) return
    if (ranch.wide) lens.go(all ? lens.least : 1)
    trip(p.look)
  }
  /** Slides to somebody. */
  function visit(one) {
    if (ranch.wide && !roams()) lens.go(1)
    trip(one.x)
  }

  let words = null // what the signposts say
  const write = () => signs.write({ ...words, whole: ranch.wide })

  return {
    herd,
    houses,
    stage,
    draw,
    wake,
    at,
    go,
    portrait: albums.portrait,
    get look() {
      return ranch.look
    },
    set look(x) {
      setLook(x)
    },
    get half() {
      return ranch.view.half
    },
    get lens() {
      return lens
    },
    get tour() {
      return tour
    },
    /** What the signposts say, from the hub: `places` = [{ id, name, help }], `names` = { house: [name, what for] } when the buildings have boards too. */
    write(news) {
      words = news
      write()
      wake()
    },
    /** Who needs help, by place: [{ id, who }]. */
    call(list) {
      ranch.calls = list.map(({ id, who }) => ({ id, one: herd.all.find(o => o.id === who) }))
      wake()
    },
    /** Where the server stands, { latitude, longitude }, or null for fixed hours. */
    set spot(where) {
      if (spot === where) return
      spot = where
      minute = -1
      wake()
    },
    /** 'auto', 60 or 30: how many pictures a second at the most, see `rate`. */
    set rate(which) {
      if (rate === which) return
      rate = which
      pace.rest()
      wake()
    },
    /** How many points at the top the phone keeps for its clock. */
    set bar(points) {
      if (ranch.bar === points) return
      signs.bar = ranch.bar = points
      wake()
    },
    /** Opens the barn or shuts it. */
    door(open) {
      houses.door(open)
      wake()
    },
    /** Where the screen in the barn is, in points, and half its width. */
    get screen() {
      const barn = houses.byId('barn')
      const { x, y, unit } = at(barn.x, barn.z)
      const [px, py] = [SCREEN.back * Math.sin(barn.turn), SCREEN.up * Math.cos(0.3) - SCREEN.back * Math.cos(barn.turn) * Math.sin(0.3)]
      return { x: x + px * unit, y: y - py * unit, half: SCREEN.half * unit }
    },
    /** A big screen, or a phone. The phone's picture is the same as if there were nothing else. */
    get wide() {
      return ranch.wide
    },
    set wide(on) {
      if (ranch.wide === on) return
      ranch.wide = on
      fingers.reset()
      if (!on) {
        canvas.style.cursor = ''
        onhover?.(null)
      } else if (!ranch.shades) {
        const land = beyond(scenery)
        ranch.shades = land.shades
        stage.beyond = land
      }
      if (words) write()
      reshape()
      wake()
    },
    /** The canvas has another size. In a slide the new picture waits for its end. */
    fit() {
      if (!canvas.clientWidth) return
      if (touched() || camera.moving || (ranch.wide && lens.moving)) refit = true
      else {
        reshape()
        draw()
      }
      wake()
    },
    /** Draws every place once, so the phone has everything ready before the first slide. `size` = the portraits that will be asked for. */
    warm(size) {
      const from = performance.now()
      const [tell, here] = [onplace, ranch.look]
      onplace = null
      for (const p of PLACES) {
        ranch.look = p.look
        draw()
      }
      ranch.look = here
      onplace = tell
      place = heard = ''
      draw()
      if (size && herd.all.length) albums.ready(size)
      director.options(IDS) // finds every way to the trees and buildings once
      readied = performance.now() - from
      pace.rest(30)
    },
    pause(on) {
      paused = on
      if (on) return stop()
      pace.rest()
      touch()
    },
    /** Plays a moment now, at its place. */
    play(id) {
      if (!director.play(id, place)) return false
      camera.go(middle(director.cast))
      herd.leave()
      wake()
      return true
    },
    /** Ends the scene that plays. */
    stop() {
      director.stop()
    },
    /** From the keyboard: bigger or smaller around the middle, and to the side by a share of the screen. */
    zoom(factor) {
      if (!ranch.wide) return
      const { view } = ranch
      camera.stop()
      lens.zoom(factor, view.wide / 2, view.high * 0.6, ranch.look)
      touch()
    },
    shift(share) {
      camera.go((camera.goal ?? ranch.look) + share * ranch.view.half * 2)
      touch()
    },
    /** Brings this creature or building into view, left of what covers so many points on the right. When it is there already nothing moves. */
    clear(what, covered) {
      const { view } = ranch
      const { x, y, unit } = at(what.x, what.z)
      const room = max(view.wide - covered, view.wide / 3)
      const high = y > unit * 0.8 && y < view.high
      if (high && x - unit * 0.6 > 0 && x + unit * 0.6 < room) return
      if (!high) lens.go(1)
      const size = (unit * lens.goal) / lens.k
      ahead = lens.half
      camera.go(what.x + (view.wide - room) / 2 / size)
      ahead = 0
      wake()
    },
    /** Who lives here from now on, by id. The others leave, and whoever is new arrives with a few sparks. */
    live(ids) {
      const gone = herd.all.filter(o => !ids.includes(o.id))
      const fresh = movers.filter(m => ids.includes(m.model.id) && !lives(m.model.id))
      if (!gone.length && !fresh.length) return
      fingers.forget(gone)
      gone.forEach(herd.remove)
      for (const one of fresh.map(settle)) {
        herd.bits.sparks(one.x, 0.7, one.z, 9)
        one.news = true
      }
      touch()
    },
    /** New status: the Map from feelings(), whether all is well, and what just happened, from eventsOf(). */
    feel(report, well, events) {
      herd.feel(report, events, well)
      ranch.well = well
      wake()
    },
    /** Hears how the drawing goes, twice a second; null stops it. */
    set onfps(f) {
      onfps = f
      counter.clear()
    },
    /** Something changed that decides how it looks, like the clock. */
    refresh() {
      minute = -1
      touch()
    },
    /** May the view travel by itself? Not while something lies over the field. */
    set tours(on) {
      if (!on && tour.on) camera.stop()
      if (!on || !mayTour) herd.touch()
      mayTour = on
    },
    set calm(on) {
      ranch.calm = herd.calm = on
      wake()
    }
  }
}
