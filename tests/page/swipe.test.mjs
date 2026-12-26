/* The swipe that closes a card, with a pretend finger */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { swipeToClose } from '../../page/js/swipe.js'

/** Just enough of a page: parents, scroll positions, and events that rise to the parent. */
class Box {
  constructor(tag, parent) {
    Object.assign(this, {
      tag,
      parentElement: parent || null,
      scrollTop: 0,
      clientHeight: 600,
      style: {},
      heard: [],
      ownerDocument: { getSelection: () => ({ isCollapsed: !Box.selecting }) }
    })
  }
  addEventListener(type, act, options) {
    this.heard.push({ type, act, first: options === true })
  }
  removeEventListener(type, act) {
    this.heard = this.heard.filter(h => h.type !== type || h.act !== act)
  }
  closest(list) {
    for (let e = this; e; e = e.parentElement) if (list.split(', ').includes(e.tag)) return e
    return null
  }
  hear(event) {
    const way = []
    for (let e = this; e; e = e.parentElement) way.push(e)
    for (const e of [...way].reverse()) for (const h of e.heard.filter(h => h.first && h.type === event.type)) h.act(event)
    if (!event.stopped) for (const e of way) for (const h of e.heard.filter(h => !h.first && h.type === event.type)) h.act(event)
    return event
  }
}
Box.selecting = false

function setup() {
  Box.selecting = false
  const card = new Box('div')
  const list = new Box('ol', card)
  const button = new Box('button', card)
  const input = new Box('input', card)
  const said = { closed: 0, pressed: 0, open: true }
  button.addEventListener('click', () => {
    said.pressed++
  })
  swipeToClose(card, {
    isOpen: () => said.open,
    close: () => {
      said.closed++
      said.open = false
    }
  })
  let now = 1000
  const send = (on, type, touches, more = {}) =>
    on.hear({
      type,
      target: on,
      timeStamp: now,
      cancelable: true,
      prevented: false,
      touches,
      changedTouches: touches,
      preventDefault() {
        this.prevented = true
      },
      stopPropagation() {
        this.stopped = true
      },
      ...more
    })
  const at = (x, y, identifier = 1) => ({ identifier, clientX: x, clientY: y })
  /** Moves a finger over some points, `ms` between them. Gives back the events. */
  const drag = (on, points, { ms = 16, lift = true, hold = 0, more } = {}) => {
    const events = [send(on, 'touchstart', [at(...points[0])])]
    for (const p of points.slice(1)) {
      now += ms
      events.push(send(on, 'touchmove', [at(...p)], more))
    }
    now += hold
    if (lift) events.push(send(on, 'touchend', [at(...points.at(-1))]))
    return events
  }
  return {
    card,
    list,
    button,
    input,
    said,
    send,
    at,
    drag,
    pass: ms => {
      now += ms
    }
  }
}
const line = (from, to, steps = 10, x = 200) => Array.from({ length: steps + 1 }, (_, i) => [x, from + ((to - from) * i) / steps])

test('the card follows the finger and closes after a long swipe', () => {
  const { card, said, drag, send, at } = setup()
  drag(card, line(100, 300), { ms: 60, lift: false })
  assert.equal(card.style.transform, 'translateY(200.0px)')
  assert.equal(card.style.transition, 'none')
  assert.equal(said.closed, 0)
  send(card, 'touchend', [at(200, 300)])
  assert.equal(said.closed, 1)
  assert.equal(card.style.transform, '')
  assert.equal(card.style.transition, '')
})

test('a short quick swipe closes, a short slow one springs back', () => {
  const quick = setup()
  quick.drag(quick.card, line(100, 160, 4))
  assert.equal(quick.said.closed, 1)
  const slow = setup()
  slow.drag(slow.card, line(100, 160, 10), { ms: 60 })
  assert.equal(slow.said.closed, 0)
  assert.equal(slow.card.style.transform, '')
  const still = setup()
  still.drag(still.card, line(100, 160, 4), { hold: 300 })
  assert.equal(still.said.closed, 0, 'quick at first, then held still')
})

test('back up again is a change of mind', () => {
  const { card, said, drag } = setup()
  drag(card, [...line(100, 350, 10), ...line(350, 280, 5)])
  assert.equal(said.closed, 0)
})

test('it never goes higher than it stands', () => {
  const { card, drag } = setup()
  drag(card, [...line(300, 340, 4), ...line(340, 200, 4)], { lift: false })
  assert.equal(card.style.transform, 'translateY(0.0px)')
})

test('scrolled content scrolls, also a list inside the card', () => {
  for (const where of ['card', 'list']) {
    const it = setup()
    it[where].scrollTop = 40
    const events = it.drag(it.list, line(100, 400))
    assert.equal(it.said.closed, 0)
    assert.ok(
      events.every(e => !e.prevented),
      'the phone keeps the gesture'
    )
    assert.equal(it.card.style.transform, undefined)
  }
})

test('up and sideways stay with the phone, for the whole touch', () => {
  const { card, said, drag } = setup()
  assert.ok(drag(card, line(400, 100)).every(e => !e.prevented))
  assert.ok(
    drag(
      card,
      Array.from({ length: 10 }, (_, i) => [100 + i * 20, 200 + i * 5])
    ).every(e => !e.prevented)
  )
  assert.ok(drag(card, [...line(300, 260, 4), ...line(260, 600, 8)]).every(e => !e.prevented))
  assert.equal(said.closed, 0)
})

test('a tap presses, also with a shaky finger', () => {
  const { button, said, drag, send } = setup()
  assert.ok(
    drag(button, [
      [200, 100],
      [201, 103],
      [200, 104]
    ]).every(e => !e.prevented)
  )
  send(button, 'click', [])
  assert.equal(said.pressed, 1)
  assert.equal(said.closed, 0)
})

test('a swipe that begins on a button does not press it, the next tap does', () => {
  const { button, said, drag, send } = setup()
  assert.ok(drag(button, line(100, 150, 10), { ms: 60 }).at(-1).prevented)
  send(button, 'click', [])
  assert.equal(said.pressed, 0)
  assert.equal(said.closed, 0)
  drag(button, [[200, 100]])
  send(button, 'click', [])
  assert.equal(said.pressed, 1)
})

test('goes on when the card is drawn again under the finger', () => {
  const { button, card, said, drag, send, at } = setup()
  drag(button, line(100, 200), { ms: 30, lift: false })
  button.parentElement = null // new content took its place: the touch stays with the old button
  send(button, 'touchmove', [at(200, 300)])
  assert.equal(card.style.transform, 'translateY(200.0px)')
  send(button, 'touchend', [at(200, 300)])
  assert.equal(said.closed, 1)
  assert.equal(button.heard.filter(h => h.type !== 'click').length, 0, 'nothing is left behind')
})

test('works when the phone has already begun to scroll', () => {
  const { card, said, drag } = setup()
  assert.ok(
    drag(card, line(100, 320), { more: { cancelable: false } })
      .slice(0, -1)
      .every(e => !e.prevented)
  )
  assert.equal(said.closed, 1)
})

test('a second finger, a call and typing leave the card alone', () => {
  const it = setup()
  it.drag(it.card, line(100, 300), { lift: false })
  it.send(it.card, 'touchstart', [it.at(200, 300), it.at(100, 100, 2)])
  assert.equal(it.card.style.transform, '')
  it.send(it.card, 'touchend', [it.at(200, 300)])
  it.drag(it.card, line(100, 300), { lift: false })
  it.send(it.card, 'touchcancel', [it.at(200, 300)])
  assert.equal(it.card.style.transform, '')
  it.drag(it.input, line(100, 400))
  Box.selecting = true
  it.drag(it.card, line(100, 400))
  it.said.open = false
  Box.selecting = false
  it.drag(it.card, line(100, 400))
  assert.equal(it.said.closed, 0)
})
