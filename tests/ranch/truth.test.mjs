/* What the new scenes may say, and when. Give it a number and a count to run only that part
 * Rare ones stay rare, trouble ends the big ones, a finger takes its creature out, nobody claims what the server did not tell, and naps come and go. */
import assert from 'node:assert/strict'
import { field, ALL } from './scenes.test.mjs'
import { MOMENTS } from '../../page/ranch/moments.js'
import { feelingOf, eventsOf, missedOf } from '../../page/ranch/status.js'
import { WHO } from './sample.js'

const [part = 0, of = 1] = process.argv.slice(2).map(Number)
const TESTS = {
  'every id once'() {
    assert.equal(new Set(MOMENTS.map(m => m.id)).size, MOMENTS.length)
  },

  'a nap needs the number of the server'() {
    const app = { id: 'komga', mood: 'ok', stats: { cpu: 0.01 }, usual: { cpu: 0.04 }, needs: [], lately: {}, failing: 0 }
    const nap = more => feelingOf({ ...app, ...more }, [], 1000).nap
    assert.equal(nap({}), false, 'not told, so not guessed from the processor')
    assert.equal(nap({ quiet: null }), false)
    assert.equal(nap({ quiet: 3600 }), false)
    assert.equal(nap({ quiet: 86400 }), true)
    assert.equal(nap({ quiet: 86400, mood: 'resting' }), true)
    for (const mood of ['trouble', 'warn', 'asleep', 'unknown', 'busy']) assert.equal(nap({ quiet: 86400, mood }), false, mood)
  },

  'what happened, and to whom'() {
    const app = (id, more = {}) => ({ id, creature: WHO[id], mood: 'ok', failing: 0, needs: [], lately: {}, backup: 5000, ...more })
    const before = [app('komga'), app('immich', { update: { to: '2' } }), app('sonarr'), app('qbittorrent')]
    const at = 5000
    const after = [
      app('komga', { lately: { update: at } }),
      app('immich', { lately: { update: at } }),
      app('sonarr', { handed: [{ to: 'qbittorrent', thing: 'download', at }] }),
      app('qbittorrent')
    ]
    const events = eventsOf(before, after)
    assert.deepEqual(
      events.filter(e => e.what === 'updated').map(e => e.id),
      [WHO.komga, WHO.immich],
      'two updates, two parties'
    )
    assert.deepEqual(
      events.find(e => e.what === 'handover'),
      { what: 'handover', id: WHO.sonarr, to: WHO.qbittorrent, thing: 'download' }
    )
    assert.equal(eventsOf(after, after).length, 0, 'told once')
    assert.ok(
      !eventsOf(
        before.map(r => ({ ...r })),
        before.map(r => ({ ...r, mood: 'busy' }))
      ).some(e => e.what === 'handover'),
      'busy is no handover'
    )
    // While the page was closed
    const now = 100000
    const night = [app('komga', { backup: 3 * 3600 }), app('immich', { lately: { update: now - 7200 } })]
    assert.deepEqual(
      missedOf(night, now - 8 * 3600, now).map(e => e.what),
      ['backup', 'updated']
    )
    assert.deepEqual(missedOf(night, now - 60, now), [], 'seen before')
    assert.deepEqual(missedOf(night, 0, now), [], 'the very first visit')
    assert.deepEqual(
      missedOf(
        night.map(r => ({ ...r, mood: 'trouble' })),
        now - 8 * 3600,
        now
      ),
      []
    )
  },

  'two updates get two parties, each once'() {
    const { herd, director, feel, step } = field(ALL.slice(0, 32), { seed: 9 })
    const seen = []
    const two = herd.all.filter(o => herd.all.indexOf(o) > 0 && o.home[0] > 19 && o.home[0] < 30 && o.home[2] && !o.set.swims).slice(0, 2)
    herd.place = 'media'
    feel(
      {},
      two.map(o => ({ what: 'updated', id: o.id }))
    )
    let last = null
    step(150, () => {
      if (director.now?.id === 'present' && last !== 'present') seen.push(director.cast[0].id)
      last = director.now?.id
      return false
    })
    assert.deepEqual(seen.sort(), two.map(o => o.id).sort())
  },

  'the big ones are rare, and never while something is down'() {
    let big = 0
    let all = 0
    const minutes = 14
    for (const well of [true, false]) {
      const { herd, director, feel, step } = field(ALL.slice(0, 32), { seed: 21, fps: 30 })
      const ids = ['totem', 'fire', 'parade']
      herd.night = 1
      herd.place = 'base'
      feel({}, [], well)
      let last = null
      step(minutes * 60, () => {
        herd.touch()
        const id = director.now?.id
        if (id && id !== last) {
          all++
          if (ids.includes(id)) {
            assert.ok(well, `${id} while something is down`)
            big++
          }
        }
        last = id
        return false
      })
    }
    assert.ok(big <= Math.ceil(minutes / 10), `${big} big ones in ${minutes} minutes`)
    assert.ok(all > 60, `only ${all} scenes`)
  },

  'trouble ends a totem pole at once, and all come down'() {
    const { herd, director, feel, step } = field(ALL.slice(0, 32), { seed: 5 })
    herd.place = 'media'
    director.led = true
    step(12, () => director.play('totem', 'media'))
    assert.equal(director.now?.id, 'totem')
    step(40, () => herd.all.filter(o => o.on?.back).length >= 2)
    assert.ok(herd.all.some(o => o.on?.back))
    const pile = [...director.cast]
    feel({}, [], false)
    step(0.1)
    assert.equal(director.now, null)
    const down = () => pile.every(o => !o.on?.back && o.y < 0.1)
    step(6, down)
    assert.ok(down(), 'on the ground')
  },

  'a finger takes one out of the pile'() {
    for (const who of [0, 1, 2]) {
      const { herd, director, step } = field(ALL.slice(0, 32), { seed: 6 })
      herd.place = 'media'
      director.led = true
      step(12, () => director.play('totem', 'media'))
      step(40, () => herd.all.filter(o => o.on?.back).length >= 2)
      const pile = [...director.cast]
      const one = pile[who]
      herd.pick(one, [one.x + 1, 2, one.z])
      step(0.1)
      assert.equal(director.now, null)
      step(2)
      herd.drop(one, 1)
      step(3)
      assert.ok(pile.every(o => !o.on?.back && !o.cast && o.y < 1.6))
    }
  },

  'and out of every other scene, at any moment'() {
    let seed = 3
    for (const m of MOMENTS.filter(
      m => !m.place && !m.extra && !['visit', 'better', 'full', 'handover', 'present', 'parade'].includes(m.id)
    ))
      for (const after of [0.7, 4, 9]) {
        const { herd, director, step } = field(ALL.slice(0, 32), { seed: ++seed })
        herd.place = 'media'
        director.led = true
        step(10, () => director.play(m.id, 'media'))
        if (!director.now) continue
        step(after)
        const one = director.cast.at(-1)
        if (!one) continue
        herd.pick(one, [one.x, 1.5, one.z])
        step(0.1)
        assert.equal(director.now, null, m.id)
        herd.drop(one, 0)
        step(2)
        assert.ok(!herd.bits.list.some(b => b.prop) && herd.all.every(o => !o.cast && !o.tempo), m.id)
      }
  },

  'naps: at most three at a place and never more than half, they get up again, play leaves them alone'() {
    const f = field(ALL.slice(0, 32), { seed: 13, fps: 30 })
    const { herd, director, feel, step } = f
    const nap = Object.fromEntries(ALL.map(id => [id, { nap: true }]))
    feel(nap, [], true)
    let [most, rose, slept] = [0, 0, new Set()]
    let was = new Set()
    step(400, () => {
      herd.touch()
      const now = new Set(herd.all.filter(o => o.napTill).map(o => o.id))
      for (const id of was) if (!now.has(id)) rose++
      for (const id of now) slept.add(id)
      was = now
      for (const place of ['base', 'daily', 'media', 'workshop']) {
        const n = herd.all.filter(o => o.napTill && f.place(o) === place).length
        most = Math.max(most, n)
      }
      assert.ok(
        herd.all.every(o => !(o.cast && o.napTill)),
        director.now?.id
      )
      return false
    })
    assert.ok(most >= 2 && most <= 4, `${most} at once`) // one may be on its way out of the place
    assert.ok(rose > 5 && slept.size > 12, `${rose} got up, ${slept.size} slept`)
    // Somebody uses an app: its creature gets up right away
    const one = herd.all.find(o => o.napTill)
    feel({ ...nap, [one.id]: {} }, [], true)
    assert.equal(one.napTill, 0)
    step(20)
    assert.equal(one.napTill, 0)
    assert.ok(one.state.nap < 0.05)
    // In trouble nobody sleeps
    feel(Object.fromEntries(ALL.map(id => [id, { mood: 'trouble', down: true }])), [], false)
    assert.ok(herd.all.every(o => !o.napTill))
  },

  'little movement: no big scene, no paper, the party is only a nod'() {
    const { herd, director, feel, step } = field(ALL.slice(0, 32), { seed: 4 })
    herd.calm = true
    herd.place = 'media'
    const one = herd.all.find(o => o.home[0] > 20 && o.home[0] < 27 && o.home[2] && !o.set.swims)
    feel(
      {},
      [
        { what: 'backup', id: one.id },
        { what: 'updated', id: one.id }
      ],
      true
    )
    const seen = new Set()
    let high = 0
    step(60, () => {
      if (director.now) {
        seen.add(director.now.id)
        high = Math.max(high, ...director.cast.filter(o => !o.set.hover).map(o => o.y))
      }
      return false
    })
    assert.ok(seen.has('present') && !seen.has('parade'), [...seen].join())
    assert.ok(
      [...seen].every(id => id === 'present'),
      [...seen].join()
    )
    assert.ok(high < 0.3, `somebody jumps ${high}`)
  },

  'a creature that is missing, one alone, or nobody'() {
    for (const ids of [[], ['rackox'], ['gawkoyle'], ['narwave'], ['orchestrich', 'hoardle'], ALL.filter(id => id !== 'duplikit')]) {
      const { herd, director, feel, step } = field(ids, { seed: 8, fps: 30 })
      const seen = new Set()
      for (const place of ['base', 'daily', 'media', 'workshop']) {
        herd.place = place
        feel(
          {},
          ids.length
            ? [
                { what: 'backup', id: ids[0] },
                { what: 'updated', id: ids[0] },
                { what: 'handover', id: ids[0], to: 'nobody' }
              ]
            : []
        )
        director.options(['base', 'daily', 'media', 'workshop'])
        step(35, () => {
          if (director.now) seen.add(director.now.id)
          return false
        })
      }
      if (ids[0] === 'rackox' && ids.length === 1)
        assert.ok(seen.has('present') && (seen.has('ball') || seen.has('butterfly')), [...seen].join())
    }
  }
}
for (const [name, test] of Object.entries(TESTS).filter((_, i) => i % of === part)) {
  const from = performance.now()
  await test()
  console.log(`ok, ${name} (${((performance.now() - from) / 1000).toFixed(1)} s)`)
}
