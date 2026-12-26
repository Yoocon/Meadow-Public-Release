/* What the herd does with the things around it: things answer a knock (fruit falls, hay flies, bushes rustle), and creatures use them by themselves.
 * Plain numbers like herd.js. To add something: a kind of thing in KINDS, what one can do there in HABITS, and who likes it in LIKES. */
import { MORE_LIKES } from './more-moves.js'
import { LONG } from './motion.js'
import { own } from './gestures.js'

const { abs, hypot, sin, cos, min, max, sqrt, sign, floor, PI } = Math

/** `high` = somebody can stand on it. `tall` = how high a knock reaches it. `sway` = how far it leans when hit. `bounce` = how it throws back who lands on it. */
const KINDS = {
  fruitTree: { tall: 2.2, sway: 0.05 },
  tree: { tall: 2.2, sway: 0.05 },
  bush: { tall: 0.7, sway: 0.2 },
  bed: { tall: 0.5, sway: 0.22, wide: 0.5 },
  hay: { high: 0.8, sway: 0.09, bounce: 0.42 },
  crate: { high: 0.44, sway: 0.16 },
  rock: { high: 0.4, sway: 0 },
  bench: { high: 0.36, sway: 0.1 },
  trough: { tall: 0.5, sway: 0.1 },
  lampPost: { tall: 1.95, sway: 0.07 },
  signpost: { tall: 1.3, sway: 0.12 },
  mailbox: { tall: 0.85, sway: 0.14 },
  mill: { tall: 2.6, sway: 0.02 },
  woodpile: { high: 0.68, sway: 0.04 },
  boulders: { high: 0.42, sway: 0 },
  barrel: { high: 0.54, sway: 0.12 },
  milkCan: { tall: 0.6, sway: 0.16 },
  birdBath: { tall: 0.58, sway: 0.07 },
  topiary: { tall: 1.05, sway: 0.16 },
  cafeTable: { tall: 1.65, sway: 0.05 },
  sawhorse: { tall: 0.7, sway: 0.1 }
}
const HOUSE = ['barn', 'gallery', 'cinema', 'shop', 'post', 'board']
const SLOW = 1.3
const HUB = { up: 2.7, arm: 0.52, front: 0.42, speed: 0.6 } // the wheel of the mill

/** A habit: `at` which things, `how` it stands there, `says` for the caption, `only` by day or at night, `slots` how many at once, `play` a scene like in moments.js. */
export const HABITS = {
  drink: {
    at: ['trough'],
    how: 'side',
    says: 'has a drink',
    *play(s, one, t) {
      for (let i = 0; i < 3; i++) {
        s.do(one, 'sip', 1.2)
        yield 0.5
        s.ripple(t, one)
        yield 0.85
      }
      s.do(one, 'sway', 0.9)
      yield 0.9
    }
  },
  lookout: {
    at: ['crate', 'rock', 'hay', 'woodpile', 'boulders'],
    how: 'front',
    says: 'looks out over the land',
    *play(s, one, t) {
      yield s.mount(one, t)
      s.face(one, 0.5)
      s.do(one, 'look', 1.6)
      yield 1.8
      s.face(one, -0.5)
      s.do(one, 'look', 1.6)
      yield 1.8
      s.face(one, 0)
      s.own(one)
      yield 2.2
      yield s.down(one)
    }
  },
  nap: {
    at: ['hay'],
    how: 'front',
    says: 'takes a nap on the hay',
    *play(s, one, t) {
      yield s.mount(one, t)
      s.face(one, 0.4)
      yield 0.6
      for (let i = 0; i < 3; i++) {
        s.do(one, 'doze', 3.2)
        if (i) s.snore(one)
        yield 3.3
      }
      s.do(one, 'sway', 1)
      yield 1
      yield s.down(one)
    }
  },
  sit: {
    at: ['bench'],
    how: 'front',
    says: 'sits down for a while',
    *play(s, one, t) {
      yield s.mount(one, t)
      s.face(one, 0.15)
      yield 1.2
      s.do(one, 'look', 2)
      yield 2.6
      s.own(one)
      yield 3
      yield s.down(one)
    }
  },
  sniff: {
    at: ['bloom', 'bed'],
    how: 'side',
    says: 'smells the flowers',
    *play(s, one, t) {
      s.do(one, 'sip', 1.8)
      yield 0.7
      s.shake(t, 0.5)
      yield 1.4
      if (s.chance(0.35)) {
        s.do(one, 'hiccup', 0.8)
        yield 0.25
        s.hit(t, 1.5)
        yield 0.9
      } else {
        s.do(one, 'sway', 1.2)
        yield 1.3
      }
    }
  },
  forage: {
    at: ['fruitTree'],
    how: 'side',
    says: 'shakes a tree for fruit',
    *play(s, one, t) {
      for (let i = 0; i < 3 && !s.fruit(one); i++) {
        s.do(one, 'stomp', 0.6)
        yield 0.25
        s.dent(one, 1)
        s.hit(t, 2.4)
        yield 1.1
      }
      for (let i = 0; i < 2; i++) {
        const apple = s.fruit(one)
        if (!apple) break
        yield s.go(one, apple.x + (one.x < apple.x ? -1 : 1) * one.r * 0.9, apple.z)
        s.face(one, apple)
        yield 0.35
        s.do(one, 'sip', 0.9)
        yield 0.4
        s.eat(apple)
        yield 0.7
      }
      s.do(one, 'sway', 0.9)
      yield 0.9
    }
  },
  rub: {
    at: ['tree', 'fruitTree', 'signpost', 'mill'],
    how: 'side',
    says: 'scratches an itch',
    *play(s, one, t) {
      s.face(one, 0.2)
      yield 0.4
      for (let i = 0; i < 4; i++) {
        s.do(one, 'sway', 0.65)
        s.shake(t, 0.9)
        yield 0.7
      }
      s.own(one)
      yield 1.6
    }
  },
  shade: {
    at: ['tree', 'fruitTree'],
    how: 'front',
    only: 'day',
    says: 'rests in the shade',
    *play(s, one) {
      s.face(one, 0.3)
      yield 0.5
      for (let i = 0; i < 2; i++) {
        s.do(one, 'doze', 3.2)
        yield 3.3
      }
    }
  },
  warm: {
    at: ['lampPost'],
    how: 'front',
    only: 'night',
    slots: 2,
    says: 'warms up under the lamp',
    *play(s, one) {
      s.face(one, 0.2)
      yield 0.5
      s.do(one, 'sway', 1.4)
      yield 1.5
      for (let i = 0; i < 2; i++) {
        s.do(one, 'doze', 3.2)
        yield 3.3
      }
    }
  },
  ride: {
    at: ['mill'],
    how: 'front',
    says: 'rides the mill',
    *play(s, one, t) {
      s.do(one, 'sway', 0.7)
      yield 0.7
      yield s.board(one, t)
      s.face(one, 0.3)
      yield (PI * 2.2) / HUB.speed
      yield s.down(one)
      s.own(one)
      yield 1.4
    }
  },
  mail: {
    at: ['mailbox', 'post'],
    how: 'side',
    says: 'brings the mail',
    *play(s, one, t) {
      for (let i = 0; i < 2; i++) {
        s.toss('letter', one, { x: t.x, z: t.z + (t.house ? t.r * 0.9 : 0.1), top: 0.75 }, 0.45, 0.6)
        yield 0.6
        s.use(t)
        yield 0.5
      }
      s.do(one, 'look', 1.2)
      yield 1.3
    }
  },
  film: {
    at: ['cinema'],
    how: 'row',
    slots: 3,
    says: 'waits for the film to start',
    *play(s, one, t) {
      yield 0.8
      s.use(t)
      s.do(one, 'look', 1.6)
      yield 2
      s.do(one, 'sway', 1.4)
      s.rise('note', one)
      yield 1.8
      s.face(one, 0.2)
      s.own(one)
      yield 1.8
    }
  },
  read: {
    at: ['shop', 'board'],
    how: 'row',
    slots: 2,
    says: 'reads what is new',
    *play(s, one, t) {
      yield 0.6
      s.do(one, 'look', 2)
      yield 2.2
      s.use(t)
      s.do(one, 'look', 1.6)
      yield 1.8
      s.face(one, 0.2)
      s.own(one)
      yield 1.8
    }
  },
  picture: {
    at: ['gallery'],
    how: 'row',
    says: 'hangs up a new picture',
    *play(s, one, t) {
      s.face(one, 0)
      yield 0.7
      s.do(one, 'shoot')
      yield 0.3
      s.flash(one)
      yield 0.8
      s.face(one, t)
      yield 0.6
      s.toss('photo', one, { x: t.x, z: t.z + t.r * 0.8, top: 1.1 }, 0.4, 0.7)
      yield 0.7
      s.use(t)
      s.do(one, 'look', 1.6)
      yield 1.8
    }
  },
  bathe: {
    at: ['pond'],
    how: 'around',
    wet: true,
    says: 'takes a bath',
    *play(s, one, t) {
      s.do(one, 'sway', 0.7)
      yield 0.8
      yield s.leap(one, t.x + (one.x - t.x) * 0.5, t.z + (one.z - t.z) * 0.5, 3.4)
      yield () => one.mode === 'rest'
      yield 1.8
    }
  }
}

/** Who likes what. Not everybody does everything: it should tell something about them. */
export const LIKES = {
  ...MORE_LIKES,
  rackox: ['drink', 'rub'],
  thermoose: ['lookout'],
  plattersnail: ['sniff'],
  duplikit: ['sniff', 'drink'],
  rhinope: ['drink', 'nap'],
  giragraph: ['lookout', 'nap'],
  dashmite: ['ride'],
  cameraleon: ['picture'],
  padillo: ['forage', 'shade'],
  pinchfly: ['sniff'],
  hoardle: ['forage'],
  nibslug: ['sit', 'sniff'],
  projelly: ['film'],
  pelipost: ['mail'],
  dishund: ['sit', 'film'],
  truffind: ['bathe'],
  cratecrab: ['sniff'],
  vacuphant: ['film', 'sniff'],
  boacrush: ['warm', 'sniff'],
  panelpede: ['read'],
  orchestrich: ['film', 'sniff'],
  fleavision: ['shade'],
  delegoat: ['mail', 'lookout'],
  molememo: ['sniff'],
  dingbat: ['sniff'],
  cloakoon: ['read', 'warm'],
  anvileetle: ['read', 'lookout'],
  roostart: ['lookout', 'read'],
  pandafk: ['forage', 'shade']
}

/** `room` as in herd.js; its solid things may have a `kind` and a `size`, `blooms` are loose flowers. `onuse(house, how)` hears who comes to a building ('use') or crashes into it ('hit'). */
export function createThings({ room, paths, all, bits, hands, random }) {
  const roll = (a, b) => a + random() * (b - a)
  const list = room.solid.map(t => {
    const { high, tall = high || 9, ...more } = KINDS[t.kind] || {}
    const size = t.size || 1
    return { ...t, ...more, high: high && !t.loaded ? high * size : 0, tall: tall * size, house: HOUSE.includes(t.kind), last: -9 }
  })
  const pool = room.water[1] && { ...room.water[1], kind: 'pond', r: room.water[1].r }
  const more = [...(room.blooms || []).map(b => ({ ...b, kind: 'bloom', r: 0.12, sway: 0.25, last: -9 })), ...(pool ? [pool] : [])]
  const shakes = [] // what still trembles: { x, z, wide, sway, age }
  let clock = 0
  let onuse = null

  /* A knock */

  const burst = (kind, n, { x, z }, y, { out = 0.8, up = 0.8, fall = 1, size = 1, life = 1.6 }) => {
    for (let i = 0; i < n; i++) {
      const a = roll(0, PI * 2)
      bits.add(kind, x + sin(a) * 0.3, y + roll(-0.1, 0.1), z + 0.25 + cos(a) * 0.2, {
        vx: sin(a) * roll(0.3, 1) * out,
        vz: abs(cos(a)) * 0.4 * out,
        vy: roll(0.3, 1) * up,
        fall,
        spin: roll(-5, 5),
        size: roll(0.7, 1.2) * size,
        life: roll(0.7, 1) * life
      })
    }
  }
  const apples = () => bits.list.filter(b => b.kind === 'apple')
  function dropFruit(t, n) {
    for (let i = 0; i < n && apples().length < 6; i++) {
      const time = 0.55
      bits.add('apple', t.x + roll(-0.5, 0.5), 1.4, t.z + 0.4, {
        vx: roll(-0.9, 0.9),
        vz: roll(0.5, 1.5),
        fall: (2 * 1.3) / time ** 2,
        floor: 0.1,
        spin: roll(-6, 6),
        life: 45,
        whole: true
      })
    }
  }
  const ANSWERS = {
    fruitTree(t, hard) {
      burst('leaf', 4, t, 1.3, { out: 0.6, fall: 0.9 })
      dropFruit(t, hard > 3 ? 3 : 2)
    },
    tree(t, hard) {
      burst('leaf', 5 + min(4, floor(hard)), t, 1.35, { out: 0.7, fall: 0.9 })
    },
    bush(t, hard) {
      burst('leaf', 5, t, 0.4, { out: 0.9, up: 1.4, fall: 2 })
      if (random() < 0.6)
        for (let i = 0; i < (hard > 3 ? 2 : 1); i++)
          bits.add('flutter', t.x + roll(-0.2, 0.2), 0.5, t.z + 0.3, {
            vx: roll(0.25, 0.6) * (random() < 0.5 ? -1 : 1),
            vy: roll(0.45, 0.7),
            flit: 1,
            life: 3.4
          })
    },
    bed(t) {
      burst('petal', 6, t, 0.35, { out: 0.8, up: 1.3, fall: 1.6 })
    },
    bloom(t) {
      burst('petal', 4, t, 0.25, { out: 0.6, up: 1, fall: 1.4 })
    },
    hay(t, hard) {
      burst('straw', 5 + min(6, hard * 1.5), t, 0.6, { out: 1.2, up: 2, fall: 4.5, life: 1.1 })
    },
    trough(t, hard) {
      for (let i = 0; i < 6 + hard * 2; i++)
        bits.add('drop', t.x + roll(-0.4, 0.4), 0.42, t.z + 0.1, {
          vx: roll(-0.8, 0.8),
          vz: roll(0, 0.6),
          vy: roll(1, 1.6 + hard * 0.3),
          fall: 8,
          size: roll(0.8, 1.4),
          life: 0.7
        })
    },
    lampPost(t) {
      bits.sparks(t.x, 1.6, t.z, 4)
    },
    mailbox(t) {
      bits.add('letter', t.x, 0.8, t.z + 0.2, { vx: roll(-0.6, 0.6), vz: 0.7, vy: 1.6, fall: 5, spin: 4, size: 1.4, life: 1.2 })
    },
    crate(t) {
      bits.dust(t.x, t.z + 0.2, 2)
    },
    rock(t) {
      bits.sparks(t.x, 0.35, t.z + 0.2, 4)
    }
  }
  Object.assign(ANSWERS, {
    boulders: ANSWERS.rock,
    woodpile: ANSWERS.crate,
    barrel: ANSWERS.crate,
    milkCan: ANSWERS.rock,
    birdBath: ANSWERS.trough,
    topiary: ANSWERS.tree
  })
  function shake(t, hard) {
    if (!t.sway) return
    const old = shakes.findIndex(s => s.t === t)
    if (old >= 0) shakes.splice(old, 1)
    if (shakes.length > 3) shakes.shift()
    shakes.push({ t, x: t.x, z: t.z, wide: t.wide || 0.06, sway: t.sway * min(1.6, 0.4 + hard * 0.3), age: 0 })
  }
  /** Something hits it. A little later it can be hit again. */
  function hit(t, hard) {
    if (clock - t.last < 0.4) return
    t.last = clock
    shake(t, hard)
    if (t.house) onuse?.(t.kind, 'hit')
    ANSWERS[t.kind]?.(t, hard)
  }

  /* Standing on something */

  const under = one =>
    list.find(t => t.high && one.y <= t.high && one.y > t.high - 0.35 && hypot(t.x - one.x, t.z - one.z) < t.r + 0.1) || null
  const clear = (one, x, z, but) =>
    x > one.reach &&
    x < room.right - one.reach &&
    z > 0.4 + one.r &&
    z < room.depth - one.r * 0.4 &&
    ![...list, ...room.water].some(t => t !== but && hypot(t.x - x, t.z - z) < t.r + one.r * 0.86)
  /** Can it walk there from home? The answer never changes, so it is kept. */
  const known = new Map()
  function reach(one, x, z) {
    const key = `${one.id} ${x.toFixed(2)} ${z.toFixed(2)}`
    if (!known.has(key)) known.set(key, !paths.route({ x: one.home[0], z: one.home[1] }, { x, z }, one.r).jump)
    return known.get(key)
  }
  /** Where to stand at a thing, the best spot first. */
  function spotAt(one, t, how, slot = 0) {
    const gap = t.r + one.r * 0.9 + 0.06
    const near = sign(one.x - t.x) || 1
    const round = (...angles) => angles.map(a => [t.x + sin(a) * gap, t.z + cos(a) * gap])
    const row = dx => [0, 0.6, 1.2].map(back => [t.x + dx, t.z + sqrt(max(0, t.r ** 2 - dx * dx)) + one.r * 0.9 + 0.12 + back]) // a flower bed may lie in front
    const spots =
      how === 'row'
        ? row([0.55, -0.55, 1.45][slot] ?? 0)
        : how === 'around'
          ? round(near * 1.35, near * 0.9, near * 2.7, -near * 2.7, PI)
          : how === 'side'
            ? round(near * 1.35, near * 0.9, -near * 1.35, -near * 0.9, near * 0.4, -near * 0.4, 0)
            : round(near * 0.35, -near * 0.35, 0, near * 0.9, -near * 0.9)
    const good = spots.find(([x, z]) => clear(one, x, z) && reach(one, x, z))
    return good && { x: good[0], z: good[1] }
  }

  /** What only the habits can do, next to the hands of herd.js. */
  const s = {
    ...hands,
    hit,
    shake,
    do: (one, name, long) => hands.do(one, name, (long || LONG[name] || 1.4) * SLOW),
    own: one => s.do(one, own(one.set)),
    chance: k => random() < k,
    use(t) {
      if (t.house) onuse?.(t.kind, 'use')
      else shake(t, 1)
    },
    mount: (one, t) => hands.leap(one, t.x, t.z + 0.06, sqrt(2 * 13 * (t.high + 0.45)), t),
    down(one) {
      if (!one.on) return () => true
      const { on } = one
      const to = spotAt(one, on, 'front') || { x: on.x, z: on.z + 1.2 }
      return hands.leap(one, to.x, to.z, 2.2)
    },
    /** Onto the wheel, which carries it from then on. */
    board(one, t) {
      const on = { x: t.x, z: t.z + HUB.front, r: 0.4, high: HUB.up - HUB.arm, wheel: 0 }
      return hands.leap(one, on.x, on.z, 8.2, on)
    },
    ripple(t, one) {
      for (let i = 0; i < 3; i++)
        bits.add('drop', t.x + (one.x - t.x) * 0.35 + roll(-0.1, 0.1), 0.42, t.z + 0.15, {
          vx: roll(-0.4, 0.4),
          vy: roll(0.5, 1),
          fall: 6,
          size: 0.8,
          life: 0.45
        })
    },
    fruit: one =>
      apples()
        .filter(b => b.lying && hypot(b.x - one.x, b.z - one.z) < 2.6 && clear(one, b.x + (one.x < b.x ? -1 : 1) * one.r * 0.9, b.z))
        .sort((a, b) => hypot(a.x - one.x, a.z - one.z) - hypot(b.x - one.x, b.z - one.z))[0],
    eat(apple) {
      apple.life = 0
      for (let i = 0; i < 4; i++)
        bits.add('petal', apple.x, 0.12, apple.z + 0.05, { vx: roll(-0.8, 0.8), vy: roll(0.5, 1.1), fall: 5, size: 0.6, life: 0.5 })
    }
  }

  /* Habits */

  let night = false
  const users = t => all.filter(o => o.using === t)
  /** A thing for this habit that is free and not far from home. */
  function find(one, id) {
    const { at, how, slots = 1, only } = HABITS[id]
    if (!one.home[2] || one.on || one.opening < 1 || (only && (only === 'night') !== night)) return null
    const far = t => hypot(t.x - one.x, t.z - one.z)
    const near = [...list, ...more]
      .filter(
        t =>
          at.includes(t.kind) &&
          hypot(t.x - one.home[0], t.z - one.home[1]) < one.home[2] + 4.6 &&
          (!['lookout', 'nap', 'sit'].includes(id) || t.high)
      )
      .sort((a, b) => far(a) - far(b))
      .slice(0, 5)
    for (const t of near) {
      const slot = users(t).length
      const spot = slot < slots && spotAt(one, t, how, slot)
      if (spot) return { id, t, spot, time: hypot(spot.x - one.x, spot.z - one.z) / one.set.speed }
    }
    return null
  }
  /** Everything a habit does is slow and leisurely. */
  function* leisurely(play) {
    for (const value of play) yield typeof value === 'number' ? value * SLOW : value
  }
  function* script(one, { id, t, spot }) {
    one.using = t
    yield s.go(one, spot.x, spot.z)
    if (hypot(one.x - spot.x, one.z - spot.z) > 0.5) return
    s.face(one, t)
    yield 0.45
    yield* leisurely(HABITS[id].play(s, one, t))
  }
  const wants = one => (LIKES[one.id] || []).map(id => find(one, id)).filter(Boolean)
  function end(one) {
    one.habit = one.using = null
    if (one.mode === 'rest') one.until = one.wanted > 0 ? 0.1 : roll(3, 7)
  }
  /** It feels like doing something. False when there is nothing for it right now. */
  function begin(one, id) {
    if (one.wanted > 0) return false
    const options = id ? [find(one, id)].filter(Boolean) : wants(one)
    if (!options.length) return false
    const what = options[floor(random() * options.length)]
    one.habit = { id: what.id, script: script(one, what), wait: 0, test: null, left: 0 }
    return true
  }
  const calmEnough = one => ['fine', 'busy', 'resting'].includes(one.feeling.mood)
  function live(one, dt) {
    const h = one.habit
    const { wet } = HABITS[h.id]
    if (
      one.wanted > 0 ||
      one.cast ||
      one.mode === 'held' ||
      !calmEnough(one) ||
      (!wet && (one.mode === 'wade' || (one.mode === 'air' && !one.leap)))
    )
      return end(one)
    if (h.test) {
      h.left -= dt
      if (!h.test()) {
        if (h.left > 0) return
        hands.stop(one)
      }
      h.test = null
    } else if ((h.wait -= dt) > 0) return
    one.still = false
    const { value, done } = h.script.next()
    if (done) return end(one)
    if (typeof value === 'function') Object.assign(h, { test: value, left: 40 })
    else h.wait = value
  }

  /** The same habits as scenes, so the travelling view finds them too (moments.js, tour.js). */
  const turns = {}
  const moments = Object.keys(HABITS).map(id => ({
    id: `use ${id}`,
    when: 'play',
    extra: true,
    says: ([one]) => `${one.name} ${HABITS[id].says}`,
    who(here) {
      const able = here.filter(o => LIKES[o.id]?.includes(id) && !o.on && !o.habit && find(o, id)?.time < 7)
      return able.length ? [able[(turns[id] || 0) % able.length]] : null
    },
    *play(_, one) {
      turns[id] = (turns[id] || 0) + 1
      const what = find(one, id)
      if (what) yield* script(one, what)
    }
  }))

  return {
    list,
    shakes,
    moments,
    under,
    hit,
    begin,
    end,
    find,
    down: s.down,
    set night(v) {
      night = v
    },
    set onuse(f) {
      onuse = f
    },
    /** What hangs from the finger brushes against things. */
    brush(one) {
      const t = list.find(q => one.y < q.tall && hypot(q.x - one.x, q.z - one.z) < q.r + one.r * 0.6)
      if (t && t !== one.brushed) {
        const hard = hypot(one.vx, one.vz)
        if (hard > 1.2) {
          hit(t, min(5, hard * 0.7))
          one.push += min(3, hard * 0.5)
        } else return
      }
      one.brushed = t || null
    },
    /** Something heavy came down close by. */
    quake(one, far) {
      for (const t of list) if (hypot(t.x - one.x, t.z - one.z) < far) hit(t, 1.6)
    },
    /** Whoever sits on the wheel goes round with it, always upright. */
    carry(one, dt) {
      const { on } = one
      if (on?.wheel === undefined || one.mode !== 'rest') return
      on.wheel += HUB.speed * dt
      on.high = HUB.up - HUB.arm * cos(on.wheel)
      one.x = on.x + HUB.arm * sin(on.wheel)
      one.y = on.high
      one.z = on.z
      one.still = false
    },
    step(dt) {
      clock += dt
      for (let i = shakes.length - 1; i >= 0; i--) if ((shakes[i].age += dt) > 1.3) shakes.splice(i, 1)
      for (const one of all) {
        if (one.wanted > 0) one.wanted -= dt
        if (one.habit) live(one, dt)
      }
    }
  }
}
/** How far a trembling thing leans right now, for each unit of its height. */
export const leanOf = ({ sway, age }) => sway * sin(age * 21) * Math.exp(-age * 3.6)
