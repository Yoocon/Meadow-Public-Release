/* The windows around the map: the tabs, the card, and what is said over the map.
 * On a big screen the tabs open beside the map instead of over it (`wide`, and `#app.wide` in style.css). */
import { portrait } from '../ranch/hub-stage.js'
import { createAppsTab } from './apps-tab.js'
import { awayLine, lastVisit, noteVisit } from './away.js'
import { createCard } from './card.js'
import { key, make, says } from './dom.js'
import { icon } from './icons.js'
import { createProgress } from './progress.js'
import { createRenewal, whereItWas } from './renew.js'
import { headline, todoFrom } from './state.js'
import { mountTerminal } from './terminal.js'
import { drawUpdates } from './updates-tab.js'

const SHELL = `
<main id="stage">
  <canvas id="meadow" aria-hidden="true"></canvas>
  <div id="hud">
    <div id="places" role="group" aria-label="Places"></div>
    <p id="notice" role="status" hidden></p>
    <p id="tag" hidden></p>
    <p id="speed" hidden></p>
  </div>
  <button type="button" id="away" hidden></button>
  <p id="caption" aria-hidden="true"></p>
  <section id="welcome" class="window" aria-label="Welcome" hidden></section>
  <section id="updates" class="page" aria-label="Updates" hidden></section>
  <section id="apps" class="page" aria-label="Apps" hidden></section>
  <section id="terminal" class="page" aria-label="Terminal" hidden></section>
  <div id="sheet" class="window" role="dialog" aria-label="App" tabindex="-1"></div>
</main>
<nav id="tabs"></nav>`

const TABS = [
  ['map', 'Map'],
  ['updates', 'Updates'],
  ['apps', 'Apps'],
  ['terminal', 'Terminal']
]
/** From here on the map and one more window fit next to each other. A phone on its side is not high enough. */
const BIG = '(min-width: 900px) and (min-height: 560px)'
const TOLD_FOR = 5000 // ms that a short word stays on the map
const AWAY_FOR = 20000 // and the line about what happened meanwhile

export function createUi({ root, stageFor, source }) {
  root.innerHTML = SHELL
  const $ = id => root.querySelector(`#${id}`)
  let view = { link: 'connecting', buttons: null, problems: [], jobs: [], others: [], residents: [], habitats: [] }
  let tab = 'map'
  let here = null // id of the place in view
  let wide = false
  let doorTo = source.terminal

  const stage = stageFor({
    canvas: $('meadow'),
    onTap: (id, house) => card.show(id, house),
    onMove: id => {
      here = id
      markPlace()
    },
    onSign: () => card.close(false),
    onTerminal: () => go('terminal'),
    onHistory: () => {
      go('apps')
      apps.openHistory(null, true)
    },
    onEmpty: () => {
      if (wide) card.close(false)
    },
    onSay: caption,
    onBlank: () => {
      $('notice').hidden = false
      $('notice').textContent = "This browser can't draw the map. The Apps tab shows everyone."
    }
  })

  /** What the parts of the page share. */
  const hub = {
    source,
    stage,
    get view() {
      return view
    },
    get wide() {
      return wide
    },
    get tab() {
      return tab
    },
    get card() {
      return card
    },
    byId: id => view.residents.find(r => r.id === id),
    /** Why no button works right now, or ''. */
    blocked: () => (view.link !== 'live' ? 'No live data' : view.buttons ? '' : 'Not connected'),
    residentCard: (r, line, right) =>
      make(
        'button',
        { type: 'button', className: 'card window', onclick: () => card.show(r.id) },
        portrait(r),
        make('div', {}, make('b', { textContent: r.name }), make('span', { textContent: line })),
        right
      ),
    creatureName: r => apps.creatureName(r),
    chosen: () => {
      if (tab === 'apps') apps.chosen()
    },
    showMap() {
      go('apps')
      apps.openMap()
    },
    pickFor(at) {
      go('apps')
      apps.pickFor(at)
    },
    showSpeed(text) {
      $('speed').hidden = text === null
      $('speed').textContent = text
    },
    landed,
    go,
    draw
  }
  const progress = (hub.progress = createProgress(hub))
  const card = createCard(hub, $('sheet'))
  const apps = createAppsTab(hub, $('apps'))
  const terminal = (source.mountTerminal || mountTerminal)($('terminal'), source, {
    beside: () => wide,
    onLeave: () => {
      if (wide && tab === 'terminal') go('map')
    }
  })

  // ── Tabs ───────────────────────────────────────────────────────────────────
  $('tabs').append(
    ...TABS.map(([id, name]) =>
      make('button', {
        type: 'button',
        id: `tab-${id}`,
        innerHTML: `${icon(id)}<span>${name}</span>`,
        onclick: () => go(wide && id === tab ? 'map' : id)
      })
    )
  )

  function go(next) {
    if (tab === 'updates' && next !== tab) progress.results.clear()
    tab = next
    apps.reset()
    card.close(false)
    for (const [id] of TABS) {
      if (id !== 'map') $(id).hidden = id !== tab
      if (id === tab) $(`tab-${id}`).setAttribute('aria-current', 'page')
      else $(`tab-${id}`).removeAttribute('aria-current')
    }
    const over = tab !== 'map' && !wide
    root.dataset.beside = wide && tab !== 'map' ? tab : ''
    $('hud').hidden = over
    stage.cover(over)
    if (tab === 'terminal') terminal.show()
    draw()
  }

  /** A red number on a tab. */
  function badge(id, count, text) {
    $(`tab-${id}`).querySelector('i')?.remove()
    if (count) $(`tab-${id}`).append(make('i', { textContent: count, ariaLabel: text }))
  }

  // ── A big screen ───────────────────────────────────────────────────────────
  const big = window.matchMedia(BIG)
  function fitScreen() {
    wide = big.matches
    root.classList.toggle('wide', wide)
    stage.wide(wide)
  }
  big.addEventListener('change', () => {
    const { shows } = apps
    fitScreen()
    terminal.refresh()
    go(tab)
    if (tab === 'apps' && ['map', 'picker'].includes(shows)) apps.reopen(shows)
  })
  $('meadow').addEventListener('pointerdown', () => {
    if (!wide) card.close(false)
  })

  const KEYS = {
    '+': () => stage.zoom(1.35),
    '=': () => stage.zoom(1.35),
    '-': () => stage.zoom(1 / 1.35),
    ArrowLeft: () => stage.shift(-0.4),
    ArrowRight: () => stage.shift(0.4)
  }
  /** Escape shuts the card, then the window beside the map. Plus, minus and the arrows move the map while nothing else listens. */
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && (tab !== 'terminal' || (wide && !event.target.closest?.('#terminal')))) {
      if (card.open || !wide) card.close()
      else if (tab !== 'map') go('map')
      return
    }
    const act = KEYS[event.key]
    if (!act || !wide || event.ctrlKey || event.metaKey || event.altKey || ![document.body, $('meadow')].includes(event.target)) return
    event.preventDefault()
    act()
  })

  // ── Over the map ───────────────────────────────────────────────────────────
  /** The map shows no banner while all is well. Trouble is a red number on Apps, and only a hub without live data says so on the map. */
  function drawStatus() {
    const live = view.link === 'live'
    const failed = view.jobs.filter(job => job.state === 'failed')
    const [title, line] = headline(view.residents, view.link, [...view.problems, ...failed])
    if (!live || $('notice').dataset.link) {
      $('notice').hidden = live
      $('notice').dataset.link = live ? '' : view.link
      $('notice').textContent = `${title}. ${line}`
      $('notice').classList.toggle('bad', view.link === 'offline')
    }
    const help = live ? view.residents.filter(r => r.mood === 'trouble').length + view.problems.length + failed.length : 0
    const { now, ready } = todoFrom(view.residents, progress.working)
    badge('apps', help, `${help} ${help === 1 ? 'needs' : 'need'} help`)
    badge('updates', ready.length, `${ready.length} ready`)
    $('tab-updates').querySelector('u')?.remove()
    if (now.length || view.jobs.some(job => job.state === 'running'))
      $('tab-updates').append(make('u', { role: 'img', ariaLabel: 'Something is running' }))
    $('welcome').hidden = !live || view.residents.length > 0 || (tab !== 'map' && !wide)
  }

  function caption(words) {
    if (words) $('caption').textContent = words
    $('caption').classList.toggle('on', !!words)
  }
  let quiet = 0
  /** Somebody moved in: the map shows it, and says it for a moment. */
  function landed(id, words) {
    go('map')
    if (hub.byId(id)) stage.jump(hub.byId(id).habitat)
    stage.cheer(id)
    clearTimeout(quiet)
    if (!$('notice').hidden) return
    caption(words)
    quiet = setTimeout(() => {
      if ($('caption').textContent === words) caption('')
    }, TOLD_FOR)
  }

  /** A button for each place. The signposts on the map do the same, so these stay out of sight until a keyboard or a screen reader gets to them. */
  let places = ''
  function drawPlaces() {
    const lived = view.habitats
      .filter(h => view.residents.some(r => r.habitat === h.id))
      .map(h => ({ ...h, help: view.residents.some(r => r.habitat === h.id && r.mood === 'trouble') }))
    const now = JSON.stringify([wide, lived])
    if (now !== places) {
      places = now
      const button = (id, textContent, help) => {
        const b = make('button', {
          type: 'button',
          textContent,
          className: help ? 'help' : '',
          onclick: () => {
            card.close(false)
            stage.jump(id)
          }
        })
        if (help) b.setAttribute('aria-label', `${textContent}, someone needs help`)
        b.dataset.id = id
        return b
      }
      $('places').replaceChildren(
        ...(wide ? [button('all', 'Whole ranch')] : []),
        ...(lived.length > 1 ? lived.map(h => button(h.id, h.name, h.help)) : [])
      )
    }
    markPlace()
  }
  /** Which place is in view. */
  function markPlace() {
    for (const b of $('places').children) {
      if (b.dataset.id === here) b.setAttribute('aria-current', 'true')
      else b.removeAttribute('aria-current')
    }
  }

  // ── While you were away ────────────────────────────────────────────────────
  let left = source.leftAt || lastVisit() // the last visit, until what happened since has been told
  let shown = 0
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) left ??= lastVisit()
  })
  /** With the first fresh report of a visit. The line goes away by itself, or opens the details. */
  async function comeBack() {
    if (view.link !== 'live' || document.hidden) return
    const [since, now] = [left, Date.now() / 1000]
    left = null
    noteVisit(now)
    if (!since) return
    const entries = await source.history().catch(() => null)
    const line = entries && awayLine({ since, now, entries, residents: view.residents })
    if (!line) return
    clearTimeout(shown)
    const strip = $('away')
    strip.replaceChildren(make('small', { textContent: 'While you were away' }), make('span', { textContent: line }))
    strip.onclick = () => {
      strip.hidden = true
      go('apps')
      apps.openHistory(since)
    }
    strip.hidden = false
    shown = setTimeout(() => {
      strip.hidden = true
    }, AWAY_FOR)
  }

  // ── A tap on an alert leads to the card of its app, here or in a page that opens for it ──
  let wanted = null
  function showFor(app) {
    if (!app) return go('apps')
    wanted = app
    showWanted()
  }
  function showWanted() {
    if (!wanted || !view.residents.length) return
    const r = hub.byId(wanted)
    wanted = null
    go(r ? 'map' : 'apps')
    if (!r) return
    stage.jump(r.habitat)
    card.show(r.id)
  }
  function fromAddress() {
    const [, name, app] = /^#(app)s?(?:=([\w.%-]+))?$/.exec(window.location.hash) || []
    if (!name) return
    window.history.replaceState(null, '', window.location.pathname)
    showFor(app ? decodeURIComponent(app) : null)
  }
  window.addEventListener('hashchange', fromAddress)
  window.navigator.serviceWorker?.addEventListener('message', event => showFor(event.data?.show))

  // ── A new version of the hub on the server ─────────────────────────────────
  const renewal = createRenewal()
  const before = source.note ? {} : whereItWas()
  /** Nothing is lost when the page opens again: nothing typed, asked, running or just told, and no terminal or picker in use. */
  const calm = () =>
    !document.hidden &&
    !progress.working.size &&
    !(tab === 'updates' && progress.results.size) &&
    card.calm &&
    apps.calm &&
    tab !== 'terminal' &&
    !root.querySelector('#terminal iframe') &&
    !document.activeElement?.closest('input, textarea')

  function draw(ended) {
    drawStatus()
    drawPlaces()
    if (tab === 'updates') drawUpdates(hub, $('updates'))
    if (tab === 'apps') apps.draw()
    card.refresh(ended)
  }

  function update(next) {
    view = next
    if (next.habitats.length) stage.show(next.residents, next.habitats, next.look)
    if (source.terminal !== doorTo) {
      doorTo = source.terminal
      terminal.refresh()
    }
    const ended = progress.follow()
    if (renewal.look(view.version, calm, () => ({ tab, shows: apps.shows, open: hub.byId(card.open) ? card.open : null }))) return
    comeBack()
    showWanted()
    if (before.open && hub.byId(before.open)) card.show(before.open)
    if (view.residents.length) before.open = null
    if (pressing) late.push(...ended)
    else draw(ended)
  }
  // A key that is drawn anew between the finger going down and up would never hear the tap
  let pressing = false
  const late = []
  root.addEventListener('pointerdown', () => {
    pressing = true
  })
  for (const what of ['pointerup', 'pointercancel'])
    window.addEventListener(what, () => {
      pressing = false
      setTimeout(() => {
        if (!pressing) draw(late.splice(0))
      }, 100)
    })

  $('tag').hidden = !source.note
  $('tag').textContent = source.note || ''
  $('welcome').append(
    make('h2', { textContent: 'Your ranch is empty' }),
    says('Pick a creature and choose which app, container or VM it looks after.'),
    key('Add a creature', () => hub.pickFor(), { kind: 'go' })
  )
  fitScreen()
  go(TABS.some(([id]) => id === before.tab) ? before.tab : 'map')
  if (['map', 'settings', 'history'].includes(before.shows) && before.tab === 'apps') apps.reopen(before.shows)
  fromAddress()
  return { stage, update }
}
