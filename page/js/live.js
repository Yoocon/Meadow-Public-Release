/* Reads the real server through its web part (server/web.py).
 *
 * The status is asked for every five seconds while the page is visible. When no fresh answer came for 35 seconds,
 * the page says so and shows nobody as healthy. */
import { buildResidents, habitatsOf } from './state.js'

const STATUS_EVERY = 5000
const DOOR_EVERY = 30000
const JOB_EVERY = 3000
const STALE_AFTER = 35000
const LOST_AFTER = 60 // questions about a job without an answer
const DOING = { restart: 'Restarting', update: 'Updating', undo: 'Putting the old version back' }
const KEY = 'meadow key' // this page's half of the login, from login.js
const TRY_AGAIN = 'The server did not take it. Try again.'

/** Without storage the server says 401, and the login shows again. */
function ownKey() {
  try {
    return window.localStorage.getItem(KEY) || ''
  } catch {
    return ''
  }
}
const wait = ms => new Promise(done => setTimeout(done, ms))

/** `signedOut` hears that the login has ended: the page loads again, and that shows the login. */
export function liveSource({
  fetch = window.fetch.bind(window),
  clock = Date.now,
  page = document,
  key = ownKey(),
  signedOut = () => window.location.reload()
} = {}) {
  let settings = null
  let stamp = null // the server's short word for these settings: another one means that something was picked or changed
  let report = { apps: {}, others: [], problems: [] }
  let reportAt = -Infinity
  let door = null // what may be pressed and what is running, or null when the server did not say
  let doorAt = -Infinity
  let tell = () => {}
  let timer = 0
  let growsOld = 0
  let watching = 0

  async function ask(path, options, patience) {
    const r = await fetch(path, { ...options, headers: { ...options.headers, 'X-Meadow-Key': key }, signal: AbortSignal.timeout(patience) })
    if (r.status === 401) signedOut()
    return { status: r.status, body: await r.json().catch(() => ({})) }
  }
  async function get(path, patience = 8000) {
    const { status, body } = await ask(path, { cache: 'no-store' }, patience)
    if (status !== 200) throw new Error(body.error || String(status))
    return body
  }
  const post = (path, body) =>
    ask(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, 12000)
  /** For what the server either does or refuses with a sentence. */
  async function wish(path, body) {
    const r = await post(path, body)
    return r.status === 200 ? { ok: true, body: r.body } : { ok: false, message: r.body.error || TRY_AGAIN }
  }

  const appOf = id => settings.apps.find(a => a.id === id)
  const presses = () => settings.apps.filter(a => a.action)
  /** What each app allows, by the page's own ids. */
  function actions() {
    const { restart = [], update = {}, undo = {}, logs = [], lately = {} } = door?.apps || {}
    return Object.fromEntries(
      presses().map(({ id, action }) => [
        id,
        {
          restart: restart.includes(action),
          update: update[action],
          undo: undo[action],
          logs: logs.includes(action),
          lately: lately[action],
          wake: action === door?.wake
        }
      ])
    )
  }
  /** The newest thing done to each app. */
  const jobs = () => new Map(presses().flatMap(({ id, action }) => (door?.jobs[action] ? [[id, door.jobs[action]]] : [])))
  /** The regular jobs that may run again: { id, title, state, at }, state is running, ok or failed. And the ones that failed and have
   * no button here (`only`). Those on the map say so themselves. */
  const regular = () => [
    ...Object.entries(door?.again || {}).map(([id, job]) => ({ id, ...job })),
    ...Object.entries(door?.failed || {})
      .filter(([id]) => !settings.apps.some(a => a.source === id))
      .map(([id, { name, at }]) => ({ id, title: name, state: 'failed', at, only: true }))
  ]
  const atWork = () => [...jobs().values(), ...regular()].some(job => ['running', 'waiting'].includes(job.state))
  /** Why the line ended early, with the page's own names. */
  function halt() {
    if (!door?.halt) return null
    const { app, text, left } = door.halt
    const known = action => presses().find(a => a.action === action)
    const nameOf = action => known(action)?.name || action.replace(/^docker\//, '')
    return { app, id: known(app)?.id, name: nameOf(app), text, left: left.map(nameOf) }
  }

  function send() {
    const live = clock() - reportAt < STALE_AFTER
    const link = live ? 'live' : reportAt === -Infinity && !timer ? 'connecting' : 'offline'
    if (!settings) return tell({ link, buttons: null, problems: [], jobs: [], others: [], habitats: [], residents: [] })
    tell({
      link,
      buttons: door && { can: door.can || [], off: door.off || [] },
      halt: halt(),
      jobs: live ? regular() : [],
      errors: live ? door?.errors || null : null,
      version: report.version || null,
      problems: live ? report.problems : [],
      others: live ? report.others : [],
      habitats: habitatsOf(settings),
      look: settings.look,
      residents: buildResidents({
        settings,
        seen: report.apps,
        actions: actions(),
        jobs: jobs(),
        live
      })
    })
  }

  async function readDoor() {
    doorAt = clock()
    door = await get('api/door').catch(() => null)
  }

  async function round() {
    clearTimeout(timer)
    timer = 0
    if (page.hidden) return
    try {
      settings ||= await get('api/settings')
      report = await get('api/status')
      if (stamp !== null && report.settings !== stamp) settings = await get('api/settings')
      stamp = report.settings
      source.terminal = settings.terminal
      reportAt = clock()
      clearTimeout(growsOld)
      growsOld = setTimeout(send, STALE_AFTER + 100) // says so on time, also while an answer hangs
    } catch {
      // send() shows how old the last answer is
    }
    if (settings && (!door || clock() - doorAt >= DOOR_EVERY || atWork())) await readDoor()
    clearTimeout(timer)
    timer = setTimeout(round, atWork() ? JOB_EVERY : STATUS_EVERY)
    send()
  }

  /** Follows a job until the server says how it ended. */
  async function follow(action, id, onStep) {
    const turn = ++watching
    for (let misses = 0; misses < LOST_AFTER;) {
      await wait(JOB_EVERY)
      await readDoor()
      if (turn === watching) send()
      const job = door?.jobs[action]
      if (!job) {
        misses += 1
        continue
      }
      misses = 0
      if (job.id !== id) break // a later job of this app, from another phone: how this one ended is gone
      if (job.state === 'ok') return { ok: true, message: job.text }
      if (job.state === 'failed') return { ok: false, message: job.text || 'It did not work. Check the app.' }
      onStep(job.text || DOING[job.action])
    }
    return { ok: false, message: 'Lost sight of it. Check the app before trying again.' }
  }

  const source = {
    terminal: null,
    start(onChange) {
      tell = onChange
      send()
      page.addEventListener('visibilitychange', () => {
        if (page.hidden) return
        send()
        round()
      })
      return round()
    },
    changePassword: (now, password) => wish('api/door/password', { now, password }),
    async logout(everywhere = false) {
      const r = await wish('api/door/logout', { everywhere })
      if (r.ok) signedOut()
      return r
    },
    /** The app's last few log lines. The server takes everything secret out of them. */
    why: id => get(`api/why?app=${encodeURIComponent(appOf(id).action)}`, 50000),
    /** What the makers wrote about the versions after the one that runs, see server/release_notes.py. */
    async notes(id) {
      const { status, body } = await ask(`api/notes?app=${encodeURIComponent(appOf(id).action)}`, { cache: 'no-store' }, 20000)
      return status === 200 ? body : { error: body.error || 'The server did not answer.' }
    },
    /** What happened in the last week, with the page's own names and ids. */
    async history() {
      const { entries } = await get('api/history')
      return entries.map(e => {
        const app = presses().find(a => a.action === e.app)
        return { ...e, id: app?.id || null, name: app?.name || e.name || e.app.replace(/^docker\//, '') }
      })
    },
    /** Alerts on this device: the server's public key, and one wish: { add: subscription }, { remove: endpoint } or { test: endpoint }. */
    alertsKey: async () => (await get('api/alerts')).key,
    alertsWish: body => wish('api/alerts', body),
    /** What a creature can stand for: { found: [...], problem }. */
    found: () => get('api/found', 20000),
    /** One change: { pick: { source, creature, habitat } } or { drop: source }. The answer has the id of what was picked. */
    async change(body) {
      const r = await wish('api/picks', body)
      if (!r.ok) return r
      settings = r.body
      await round()
      return { ok: true, id: (body.pick && settings.apps.find(a => a.source === body.pick.source)?.id) || null }
    },
    /** Takes an update out of the line, or away the message about the app that ended it. */
    async leave(app) {
      const r = await wish('api/door/act', { app: appOf(app)?.action || app, action: 'leave' })
      await readDoor()
      send()
      return r
    },
    /** Starts a regular job again. How it goes comes with the reports. */
    async runAgain(job) {
      const { status, body } = await post('api/door/act', { app: job, action: 'again' })
      await readDoor()
      send()
      return status === 202 ? { ok: true } : { ok: false, message: `Not done: ${body.error || 'the server said no'}.` }
    },
    /** Asks for one named action, then follows it to its end. `copy` is the one that the question was about. */
    async act(id, action, onStep, copy) {
      const app = appOf(id).action
      const { update, undo } = actions()[id]
      const version = { update, undo }[action]?.to
      const r = await post('api/door/act', { app, action, version, copy })
      if (r.body.state === 'waiting') {
        await readDoor()
        send()
        return { ok: true, waiting: true }
      }
      if (r.status === 202) {
        onStep(DOING[action])
        return follow(app, r.body.id, onStep)
      }
      await readDoor()
      send()
      return { ok: false, message: `Not done: ${r.body.error || 'the server said no'}.` }
    }
  }
  return source
}
