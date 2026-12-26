/* Everybody there is to pick from: { id, name, for, place }. `place` is where on the ranch it is at home (world.js), and all scenes with it play there. */
import { MOVERS } from './movers.js'
import { HOMES, placeOf } from './world.js'

const FOR = {
  rackox: 'The server itself',
  thermoose: 'How warm it runs',
  plattersnail: 'Drives and storage',
  duplikit: 'Backups',
  rhinope: 'Ad blocking',
  giragraph: 'Monitoring',
  dashmite: 'Internet speed',
  adeater: 'Ad blocking and DNS',
  upossum: 'Uptime checks',
  portcupine: 'Reverse proxy',
  badgeway: 'VPN',
  stackamel: 'Docker and containers',
  beavolt: 'Smart home',
  meercam: 'Security cameras',
  cameraleon: 'Photos',
  padillo: 'Passwords',
  pinchfly: 'Money',
  hoardle: 'Saved links',
  nibslug: 'Handwritten notes',
  slowtome: 'Wiki and guides',
  pagolin: 'Paperwork',
  woolder: 'Files and cloud',
  projelly: 'Movies and shows',
  pelipost: 'Requests',
  narwave: 'Finding shows',
  dishund: 'Finding movies',
  truffind: 'Searching for downloads',
  cratecrab: 'Downloads',
  vacuphant: 'Tidying up',
  boacrush: 'Shrinking videos',
  panelpede: 'Comics and books',
  orchestrich: 'Music',
  fleavision: 'TV',
  delegoat: 'An assistant that hands out work',
  molememo: 'Searching notes',
  dingbat: 'Notifications',
  cloakoon: 'Web search',
  gawkoyle: 'Watching pages for changes',
  anvileetle: 'Code',
  roostart: 'Waking a computer',
  pandafk: 'A gaming PC',
  parrompt: 'AI models',
  macursor: 'Remote desktop',
  ferrelay: 'Automation'
}

export const ROSTER = MOVERS.map(({ model: { id, name } }) => ({ id, name, for: FOR[id] || '', place: placeOf({ x: HOMES[id][0] }) }))
export const who = id => ROSTER.find(c => c.id === id) || null
