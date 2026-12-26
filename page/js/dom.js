/* Small helpers that every window of the page uses */
export function make(tag, props = {}, ...kids) {
  const el = Object.assign(document.createElement(tag), props)
  el.append(...kids.filter(k => k !== null && k !== undefined))
  return el
}

export const says = (textContent, className = '') => make('p', { className, textContent })
export const cards = list => make('div', { className: 'cards' }, ...list)
export const commands = (...keys) => make('div', { className: 'commands' }, ...keys)
export const links = (...keys) => make('p', { className: 'links' }, ...keys)
export const pill = (mood, textContent) => make('span', { className: `pill ${mood}`, textContent })

/** A button. `off` leaves it readable but dead, and `small` is a second line, for example why. */
export function key(text, onclick, { off = false, kind = '', small = '' } = {}) {
  const second = small ? make('small', { textContent: small }) : null
  const b = make(
    'button',
    { type: 'button', className: `key ${kind}`, onclick: off ? null : onclick },
    make('span', { textContent: text }, second)
  )
  if (off) b.setAttribute('aria-disabled', 'true')
  return b
}

export const link = (textContent, href, className = 'key') =>
  make('a', { className, href, target: '_blank', rel: 'noopener noreferrer', textContent })

/** A moment in Unix time, like "Dec 24, 7:12 PM". */
export const moment = time =>
  new Date(time * 1000).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
