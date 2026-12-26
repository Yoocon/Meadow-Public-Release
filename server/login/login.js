/* The login. The password goes to the server once and is kept nowhere. What comes back is one half of the login for this page to keep
 * (js/live.js sends it along), the other half is a cookie. */
const form = document.getElementById('login')
const field = document.getElementById('password')
const button = form.querySelector('button')
const note = document.getElementById('note')

document.getElementById('plain').hidden = window.isSecureContext

form.addEventListener('submit', async event => {
  event.preventDefault()
  button.disabled = true
  note.textContent = 'Checking…'
  try {
    const r = await fetch('/api/door/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: field.value }) })
    const answer = await r.json().catch(() => ({}))
    if (r.ok) {
      window.localStorage.setItem('meadow key', answer.key)
      return window.location.replace('/')
    }
    note.textContent = answer.error || 'That did not work'
  } catch {
    note.textContent = 'The server did not answer'
  }
  button.disabled = false
  field.select()
})
