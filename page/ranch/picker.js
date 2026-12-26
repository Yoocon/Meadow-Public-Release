/* Who lives on the ranch, and what each one stands for. Nobody is there before somebody picks them.
 * Two ways lead to the same end: a creature first and then what it looks after, or something on the server first and then its creature.
 * The server does the changes and keeps them (GET /api/found, POST /api/picks). This only asks, and shows the names of things as plain text. */
import { ROSTER, who } from './roster.js'
import { creatureOf } from './status.js'
import { pairUp, suits } from './cast.js'

const AT = { lxc: 'Container', qemu: 'VM' }
const KIND = {
  pc: 'Computer',
  node: 'The server itself',
  storage: 'Storage',
  heat: 'Temperature',
  web: 'Web address'
}

/**
 * @param source      the hub's source of data: found(), change(wish)
 * @param make, key   how the hub makes an element and a button
 * @param portrait    a creature on a small canvas (hub-stage.js)
 * @param habitatFor  the hub's name of a place on the ranch
 * @param view        what the hub knows right now
 * @param back        done here
 * @param landed      `landed(id, words)`: this app has its creature now
 */
export function createPicker({ source, make, key, portrait, habitatFor, view, back, landed }) {
  const box = make('div', { className: 'picker' })
  let at = {} // what is open: { creature } or { source }, nothing for the whole list
  let things = null // what the server found, null while it looks
  let problem = ''
  let said = '' // how the last change ended
  let failed = false
  let ask = null // { text, note, yes, wishes, words }: waits for a yes
  let busy = false
  let more = false // helpers like databases are shown too

  const residents = () => view().residents
  const standsFor = creature => residents().find(r => creatureOf(r) === creature)
  const thingOf = r => things?.find(t => t.source === r?.source || t.id === r?.id)
  const residentOf = t => residents().find(r => r.id === t?.id || (r.source && r.source === t?.source))
  /** The creature of something that was found, or null. */
  const creatureAt = t => who(creatureOf(residentOf(t)))
  const free = () => ROSTER.filter(c => !standsFor(c.id))
  const title = t => residentOf(t)?.name || t.title || t.name

  const same = (a, b) => a.toLowerCase().replace(/\W/g, '') === b.toLowerCase().replace(/\W/g, '')
  /** Where it runs, and what it does. */
  function about(t) {
    const parent = t.within && things.find(o => o.source === t.within)
    const place = parent
      ? `In ${parent.name}`
      : AT[t.kind]
        ? `${AT[t.kind]} ${t.number ?? ''}`.trim()
        : t.kind === 'docker'
          ? 'Docker'
          : KIND[t.kind] || ''
    const other = t.name && !same(t.name, title(t)) ? `, ${t.name}` : ''
    return [same(place, title(t)) ? '' : place + (place ? other : ''), t.does].filter(Boolean).join('. ')
  }

  async function look() {
    try {
      const answer = await source.found()
      things = answer.found
      problem = answer.problem || ''
    } catch {
      things ||= []
      problem = 'The server could not say what runs on it. Try again in a moment.'
    }
    draw()
  }

  function open(to = {}) {
    const r = residents().find(o => o.id === to.app)
    const creature = creatureOf(r)
    at = to.creature || creature ? { creature: to.creature || creature } : r ? { app: r.id } : to
    said = ''
    ask = null
    more = false
    draw()
    look()
  }
  function goTo(next) {
    at = next
    ask = null
    said = ''
    failed = false
    draw()
    box.parentElement?.scrollTo?.(0, 0)
  }

  // ── Changing something ─────────────────────────────────────────────────────
  /** Sends one change after the other. When a later one fails, the first is put back. */
  async function send(wishes, words) {
    if (busy) return
    busy = true
    failed = false
    said = ''
    ask = null
    draw()
    let result = { ok: false, message: '' }
    const undo = []
    for (const wish of wishes) {
      const was = wish.drop && residents().find(r => r.source === wish.drop || thingOf(r)?.source === wish.drop)
      const before = was && { pick: { source: wish.drop, creature: creatureOf(was), habitat: was.habitat } }
      result = await source.change(wish).catch(() => ({ ok: false, message: 'The server did not answer. Try again.' }))
      if (!result.ok) break
      if (before) undo.push(before)
    }
    if (!result.ok) for (const wish of undo) await source.change(wish).catch(() => null)
    busy = false
    if (!result.ok) {
      said = result.message
      failed = true
      return draw()
    }
    if (result.id) return landed(result.id, words)
    at = {}
    said = words
    draw()
    look()
  }

  const wishFor = (creature, t) => ({ pick: { source: t.source, creature: creature.id, habitat: habitatFor(creature.place) } })
  /** This creature looks after this thing from now on. It only asks when somebody else has to go for it. */
  function connect(creature, t) {
    const [leaves, before] = [creatureAt(t), standsFor(creature.id)]
    const words = `${creature.name} looks after ${title(t)} now`
    const wishes = [wishFor(creature, t)]
    const away = before && before !== residentOf(t) && thingOf(before)
    if (before && before !== residentOf(t)) wishes.unshift({ drop: before.source || away?.source })
    if (!leaves && !before) return send(wishes, words)
    const lines = [
      leaves && `${leaves.name} leaves the map.`,
      before && before !== residentOf(t) && `${before.name} will have no creature then.`
    ]
    ask = {
      text: `Let ${creature.name} look after ${title(t)}?`,
      note: lines.filter(Boolean).join(' '),
      yes: leaves ? 'Swap' : 'Move',
      wishes,
      words
    }
    draw()
  }
  function takeOff(creature) {
    const r = standsFor(creature.id)
    ask = {
      text: `Take ${creature.name} off the map?`,
      yes: 'Take off',
      stop: true,
      words: `${creature.name} is off the map.`,
      note:
        r.about === 'gone'
          ? `${r.name} is not on the server any more, so nothing is lost.`
          : `${r.name} itself keeps running. You can bring ${creature.name} back at any time.`,
      wishes: [{ drop: r.source || thingOf(r)?.source }]
    }
    draw()
  }

  // ── What it looks like ─────────────────────────────────────────────────────
  const face = (creature, frame) => portrait({ creature: creature.id, mood: 'ok' }, frame)
  const cards = list => make('div', { className: 'cards' }, ...list)
  const head = (text, line, up) => [
    make('h2', { textContent: text }),
    line ? make('p', { textContent: line }) : null,
    make('p', { className: 'links' }, key('Back', up))
  ]
  const section = (text, list) => (list.length ? [make('h3', { textContent: text }), cards(list)] : [])

  /** A creature in the list, with the app it stands for or could stand for. */
  const tile = (creature, line, onclick, kind = '') =>
    make(
      'button',
      { type: 'button', className: `pick window ${kind}`, onclick },
      face(creature),
      make('b', { textContent: creature.name }),
      make('span', { textContent: line })
    )
  const tiles = list => make('div', { className: 'picks' }, ...list)

  /** Something on the server. The right side shows who looks after it now. */
  function row(t, onclick) {
    const now = creatureAt(t)
    return make(
      'button',
      { type: 'button', className: `card window thing${now ? ' has' : ''}`, onclick },
      make('div', {}, make('b', { textContent: title(t) }), make('span', { textContent: about(t) })),
      now ? face(now) : t.state === 'off' ? make('span', { className: 'pill asleep', textContent: 'Off' }) : null
    )
  }
  const waiting = () => (things ? null : make('p', { textContent: 'Looking at what runs on the server…' }))
  const trouble = () => (problem ? make('p', { className: 'problem', textContent: problem }) : null)

  function everybody() {
    const here = ROSTER.filter(c => standsFor(c.id))
    const open = free()
    const pairs = things
      ? pairUp(
          things.filter(t => !t.helper && !creatureAt(t)),
          open.map(c => c.id)
        )
      : new Map()
    const fits = [...pairs].map(([from, id]) => [who(id), things.find(t => t.source === from)])
    const rest = open.filter(c => !fits.some(([o]) => o === c))
    const list = (text, items) => (items.length ? [make('h3', { textContent: text }), tiles(items)] : [])
    return [
      ...head(
        'Creatures',
        here.length ? `${here.length} on your map, ${open.length} to pick from.` : 'Pick one, then choose what it looks after.',
        back
      ),
      saidLine(),
      trouble(),
      ...list(
        'Would suit your server',
        fits.map(([c, t]) => tile(c, `for ${title(t)}`, () => goTo({ creature: c.id, thing: t.source })))
      ),
      waiting(),
      ...list(
        'On your map',
        here.map(c => {
          const r = standsFor(c.id)
          return tile(
            c,
            r.about === 'gone' ? `${r.name}, gone` : r.name,
            () => goTo({ creature: c.id }),
            r.about === 'gone' ? 'gone' : 'on'
          )
        })
      ),
      ...list(
        fits.length || here.length ? 'Everybody else' : 'Everybody',
        rest.map(c => tile(c, c.for, () => goTo({ creature: c.id })))
      )
    ]
  }

  /** One creature: what it looks after, or what it could. */
  function one(creature) {
    const r = standsFor(creature.id)
    const line = !r
      ? creature.for
      : r.about === 'gone'
        ? `Looked after ${r.name}, which is not on the server any more`
        : `Looks after ${r.name}`
    const hero = make(
      'div',
      { className: 'hero' },
      face(creature),
      make('div', {}, make('h2', { textContent: creature.name }), make('p', { textContent: line }))
    )
    const top = [
      hero,
      make(
        'p',
        { className: 'links' },
        key('All creatures', () => goTo({})),
        r ? key('Take off the map', () => takeOff(creature)) : null
      ),
      saidLine(),
      trouble()
    ]
    if (!things) return [...top, waiting()]
    // Swapping keeps the app and changes the creature
    const mine = r && thingOf(r)
    const swap = mine ? key('Swap for another creature', () => goTo({ source: mine.source }), { kind: 'wide' }) : null
    const could = things.filter(t => t !== mine)
    const best = could
      .filter(t => t.source === at.thing || (!t.helper && suits(t).includes(creature.id)))
      .sort((a, b) => (b.source === at.thing) - (a.source === at.thing) || suits(a).indexOf(creature.id) - suits(b).indexOf(creature.id))
    const helpers = could.filter(t => t.helper && !best.includes(t))
    const plain = could.filter(t => !t.helper && !best.includes(t))
    const rows = list => list.map(t => row(t, () => connect(creature, t)))
    return [
      ...top,
      swap && make('div', { className: 'commands' }, swap),
      make('p', {
        className: 'lead',
        textContent: !could.length
          ? 'Nothing was found on the server yet.'
          : r
            ? `Or let ${creature.name} look after something else:`
            : `What should ${creature.name} look after?`
      }),
      ...section('Suits it best', rows(best)),
      ...section(best.length ? 'Everything else' : 'On your server', rows(plain.filter(t => !creatureAt(t)))),
      ...section('Has a creature already', rows(plain.filter(creatureAt))),
      ...(helpers.length
        ? more
          ? section('Helpers', rows(helpers))
          : [
              make(
                'p',
                { className: 'links' },
                key(
                  `Show ${helpers.length} helpers`,
                  () => {
                    more = true
                    draw()
                  },
                  { small: 'Databases and the like' }
                )
              )
            ]
        : [])
    ]
  }

  /** One thing: which creature should look after it. */
  function which(t) {
    const now = creatureAt(t)
    const best = suits(t)
      .map(who)
      .filter(c => c && c !== now && !standsFor(c.id))
    const list = (text, items) =>
      items.length ? [make('h3', { textContent: text }), tiles(items.map(c => tile(c, c.for, () => connect(c, t))))] : []
    return [
      ...head(title(t), now ? `${now.name} looks after it. Who should instead?` : 'Who should look after it?', () =>
        goTo(now ? { creature: now.id } : {})
      ),
      saidLine(),
      ...list('Suits it best', best),
      ...list(
        best.length ? 'Everybody else' : 'Everybody who is free',
        free().filter(c => !best.includes(c))
      )
    ]
  }

  const saidLine = () => (said ? make('p', { className: failed ? 'problem' : 'told window', role: 'status', textContent: said }) : null)

  const question = () =>
    make(
      'div',
      { className: 'say', role: 'alertdialog' },
      make('p', { textContent: ask.text }),
      make('p', { textContent: ask.note }),
      make(
        'div',
        { className: 'commands' },
        key(ask.yes, () => send(ask.wishes, ask.words), { kind: ask.stop ? 'stop' : 'go' }),
        key('Not now', () => {
          ask = null
          draw()
        })
      )
    )

  function draw() {
    const creature = who(at.creature)
    const thing = at.source ? things?.find(t => t.source === at.source) : at.app ? things?.find(t => t.id === at.app) : null
    const page = creature
      ? one(creature)
      : thing
        ? which(thing)
        : (at.source || at.app) && !things
          ? [...head('Creatures', '', back), waiting()]
          : everybody()
    // A question lies over the page, so it is in view wherever the tap was
    const over = ask
      ? question()
      : busy
        ? make('div', { className: 'say', role: 'status' }, make('p', { textContent: 'One moment…' }))
        : null
    box.replaceChildren(...page.filter(Boolean), ...(over ? [make('div', { className: 'over' }, over)] : []))
    box.querySelector('.over button')?.focus({ preventScroll: true })
  }

  return { box, open, draw, nameOf: r => who(creatureOf(r))?.name || '' }
}
