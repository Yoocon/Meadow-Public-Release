/* Puts the page together from one source of data: the real server (live.js) or a made up one (demo/) */
import { createStage } from '../ranch/hub-stage.js'
import { createUi } from './ui.js'

export function start(source) {
  const root = document.getElementById('app')
  aboveKeyboard(root)
  const ui = createUi({ root, source, stageFor: createStage })
  source.start(ui.update)
  return ui
}

/** Keeps the page right above the phone's keyboard, with the box that is typed in on screen. An iPhone makes the view less
 * high and also slides it down the page (`offsetTop`), so the page has to follow both. */
function aboveKeyboard(root) {
  const view = window.visualViewport
  if (!view) return
  const html = document.documentElement
  const box = () => {
    const at = document.activeElement
    return root.contains(at) && at.matches('textarea, input:not([type=checkbox], [type=radio])') ? at : null
  }
  /** Only when it is hidden, so nothing jumps while someone types. The room above it is for its label. */
  const show = () => {
    const typed = box()
    const page = typed?.closest('.page, #sheet')
    if (!page) return
    const [at, seen] = [typed.getBoundingClientRect(), page.getBoundingClientRect()]
    if (at.top - 40 < seen.top || at.bottom + 20 > seen.bottom) page.scrollTop += (at.top + at.bottom - seen.top - seen.bottom) / 2
  }
  const fit = () => {
    if (view.scale >= 1.05) return
    const hidden = html.clientHeight - view.height
    const slid = Math.min(view.offsetTop, hidden) // some iPhones forget to take it back
    html.style.setProperty('--height', `${Math.round(view.height)}px`)
    html.style.setProperty('--top', `${Math.max(0, Math.round(slid))}px`)
    // Not with the focus: a tap on a button takes that away, and nothing may move under the finger
    root.classList.toggle('keyboard', hidden > 150)
    show()
  }
  view.addEventListener('resize', fit)
  view.addEventListener('scroll', fit)
  root.addEventListener('focusin', show)
  fit()
}
