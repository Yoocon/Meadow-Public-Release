/* What runs, whoever started it, and that its end is told once */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createProgress } from '../../page/js/progress.js'
import { todoFrom } from '../../page/js/state.js'

function setup() {
  const cheered = []
  const hub = {
    view: { residents: [], jobs: [] },
    stage: { cheer: id => cheered.push(id) },
    byId: id => hub.view.residents.find(r => r.id === id)
  }
  const progress = createProgress(hub)
  /** The next report: one app, with the newest thing done to it. */
  const report = (job, jobs = []) => {
    const turn = job?.state === 'running' ? 'now' : job?.state === 'waiting' ? job.place : null
    hub.view = { residents: [{ id: 'one', name: 'One', line: 'Updating', job, turn }], jobs }
    return progress.follow()
  }
  return { hub, progress, report, cheered }
}
const update = { id: '1', action: 'update', state: 'running', text: 'Downloading' }

test('what another phone started is followed to its end, and told once', () => {
  const { hub, progress, report, cheered } = setup()
  assert.deepEqual(report(update), [])
  assert.equal(progress.doing(hub.view.residents[0]), 'Downloading')
  assert.equal(progress.taken(), true)
  const over = { ...update, state: 'ok', text: 'It works' }
  assert.deepEqual([report(over), report(over)], [['one'], []])
  assert.deepEqual(progress.results.get('one'), { name: 'One', ok: true, text: 'It works' })
  assert.deepEqual(cheered, ['one'])
})

test('what ended before the page was opened, or was started here, is not told by the reports', () => {
  const { progress, report } = setup()
  assert.deepEqual(report({ ...update, state: 'failed' }), [])
  report(update)
  progress.working.set('one', { action: 'update', text: 'Downloading' })
  assert.deepEqual(report({ ...update, state: 'ok' }), [])
  assert.equal(progress.results.size, 0)
})

test('one that the line passed by stays quiet, its reason stands at the update', () => {
  const { progress, report } = setup()
  report({ ...update, state: 'waiting', place: 1 })
  assert.deepEqual(report({ ...update, state: 'failed', text: 'Skipped: the offer changed' }), [])
  assert.equal(progress.results.size, 0)
})

test('a regular job is followed too, and waking a computer keeps nobody waiting', () => {
  const { progress, report } = setup()
  const job = { id: 'job/nightly', title: 'Nightly backup', state: 'running' }
  report({ ...update, action: 'wake' }, [job])
  assert.equal(progress.taken(), false)
  report(null, [{ ...job, state: 'failed' }])
  assert.deepEqual(progress.results.get(job.id), { name: 'Nightly backup', ok: false, text: 'It ended with an error' })
})

test('the updates page has everything once: what runs, then the line, then the rest', () => {
  const app = (id, turn, more) => ({ id, turn, mood: 'fine', update: { from: '1', to: '2' }, undo: null, ...more })
  const all = [
    app('a', 2),
    app('b', null),
    app('c', 'now', { mood: 'busy' }),
    app('d', 1),
    app('e', null, { mood: 'trouble' }),
    app('f', null)
  ]
  const { now, fix, ready } = todoFrom(all, new Map([['f', {}]]))
  assert.deepEqual(
    [now, fix, ready].map(list => list.map(r => r.id).join('')),
    ['cdaf', 'e', 'be']
  )
})
