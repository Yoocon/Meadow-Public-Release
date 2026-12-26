/* The keys and the copy and paste tools under a terminal, made for a phone. With a mouse there is a keyboard too, so only the tools stay.
 *
 * Used twice: by the real terminal page (terminal/page.js, put together by build-page.sh) and by the pretend
 * one in the sample. It knows nothing about either. It works on a `screen`:
 *   press(name)   Escape, Tab, Interrupt, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, | or /
 *   paste(text)   put text at the cursor            text()        everything on the screen and above it
 *   runsAtOnce()  true if every pasted line runs    lastOutput()  what the last command printed
 *   resize(step)  bigger or smaller letters         focus()
 */
const KEYS = [
  ['Esc', 'Escape'],
  ['Tab', 'Tab'],
  ['Ctrl', 'ctrl', 'Control, for the next letter'],
  ['^C', 'Interrupt', 'Control C, stop'],
  ['↑', 'ArrowUp', 'Up'],
  ['↓', 'ArrowDown', 'Down'],
  ['←', 'ArrowLeft', 'Left'],
  ['→', 'ArrowRight', 'Right'],
  ['|', '|', 'Pipe'],
  ['/', '/', 'Slash']
]

const STYLE = `
  #keys { display: grid; grid-template-columns: repeat(20, minmax(0, 1fr)); gap: 5px; padding: 6px 5px; background: #1b2d24; }
  #keys button { grid-column: span 2; min-width: 0; min-height: 44px; padding: 0 2px; border: 0; background: #35503f; color: #eafbe6; font: 600 15px/1.1 ui-monospace, Menlo, monospace; touch-action: manipulation; -webkit-user-select: none; user-select: none; }
  #keys .tool { font: 700 14px/1.1 ui-rounded, "SF Pro Rounded", system-ui, sans-serif; background: #24493a; }
  #keys .w3 { grid-column: span 3; }
  #keys .w4 { grid-column: span 4; }
  #keys .w5 { grid-column: span 5; }
  #keys [aria-pressed="true"] { background: #ffd34d; color: #26321f; }
  @media (hover: hover) and (pointer: fine) {
    #keys { display: flex; }
    #keys button { flex: none; min-height: 32px; padding: 0 12px; cursor: pointer; }
    #keys button:hover { background: #2f5e4b; }
    #keys button:not(.tool) { display: none; }
    #keys button:last-child { margin-left: auto; }
  }
  #paper { position: fixed; inset: 0; z-index: 20; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: 10px; padding: calc(14px + env(safe-area-inset-top)) 14px calc(14px + env(safe-area-inset-bottom)); height: var(--height, 100dvh); box-sizing: border-box; background: #101b16; color: #eafbe6; font: 500 16px/1.4 ui-rounded, "SF Pro Rounded", system-ui, sans-serif; }
  #paper h2 { margin: 0; font: 800 20px/1.2 ui-rounded, "SF Pro Rounded", system-ui, sans-serif; }
  #paper p { margin: 4px 0 0; color: #a9cdb0; }
  #paper pre, #paper textarea { margin: 0; width: 100%; box-sizing: border-box; overflow: auto; padding: 10px; border: 2px solid #35503f; border-radius: 0; background: #0a120e; color: #c9f7c5; font: 500 16px/1.45 ui-monospace, Menlo, monospace; white-space: pre-wrap; overflow-wrap: anywhere; -webkit-user-select: text; user-select: text; -webkit-touch-callout: default; }
  #paper pre { font-size: 13px; }
  #paper div.answers { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  #paper button { min-height: 50px; border: 0; background: #35503f; color: #eafbe6; font: 700 17px/1.1 ui-rounded, "SF Pro Rounded", system-ui, sans-serif; }
  #paper button.go { background: #ffd34d; color: #26321f; }
  #said { position: fixed; z-index: 30; left: 50%; top: calc(16px + env(safe-area-inset-top)); transform: translateX(-50%); padding: 9px 16px; background: #ffd34d; color: #26321f; font: 700 16px/1.2 ui-rounded, "SF Pro Rounded", system-ui, sans-serif; white-space: nowrap; }
`

/** Pasted text as plain text: no control characters and nothing invisible, so what you see is what lands. */
export function plain(text) {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, '')
    .replace(/\n+$/, '')
}

/** The control character of a letter or one of [ \ ] ^ _, else null: the same sum would make a return key out of a minus. */
export const controlOf = letter => (/^[a-z[\\\]^_]$/i.test(letter) ? String.fromCharCode(letter.toUpperCase().charCodeAt(0) & 31) : null)

export function createTools({ screen, onClose, page = document }) {
  const clipboard = page.defaultView.navigator.clipboard
  const make = (tag, props = {}, ...kids) => {
    const el = Object.assign(page.createElement(tag), props)
    el.append(...kids)
    return el
  }
  if (!page.getElementById('tools-style')) page.head.append(make('style', { id: 'tools-style', textContent: STYLE }))

  let ctrl = false
  let paper = null

  // ── Small notes and full views ─────────────────────────────────────────────
  function say(text) {
    page.getElementById('said')?.remove()
    const note = make('div', { id: 'said', textContent: text })
    note.setAttribute('role', 'status')
    page.body.append(note)
    setTimeout(() => note.remove(), 1800)
  }
  function close() {
    paper?.remove()
    paper = null
    screen.focus()
  }
  /** Covers the terminal with one question or text. Answers: [label, what it does, main one?]. */
  function show(title, line, body, answers) {
    paper?.remove()
    page.activeElement?.blur?.()
    paper = make(
      'div',
      { id: 'paper' },
      make('div', {}, make('h2', { textContent: title }), make('p', { textContent: line })),
      body,
      make(
        'div',
        { className: 'answers' },
        ...answers.map(([textContent, onclick, main]) =>
          make('button', { type: 'button', textContent, onclick, className: main ? 'go' : '' })
        )
      )
    )
    paper.setAttribute('role', 'dialog')
    paper.setAttribute('aria-label', title)
    page.body.append(paper)
    return body
  }

  // ── Copy ───────────────────────────────────────────────────────────────────
  async function copy(text) {
    let done = false
    try {
      await clipboard.writeText(text)
      done = true
    } catch {
      const box = make('textarea', { value: text })
      page.body.append(box)
      box.select()
      done = page.execCommand?.('copy') === true
      box.remove()
    }
    const n = text.split('\n').length
    say(done ? `Copied ${n} ${n === 1 ? 'line' : 'lines'}` : 'Copying was refused. Use Select text.')
  }
  function copyLast() {
    const text = screen.lastOutput()
    if (text) copy(text)
    else say('No output to copy yet')
  }
  /** The terminal as ordinary text, where the phone's own selection works. */
  function selectText() {
    const text = screen.text()
    const pre = show(
      'Select text',
      'Hold a word, then drag. The newest lines are at the end.',
      make('pre', { textContent: text || 'Nothing here yet.' }),
      [
        [
          'Copy all',
          () => {
            copy(text)
            close()
          }
        ],
        ['Close', close, true]
      ]
    )
    pre.scrollTop = pre.scrollHeight
  }

  // ── Paste ──────────────────────────────────────────────────────────────────
  /** One line lands at the cursor and waits. Several lines are shown first. */
  function take(raw) {
    const text = plain(raw)
    if (!text) return say('Nothing to paste')
    if (!text.includes('\n')) {
      paper?.remove()
      paper = null
      screen.paste(text)
      return screen.focus()
    }
    const lines = text.split('\n').length
    show(
      `Paste these ${lines} lines?`,
      screen.runsAtOnce()
        ? 'Each line runs as soon as it lands. Only the last one waits for return.'
        : 'Nothing runs until you press return.',
      make('pre', { textContent: text }),
      [
        ['Not now', close],
        [
          'Paste',
          () => {
            screen.paste(text)
            close()
          },
          true
        ]
      ]
    )
  }
  /** The way out when the phone doesn't hand over what was copied. */
  function pasteBox() {
    const box = show(
      'Paste here',
      'Hold the box, tap Paste, then tap Next.',
      make('textarea', { autocapitalize: 'off', autocomplete: 'off', spellcheck: false, ariaLabel: 'Text to paste' }),
      [
        ['Not now', close],
        ['Next', () => take(box.value), true]
      ]
    )
    box.setAttribute('autocorrect', 'off')
    box.focus()
  }
  async function paste() {
    if (!clipboard?.readText) return pasteBox()
    let text
    try {
      text = await clipboard.readText() // the phone asks with its own small Paste bubble
    } catch {
      return pasteBox()
    }
    take(text)
  }

  // ── The two rows of keys ───────────────────────────────────────────────────
  const setCtrl = on => {
    ctrl = on
    bar.querySelector('#key-ctrl').setAttribute('aria-pressed', String(on))
  }
  const key = (textContent, onclick, className = '', label = textContent) => {
    const b = make('button', { type: 'button', textContent, onclick, className })
    b.setAttribute('aria-label', label)
    b.onpointerdown = event => event.preventDefault() // keeps the phone keyboard open
    return b
  }
  const bar = make(
    'div',
    { id: 'keys' },
    ...KEYS.map(([text, name, label]) => {
      const b = key(
        text,
        () => {
          if (name === 'ctrl') setCtrl(!ctrl)
          else screen.press(name)
          screen.focus()
        },
        '',
        label
      )
      if (name === 'ctrl') {
        b.id = 'key-ctrl'
        b.setAttribute('aria-pressed', 'false')
      }
      return b
    }),
    key('Paste', paste, 'tool w3'),
    key('Copy last', copyLast, 'tool w4', 'Copy what the last command printed'),
    key('Select text', selectText, 'tool w5'),
    key('A−', () => screen.resize(-1), 'tool', 'Smaller text'),
    key('A+', () => screen.resize(1), 'tool', 'Bigger text'),
    key('Close', onClose, 'tool w4', 'Close the terminal')
  )
  bar.setAttribute('role', 'toolbar')
  bar.setAttribute('aria-label', 'Keys')

  return {
    bar,
    take,
    copy,
    selectText,
    close,
    /** With Ctrl pressed, the control character for the next letter, once. Otherwise null, and what was typed is just typed. */
    control(letter) {
      if (!ctrl || letter.length !== 1) return null
      setCtrl(false)
      return controlOf(letter)
    }
  }
}
