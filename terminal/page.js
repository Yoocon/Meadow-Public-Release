/* The phone tools on ttyd's own page. build-page.sh puts page/js/terminal-tools.js and this file into that page.
 * A key only sends that key. Nothing here types a command, and nothing is kept except the letter size. */
import { createTools } from '../page/js/terminal-tools.js'

const IDLE = 10 * 60 * 1000
const CODES = { Escape: '\x1b', Tab: '\t', Interrupt: '\x03', ArrowUp: 'A', ArrowDown: 'B', ArrowRight: 'C', ArrowLeft: 'D' }
const LETTERS = { least: 9, most: 26 }
const PROMPT = /[#$%>] ?$/

/** ttyd's terminal (xterm.js) in the words of createTools. */
export function screenOf(term) {
  const marks = [] // one at each return key, so the output of a command can be found again
  // Newer versions have term.input; 5.3 and older need the inner call
  const type = text => (term.input ? term.input(text, true) : term._core.coreService.triggerDataEvent(text, true))
  term.onData(data => {
    if (!data.includes('\r') || term.buffer.active.type !== 'normal') return
    marks.push(term.registerMarker(0))
    if (marks.length > 30) marks.shift().dispose()
  })

  /** Lines first to last as text. A long line that was broken to fit comes back in one piece. */
  const read = (buffer, first, last) => {
    let text = ''
    for (let i = Math.max(0, first); i <= last; i++) {
      const line = buffer.getLine(i)
      if (!line) break
      const goesOn = buffer.getLine(i + 1)?.isWrapped && i < last
      text += line.translateToString(!goesOn) + (goesOn ? '' : '\n')
    }
    return text.replace(/\s+$/, '')
  }

  return {
    type,
    press: name =>
      type(name.startsWith('Arrow') ? (term.modes.applicationCursorKeysMode ? '\x1bO' : '\x1b[') + CODES[name] : CODES[name] || name),
    paste: text => term.paste(text),
    runsAtOnce: () => !term.modes.bracketedPasteMode,
    text: () => read(term.buffer.active, 0, term.buffer.active.length - 1),
    lastOutput() {
      const buffer = term.buffer.normal
      let last = buffer.baseY + buffer.cursorY
      // The line with the cursor is the next prompt, unless the command is still printing
      const now = read(buffer, last, last)
      const live = marks.filter(mark => !mark.isDisposed && mark.line >= 0).reverse()
      let prompt = PROMPT.test(now) ? now : null
      // Output without a line end has the prompt right behind it: "doneroot@server:~#". The last command line starts with that prompt
      const typed = live.length ? read(buffer, live[0].line, live[0].line) : ''
      const from = prompt ? now.split('').findIndex((_, i) => typed.startsWith(now.slice(i))) : 0
      let behind = from > 0
      if (behind) prompt = now.slice(from)
      else if (prompt || !now) last -= 1
      for (const mark of live) {
        const lines = read(buffer, mark.line + 1, last).split('\n')
        if (behind) lines.push(lines.pop().slice(0, -prompt.length))
        behind = false
        while (prompt && lines.at(-1) === prompt) lines.pop() // a return on an empty line leaves only a prompt
        const text = lines.join('\n')
        if (text) return text
        last = mark.line - 1
      }
      return null
    },
    resize(step) {
      const size = Math.min(LETTERS.most, Math.max(LETTERS.least, term.options.fontSize + step))
      try {
        localStorage.setItem('letters', size)
      } catch {
        /* private window: this time only */
      }
      term.options.fontSize = size
      term.fit?.()
    },
    focus: () => term.focus()
  }
}

function start(term) {
  const screen = screenOf(term)
  const framed = window.parent !== window // beside the map on a big screen
  const apple = /Mac|iPhone|iPad/.test(navigator.platform)
  const leave = () => {
    if (!framed) return location.replace('/')
    window.parent.postMessage('terminal closed', location.origin) // the hub takes the frame away, and that ends the login
  }
  const tools = createTools({ screen, onClose: leave })
  const shell = document.createElement('div')
  shell.id = 'meadow-tools'
  shell.append(tools.bar)
  document.body.append(shell)

  // Ctrl, then a letter: send the control character instead of the letter
  term.attachCustomKeyEventHandler(event => {
    // A keyboard with Ctrl, as on Windows: C copies what is marked and stops a program when nothing is, V pastes. A Mac has its own key for both
    const letter = event.key.toLowerCase()
    if (event.type === 'keydown' && event.ctrlKey && !event.altKey && !apple) {
      if (letter === 'v') return false // the browser makes a paste of it, see below
      if (letter === 'c' && term.hasSelection()) {
        event.preventDefault()
        tools.copy(term.getSelection())
        term.clearSelection()
        return false
      }
    }
    const code = event.type === 'keydown' ? tools.control(event.key) : null
    if (!code) return true
    event.preventDefault()
    screen.type(code)
    return false
  })
  // A paste from the keyboard or the phone's own menu gets the same question as the Paste key
  window.addEventListener(
    'paste',
    event => {
      if (event.target.closest?.('#paper')) return
      event.preventDefault()
      event.stopImmediatePropagation()
      tools.take(event.clipboardData?.getData('text/plain') || '')
    },
    true
  )
  // Hold a finger still on the text to select it
  let hold = 0
  const box = document.getElementById('terminal-container')
  box.addEventListener(
    'touchstart',
    event => {
      hold = event.touches.length === 1 ? setTimeout(tools.selectText, 550) : 0
    },
    { passive: true }
  )
  for (const what of ['touchmove', 'touchend', 'touchcancel']) box.addEventListener(what, () => clearTimeout(hold), { passive: true })

  // Ten minutes without a touch or a key: leave, which ends the login. The server closes silent windows by
  // itself, but a program that keeps printing is never silent. Checked by the clock, because a phone pauses timers.
  let touched = Date.now()
  for (const what of ['pointerdown', 'keydown', 'input'])
    window.addEventListener(
      what,
      () => {
        touched = Date.now()
      },
      { capture: true, passive: true }
    )
  const leaveWhenIdle = () => {
    if (Date.now() - touched > IDLE) leave()
  }
  setInterval(leaveWhenIdle, 5000)
  document.addEventListener('visibilitychange', leaveWhenIdle)

  // The keys sit right above the phone's keyboard, and the terminal fills the rest
  const fit = () => {
    document.documentElement.style.setProperty('--height', `${Math.round(window.visualViewport?.height || window.innerHeight)}px`)
    window.scrollTo(0, 0)
    requestAnimationFrame(() => term.fit?.())
  }
  window.visualViewport?.addEventListener('resize', fit)
  let size = 0
  try {
    size = Number(localStorage.getItem('letters'))
  } catch {
    /* private window */
  }
  if (size >= LETTERS.least && size <= LETTERS.most) term.options.fontSize = size
  fit()
}

// ttyd makes window.term once it is ready
const wait = setInterval(() => {
  if (!window.term?.modes) return
  clearInterval(wait)
  start(window.term)
}, 100)
