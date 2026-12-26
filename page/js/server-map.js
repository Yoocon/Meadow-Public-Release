/* The server map: every container, VM and drive box, where it belongs and what it relies on.
 *
 * `plan` is plain arithmetic: it gives every box and line its place on a sheet of the given width.
 * `drawServerMap` puts that sheet on the page. Lines run in the gaps between boxes:
 *   right edge   to the drive box          left edge    from the server to its groups
 *   gaps         what relies on what. Apps that others need stand below them.
 */
import { byNeed, machineName } from './state.js'

const TILE = { least: 96, height: 104 }
const TOP = 108
const GAP = 18 // between rows, with room for lines
const SIDE = 10 // between columns
const LEFT = 16 // room for the trunk and for lines that go around a frame
const RIGHT = 14 // room for the line to the drives
const TITLE = 30
const HEAD = 40 // the title bar of a machine with several apps
const PAD = 9
const NS = 'http://www.w3.org/2000/svg'

const keyOf = m => (m && m.number !== undefined ? `${m.kind}/${m.number}` : null)

/** One container or VM with its apps. It runs while its hours are counted: an app in trouble doesn't mean that its machine is off. */
function machineOf(apps) {
  const hours = apps.map(r => r.stats?.uptime).find(t => typeof t === 'number')
  const up =
    hours !== undefined
      ? hours > 0
      : apps.every(r => r.mood === 'unknown')
        ? null
        : apps.some(r => !['trouble', 'unknown', 'asleep'].includes(r.mood))
  return { machine: apps[0].machine, place: apps[0].place, up, apps: apps.map(r => r.id) }
}

/** The container or VM on the card as the newest report has it. When that report has nothing, its state is not known. */
export function machineNow({ residents, others = [] }, before) {
  const key = keyOf(before.machine)
  const apps = key ? residents.filter(r => keyOf(r.machine) === key) : []
  const other = others.find(o => (key ? keyOf(o) === key : o.source === before.machine.source))
  if (apps.length) return { ...machineOf(apps), place: apps[0].place || before.place }
  return other ? { ...before, machine: other, place: other.name || before.place, up: other.up } : { ...before, up: null }
}

/** The word on the server's own box. Its temperature counts only when that is the bigger worry. */
export const hostMood = (host, heat) => (['warn', 'trouble'].includes(heat?.mood) ? byNeed([host, heat])[0].mood : host.mood)

/** Who needs others stands above them, and who is needed comes first among the rest. */
function inOrder(list) {
  const ids = new Set(list.map(r => r.id))
  const wanted = new Set(list.flatMap(r => r.needs))
  const depth = (r, seen = []) =>
    Math.max(
      0,
      ...r.needs
        .filter(id => ids.has(id) && !seen.includes(id))
        .map(
          id =>
            1 +
            depth(
              list.find(x => x.id === id),
              [...seen, r.id]
            )
        )
    )
  return list
    .map((r, i) => ({ r, i, depth: depth(r), wanted: wanted.has(r.id) }))
    .sort((a, b) => b.depth - a.depth || b.wanted - a.wanted || a.i - b.i)
}

export function plan({ residents, habitats, others = [] }, width) {
  const inner = width - LEFT - RIGHT
  const columns = Math.max(3, Math.floor((inner + SIDE) / (TILE.least + 24 + SIDE)))
  const boxes = []
  const frames = []
  const titles = []
  const lines = []
  const place = new Map() // id of an app, to its box
  const put = box => {
    boxes.push(box)
    place.set(box.id, box)
  }

  /** A grid of tiles. With `byDepth`, a new row starts where the apps below are needed by the ones above. */
  const grid = (items, x, y, w, byDepth) => {
    const rows = []
    for (const item of items) {
      const row = rows.at(-1)
      if (!row || row.length === columns || (byDepth && row[0].depth !== item.depth)) rows.push([item])
      else row.push(item)
    }
    const across = byDepth ? Math.max(2, ...rows.map(row => row.length)) : columns
    const each = (w - (across - 1) * SIDE) / across
    rows.forEach((row, n) =>
      row.forEach((item, i) =>
        put({ id: item.r.id, resident: item.r, x: x + i * (each + SIDE), y: y + n * (TILE.height + GAP), w: each, h: TILE.height })
      )
    )
    return rows.length * (TILE.height + GAP) - GAP
  }

  // The server on top, with its drives right beside it
  const host = residents.find(r => r.machine?.kind === 'node')
  const drives = residents.filter(r => r.machine?.kind === 'storage')
  const heat = residents.find(r => r.limits)
  const away = residents.filter(r => !r.machine && !r.limits)
  const each = (inner - (columns - 1) * SIDE) / columns
  const beside = Math.min(drives.length, columns - 2)
  const hostWidth = inner - beside * (each + SIDE)
  if (host) put({ id: host.id, resident: host, wide: true, heat: heat || null, x: LEFT, y: 0, w: hostWidth, h: TOP })
  drives
    .slice(0, beside)
    .forEach((r, i) => put({ id: r.id, resident: r, x: LEFT + hostWidth + SIDE + i * (each + SIDE), y: 0, w: each, h: TOP }))
  let y = TOP + GAP

  if (host)
    lines.push({
      kind: 'trunk',
      points: [
        [4, TOP / 2],
        [LEFT, TOP / 2]
      ]
    })
  let trunk = TOP / 2 // how far down the line from the server has come
  const branch = (title, dashed) => {
    titles.push({ text: title, x: LEFT, y, h: TITLE })
    const end = y + TITLE / 2
    lines.push({
      kind: 'trunk',
      dashed,
      points: [
        [4, trunk],
        [4, end],
        [LEFT - 2, end]
      ]
    })
    trunk = end
    y += TITLE + 8
  }

  // The groups: machines with several apps as a frame, the rest as single boxes
  for (const habitat of habitats) {
    const here = [
      ...residents.filter(r => r.habitat === habitat.id && ['lxc', 'qemu'].includes(r.machine?.kind)),
      ...(habitat === habitats[0] ? drives.slice(beside) : [])
    ]
    if (!here.length) continue
    branch(habitat.name)
    const machines = new Map()
    for (const r of here) {
      const key = keyOf(r.machine) || r.id
      machines.set(key, [...(machines.get(key) || []), r])
    }
    const singles = []
    for (const group of machines.values()) {
      if (group.length === 1) {
        singles.push(group[0])
        continue
      }
      const h = grid(inOrder(group), LEFT + PAD, y + HEAD + PAD, inner - 2 * PAD, true) + HEAD + 2 * PAD
      frames.push({ ...machineOf(group), x: LEFT, y, w: inner, h })
      y += h + GAP
    }
    if (singles.length) y += grid(inOrder(singles), LEFT, y, inner, false) + GAP
  }
  if (others.length) {
    branch('Also on the server')
    y +=
      grid(
        others.map(o => ({
          r: {
            id: keyOf(o) || o.source,
            machine: o,
            name: o.name || machineName(o),
            needs: [],
            other: true,
            place: o.name || null,
            up: o.up
          }
        })),
        LEFT,
        y,
        inner,
        false
      ) + GAP
  }
  if (away.length) {
    branch('Outside the server', true)
    y +=
      grid(
        away.map(r => ({ r })),
        LEFT,
        y,
        inner,
        false
      ) + GAP
  }

  // What relies on what. Each line leaves below its box and arrives on top of the other one.
  const drivesAt = new Map(drives.map(r => [r.id, place.get(r.id)]))
  for (const from of boxes) {
    for (const id of from.resident.needs) {
      const to = place.get(id)
      if (!to) continue
      const x1 = from.x + from.w / 2
      const x2 = to.x + to.w / 2
      const below = from.y + from.h
      if (drivesAt.has(id) && to.y === 0) {
        const lane = below + GAP / 2 + 4
        lines.push({
          kind: 'drives',
          from: from.id,
          to: id,
          points: [
            [x1 + 8, below],
            [x1 + 8, lane],
            [width - 4, lane],
            [width - 4, TOP / 2],
            [to.x + to.w, TOP / 2]
          ]
        })
        continue
      }
      const lane = below + GAP / 2 - 2
      const above = to.y - GAP / 2 - 2
      if (Math.abs(above - lane) < 1)
        lines.push({
          kind: 'needs',
          from: from.id,
          to: id,
          points: [
            [x1, below],
            [x1, lane],
            [x2, lane],
            [x2, to.y]
          ]
        })
      else if (to.y === from.y)
        lines.push({
          kind: 'needs',
          from: from.id,
          to: id,
          points: [
            [x1, below],
            [x1, lane],
            [x2, lane],
            [x2, below]
          ]
        })
      else
        lines.push({
          kind: 'needs',
          from: from.id,
          to: id,
          points: [
            [x1, below],
            [x1, lane],
            [LEFT - 6, lane],
            [LEFT - 6, above],
            [x2, above],
            [x2, to.y]
          ]
        })
    }
  }
  return { width, height: Math.max(0, y - GAP + 6), boxes, frames, titles, lines }
}

export const PILL = { ok: 'Fine', busy: 'Busy', warn: 'Look', trouble: 'Help', asleep: 'Off', resting: 'Resting', unknown: 'No data' }

/**
 * @param view      { residents, habitats, others }
 * @param chosen    id of the app whose card is open: its lines stand out, the others step back
 * @param portrait  draws a creature        onApp(id), onMachine(machine)   a tap
 */
export function drawServerMap(view, { width, chosen, portrait, onApp, onMachine }) {
  const sheet = plan(view, width)
  const make = (tag, props, ...kids) => {
    const el = Object.assign(document.createElement(tag), props)
    el.append(...kids.filter(Boolean))
    return el
  }
  const at = (el, { x, y, w, h }) => {
    Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` })
    return el
  }

  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('viewBox', `0 0 ${sheet.width} ${sheet.height}`)
  svg.setAttribute('width', sheet.width)
  svg.setAttribute('height', sheet.height)
  svg.setAttribute('aria-hidden', 'true')
  const touches = line => chosen && (line.from === chosen || line.to === chosen)
  const busy = sheet.lines.some(touches)
  for (const line of [...sheet.lines].sort((a, b) => touches(a) - touches(b))) {
    const path = document.createElementNS(NS, 'polyline')
    path.setAttribute('points', line.points.map(p => p.map(Math.round).join(',')).join(' '))
    path.setAttribute(
      'class',
      [line.kind, line.dashed && 'dashed', busy && line.kind !== 'trunk' && (touches(line) ? 'chosen' : 'back')].filter(Boolean).join(' ')
    )
    svg.append(path)
  }

  const tile = box => {
    const r = box.resident
    const mood = r.other ? (r.up === null ? 'unknown' : r.up ? 'ok' : 'asleep') : hostMood(r, box.heat)
    const word = r.other && r.up ? 'On' : PILL[mood]
    const number = r.machine?.number
    const strip = make(
      'span',
      { className: `strip ${mood}` },
      make('i', { textContent: number && !inFrame.has(r.id) ? number : '' }),
      make('b', { textContent: box.heat?.heat ? `${Math.round(box.heat.heat)}°C, ${word}` : word })
    )
    const b = at(
      make(
        'button',
        {
          type: 'button',
          className: `tile${box.wide ? ' wide' : ''}${r.other ? ' plain' : ''}${r.id === chosen ? ' chosen' : ''}`,
          onclick: () => (r.other ? onMachine(r) : onApp(r.id))
        },
        r.other ? null : portrait(r),
        make('span', { className: 'name', textContent: r.name }),
        strip
      ),
      box
    )
    b.setAttribute('aria-label', [r.name, machineName(r.machine), word].filter(Boolean).join(', '))
    return b
  }
  const inFrame = new Set(sheet.frames.flatMap(f => f.apps))
  const root = make(
    'div',
    { className: 'server-map' },
    ...sheet.frames.map(f => at(make('div', { className: 'frame' }), f)),
    svg,
    ...sheet.titles.map(t => at(make('h3', { textContent: t.text }), { ...t, w: sheet.width - LEFT - RIGHT })),
    ...sheet.frames.map(f => {
      const b = at(
        make(
          'button',
          { type: 'button', className: 'head', onclick: () => onMachine(f) },
          make('b', { textContent: f.place || machineName(f.machine) }),
          f.place ? make('span', { textContent: machineName(f.machine) }) : null
        ),
        { ...f, h: HEAD }
      )
      b.setAttribute('aria-label', [f.place, machineName(f.machine)].filter(Boolean).join(', '))
      return b
    }),
    ...sheet.boxes.map(tile)
  )
  root.style.height = `${sheet.height}px`
  root.style.width = `${sheet.width}px`
  return root
}
