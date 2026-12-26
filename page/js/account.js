/* The form for a new hub password. What is typed goes straight to the server and is never kept here. */
import { commands, key, make, says } from './dom.js'

const SHORTEST = 10

/** Phones and password managers offer or keep the right thing by `autocomplete`. */
function field(label, props) {
  const input = make('input', { type: 'password', required: true, ...props })
  return [make('label', { className: 'field', htmlFor: input.id, textContent: label }), input]
}

/** Sends once, says what the server said, and stays open until it worked. `change(now, password)` gives { ok, message }. */
export function passwordForm({ change, onDone, onCancel }) {
  const note = make('p', { className: 'answer', role: 'status' })
  const save = make('button', { type: 'submit', className: 'key go', textContent: 'Save' })
  const [nowLabel, now] = field('Present hub password', { id: 'password', autocomplete: 'current-password' })
  const [newLabel, next] = field('New hub password', {
    id: 'new-password',
    autocomplete: 'new-password',
    minLength: SHORTEST,
    maxLength: 200
  })
  const username = make('input', { type: 'text', name: 'username', autocomplete: 'username', value: 'hub', hidden: true }) // a password manager keeps it under this name
  const form = make(
    'form',
    { className: 'say' },
    says('Change the hub password', 'ask'),
    says(`At least ${SHORTEST} characters. All other devices are signed out.`),
    username,
    nowLabel,
    now,
    newLabel,
    next,
    note,
    commands(save, key('Not now', onCancel)),
    says('Forgot it? Set a new one on the server: meadow password')
  )
  form.onsubmit = async event => {
    event.preventDefault()
    if (save.disabled) return
    save.disabled = true
    note.textContent = 'Checking…'
    const result = await change(now.value, next.value).catch(() => ({ ok: false, message: 'The server did not answer. Try again.' }))
    save.disabled = false
    if (result.ok) return onDone('That is the hub password now. All other devices are signed out.')
    note.textContent = result.message
    now.value = next.value = ''
    now.focus({ preventScroll: true })
  }
  return form
}
