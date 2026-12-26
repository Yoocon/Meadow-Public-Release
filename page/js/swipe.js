/* A swipe down closes the card, like the X does. It never presses anything.
 *
 * Only a swipe that starts while everything under the finger is scrolled to its top moves the card, so a long card still scrolls.
 * Touch events, not pointer events: on an iPhone only these can keep the page and the app around it from taking the swipe. */

const START = 5 // points until a touch is a swipe; less is a tap that shook a little
const FAR = 0.3 // this share of the card's height closes it, and never more than FAR_MOST points
const FAR_MOST = 150
const QUICK = 0.5 // or this speed at the end, in points for each thousandth of a second
const QUICK_LEAST = 24 // for a quick one: points it must have moved

export function swipeToClose(card, { isOpen, close }) {
  let touch = null // { id, x, y, on: the touched element, moving, path: the last places }
  let seen = null // an event may arrive twice: at the touched element and at the card
  let swiped = false // the click that a phone may send after a swipe is not a press

  const mine = event => [...event.changedTouches].find(t => t.identifier === touch.id)
  const atTop = el => {
    for (let e = el; e; e = e.parentElement) {
      if (e.scrollTop > 0) return false
      if (e === card) return true
    }
    return true
  }

  function start(event) {
    stop() // a second finger: not a swipe any more
    swiped = false
    if (event.touches.length > 1 || !isOpen() || event.target.closest('input, textarea, select') || !atTop(event.target)) return
    const { identifier: id, clientX: x, clientY: y } = event.changedTouches[0]
    touch = { id, x, y, on: event.target, moving: false, path: [[event.timeStamp, y]] }
    // The card is drawn again when news comes in. The touch then goes on at the old element, outside the page
    if (touch.on !== card) for (const [type, act] of LATER) touch.on.addEventListener(type, act, { passive: false })
  }

  function move(event) {
    if (!touch || event === seen) return
    seen = event
    const at = mine(event)
    if (!at) return
    const [across, down] = [at.clientX - touch.x, at.clientY - touch.y]
    if (!touch.moving) {
      if (Math.max(Math.abs(across), Math.abs(down)) < START) return
      const selecting = card.ownerDocument.getSelection?.()?.isCollapsed === false
      if (down <= Math.abs(across) || selecting) return stop() // up or sideways: the phone's own business
      touch.moving = swiped = true
      card.style.transition = 'none'
    }
    if (event.cancelable) event.preventDefault() // an iPhone may have begun to scroll: at the top that moves nothing
    touch.path = [...touch.path.filter(([time]) => event.timeStamp - time < 100), [event.timeStamp, at.clientY]]
    card.style.transform = `translateY(${Math.max(0, down).toFixed(1)}px)`
  }

  function end(event) {
    if (!touch || event === seen) return
    seen = event
    const at = mine(event)
    if (!at) return
    const { moving, y, path } = touch
    stop()
    if (!moving) return
    if (event.cancelable) event.preventDefault()
    setTimeout(() => {
      swiped = false
    }, 400)
    const down = at.clientY - y
    const [time, from] = path[0]
    const speed = (at.clientY - from) / Math.max(1, event.timeStamp - time)
    const far = down > Math.min(FAR_MOST, card.clientHeight * FAR) && speed > -0.1 // not when the finger went back up
    if (far || (down > QUICK_LEAST && speed > QUICK)) close()
  }

  /** Lets go. The card springs back by the transition in style.css, or goes on down when it is closed right after. */
  function stop() {
    if (!touch) return
    for (const [type, act] of LATER) if (touch.on !== card) touch.on.removeEventListener(type, act)
    touch = null
    card.style.transition = card.style.transform = ''
  }

  const LATER = [
    ['touchmove', move],
    ['touchend', end],
    ['touchcancel', stop]
  ]
  card.addEventListener('touchstart', start, { passive: true })
  for (const [type, act] of LATER) card.addEventListener(type, act, { passive: false })
  card.addEventListener(
    'click',
    event => {
      if (!swiped) return
      swiped = false
      event.preventDefault()
      event.stopPropagation()
    },
    true
  )
}
