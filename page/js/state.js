/* Turns the server's status report into what the page shows. Pure functions.
 *
 * The report has one entry for each app, see docs/API.md. Shares go from 0 to 1, and a missing number means "not measured".
 * Moods: ok, busy, warn, trouble, resting (nothing to do), asleep (turned off, and that is fine), unknown.
 * Old data is never shown as current: without a live link everyone turns to "unknown". */
const RANK = { trouble: 0, warn: 1, busy: 2, unknown: 3, ok: 4, resting: 5, asleep: 6 }
const WARN_AT = 0.8
const TROUBLE_AT = 0.9
const SHAKY = 0.1
const BACKUP_LATE = 2 * 86400
const DOING = { restart: 'Restarting', update: 'Updating', undo: 'Undoing the update', wake: 'Waking up' }

/** [mood, line, about]: how an app is, in words, and what the trouble is about. */
function moodOf(app, seen, job, live) {
  if (job) return ['busy', DOING[job.action] || 'Working']
  if (!live) return ['unknown', 'No live data']
  if (seen?.gone && app.heat_limits) return ['unknown', 'This server shows no temperature', 'no sensor']
  if (seen?.gone) return ['unknown', 'Not on the server any more', 'gone']
  if (app.heat_limits) return warmth(seen?.heat, app.heat_limits)
  if (typeof seen?.up !== 'boolean') return ['unknown', 'No data']
  if (!seen.up && app.sleeps && seen.failed) return ['warn', 'The last run ended with an error']
  if (!seen.up) return app.sleeps ? ['asleep', 'Turned off'] : ['trouble', 'Not answering', 'down']
  const [part, value] = fullest(seen)
  if (value >= TROUBLE_AT) return ['trouble', `${part} is ${Math.round(value * 100)}% full`]
  if (seen.failing > SHAKY) return ['warn', 'Works, but keeps dropping out']
  if (seen.backup > BACKUP_LATE) return ['warn', `Last backup ${ago(seen.backup)} ago`]
  if (value >= WARN_AT) return ['warn', `${part} is ${Math.round(value * 100)}% full`]
  return seen.cpu >= WARN_AT ? ['busy', 'Working hard'] : ['ok', 'Working fine']
}

/** Asleep when cool, awake when warm, panting when hot. */
function warmth(heat, { cool, hot, danger }) {
  if (typeof heat !== 'number') return ['unknown', 'No data']
  const now = `${Math.round(heat)}°C`
  if (heat >= danger) return ['trouble', `${now}, dangerously hot`]
  if (heat >= hot) return ['warn', `${now}, too hot`]
  return heat < cool ? ['resting', `${now}, nice and cool`] : ['ok', `${now}, warm but fine`]
}

/** The part with the least room left. */
const fullest = seen =>
  [
    ['Disk', seen.disk || 0],
    ['Memory', seen.mem || 0]
  ].sort((a, b) => b[1] - a[1])[0]

/** Only plain web addresses may become links. */
export const webAddress = value => (/^https?:\/\/[^\s"'<>]+$/.test(value || '') ? value : null)

const number = v => (typeof v === 'number' ? v : null)
const share = v => (typeof v === 'number' && v >= 0 ? Math.min(1, v) : null)

/** How much is in use, for the bars on the card. Storage has a disk and nothing else. */
export function usageOf({ stats }) {
  const level = value => (value >= TROUBLE_AT ? 'trouble' : value >= WARN_AT ? 'warn' : 'ok')
  const text = value => (value === null ? 'No data' : value > 0 && value < 0.01 ? 'under 1% used' : `${Math.round(value * 100)}% used`)
  const row = (name, value) => ({ name, value, level: level(value), text: text(value) })
  const disk = row('Disk', stats.disk)
  if (stats.cpu === null && stats.mem === null && stats.disk !== null) return [disk]
  return [row('CPU', stats.cpu), row('Memory', stats.mem), disk]
}

/** "Container 100", or null for something that isn't one. */
export function machineName(machine) {
  const names = {
    lxc: `Container ${machine?.number}`,
    qemu: `VM ${machine?.number}`,
    node: 'The server itself',
    docker: 'Docker container'
  }
  return names[machine?.kind] || null
}

export function ago(seconds) {
  if (seconds >= 2 * 86400) return `${Math.floor(seconds / 86400)} days`
  if (seconds >= 2 * 3600) return `${Math.floor(seconds / 3600)} hours`
  return `${Math.floor(Math.max(1, seconds / 60))} min`
}

/**
 * @param settings  the picked apps
 * @param seen      the report's entry for each app
 * @param actions   what each app allows right now: { [app id]: { restart, update, undo, logs, lately, wake } }
 *                  update: { from, to, risk, copy, notes }     undo: { from, to, at, copy, says }     lately: { update, restart } in Unix time
 * @param jobs      Map of app id to the newest thing done to it: { id, action, state, text, place }, state is running, waiting, ok or failed
 * @param live      true only while the report is fresh
 */
export function buildResidents({ settings, seen, actions = {}, jobs = new Map(), live }) {
  const places = habitatsOf(settings).map(h => h.id)
  return settings.apps.map(app => {
    const allowed = actions[app.id] || {}
    const now = (live && seen?.[app.id]) || {}
    const job = jobs.get(app.id) || null
    const runs = job?.state === 'running'
    const [mood, line, about = null] = moodOf(app, seen?.[app.id], runs ? job : null, live)
    return {
      id: app.id,
      source: app.source,
      name: app.name,
      does: app.does || '',
      creature: app.creature,
      habitat: places.includes(app.habitat) ? app.habitat : places[0],
      open: webAddress(app.open),
      guide: webAddress(app.guide),
      needs: (app.needs || []).filter(id => settings.apps.some(a => a.id === id)),
      machine: app.machine || null,
      isServer: app.machine?.kind === 'node',
      shares: app.shares || 0,
      place: now.place || null,
      limits: app.heat_limits || null,
      heat: number(now.heat),
      mood,
      line,
      about,
      stats: { cpu: share(now.cpu), mem: share(now.mem), disk: share(now.disk), uptime: number(now.uptime) },
      usual: { cpu: share(now.cpu_usual) },
      failing: share(now.failing),
      backup: number(now.backup),
      quiet: number(now.quiet),
      handed: now.handed || [],
      lately: allowed.lately || {},
      restart: allowed.restart === true,
      logs: allowed.logs === true,
      update: allowed.update || null,
      job,
      turn: runs ? 'now' : job?.state === 'waiting' ? job.place : null, // in the line of updates: 1 is the next one
      skipped: allowed.update && leftOut(job) ? job.text : '',
      wake: allowed.wake === true && now.up === false, // it is off, and the server can send it the signal
      undo: allowed.undo || null
    }
  })
}

/** The places in map order. Without any in the settings, everyone lives in one meadow. */
export const habitatsOf = settings => (settings.habitats?.length ? settings.habitats : [{ id: 'home', name: 'Meadow' }])

export const byNeed = residents => [...residents].sort((a, b) => RANK[a.mood] - RANK[b.mood])

/** The line of updates passed this one by, because its offer had changed. */
export const leftOut = job => job?.state === 'failed' && job.text.startsWith('Skipped')

export const versions = u => `${u.from} to ${u.to}`

/** The updates page: what needs doing, most pressing first. `now` is what runs and then the line behind it. Those show nowhere else.
 * `asked` has the ids of what was pressed here while the server has not said yet. */
export function todoFrom(residents, asked = new Map()) {
  const order = r => (typeof r.turn === 'number' ? r.turn : r.turn ? 0 : asked.has(r.id) ? 1e6 : null)
  const rest = residents.filter(r => order(r) === null)
  return {
    now: residents.filter(r => order(r) !== null).sort((a, b) => order(a) - order(b)),
    fix: byNeed(rest).filter(r => r.mood === 'trouble' || r.mood === 'warn'),
    ready: rest.filter(r => r.update),
    undo: rest.filter(r => r.undo)
  }
}

/** Where it stands in the line of updates. */
export const placeInLine = turn => (turn === 1 ? 'Next in line' : `Number ${turn} in line`)

const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** The state of the whole server in two short lines. */
export function headline(residents, link, problems = []) {
  if (link === 'connecting') return ['Waking up', 'Asking the server how everyone is']
  if (link !== 'live') return ['No live data', 'Trying again. Is this device on your home network?']
  const [help, warn] = ['trouble', 'warn'].map(mood => residents.filter(r => r.mood === mood).length)
  const look = warn + problems.length
  const looks = `${count(look, 'thing')} to look at`
  if (!residents.length) return ['Nobody lives here yet', look ? looks : 'Add your first creature']
  const blank = residents.filter(r => r.mood === 'unknown' && !['gone', 'no sensor'].includes(r.about)).length
  const updates = todoFrom(residents).ready.length
  const second = updates ? `${count(updates, 'update')} ready` : `${residents.length} watched${blank ? '' : ', all live'}`
  if (help) return [`${help} ${help === 1 ? 'needs' : 'need'} help`, second]
  if (look) return [looks, second]
  return [blank ? `No data from ${blank}` : 'All good', second]
}
