/* How creatures move. A few kinds of movement, shared; each creature only has settings (movers.js).
 * animate(mover, state) writes one pose. Nothing here knows about the screen, the finger or the other creatures. */
import { placeParts } from './rig.js'
import { HOSE } from './street-crew.js'
import { COPY_AT } from './ranch-crew.js'
import { MORE_TRICKS, MORE_LONG } from './more-moves.js'

const LEG = /^leg([A-Z0-9]?)([LR])$/
const { sin, cos, abs, max, min, PI } = Math
const NONE = []
const lift = v => max(0, v)
const ease = t => (t = min(1, max(0, t))) * t * (3 - 2 * t)

/** Makes a mover of a model with bones(): finds its legs and how long they are. `top` is how tall it stands. */
export function createMover(model, settings, top = 1) {
  const pose = Object.fromEntries(model.parts.map(p => [p.name, { turn: [0, 0, 0], move: [0, 0, 0], size: undefined }]))
  const rest = placeParts(model, {})
  const found = model.parts.flatMap((p, i) => {
    const m = LEG.exec(p.name)
    return m ? [{ name: p.name, row: m[1], side: m[2] === 'L' ? 1 : -1, hip: rest[i * 12 + 7], z: rest[i * 12 + 11] }] : []
  })
  const rows = [...new Set(found.map(l => l.row))].sort((a, b) => found.find(l => l.row === b).z - found.find(l => l.row === a).z)
  const legs = found.map(l => ({ ...l, beat: (rows.indexOf(l.row) % 2 ? PI : 0) + (l.side > 0 ? 0 : PI) }))
  const set = { swing: 0.5, waddle: 0, bob: 0.03, nod: 0.05, tail: 0.25, hop: 0.4, hover: 0, flap: 0.8, kick: 1, ...settings }
  const hip = legs.length ? legs.reduce((s, l) => s + l.hip, 0) / legs.length : 0.3
  return {
    model,
    set,
    pose,
    legs,
    hip,
    top,
    parts: new Float32Array(model.parts.length * 12),
    root: {},
    wave: [0, 0, 0, 0],
    squash: [1, 1, 1],
    fold: 0
  }
}

/** How far one round of steps carries it, so the feet don't slide. */
export function strideOf({ set, hip }, run) {
  if (set.stride) return set.stride * (1 + run * 0.5)
  return 4 * hip * sin(set.swing * (1 + run * 0.45)) * 1.15
}

/** How much of the speed there is at this moment of the round: a hop only goes forward in the air. */
export const paceOf = ({ set }, phase) => PACE[set.kind]?.(phase) ?? 1
const PACE = {
  hop: phase => (inHop(phase) > 0 ? 1.65 : 0),
  slither: phase => 1 + 0.7 * sin(phase),
  lurch: phase => max(0, sin(phase)) * 2.4,
  sway: phase => max(0.05, 1 + 1.1 * sin(phase * 2)), // two steps forward, half a step of doubt
  scoot: phase => max(0, sin(phase)) * 2.2
}
const inHop = phase => {
  const u = (phase / PI / 2) % 1
  return u > 0.2 && u < 0.8 ? (4 * (u - 0.2) * (0.8 - u)) / 0.36 : 0
}

const KINDS = {
  walk({ pose, legs, set, root }, { phase, go, run }) {
    const swing = set.swing * (1 + run * 0.45) * go
    for (const l of legs) {
      const p = phase + l.beat
      pose[l.name].turn[0] += sin(p) * swing
      pose[l.name].move[1] += lift(cos(p)) * 0.07 * go * (1 + run)
    }
    root.up += abs(sin(phase)) * set.bob * go * (1 + run * 1.5)
    root.roll += cos(phase) * set.waddle * go
    root.lean += run * go * 0.1
    root.sway = cos(phase) * set.waddle * 0.8 * go
  },
  hop({ pose, legs, set, root }, { phase, go, run }) {
    const u = (phase / PI / 2) % 1
    const air = inHop(phase)
    const crouch = u < 0.2 ? sin((u / 0.2) * PI) : u > 0.8 ? sin(((u - 0.8) / 0.2) * PI) : 0
    root.up += air * set.hop * (1 + run * 0.4) * go
    root.lean += (u > 0.2 && u < 0.8 ? cos(((u - 0.2) / 0.6) * PI) * -0.16 : 0) * go
    root.press += (crouch * 0.17 - air * 0.07) * go
    for (const l of legs) {
      pose[l.name].turn[0] += air * 0.7 * go
      pose[l.name].move[1] += crouch * 0.06 * go
    }
  },
  /** Flat turtle legs that row over the ground. */
  paddle({ pose, legs, set, root }, { phase, go, run }) {
    for (const l of legs) {
      const p = phase + l.beat
      pose[l.name].turn[1] += -sin(p) * set.swing * l.side * go
      pose[l.name].turn[2] += lift(cos(p)) * 0.3 * l.side * go
    }
    root.up += abs(sin(phase)) * set.bob * go
    root.roll += cos(phase) * set.waddle * go * (1 + run)
  },
  /** No back legs: it throws itself forward on its flippers. */
  lurch({ pose, legs, set, root }, { phase, go }) {
    const heave = sin(phase)
    for (const l of legs) {
      pose[l.name].turn[0] += heave * set.swing * go
      pose[l.name].turn[2] += lift(cos(phase)) * 0.3 * l.side * go
    }
    root.up += lift(heave) * 0.09 * go
    root.lean += heave * 0.16 * go
    root.press += -heave * 0.07 * go
  },
  /** A chameleon: rocks back and forth before it trusts the ground. */
  sway(mover, state) {
    KINDS.walk(mover, state)
    mover.root.lean += sin(state.phase * 2 + 0.6) * 0.05 * state.go
    mover.root.roll += sin(state.phase * 2) * 0.04 * state.go
  },
  /** The snake winds around its box and pulls it along in jerks. */
  scoot({ pose, root }, { phase, go }) {
    pose.body.turn[1] += sin(phase) * 0.35 * go
    root.press += (0.5 - sin(phase)) * 0.09 * go
    root.up += lift(sin(phase)) * 0.05 * go
    root.lean += sin(phase) * 0.06 * go
  },
  float({ pose, set, root }, { time, go }) {
    root.up += sin(time * 1.7) * 0.05 + 0.05
    root.press += sin(time * 3.4) * 0.05 * (0.4 + go * 0.6)
    root.lean += go * 0.16
    for (let i = 0; i < set.strips; i++) {
      const p = pose[`strip${i}`]
      p.turn[0] += go * 0.35 + sin(time * 3.4 - 1 + i) * 0.12
      p.turn[2] += sin(time * 2.3 + i * 1.7) * 0.1
    }
  },
  swim({ pose, set, root }, { time, go, held, air, flop = 0, lies = 0, slap = 0 }) {
    if (flop) {
      // on dry land: on its side, gasping, the tail ready to slap
      root.flip += lies
      root.pivot = 0.38
      root.press += sin(time * 11) * 0.05 * flop * (1 - air)
      root.lean += (sin(time * 19) * 0.1 - slap * 0.25) * flop
      pose.tail.turn[0] += (sin(time * 19 + 1) * 0.3 - slap * 1.3 + air * 0.9) * flop
      pose.finL.turn[2] += (sin(time * 13) * 0.45 + 0.3) * flop
      pose.finR.turn[2] -= (sin(time * 13 + 2) * 0.45 + 0.3) * flop
    }
    root.up += sin(time * 1.6) * 0.03 - set.sink * (1 - max(held, air, flop))
    root.roll += sin(time * 1.1) * 0.03
    pose.tail.turn[0] += sin(time * 4.2) * (0.1 + go * 0.25)
    pose.finL.turn[2] += sin(time * 2.1) * 0.25 - 0.1
    pose.finR.turn[2] -= sin(time * 2.1) * 0.25 - 0.1
    root.lean += sin(time * 4.2 + 1) * 0.05 * go
  },
  /** The mole goes under and its hill travels. */
  dig({ pose, root }, { phase, go }) {
    pose.body.move[1] -= go * 0.95
    pose.hill.size = [1 - go * 0.12, 1 + go * (0.35 + abs(sin(phase * 2)) * 0.35), 1 - go * 0.12]
    root.roll += sin(phase * 2) * 0.04 * go
  },
  still() {},
  crawl({ pose, legs, set, root }, { phase, go }) {
    for (const l of legs) {
      const p = phase + l.beat
      const reach = sin(p) * set.swing * go
      if (set.sideways) pose[l.name].turn[2] += reach * 0.8
      else pose[l.name].turn[1] += -reach * l.side
      pose[l.name].turn[2] += lift(cos(p)) * 0.35 * l.side * go
    }
    root.up += abs(sin(phase * 2)) * set.bob * go
    root.roll += sin(phase * 2) * set.waddle * go
    // Pages that follow each other like carriages
    for (let i = 1; i <= (set.chain || 0); i++) {
      pose[`page${i}`].turn[1] += sin(phase - i * 1.1) * 0.24 * go
      pose[`page${i}`].turn[0] += cos(phase - i * 1.1) * 0.07 * go
    }
  },
  slither({ wave, set, root }, { phase, go }) {
    wave[0] = set.sway * go
    wave[1] = set.bends
    wave[2] = phase
    wave[3] = set.reach * go
    root.press += sin(phase) * 0.05 * go
  },
  fly({ pose, set, root }, { time, fly, go, run }) {
    const beat = sin(time * set.beat)
    for (const s of [1, -1]) {
      const wing = pose[s > 0 ? 'wingL' : 'wingR']
      wing.turn[set.flapOn || 1] += s * (fly * beat * set.flap + (1 - fly) * (set.folded || 0))
    }
    root.up += fly * (sin(time * 3.1) * 0.06 - beat * 0.02)
    root.lean += fly * go * (0.25 + run * 0.2)
  }
}

/* What Vacuphant sweeps up: at which angle it lies in front of the hose, how far from its mouth, and when the mouth comes by. */
const FILMS = [
  ['filmA', -0.62, 0.02, 0.3],
  ['filmB', 0.02, 0.04, 0.44],
  ['filmC', 0.6, 0.02, 0.58]
]

/* The little things a creature does by itself. `t` runs from 0 to 1. */
const swell = (t, sharp = 5) => ease(t * sharp) * ease((1 - t) * sharp) // up, stay, down
const fade = (t, times) => sin(t * PI * 2 * times) * (1 - t)
/** Seconds, for the ones that take another time than usual. */
export const LONG = {
  ...MORE_LONG,
  copyhop: 3,
  halt: 1.5,
  sweep: 3,
  wake: 3.4,
  spinup: 2.4,
  tower: 2.6,
  circle: 1.5,
  nodoff: 3.2,
  twirl: 1.8,
  preen: 2.4,
  tune: 2,
  cobra: 2.4,
  dive: 2.6,
  peekaboo: 2.6,
  listen: 1.8,
  scribble: 2,
  boil: 2.4,
  fanfare: 2,
  ring: 1.8,
  roll: 1.1,
  shoot: 0.8,
  flip: 1.1,
  oink: 1.6
}
export const TRICKS = {
  ...MORE_TRICKS,
  snarl({ root, pose }, t) {
    const b = swell(t)
    root.lean += b * 0.28
    root.press -= b * 0.05
    if (pose.jaw) pose.jaw.turn[0] += b * 0.5
  },
  stomp({ root }, t) {
    const b = abs(sin(t * PI * 4))
    root.up += b * 0.07
    root.press += (1 - b) * 0.13
    root.roll += sin(t * PI * 4) * 0.05
  },
  ponder({ root }, t, side) {
    root.turn += sin(t * PI * 2) * 0.9 * side
    root.press += swell(t) * 0.03
  },
  hiccup({ root }, t) {
    const b = lift(sin(t * PI * 6)) * (1 - t * 0.4)
    root.up += b * 0.09
    root.press -= b * 0.09
  },
  hooray({ root }, t) {
    const b = abs(sin(t * PI * 2))
    root.up += b * 0.34
    root.press += (b < 0.25 ? 0.13 : -0.07) * swell(t, 9)
    root.turn += ease(t * 2) * PI * 2
  },
  /** Head down: to drink, to eat, to smell. */
  sip({ pose, root }, t) {
    const o = swell(t, 4)
    const b = o * (1 + sin(t * PI * 8) * 0.12)
    root.lean += b * 0.2
    if (pose.neck) pose.neck.turn[0] += b * 0.35
    if (pose.head) pose.head.turn[0] += b * 0.35
    if (pose.jaw) pose.jaw.turn[0] += o * 0.15
  },
  doze({ root }, t) {
    root.press += (1 - cos(t * PI * 4)) * 0.035
  },
  look({ pose, root }, t, side) {
    const o = swell(t) * side
    if (pose.neck) pose.neck.turn[1] += o * 0.4
    if (pose.head) pose.head.turn[1] += o * 0.5
    root.turn += o * 0.12
  },
  /** After a knock: the head goes round. */
  dizzy({ root, pose }, t, side) {
    const o = 1 - t
    root.roll += sin(t * PI * 6) * 0.2 * o * side
    root.lean += cos(t * PI * 6) * 0.12 * o
    if (pose.head) pose.head.turn[2] += sin(t * PI * 6 - 1) * 0.35 * o * side
  },
  sway({ root }, t, side) {
    root.roll += fade(t, 2) * 0.09 * side
  },
  shake({ pose, root }, t) {
    const w = fade(t, 5)
    root.roll += w * 0.08
    root.press += abs(w) * 0.05
    if (pose.head) pose.head.turn[2] -= w * 0.12
  },
  nod({ pose }, t) {
    pose.head.turn[0] += (1 - cos(t * PI * 4)) * 0.16
  },
  snap({ pose }, t) {
    pose.jaw.turn[0] += 0.55 * abs(sin(t * PI * 3))
    pose.head.turn[0] -= 0.22 * sin(t * PI)
  },
  yawn({ pose }, t) {
    const o = swell(t, 4)
    pose.jaw.turn[0] += 0.75 * o
    pose.head.turn[0] -= 0.4 * o
  },
  chew({ pose }, t) {
    pose.jaw.turn[1] += fade(t, 4) * 0.22
    pose.jaw.turn[0] += abs(sin(t * PI * 8)) * 0.12 * (1 - t)
  },
  gulp({ pose }, t) {
    const o = swell(t, 4)
    pose.head.turn[0] -= o * 0.7
    pose.jaw.turn[0] += (o + abs(sin(t * PI * 5)) * 0.3) * 0.35
    pose.jaw.size = [1 + o * 0.35, 1 + o * 0.2, 1]
  },
  twitch({ pose, root }, t) {
    const w = sin(t * 60) * (1 - t)
    pose.earL.turn[2] += w * 0.22
    pose.earR.turn[2] -= w * 0.22
    pose.bell.turn[0] += w * 0.12
    root.press += abs(w) * 0.03
  },
  click({ pose }, t) {
    const w = sin(t * PI)
    pose.clawR.turn[2] -= w * 0.5
    pose.clawR.turn[1] += abs(sin(t * PI * 4)) * 0.35 * w
    pose.clawL.turn[2] += w * 0.35
  },
  hide({ pose, root }, t) {
    const o = ease(t * 6) * ease((1 - t) * 3)
    for (const e of ['eyeL', 'eyeR']) pose[e].size = [1 - o * 0.3, 1 - o * 0.75, 1 - o * 0.3]
    root.press += o * 0.12
  },
  flap({ pose, root }, t) {
    const w = abs(sin(t * PI * 5)) * (1 - t * 0.6)
    pose.wingL.turn[2] += w * 0.9
    pose.wingR.turn[2] -= w * 0.9
    root.up += w * 0.05
  },
  buzz({ pose, root }, t) {
    const w = sin(t * 90) * sin(t * PI)
    pose.wingL.turn[2] += w * 0.4
    pose.wingR.turn[2] -= w * 0.4
    root.up += sin(t * PI) * 0.12
  },
  /** Down into the box and out again, one careful look first. */
  duck({ pose, legs, root }, t) {
    const o = ease(t * 7) * ease((1 - t) * 2.2)
    const k = 1 - o * 0.12
    pose.head.size = [k, k, k]
    pose.head.move[2] -= o * 0.42
    pose.head.move[1] -= o * 0.2
    pose.ears.turn[0] -= o * 0.5
    for (const l of legs) {
      const k = 1 - o * 0.8
      pose[l.name].size = [k, k, k]
    }
    root.up -= o * 0.16
  },
  puff({ pose, root }, t) {
    root.press += (sin(t * PI * 2) > 0 ? 1 : -1) * sin(t * PI * 2) ** 2 * 0.07
    const o = sin(t * PI)
    pose.smoke.move[1] += t * 0.5
    pose.smoke.size = [1 + o * 0.9, 1 + o * 0.9, 1 + o * 0.9]
  },
  /** Nose to the ground, left and right. */
  sniffout({ pose, root }, t, side) {
    const o = swell(t, 4)
    root.lean += o * 0.1
    pose.head.turn[0] += o * 0.3
    pose.head.turn[1] += o * sin(t * PI * 4) * 0.3 * side
    pose.snout.turn[2] += o * sin(t * 45) * 0.16
    pose.snout.size = [1, 1, 1 + o * abs(sin(t * PI * 6)) * 0.35]
  },
  toot({ pose, root }, t) {
    const back = ease(t * 2.4) * (t < 0.5 ? 1 : 0)
    const out = t >= 0.5 ? fade((t - 0.5) * 2, 1.5) + (1 - t) : 0
    pose.neck.turn[0] += -back * 0.3 + out * 0.5
    pose.crest.turn[0] += -back * 0.3 + out * 0.4
    const k = 1 - back * 0.1 + max(0, out) * 0.3
    pose.tail.size = [k, k, k]
    root.press += out * 0.09
  },
  scan({ pose, root }, t, side) {
    pose.dish.turn[1] += swell(t, 3) * sin(t * PI * 2) * 1.1 * side
    pose.head.turn[0] -= swell(t) * 0.1
    root.roll += swell(t) * 0.02
  },
  hammer({ pose, root }, t) {
    const b = abs(sin(t * PI * 3))
    pose.head.turn[0] += b * 0.55 - 0.15 * swell(t)
    root.press += (1 - b) * swell(t) * 0.07
  },
  crow({ pose, root }, t) {
    const o = swell(t, 4)
    pose.neck.turn[0] -= o * 0.35
    pose.head.turn[0] -= o * 0.3
    pose.beak.turn[0] -= o * abs(sin(t * 30)) * 0.25
    pose.wingL.turn[2] += o * (0.5 + 0.3 * sin(t * 40))
    pose.wingR.turn[2] -= o * (0.5 + 0.3 * sin(t * 40))
    root.press -= o * 0.09
  },
  squeeze({ pose, root }, t) {
    const o = abs(sin(t * PI * 2))
    root.press -= o * 0.1
    pose.body.size = [1 - o * 0.08, 1, 1 - o * 0.08]
    pose.video.size = [1 - o * 0.16, 1 + o * 0.12, 1 - o * 0.16]
  },
  taste({ pose }, t) {
    pose.tongue.size = [1, 1, 1 + abs(sin(t * PI * 3)) * 1.6]
    pose.head.turn[1] += fade(t, 1) * 0.2
  },
  /** Both lenses look somewhere else. */
  focus({ pose }, t) {
    const o = swell(t, 4)
    pose.eyeL.turn[0] += o * sin(t * 9) * 0.6
    pose.eyeL.turn[1] += o * 0.35
    pose.eyeR.turn[0] -= o * sin(t * 7 + 1) * 0.6
    pose.eyeR.turn[1] += o * 0.35
    const z = 1 + o * abs(sin(t * PI * 4)) * 0.16
    pose.eyeL.size = pose.eyeR.size = [z, 1, 1]
  },
  notes({ pose, root }, t) {
    const w = fade(t, 4)
    pose.head.turn[2] += w * 0.22
    pose.noteL.turn[2] += w * 0.7
    pose.noteR.turn[2] += w * 0.7
    root.roll -= w * 0.03
  },
  rings({ pose }, t) {
    const k = 1 + t * 1.1
    pose.rings.turn[2] += t * PI * 2
    pose.rings.size = [k, k, 1]
    pose.horn.turn[0] -= swell(t) * 0.2
  },
  pulse({ root }, t) {
    root.press += sin(t * PI * 4) * 0.16 * (1 - t)
    root.up += t < 0.5 ? sin(t * PI * 2) * 0.12 : 0
  },
  read({ pose }, t) {
    const o = swell(t, 3)
    pose.head.turn[0] += o * 0.25
    pose.head.turn[1] += sin(t * PI * 4) * 0.12 * o
    pose.book.turn[0] -= o * 0.15
    pose.book.move[1] += o * 0.05
  },
  swing({ pose }, t) {
    const a = fade(t, 2) * 0.16
    pose.body.turn[2] += a
    pose.body.move[0] += sin(a) * 0.84
  },
  stare({ pose }, t, side) {
    const o = swell(t, 9)
    pose.head.turn[1] += o * side * 0.75
    pose.head.turn[2] += o * side * 0.12
  },
  spread({ pose, root }, t) {
    const o = swell(t, 4)
    for (const [w, s] of [
      [pose.wingL, 1],
      [pose.wingR, -1]
    ]) {
      w.turn[2] += s * o * (1.75 + 0.15 * sin(t * PI * 6))
      w.turn[1] -= s * o * 0.3
      w.size = [1, 1 + o * 0.4, 1 + o * 0.2]
    }
    root.press -= o * 0.09
  },
  peek({ pose }, t, side) {
    pose.body.move[1] -= (1 - swell(t, 4)) * 0
    pose.body.turn[1] += swell(t) * side * 0.7
    pose.head.turn[0] -= swell(t) * 0.15
    pose.whiskers.turn[2] += t * 9
  },
  search({ pose, root }, t, side) {
    const o = swell(t, 4)
    pose.glass.move[0] += o * 0.12
    pose.glass.move[1] += o * 0.18
    pose.glass.turn[2] -= o * 0.25
    root.turn += o * sin(t * PI * 2) * 0.5 * side
  },
  stretch({ pose, root }, t) {
    const o = swell(t, 4)
    root.lean += o * 0.16
    pose.head.turn[0] -= o * 0.45
    if (pose.tail) pose.tail.turn[0] += o * 0.5
    root.press += o * 0.06
  },

  /* One of its own for each creature */
  paw({ pose, root }, t) {
    const o = swell(t, 5)
    pose.legFL.turn[0] += o * (sin(t * PI * 8) * 0.7 - 0.3)
    pose.head.turn[0] += o * 0.4
    root.lean += o * 0.05
  },
  boil({ pose, root }, t) {
    const o = swell(t, 4)
    pose.head.turn[0] -= o * 0.35
    pose.head.turn[2] += sin(t * 50) * 0.03 * o
    root.press += abs(sin(t * PI * 6)) * 0.05 * o
    const puff = (t * 3) % 1
    pose.smoke.move[1] += puff * 0.45 * o
    pose.smoke.size = [1 + puff * o, 1 + puff * o, 1 + puff * o]
  },
  spinup({ pose, root }, t) {
    pose.shell.turn[1] += ease(t) * PI * 6
    root.press += abs(sin(t * PI * 10)) * 0.015 * swell(t)
  },
  listen({ pose, root }, t, side) {
    const o = swell(t, 3)
    pose.ears.size = [1 + o * 0.12, 1 + o * 0.35, 1]
    pose.ears.turn[1] += fade(t, 3) * 0.3
    pose.head.turn[2] += o * 0.25 * side
    root.press -= o * 0.04
  },
  /** The copy jumps down, looks around next to it and jumps up again: one more is safe. */
  copyhop({ pose, root }, t, side) {
    const down = ease((t - 0.06) / 0.2) - ease((t - 0.72) / 0.2)
    const [x, y, z] = [side * 1.04, -COPY_AT, 0.42]
    const hop = abs(sin(min(1, max(0, (t - 0.36) / 0.26)) * PI * 2)) * 0.13
    pose.mini.move = [x * down, y * down + sin(down * PI) * 0.5 + hop, z * down]
    pose.mini.turn[1] -= side * sin(down * PI) * 0.4
    pose.head.turn[1] += down * side * 0.45
    pose.head.turn[0] += down * 0.1
    root.press += (sin(min(1, max(0, t / 0.12)) * PI) + sin(min(1, max(0, (t - 0.9) / 0.1)) * PI)) * 0.09
  },
  /** The sign lies down, then springs up in front of whatever wants to pass. */
  halt({ pose, root }, t) {
    const u = max(0, (t - 0.3) / 0.7)
    pose.crest.turn[0] -= t < 0.3 ? ease(t / 0.2) : Math.exp(-9 * u) * cos(u * 20) * ease((1 - u) * 6)
    root.lean += t < 0.3 ? -0.1 * ease(t / 0.2) : 0.13 * swell(u, 6)
    root.press += t < 0.3 ? ease(t / 0.2) * 0.1 : -0.1 * ease((1 - u) * 1.5) * (1 - ease(u * 3))
    pose.jaw.turn[0] -= 0.1 * swell(t)
  },
  /** Old films drop in front of it, the hose goes from one side to the other and takes them in, one after the other. */
  sweep({ pose, root }, t) {
    const go = (from, to) => ease((t - from) / (to - from))
    const angle = -0.75 * go(0.04, 0.18) + 1.5 * go(0.22, 0.68) - 0.75 * go(0.8, 0.96)
    pose.trunk.turn[1] += angle
    root.roll += 0.025 * sin(angle * 2)
    for (const [name, at, far, when] of FILMS) {
      const down = ease((t - (when - 0.3) * 0.4) / 0.1),
        away = ease((t - when) / 0.07),
        size = max(0.001, down * (1 - away)),
        reach = HOSE.reach + far - away * 0.1
      const p = pose[name]
      p.move = [sin(at) * reach, 0.45 * (1 - down) + 0.02, HOSE.z + cos(at) * reach]
      p.turn[1] += at + away * 2
      p.size = [size, size, size]
      // Each one gives the hose a jerk and goes down as a gulp
      const gulp = swell(min(1, max(0, (t - when - 0.03) / 0.12)), 3)
      root.press -= gulp * 0.045
      pose.earL.turn[1] -= gulp * 0.3
      pose.earR.turn[1] += gulp * 0.3
    }
  },
  /** The statue: its eyes are open, so something has changed. It looks up, listens and looks around. */
  wake({ pose }, t) {
    const o = ease((t - 0.06) / 0.07) - ease((t - 0.84) / 0.1),
      look = ease((t - 0.24) / 0.1) - 2 * ease((t - 0.44) / 0.14) + ease((t - 0.7) / 0.1)
    pose.head.turn[0] -= o * 0.1
    pose.head.turn[1] += look * 0.38
    pose.earL.turn[2] += o * 0.35
    pose.earR.turn[2] -= o * 0.35
    pose.wingL.turn[2] += o * 0.2
    pose.wingR.turn[2] -= o * 0.2
    if (pose.tail) pose.tail.turn[1] += o * 0.25 * sin(t * PI * 6)
  },
  circle({ pose, root }, t, side) {
    const o = swell(t, 5)
    root.turn += ease(t) * PI * 4 * side
    root.roll -= o * 0.12 * side
    if (pose.tail) pose.tail.turn[1] += o * 0.7 * side
    if (pose.head) pose.head.turn[1] += o * 0.55 * side
  },
  /** As tall as it can, to see everybody. */
  tower({ pose, root }, t, side) {
    const o = swell(t, 4)
    pose.neck.size = [1 - o * 0.06, 1 + o * 0.22, 1 - o * 0.06]
    pose.neck.turn[1] += o * sin(t * PI * 2) * 0.7 * side
    pose.head.turn[1] += o * sin(t * PI * 2) * 0.4 * side
    root.press -= o * 0.05
  },
  rev({ pose, legs, root }, t) {
    const o = swell(t, 4)
    for (const l of legs) pose[l.name].turn[0] += sin(t * 70 + l.beat) * 0.22 * o
    root.press += abs(sin(t * 70)) * 0.04 * o
    root.lean -= o * 0.1
    if (pose.tail) pose.tail.turn[0] -= o * 0.35
  },
  shoot({ pose }, t) {
    const o = t < 0.35 ? ease(t / 0.35) ** 3 : ease((1 - t) * 1.8)
    pose.tongue.size = [1, 1, 1 + o * 17]
    pose.head.turn[0] -= o * 0.1
    pose.jaw && (pose.jaw.turn[0] += o * 0.3)
  },
  roll({ pose, legs, root }, t, side) {
    const o = swell(t, 6)
    for (const l of legs) {
      const k = 1 - o * 0.85
      pose[l.name].size = [k, k, k]
    }
    pose.head.move[2] -= o * 0.2
    root.flip += ease(t) * PI * 2 * side
    root.pivot = 0.45
    root.up += o * 0.05
  },
  flip({ pose }, t) {
    pose.coin.move[1] += sin(t * PI) * 0.7
    pose.coin.turn[0] += ease(t) * PI * 6
  },
  juggle({ pose, root }, t) {
    const b = abs(sin(t * PI * 2))
    const load = pose.bundle || pose.crate
    load.move[1] += b * 0.5
    load.turn[1] += ease(t) * PI * 2
    root.press += (1 - b) * swell(t, 9) * 0.1
  },
  scribble({ pose, root }, t) {
    const o = swell(t, 4)
    pose.tail.turn[2] += o * sin(t * 26) * 0.35
    pose.tail.turn[0] += o * 0.5
    pose.ink.size = [1 + o * 1.4, 1, 1 + o * 1.4]
    pose.head.turn[1] += o * 0.6
    root.roll += o * sin(t * 26) * 0.03
  },
  nodoff({ pose }, t) {
    const o = t < 0.75 ? ease(t / 0.75) : 1 - ease((t - 0.75) * 9)
    pose.head.turn[0] += o * 0.6
    pose.book.turn[0] += o * 0.35
    pose.book.move[1] -= o * 0.1
  },
  twirl({ pose, root }, t, side) {
    const o = swell(t, 4)
    root.turn += ease(t) * PI * 4 * side
    root.up += o * 0.18
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2
      pose[`strip${i}`].turn[0] -= cos(a) * o * 0.55
      pose[`strip${i}`].turn[2] += sin(a) * o * 0.55
    }
  },
  preen({ pose }, t, side) {
    const o = swell(t, 4)
    pose.neck.turn[1] += o * 1.5 * side
    pose.neck.turn[0] += o * 0.45
    pose.head.turn[0] += o * (0.3 + sin(t * 40) * 0.12)
    pose[side > 0 ? 'wingL' : 'wingR'].turn[2] += o * 0.5 * side
  },
  spout({ pose, root }, t) {
    const o = swell(t, 4)
    root.up += o * 0.16
    root.lean -= o * 0.22
    pose.tail.turn[0] -= o * 0.5
    pose.finL.turn[2] += o * 0.5
    pose.finR.turn[2] -= o * 0.5
  },
  tune({ pose }, t) {
    pose.dish.turn[1] += ease(t) * PI * 4
    pose.head.turn[2] += swell(t) * 0.2
  },
  oink({ pose, root }, t) {
    const o = abs(sin(t * PI * 3))
    pose.head.turn[0] -= swell(t, 4) * 0.35
    pose.snout.size = [1 + o * 0.12, 1 + o * 0.12, 1 + o * 0.3]
    root.press += o * 0.05
  },
  perk({ pose, root }, t) {
    const o = swell(t, 4)
    pose.earL.turn[1] -= o * 0.25 + fade(t, 3) * 0.5
    pose.earR.turn[1] += o * 0.25 + fade(t, 3) * 0.5
    pose.trunk.turn[0] -= o * (0.75 + sin(t * 24) * 0.12)
    root.press -= o * 0.06
  },
  cobra({ pose }, t) {
    const o = swell(t, 4)
    pose.head.move[1] += o * 0.22
    pose.head.turn[1] += sin(t * PI * 4) * 0.5 * o
    pose.head.move[0] += sin(t * PI * 4) * 0.14 * o
  },
  leafthrough({ pose, root }, t) {
    for (let i = 1; i < 4; i++) {
      const o = swell(min(1, max(0, t * 1.6 - i * 0.18)), 4)
      pose[`page${i}`].move[1] += o * 0.16
      pose[`page${i}`].turn[2] += o * 0.25
    }
    root.press -= swell(t) * 0.02
  },
  fanfare({ pose, root }, t) {
    const o = swell(t, 5)
    const b = o * abs(sin(t * PI * 3))
    pose.neck.turn[0] -= o * 0.2
    pose.head.turn[0] -= o * 0.25
    pose.tail.turn[0] += o * 0.25
    pose.tail.size = [1 + b * 0.25, 1 + b * 0.25, 1 + b * 0.12]
    root.lean += o * 0.1
    root.press += b * 0.06
  },
  antenna({ pose, root }, t) {
    const w = sin(t * 55) * swell(t, 5)
    pose.feelerL.turn[2] += w * 0.3 + swell(t) * 0.4
    pose.feelerR.turn[2] -= w * 0.3 + swell(t) * 0.4
    root.sway += w * 0.02
    root.roll += w * 0.02
  },
  rear({ pose, root }, t) {
    const o = swell(t, 4)
    root.lean -= o * 0.5
    root.up += o * 0.1
    pose.legFL.turn[0] -= o * (0.8 + sin(t * 24) * 0.4)
    pose.legFR.turn[0] -= o * (0.8 - sin(t * 24) * 0.4)
    pose.head.turn[0] += o * 0.35
  },
  dive({ pose }, t) {
    const o = swell(t, 4)
    for (const n of ['body', 'handL', 'handR']) pose[n].move[1] -= o * 0.9
    pose.hill.size = [1 + sin(t * PI) * 0.12, 1 + abs(sin(t * 20)) * 0.1, 1 + sin(t * PI) * 0.12]
  },
  /** The alarm: the bell swings for all it is worth. */
  ring({ pose, root }, t) {
    const o = swell(t, 7)
    const w = sin(t * PI * 10) * o
    pose.bell.turn[2] += w * 0.8
    pose.bell.move[2] += o * 0.06
    pose.wingL.turn[2] += o * (0.5 + abs(w) * 0.3)
    pose.wingR.turn[2] -= o * (0.5 + abs(w) * 0.3)
    root.roll -= w * 0.06
    root.press -= o * 0.06
  },
  peekaboo({ pose, root }, t, side) {
    const o = swell(min(1, t * 1.6), 4)
    pose.head.move[1] -= o * 0.36
    root.press += o * 0.12
    pose.head.turn[1] += swell(max(0, t * 1.8 - 0.8), 4) * 0.7 * side
  },
  clang({ pose, root }, t) {
    const b = abs(sin(t * PI * 3)) * (1 - t * 0.6)
    pose.anvil.move[1] += b * 0.32
    pose.anvil.turn[2] += fade(t, 2) * 0.25
    root.press += (1 - b) * swell(t, 9) * 0.12
  },
  peck({ pose, root }, t) {
    const b = abs(sin(t * PI * 3)) * swell(t, 7)
    pose.neck.turn[0] += b * 1.25
    pose.head.turn[0] += b * 0.35
    root.lean += b * 0.22
    pose.tail.turn[0] += b * 0.3
  },
  /** Both thumbs on the buttons. */
  mash({ pose, root }, t, side) {
    const o = swell(t, 5)
    pose.pad.turn[2] += o * sin(t * PI * 4) * 0.35 * side
    pose.pad.move[1] += o * (0.06 + abs(sin(t * 40)) * 0.02)
    pose.armL.turn[0] -= o * (0.12 + sin(t * 40) * 0.08)
    pose.armR.turn[0] -= o * (0.12 - sin(t * 40) * 0.08)
    pose.head.turn[0] += o * 0.15
    root.roll += o * sin(t * PI * 4) * 0.08 * side
  },
  wave({ pose, root }, t) {
    const o = swell(t, 4)
    pose.armL.turn[0] += o * 0.9
    pose.armL.turn[2] += o * (2.8 + sin(t * 22) * 0.3)
    pose.armL.move[0] += o * 0.06
    pose.head.turn[2] -= o * 0.12
    root.press -= o * 0.04
  }
}

/** state: { turn, phase, go, run, fly, time, held, air, press, swing, tumble, up, open, trick, trickAt, side } */
export function animate(mover, state) {
  const { pose, legs, set, root, wave, squash, model } = mover
  for (const name in pose) {
    const p = pose[name]
    p.turn.fill(0)
    p.move.fill(0)
    p.size = undefined
  }
  Object.assign(root, {
    turn: state.turn,
    lean: 0,
    roll: 0,
    up: state.up,
    press: state.press,
    sway: 0,
    flip: state.swing + state.tumble,
    pivot: state.tumble ? set.tall * 0.5 : set.tall
  })
  wave.fill(0)
  KINDS[set.kind](mover, state)
  if (set.wings) KINDS.fly(mover, state)

  // Head and tail balance the body
  const { go, phase, time, held, air } = state
  if (pose.head) {
    pose.head.turn[0] += sin(phase * 2) * set.nod * go
    pose.head.turn[2] -= root.roll * 0.6 * go
  }
  if (pose.tail) pose.tail.turn[1] += (sin(phase) * go + sin(time * 9) * (held + air) * 0.8) * set.tail

  // Eyes on stalks sink when they shut
  if (state.shut && set.stalks) for (const e of ['eyeL', 'eyeR']) pose[e].size = [1, 0.6, 1]

  // Soft parts lag behind: a crest, a leaf, a bundle
  for (const name in set.soft) {
    const much = set.soft[name]
    pose[name].turn[0] += (sin(phase * 2 - 0.9) * go * 0.5 - state.press * 2.2) * much
    pose[name].turn[2] += (sin(phase - 0.9) * go * 0.6 - state.swing * 0.8) * much
  }

  if (state.wade) {
    root.up -= state.wade * min(0.42, set.tall * 0.34)
    root.roll += sin(time * 17) * 0.08 * state.wade
  } // up to the belly in the water
  feel(mover, state)
  if (state.tilt) ((root.flip += state.tilt), (root.pivot = 0)) // sits on a pile that leans
  if (state.nap) curlUp(mover, state)

  // Nothing to stand on: the legs dangle and kick
  const loose = max(held, air)
  if (loose)
    for (const l of legs) {
      pose[l.name].turn[0] += loose * (0.25 + sin(time * 11 + l.beat) * 0.4) * set.kick
      pose[l.name].turn[2] += loose * l.side * 0.18 * set.kick
    }
  if (loose && pose.jaw) pose.jaw.turn[0] += loose * 0.35
  if (state.trick) TRICKS[state.trick](mover, state.trickAt, state.side)
  // A copy does whatever its creature does
  for (const [from, to, size] of set.copies || NONE) {
    const [a, b] = [pose[from], pose[to]]
    b.size = a.size
    for (let d = 0; d < 3; d++) {
      b.turn[d] += a.turn[d]
      b.move[d] += a.move[d] * size
    }
  }
  if (set.kind === 'dig' && loose) pose.hill.size = [1 - loose * 0.35, 1 - loose * 0.2, 1 - loose * 0.35]
  if (set.open) opening(mover, state.open, state.time)

  // It always breathes, and the tail is never quite still
  const calm = (1 - go) * (1 - loose)
  root.press += sin(state.breath || 0) * 0.014 * calm
  if (pose.tail) pose.tail.turn[1] += sin((state.breath || 0) * 0.7) * 0.22 * set.tail * calm

  // Face and belly are one: the body does what a head would do
  if (set.oneBody) {
    root.lean += pose.head.turn[0] * 0.45
    root.roll += pose.head.turn[2] * 0.45
    root.turn += pose.head.turn[1] * 0.45
  }
  root.turn += root.sway
  squash[1] = max(0.45, 1 - root.press)
  squash[0] = squash[2] = 1 + root.press * 0.55 + state.heavy * 0.14
  placeParts(model, pose, mover.parts)
  return mover
}

/** How a mood sits in the body. All values run from 0 to 1 and fade in and out by themselves. */
function feel({ pose, root }, { angry, tired, puzzled, sad, go, phase }) {
  const head = pose.head
  if (angry) {
    // head down, hard steps
    root.lean += angry * 0.09
    if (head) head.turn[0] += angry * 0.14
    root.press += angry * go * lift(cos(phase * 2)) * 0.09
    root.roll += angry * sin(phase) * go * 0.05
  }
  if (tired) {
    root.press += tired * 0.11
    if (head) {
      head.turn[0] += tired * 0.3
      head.turn[2] += tired * 0.1
    }
    if (pose.neck) pose.neck.turn[0] += tired * 0.25
  }
  if (puzzled && head) head.turn[2] += puzzled * 0.3
  if (sad) {
    if (head) head.turn[0] += sad * 0.24
    if (pose.tail) pose.tail.turn[0] -= sad * 0.3
    root.press += sad * 0.05
  }
}

/** A nap: flat on the ground, legs in, head to the side and tail around. Not like one that is turned off, which stands there faded with its head down. */
function curlUp({ pose, legs, set, root, hip }, { nap, breath = 0 }) {
  for (const l of legs) {
    const k = 1 - nap * 0.82
    pose[l.name].size = [k, k, k]
  }
  if (legs.length) root.up -= nap * (set.settle ?? hip * 0.8)
  if (pose.neck) {
    pose.neck.turn[0] += nap * 0.65
    pose.neck.turn[1] += nap * 0.5
  }
  if (pose.head) {
    pose.head.turn[0] += nap * 0.3
    pose.head.turn[1] += nap * (pose.neck ? 0.35 : 0.6)
    pose.head.turn[2] += nap * 0.25
  }
  if (pose.tail) pose.tail.turn[1] += nap * 0.8
  for (const name in set.naps)
    set.naps[name].forEach((v, d) => {
      pose[name].turn[d] += nap * v
    }) // what it holds or wears is put down
  if (set.kind === 'dig') pose.body.move[1] -= nap * 0.22
  root.roll += nap * 0.07
  root.press += nap * ((legs.length ? 0.09 : 0.19) + sin(breath * 0.55) * 0.03)
}

/** Pandafk: away from the keyboard it sits there with its head down, the lamps on its headset dark and the pad in its lap. */
function opening(mover, open, time) {
  const { pose, root } = mover
  const away = 1 - ease(open)
  mover.fold = away
  if (!away) return
  root.lean += away * 0.1
  root.press += away * (0.07 + sin(time * 1.4) * 0.015)
  root.up += open > 0 ? sin(open * PI) * 0.1 : 0
  pose.head.turn[0] += away * 0.5
  pose.head.turn[2] += away * 0.2
  pose.head.move[1] -= away * 0.1
  pose.head.move[2] += away * 0.06
  pose.pad.move[1] -= away * 0.17
  pose.pad.move[2] += away * 0.03
  for (const [side, s] of [
    ['L', 1],
    ['R', -1]
  ]) {
    pose[`arm${side}`].turn[0] += away * 0.45
    pose[`leg${side}`].turn[1] += away * 0.3 * s
  }
}
