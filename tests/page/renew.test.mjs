/* The page opens itself again when the hub was updated: once, and only when nothing is lost */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRenewal, whereItWas } from '../../page/js/renew.js'

function browser() {
  const kept = new Map()
  const memory = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k) }
  const open = { times: 0 }
  return { memory, open, page: () => createRenewal({ memory, reload: () => open.times++ }) }
}
const yes = () => true
const was = () => ({ tab: 'updates' })

test('the version it first hears of is its own, another one loads the page anew', () => {
  const { memory, open, page } = browser()
  const { look } = page()
  assert.equal(look(null, yes, was), false)
  assert.equal(look('1', yes, was), false)
  assert.equal(look('1', yes, was), false)
  assert.equal(
    look('2', () => false, was),
    false,
    'not while something would be lost'
  )
  assert.equal(look('2', yes, was), true)
  assert.equal(open.times, 1)
  assert.deepEqual([whereItWas(memory), whereItWas(memory)], [{ tab: 'updates' }, {}])
})

test('an old page that stays old does not load again and again', () => {
  const { open, page } = browser()
  for (let i = 0; i < 3; i++) {
    const { look } = page()
    look('1', yes, was)
    look('2', yes, was)
  }
  assert.equal(open.times, 1)
})

test('without a memory it stays as it is', () => {
  const memory = {
    getItem() {
      throw new Error('blocked')
    }
  }
  const { look } = createRenewal({ memory, reload: () => assert.fail() })
  look('1', yes, was)
  assert.equal(look('2', yes, was), false)
  assert.deepEqual(whereItWas(memory), {})
})
