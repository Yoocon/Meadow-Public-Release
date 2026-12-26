/* How often the map draws, for each value of the setting */
import assert from 'node:assert/strict'
import { phone as bare } from './phone.mjs'
import { MOVERS } from '../../page/ranch/movers.js'
import { MORE } from '../../page/ranch/more.js'

/** Measured with 32 creatures. In a bigger crowd a scene is on somewhere all the time, and the view that follows it is drawn at 60. */
const cast = MOVERS.map(m => m.model.id).filter(id => !MORE.some(model => model.id === id))
const phone = more => bare({ cast, ...more })

/** Lets this many seconds pass on a screen that offers 60 pictures. Gives the pictures a second that were drawn. */
const run = (p, seconds) => {
  let drawn = 0
  p.watch = () => drawn++
  for (let i = 0; i < seconds * 60; i++) p.picture()
  p.watch = null
  return drawn / seconds
}
const make = rate => {
  const p = phone({ onframe: () => p?.watch?.() })
  if (rate) p.meadow.rate = rate
  run(p, 2)
  return p
}
/** A finger that drags the ground for a second. Gives the pictures a second meanwhile. */
const drag = p => {
  let drawn = 0
  p.meadow.herd.all.forEach(o => {
    if (o.mode !== 'held') o.z = Math.min(o.z, 3)
  }) // nobody under the finger
  p.watch = () => drawn++
  p.finger('pointerdown', 300, 840, p.now)
  for (let i = 1; i <= 60; i++) {
    p.picture()
    p.finger('pointermove', 300 - i * 2, 840, p.now)
  }
  p.finger('pointerup', 180, 840, p.now)
  p.watch = null
  return drawn
}
const near = (got, want, what) => assert.ok(Math.abs(got - want) < 2.5, `${what}: ${got.toFixed(1)}, not ${want}`)
const touch = p => p.meadow.herd.touch()

// Always all the screen gives
{
  const p = make(60)
  touch(p)
  near(run(p, 5), 60, 'just touched')
  run(p, 6)
  near(run(p, 4), 60, 'untouched')
  p.meadow.tours = false
  near(run(p, 3), 60, 'a card')
  p.meadow.tours = true
  near(drag(p), 60, 'sliding')
}
// Never more than thirty
{
  const p = make(30)
  touch(p)
  near(run(p, 5), 30, 'just touched')
  run(p, 6)
  near(run(p, 4), 30, 'untouched')
  near(drag(p), 30, 'sliding')
}
// Thirty while nobody touches it, or a card lies over it. All of it in use and whenever the view moves. Without a setting too
for (const rate of [undefined, 'auto']) {
  const p = make(rate)
  touch(p)
  near(run(p, 9), 60, 'in use')
  run(p, 1.5)
  p.meadow.tours = false
  touch(p)
  near(run(p, 3), 30, 'a card is open')
  p.meadow.tours = true
  touch(p)
  near(run(p, 3), 60, 'the card is gone')
  near(drag(p), 60, 'sliding')
  run(p, 14)
  let [still, moving] = [
    [0, 0],
    [0, 0]
  ]
  let was = p.meadow.look
  let drawn = 0
  p.watch = () => drawn++
  for (let i = 0; i < 60 * 60; i++) {
    drawn = 0
    p.picture()
    const goes = p.meadow.look !== was
    was = p.meadow.look
    const at = goes ? moving : still
    at[0] += drawn
    at[1]++
  }
  p.watch = null
  assert.ok(still[0] / still[1] < 0.58 && still[0] / still[1] > 0.3, `untouched: ${((still[0] / still[1]) * 60).toFixed(1)}`)
  p.meadow.go('workshop')
  near(run(p, 1.5), 60, 'on its way to a place')
  run(p, 14)
  near(drag(p), 60, 'at the first touch')
}
// Thirty of our own choice never count as a slow phone
{
  const news = []
  const p = phone({ onfps: n => news.push(n), onframe: () => p?.watch?.() })
  p.meadow.rate = 'auto'
  p.meadow.tours = false
  run(p, 60)
  p.meadow.tours = true
  touch(p)
  near(run(p, 3), 60, 'back to all of it at once')
  const quiet = news.filter(n => n.aim === 30)
  assert.ok(quiet.length > 20 && news.every(n => !n.limited && n.why === 'full speed'), [...new Set(news.map(n => n.why))].join())
  assert.ok(
    quiet.slice(5).every(n => n.late < n.of * 0.05),
    'the speed counter calls none of them late'
  )
}
// Ten seconds count from the last moment that somebody touched it: a long drag, a creature held for long, a card read for long
{
  const p = make('auto')
  p.meadow.herd.all.forEach(o => {
    o.z = Math.min(o.z, 3)
  })
  p.finger('pointerdown', 300, 840, p.now)
  for (let i = 0; i < 12 * 60; i++) {
    p.picture()
    p.finger('pointermove', 300 + Math.sin(i / 40) * 60, 840, p.now)
  }
  p.finger('pointerup', 300, 840, p.now)
  near(run(p, 8), 60, 'after a long drag')
  run(p, 3)
  p.meadow.tours = false
  run(p, 3)
  near(run(p, 30), 30, 'a card is read for long')
  p.meadow.tours = true
  near(run(p, 8), 60, 'and shut')
}
// Whatever the screen gives, a second of life takes a second, in use and at rest
for (const hz of [50, 60, 72, 75, 90, 120, 144, 165]) {
  const p = phone()
  p.meadow.rate = 'auto'
  const lives = (seconds, busy) => {
    const from = p.meadow.herd.time
    for (let i = 0; i < seconds * hz; i++) {
      if (busy && i % hz === 0) touch(p)
      p.picture(1000 / hz)
    }
    return (p.meadow.herd.time - from) / seconds
  }
  lives(3, true)
  const [busy, rest] = [lives(20, true), (lives(12), (p.meadow.tours = false), lives(20))]
  for (const [what, speed] of [
    ['in use', busy],
    ['at rest', rest]
  ])
    assert.ok(Math.abs(speed - 1) < 0.045, `${hz} pictures a second, ${what}: ${speed.toFixed(3)} times as fast`)
}
// Everybody lives as fast as before: the same time goes by, and they walk as far
{
  const far = rate => {
    const p = make(rate)
    p.meadow.tours = false
    const from = p.meadow.herd.time
    let way = 0
    let at = p.meadow.herd.all.map(o => [o.x, o.z])
    for (let s = 0; s < 240; s++) {
      if (s % 60 === 0) touch(p)
      run(p, 0.5)
      const now = p.meadow.herd.all.map(o => [o.x, o.z])
      now.forEach(([x, z], i) => {
        way += Math.hypot(x - at[i][0], z - at[i][1])
      })
      at = now
    }
    return [p.meadow.herd.time - from, way]
  }
  const [[t60, w60], [t30, w30], [tAuto]] = [far(60), far(30), far('auto')]
  for (const t of [t60, t30, tAuto]) assert.ok(Math.abs(t - 120) < 0.6, `${t} seconds of life in 120`)
  assert.ok(Math.abs(w30 / w60 - 1) < 0.2, `they walked ${w60.toFixed()} and ${w30.toFixed()}`)
}
console.log('rate ok')
