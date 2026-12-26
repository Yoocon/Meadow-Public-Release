/* The Apps tab: everyone in a list, the server map, the history, the settings, and the picker of the ranch */
import { portrait } from '../ranch/hub-stage.js'
import { moodPill } from './card.js'
import { cards, key, links, make, moment, says } from './dom.js'
import { drawServerMap } from './server-map.js'
import { createSettings } from './settings.js'
import { byNeed, headline } from './state.js'
import { failedJobs, problemCard } from './updates-tab.js'

/** @param hub  what the parts of the page share, see ui.js */
export function createAppsTab(hub, tab) {
  let shows = 'list' // or 'map', 'history', 'settings', 'picker'
  let past = null // the history: { since, entries, missing }
  const settings = createSettings(hub, tab, { back: () => open('list'), isOpen: () => shows === 'settings' })
  const picker = hub.stage.picker({
    source: hub.source,
    make,
    key,
    view: () => hub.view,
    back: () => open('list'),
    landed: hub.landed
  })
  const DRAW = {
    list: drawList,
    map: drawMap,
    history: drawHistory,
    settings: () => settings.draw(),
    picker: () => {
      if (!tab.contains(picker.box)) tab.replaceChildren(picker.box)
    }
  }
  const draw = () => DRAW[shows]()

  function open(what) {
    shows = what
    if (what === 'settings') settings.open()
    draw()
    tab.scrollTop = 0
  }

  function drawList() {
    const { residents, link, problems } = hub.view
    const jobs = failedJobs(hub)
    const [title, line] = headline(residents, link, [...problems, ...jobs])
    tab.replaceChildren(
      make('h2', { textContent: 'Everyone' }),
      says(`${title}. ${line}${line.endsWith('?') ? '' : '.'}`),
      links(key('Add a creature', () => pickFor(), { kind: 'go' })),
      links(
        key('Server map', () => open('map')),
        key('History', () => openHistory()),
        key('Settings', () => open('settings'))
      ),
      cards([...problems.map(problemCard), ...jobs, ...byNeed(residents).map(r => hub.residentCard(r, r.does, moodPill(r)))])
    )
  }

  /** The whole server on one sheet. The lines of the app on the card stand out. */
  function drawMap() {
    const width = Math.max(300, tab.querySelector('h2')?.clientWidth || 361) // the title fills the column
    const { show, showMachine, open: chosen } = hub.card
    tab.replaceChildren(
      make('h2', { textContent: 'Server map' }),
      says('Lines show who relies on whom.'),
      links(key('List', () => open('list'))),
      drawServerMap(hub.view, { width, chosen, portrait, onApp: id => show(id), onMachine: showMachine })
    )
  }
  window.addEventListener('resize', () => {
    if (hub.tab === 'apps' && shows === 'map') drawMap()
  })

  /** Opens the history, with what is new since then on top. `fromMap`: somebody tapped the notice board, so Back leads there again. */
  async function openHistory(since = null, fromMap = false) {
    const mine = (past = { since, fromMap, entries: null, missing: false })
    open('history')
    mine.entries = await hub.source.history().catch(() => null)
    mine.missing = !mine.entries
    if (past === mine && shows === 'history') draw()
  }

  function drawHistory() {
    const { since, fromMap, missing } = past
    const entries = past.entries || []
    const line = e =>
      make(
        'div',
        { className: 'card event window' },
        make(
          'div',
          {},
          make('b', { textContent: e.name }),
          make('span', { textContent: e.text }),
          make('small', { textContent: moment(e.at) })
        ),
        e.ok ? null : make('span', { className: 'pill warn', textContent: 'Look' })
      )
    const section = (title, some) =>
      some.length ? [title ? make('h3', { textContent: title }) : null, cards(some.map(line))].filter(Boolean) : []
    const isNew = e => !since || e.at > since
    const word = missing ? 'The history could not be loaded.' : past.entries ? 'Nothing happened in the last week.' : 'Loading…'
    tab.replaceChildren(
      make('h2', { textContent: 'History' }),
      links(key('Back', () => (fromMap ? hub.go('map') : open('list')))),
      ...(entries.length ? [] : [says(word)]),
      ...section(since ? 'Since your last visit' : '', entries.filter(isNew)),
      ...section(
        'Before that',
        entries.filter(e => !isNew(e))
      )
    )
  }

  /** Opens the list of creatures, or right away at one thing on the server or one app: { source } or { app }. */
  function pickFor(at = {}) {
    picker.open(at)
    open('picker')
  }

  return {
    draw,
    pickFor,
    openHistory,
    openMap: () => open('map'),
    creatureName: r => picker.nameOf(r),
    /** The card opened or shut: its lines on the map change. */
    chosen: () => {
      if (shows === 'map') drawMap()
    },
    /** What was open, to find it again after the screen was turned. */
    get shows() {
      return shows
    },
    reset() {
      shows = 'list'
    },
    reopen: what => (what === 'history' ? openHistory() : open(what)),
    /** Nobody types or picks. */
    get calm() {
      return shows !== 'picker' && settings.calm
    }
  }
}
