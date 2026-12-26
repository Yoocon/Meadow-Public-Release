/* "While you were away": one line about what happened since the last visit on this device, or nothing at all.
 * It only repeats what the server wrote down. */
const KEY = 'last visit'
const LEAST = 30 * 60 // shorter than this was no absence
const WEEK = 7 * 86400

export function lastVisit() {
  try {
    return Number(window.localStorage.getItem(KEY)) || null
  } catch {
    return null
  }
}
export function noteVisit(now) {
  try {
    window.localStorage.setItem(KEY, String(Math.floor(now)))
  } catch {
    // a private window has no memory, so it shows no line
  }
}

/** One app by its name, more of them as a number. */
const who = (names, one, many) => {
  const apps = new Set(names)
  return apps.size === 0 ? null : apps.size === 1 ? one([...apps][0]) : many(apps.size)
}

/**
 * @param since, now  the last visit and this moment, in Unix time
 * @param entries     the history: { id, name, what, at, ok, text }, `what` is update, undo, restart, stop or job
 * @returns the line, what needs somebody first, or null when there is nothing to tell
 */
export function awayLine({ since, now, entries, residents }) {
  if (!since || now - since < LEAST) return null
  // Only apps on the map: a helper that stopped shows in the history
  const news = entries.filter(e => e.id && e.at > Math.max(since, now - WEEK))
  const of = (what, ok) => news.filter(e => e.what === what && e.ok === ok)
  const hurt = residents.filter(r => r.mood === 'trouble' && of('stop', false).some(e => e.id === r.id))
  const back = of('stop', true).filter(e => !hurt.some(r => r.id === e.id))
  const updates = of('update', true).length
  const parts = [
    who(
      hurt.map(r => r.name),
      name => `${name} needs help`,
      n => `${n} apps need help`
    ),
    who(
      of('update', false).map(e => e.name),
      name => `the update of ${name} did not work`,
      n => `${n} updates did not work`
    ),
    who(
      entries.filter(e => e.what === 'job' && !e.ok && e.at > Math.max(since, now - WEEK)).map(e => e.name),
      name => `${name} ended with an error`,
      n => `${n} jobs ended with an error`
    ),
    updates ? `${updates} ${updates === 1 ? 'update' : 'updates'}` : null,
    who(
      back.map(e => e.name),
      name => `${name} stopped for a while`,
      n => `${n} apps stopped for a while`
    )
  ].filter(Boolean)
  if (!parts.length) return null
  const line = parts.join(', ')
  return `${line[0].toUpperCase()}${line.slice(1)}.`
}
