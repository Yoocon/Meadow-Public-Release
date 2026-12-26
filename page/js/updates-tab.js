/* The Updates tab: what is wrong, what is new, and what can be undone */
import { portrait } from '../ranch/hub-stage.js'
import { moodPill } from './card.js'
import { cards, commands, key, make, moment, says } from './dom.js'
import { todoFrom, versions } from './state.js'

/** @param hub  what the parts of the page share, see ui.js */
export function drawUpdates(hub, tab) {
  const { view, card, progress } = hub
  const { now, fix, ready, undo } = todoFrom(view.residents, progress.working)
  const jobs = failedJobs(hub)
  const why = hub.blocked()
  const section = (title, items) => (items.length ? [make('h3', { textContent: title }), cards(items)] : [])
  const act = (r, action, text, kind) =>
    key(
      text,
      () => {
        card.show(r.id)
        card.ask(r, action)
      },
      { off: !!why, small: why, kind }
    )
  /** One app: what changes, and its own key right below. */
  const row = (r, line, button) =>
    make(
      'div',
      { className: 'row window' },
      make(
        'button',
        { type: 'button', className: 'who', onclick: () => card.show(r.id) },
        portrait(r),
        make('div', {}, make('b', { textContent: r.name }), make('span', { textContent: line }))
      ),
      commands(button)
    )

  /** One update did not work, so the ones behind it stayed as they are. */
  const halted = ({ app, name, text, left }) =>
    make(
      'div',
      { className: 'halt window', role: 'status' },
      make('b', { textContent: `The line stopped at ${name}` }),
      says(text),
      says(`Not updated: ${left.join(', ')}.`),
      commands(key('OK', () => hub.source.leave(app)))
    )

  tab.replaceChildren(
    make('h2', { textContent: 'Updates' }),
    ...(view.halt ? [halted(view.halt)] : []),
    ...section('Now', progress.cardsNow(now)),
    ...(now.length || fix.length || view.problems.length || jobs.length || ready.length || view.errors
      ? []
      : [says(view.link === 'live' ? 'Nothing waits for you.' : 'No live data right now.')]),
    ...section('Fix', [...fix.map(r => hub.residentCard(r, r.line, moodPill(r))), ...view.problems.map(problemCard), ...jobs]),
    ...newErrors(view.errors),
    ...section(
      'Ready to update',
      ready.map(r => row(r, r.skipped || versions(r.update), act(r, 'update', 'Update', 'go wide')))
    ),
    ...section(
      'Can be undone',
      undo.map(r => row(r, `${r.undo.from}, since ${moment(r.undo.at)}`, act(r, 'undo', `Back to ${r.undo.to}`, 'wide')))
    ),
    ...hint(view.buttons, ready.length)
  )
}

/** The regular jobs whose last run did not work. Those that somebody named have a button to run them again. */
export function failedJobs(hub) {
  const again = async job => {
    const { ok, message } = await hub.source.runAgain(job.id).catch(() => ({ ok: false, message: 'The server did not answer.' }))
    if (!ok) hub.progress.ended(job.id, job.title, false, message)
    hub.go('updates') // where it shows
  }
  return hub.view.jobs
    .filter(job => job.state === 'failed')
    .map(job =>
      make(
        'div',
        { className: 'row job window' },
        make('b', { textContent: job.title }),
        make('span', { textContent: `The last run ended with an error${job.at ? `, ${moment(job.at)}` : ''}` }),
        ...(job.only ? [] : [commands(key('Run again', () => again(job), { off: !!hub.blocked(), small: hub.blocked(), kind: 'wide' }))])
      )
    )
}

/** What the daily look found, see server/sweep.py. Programs write these lines, so they only ever go in as plain text. */
function newErrors(errors) {
  if (!errors) return []
  const app = ({ name, lines, more }) =>
    make(
      'div',
      { className: 'log window' },
      make('h3', { textContent: name }),
      make('ol', {}, ...lines.map(textContent => make('li', { textContent }))),
      more ? says(`And ${more} more in its log.`) : null
    )
  return [
    make('h3', { textContent: 'New errors in the logs' }),
    says(`Found ${moment(errors.at)}. Nothing like them was there before.`),
    cards(errors.apps.map(app)),
    errors.others ? says(`And in ${errors.others} other ${errors.others === 1 ? 'log' : 'logs'}.`) : null
  ].filter(Boolean)
}

/** Something that is wrong with the hub itself, in the server's words. */
export const problemCard = text => make('div', { className: 'card alert window' }, make('div', {}, make('b', { textContent: text })))

function hint(buttons, waiting) {
  if (!buttons) return []
  if (buttons.off.includes('update'))
    return [says('Updates from here are off. This turns them on, on the server: meadow allow update', 'note')]
  if (!buttons.can.includes('notes'))
    return [says('This knows containers from the community scripts. Everything else is updated by hand, in its console.', 'note')]
  return waiting && buttons.off.includes('notes')
    ? [says('Patch notes are off, because they ask GitHub what is new. This turns them on, on the server: meadow allow notes', 'note')]
    : []
}
