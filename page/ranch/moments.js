/* Moments: small scenes between creatures. Each one either says something true about the server or is plain play.
 *
 * A moment: id, place, who (the cast, in order), when, says (plain words) and play.
 *   when  'play'  now and then, while its cast is well
 *         a function of the news: only while that is true. See createNews() below
 *   once  the name of something that happened: played one time for each piece of news, before anything else
 *   who   may be a function too: it gets the creatures here and the news, and gives the cast, or nothing when it cannot be
 *   mood  moods that the first one may have besides being well, for scenes about trouble
 *   says  may be a function of the cast (and the news)
 *   rare  how likely, each time a new scene may start. And never two of them within REST seconds
 *   group a big one that everything stops for: only while all apps are well, and trouble anywhere ends it
 *   leads where the view looks while they all walk along the land: gets the cast, gives x
 *   play  a generator. `s` holds the hands (herd.js, stagehands()). It gives back either seconds to wait or a function that says when to go on
 * Somebody taken away by a finger, or whose own app gets into trouble, ends the moment for all. */

import { PLAYS } from './plays.js'
import { LIVELY } from './lively.js'
import { OPEN } from './open-scenes.js'
import { GROUPS } from './group-scenes.js'

const both =
  (...tests) =>
  () =>
    tests.every(t => t())

export const MOMENTS = [
  ...GROUPS,
  /* The server ranch */
  {
    id: 'backup',
    place: 'base',
    who: ['duplikit', 'plattersnail', 'rackox', 'giragraph'],
    once: 'backup',
    says: 'A backup just finished',
    *play(s, keeper, ...others) {
      s.face(keeper, 0)
      for (const o of others) {
        s.face(o, keeper)
        s.do(o, 'nod', 0.9)
        s.toss('box', o, keeper, 0.9)
        yield 0.45
      }
      yield 0.7
      s.do(keeper, 'copyhop')
      s.show(keeper, 'shield', 2.8)
      yield 2.7
      s.sparkle(keeper)
      yield 0.8
    }
  },
  {
    id: 'rounds',
    place: 'base',
    who: ['giragraph'],
    when: 'play',
    says: 'Monitoring looks after everybody',
    *play(s, watcher) {
      for (const o of s.around(watcher, 3)) {
        yield s.to(watcher, o, 0.2)
        s.face(watcher, o)
        s.do(watcher, 'look', 1)
        yield 0.9
        s.show(watcher, o.feeling.down ? 'bang' : 'tick', 1.1)
        yield 0.8
      }
      s.do(watcher, 'flap', 1.2)
      yield 1.2
    }
  },
  {
    id: 'chase',
    place: 'base',
    who: ['rhinope', 'dashmite'],
    when: 'play',
    says: 'Rhinope would like to catch Dashmite',
    *play(s, rhino, mite) {
      yield s.to(rhino, mite, 0.7, true)
      s.do(rhino, 'snap', 0.7)
      s.show(mite, 'bang', 0.7)
      yield 0.35
      for (const [x, z] of [
        [2.6, 0.9],
        [-2.4, 1.2],
        [1.4, -1.2]
      ]) {
        s.go(mite, mite.x + x, mite.z + z, true)
        s.go(rhino, mite.x + x * 0.8, mite.z + z * 0.8, true)
        yield 1.1
        s.dust(mite)
      }
      s.do(rhino, 'yawn', 1.8)
      s.face(mite, rhino)
      s.do(mite, 'sway', 1.4)
      yield 1.6
    }
  },
  {
    id: 'warm',
    place: 'base',
    who: ['thermoose', 'duplikit'],
    when: 'play',
    says: 'Thermoose is a good stove',
    *play(s, stove, guest) {
      yield s.to(guest, stove, 0.35)
      s.face(guest, stove)
      s.face(stove, guest)
      for (let i = 0; i < 2; i++) {
        s.do(stove, 'puff', 1.4)
        yield 0.5
        s.do(guest, 'nod', 1)
        yield 1
      }
    }
  },
  {
    id: 'sprint',
    place: 'base',
    who: ['dashmite'],
    when: n => n.busy('dashmite') || 'play',
    says: 'MySpeed measures the internet',
    *play(s, mite) {
      yield s.go(mite, 1.2, 4.6)
      s.face(mite, Math.PI / 2)
      yield 0.5
      yield s.go(mite, 8, 4.6, true)
      s.dust(mite)
      yield s.go(mite, 1.6, 5, true)
      s.dust(mite)
      s.face(mite, 0)
      s.show(mite, 'tick', 1.6)
      yield 1.6
    }
  },

  /* The rose garden */
  {
    id: 'photo',
    place: 'daily',
    who: ['cameraleon', 'padillo'],
    when: n => n.busy('cameraleon') || 'play',
    says: 'Immich takes in photos',
    *play(s, camera, star) {
      yield s.to(camera, star, 1)
      s.face(camera, star)
      s.face(star, camera)
      yield 0.7
      s.do(star, 'stretch', 2)
      s.do(camera, 'focus', 1.6)
      yield 1.3
      s.sparkle(camera, 5)
      s.flash(star)
      yield 0.25
      s.toss('photo', camera, star, 0.8, 0.9)
      yield 1
      s.do(star, 'nod', 1)
      yield 1
    }
  },
  {
    id: 'coin',
    place: 'daily',
    who: ['pinchfly', 'hoardle'],
    when: 'play',
    says: 'Pinchfly lost a coin, Hoardle saw it',
    *play(s, fly, dog) {
      yield s.to(fly, dog, 0.9)
      const spot = { x: fly.x + 0.5, z: fly.z + 0.5 }
      s.toss('coin', fly, spot, 0.5, 0.6, 2.4)
      yield 0.7
      s.show(dog, 'bang', 0.7)
      yield s.go(dog, spot.x, spot.z, true)
      s.do(dog, 'shake', 1.1)
      s.face(fly, dog)
      s.do(fly, 'buzz', 1.2)
      s.show(fly, 'ask', 1.3)
      yield 1.3
      s.toss('coin', dog, fly, 0.8)
      yield 0.9
      s.do(fly, 'buzz', 0.8)
      yield 0.8
    }
  },
  {
    id: 'lesson',
    place: 'daily',
    who: ['slowtome', 'nibslug', 'padillo'],
    when: 'play',
    says: 'The wiki reads aloud',
    *play(s, book, ...pupils) {
      s.go(pupils[0], book.x - 0.9, book.z + 1.3)
      yield both(s.go(pupils[1], book.x + 0.5, book.z + 1.7), () => pupils[0].mode !== 'go')
      for (const p of pupils) s.face(p, book)
      yield 0.5
      for (let i = 0; i < 2; i++) {
        s.do(book, 'read', 2.2)
        yield 1.2
        s.do(pupils[i], 'look', 1)
        s.rise('note', book)
        yield 1.3
      }
      s.do(pupils[1], 'nod', 1)
      yield 1
    }
  },

  /* Main street */
  {
    id: 'movie',
    place: 'media',
    who: ['projelly', 'panelpede', 'vacuphant', 'orchestrich'],
    when: n => n.busy('projelly'),
    says: 'Jellyfin is playing something',
    *play(s, screen, ...crowd) {
      yield s.go(screen, 22.2, 3.6)
      s.face(screen, 0.15)
      const seats = crowd.map((o, i) => s.go(o, 21 + i * 1.25, 5.5 + (i % 2) * 0.35, true))
      yield both(...seats)
      s.face(screen, 0.15)
      for (const o of crowd) s.face(o, Math.PI + (screen.x - o.x) * -0.35)
      for (let i = 0; i < 4; i++) {
        s.do(screen, 'pulse', 1.4)
        yield 0.8
        s.do(crowd[i % 3], ['nod', 'sway', 'sway'][i % 3], 1)
        yield 0.9
      }
    }
  },
  {
    id: 'download',
    place: 'media',
    who: ['cratecrab'],
    when: n => n.busy('cratecrab'),
    says: 'qBittorrent is downloading',
    *play(s, crab) {
      s.face(crab, 0)
      for (let i = 0; i < 4; i++) {
        s.fall(i % 2 ? 'box' : 'photo', crab)
        yield 0.62
        s.dent(crab, 1.4)
        yield 0.35
      }
      s.do(crab, 'click', 1.2)
      yield 1.2
    }
  },
  {
    id: 'shrink',
    place: 'media',
    who: ['boacrush'],
    when: n => n.busy('boacrush'),
    says: 'Tdarr makes a video smaller',
    *play(s, snake) {
      s.face(snake, 0.2)
      for (let i = 0; i < 2; i++) {
        s.fall('box', snake, 2.2)
        yield 0.7
        s.dent(snake, 1.2)
        s.do(snake, 'squeeze', 1.6)
        yield 1.6
        s.toss('box', snake, { x: snake.x + 1.2, z: snake.z + 0.4 }, 0.5, 0.7, 1.4)
        yield 0.8
      }
    }
  },
  {
    id: 'request',
    place: 'media',
    who: ['pelipost', 'dishund', 'cratecrab'],
    when: n => n.busy('pelipost') || n.busy('dishund') || 'play',
    says: 'A movie request on its way',
    *play(s, post, dog, crab) {
      yield s.to(post, dog, 0.7)
      s.face(post, dog)
      s.face(dog, post)
      s.do(post, 'gulp', 1.2)
      yield 0.9
      s.toss('letter', post, dog)
      yield 0.8
      s.do(dog, 'scan', 1.8)
      yield 1.7
      yield s.to(dog, crab, 0.5, true)
      s.face(dog, crab)
      s.toss('letter', dog, crab)
      yield 0.8
      s.dent(crab, 1)
      s.do(crab, 'click', 1.1)
      s.show(crab, 'tick', 1.4)
      yield 1.4
    }
  },
  {
    id: 'song',
    place: 'media',
    who: ['orchestrich', 'vacuphant', 'truffind'],
    when: n => n.busy('orchestrich') || 'play',
    says: 'Orchestrich has a song',
    *play(s, singer, ...crowd) {
      s.face(singer, 0)
      s.do(singer, 'sway', 2)
      yield 0.4
      for (let i = 0; i < 5; i++) {
        s.rise('note', singer)
        if (i % 2) s.do(crowd[(i >> 1) & 1], 'sway', 1.2)
        if (i === 2) s.do(singer, 'shake', 1.8)
        yield 0.6
      }
      s.hop(singer, 2.6)
      for (const o of crowd) s.face(o, singer)
      yield 1.2
    }
  },
  {
    id: 'leapfrog',
    place: 'media',
    who: ['truffind', 'boacrush'],
    when: 'play',
    says: 'Leapfrog',
    *play(s, pig, snake) {
      yield s.go(pig, snake.x + 1.35, snake.z + 0.15)
      s.face(pig, snake)
      yield 0.6
      s.press(pig)
      yield 0.25
      yield s.leap(pig, snake.x - 1.3, snake.z + 0.15, 5.6)
      s.do(snake, 'taste', 1.4)
      yield 0.3
      s.face(pig, 0.3)
      s.do(pig, 'sniffout', 1.3)
      yield 1.3
    }
  },
  {
    id: 'splash',
    place: 'media',
    who: ['narwave', 'dishund'],
    when: 'play',
    says: 'Too close to the pond',
    *play(s, whale, dog) {
      yield s.go(dog, 26.4, 5.9)
      s.face(dog, whale)
      s.do(dog, 'stretch', 1.4)
      yield 1.2
      s.leap(whale, whale.x, whale.z, 4.4)
      yield 0.75
      s.splash(whale)
      s.splash(dog)
      s.startle(dog, whale)
      yield 0.9
      s.do(dog, 'shake', 1.4)
      s.do(whale, 'rings', 1.5)
      yield 1.5
    }
  },

  /* The workshop hill */
  {
    id: 'wake',
    place: 'workshop',
    who: ['roostart', 'pandafk', 'dingbat', 'anvileetle'],
    once: 'pc',
    says: 'The gaming PC just woke up',
    *play(s, rooster, panda, ...others) {
      s.face(rooster, panda)
      yield 0.4
      s.do(rooster, 'crow', 1.7)
      s.rise('note', rooster)
      yield 0.6
      s.rise('note', rooster)
      yield 0.9
      s.open(panda)
      yield 1.3
      s.do(panda, 'wave', 1.4)
      s.sparkle(panda)
      for (const o of others) {
        s.face(o, panda)
        s.hop(o, 2.4)
        yield 0.25
      }
      yield 1.2
    }
  },
  {
    id: 'errand',
    place: 'workshop',
    who: ['delegoat', 'cloakoon'],
    when: n => n.busy('delegoat'),
    says: 'Hermes is working on something',
    *play(s, goat, raccoon) {
      yield s.to(goat, raccoon, 0.8)
      s.face(goat, raccoon)
      s.face(raccoon, goat)
      s.do(goat, 'notes', 1.2)
      yield 0.8
      s.toss('letter', goat, raccoon)
      yield 0.8
      s.do(raccoon, 'search', 2.2)
      yield 1.1
      s.show(raccoon, 'ask', 1)
      yield 1.2
      s.toss('letter', raccoon, goat)
      yield 0.9
      s.do(goat, 'chew', 1.4)
      s.show(goat, 'tick', 1.4)
      yield 1.4
    }
  },
  {
    id: 'alert',
    place: 'workshop',
    who: ['dingbat'],
    once: 'trouble',
    says: 'ntfy sent you an alert',
    *play(s, bat) {
      yield s.go(bat, bat.x, 6.9, true)
      s.face(bat, 0)
      s.do(bat, 'ring')
      s.show(bat, 'bang', 2.6)
      for (let i = 0; i < 3; i++) {
        s.hop(bat, 2.6)
        yield 0.75
      }
    }
  },
  {
    id: 'statue',
    place: 'workshop',
    who: ['gawkoyle', 'dingbat'],
    when: 'play',
    says: 'Was that statue looking?',
    *play(s, statue, bat) {
      yield s.go(bat, 38.7, 3.9)
      s.face(bat, statue)
      s.do(bat, 'look', 1)
      yield 1.1
      s.face(bat, 0)
      yield 0.7
      s.do(statue, 'stare', 1.6)
      yield 1.3
      s.show(bat, 'ask', 1)
      s.face(bat, statue)
      yield 1.1
      s.do(statue, 'spread', 1.8)
      yield 0.45
      s.show(bat, 'bang', 0.9)
      s.leap(bat, bat.x - 1.3, bat.z + 0.9, 3.6)
      yield 1
      s.do(bat, 'twitch', 1)
      yield 1
    }
  },
  {
    id: 'forge',
    place: 'workshop',
    who: ['anvileetle', 'roostart'],
    when: n => n.busy('anvileetle') || 'play',
    says: 'Forgejo at work',
    *play(s, smith, rooster) {
      yield s.to(rooster, smith, 0.7)
      s.face(rooster, smith)
      for (let i = 0; i < 2; i++) {
        s.do(smith, 'hammer', 1.4)
        for (let k = 0; k < 3; k++) {
          yield 0.42
          s.sparkle(smith, 3, 0.55)
        }
      }
      s.do(rooster, 'nod', 1)
      yield 1
    }
  },
  {
    id: 'mole',
    place: 'workshop',
    who: ['molememo', 'cloakoon'],
    when: n => n.busy('molememo') || 'play',
    says: 'Note search found a note',
    *play(s, mole, raccoon) {
      s.face(raccoon, mole)
      s.do(raccoon, 'search', 2)
      yield 1
      s.do(mole, 'peek', 1.6)
      s.dust(mole)
      yield 0.6
      s.toss('letter', mole, raccoon)
      yield 0.9
      s.do(raccoon, 'look', 1)
      s.show(raccoon, 'tick', 1.2)
      yield 1.2
    }
  },

  /* Anywhere: whoever it happens to, and the friends around */
  {
    id: 'visit',
    place: null,
    mood: ['trouble'],
    who: here =>
      withFriends(
        here.find(o => o.feeling.mood === 'trouble'),
        here,
        2
      ),
    when: () => true,
    says: ([sick]) => `${sick.app || sick.name} is down, the others look what is wrong`,
    *play(s, sick, ...friends) {
      yield both(...friends.map((o, i) => s.beside(o, sick, i ? 1 : -1, 0.45)))
      for (const o of friends) {
        s.face(o, sick)
        s.do(o, 'look', 1.2)
        s.show(o, 'ask', 1.6)
      }
      yield 1.5
      s.do(sick, 'stomp', 1.1)
      s.steam(sick)
      yield 0.5
      for (const o of friends) s.leap(o, o.x + Math.sign(o.x - sick.x) * 0.45, o.z + 0.1, 2)
      yield 1.2
      for (const o of friends) {
        s.face(o, sick)
        s.do(o, 'nod', 1.2)
      }
      yield 1.3
    }
  },
  {
    id: 'better',
    place: null,
    once: 'fixed',
    who: (here, n) =>
      withFriends(
        here.find(o => o.id === n.about('fixed', here)),
        here,
        3
      ),
    says: ([one]) => `${one.app || one.name} is back`,
    *play(s, one, ...friends) {
      s.face(one, 0)
      s.do(one, 'hooray', 1.3)
      s.sparkle(one, 12)
      s.show(one, 'tick', 3)
      yield 0.8
      for (const o of friends) {
        s.face(o, one)
        s.hop(o, 2.5)
        yield 0.22
      }
      yield 0.9
      for (const o of friends) s.sparkle(o, 4)
      yield 0.8
    }
  },
  {
    id: 'full',
    place: null,
    mood: ['full'],
    who: here =>
      withFriends(
        here.find(o => o.feeling.mood === 'full'),
        here,
        1
      ),
    when: () => true,
    says: ([one]) => `${one.app || one.name} has no room left`,
    *play(s, one, friend) {
      if (friend) s.face(friend, one)
      s.face(one, 0)
      for (const side of [1, -1, 1]) {
        s.fall('box', one, 2)
        yield 0.6
        s.dent(one, 1)
        s.toss('box', one, { x: one.x + side * 1.3, z: one.z + 0.5 }, 0.35, 0.55, 2)
        yield 0.7
      }
      if (friend) s.do(friend, 'nod', 1)
      s.do(one, 'stomp', 1.1)
      yield 1.2
    }
  },

  /* The server ranch */
  {
    id: 'fan',
    place: 'base',
    mood: ['hot'],
    who: ['thermoose', 'giragraph'],
    when: (n, [moose]) => moose.feeling.mood === 'hot',
    says: 'The server is warm, Giragraph fans it',
    *play(s, moose, watcher) {
      yield s.to(watcher, moose, 0.5, true)
      s.face(watcher, moose)
      s.face(moose, 0.3)
      for (let i = 0; i < 3; i++) {
        s.do(watcher, 'flap', 1.3)
        s.breeze(watcher, moose)
        yield 0.7
        s.do(moose, 'puff', 1.1)
        yield 0.8
      }
      s.do(moose, 'nod', 1)
      yield 1
    }
  },
  {
    id: 'ads',
    place: 'base',
    who: ['rhinope'],
    when: 'play',
    says: 'AdGuard turns the ads away',
    *play(s, rhino) {
      s.face(rhino, 0.2)
      for (const side of [1, -1, 1]) {
        // the sign is up when the ad arrives, and it flies back
        const from = { x: rhino.x + side * 2.2, z: rhino.z + 0.5, top: 1.7 }
        s.do(rhino, 'halt', 1.3)
        yield 0.2
        s.toss('popup', from, rhino, 0.3, 0.5, 2)
        yield 0.45
        s.dent(rhino, 0.5)
        s.toss('popup', rhino, { ...from, x: rhino.x + side * 3, top: 0.1 }, 0.9, 0.7, 2)
        yield 0.85
      }
      s.do(rhino, 'yawn', 1.6)
      yield 1.6
    }
  },
  {
    id: 'haul',
    place: 'base',
    who: ['rackox', 'dashmite'],
    when: n => n.busy('rackox'),
    says: 'The server works hard',
    *play(s, ox, mite) {
      s.dust(ox)
      yield s.go(ox, 6.6, 3.2, true)
      s.sweat(ox)
      s.dust(ox)
      s.face(mite, ox)
      yield 0.5
      yield s.go(ox, 4.6, 3.4, true)
      s.sweat(ox)
      s.do(ox, 'shake', 1.3)
      yield 1.4
    }
  },

  /* The rose garden */
  {
    id: 'locked',
    place: 'daily',
    who: ['padillo', 'hoardle'],
    when: 'play',
    says: 'Vaultwarden lets nobody in',
    *play(s, lock, dog) {
      yield s.to(dog, lock, 0.8, true)
      s.face(dog, lock)
      s.do(dog, 'look', 1)
      yield 0.8
      s.toss('letter', dog, lock, 0.5, 0.5)
      yield 0.5
      s.show(lock, 'shield', 1.6)
      s.dent(lock, 1)
      s.sparkle(lock, 5)
      s.toss('letter', lock, dog, 0.6, 0.6)
      yield 0.6
      s.startle(dog, lock)
      yield 0.9
      s.show(dog, 'ask', 1.2)
      s.do(lock, 'nod', 1)
      yield 1.3
    }
  },
  {
    id: 'page',
    place: 'daily',
    who: ['nibslug', 'hoardle'],
    when: 'play',
    says: 'A page from the Boox',
    *play(s, slug, dog) {
      const [x, z] = [slug.x, slug.z]
      for (const [a, b] of [
        [0.55, 0.3],
        [0, 0.55],
        [-0.5, 0.2]
      ])
        yield s.go(slug, x + a, z + b, true)
      s.face(slug, dog)
      s.do(slug, 'look', 1)
      yield 0.6
      s.toss('letter', slug, dog)
      s.face(dog, slug)
      yield 0.8
      s.dent(dog, 0.7)
      s.do(dog, 'nod', 1)
      yield 1
    }
  },

  /* Main street */
  {
    id: 'skip',
    place: 'media',
    who: ['fleavision'],
    when: 'play',
    says: 'BlockTV skips the ads',
    *play(s, flea) {
      const side = flea.x > 25 ? -1 : 1
      s.face(flea, side * 1.2)
      for (let i = 0; i < 3; i++) {
        s.toss('letter', { x: flea.x + side * 1.9, z: flea.z }, { x: flea.x - side * 0.6, z: flea.z }, 0.1, 0.8, 2)
        yield 0.12
        yield s.leap(flea, flea.x + side * 0.7, flea.z, 4.2)
        yield 0.25
      }
      s.do(flea, 'shake', 1)
      yield 1
    }
  },
  {
    id: 'tidy',
    place: 'media',
    who: ['vacuphant'],
    when: n => n.busy('vacuphant') || 'play',
    says: 'Maintainerr tidies up',
    *play(s, sweeper) {
      s.face(sweeper, 0)
      for (let i = 0; i < 2; i++) {
        s.do(sweeper, 'sweep')
        yield 3.1
      }
      s.do(sweeper, 'perk', 1.2)
      s.show(sweeper, 'tick', 1.2)
      yield 1.3
    }
  },
  {
    id: 'catch',
    place: 'media',
    who: ['truffind', 'dishund'],
    when: n => n.busy('truffind') || n.busy('narwave') || 'play',
    says: 'Prowlarr finds one, Radarr takes it',
    *play(s, pig, dog) {
      yield s.to(dog, pig, 0.9)
      s.face(dog, pig)
      s.face(pig, 0.2)
      s.fall('letter', pig, 1.8)
      yield 0.35
      s.do(pig, 'sniffout', 1.1)
      yield 0.9
      s.face(pig, dog)
      s.toss('letter', pig, dog)
      yield 0.8
      s.do(dog, 'scan', 1.4)
      s.show(dog, 'tick', 1.4)
      yield 1.4
    }
  },
  {
    id: 'race',
    place: 'media',
    who: ['dishund', 'fleavision'],
    when: 'play',
    says: 'Once around the square',
    *play(s, dog, flea) {
      yield both(s.go(dog, 20.6, 3.2, true), s.go(flea, 20.6, 4.1, true))
      s.face(dog, Math.PI / 2)
      s.face(flea, Math.PI / 2)
      yield 0.5
      s.hop(flea, 1.8)
      yield 0.6
      s.dust(dog)
      s.dust(flea)
      const [a, b] = [s.go(dog, 26.4, 3.3, true), s.go(flea, 26.4, 4.2, true)]
      yield () => a() || b()
      const first = a() ? dog : flea
      s.show(first, 'tick', 2)
      s.sparkle(first, 8)
      yield both(a, b)
      s.face(dog, 0.2)
      s.face(flea, -0.2)
      s.hop(first, 2.6)
      yield 1.4
    }
  },

  /* Only at night */
  {
    id: 'stars',
    place: 'daily',
    who: ['cameraleon', 'nibslug'],
    when: n => n.night && 'play',
    says: 'Looking at the stars',
    *play(s, camera, slug) {
      yield s.to(slug, camera, 0.4)
      s.face(slug, Math.PI - 0.5)
      s.face(camera, Math.PI + 0.5)
      yield 1
      s.do(camera, 'focus', 2)
      yield 2
      s.flash(camera)
      s.do(slug, 'look', 1.4)
      yield 1.6
    }
  },
  {
    id: 'patrol',
    place: 'base',
    who: ['giragraph'],
    when: n => n.night && 'play',
    says: 'Monitoring stays awake',
    *play(s, watcher) {
      for (const [x, z] of [
        [5.6, 3.2],
        [3.2, 4.6],
        [6.4, 5.4]
      ]) {
        yield s.go(watcher, x, z)
        s.face(watcher, 0)
        s.do(watcher, 'look', 1.3)
        yield 1.2
      }
    }
  },
  {
    id: 'huddle',
    place: 'workshop',
    who: ['dingbat', 'delegoat', 'roostart'],
    when: n => n.night && 'play',
    says: 'Sleeping close together',
    *play(s, bat, goat, rooster) {
      yield both(s.beside(bat, goat, 1, 0.05), s.beside(rooster, goat, -1, 0.05))
      for (const o of [bat, goat, rooster]) {
        s.face(o, 0)
        s.do(o, 'doze', 3.6)
        s.snore(o)
        yield 0.4
      }
      yield 3.4
    }
  },

  ...PLAYS,
  ...OPEN
]

/** One and the nearest others that are well: the cast of a scene that can happen to anybody. */
function withFriends(one, here, n) {
  if (!one) return null
  const far = o => Math.hypot(o.x - one.x, o.z - one.z)
  const near = (a, b) => (b.id === 'giragraph') - (a.id === 'giragraph') || far(a) - far(b) // the one that watches comes first
  const friends = here
    .filter(o => o !== one && FREE.includes(o.feeling.mood) && o.home[2] && !o.set.swims && far(o) < 6)
    .sort(near)
    .slice(0, n)
  return friends.length ? [one, ...friends] : null
}

const FREE = ['fine', 'busy', 'resting']

/** The apps that the scenes speak of. They are said with the name of the app that the creature stands for here. */
const SPOKEN = {
  giragraph: 'Monitoring',
  dashmite: 'MySpeed',
  cameraleon: 'Immich',
  slowtome: 'The wiki',
  projelly: 'Jellyfin',
  cratecrab: 'qBittorrent',
  boacrush: 'Tdarr',
  delegoat: 'Hermes',
  dingbat: 'ntfy',
  anvileetle: 'Forgejo',
  vacuphant: 'Maintainerr',
  truffind: 'Prowlarr',
  dishund: 'Radarr',
  molememo: 'Note search',
  rhinope: 'AdGuard',
  padillo: 'Vaultwarden',
  fleavision: 'BlockTV',
  nibslug: 'the Boox',
  pandafk: 'The gaming PC'
}
export const inItsWords = (says, cast) =>
  says && cast.reduce((text, o) => (o.app && SPOKEN[o.id] ? text.replace(SPOKEN[o.id], () => o.app) : text), says)

/** What is going on right now, from the feelings of status.js and the events of eventsOf(). */
function createNews() {
  let busy = new Set()
  let fresh = [] // what happened, to whom, and when it is forgotten
  const first = (what, here) => fresh.find(e => e.what === what && (!here || !ONE_EACH.includes(what) || here.some(o => o.id === e.id)))
  return {
    night: false,
    /** Every app is fine, also the ones without a creature. */
    well: false,
    /** Is the app of this creature working hard? */
    busy: id => busy.has(id),
    /** The creature it happened to, or undefined. `here` = only among these. */
    about: (what, here) => first(what, here)?.id,
    /** The whole story: { id, to, thing }. */
    story: first,
    done(what, cast) {
      fresh.splice(fresh.indexOf(first(what, cast) || first(what)), 1)
      if (!ONE_EACH.includes(what)) fresh = fresh.filter(e => e.what !== what)
    },
    tell(report, events, now, well = true) {
      const list = [...report.values()]
      busy = new Set([...report].filter(([, r]) => r.feeling.mood === 'busy').map(([id]) => id))
      this.well = well && list.length > 0 && list.every(r => WELL.includes(r.feeling.mood))
      for (const e of events) {
        if (!ONE_EACH.includes(e.what)) fresh = fresh.filter(f => f.what !== e.what)
        fresh.push({ ...e, until: now + 600 })
      }
      fresh = fresh.filter(e => e.until >= now)
    }
  }
}
const WELL = [...FREE, 'asleep']
const ONE_EACH = ['updated', 'fixed', 'handover'] // each gets its own scene, of the others the newest counts
const REST = 10 * 60 // seconds between two rare ones

/** Picks moments and plays them, one at a time at the place that is on the screen. `herd` gives all, stagehands() and random. */
export function createDirector({ all, hands, placeOf, random, onchange, moments = MOMENTS }) {
  const news = createNews()
  const lately = []
  let now = null
  let pause = 4
  let since = REST // seconds since the last rare one
  let luck = random()

  const well = (m, o, i) => FREE.includes(o.feeling.mood) || (i === 0 && m.mood?.includes(o.feeling.mood))
  const free = (m, o, i) =>
    o && (o.mode === 'rest' || o.mode === 'go') && !o.on && o.y < 1 && well(m, o, i) && (o.opening === 1 || m.id === 'wake')
  /** Whoever takes a nap is only woken by something true. Rare ones need luck, and the big ones that all is well. */
  const allowed = (m, cast, why) =>
    why && !(why === 'play' && ((m.rare && (since < REST || luck > m.rare)) || cast.some(o => o.napTill))) && !(m.group && !news.well)
  /** The cast when it can play here and now. */
  const rawCast = (m, place) => {
    const cast =
      typeof m.who === 'function'
        ? m.who(
            all.filter(o => placeOf(o) === place),
            news
          )
        : m.who.map(id => all.find(o => o.id === id))
    return cast?.every(Boolean) ? cast : null
  }
  function castOf(m, place) {
    const cast = rawCast(m, place)
    return cast?.every((o, i) => free(m, o, i)) ? cast : null
  }
  const isTrue = (m, cast) =>
    m.once && news.about(m.once, cast) ? 'news' : m.once && !m.when ? false : m.when === 'play' ? 'play' : m.when(news, cast)
  const really = (m, cast) => {
    const why = isTrue(m, cast)
    return why && why !== 'play'
  }

  function start(m, cast) {
    now = { m, cast, script: m.play(hands, ...cast), wait: 0, test: null, left: 0 }
    for (const o of cast) {
      hands.rouse(o)
      hands.stop(o)
      o.cast = true
      o.still = false
      o.scenes++
    }
    const says = typeof m.says === 'function' ? m.says(cast, news) : inItsWords(m.says, cast)
    if (m.once && news.about(m.once, cast)) news.done(m.once, cast)
    if (m.rare) since = 0
    lately.push(m.id)
    if (lately.length > 6) lately.shift()
    onchange?.({ id: m.id, says })
  }
  function finish() {
    for (const o of now.cast) {
      o.cast = false
      o.using = null
      if (o.mode === 'rest') o.until = 0.6 + random() * 1.6
    }
    hands.sweep(now.cast)
    now = null
    luck = random()
    onchange?.(null)
    pause = (12 + random() * 10) / LIVELY
  }

  /** Somebody comes along while a scene plays. */
  hands.recruit = (test, most) => {
    const more = now ? all.filter(o => !now.cast.includes(o) && !o.napTill && free(now.m, o, 1) && test(o)).slice(0, most) : []
    for (const o of more) {
      hands.stop(o)
      o.cast = true
      o.still = false
      now.cast.push(o)
    }
    return more
  }

  return {
    news,
    /** Ends the scene that plays, for all of its cast. */
    stop() {
      if (now) finish()
    },
    /** Where to look while the cast walks along the land, or null. */
    leads: () => (now?.m.leads ? now.m.leads(now.cast) : null),
    get now() {
      return now?.m || null
    },
    get cast() {
      return now?.cast || []
    },
    /** Plays this one now, when its cast is free. `place` is where, for the ones that can be anywhere. */
    play(id, place) {
      const m = moments.find(q => q.id === id)
      const cast = m && castOf(m, m.place || place)
      if (!cast) return false
      if (now) finish()
      start(m, cast)
      return true
    },
    /** Everything that could play now, all over the field: { id, place, x, why }. `why` is 'news', 'play' or true. */
    options(places) {
      return places
        .flatMap(place =>
          moments
            .filter(m => !m.place || m.place === place)
            .map(m => {
              const cast = castOf(m, place)
              const why = cast && isTrue(m, cast)
              return allowed(m, cast, why) && { id: m.id, place, x: cast.reduce((sum, o) => sum + o.x, 0) / cast.length, why }
            })
        )
        .filter(Boolean)
    },
    /** While someone else picks the scenes (tour.js), this one only plays them. */
    led: false,
    /** `place` is the one on the screen. `quiet` = the herd rests or is calm, so nothing new starts. */
    step(dt, place, quiet) {
      since += dt
      if (now) {
        const { m, cast } = now
        if (cast.some((o, i) => o.mode === 'held' || !well(m, o, i)) || (m.group && !news.well)) return finish()
        for (const o of cast) o.still = false
        if (now.test) {
          now.left -= dt
          if (!now.test()) {
            if (now.left > 0) return
            cast.forEach(hands.stop)
          } // took too long: go on from here
          now.test = null
        } else if ((now.wait -= dt) > 0) return
        const { value, done } = now.script.next()
        if (done) return finish()
        if (typeof value === 'function') Object.assign(now, { test: value, left: 9 })
        else now.wait = value
        return
      }
      if (this.led || (pause -= dt) > 0) return
      pause = 1
      // What is really true comes before anybody's habits: they finish, and it plays a moment later
      for (const m of moments)
        if (m.when !== 'play' && (!m.place || m.place === place) && !lately.includes(m.id)) {
          const cast = rawCast(m, place)
          if (
            cast?.some(o => o.habit || o.on) &&
            cast.every((o, i) => o.opening === 1 && o.mode !== 'held' && well(m, o, i)) &&
            really(m, cast)
          )
            cast.forEach(hands.want)
        }
      const here = moments
        .filter(m => !m.extra && (!m.place || m.place === place))
        .map(m => {
          const cast = castOf(m, place)
          const why = cast && isTrue(m, cast)
          return { m, cast, why: allowed(m, cast, why) && why }
        })
        .filter(c => c.why)
      const urgent = here.find(c => c.why === 'news' && (!quiet || !c.m.group))
      if (urgent) return start(urgent.m, urgent.cast)
      if (quiet) return
      const list = here.filter(c => !lately.includes(c.m.id))
      const real = list.filter(c => c.why !== 'play') // what really happens goes before play
      const from = real.length && random() < 0.75 ? real : list
      if (!from.length) return
      const { m, cast } = from[Math.floor(random() * from.length)]
      start(m, cast)
    }
  }
}
