/* The settings: the password, the alerts on this device, and the speed counter of the map */
import { passwordForm } from './account.js'
import { commands, key, links, make, says } from './dom.js'
import { createPhoneAlerts } from './phone-alerts.js'

/** @param hub  what the parts of the page share, see ui.js */
export function createSettings(hub, tab, { back, isOpen }) {
  const { source, stage } = hub
  const alerts = createPhoneAlerts({
    source,
    changed: () => {
      if (isOpen()) draw()
    }
  })
  let changing = false // the form for a new password is open
  let told = '' // how the last wish ended
  let counting = false
  alerts.renew()

  function open(words = '') {
    changing = false
    told = words
    alerts.prepare()
  }
  function tell(words) {
    open(words)
    if (isOpen()) draw()
  }

  const section = (title, ...kids) => make('section', { className: 'window set' }, make('h3', { textContent: title }), ...kids)

  function password() {
    if (!source.changePassword) return section('Hub password', says(source.note))
    const signOut = everywhere => async () => {
      const { ok, message } = await source
        .logout(everywhere)
        .catch(() => ({ ok: false, message: 'The server did not answer. You are still signed in.' }))
      if (!ok) tell(message)
    }
    return section(
      'Hub password',
      says('You stay signed in here until you sign out.'),
      commands(
        key('Change it', () => {
          changing = true
          draw(true)
        }),
        key('Sign out', signOut(false)),
        key('Sign out everywhere', signOut(true), { kind: 'wide', small: 'All phones and computers' })
      )
    )
  }

  function phone() {
    if (!source.alertsKey) return null
    const { why, ready, on } = alerts.state()
    const doing = (what, words) => async () => {
      const { ok, message } = await what()
      tell(ok ? words : message)
    }
    const text =
      why ||
      (on
        ? 'On. You hear when something is really wrong, and once more when it is good again.'
        : 'Off. Your server can tell you when something is really wrong, also while the hub is closed.')
    const keys = on
      ? [
          key('Send a test', doing(alerts.test, 'The test is on its way. It shows in a few seconds.')),
          key('Turn off', doing(alerts.off, 'Alerts are off on this device.'))
        ]
      : [key('Turn on alerts', doing(alerts.on, 'Alerts are on. Send a test to see one.'), { kind: 'go wide' })]
    return section('Alerts on this device', says(text), why || !ready ? null : commands(...keys))
  }

  /** Small lines on the map that say how smooth it runs. */
  function count(on) {
    counting = on
    hub.showSpeed(on ? 'Counting…' : null)
    stage.measure(on ? lines => hub.showSpeed(lines.join('\n')) : null)
    hub.go('map')
  }

  /** While somebody types nothing is drawn again: that would empty the boxes. */
  function draw(fresh = false) {
    if (changing && !fresh) return
    const form = changing && passwordForm({ change: source.changePassword, onDone: tell, onCancel: () => tell('') })
    const map = section(
      'Map',
      commands(key(counting ? 'Hide the speed counter' : 'Show the speed counter', () => count(!counting), { kind: 'wide' }))
    )
    tab.replaceChildren(
      ...[
        make('h2', { textContent: 'Settings' }),
        told ? make('p', { role: 'status', textContent: told }) : null,
        links(key('Back', back)),
        ...(form ? [form] : [password(), phone(), map]),
        hub.view.version && !form ? says(`Meadow ${hub.view.version}`, 'version') : null
      ].filter(Boolean)
    )
  }

  return {
    open,
    draw,
    /** Nobody is typing a password. */
    get calm() {
      return !changing
    }
  }
}
