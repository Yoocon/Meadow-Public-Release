/* The card of one creature, or of a container or VM without one: how it is, its buttons, and the questions before they do anything */
import { portrait } from '../ranch/hub-stage.js'
import { commands, key, link, make, moment, pill, says } from './dom.js'
import { icon } from './icons.js'
import { notesView } from './notes.js'
import { PILL, machineNow } from './server-map.js'
import { ago, machineName, usageOf } from './state.js'
import { swipeToClose } from './swipe.js'

const FACE = { asleep: 7, happy: 9, working: 14 }
const others = n => (n === 1 ? 'one other app' : `${n} other apps`)
const WORDS = {
  wake: {
    ask: r => `Wake ${r.name}?`,
    lines: () => ['It gets the wake signal over your home network. Starting takes a minute or two.'],
    yes: 'Wake it',
    done: r => `${r.name} is awake.`
  },
  restart: {
    ask: r => `Restart ${r.name}?`,
    lines: r =>
      (r.shares ? [`This restarts all of ${r.place || machineName(r.machine)}, with ${others(r.shares)} in it.`] : []).concat(
        'It will be gone for about a minute.'
      ),
    yes: 'Restart',
    done: r => `${r.name} is back.`
  },
  update: {
    ask: r => `Update ${r.name} to ${r.update.to}?`,
    lines: r => r.update.copy,
    yes: 'Update',
    done: r => `${r.name} is up to date.`
  },
  undo: {
    ask: r => `Put ${r.name} back to ${r.undo.to}?`,
    lines: r => r.undo.says,
    yes: 'Undo update',
    done: r => `${r.name} is back on the old version.`
  }
}

export const moodPill = r => pill(r.mood, r.about === 'gone' ? 'Gone' : PILL[r.mood])

/** @param hub  what the parts of the page share, see ui.js */
export function createCard(hub, sheet) {
  const { source, stage, progress } = hub
  let open = null // id of the creature on the card, or 'machine'
  let machine = null // the container or VM on the card, when it has no creature
  let house = null // the building that was tapped: the card shows that instead of the creature
  let dialog = null // { kind: 'ask' | 'why' | 'notes' | 'done' | 'failed', id, action, text }
  let returnTo = null

  swipeToClose(sheet, { isOpen: () => open !== null, close })

  function show(id, building = null) {
    machine = null
    house = building
    raise(id)
  }
  function showMachine(m) {
    machine = m
    house = null
    raise('machine')
  }
  function raise(id) {
    dialog = null
    returnTo = document.activeElement
    open = id
    stage.hold(true)
    draw()
    if (hub.wide && !machine) stage.clear(id, house, sheet.offsetWidth + 40)
    hub.chosen(open)
    sheet.classList.add('on')
    sheet.scrollTop = 0
    sheet.focus({ preventScroll: true })
  }
  function close(refocus = true) {
    if (!open) return
    open = dialog = null
    stage.hold(false)
    sheet.classList.remove('on')
    hub.chosen(null)
    if (refocus) returnTo?.focus?.({ preventScroll: true })
  }
  /** Somebody read how it ended, so the Updates tab does not say it once more. */
  function read() {
    progress.results.delete(open)
    dialog = null
    hub.draw()
  }
  function back() {
    dialog = null
    draw()
  }

  // ── What is on it ──────────────────────────────────────────────────────────
  function draw() {
    if (machine) return drawMachine()
    const r = hub.byId(open)
    if (!r) return close()
    // What the question was about is gone meanwhile
    if (
      dialog?.kind === 'ask' &&
      ((dialog.action === 'update' && (!r.update || r.turn)) ||
        (dialog.action === 'wake' && !r.wake) ||
        (dialog.action === 'undo' && r.undo?.copy !== dialog.copy))
    )
      dialog = null
    if (dialog?.waits && typeof r.turn !== 'number') dialog = null // its turn came
    const text = progress.doing(r)
    const now = text ? { kind: 'work', text } : dialog
    const face = portrait(r, now?.kind === 'work' ? FACE.working : now?.kind === 'done' ? FACE.happy : undefined, house)
    const hero = make(
      'div',
      { className: 'hero' },
      face,
      make('div', {}, make('h2', { textContent: r.name }), says(r.does), pill(r.mood, r.line)),
      closeKey()
    )
    sheet.setAttribute('aria-label', r.name)
    sheet.replaceChildren(
      ...(now
        ? [hero, talk(r, now)]
        : [
            hero,
            usage(r),
            facts(r),
            typeof r.turn === 'number' ? make('p', { className: 'stands' }, progress.standing(r)) : null,
            buttons(r)
          ]
      ).filter(Boolean)
    )
  }

  /** A container or VM by itself: one with several apps, or one that has no creature. */
  function drawMachine() {
    machine = machineNow(hub.view, machine)
    const { machine: at, place, up } = machine
    const name = place || machineName(at)
    const apps = (machine.apps || []).map(id => hub.byId(id)?.name).filter(Boolean)
    const state = up === false ? pill('asleep', 'Off') : up ? pill('ok', 'On') : pill('unknown', 'No data')
    const inside = apps.length
      ? make('dl', { className: 'facts' }, make('dt', { textContent: 'Apps in it' }), make('dd', { textContent: apps.join(', ') }))
      : null
    const pick = at.source ? commands(key('Give it a creature', () => hub.pickFor({ source: at.source }), { kind: 'wide' })) : null
    sheet.setAttribute('aria-label', name)
    sheet.replaceChildren(
      ...[
        make(
          'div',
          { className: 'hero bare' },
          make('div', {}, make('h2', { textContent: name }), says(machineName(at)), state),
          closeKey()
        ),
        inside,
        pick
      ].filter(Boolean)
    )
  }
  const closeKey = () =>
    make('button', {
      type: 'button',
      className: 'close',
      id: 'close',
      ariaLabel: 'Close',
      innerHTML: icon('close', 20),
      onclick: () => close()
    })

  /** How much of the machine this app uses right now. */
  function usage(r) {
    if (r.limits) return null
    if (r.mood === 'asleep') return says('Turned off, so there is nothing to measure.', 'note')
    const bars = usageOf(r)
    if (bars.every(b => b.value === null)) return says('No data on CPU, memory and disk right now.', 'note')
    return make(
      'div',
      { className: 'usage' },
      ...bars.map(b => {
        const fill = make('i')
        fill.style.width = `${Math.round((b.value || 0) * 100)}%`
        const className = b.value === null ? 'none' : b.level
        return make(
          'div',
          { className },
          make('b', { textContent: b.name }),
          make('span', { textContent: b.text }),
          make('u', { ariaHidden: 'true' }, fill)
        )
      })
    )
  }

  /** What is not a share of something. */
  function facts(r) {
    const known = [
      ['Running for', r.stats.uptime && ago(r.stats.uptime)],
      ['Last backup', r.backup !== null && `${ago(r.backup)} ago`],
      ['Asleep below', r.limits && `${r.limits.cool}°C`],
      ['Too hot from', r.limits && `${r.limits.hot}°C`],
      ['Runs in', !r.isServer && machineName(r.machine)],
      [
        'Relies on',
        r.needs
          .map(id => hub.byId(id)?.name)
          .filter(Boolean)
          .join(', ')
      ],
      ['Last update', r.lately.update && moment(r.lately.update)],
      ['Last restart', r.lately.restart && moment(r.lately.restart)]
    ].filter(([, text]) => text)
    return known.length
      ? make(
          'dl',
          { className: 'facts' },
          ...known.flatMap(([name, text]) => [make('dt', { textContent: name }), make('dd', { textContent: text })])
        )
      : null
  }

  function buttons(r) {
    const off = !!hub.blocked()
    const why = hub.blocked()
    const urgent = r.mood === 'trouble' && r.restart && !off
    const restart = r.restart && key('Restart', () => ask(r, 'restart'), { off, small: why, kind: urgent ? 'go' : '' })
    const creature = hub.creatureName(r)
    const keys = [
      r.wake && key('Wake it', () => ask(r, 'wake'), { off, small: why, kind: 'go' }),
      urgent && restart,
      r.open && link('Open', r.open, urgent ? 'key' : 'key go'),
      r.guide && link('Guide', r.guide),
      r.isServer && key('Server map', () => hub.showMap()),
      r.isServer && source.terminal && key('Terminal', () => hub.go('terminal')),
      !urgent && restart,
      typeof r.turn === 'number' && progress.cancelKey(r),
      r.update && !r.turn && key('Update', () => ask(r, 'update'), { off, small: why || `To ${r.update.to}` }),
      r.update?.notes && !r.turn && key('Patch notes', () => readNotes(r), { small: 'What is new' }),
      r.undo && key('Undo update', () => ask(r, 'undo'), { off, small: why || `Back to ${r.undo.to}` }),
      r.logs && ['trouble', 'warn'].includes(r.mood) && key("What's wrong", () => readLog(r), { off, small: why || 'Last log lines' }),
      key('Creature', () => hub.pickFor({ app: r.id }), { small: creature, kind: r.about === 'gone' ? 'go' : '' })
    ].filter(Boolean)
    if (keys.length % 2) keys.at(-1).classList.add('wide')
    return commands(...keys)
  }

  // ── Questions and answers ──────────────────────────────────────────────────
  /** Nothing on the server changes before this question is answered with yes. */
  function ask(r, action) {
    dialog = { kind: 'ask', id: r.id, action, copy: action === 'undo' ? r.undo.copy : undefined }
    draw()
    sheet.querySelector('.say button')?.focus({ preventScroll: true })
  }

  async function readLog(r) {
    const d = (dialog = { kind: 'why', id: r.id })
    draw()
    d.log = await source.why(r.id).catch(() => null)
    d.missing = !d.log
    if (dialog === d) draw()
  }

  async function readNotes(r) {
    const d = (dialog = { kind: 'notes', id: r.id })
    draw()
    d.notes = await source.notes(r.id).catch(() => ({ error: 'The server did not answer.' }))
    if (dialog === d) draw()
  }

  const note = () => (source.note ? says(source.note) : null)

  function talk(r, d) {
    if (d.kind === 'ask') return question(r, d)
    if (d.kind === 'why') return logLines(r, d)
    if (d.kind === 'notes') return patchNotes(r, d)
    if (d.kind === 'work')
      return make(
        'div',
        { className: 'say', role: 'status' },
        says(`${d.text}…`),
        says('You can leave this page. It keeps going.'),
        progress.bar()
      )
    return make(
      'div',
      { className: 'say', role: 'status' },
      says(d.text),
      note(),
      commands(key('OK', read, { kind: d.kind === 'done' ? 'go' : 'stop' }))
    )
  }

  function question(r, { action, copy }) {
    const words = WORDS[action]
    const risk = action === 'update' ? r.update.risk : []
    const down =
      action === 'update' && r.about === 'down'
        ? ["It doesn't answer right now. If the new version doesn't either, the old one comes back as it is."]
        : []
    const line =
      action === 'update' && progress.taken()
        ? ['Something else has its turn now, so this one waits in line. If one before it fails, it stays as it is.']
        : []
    const lines = [...words.lines(r), ...down, ...line].map(text => says(text))
    const title = says(words.ask(r), 'ask')
    const more =
      action === 'update' && r.update.notes ? key('Patch notes', () => readNotes(r), { kind: 'wide', small: 'What is new' }) : null
    const yes = key(risk.length ? 'Update anyway' : words.yes, () => run(r, action, copy), {
      kind: risk.length ? 'stop' : 'go',
      off: !!hub.blocked(),
      small: hub.blocked()
    })
    // One with a risk says why before it asks. The others ask first
    const text = risk.length ? [careful(risk), ...lines, title] : [title, ...lines]
    return make('div', { className: 'say' }, ...text, note(), commands(yes, key('Not now', back), more))
  }

  /** What is new, before the question whether to update. */
  const patchNotes = (r, { notes }) =>
    make(
      'div',
      { className: 'say' },
      make('h3', { textContent: `What is new in ${r.name}` }),
      notesView(notes),
      note(),
      commands(
        key('Update', () => ask(r, 'update'), { kind: 'go', off: !!hub.blocked(), small: hub.blocked() }),
        key('Back', back)
      )
    )
  const careful = risk =>
    make(
      'div',
      { className: 'careful' },
      make('h3', { textContent: 'Know this first:' }),
      make('ul', {}, ...risk.map(textContent => make('li', { textContent })))
    )

  function logLines(r, { log, missing }) {
    const lines = log?.lines || []
    const word = missing
      ? 'The log could not be read.'
      : !log
        ? 'Reading the log…'
        : !lines.length
          ? 'The log has nothing from the last two days.'
          : log.trouble
            ? 'The newest lines that mention a problem. Secrets are taken out.'
            : 'No line mentions a problem. These are the newest ones.'
    return make(
      'div',
      { className: 'log' },
      make('h3', { textContent: "What's wrong" }),
      says(word),
      lines.length ? make('ol', {}, ...lines.map(textContent => make('li', { textContent }))) : null,
      commands(r.restart ? key('Restart', () => ask(r, 'restart'), { off: !!hub.blocked() }) : null, key('Back', back))
    )
  }

  async function run(r, action, copy) {
    const step = text => {
      progress.working.set(r.id, { action, text })
      hub.draw()
    }
    dialog = null
    progress.results.delete(r.id)
    step('Asking the server')
    const { ok, message, waiting } = await source
      .act(r.id, action, step, copy)
      .catch(() => ({ ok: false, message: 'The server did not answer. Check the app before trying again.' }))
    const text = ok ? [WORDS[action].done(r), message].filter(Boolean).join(' ') : message
    progress.working.delete(r.id)
    if (open === r.id) dialog = { kind: ok ? 'done' : 'failed', id: r.id, action, text }
    if (waiting && open === r.id)
      Object.assign(dialog, { waits: true, text: `${r.name} waits in line. It starts by itself, also when you close this page.` })
    if (!waiting) progress.ended(r.id, r.name, ok, message)
    hub.draw()
  }

  return {
    show,
    showMachine,
    close,
    ask,
    /** Nobody is in the middle of something on it. */
    get calm() {
      return !dialog
    },
    get open() {
      return open
    },
    /** With a new report. `ended` has the ids of what just ended. Lines of a log and patch notes stay as they were read. */
    refresh(ended = []) {
      if (!open) return
      const how = ended.includes(open) && !dialog && progress.results.get(open)
      if (how) dialog = { kind: how.ok ? 'done' : 'failed', id: open, text: `${how.text.replace(/\.$/, '')}.` }
      if (!['why', 'notes'].includes(dialog?.kind)) draw()
    }
  }
}
