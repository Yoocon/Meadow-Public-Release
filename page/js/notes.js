/* Patch notes on the card: what the makers of an app wrote about its newer versions. Strangers write these texts, so they only ever go in as plain text. */
import { make, says } from './dom.js'

const PARTS = [
  ['careful', 'Read this first'],
  ['security', 'Security'],
  ['new', 'New'],
  ['fixed', 'Fixed']
]
const day = time => new Date(time * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const text = value => (typeof value === 'string' ? value : '')
const list = value => (Array.isArray(value) ? value : [])

/** Only a project's own release page may be linked. */
const releasePage = url => (/^https:\/\/(github\.com|codeberg\.org|example\.com)\/[\w./-]*$/.test(url || '') ? url : null)

/** What the short version leaves out, in plain words. */
export const incomplete = notes =>
  [
    notes.more > 0 && `${notes.more} more ${notes.more === 1 ? 'warning stands' : 'warnings stand'} in the full notes.`,
    notes.partly && 'Older versions in between are only on the release page.'
  ].filter(Boolean)

/** `notes` = the answer of api/notes, { error } when it did not work, or nothing while it loads. */
export function notesView(notes) {
  if (!notes) return says('Reading the patch notes…')
  if (notes.error) return says(text(notes.error))
  const box = make('div', { className: 'notes' })
  const releases = list(notes.releases)
  for (const [kind, title] of PARTS) {
    const lines = list(notes[kind]).map(text).filter(Boolean)
    if (!lines.length) continue
    const items = lines.map(textContent => make('li', { textContent }))
    box.append(make('section', { className: kind }, make('h4', { textContent: title }), make('ul', {}, ...items)))
  }
  if (!releases.length) box.append(says(`The makers wrote no notes about versions after ${text(notes.from)}.`))
  else if (!list(notes.careful).length) box.append(says('The notes mark nothing as a breaking change.', 'quiet'))
  for (const line of incomplete(notes)) box.append(says(line, 'quiet'))
  if (releases.length) {
    const whole = releases.map(r =>
      make('article', {}, make('h4', { textContent: `${text(r.version)}, ${day(r.time)}` }), make('p', { textContent: text(r.text) }))
    )
    const summary = releases.length === 1 ? 'Full notes' : `Full notes of ${releases.length} versions`
    box.append(make('details', {}, make('summary', { textContent: summary }), ...whole))
  }
  const href = releasePage(notes.page)
  if (href) box.append(make('a', { href, target: '_blank', rel: 'noopener noreferrer', textContent: 'Release page of the makers' }))
  return box
}
