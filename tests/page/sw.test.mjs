/* The part that shows an alert while the hub is closed */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

/** Runs sw.js in a made up browser, sends one event, and tells what came of it. */
async function after(type, event, windows = []) {
  const [listeners, did, waits] = [{}, [], []]
  const self = {
    addEventListener: (name, act) => {
      listeners[name] = act
    },
    skipWaiting() {},
    registration: {
      showNotification: async (title, options) => {
        did.push({ title, ...options })
      }
    },
    clients: {
      claim() {},
      matchAll: async () => windows,
      openWindow: async to => {
        did.push({ to })
      }
    }
  }
  runInNewContext(readFileSync(new URL('../../page/sw.js', import.meta.url), 'utf8'), { self, encodeURIComponent })
  listeners[type]({ ...event, waitUntil: p => waits.push(p) })
  assert.equal(waits.length, 1, 'the phone waits for it')
  await waits[0]
  return JSON.parse(JSON.stringify(did))
}
const push = data => after('push', { data: { json: () => JSON.parse(data) } })

test('every message shows something, also one that nobody can read', async () => {
  const [one] = await push('{"title":"Sonarr doesn\'t answer","body":"For 3 minutes now.","app":"sonarr","tag":"x"}')
  assert.deepEqual([one.title, one.body, one.tag, one.data.app], ["Sonarr doesn't answer", 'For 3 minutes now.', 'x', 'sonarr'])
  for (const odd of ['{', '{}'])
    assert.deepEqual(
      (await push(odd)).map(n => [n.title, n.body]),
      [['Your server needs a look', 'Tap to open the hub.']]
    )
  assert.equal((await after('push', { data: null })).length, 1)
})

test('a tap opens the card of the app', async () => {
  const tap = (app, windows) => after('notificationclick', { notification: { close() {}, data: { app } } }, windows)
  assert.deepEqual(await tap('sonarr'), [{ to: './#app=sonarr' }])
  assert.deepEqual(await tap(null), [{ to: './#apps' }])
  const told = []
  assert.deepEqual(
    await tap('sonarr', [
      {
        postMessage: m => told.push(m.show),
        focus: async () => {
          throw new Error('not now')
        }
      }
    ]),
    [],
    'the hub is open already'
  )
  assert.deepEqual(told, ['sonarr'])
})
