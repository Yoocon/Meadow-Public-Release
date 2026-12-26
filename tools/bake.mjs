/* Paints all creatures and the scenery and keeps the result in page/ranch/baked.js.
 * Run it after every change to a model, a prop or the ground: npm run bake */
import { writeFileSync } from 'node:fs'
import { deflateRawSync } from 'node:zlib'
import { paintArt, writeArt } from '../page/ranch/art.js'
import { MOVERS } from '../page/ranch/movers.js'

const bytes = writeArt(paintArt(MOVERS.map(m => m.model)))
const packed = deflateRawSync(bytes, { level: 9 })
writeFileSync(
  new URL('../page/ranch/baked.js', import.meta.url),
  `/* Made by tools/bake.mjs, do not change by hand. */\nexport default '${packed.toString('base64')}'\n`
)
console.log(`baked.js: ${(bytes.length / 1e6).toFixed(1)} MB in ${(packed.length / 1e6).toFixed(2)} MB`)
