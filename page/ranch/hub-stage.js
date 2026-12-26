/* The ranch as the page uses it: createStage() is the map with everything that can be told to it, portrait() a creature for cards and lists */
import { createMeadow } from './meadow.js'
import { createNames } from './names.js'
import { loadArt } from './art.js'
import { MOVERS } from './movers.js'
import { speedLines } from './pace.js'
import { feelings, allWell, eventsOf, missedOf, creatureOf, LIVES } from './status.js'
import { createPicker } from './picker.js'
import { who } from './roster.js'
import { PLACES } from './world.js'

const art = loadArt(MOVERS.map(m => m.model))
const FACE = 156 // size of a portrait
let meadow = null
/** When this phone last saw a report, so a backup or an update of the night still gets its scene in the morning, once. */
const seenAt = {
  last: 0,
  wrote: 0,
  now() {
    const t = Date.now() / 1000
    if (t - this.wrote < 60) return
    this.wrote = t
    try {
      localStorage.setItem('ranch-seen', Math.round(t))
    } catch {
      /* a private window keeps nothing */
    }
  }
}
try {
  seenAt.last = +localStorage.getItem('ranch-seen') || 0
} catch {
  /* then only what happens from now on */
}
const waiting = new Set() // portraits asked for before the drawing was ready

/** The way into the barn, in ms: the doors swing open, then the view goes into the screen behind them. */
const [DOORS, INTO] = [330, 520]

/** Who still has a name tag when all of the ranch is in view and the tags would lie on each other. */
const LOUD = one => one.feeling.down || ['full', 'hot', 'shaky'].includes(one.feeling.mood)
const CROWDED = 60 // points for one unit: with less only the loud ones keep their tag

/** `onTap(id, house)` gets the app whose creature or building was tapped, `onTerminal` hears that somebody went through the barn,
 * `onHistory` that somebody reads the notice board, `onEmpty` hears a tap on the grass, `onSign` a tap on a signpost or a red balloon, `onSay(words)` what is to be seen while the view travels by itself,
 * `onBlank` that this browser can't draw. */
export function createStage({ canvas, onTap, onMove, onTerminal, onHistory, onSay, onEmpty, onSign, onBlank }) {
  const names = document.createElement('div')
  names.className = 'names'
  canvas.after(names)
  const dark = document.createElement('div') // the inside of the screen, over the field
  dark.className = 'inside'
  dark.hidden = true
  names.after(dark)
  const tags = createNames(names)
  const tip = document.createElement('div') // what lies under the mouse
  tip.className = 'tip window'
  tip.hidden = true
  dark.after(tip)
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  // On the home screen of an iPhone a bar of one colour lies behind its clock (`#cap` in app.html): the sky runs into it
  const cap = document.getElementById?.('cap')
  let above = ''
  const paintCap = () => {
    if (cap?.style) cap.style.backgroundColor = covered ? '' : above
  }
  const measureCap = () => {
    if (meadow) meadow.bar = cap?.offsetHeight || 0
  }
  new ResizeObserver(() => {
    measureCap()
    meadow?.fit()
  }).observe(canvas) // the phone was turned, or its keyboard came up
  let last = null
  let first = true
  let [covered, held, place, measure, wide] = [false, false, null, null, false]
  let told = ''
  const waitingNews = [] // what happened before the drawing was ready
  /** Name and status next to the mouse, as on the card. The barn only says what is in it. */
  function hover(what) {
    const app = what && last?.find(r => creatureOf(r) === (what.one ? what.one.id : LIVES[what.house]))
    const lines =
      what?.house === 'barn'
        ? ['Terminal', '', '']
        : what?.house === 'board'
          ? ['History', '', '']
          : app
            ? [app.name, app.line, app.mood]
            : null
    tip.hidden = !lines || entering
    if (!lines) return
    if (told !== lines.join('|')) {
      told = lines.join('|')
      const [name, line, mood] = lines
      const [b, pill] = [document.createElement('b'), document.createElement('span')]
      Object.assign(pill, { className: `pill ${mood}`, textContent: line })
      b.textContent = name
      tip.replaceChildren(b, ...(line ? [pill] : []))
    }
    const [x, y] = [
      Math.min(canvas.clientWidth - tip.offsetWidth / 2 - 8, Math.max(tip.offsetWidth / 2 + 8, what.x)),
      Math.max(tip.offsetHeight + 8, what.y - (what.tall + what.up) * what.unit - 14)
    ]
    tip.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`
  }
  const appOf = one => last?.find(r => creatureOf(r) === one.id)?.id

  // The four places of the ranch have their own names in the hub's settings: the same one, or else the one in the same row
  const placeFor = habitat => PLACES.find(p => p.id === habitat)?.id || PLACES[lands.findIndex(h => h.id === habitat)]?.id
  const habitatFor = place => lands.find(h => h.id === place)?.id || lands[PLACES.findIndex(p => p.id === place)]?.id || place
  const homeOf = r => who(creatureOf(r))?.place || placeFor(r.habitat)

  // Into the barn. A second tap skips the rest
  let steps = []
  /** The boards of the world say the names of the hub, and who needs help. */
  let [lands, options] = [[], {}]
  function tellSigns() {
    if (!meadow) return
    const places = lands
      .map(({ id, name }) => ({ id: placeFor(id), name }))
      .filter(p => p.id && last.some(r => homeOf(r) === p.id))
      .map(p => ({ ...p, help: last.some(r => homeOf(r) === p.id && r.mood === 'trouble') }))
    const names = options.labels
      ? {
          barn: ['Terminal', 'Type on the server'],
          ...Object.fromEntries(
            Object.entries(LIVES)
              .map(([house, id]) => [house, last.find(r => creatureOf(r) === id)])
              .filter(([, r]) => r)
              .map(([house, r]) => [house, [r.name, r.does]])
          ),
          board: ['History', 'What happened lately']
        }
      : null
    meadow.spot = options.location || null
    meadow.rate = options.rate || 'auto'
    meadow.write({ places, names })
    // Whoever has a creature goes first, it shows where
    meadow.call(
      places
        .filter(p => p.help)
        .map(({ id }) => ({ id, who: creatureOf(last.find(r => homeOf(r) === id && r.mood === 'trouble' && creatureOf(r))) }))
    )
  }
  let entering = false
  function visit(house) {
    if (house === 'board') {
      onHistory()
      return
    }
    if (house !== 'barn') {
      const app = last?.find(r => creatureOf(r) === LIVES[house])
      if (app) onTap(app.id, house)
      return
    }
    if (entering || !onTerminal) return
    if (calm.matches) {
      onTerminal()
      return
    }
    entering = true
    dark.hidden = false
    names.hidden = true
    meadow.door(true)
    steps = [
      setTimeout(() => {
        const { x, y, half } = meadow.screen
        const [wide, high] = [canvas.clientWidth, canvas.clientHeight]
        const near = 1.1 * Math.max(wide / 2 / half, high / 2 / half / 0.78)
        Object.assign(canvas.style, {
          transition: `transform ${INTO}ms cubic-bezier(0.6, 0, 0.9, 0.5)`,
          transformOrigin: `${x}px ${y}px`,
          transform: `translate(${wide / 2 - x}px, ${high / 2 - y}px) scale(${near})`
        })
        Object.assign(dark.style, { transition: `opacity 160ms linear ${INTO - 170}ms`, opacity: 1 })
      }, DOORS),
      setTimeout(onTerminal, DOORS + INTO)
    ]
  }
  /** Back to how the field looks from outside. */
  function outside() {
    if (!entering) return
    entering = false
    steps.forEach(clearTimeout)
    Object.assign(canvas.style, { transition: '', transform: '' })
    Object.assign(dark.style, { transition: '', opacity: 0 })
    dark.hidden = true
  }
  dark.addEventListener('pointerdown', () => {
    if (entering) onTerminal()
  })

  art.then(ready => {
    meadow = createMeadow({
      canvas,
      movers: MOVERS,
      cast: (last || []).map(creatureOf),
      art: ready,
      onplace: id => onMove(habitatFor(id)),
      onsign: id => onSign?.(habitatFor(id)),
      ontop: rgb => {
        above = `rgb(${rgb.map(v => Math.round(v * 255))})`
        paintCap()
      },
      onpoke: one => {
        const id = one && appOf(one)
        if (id) onTap(id)
        else if (!one) onEmpty?.()
      },
      onhover: hover,
      onhouse: visit,
      oncaption: onSay,
      onframe: shown => tags(wide && meadow.lens.view.unit < CROWDED ? shown.filter(s => LOUD(s.one)) : shown)
    })
    if (!meadow) return onBlank?.()
    canvas.classList.add('drawn') // its signposts lead to the places from now on
    meadow.calm = calm.matches
    meadow.onfps = measure
    canvas.addEventListener('webglcontextlost', () => canvas.classList.remove('drawn'))
    canvas.addEventListener('webglcontextrestored', () => canvas.classList.add('drawn'))
    calm.addEventListener('change', () => {
      meadow.calm = calm.matches
    })
    measureCap()
    if (last) {
      meadow.feel(feelings(last), allWell(last), waitingNews.splice(0))
      tellSigns()
    }
    meadow.warm(FACE)
    if (wide) meadow.wide = true
    if (place) meadow.go(place === 'all' ? place : placeFor(place))
    if (held) meadow.tours = false
    if (covered) meadow.pause(true)
    waiting.forEach(paint => paint())
    waiting.clear()
  })

  return {
    /** `look` = { labels: true for a board at each building, location: { latitude, longitude } for the sun, rate: 'auto', 60 or 30 pictures a second }, all from the settings. */
    show(residents, habitats = [], look = {}) {
      ;[lands, options] = [habitats, look]
      const live = residents.some(r => r.mood !== 'unknown')
      const events = first ? missedOf(residents, seenAt.last) : eventsOf(last, residents)
      last = residents
      if (live) {
        first = false
        seenAt.now()
      }
      if (!meadow) waitingNews.push(...events)
      meadow?.live(residents.map(creatureOf))
      meadow?.feel(feelings(residents), allWell(residents), events)
      tellSigns()
    },
    cheer(id) {
      meadow?.herd.cheer(creatureOf(last?.find(r => r.id === id)))
      meadow?.wake()
    },
    jump(habitat) {
      place = habitat
      meadow?.go(habitat === 'all' ? habitat : placeFor(habitat))
    },
    /** Another tab is open: no field, so no names either. Coming back, the barn shuts its doors. */
    cover(on) {
      covered = on
      paintCap()
      outside()
      names.hidden = on
      meadow?.pause(on)
      if (!on) meadow?.door(false)
    },
    /** A card lies over the field: the view stays where it is. */
    hold(on) {
      held = on
      if (meadow) meadow.tours = !on
    },
    resize() {
      meadow?.fit()
    },
    /** A big screen: zoom, the mouse, and the land beyond the ranch. */
    wide(on) {
      wide = on
      if (meadow) meadow.wide = on
    },
    /** A card covers so much of the right side: whoever it is about slides out from under it. */
    clear(id, house, covered) {
      const what = house ? meadow?.houses.byId(house) : meadow?.herd.all.find(o => o.id === creatureOf(last?.find(r => r.id === id)))
      if (what) meadow.clear(what, covered)
    },
    /** The way to choose who lives here and what each one stands for (picker.js). */
    picker: tools => createPicker({ ...tools, portrait, habitatFor }),
    /** From the keyboard. */
    zoom(factor) {
      meadow?.zoom(factor)
    },
    shift(share) {
      meadow?.shift(share)
    },
    /** Tells in a few lines how the drawing goes, twice a second. null stops it. */
    measure(f) {
      measure = f && (news => f(speedLines(news)))
      if (meadow) meadow.onfps = measure
    }
  }
}

/** The creature of an app on a small canvas, or an empty spot when it has none, or the building it lives in. It has draw(frame) like the hub's own: 7 is asleep, everything else awake. */
export function portrait(app, frame = ['asleep', 'resting'].includes(app.mood) ? 7 : 4, house = null) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = FACE
  canvas.setAttribute('aria-hidden', 'true')
  let wish = frame
  const id = house || creatureOf(app)
  const paint = () => {
    if (id) meadow?.portrait(id, canvas, !house && wish === 7)
    else nobody(canvas)
  }
  if (house) canvas.dataset.house = house
  canvas.draw = f => {
    wish = f
    if (meadow) paint()
    else waiting.add(paint)
  }
  canvas.draw(frame)
  return canvas
}

/** Nobody stands for this app yet: an empty spot with a plus. */
function nobody(canvas) {
  const pen = canvas.getContext('2d')
  const [middle, r] = [FACE / 2, FACE * 0.3]
  pen.clearRect(0, 0, FACE, FACE)
  Object.assign(pen, { strokeStyle: '#8b8f72', lineWidth: FACE * 0.045, lineCap: 'round' })
  pen.setLineDash?.([FACE * 0.07, FACE * 0.1])
  pen.beginPath()
  pen.arc(middle, middle, r, 0, Math.PI * 2)
  pen.stroke()
  pen.setLineDash?.([])
  pen.beginPath()
  for (const [x, y] of [
    [r * 0.4, 0],
    [0, r * 0.4]
  ]) {
    pen.moveTo(middle - x, middle - y)
    pen.lineTo(middle + x, middle + y)
  }
  pen.stroke()
}
