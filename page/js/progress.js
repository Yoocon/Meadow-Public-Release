/* What is being done right now, and how it ended: by this page, by another phone, or before the page was opened again */
import { commands, key, make } from './dom.js'
import { portrait } from '../ranch/hub-stage.js'
import { leftOut, placeInLine, versions } from './state.js'

const FACE = { working: 14, happy: 9, sorry: 10 }
const TURN = 1600 // ms for the bar to go across once

/** @param hub  what the parts of the page share, see ui.js */
export function createProgress(hub) {
  const working = new Map() // id of an app, to what this page is doing to it: { action, text }
  const results = new Map() // what ended, to how: { name, ok, text }. Until somebody taps it away or leaves the tab
  const followed = new Map() // id of what the server works on or keeps in line, to its job

  /** What is being done to this app, whoever asked for it, or null. */
  function doing(r) {
    if (r.turn === 'now' && r.job.text) return r.job.text
    return working.get(r.id)?.text || (r.turn === 'now' ? r.line : null)
  }

  /** Does an update have to wait? Waking a computer goes on next to everything else. */
  const taken = () =>
    [...working.values()].some(w => w.action !== 'wake') || hub.view.residents.some(r => r.turn && r.job.action !== 'wake')

  /** It goes on where it was when the page is drawn again. */
  function bar() {
    const fill = make('u')
    fill.style.animationDelay = `-${Math.round(performance.now() % TURN)}ms`
    return make('div', { className: 'meter', ariaHidden: 'true' }, fill)
  }

  function ended(id, name, ok, text) {
    results.delete(id) // the newest one comes last
    results.set(id, { name, ok, text: text || (ok ? 'Done' : 'It did not work. Look at the app') })
    if (ok && hub.byId(id)) hub.stage.cheer(id)
  }

  /** With every report: sees the end of what this page did not start itself. Returns the ids of what just ended. */
  function follow() {
    const news = []
    for (const r of hub.view.residents) {
      const was = followed.get(r.id)
      if (r.turn) followed.set(r.id, r.job.id)
      else followed.delete(r.id)
      if (!was || r.turn || r.job?.id !== was || working.has(r.id) || leftOut(r.job)) continue
      ended(r.id, r.name, r.job.state === 'ok', r.job.text)
      news.push(r.id)
    }
    for (const job of hub.view.jobs) {
      const was = followed.get(job.id)
      if (job.state === 'running') followed.set(job.id, true)
      else followed.delete(job.id)
      if (was && job.state !== 'running')
        ended(job.id, job.title, job.state === 'ok', job.state === 'ok' ? 'It worked' : 'It ended with an error')
    }
    return news
  }

  const standing = r => make('span', { className: 'pill busy', textContent: `Waiting, ${placeInLine(r.turn).toLowerCase()}` })
  const cancelKey = (r, kind = '') =>
    key('Cancel update', () => hub.source.leave(r.id), { off: !!hub.blocked(), small: hub.blocked(), kind })

  const who = (r, face, ...lines) =>
    make(
      'button',
      { type: 'button', className: 'who', onclick: () => hub.card.show(r.id) },
      portrait(r, face),
      make('div', {}, make('b', { textContent: r.name }), ...lines)
    )
  /** One that runs, with its step and a moving bar, or one that waits, with its place. */
  function row(r) {
    const text = doing(r)
    if (text)
      return make(
        'div',
        { className: 'row window' },
        who(r, FACE.working, make('span', { role: 'status', textContent: `${text}…` })),
        bar()
      )
    const what = make('span', { textContent: r.update ? versions(r.update) : '' })
    return make('div', { className: 'row window' }, who(r, undefined, standing(r), what), commands(cancelKey(r, 'wide')))
  }
  const jobRow = job =>
    make(
      'div',
      { className: 'row job window' },
      make('b', { textContent: job.title }),
      make('span', { role: 'status', textContent: 'Running…' }),
      bar()
    )

  /** How it ended. A tap takes the card away. */
  function resultCard([id, { name, ok, text }]) {
    const r = hub.byId(id)
    const words = make('span', { textContent: `${ok ? '✓' : '✕'} ${text.replace(/\.$/, '')}.` })
    const away = () => {
      results.delete(id)
      hub.draw()
    }
    return make(
      'button',
      { type: 'button', className: `card ended ${ok ? 'good' : 'bad'}${r ? '' : ' job'} window`, onclick: away },
      r ? portrait(r, ok ? FACE.happy : FACE.sorry) : null,
      make('div', { role: 'status' }, make('b', { textContent: name }), words),
      make('small', { textContent: 'OK' })
    )
  }

  /** Everything for the top of the Updates tab. `now` is what runs and the line behind it. */
  function cardsNow(now) {
    const busy = new Set(now.map(r => r.id))
    const over = [...results].filter(([id]) => !busy.has(id) && id !== hub.view.halt?.id)
    return [...over.map(resultCard), ...now.map(row), ...hub.view.jobs.filter(job => job.state === 'running').map(jobRow)]
  }

  return { working, results, doing, taken, bar, ended, follow, standing, cancelKey, cardsNow }
}
