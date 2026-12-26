/* Scenes of plain play: they say nothing about the server. How a scene is written: see the top of moments.js. */
const both =
  (...tests) =>
  () =>
    tests.every(t => t())

export const PLAYS = [
  /* The server ranch */
  {
    id: 'bull',
    place: 'base',
    who: ['rackox', 'rhinope'],
    when: 'play',
    says: 'Rackox charges, Rhinope steps aside',
    *play(s, ox, rhino) {
      yield s.to(rhino, ox, 1.9)
      s.face(ox, rhino)
      s.face(rhino, ox)
      s.do(rhino, 'snap', 0.8)
      yield 0.8
      s.do(ox, 'paw', 1.6)
      s.dust(ox)
      yield 0.7
      s.dust(ox)
      yield 1
      const side = rhino.x > ox.x ? 1 : -1
      const charge = s.go(ox, rhino.x + side * 0.9, rhino.z, true)
      yield 0.75
      s.leap(rhino, rhino.x, rhino.z + (rhino.z > 3.5 ? -1.5 : 1.5), 2.4)
      yield charge
      s.dust(ox)
      s.face(ox, 0)
      s.show(ox, 'ask', 1.6)
      s.do(ox, 'ponder', 1.8)
      yield 0.5
      s.face(rhino, ox)
      s.do(rhino, 'circle')
      yield 1.6
    }
  },
  {
    id: 'spin',
    place: 'base',
    who: ['plattersnail', 'thermoose', 'duplikit'],
    when: 'play',
    says: 'Everybody wants to spin like Plattersnail',
    *play(s, snail, moose, keeper) {
      yield both(s.beside(keeper, snail, -1, 0.35), s.go(moose, snail.x - 3, snail.z - 0.7))
      for (const o of [moose, keeper]) s.face(o, snail)
      s.face(snail, 0.2)
      yield 0.6
      s.do(snail, 'spinup')
      yield 2
      for (const o of [moose, keeper]) {
        s.do(o, 'circle', 1.3)
        yield 0.35
      }
      yield 1.1
      for (const o of [moose, keeper]) {
        s.do(o, 'sway', 2)
        s.show(o, 'ask', 1.5)
        yield 0.2
      }
      s.do(snail, 'hide', 1.6)
      yield 1.8
    }
  },

  /* The rose garden */
  {
    id: 'bowl',
    place: 'daily',
    who: ['padillo', 'hoardle'],
    when: 'play',
    says: 'Padillo goes bowling',
    *play(s, ball, pin) {
      yield s.to(ball, pin, 2)
      s.face(ball, pin)
      s.face(pin, 0.2)
      s.do(ball, 'paw', 1)
      yield 1
      const [step, dz] = [(pin.x - ball.x) * 0.31, (pin.z - ball.z) * 0.31]
      for (let i = 0; i < 2; i++) {
        s.do(ball, 'roll', 0.62)
        yield s.leap(ball, ball.x + step, ball.z + dz, 1.5)
      }
      s.flash(pin)
      s.startle(pin, ball)
      yield 0.8
      s.face(pin, ball)
      s.do(pin, 'juggle', 1.6)
      s.show(pin, 'bang', 0.8)
      yield 1.6
      s.do(ball, 'nod', 1)
      yield 1
    }
  },
  {
    id: 'toss',
    place: 'daily',
    who: ['pinchfly', 'cameraleon'],
    when: 'play',
    says: 'Heads or tails',
    *play(s, fly, camera) {
      yield s.to(fly, camera, 0.9)
      s.face(fly, camera)
      s.face(camera, fly)
      yield 0.5
      s.do(fly, 'flip')
      s.do(camera, 'look', 1)
      yield 1.2
      s.do(camera, 'shoot')
      yield 0.15
      s.toss('coin', fly, camera, 0.3, 0.35, 2.2)
      yield 0.7
      s.show(fly, 'ask', 1.2)
      s.do(fly, 'buzz', 1.2)
      s.do(camera, 'focus', 1.3)
      yield 1.4
      s.toss('coin', camera, fly, 0.8, 0.75, 2.2)
      yield 0.8
      s.do(fly, 'nod', 0.9)
      s.sparkle(fly, 4)
      yield 1
    }
  },

  /* Main street */
  {
    id: 'shower',
    place: 'media',
    who: ['truffind', 'narwave'],
    when: 'play',
    says: 'Truffind takes a shower',
    *play(s, pig, whale) {
      yield s.go(pig, 26.7, 6.3)
      s.face(pig, whale)
      s.face(whale, pig)
      s.do(pig, 'oink')
      yield 1.5
      for (let i = 0; i < 2; i++) {
        s.do(whale, 'spout', 1.3)
        yield 0.5
        for (let n = 0; n < 5; n++) {
          s.toss('drop', whale, pig, 0.9, 0.55 + n * 0.05, 2)
          yield 0.05
        }
        yield 0.45
        s.splash(pig)
        s.hop(pig, 2.2)
        yield 1
      }
      s.do(pig, 'shake', 1.2)
      s.do(whale, 'rings', 1.4)
      yield 1.4
    }
  },
  {
    id: 'waltz',
    place: 'media',
    who: ['vacuphant', 'projelly'],
    when: 'play',
    says: 'Vacuphant and Projelly dance',
    *play(s, sweeper, jelly) {
      yield s.to(sweeper, jelly, 0.4)
      s.face(sweeper, jelly)
      s.face(jelly, sweeper)
      s.do(sweeper, 'perk', 1.2)
      yield 1.1
      for (let i = 0; i < 2; i++) {
        s.do(jelly, 'twirl')
        s.do(sweeper, i ? 'circle' : 'sway', 1.8)
        s.rise('note', jelly)
        yield 0.9
        s.rise('note', sweeper)
        yield 1.1
      }
      s.do(jelly, 'pulse', 1.4)
      s.do(sweeper, 'nod', 1)
      yield 1.3
    }
  },
  {
    id: 'mail',
    place: 'media',
    who: ['pelipost', 'panelpede'],
    when: 'play',
    says: 'A letter for Panelpede',
    *play(s, bird, bug) {
      yield s.to(bird, bug, 0.6)
      s.face(bird, bug)
      s.face(bug, bird)
      s.do(bird, 'gulp', 1.2)
      yield 0.7
      s.toss('letter', bird, bug, 0.6)
      yield 0.9
      s.do(bug, 'leafthrough', 1.8)
      yield 1.7
      s.show(bug, 'tick', 1.2)
      s.do(bug, 'nod', 1)
      s.face(bird, 0.4)
      s.do(bird, 'preen')
      yield 2.2
    }
  },
  {
    id: 'juggle',
    place: 'media',
    who: ['cratecrab', 'boacrush'],
    when: 'play',
    says: 'Boacrush drops one',
    *play(s, crab, snake) {
      yield s.to(crab, snake, 1.1)
      s.face(snake, crab)
      s.do(crab, 'juggle', 1.4)
      yield 1.5
      for (const [a, b] of [
        [crab, snake],
        [snake, crab]
      ]) {
        s.toss('box', a, b, 0.8, 0.8, 2)
        yield 0.8
        s.press(b)
        yield 0.25
      }
      const miss = { x: snake.x + (snake.x > crab.x ? 0.75 : -0.75), z: snake.z + 0.35 }
      s.toss('box', crab, miss, 1.3, 1, 2)
      s.do(snake, 'cobra', 1.6)
      yield 1.05
      s.show(snake, 'bang', 0.9)
      s.do(crab, 'click', 1.2)
      yield 1.3
    }
  },
  {
    id: 'signal',
    place: 'media',
    who: ['fleavision', 'dishund'],
    when: 'play',
    says: 'Dishund looks for a better picture',
    *play(s, tv, dog) {
      yield s.to(dog, tv, 0.6)
      s.face(tv, 0.3)
      s.face(dog, 0.3)
      s.do(tv, 'antenna', 1.8)
      s.show(tv, 'ask', 1.6)
      yield 1.7
      s.do(dog, 'tune')
      yield 1.9
      s.sparkle(tv, 6)
      s.do(tv, 'nod', 1)
      yield 0.4
      for (let i = 0; i < 3; i++) {
        s.rise('note', tv)
        yield 0.35
      }
      s.do(dog, 'stretch', 1.4)
      yield 1.3
    }
  },

  /* The workshop hill */
  {
    id: 'worm',
    place: 'workshop',
    who: ['molememo', 'roostart'],
    when: 'play',
    says: 'That was not a worm',
    *play(s, mole, rooster) {
      yield s.to(rooster, mole, 0.15)
      s.face(rooster, mole)
      s.do(mole, 'dive', 3)
      yield 0.5
      s.do(rooster, 'peck', 1.5)
      yield 1.7
      s.do(rooster, 'look', 0.7)
      yield 0.8
      s.dust(mole)
      s.do(mole, 'peek', 1.2)
      s.show(rooster, 'bang', 0.8)
      s.startle(rooster, mole)
      yield 1
      s.face(mole, rooster)
      s.do(rooster, 'crow', 1.4)
      s.show(mole, 'ask', 1.2)
      yield 1.5
    }
  },
  {
    id: 'butt',
    place: 'workshop',
    who: ['delegoat', 'gawkoyle'],
    when: 'play',
    says: 'Stone wins',
    *play(s, goat, statue) {
      yield s.to(goat, statue, 1.8)
      s.face(goat, statue)
      yield 0.4
      s.do(goat, 'rear', 1.3)
      yield 1.35
      yield s.to(goat, statue, 0.02, true)
      s.press(goat)
      s.sparkle(statue, 6, 0.4)
      s.dust(goat)
      yield 0.5
      s.show(goat, 'ask', 1.8)
      s.do(goat, 'sway', 1.8)
      yield 1.5
      s.do(statue, 'spread', 1.6)
      yield 1.7
    }
  },
  {
    id: 'seek',
    place: 'workshop',
    who: ['cloakoon', 'pandafk'],
    when: 'play',
    says: 'Hide and seek',
    *play(s, seeker, hider) {
      yield s.to(seeker, hider, 0.8)
      s.face(seeker, hider)
      s.do(hider, 'wave', 1.2)
      yield 1.1
      s.do(seeker, 'peekaboo', 3)
      const [x, z] = [hider.x, hider.z]
      yield s.go(hider, x < 36 ? x + 3 : x - 3, z > 3.5 ? z - 1.7 : z + 1.7, true)
      s.face(hider, 0)
      s.do(hider, 'open')
      yield 0.8 // dozes off: nobody looks twice at a sleeping panda
      s.do(seeker, 'search', 1.5)
      s.show(seeker, 'ask', 1.3)
      yield 1.5
      yield s.to(seeker, hider, 0.35)
      s.face(seeker, 0.4)
      s.do(seeker, 'search', 1.6)
      s.show(seeker, 'ask', 1.4)
      yield 1.6
      s.open(hider)
      s.show(seeker, 'bang', 0.8)
      s.hop(seeker, 2.2)
      yield 0.9
      s.face(seeker, hider)
      s.do(hider, 'wave', 1.4)
      yield 1.6
    }
  }
]
