/* The page's side of the door, and "Copy last" in the terminal, each against a pretend one */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { liveSource } from '../../page/js/live.js'

/** A page with one app. `answers` maps a path to [status, body] or to a function that gives it. */
async function open(answers, more = {}) {
  const asked = []
  let view = null
  const all = {
    'api/settings': [200, { habitats: [], apps: [{ id: 'one', name: 'One', source: 'x/one', action: 'one-app' }] }],
    'api/status': [200, { apps: { one: { up: true } } }],
    'api/door': [200, { apps: { restart: ['one-app'], undo: { 'one-app': { from: '2', to: '1' } } }, jobs: {} }],
    ...answers
  }
  const fetch = async (path, options = {}) => {
    asked.push([path, options.body && JSON.parse(options.body)])
    const found = typeof all[path] === 'function' ? all[path]() : all[path]
    if (!found) throw new Error('away')
    return { ok: found[0] === 200, status: found[0], json: async () => found[1] }
  }
  const page = { hidden: false, addEventListener() {} }
  const source = liveSource({ fetch, page, ...more })
  await source.start(next => {
    view = next
  })
  return { source, asked, page, view: () => view }
}
const jobs = list => {
  let i = 0
  return () => [
    200,
    { apps: { undo: { 'one-app': { from: '2', to: '1', copy: 'c1' } } }, jobs: { 'one-app': list[Math.min(i++, list.length - 1)] } }
  ]
}

test('an app with a name for its action has its buttons', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { view } = await open({})
  assert.equal(view().residents[0].restart, true)
})

/** Runs an action with a fast clock. */
async function act(t, source, action) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let result = null
  source
    .act('one', action, () => {})
    .then(r => {
      result = r
    })
  for (let i = 0; i < 80 && !result; i++) {
    for (let n = 0; n < 20; n++) await Promise.resolve()
    t.mock.timers.tick(3000)
  }
  return result
}

test('it waits for its own job, and an undo names the version', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { source, asked } = await open({
    'api/door/act': [202, { id: 'a' }],
    'api/door': jobs([{}, { id: 'a', state: 'running' }, { id: 'a', state: 'ok', text: '' }])
  })
  t.mock.timers.reset()
  assert.deepEqual(await act(t, source, 'undo'), { ok: true, message: '' })
  assert.equal(asked.find(([path]) => path === 'api/door/act')[1].version, '1')
  // The copy is the one of the question, not the newest at the moment of the press
  source.act('one', 'undo', () => {}, 'c0')
  assert.equal(asked.filter(([path]) => path === 'api/door/act').at(-1)[1].copy, 'c0')
})

test('the later job of another phone is not taken for its own', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { source } = await open({ 'api/door/act': [202, { id: 'a' }], 'api/door': jobs([{}, { id: 'b', state: 'ok' }]) })
  t.mock.timers.reset()
  const result = await act(t, source, 'restart')
  assert.equal(result.ok, false)
  assert.match(result.message, /Lost sight/)
})

test('an update that waits says its place, and the end of the line says what was left', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const offer = { 'one-app': { from: '1', to: '2', risk: [], copy: [] } }
  const waits = { id: 'a', action: 'update', state: 'waiting', text: '', place: 2 }
  let door = { apps: { update: offer }, jobs: { 'one-app': waits }, halt: null }
  const { source, asked, view } = await open({ 'api/door/act': [202, { id: 'a', state: 'waiting' }], 'api/door': () => [200, door] })
  assert.deepEqual(await source.act('one', 'update', () => {}), { ok: true, waiting: true })
  assert.equal(view().residents[0].turn, 2)

  const text = 'Skipped: the offer changed'
  const halt = { app: 'docker/y', text: 'It did not start', left: ['one-app'] }
  door = { apps: { update: offer }, jobs: { 'one-app': { ...waits, state: 'failed', text } }, halt }
  await source.leave('one')
  assert.deepEqual(asked.findLast(([path]) => path === 'api/door/act')[1], { app: 'one-app', action: 'leave' })
  assert.deepEqual([view().residents[0].turn, view().residents[0].skipped], [null, text])
  assert.deepEqual(view().halt, { app: 'docker/y', id: undefined, name: 'y', text: 'It did not start', left: ['One'] })
  await source.leave(view().halt.app)
  assert.equal(asked.findLast(([path]) => path === 'api/door/act')[1].app, 'docker/y')
})

test('a computer can only be woken while it is off, and a regular job is asked for by its name', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let up = false
  let door = { apps: {}, jobs: {}, wake: 'one-app', again: { 'job/nightly': { title: 'Nightly backup', state: 'failed', at: 5 } } }
  const { source, asked, view } = await open({
    'api/status': () => [200, { apps: { one: { up } }, version: '2.6.0' }],
    'api/door': () => [200, door],
    'api/door/act': () => (door.again['job/nightly'].state === 'running' ? [409, { error: 'it runs right now already' }] : [202, {}])
  })
  assert.equal(view().residents[0].wake, true)
  assert.equal(view().version, '2.6.0')
  assert.deepEqual(view().jobs, [{ id: 'job/nightly', title: 'Nightly backup', state: 'failed', at: 5 }])
  assert.deepEqual(await source.runAgain('job/nightly'), { ok: true })
  assert.deepEqual(asked.findLast(([path]) => path === 'api/door/act')[1], { app: 'job/nightly', action: 'again' })
  door = { ...door, again: { 'job/nightly': { title: 'Nightly backup', state: 'running', at: null } } }
  assert.deepEqual(await source.runAgain('job/nightly'), { ok: false, message: 'Not done: it runs right now already.' })
  up = true
  await source.start(() => {})
  const last = (await open({ 'api/status': [200, { apps: { one: { up } } }], 'api/door': [200, door] })).view()
  assert.equal(last.residents[0].wake, false)
})

test('signing out is only done when the server heard it', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const [answer, ok] of [
    [[200, {}], true],
    [[502, { error: 'no' }], false],
    [null, false]
  ]) {
    let ended = false
    const { source } = await open(
      { 'api/door/logout': answer },
      {
        signedOut: () => {
          ended = true
        }
      }
    )
    assert.equal((await source.logout().catch(() => ({ ok: false }))).ok, ok)
    assert.equal(ended, ok)
  }
})

test('old numbers go after 35 seconds, also when the next answer hangs, and a lost door is asked again soon', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  let away = false
  let doors = 0
  const { view, page } = await open({
    'api/door': () => (++doors === 1 ? [502, {}] : [200, { apps: {}, jobs: {} }]),
    'api/status': () => (away ? null : [200, { apps: { one: { up: true } } }])
  })
  assert.deepEqual([view().link, !!view().buttons], ['live', false])
  t.mock.timers.tick(10000)
  for (let n = 0; n < 40; n++) await Promise.resolve()
  assert.equal(!!view().buttons, true)
  away = true
  page.hidden = true // no more questions
  t.mock.timers.tick(34000)
  assert.equal(view().link, 'live')
  t.mock.timers.tick(1200)
  assert.equal(view().link, 'offline')
})

// ── The terminal's own page ──────────────────────────────────────────────────
test('"Copy last" gives what the last command printed, also without a line end', async () => {
  const real = globalThis.setInterval
  globalThis.setInterval = () => 0 // page.js waits for a terminal that never comes here
  const { screenOf } = await import('../../terminal/page.js')
  globalThis.setInterval = real
  /** The lines on the screen, and at which of them a return key was pressed. */
  const last = (rows, ...returns) => {
    let press = null
    let line = 0
    const buffer = {
      type: 'normal',
      baseY: 0,
      cursorY: rows.length - 1,
      length: rows.length,
      getLine: i => (rows[i] === undefined ? undefined : { isWrapped: false, translateToString: () => rows[i] })
    }
    const screen = screenOf({
      onData: f => {
        press = f
      },
      registerMarker: () => ({ line, isDisposed: false, dispose() {} }),
      buffer: { active: buffer, normal: buffer }
    })
    for (line of returns) press('\r')
    return screen.lastOutput()
  }
  const P = 'root@box:~#'
  assert.equal(last([`${P} ls`, 'a', 'b', P], 0), 'a\nb')
  assert.equal(last([`${P} printf done`, `done${P}`], 0), 'done')
  assert.equal(last([`${P} x`, 'a', `b${P}`], 0), 'a\nb')
  const party = '🎉'.repeat(P.length)
  assert.equal(last([`${P} x`, `${party}${P}`], 0), party, 'an emoji counts as two signs')
  assert.equal(last([`${P} ls`, 'a', P, P], 0, 2), 'a', 'a return on an empty line')
  assert.equal(last([`${P} ping`, 'a', 'b'], 0), 'a\nb', 'still printing')
  assert.equal(last([`${P} cd /tmp; ls`, 'a', 'root@box:/tmp#'], 0), 'a')
  assert.equal(last([`${P} true`, P], 0), null)
})

test('a pick changes who is there, and taking one off names nobody', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const one = { id: 'one', name: 'One', action: 'one-app' }
  let apps = [one, { id: 'two', name: 'Two' }]
  let stamp = 'a'
  const after = list => () => {
    apps = list
    stamp += 'x'
    return [200, { habitats: [], apps }]
  }
  const { source, asked, view } = await open({
    'api/settings': () => [200, { habitats: [], apps }],
    'api/status': () => [200, { apps: { one: { up: true }, two: { up: true } }, settings: stamp }],
    'api/picks': after([
      { ...one, source: 'app/one', creature: 'woolder' },
      { id: 'two', name: 'Two' }
    ])
  })
  assert.deepEqual(await source.change({ pick: { source: 'app/one', creature: 'woolder' } }), { ok: true, id: 'one' })
  assert.deepEqual(asked.find(([path]) => path === 'api/picks')[1], { pick: { source: 'app/one', creature: 'woolder' } })
  assert.equal(view().residents[0].creature, 'woolder')
  assert.deepEqual(await source.change({ drop: 'app/one' }), { ok: true, id: null })
})

test('another phone picked something: the settings are fetched again, and only then', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let stamp = 'a'
  const { asked } = await open({ 'api/status': () => [200, { apps: {}, settings: stamp }] })
  const times = () => asked.filter(([path]) => path === 'api/settings').length
  const round = async () => {
    t.mock.timers.tick(5000)
    for (let i = 0; i < 40; i++) await Promise.resolve()
  }
  await round()
  assert.equal(times(), 1)
  stamp = 'b'
  await round()
  assert.equal(times(), 2)
  await round()
  assert.equal(times(), 2)
})

test('a refusal is told in the words of the server, and a login that ended brings the login page', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let ended = 0
  const { source } = await open(
    { 'api/picks': [400, { error: 'That creature looks after something else already.' }], 'api/history': [401, {}] },
    {
      signedOut: () => {
        ended++
      }
    }
  )
  assert.deepEqual(await source.change({ drop: 'x' }), { ok: false, message: 'That creature looks after something else already.' })
  assert.equal(ended, 0)
  await assert.rejects(source.history())
  assert.equal(ended, 1)
})

test('the history has the names of the page, and those of the server for what is not on the map', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const entry = { at: 1, what: 'stop', ok: false, text: 'Stopped' }
  const { source } = await open({
    'api/history': [
      200,
      {
        entries: [
          { ...entry, app: 'one-app' },
          { ...entry, app: 'docker/redis' }
        ]
      }
    ]
  })
  assert.deepEqual(
    (await source.history()).map(e => [e.id, e.name]),
    [
      ['one', 'One'],
      [null, 'redis']
    ]
  )
})

test('patch notes come as the server gives them, and trouble as a sentence', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const notes = { from: '1.0', new: ['A door'], releases: [] }
  const { source, asked } = await open({ 'api/notes?app=one-app': [200, notes] })
  assert.deepEqual(await source.notes('one'), notes)
  assert.ok(asked.some(([path]) => path === 'api/notes?app=one-app'))
  const without = await open({ 'api/notes?app=one-app': [502, { error: 'GitHub does not answer.' }] })
  assert.deepEqual(await without.source.notes('one'), { error: 'GitHub does not answer.' })
})
