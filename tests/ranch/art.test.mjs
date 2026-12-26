/* Is baked.js still what the models give? When this fails, run `npm run bake`. */
import assert from 'node:assert/strict'
import { loadArt, paintArt, writeArt, readArt } from '../../page/ranch/art.js'
import { MOVERS } from '../../page/ranch/movers.js'

const models = MOVERS.map(m => m.model)
let painted = false
console.warn = () => {
  painted = true
}
const baked = await loadArt(models)
assert.ok(!painted, 'baked.js could not be read')
assert.deepEqual(readArt(writeArt(paintArt(models))), baked, 'baked.js is old, run npm run bake')
console.log('art ok')
