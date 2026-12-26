/* How the creatures of more.js move, where they live and what they like, in the shape that movers.js, world.js and things.js have for the others.
 * Every one has a trick that shows what its app does: the last in `tricks`. */

const { sin, cos, abs, max, min, PI } = Math
const ease = t => (t = min(1, max(0, t))) * t * (3 - 2 * t) // as in motion.js, which reads this file
const swell = (t, sharp = 5) => ease(t * sharp) * ease((1 - t) * sharp)

export const MORE_HOW = {
  beavolt: {
    bathes: true,
    kind: 'walk',
    speed: 0.55,
    fast: 1.3,
    swing: 0.55,
    waddle: 0.08,
    bob: 0.03,
    tail: 0.18,
    weight: 1.4,
    spring: 0.35,
    tall: 1.2,
    poke: 'switch',
    tricks: ['look', 'gnaw', 'tailslap', 'switch']
  },
  stackamel: {
    kind: 'walk',
    speed: 0.5,
    fast: 1.2,
    swing: 0.36,
    waddle: 0.05,
    bob: 0.03,
    nod: 0.12,
    tail: 0.4,
    weight: 2.6,
    spring: 0.2,
    tall: 1.9,
    soft: { top: 0.08 },
    poke: 'restack',
    tricks: ['look', 'chew', 'chew', 'restack']
  },
  badgeway: {
    nocturnal: true,
    kind: 'walk',
    speed: 0.5,
    fast: 1.3,
    swing: 0.5,
    waddle: 0.06,
    bob: 0.025,
    tail: 0.2,
    weight: 2.1,
    spring: 0.2,
    tall: 1,
    poke: 'burrow',
    tricks: ['look', 'scratch', 'burrow']
  },
  portcupine: {
    kind: 'walk',
    speed: 0.4,
    fast: 1,
    swing: 0.5,
    waddle: 0.07,
    bob: 0.025,
    weight: 1.5,
    spring: 0.25,
    tall: 1.3,
    soft: { quills: 0.1 },
    poke: 'lockdown',
    tricks: ['look', 'rattle', 'lockdown']
  },
  adeater: {
    kind: 'walk',
    speed: 0.55,
    fast: 1.3,
    swing: 0.42,
    waddle: 0.05,
    bob: 0.02,
    nod: 0.09,
    tail: 0.3,
    weight: 1.4,
    spring: 0.3,
    tall: 1.1,
    poke: 'slurp',
    tricks: ['snuffle', 'look', 'slurp']
  },
  meercam: {
    kind: 'walk',
    stride: 0.5,
    speed: 0.7,
    fast: 1.9,
    swing: 0.55,
    waddle: 0.11,
    bob: 0.05,
    tail: 0.3,
    weight: 0.8,
    spring: 0.45,
    tall: 1.6,
    poke: 'zoomin',
    tricks: ['patrol', 'tiptoe', 'patrol', 'zoomin']
  },
  pagolin: {
    rolls: true,
    kind: 'walk',
    speed: 0.42,
    fast: 1,
    swing: 0.5,
    waddle: 0.06,
    bob: 0.025,
    tail: 0.22,
    weight: 1.5,
    spring: 0.35,
    tall: 1,
    soft: { sheets: 0.06 },
    poke: 'ballup',
    tricks: ['look', 'leaf', 'ballup']
  },
  upossum: {
    nocturnal: true,
    kind: 'walk',
    speed: 0.65,
    fast: 1.5,
    swing: 0.6,
    waddle: 0.06,
    bob: 0.025,
    tail: 0.4,
    weight: 0.9,
    spring: 0.4,
    tall: 1.2,
    poke: 'playdead',
    tricks: ['look', 'snuffle', 'playdead']
  },
  parrompt: {
    flaps: true,
    kind: 'walk',
    stride: 0.4,
    speed: 0.5,
    fast: 1.2,
    swing: 0.6,
    waddle: 0.13,
    bob: 0.03,
    nod: 0.12,
    tail: 0.12,
    weight: 0.8,
    spring: 0.5,
    tall: 1.5,
    soft: { crest: 0.2 },
    poke: 'answer',
    tricks: ['look', 'groove', 'answer']
  },
  macursor: {
    kind: 'hop',
    stride: 0.7,
    hop: 0.22,
    speed: 0.6,
    fast: 1.4,
    tail: 0.2,
    weight: 0.9,
    spring: 0.5,
    tall: 1.3,
    poke: 'doubleclick',
    tricks: ['peer', 'look', 'doubleclick']
  },
  woolder: {
    kind: 'walk',
    speed: 0.5,
    fast: 1.3,
    swing: 0.42,
    waddle: 0.05,
    bob: 0.03,
    tail: 0.5,
    weight: 1.2,
    spring: 0.45,
    tall: 1.4,
    soft: { files: 0.25, wool: 0.05 },
    poke: 'upload',
    tricks: ['look', 'chew', 'chew', 'upload']
  },
  ferrelay: {
    kind: 'walk',
    speed: 0.95,
    fast: 2.3,
    swing: 0.6,
    waddle: 0.04,
    bob: 0.045,
    tail: 0.5,
    weight: 0.9,
    spring: 0.5,
    tall: 1,
    soft: { step2: 0.12 },
    poke: 'relay',
    tricks: ['look', 'wardance', 'relay']
  }
}

/** Seconds, for the ones that take another time than usual. */
export const MORE_LONG = {
  switch: 1.8,
  tailslap: 1.5,
  gnaw: 1.8,
  restack: 1.9,
  burrow: 2.6,
  scratch: 1.6,
  lockdown: 2.4,
  slurp: 2.6,
  snuffle: 2,
  patrol: 3,
  tiptoe: 2.2,
  zoomin: 1.8,
  ballup: 2.4,
  leaf: 1.8,
  playdead: 3.6,
  answer: 2.4,
  groove: 2.4,
  doubleclick: 1.5,
  peer: 2,
  upload: 2.2,
  wardance: 1.8,
  relay: 1.8
}

const legsIn = ({ legs, pose }, o) => {
  for (const l of legs) {
    const k = 1 - o * 0.85
    pose[l.name].size = [k, k, k]
  }
}
const knock = (t, at, wide = 0.1) => max(0, 1 - abs(t - at) / wide) // one short beat

export const MORE_TRICKS = {
  /** Lights off, lights on. */
  switch({ pose, root }, t) {
    const o = ease((t - 0.18) * 14) * ease((0.82 - t) * 14)
    pose.toggle.turn[0] += o * 1.05
    root.press += (knock(t, 0.22) + knock(t, 0.8)) * 0.07
    pose.head.turn[1] += swell(t, 5) * 0.55
    pose.tail.turn[0] += (knock(t, 0.22) + knock(t, 0.8)) * 0.12
  },
  tailslap({ pose, root }, t) {
    const b = swell(t, 6) * (0.75 + 0.25 * cos(t * PI * 6))
    pose.tail.turn[0] -= b * 1.25
    root.press += (1 - cos(t * PI * 6)) * 0.02 * swell(t)
    root.lean += b * 0.05
  },
  gnaw({ pose, root }, t) {
    const o = swell(t, 5)
    pose.head.turn[0] += o * (0.4 + sin(t * 46) * 0.09)
    root.lean += o * 0.06
  },
  /** The upper container goes up, turns once and lands. */
  restack({ pose, root }, t) {
    const air = max(0, sin(min(1, max(0, (t - 0.18) / 0.6)) * PI))
    pose.top.move[1] += air * 0.5
    pose.top.turn[1] += ease((t - 0.18) / 0.6) * PI
    root.press += knock(t, 0.12, 0.12) * 0.12 + knock(t, 0.82, 0.12) * 0.13
    pose.head.turn[0] -= air * 0.25
  },
  /** Back into the tunnel, only the pipe stays. One look, then out again. */
  burrow(mover, t) {
    const { pose, root } = mover
    const o = ease(t * 6) * ease((1 - t) * 3.2)
    pose.head.move[2] -= o * 0.62
    pose.chest.move[2] -= o * 0.42
    for (const l of mover.legs) {
      const k = 1 - o * 0.8
      pose[l.name].size = [k, k, k]
      if (l.row === 'F') pose[l.name].move[2] -= o * 0.2
    }
    root.up -= o * 0.04
    pose.head.turn[1] += swell(min(1, max(0, (t - 0.68) / 0.32)), 4) * 0.4
  },
  scratch({ pose, root }, t) {
    const o = swell(t, 5)
    pose.legFL.turn[0] += o * sin(t * 34) * 0.7
    pose.legFR.turn[0] -= o * sin(t * 34) * 0.7
    root.lean += o * 0.1
    pose.head.turn[0] += o * 0.25
  },
  rattle({ pose, root }, t) {
    const w = sin(t * 58) * swell(t, 5)
    pose.quills.turn[2] += w * 0.05
    pose.quills.size = [1 + swell(t) * 0.08, 1 + swell(t) * 0.08, 1]
    root.roll += w * 0.012
  },
  /** The gate comes down in front of it and stays shut for a moment. */
  lockdown(mover, t) {
    const { pose, root } = mover
    const fall = ease(t * 5) * ease((1 - t) * 4)
    legsIn(mover, fall * 0.8)
    root.up -= fall * 0.08
    pose.head.move[2] -= fall * 0.24
    pose.quills.turn[0] += fall * 0.85 + knock(t, 0.24, 0.06) * 0.08
    pose.quills.move[1] += fall * 0.05
    root.press += knock(t, 0.24, 0.08) * 0.1
  },
  /** Down goes the ad, and out comes the next. */
  slurp({ pose, root }, t) {
    const inside = ease((t - 0.16) * 7) * ease((0.86 - t) * 9)
    const k = max(0.02, 1 - inside)
    pose.tongue.size = [k, k, k]
    pose.head.turn[0] += knock(t, 0.12, 0.12) * 0.2 - knock(t, 0.36, 0.14) * 0.3
    root.press -= knock(t, 0.46, 0.12) * 0.1 - knock(t, 0.6, 0.1) * 0.06
  },
  snuffle({ pose, root }, t) {
    const o = swell(t, 5)
    pose.head.turn[0] += o * (0.28 + sin(t * 40) * 0.04)
    pose.head.turn[1] += o * sin(t * PI * 4) * 0.4
    root.lean += o * 0.05
  },
  /** The camera looks one way, the meerkat the other. */
  patrol({ pose }, t, side) {
    const o = swell(t, 6) * sin(t * PI * 2) * side
    pose.camera.turn[1] += o * 1.1
    pose.head.turn[1] -= o * 0.45
  },
  tiptoe({ pose, root }, t, side) {
    const o = swell(t, 5)
    root.press -= o * 0.17
    root.turn += o * sin(t * PI * 2) * 0.5 * side
    pose.armL.turn[2] -= o * 0.2
    pose.armR.turn[2] += o * 0.2
  },
  zoomin({ pose, root }, t) {
    const o = swell(t, 5)
    pose.camera.move[2] += o * 0.1
    pose.camera.size = [1, 1, 1 + o * (0.28 + 0.12 * sin(t * PI * 6))]
    pose.camera.turn[0] += o * 0.18
    root.lean += o * 0.1
  },
  /** Shut like a folder: head and tail under, paper outside. */
  ballup(mover, t) {
    const { pose, root } = mover
    const o = ease(t * 5) * ease((1 - t) * 4)
    legsIn(mover, o)
    pose.head.move[2] -= o * 0.3
    pose.head.move[1] -= o * 0.1
    pose.head.turn[0] += o * 0.9
    pose.tail.move[2] += o * 0.24
    pose.tail.turn[0] -= o * 0.55
    root.up -= o * 0.13
    root.roll += sin(t * PI * 6) * 0.07 * o
  },
  leaf({ pose, root }, t) {
    const o = swell(t, 5)
    pose.sheets.move[1] += o * (0.07 + abs(sin(t * PI * 4)) * 0.08)
    pose.sheets.turn[2] += sin(t * 30) * 0.07 * o
    pose.head.turn[1] += o * 0.6
    root.press -= o * 0.02
  },
  /** Falls over, lies still, one twitch, and up again as if nothing had been. */
  playdead({ pose, legs, root }, t, side) {
    const down = ease((t - 0.06) * 6) * ease((0.92 - t) * 9)
    root.flip += down * PI * 0.5 * side
    root.pivot = 0.36
    root.up -= down * 0.05
    for (const l of legs) pose[l.name].turn[0] += down * (l.row === 'F' ? -0.55 : 0.55) + knock(t, 0.6, 0.04) * 0.4 * down
    pose.head.turn[0] += down * 0.35
    pose.tail.turn[0] -= down * 0.7
    root.press += knock(t, 0.2, 0.06) * 0.12
  },
  /** Thinks, then talks: the bubble grows with every word. */
  answer({ pose, root }, t) {
    const words = t > 0.3 ? abs(sin((t - 0.3) * PI * 7)) * swell((t - 0.3) / 0.7, 7) : 0
    const think = swell(min(1, t / 0.32), 4)
    pose.head.turn[2] += think * 0.3
    pose.jaw.turn[0] += words * 0.6
    const k = 1 - think * 0.25 + words * 0.22
    pose.crest.size = [k, k, 1]
    pose.wingL.turn[2] += words * 0.25
    pose.wingR.turn[2] -= words * 0.25
    root.press -= words * 0.04
  },
  groove({ pose, root }, t, side) {
    const o = swell(t, 6)
    const b = abs(sin(t * PI * 6))
    root.press += o * (b * 0.13 - 0.04)
    root.roll += o * sin(t * PI * 6) * 0.1 * side
    pose.head.turn[0] += o * b * 0.35
    pose.tail.turn[0] += o * b * 0.2
  },
  /** The pointer comes over its shoulder and clicks twice. */
  doubleclick({ pose, root }, t) {
    const o = swell(t, 5)
    const click = knock(t, 0.38, 0.07) + knock(t, 0.6, 0.07)
    pose.tail.turn[2] += o * 0.3
    pose.tail.turn[0] += o * 0.35 + click * 0.3
    const k = 1 - click * 0.4 + o * 0.25
    pose.pointer.size = [k, k, 1]
    pose.head.turn[1] += o * 0.35
    root.press += click * 0.05
  },
  peer({ pose, root }, t) {
    const o = swell(t, 5)
    pose.head.turn[0] += o * 0.4
    pose.head.move[2] += o * 0.05
    pose.screen.turn[0] -= o * 0.2
    pose.screen.turn[2] += sin(t * 14) * 0.04 * o
    pose.pointer.turn[2] += sin(t * 20) * 0.2 * o
    root.lean += o * 0.05
  },
  /** The wool swells up like a cloud and the folders go up into it and come back. */
  upload({ pose, root }, t) {
    const o = swell(t, 4)
    const k = 1 + o * 0.2
    pose.wool.size = [k, k, k]
    pose.files.move[1] += sin(t * PI) * 0.34
    pose.files.turn[1] += ease(t) * PI * 2
    root.up += o * 0.07
    root.press -= o * 0.05
    pose.head.turn[0] -= o * 0.2
  },
  /** One step after the other: red, green, purple, and the plug at the end. */
  relay({ pose, root }, t) {
    for (let i = 1; i < 4; i++) {
      const b = knock(t, 0.02 + i * 0.2, 0.13)
      pose[`step${i}`].move[1] += b * 0.2
      pose[`step${i}`].size = [1 + b * 0.1, 1 + b * 0.1, 1 + b * 0.05]
    }
    pose.tail.turn[0] -= knock(t, 0.82, 0.14) * 0.5
    pose.head.turn[0] -= knock(t, 0.06, 0.12) * 0.25
    root.press += knock(t, 0.9, 0.08) * 0.05
  },
  wardance({ pose, root }, t, side) {
    const o = swell(t, 6)
    const b = abs(sin(t * PI * 4))
    root.up += o * b * 0.2
    root.turn += o * sin(t * PI * 4) * 0.55 * side
    root.roll += o * sin(t * PI * 4) * 0.12
    pose.head.turn[0] -= o * 0.2
    pose.step2.move[1] += o * b * 0.07
  }
}

/** Where they live when their app does not say otherwise: x, z and how far they stroll. Places as in world.js. */
export const MORE_HOMES = {
  stackamel: [8.6, 5.4, 1.8],
  badgeway: [4.8, 5.4, 1.4],
  portcupine: [7.8, 4.2, 1.2],
  adeater: [2.6, 6.8, 1.6],
  upossum: [5.4, 6.8, 1.6],
  beavolt: [12.0, 5.2, 1.8],
  woolder: [15.6, 4.7, 2],
  pagolin: [11.8, 3.6, 1.6],
  meercam: [16.2, 3.6, 2],
  parrompt: [34.4, 3.2, 1.6],
  macursor: [31.4, 6.6, 1.4],
  ferrelay: [35.8, 6.7, 2.4]
}

/** What they do by themselves with the things on the land (things.js). */
export const MORE_LIKES = {
  beavolt: ['sit', 'sniff'],
  stackamel: ['drink'],
  badgeway: ['nap'],
  portcupine: ['lookout'],
  adeater: ['sniff'],
  meercam: ['sit'],
  pagolin: ['sniff'],
  upossum: ['nap', 'lookout'],
  parrompt: ['read', 'shade'],
  macursor: ['lookout'],
  woolder: ['forage', 'sniff'],
  ferrelay: ['sniff', 'mail']
}
