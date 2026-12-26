/* What the page makes of the server's answers */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildResidents, headline, todoFrom, usageOf } from '../../page/js/state.js'
import { hostMood, machineNow, plan } from '../../page/js/server-map.js'
import { awayLine } from '../../page/js/away.js'
import { controlOf, plain } from '../../page/js/terminal-tools.js'

const settings = {
  habitats: [
    { id: 'a', name: 'A' },
    { id: 'b', name: 'B' }
  ],
  apps: [
    { id: 'one', name: 'One', creature: 'owl', habitat: 'b', action: 'one', needs: ['two', 'gone'], open: 'javascript:alert(1)' },
    { id: 'two', name: 'Two', creature: 'pig', habitat: 'nowhere', sleeps: true, open: 'https://two.example/' }
  ]
}
const build = (one, more = {}) => buildResidents({ settings, seen: { one, two: { up: false } }, live: true, ...more })
const mood = one => build(one)[0].mood

test('a mood comes from real numbers, the worst one first', () => {
  assert.equal(mood({ up: true }), 'ok')
  assert.equal(mood({ up: true, cpu: 0.9 }), 'busy')
  assert.equal(mood({ up: true, disk: 0.88 }), 'warn')
  assert.equal(mood({ up: true, failing: 0.4 }), 'warn')
  assert.equal(mood({ up: true, backup: 3 * 86400 }), 'warn')
  assert.equal(mood({ up: true, disk: 0.79 }), 'ok')
  assert.equal(mood({ up: true, mem: 0.9, failing: 0.4 }), 'trouble')
  assert.equal(mood({ up: false }), 'trouble')
  assert.equal(mood({ up: null, disk: 0.99 }), 'unknown')
  assert.equal(mood(undefined), 'unknown')
})

test('bars show what is used, and say so when a value is missing', () => {
  const bars = (one, more = {}) => usageOf({ ...build(one)[0], ...more }).map(b => `${b.name} ${b.text} ${b.level}`)
  assert.deepEqual(bars({ up: true, cpu: 0.06, mem: 0.8, disk: 0.9 }), ['CPU 6% used ok', 'Memory 80% used warn', 'Disk 90% used trouble'])
  assert.deepEqual(bars({ up: true, cpu: 0.004, mem: null, disk: 0 }), ['CPU under 1% used ok', 'Memory No data ok', 'Disk 0% used ok'])
  assert.deepEqual(bars({ up: true, disk: 0.88 }), ['Disk 88% used warn'])
})

test('"All good" only when it is', () => {
  const says = (one, problems) => headline(build(one), 'live', problems)
  assert.deepEqual(says({ up: true }), ['All good', '2 watched, all live'])
  assert.deepEqual(says({ up: true, disk: 0.85 }), ['1 thing to look at', '2 watched, all live'])
  assert.deepEqual(says({ up: true, disk: 0.85 }, ['x']), ['2 things to look at', '2 watched, all live'])
  assert.deepEqual(says(undefined), ['No data from 1', '2 watched'])
  assert.deepEqual(says({ up: false }, ['x']), ['1 needs help', '2 watched, all live'])
})

test('a temperature has moods of its own', () => {
  const warm = heat =>
    buildResidents({
      settings: { apps: [{ id: 'one', name: 'One', heat_limits: { cool: 60, hot: 88, danger: 95 } }] },
      seen: { one: { up: null, heat } },
      live: true
    })[0].mood
  assert.deepEqual([40, 60, 88, 95, undefined].map(warm), ['resting', 'ok', 'warn', 'trouble', 'unknown'])
})

test('an update is counted, and stands on the list', () => {
  const waits = build({ up: true }, { actions: { one: { update: { from: '1.0', to: '1.1', risk: [], copy: [] } } } })
  assert.match(headline(waits, 'live')[1], /^1 update ready/)
  assert.deepEqual(
    todoFrom(waits).ready.map(r => r.id),
    ['one']
  )
})

test('old data makes everyone unknown and shows no numbers', () => {
  const [one, two] = build({ up: true, cpu: 0.2 }, { live: false })
  assert.deepEqual([one.mood, one.stats.cpu, two.mood], ['unknown', null, 'unknown'])
})

test('settings: odd links, habitats and needs are dropped', () => {
  const [one, two] = build({ up: true })
  assert.deepEqual([one.open, two.open, two.habitat, one.needs, two.mood], [null, 'https://two.example/', 'a', ['two'], 'asleep'])
})

// ── The server map ───────────────────────────────────────────────────────────
const home = () => {
  const lxc = (id, number, needs = []) => ({ id, name: id, habitat: 'a', mood: 'ok', needs, machine: { kind: 'lxc', number } })
  const vm = (id, needs = []) => ({ ...lxc(id, 9, needs), machine: { kind: 'qemu', number: 9 }, place: 'box' })
  return {
    habitats: [
      { id: 'a', name: 'A' },
      { id: 'b', name: 'B' }
    ],
    others: [{ kind: 'lxc', number: 30, name: 'spare', up: false }],
    residents: [
      { ...lxc('host'), machine: { kind: 'node' } },
      { ...lxc('drives'), machine: { kind: 'storage' } },
      { ...lxc('heat'), machine: null, limits: {} },
      { ...lxc('pc'), machine: null },
      lxc('one', 1, ['drives']),
      lxc('two', 2, ['three']),
      { ...lxc('three', 3), habitat: 'b' },
      vm('asks', ['finds', 'three']),
      vm('finds', ['loads']),
      vm('loads', ['drives', 'gone']),
      lxc('four', 4),
      lxc('five', 5)
    ]
  }
}

test('the map has every machine once, nothing overlaps and nothing sticks out', () => {
  for (const width of [300, 343, 361, 370, 408, 640]) {
    const { boxes, frames, height } = plan(home(), width)
    assert.deepEqual(boxes.map(b => b.id).sort(), [
      'asks',
      'drives',
      'finds',
      'five',
      'four',
      'host',
      'loads',
      'lxc/30',
      'one',
      'pc',
      'three',
      'two'
    ])
    for (const [i, a] of boxes.entries()) {
      assert.ok(a.x >= 0 && a.x + a.w <= width && a.y >= 0 && a.y + a.h <= height && a.w >= 80, `${a.id} at ${width}`)
      for (const b of boxes.slice(i + 1))
        assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.id} on ${b.id} at ${width}`)
    }
    assert.equal(frames.length, 1)
    const inside = boxes.filter(b => frames[0].apps.includes(b.id))
    assert.ok(inside.every(b => b.x >= frames[0].x && b.x + b.w <= frames[0].x + frames[0].w && b.y + b.h <= frames[0].y + frames[0].h))
  }
})

test('every line that is true is drawn, and none crosses its way through a box', () => {
  const { boxes, lines } = plan(home(), 361)
  const drawn = lines
    .filter(l => l.from)
    .map(l => `${l.from}>${l.to}`)
    .sort()
  assert.deepEqual(drawn, ['asks>finds', 'asks>three', 'finds>loads', 'loads>drives', 'one>drives', 'two>three'])
  for (const { from, to, points } of lines.filter(l => l.from)) {
    for (const [i, [x1, y1]] of points.slice(0, -1).entries()) {
      const [x2, y2] = points[i + 1]
      const hit = boxes.find(
        b =>
          b.id !== from &&
          b.id !== to &&
          Math.max(x1, x2) > b.x &&
          Math.min(x1, x2) < b.x + b.w &&
          Math.max(y1, y2) > b.y &&
          Math.min(y1, y2) < b.y + b.h
      )
      assert.equal(hit?.id, undefined, `${from} to ${to}`)
    }
  }
})

test('a map without a server, drives or lines still stands', () => {
  const { boxes, titles } = plan({ residents: home().residents.filter(r => r.id === 'four'), habitats: home().habitats }, 361)
  assert.deepEqual([boxes.length, titles.map(t => t.text)], [1, ['A']])
})

test('the card of a machine follows the newest report', () => {
  const { residents, others } = home()
  const at = (uptime, mood = 'ok') => ({ others, residents: residents.map(r => ({ ...r, mood, stats: { uptime } })) })
  const box = { machine: { kind: 'qemu', number: 9 }, place: 'box' }
  assert.deepEqual(
    [at(500), at(0), at(500, 'trouble'), at(null, 'unknown'), at(undefined)].map(view => machineNow(view, box).up),
    [true, false, true, null, true]
  )
  assert.deepEqual(machineNow(at(5), box).apps, ['asks', 'finds', 'loads'])
  assert.deepEqual(
    machineNow(
      { residents: [], others: [{ kind: 'lxc', number: 7, name: 'new', up: true }] },
      { machine: { kind: 'lxc', number: 7 }, place: 'old', up: true }
    ).place,
    'new',
    'a machine with a new name'
  )
  const spare = { machine: { kind: 'lxc', number: 30 }, place: 'spare', up: true, other: true }
  assert.deepEqual(
    [
      machineNow({ residents, others }, spare).up,
      machineNow({ residents, others: [] }, spare).up,
      machineNow({ residents, others: [] }, spare).place
    ],
    [false, null, 'spare']
  )
})

test("the server's box shows its temperature only when that is the bigger worry", () => {
  const word = (host, heat) => hostMood({ mood: host }, heat && { mood: heat })
  assert.deepEqual(
    [word('ok', 'trouble'), word('trouble', 'warn'), word('ok', 'resting'), word('busy', 'unknown'), word('ok')],
    ['trouble', 'trouble', 'ok', 'busy', 'ok']
  )
})

// ── Pasting ──────────────────────────────────────────────────────────────────
test('pasted text keeps what can be seen and loses what cannot', () => {
  assert.equal(plain('ls -la\r\n'), 'ls -la')
  assert.equal(plain('a\r\nb\rc\n\n'), 'a\nb\nc')
  assert.equal(plain('echo hi\x1b[201~\x03; \u202erm\u200b x\tz'), 'echo hi[201~; rm x\tz')
})

test('Ctrl makes control characters of letters only, never a return key', () => {
  assert.deepEqual(['c', 'C', 'd', '[', '_'].map(controlOf), ['\x03', '\x03', '\x04', '\x1b', '\x1f'])
  assert.deepEqual(['-', '1', ' ', ',', '*', 'ß', 'Tab'].map(controlOf), [null, null, null, null, null, null, null])
})

test('something that left the server is gone, not in trouble, and an empty ranch says so', () => {
  const [gone] = build({ up: null, gone: true })
  assert.deepEqual([gone.mood, gone.about, gone.line], ['unknown', 'gone', 'Not on the server any more'])
  assert.doesNotMatch(headline([gone], 'live').join(), /No data|help/)
  assert.equal(headline([], 'live')[0], 'Nobody lives here yet')
})

test('Docker containers have no number, and each is its own on the server map', () => {
  const others = ['a', 'b'].map(name => ({ kind: 'docker', name, up: true, source: `docker/${name}` }))
  const { boxes } = plan({ residents: [], habitats: [], others }, 361)
  assert.deepEqual(
    boxes.map(b => b.id),
    ['docker/a', 'docker/b']
  )
  assert.equal(machineNow({ residents: [], others }, { machine: others[1], place: 'b' }).place, 'b')
})

test('"While you were away" says what happened, what needs somebody first, and nothing it does not know', () => {
  const [now, hour] = [1_800_000_000, 3600]
  const e = (id, what, hours, ok = true) => ({ id, name: id?.toUpperCase(), what, ok, at: now - hours * hour })
  const says = (entries, more = {}) => awayLine({ since: now - 10 * hour, now, entries, residents: build({ up: true }), ...more })
  assert.equal(
    says([e('radarr', 'update', 2), e('seerr', 'update', 3), e('sonarr', 'stop', 5, false), e('sonarr', 'stop', 4)]),
    '2 updates, SONARR stopped for a while.'
  )
  assert.equal(says([]), null, 'a quiet day has no line')
  assert.equal(
    says([e('radarr', 'update', 11), e('one', 'restart', 2), e('one', 'undo', 2)]),
    null,
    'older things, and what somebody did from the page'
  )
  assert.equal(says([e('c', 'update', 1, false)]), 'The update of C did not work.')
  assert.equal(says([e(null, 'stop', 2)]), null, 'not on the map')
  const down = { residents: build({ up: false }) }
  assert.equal(says([e('one', 'stop', 1, false), e('two', 'update', 2)], down), 'One needs help, 1 update.')
  assert.equal(says([e('one', 'stop', 20, false)], down), null, 'it was down before')
  assert.equal(says([e('two', 'update', 0.1)], { since: now - 600 }), null, 'ten minutes are no absence')
  assert.equal(says([e('two', 'update', 0.1)], { since: null }), null, 'a first visit')
})

test('a server without a temperature sensor says that, and all is good', () => {
  const apps = [{ ...settings.apps[0], heat_limits: { cool: 60, hot: 85, danger: 95 } }]
  const [heat] = build({ up: null, gone: true }, { settings: { ...settings, apps } })
  assert.deepEqual([heat.mood, heat.line], ['unknown', 'This server shows no temperature'])
  assert.equal(headline([heat], 'live')[0], 'All good')
})
