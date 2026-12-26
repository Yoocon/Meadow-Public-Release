/* The name of its app under each creature, as text on top of the drawing. Red with a mark is trouble, yellow is a warning, as on the hub's lists. */

const LOOK = {
  full: ['#ffe08a', '#3a2a06'],
  hot: ['#ffe08a', '#3a2a06'],
  shaky: ['#ffe08a', '#3a2a06'],
  worried: ['#ffe08a', '#3a2a06'],
  busy: ['#cfe6fb', '#12385c'],
  asleep: ['#c9d3e4', '#28324a'],
  unknown: ['#e3e0d4', '#55513f']
}
const [DOWN, PLAIN] = [
  ['#c93a26', '#ffffff'],
  ['#fffbe9', '#26321f']
]

/** `box` lies over the canvas. Gives a function for every picture: takes the creatures on the screen with x and y of their feet in points. */
export function createNames(box) {
  box.style.zIndex = 0 // a layer of its own: the numbers of the tags count only among themselves, never over a card
  const tags = new Map()
  const make = one => {
    const el = document.createElement('span')
    el.className = 'name'
    // Each tag is a layer of its own that only gets moved. Without this the phone paints all tags again for every picture
    Object.assign(el.style, { willChange: 'transform', contain: 'layout paint style' })
    box.append(el)
    return { el, one, said: '', shown: false, over: null, seen: 0 }
  }
  let picture = 0
  return shown => {
    picture++
    for (const { one, x, y } of shown) {
      if (!one.app) continue
      if (!tags.has(one.id)) tags.set(one.id, make(one))
      const tag = tags.get(one.id)
      tag.seen = picture
      const { mood, down } = one.feeling
      const said = `${down ? '! ' : ''}${one.app}`
      if (tag.said !== said + mood) {
        tag.said = said + mood
        tag.el.textContent = said
        const [back, ink] = down ? DOWN : LOOK[mood] || PLAIN
        Object.assign(tag.el.style, { background: back, color: ink })
      }
      if (!tag.shown) {
        tag.el.hidden = false
        tag.shown = true
      }
      tag.el.style.transform = `translate(${x.toFixed(1)}px, ${(y + 7).toFixed(1)}px) translateX(-50%)`
      const over = Math.round(one.z * 4) // who stands in front, and only when that changes
      if (over !== tag.over) tag.el.style.zIndex = tag.over = over
    }
    for (const tag of tags.values())
      if (tag.shown && tag.seen !== picture) {
        tag.el.hidden = true
        tag.shown = false
      }
  }
}
