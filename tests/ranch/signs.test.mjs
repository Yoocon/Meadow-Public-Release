/* The boards in the world, and the sun over it */
import assert from 'node:assert/strict'
import { createSigns, heightOf } from '../../page/ranch/signs.js'
import { nightAt, sunAt, topAt } from '../../page/ranch/hours.js'
import { LABELS, LENGTH, PLACES, SIGNS } from '../../page/ranch/world.js'
import { createLens } from '../../page/ranch/lens.js'
import { createView } from '../../page/ranch/view.js'
import { HOUSES } from '../../page/ranch/art.js'
import { sheet, written } from './pen.mjs'

// ── The sun. Times of NOAA's formula for Chicago, to the minute
const CITY = { latitude: 41.88, longitude: -87.63 }
const HORIZON = -0.833 // the upper edge of the sun touches it, with the bend of the air
/** The minute of the day (UTC) at which the sun crosses the horizon between these hours. */
const crossing = (day, from, to, place) => {
  let [a, b] = [Date.parse(`${day}T00:00Z`) + from * 3600000, Date.parse(`${day}T00:00Z`) + to * 3600000]
  const up = t => sunAt(new Date(t), place) > HORIZON
  assert.notEqual(up(a), up(b), day)
  while (b - a > 1000) {
    const middle = (a + b) / 2
    if (up(middle) === up(a)) a = middle
    else b = middle
  }
  return (a - Date.parse(`${day}T00:00Z`)) / 60000
}
for (const [day, rise, set] of [
  ['2026-12-24', '13:16', '22:24'],
  ['2026-06-21', '10:16', '25:29'],
  ['2026-03-20', '11:54', '24:03']
]) {
  const minutes = text => {
    const [h, m] = text.split(':').map(Number)
    return h * 60 + m
  }
  for (const [time, from, to] of [
    [rise, 6, 16],
    [set, 17, 27]
  ])
    assert.ok(Math.abs(crossing(day, from, to, CITY) - minutes(time)) < 2, `${day}: ${crossing(day, from, to, CITY)} for ${minutes(time)}`)
}
const night = (time, place = CITY) => nightAt(new Date(time), place)
assert.equal(night('2026-12-24T17:00Z'), 0, 'noon is day')
assert.equal(night('2026-12-25T04:00Z'), 1, 'eleven in the evening is night')
{
  const dusk = night('2026-12-24T22:24Z')
  assert.ok(dusk > 0.3 && dusk < 0.7, `sunset is half and half: ${dusk}`)
}
assert.equal(night('2026-06-21T23:00Z'), 0, 'seven in the evening in June is still day')
let was = 0
for (let m = 0; m < 180; m += 5) {
  const now = night(Date.parse('2026-12-24T20:30Z') + m * 60000)
  assert.ok(now >= was && now - was < 0.13, 'it gets dark softly')
  was = now
}
// Far north there are days without a night, and nights without a day. South of the equator the seasons change places
const north = { latitude: 78.2, longitude: 15.6 }
for (let h = 0; h < 24; h++) {
  assert.equal(night(Date.parse('2026-06-21T00:00Z') + h * 3600000, north), 0)
  assert.equal(night(Date.parse('2026-12-21T00:00Z') + h * 3600000, north), 1)
}
{
  const sydney = { latitude: -33.9, longitude: 151.2 }
  assert.ok(
    Math.abs(crossing('2026-12-24', 3, 12, sydney) - (9 * 60 + 5)) < 3,
    `sunset in Sydney at ${crossing('2026-12-24', 3, 12, sydney)}`
  )
}
assert.ok(sunAt(new Date('2026-12-24T01:55Z'), { latitude: -33.9, longitude: 151.2 }) > 75, 'summer in Sydney')
// Without a place: the fixed hours of the phone's own clock
const at = (h, m = 0) => nightAt(new Date(2026, 5, 21, h, m))
assert.deepEqual([at(12), at(5), at(23), at(17), at(18, 30), at(7, 30)], [0, 1, 1, 0, 1, 0])
assert.ok(at(17, 45) > 0.3 && at(17, 45) < 0.7)
for (const n of [0, 0.5, 1]) assert.ok(topAt(n).every(v => v >= 0 && v <= 1))

// ── The boards
globalThis.document = { createElement: () => sheet }
const loaded = new Set()
const stage = {
  load(model, art) {
    const mesh = { model, ...art }
    loaded.add(mesh)
    return mesh
  },
  unload(mesh) {
    assert.ok(loaded.delete(mesh), 'was loaded')
  }
}
const order = PLACES.map(p => p.id)
const signs = createSigns(stage, { signs: SIGNS, labels: LABELS, order })
const names = { base: 'Server room', daily: 'Everyday', media: 'Movies and music', workshop: 'Workshop' }
const places = (help = [], ids = order) => ids.map(id => ({ id, name: names[id], help: help.includes(id) }))
assert.deepEqual(signs.all, [], 'nothing before the hub has spoken')
signs.write({ places: places(), names: null })
assert.equal(signs.all.length, 7)
assert.equal(loaded.size, 7)
for (const { mesh } of signs.all) {
  assert.ok(mesh.corners.every(Number.isFinite) && mesh.faces.every(f => f < mesh.corners.length / 9))
  assert.equal(mesh.paint.data.length, mesh.paint.w * mesh.paint.h * 4)
  for (let i = 6; i < mesh.corners.length; i += 9)
    assert.ok(mesh.corners[i] >= 0 && mesh.corners[i] <= 1 && mesh.corners[i + 1] >= 0 && mesh.corners[i + 1] <= 1, 'inside its paint')
  // Seen from outside every face turns counter clockwise, else the graphics chip leaves it out
  const c = i => mesh.corners.subarray(i * 9, i * 9 + 6)
  for (let i = 0; i < mesh.faces.length; i += 3) {
    const [p, q, r] = [0, 1, 2].map(k => c(mesh.faces[i + k]))
    const [u, v] = [[0, 1, 2].map(d => q[d] - p[d]), [0, 1, 2].map(d => r[d] - p[d])]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    assert.ok(n[0] * p[3] + n[1] * p[4] + n[2] * p[5] > 0, 'a face looks inside')
  }
}
const said = sign => sign.rows.map(r => [r.words, r.way, r.go])
const home = id => signs.all.find(s => s.home === id)
assert.deepEqual(
  said(home('daily')),
  [
    ['Everyday', 0, 'daily'],
    ['Server room', -1, 'base'],
    ['Movies and music', 1, 'media'],
    ['Workshop', 1, 'workshop']
  ],
  'its own name on top, arrows to where the others are'
)
assert.deepEqual(said(signs.all.find(s => s.between?.[0] === 'media')), [
  ['Movies and music', -1, 'media'],
  ['Workshop', 1, 'workshop']
])

// The same news paints nothing new, other news leaves nothing behind
const before = signs.all[0].mesh
signs.write({ places: places(), names: null })
assert.ok(signs.all[0].mesh === before)
signs.write({ places: places(['media']), names: null })
assert.ok(signs.all[0].mesh !== before)
assert.equal(loaded.size, 7)
for (const s of signs.all) for (const r of s.rows) assert.equal(r.words.startsWith('! ') && r.help, r.go === 'media', `${r.words}`)
// A name at each building, and all of the ranch on a big screen
signs.write({
  places: places(),
  names: { barn: ['Terminal', 'Type on the server'], cinema: ['Jellyfin', 'Movies and shows'] },
  whole: true
})
assert.deepEqual(
  signs.all.filter(s => s.house).map(s => [s.house, s.rows[0].words, s.rows[0].more]),
  [
    ['barn', 'Terminal', 'Type on the server'],
    ['cinema', 'Jellyfin', 'Movies and shows']
  ]
)
assert.deepEqual(home('base').rows.at(-1).go, 'all')
for (const { house } of LABELS) assert.ok(HOUSES.includes(house), house)
// Places nobody lives in are not named. One place alone needs no signs
signs.write({ places: places([], ['base', 'media']), names: null })
assert.deepEqual(
  signs.all.filter(s => s.home).map(s => s.rows.map(r => r.go)),
  [
    ['base', 'media'],
    ['media', 'base']
  ]
)
assert.deepEqual(
  signs.all.filter(s => s.between).map(s => s.rows.map(r => r.go)),
  [['base'], ['media'], ['media']],
  'creatures scratch at these, so they stay'
)
for (const some of [['base'], []]) {
  signs.write({ places: places([], some), names: null })
  assert.ok(signs.all.length === 3 && signs.all.every(s => s.between) && loaded.size === 3)
  for (const s of signs.all) assert.ok(s.mesh.corners.length && s.mesh.corners.every(Number.isFinite))
}
// A very long name still fits the board of its width
signs.write({ places: places().map(p => ({ ...p, name: 'A very long name that somebody gave to a place' })), names: null })
for (const s of signs.all) for (const r of s.rows) assert.ok(r.wide < 2.6, `${r.wide}`)
// The same for what is written below the name of a building, and the name keeps its own size
signs.write({
  places: places(),
  names: { barn: ['Barn', 'Everything that anybody could want to know about this house'], cinema: ['Barn', 'Short'] }
})
{
  const [long, short] = signs.all.filter(s => s.house).map(s => s.rows[0])
  assert.ok(long.small < short.small && long.wide < 2.6 && long.size === short.size)
  assert.ok(
    written.every(([, wide]) => wide <= 2.08),
    `${written.filter(([, wide]) => wide > 2.08)}`
  )
}
// Names with odd letters are only words
signs.write({ places: places().map(p => ({ ...p, name: '<b>"Küche" & 写真 🎬' })), names: null })
assert.equal(signs.all[0].rows[0].words, '<b>"Küche" & 写真 🎬')

// Every board answers in its middle, on every phone, upright and on its side, and all of it is in view when the view rests there: also below the clock (`bar`)
signs.write({ places: places(['media']), names: null })
for (const [wide, high, bar] of [
  [440, 872, 62],
  [402, 790, 62],
  [393, 755, 59],
  [375, 715, 50],
  [375, 599, 20],
  [320, 484, 20],
  [844, 330, 0],
  [900, 480, 0]
]) {
  const view = createView(wide, high)
  signs.bar = bar
  for (const { id, look } of PLACES) {
    const at = (x, z) => {
      const s = view.size(z) * view.unit
      return { x: wide / 2 + (x - look) * s, y: view.line(z), unit: s }
    }
    const sign = home(id)
    const foot = at(sign.x, sign.z)
    const size = foot.unit * Math.max(1, 55 / foot.unit)
    sign.rows.forEach((r, row) => {
      const what = `${wide}x${high}: ${id} ${r.words}`
      const y = foot.y - heightOf(sign, row, foot.unit, foot.y - bar)
      assert.equal(signs.find(foot.x, y, at)?.go, r.go, what)
      assert.ok(
        y - (r.high / 2) * size >= bar && y + (r.high / 2) * size < foot.y + 14,
        `${what} is cut off: ${(y - (r.high / 2) * size).toFixed()} to ${(y + (r.high / 2) * size).toFixed()}`
      )
      if (wide >= 375)
        assert.ok(foot.x - (r.wide / 2) * size > -2 && foot.x + (r.wide / 2) * size < wide + 2, `${what} is too far to the side`)
    })
    if (high > 700 && sign.pole) assert.ok(!signs.find(foot.x, foot.y - 2, at), `${wide}: the foot of the pole at ${id} is no board`)
  }
}
signs.bar = 0
// Close up on a computer a signpost leaves the screen with the ground it stands on: nothing of it stays behind at the top
{
  const lens = createLens(LENGTH)
  lens.size(1440, 900)
  const sign = home('base')
  for (let i = 0; i < 12; i++) {
    lens.zoom(1.15, 700, 800, sign.x)
    for (let n = 0; n < 120; n++) lens.step(1 / 60)
    const { view } = lens
    const at = (x, z) => {
      const s = view.size(z) * view.unit
      return { x: 720 + (x - sign.x) * s, y: view.line(z), unit: s }
    }
    const foot = at(sign.x, sign.z)
    assert.ok(heightOf(sign, 0, foot.unit, foot.y) > foot.unit * 1.9, `${lens.k.toFixed(2)} as big: still a signpost`)
    if (foot.y < 0)
      for (let y = 0; y < 900; y += 5)
        assert.ok(signs.find(720, y, at)?.sign !== sign, `${lens.k.toFixed(2)} as big: a board of a post that is out of view, at ${y}`)
  }
  assert.ok(lens.k > 2.5)
}
// Pressed it gives a little, and comes back
const [found] = [
  signs.find(
    ...(() => {
      const view = createView(440, 872)
      const s = home('base')
      const unit = view.size(s.z) * view.unit
      return [
        220 + (s.x - PLACES[0].look) * unit,
        view.line(s.z) - heightOf(s, 1, unit),
        (x, z) => ({ x: 220 + (x - PLACES[0].look) * view.size(z) * view.unit, y: view.line(z), unit: view.size(z) * view.unit })
      ]
    })()
  )
]
signs.press(found)
signs.step(0.1)
assert.ok(signs.busy && found.sign.give > 0.5)
signs.release()
for (let i = 0; i < 60; i++) signs.step(1 / 60)
assert.ok(!signs.busy)
console.log('signs ok')
