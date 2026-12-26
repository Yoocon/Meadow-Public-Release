/* The zoom of a big screen, in numbers */
import assert from 'node:assert/strict'
import { createLens } from '../../page/ranch/lens.js'
import { createView, DEPTH } from '../../page/ranch/view.js'
import { growth } from '../../page/ranch/beyond.js'
import { LENGTH, THINGS } from '../../page/ranch/world.js'
const near = (a, b, by, words) => assert.ok(Math.abs(a - b) <= by, `${words}: ${a} and ${b}`)
const rest = (lens, x) => {
  let n = 0
  while (lens.moving) {
    const to = lens.step(1 / 60)
    if (to !== null) x = to
    assert.ok(n++ < 400, 'it comes to rest')
  }
  return x
}
const flat = v => Object.fromEntries(Object.entries(v).filter(([, f]) => typeof f === 'number'))

for (const [wide, high] of [
  [1348, 900],
  [1188, 800],
  [1828, 1080],
  [592, 900],
  [3348, 1440],
  [900, 560]
]) {
  const lens = createLens(LENGTH)
  lens.size(wide, high)
  // At its usual size it is the phone's own picture
  const plain = flat(createView(wide, high))
  for (const key of Object.keys(plain)) near(lens.view[key], plain[key], 1e-9, `${wide}x${high} ${key}`)

  // Whatever is under the pointer stays there, all the way in, and out again to the usual size
  for (const [px, py] of [
    [wide * 0.3, high * 0.55],
    [wide * 0.8, high * 0.8],
    [wide * 0.5, high * 0.4]
  ]) {
    let x = 20
    const spot = () => {
      const z = lens.view.deep(py)
      return [x + (px - wide / 2) / (lens.view.size(z) * lens.view.unit), z]
    }
    const was = spot()
    for (let i = 0; i < 4; i++) {
      lens.zoom(1.25, px, py, x)
      x = rest(lens, x)
      const now = spot()
      near(now[0], was[0], 0.02, 'x under the pointer')
      near(now[1], was[1], 0.02, 'z under the pointer')
    }
    lens.zoom(1 / 1.25 ** 4, px, py, x)
    x = rest(lens, x)
    near(x, 20, 0.15, 'the way back')
    near(lens.view.front, plain.front, 0.5, 'and nothing is pushed up or down any more')
    lens.go(1)
    rest(lens, x)
  }

  // All the way out: the whole ranch fits, the ground lies on the screen, and nothing turns over
  for (let i = 0; i < 40; i++) lens.zoom(0.8, wide / 2, high / 2, 20)
  rest(lens, 20)
  assert.ok(lens.k <= 1 && (lens.whole || lens.least === 1))
  if (lens.least * plain.unit > 26.01) assert.ok(lens.view.half * 2 >= LENGTH, 'all of it is in view')
  assert.ok(
    lens.view.horizon < lens.view.back && lens.view.back < lens.view.front && lens.view.front <= high,
    JSON.stringify(flat(lens.view))
  )
  // Another size of the window: who sees everything goes on seeing everything
  if (lens.whole) {
    lens.size(wide * 0.8, high)
    near(lens.k, lens.least, 1e-9, 'still all of it')
    lens.size(wide, high)
  }

  // All the way in, and pushed to every side: never past the picture
  for (let i = 0; i < 40; i++) lens.zoom(1.4, wide / 2, high * 0.6, 20)
  rest(lens, 20)
  near(lens.k, lens.most, 1e-9, 'as close as it goes')
  for (const by of [5000, -5000]) {
    lens.grab()
    lens.drag(by)
    rest(lens, 20)
    lens.release(by)
    rest(lens, 20)
    assert.ok(
      lens.view.horizon - plain.horizon * lens.k <= 0.5 && lens.view.front >= high - (high - plain.front) * lens.k - 0.5,
      'no empty edge'
    )
  }

  // Two fingers that move without a zoom carry the ground along
  lens.go(2)
  rest(lens, 20)
  lens.pinch(1, wide / 2, high / 2, 20)
  let x = rest(lens, 20)
  lens.pinch(1, wide / 2 + 60, high / 2, x)
  const to = lens.step(1 / 60)
  assert.ok(to < x - 0.1, `the ground follows two fingers: ${x} to ${to}`)
}
// Zooming never jumps: no picture differs from the one before by more than a few hundredths of its size
{
  const lens = createLens(LENGTH)
  lens.size(1348, 900)
  let was = flat(lens.view)
  const seen = way => {
    const now = flat(lens.view)
    for (const key of ['horizon', 'back', 'front'])
      assert.ok(Math.abs(now[key] - was[key]) < 130, `${way} ${key}: ${was[key]} to ${now[key]}`)
    was = now
  }
  for (const way of [0.8, 1.25])
    for (let i = 0; i < 16; i++) {
      lens.zoom(way, 300, 500, 20)
      for (let n = 0; n < 3; n++) {
        lens.step(1 / 60)
        seen(way)
      }
    }
}
// What grows outside: nothing on the ranch, nothing high in front of it, and the fence goes on without a gap
const all = growth()
assert.deepEqual(all, growth(), 'the same every time')
for (const [id, x, z] of all)
  assert.ok(x < -1 || x > LENGTH + 1 || z > DEPTH + 0.2 || id === 'fence', `${id} stands on the ranch: ${x} ${z}`)
assert.ok(!all.some(([id, , z]) => z > DEPTH && /tree/i.test(id)))
const posts = [...THINGS.filter(t => t.model.id === 'fence').map(t => t.x), ...all.filter(a => a[0] === 'fence').map(a => a[1])].sort(
  (a, b) => a - b
)
for (let i = 1; i < posts.length; i++) near(posts[i] - posts[i - 1], 1.2, 0.01, 'the fence')
console.log('lens ok')
