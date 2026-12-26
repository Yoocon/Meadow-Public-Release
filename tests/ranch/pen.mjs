/* A canvas to write on, without a browser: letters are 0.56 of their size wide. `written` holds every line with its width in units. */
export const written = []
const sheet = { width: 0, height: 0, getContext: () => pen }
const width = (font, text) => text.length * parseFloat(font.split(' ')[1]) * 0.56
export const pen = new Proxy(
  { font: '' },
  {
    get: (t, k) =>
      k === 'canvas'
        ? sheet
        : k === 'fillText'
          ? text => {
              written.push([text, width(t.font, text) / 132])
            }
          : k === 'measureText'
            ? text => ({ width: width(t.font, text) })
            : k === 'getImageData'
              ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(200) })
              : (t[k] ?? (() => {})),
    set: (t, k, v) => {
      t[k] = v
      return true
    }
  }
)
export { sheet }
