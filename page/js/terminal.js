/* The terminal tab. On a phone it is a door: the terminal is a page of its own, with the login of the server every time.
 * On a big screen that page opens here, in a frame beside the map. This page never holds a password and never types a command. */
import { make, says } from './dom.js'
import { icon } from './icons.js'
import { webAddress } from './state.js'

/** What the tab shows while no terminal is open. */
export function doorway(root, text, button = null) {
  const door = make(
    'div',
    { id: 'door', className: 'window', innerHTML: icon('terminal', 60) },
    make('h2', { textContent: 'Terminal' }),
    says(text),
    button
  )
  root.replaceChildren(make('span'), door, make('span'))
}

/** `beside()` says whether the map stays in view, `onLeave` hears that a terminal in the frame was closed. */
export function mountTerminal(root, source, { beside, onLeave }) {
  let frame = null

  function refresh() {
    if (frame) return // never takes a running terminal away
    const address = webAddress(source.terminal)
    if (!address) return doorway(root, 'It is off, or this page did not come over https. The readme says how to turn it on.')
    const button = make('a', { className: 'key go', href: address, textContent: 'Open the terminal' })
    doorway(root, 'This opens the server itself. It asks for your login on the server every time, not for the hub password.', button)
  }

  function enter() {
    const address = beside() && webAddress(source.terminal)
    if (!address || frame) return
    frame = make('iframe', { title: 'Terminal of the server', allow: 'clipboard-read; clipboard-write', src: address })
    frame.addEventListener('load', () => frame?.focus())
    root.replaceChildren(frame)
  }

  window.addEventListener('message', event => {
    if (!frame || event.source !== frame.contentWindow || event.data !== 'terminal closed') return
    frame = null
    refresh()
    onLeave()
  })
  refresh()
  return { refresh, show: enter }
}
