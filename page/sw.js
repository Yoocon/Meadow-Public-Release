/* Shows the alerts of the hub on this device, also while the hub is closed. It does nothing else: the page itself is never kept here. */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

/** Every message has to show something, or the phone takes the permission away. */
self.addEventListener('push', event => {
  let m = {}
  try {
    m = event.data.json()
  } catch {
    /* the words below do */
  }
  event.waitUntil(
    self.registration.showNotification(m.title || 'Your server needs a look', {
      body: m.body || 'Tap to open the hub.',
      icon: 'icon.png',
      ...(m.tag ? { tag: m.tag, renotify: true } : {}),
      data: { app: m.app || null }
    })
  )
})

/** A tap opens the card of that app, in the hub that is open already or in a new one. */
self.addEventListener('notificationclick', event => {
  event.notification.close()
  const app = event.notification.data?.app
  event.waitUntil(
    (async () => {
      const [page] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      if (!page) return self.clients.openWindow(app ? `./#app=${encodeURIComponent(app)}` : './#apps')
      page.postMessage({ show: app })
      await page.focus().catch(() => {})
    })()
  )
})
