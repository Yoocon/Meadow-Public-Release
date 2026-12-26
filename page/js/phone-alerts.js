/* Alerts on this phone or computer: on, off, and a test. The server decides what is worth one, sw.js shows it.
 * An iPhone allows this only for a page on its home screen, and only right after a tap. */
const bytes = text => Uint8Array.from(window.atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const same = (a, b) => !!a && a.byteLength === b.byteLength && new Uint8Array(a).every((v, i) => v === b[i])

/** @param source  the source of data: alertsKey() and alertsWish(wish) */
export function createPhoneAlerts({ source, changed }) {
  const { navigator } = window
  const onIphone = /iPhone|iPad|iPod/.test(navigator.userAgent)
  let ready = null // { key, registration, subscription }: prepared, so that the tap itself can ask right away
  let why = '' // why it can't be turned on here
  let looking = false
  let renewed = false

  function missing() {
    if (!window.isSecureContext) return 'Alerts need https. The readme says how to get it.'
    if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return ''
    return onIphone ? 'On an iPhone this works only when you open the hub from your home screen.' : "This browser can't show alerts."
  }

  async function prepare() {
    if (ready || looking || !source.alertsKey) return
    looking = true
    try {
      why = missing()
      if (why) return
      const key = await source.alertsKey().catch(() => null)
      if (!key) {
        why = 'Off on the server. This turns them on there: meadow alerts on'
        return
      }
      const registration = await navigator.serviceWorker.register('sw.js')
      await navigator.serviceWorker.ready
      ready = { key: bytes(key), registration, subscription: await registration.pushManager.getSubscription() }
    } catch {
      why = 'This browser did not allow it.'
    } finally {
      looking = false
      changed()
    }
  }

  async function subscribe() {
    ready.subscription = await ready.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: ready.key })
    const r = await source.alertsWish({ add: ready.subscription.toJSON() })
    if (!r.ok) {
      await ready.subscription.unsubscribe().catch(() => {})
      ready.subscription = null
    }
    return r
  }
  const words = error => (error?.name === 'NotAllowedError' ? 'Alerts were not allowed.' : 'It did not work. Try again.')
  const trying = work => work().catch(error => ({ ok: false, message: words(error) }))

  return {
    prepare,
    state() {
      const settings = onIphone ? 'your iPhone, under Notifications' : 'this browser'
      const blocked = window.Notification?.permission === 'denied' ? `Alerts are blocked. Allow them in the settings of ${settings}.` : ''
      return { why: why || blocked, ready: !!ready, on: !!ready?.subscription && window.Notification.permission === 'granted' }
    },
    /** Right from the tap, or the phone does not ask. */
    on: () =>
      trying(async () => {
        const answer = await window.Notification.requestPermission()
        if (answer !== 'granted') return { ok: false, message: 'Alerts were not allowed.' }
        renewed = true
        return subscribe()
      }),
    off: () =>
      trying(async () => {
        const { endpoint } = ready.subscription
        await ready.subscription.unsubscribe()
        ready.subscription = null
        return source.alertsWish({ remove: endpoint })
      }),
    test: () => trying(() => source.alertsWish({ test: ready.subscription.endpoint })),
    /** Once a visit: the address of a phone can change, and a new sign in brings its alerts back. */
    async renew() {
      if (renewed || !source.alertsKey || window.Notification?.permission !== 'granted') return
      renewed = true
      await prepare()
      if (!ready?.subscription) return
      await trying(async () => {
        if (!same(ready.subscription.options?.applicationServerKey, ready.key)) await ready.subscription.unsubscribe()
        return subscribe()
      })
    }
  }
}
