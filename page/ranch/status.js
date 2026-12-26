/* From the hub's status report to how a creature feels. Pure functions, no drawing.
 * The input is the list that buildResidents makes (js/state.js).
 * A feeling always comes from real numbers. null means not measured: then nothing is shown and nothing is guessed. */

import { MOVERS } from './movers.js'

const KNOWN = new Set(MOVERS.map(m => m.model.id))

/** The creature that stands for an app of the hub, or null. A name nobody knows is no creature. */
export const creatureOf = app => (KNOWN.has(app?.creature) ? app.creature : null)

/** Who lives in which building (houses.js). A tap opens the card of its app, when somebody picked that creature. The barn is nobody's: it hides the terminal. */
export const LIVES = { gallery: 'cameraleon', cinema: 'projelly', shop: 'panelpede', post: 'delegoat', board: 'slowtome' }

const JUST = 15 * 60 // seconds that a repair or an update stays news
const SHAKY = 0.1
const share = v => (typeof v === 'number' ? v : null)
const DAY = 20 * 3600 // seconds without any use that count as quiet all day

/**
 * mood     what leads: trouble, shaky, full, hot, busy, worried, asleep, resting, unknown or fine
 * puzzled  an update waits
 * proud    fixed or updated a moment ago
 * misses   ids of the creatures it relies on that are down
 * pace     how fast it goes about its day, 1 is normal
 * nap      nobody used it all day (`quiet`, seconds measured by the server; without that number nobody naps)
 * heavy    0 to 1, how full its disk is above the first warning
 */
export function feelingOf(resident, all, now = Date.now() / 1000) {
  const { mood, failing, stats = {}, usual = {}, needs = [], lately = {}, update, limits } = resident
  const cpu = share(stats.cpu)
  const disk = share(stats.disk)
  const often = share(usual.cpu)
  const misses = needs
    .map(id => all.find(r => r.id === id))
    .filter(r => r?.mood === 'trouble')
    .map(creatureOf)
    .filter(Boolean)
  const full = disk !== null && disk >= 0.8
  let lead = 'fine'
  if (mood === 'unknown') lead = 'unknown'
  else if (mood === 'trouble') lead = full && disk >= 0.9 ? 'full' : limits ? 'hot' : 'trouble'
  else if (mood === 'asleep') lead = 'asleep'
  else if (failing > SHAKY) lead = 'shaky'
  else if (mood === 'warn') lead = limits ? 'hot' : full ? 'full' : 'shaky'
  else if (misses.length) lead = 'worried'
  else if (mood === 'busy') lead = 'busy'
  else if (mood === 'resting') lead = 'resting'
  // Well above its own usual: in a hurry. Well below: nothing to do
  let pace = 1
  if (cpu !== null && often) pace = Math.min(1.5, Math.max(0.6, 0.7 + (0.3 * cpu) / often))
  if (lead === 'busy') pace = Math.max(pace, 1.35)
  return {
    mood: lead,
    pace,
    misses,
    down: mood === 'trouble',
    puzzled: !!update,
    nap: ['fine', 'resting'].includes(lead) && share(resident.quiet) >= DAY,
    proud: [lately.update, lately.restart].some(t => t && now - t < JUST && now >= t) && lead === 'fine',
    heavy: disk === null ? 0 : Math.min(1, Math.max(0, (disk - 0.8) / 0.18)),
    line: resident.line || ''
  }
}

/** All creatures at once: Map of creature to { app, does, needs, feeling }. */
export function feelings(residents, now) {
  return new Map(
    residents.filter(creatureOf).map(r => [
      creatureOf(r),
      {
        id: r.id,
        app: r.name,
        does: r.does,
        needs: (r.needs || []).map(id => creatureOf(residents.find(o => o.id === id))).filter(Boolean),
        feeling: feelingOf(r, residents, now)
      }
    ])
  )
}

/** The rainbow stands over the meadow only while nobody is in trouble. */
export const allWell = residents =>
  residents.length > 0 && residents.every(r => ['ok', 'busy', 'resting', 'asleep'].includes(r.mood) && !(r.failing > SHAKY))

const FRESH = 15 * 60
/** What happened between two reports, as { what, id of the creature }: 'backup' finished, the 'pc' woke up, 'trouble', 'fixed' and 'updated',
 * and 'handover' with `to`, the creature that got it, and `thing`: one app gave work to another (`handed`, told by the server, never guessed from how busy they are).
 * Nothing on the first report, and nothing about apps without data. */
export function eventsOf(before, after) {
  if (!before) return []
  const was = new Map(before.map(r => [r.id, r]))
  const well = r => ['ok', 'busy', 'resting'].includes(r.mood)
  const TESTS = {
    backup: (a, b) => typeof a.backup === 'number' && typeof b.backup === 'number' && b.backup < a.backup && b.backup < FRESH,
    pc: (a, b) => creatureOf(b) === 'pandafk' && a.mood === 'asleep' && well(b),
    trouble: (a, b) => b.mood === 'trouble' && a.mood !== 'trouble' && a.mood !== 'unknown',
    fixed: (a, b) => a.mood === 'trouble' && well(b),
    updated: (a, b) => (b.lately?.update || 0) > (a.lately?.update || 0) && well(b)
  }
  const known = after.filter(r => creatureOf(r) && was.has(r.id))
  return [
    ...Object.entries(TESTS).flatMap(([what, test]) => {
      const list = known.filter(r => test(was.get(r.id), r))
      return (ALL.includes(what) ? list : list.slice(0, 1)).map(r => ({ what, id: creatureOf(r) }))
    }),
    ...known.flatMap(r =>
      newer(r.handed, was.get(r.id).handed)
        .map(h => ({ ...h, to: creatureOf(after.find(o => o.id === h.to)) }))
        .filter(h => h.to)
        .map(h => ({ what: 'handover', id: creatureOf(r), to: h.to, thing: h.thing }))
    )
  ]
}
const ALL = ['updated', 'fixed'] // each of them gets its own scene. One backup or one alert stands for all
const newer = (now = [], before = []) => {
  const last = Math.max(0, ...before.map(h => h.at))
  return now.filter(h => h.at > last)
}

/** What happened while the page was closed, for the first report: since `last`, in Unix seconds, the time of the last report that was seen here. Nothing older than half a day, and nothing without that time. */
export function missedOf(residents, last, now = Date.now() / 1000) {
  if (!last || last > now) return []
  const from = Math.max(last, now - 12 * 3600)
  const well = r => creatureOf(r) && ['ok', 'busy', 'resting'].includes(r.mood)
  const saved = residents.find(r => well(r) && typeof r.backup === 'number' && now - r.backup > from)
  return [
    ...(saved ? [{ what: 'backup', id: creatureOf(saved) }] : []),
    ...residents.filter(r => well(r) && (r.lately?.update || 0) > from).map(r => ({ what: 'updated', id: creatureOf(r) }))
  ]
}
