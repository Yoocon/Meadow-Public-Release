/* The moves of the twelve at 60 and at 30 pictures a second, next to those of all the others */
import assert from 'node:assert/strict'
import { bones, placeRoot } from '../../page/ranch/rig.js'
import { createMover, animate, LONG, TRICKS } from '../../page/ranch/motion.js'
import { MOVERS } from '../../page/ranch/movers.js'
import { MORE } from '../../page/ranch/more.js'
import { multiply } from '../../page/ranch/forms.js'

const NEW = new Set(MORE.map(m => m.id))
const still = {
  turn: 0.6,
  phase: 0,
  go: 0,
  run: 0,
  fly: 0,
  time: 0,
  alive: 1,
  held: 0,
  air: 0,
  press: 0,
  swing: 0,
  tumble: 0,
  up: 0,
  open: 1,
  side: 1,
  angry: 0,
  tired: 0,
  puzzled: 0,
  sad: 0,
  heavy: 0,
  trick: null
}
/** Where two points of every part are on the land: its middle, and one a little off it that shows a turn. */
const spots = mover => {
  const root = placeRoot(mover.model, mover.root)
  return mover.model.parts.flatMap((_, i) => {
    const m = multiply(root, mover.parts.subarray(i * 12, i * 12 + 12))
    return [0, 0.15].map(d => [0, 4, 8].map(r => m[r + 3] + (m[r] + m[r + 1] + m[r + 2]) * d))
  })
}
const way = (a, b) => Math.max(...a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1], p[2] - b[i][2])))
function play(set, trick, fps, slow = 1) {
  const mover = createMover(bones(set.model), set)
  const long = (LONG[trick] || 1.4) * slow
  const rest = spots(animate(mover, still))
  let [step, far, was] = [0, 0, rest]
  for (let time = 0; time < long; time += 1 / fps) {
    const now = spots(animate(mover, { ...still, trick, trickAt: time / long }))
    assert.ok(now.flat().every(Number.isFinite) && mover.squash.every(Number.isFinite), `${set.model.id} ${trick}: a number broke`)
    step = Math.max(step, way(now, was))
    far = Math.max(far, way(now, rest))
    was = now
  }
  return { step: Math.max(step, way(was, rest)), far }
}
const SPINS = new Set(['circle', 'roll', 'twirl']) // whole turns: far apart from picture to picture by nature
const old = Math.max(
  ...MOVERS.filter(m => !NEW.has(m.model.id)).flatMap(set =>
    [set.poke, ...set.tricks].filter(t => t !== 'open' && !SPINS.has(t)).map(t => play(set, t, 30).step)
  )
)
const rows = []
for (const set of MOVERS.filter(m => NEW.has(m.model.id))) {
  const { id } = set.model
  assert.ok(set.tricks.every(t => TRICKS[t]) && TRICKS[set.poke], id)
  for (const trick of new Set([set.poke, ...set.tricks, 'stomp', 'snarl', 'doze', 'sip', 'dizzy', 'hooray'])) {
    const [a, b] = [play(set, trick, 60), play(set, trick, 30)]
    assert.ok(
      Math.abs(a.far - b.far) < 0.05 + a.far * 0.1,
      `${id} ${trick}: at 30 it goes ${b.far.toFixed(2)} far, at 60 ${a.far.toFixed(2)}`
    )
    if (set.tricks.includes(trick)) {
      rows.push([id, trick, b.far, b.step])
      assert.ok(b.far > 0.02, `${id} ${trick}: nothing to see`)
    }
    if (!['hooray', 'stomp'].includes(trick))
      assert.ok(
        b.step < old * 1.05,
        `${id} ${trick} jumps ${b.step.toFixed(2)} from one picture to the next at 30, the others at most ${old.toFixed(2)}`
      )
  }
  // Walking, hanging from the finger and every mood
  const mover = createMover(bones(set.model), set)
  for (const mood of ['angry', 'tired', 'puzzled', 'sad', 'held', 'air'])
    for (let i = 0; i < 60; i++) {
      animate(mover, { ...still, go: mood === 'held' || mood === 'air' ? 0 : 1, run: 1, phase: i / 5, time: i / 30, [mood]: 1 })
      assert.ok(spots(mover).flat().every(Number.isFinite), `${id} ${mood}`)
    }
}
const steep = rows
  .sort((a, b) => b[3] - a[3])
  .slice(0, 4)
  .map(([id, t, , s]) => `${id} ${t} ${s.toFixed(2)}`)
console.log(
  `more ok, ${rows.length} tricks of ${NEW.size}. Largest step between two pictures at 30: ${steep.join(', ')}; the others at most ${old.toFixed(2)}`
)

// The map itself with everybody on it: 30 pictures a second untouched, 60 while the view moves, and nobody lives slower for it
const { phone } = await import('./phone.mjs')
const live = rate => {
  let drawn = 0
  const p = phone({ onframe: () => drawn++ })
  p.meadow.rate = rate
  for (let i = 0; i < 60 * 12; i++) p.picture()
  const [from, count] = [p.meadow.herd.time, { still: [0, 0], moving: [0, 0] }]
  let was = p.meadow.look
  for (let i = 0; i < 60 * 40; i++) {
    drawn = 0
    p.picture()
    const c = count[p.meadow.look === was ? 'still' : 'moving']
    was = p.meadow.look
    c[0] += drawn
    c[1]++
  }
  return { still: (count.still[0] / count.still[1]) * 60, time: p.meadow.herd.time - from }
}
const [full, auto, low] = ['60', 'auto', 30].map(r => live(r === '60' ? 60 : r))
assert.ok(
  Math.abs(full.still - 60) < 1 && Math.abs(auto.still - 30) < 2 && low.still < 31 && low.still > 18,
  JSON.stringify([full, auto, low])
)
assert.ok(Math.abs(full.time - low.time) < 0.5 && Math.abs(full.time - auto.time) < 0.5, 'the same time goes by')
console.log(
  `the map with ${MOVERS.length}: ${full.still.toFixed(0)}, ${auto.still.toFixed(0)} untouched, ${low.still.toFixed(0)} pictures a second`
)

// Other people have a few apps, not all: the map lives with any handful of creatures, or none
let seed = 5
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
for (const size of [0, 1, 2, 5, 9, 14]) {
  const movers = [...MOVERS].sort(() => random() - 0.5).slice(0, size)
  const p = phone({ movers })
  for (let i = 0; i < 60 * 45; i++) p.picture()
  assert.equal(p.meadow.herd.all.length, size)
}
console.log('any handful of them lives')
