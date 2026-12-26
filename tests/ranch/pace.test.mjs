/* Does it find the right rate on a fast, a slow and a held back phone, and come back after a bad spell */
import assert from 'node:assert/strict'
import { createPace } from '../../page/ranch/pace.js'

/** Runs a phone with a screen of `hz` that needs `cost` milliseconds for a picture, `work` of them ours. Pictures only come on the beat of the screen. Gives how often the rate changed. */
function run(pace, cost, seconds = 60, hz = 60, work = cost) {
  const beat = 1000 / hz
  let changes = 0
  for (let t = 0, i = 0; t < seconds * 1000; i++) {
    const ms = Math.ceil(Math.max(cost(i), 1000 / pace.rate - 3) / beat) * beat
    t += ms
    if (pace.tick(ms + Math.sin(i * 7) * 0.6, work(i))) changes++
  }
  return changes
}
let p = createPace()
assert.equal(
  run(p, () => 4),
  0
)
assert.equal(p.rate, 120, 'a fast phone gets all pictures')
assert.ok(p.target > 16)
p = createPace()
assert.equal(
  run(p, () => 4, 60, 120),
  0
)
assert.equal(p.rate, 120)
assert.ok(p.target < 9, 'a screen that gives 120 gets 120')
p = createPace()
run(p, i => (i % 3 ? 7 : 11), 14, 120)
assert.equal(p.rate, 60, 'a wobbling 120 becomes a steady 60')
p = createPace()
assert.ok(run(p, () => 26, 300) <= 9, 'no going back and forth')
run(p, () => 26, 3)
p = createPace()
run(p, () => 40, 12)
assert.equal(p.rate, 30, 'far too slow: steady 30')
run(p, () => 4, 90)
assert.equal(p.rate, 120, 'and it comes back after a bad spell')
// The phone or the page around ours holds back, and our own work is light: nothing of ours would help
p = createPace()
assert.equal(
  run(
    p,
    () => 33.3,
    30,
    60,
    () => 1.5
  ),
  0
)
assert.ok(p.limited, 'low power mode')
assert.ok(p.target > 33)
assert.equal(
  run(
    p,
    () => 4,
    20,
    60,
    () => 1.5
  ),
  0
)
assert.ok(!p.limited, 'and it notices when that is over')
assert.ok(p.target < 17)
assert.equal(
  run(
    p,
    i => (i % 3 ? 4 : 20),
    60,
    60,
    () => 1.5
  ),
  0,
  'a third comes late, but not because of us'
)
p = createPace()
run(
  p,
  i => (i % 3 ? 7 : 11),
  14,
  120,
  () => 1.5
)
assert.equal(p.rate, 60, 'a wobbling 120 becomes a steady 60 all the same')
// Single hiccups change nothing
p = createPace()
assert.equal(
  run(p, i => (i % 40 ? 4 : 70), 60),
  0,
  'a card that opens is no reason'
)
console.log('pace ok')
