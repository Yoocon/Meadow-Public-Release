/* Made up status reports in the shape of the hub's. */

/** Which creature stands for which app in these tests. */
export const WHO = {
  host: 'rackox',
  heat: 'thermoose',
  drives: 'plattersnail',
  backup: 'duplikit',
  adguard: 'rhinope',
  monitoring: 'giragraph',
  myspeed: 'dashmite',
  immich: 'cameraleon',
  vaultwarden: 'padillo',
  vault: 'padillo',
  firefly: 'pinchfly',
  karakeep: 'hoardle',
  boox: 'nibslug',
  notes: 'nibslug',
  wiki: 'slowtome',
  jellyfin: 'projelly',
  seerr: 'pelipost',
  sonarr: 'narwave',
  radarr: 'dishund',
  prowlarr: 'truffind',
  qbittorrent: 'cratecrab',
  maintainerr: 'vacuphant',
  tdarr: 'boacrush',
  komga: 'panelpede',
  music: 'orchestrich',
  blocktv: 'fleavision',
  hermes: 'delegoat',
  meaning: 'molememo',
  ntfy: 'dingbat',
  searxng: 'cloakoon',
  changes: 'gawkoyle',
  forgejo: 'anvileetle',
  upsnap: 'roostart',
  pc: 'pandafk',
  homeassistant: 'beavolt',
  docker: 'stackamel',
  tailscale: 'badgeway',
  proxy: 'portcupine',
  pihole: 'adeater',
  frigate: 'meercam',
  paperless: 'pagolin',
  uptimekuma: 'upossum',
  ollama: 'parrompt',
  rustdesk: 'macursor',
  nextcloud: 'woolder',
  n8n: 'ferrelay'
}

const now = () => Date.now() / 1000
const app = (id, name, does, needs = [], more = {}) => ({
  id,
  creature: WHO[id],
  name,
  does,
  mood: 'ok',
  line: 'Working fine',
  failing: 0,
  stats: { cpu: 0.04, mem: 0.3, disk: 0.4 },
  usual: { cpu: 0.04 },
  needs,
  lately: {},
  update: null,
  limits: null,
  ...more
})

const APPS = () => [
  app('host', 'The server', 'Everything runs on this one'),
  app('heat', 'Temperature', 'How warm the server runs', [], {
    mood: 'resting',
    line: '54°C, nice and cool',
    limits: { cool: 60, hot: 88, danger: 95 },
    stats: {}
  }),
  app('drives', 'Drive box', 'Where the files live'),
  app('backup', 'Backups', 'Keeps copies of everything', ['drives']),
  app('adguard', 'AdGuard', 'Blocks ads at home'),
  app('monitoring', 'Monitoring', 'Watches everyone'),
  app('myspeed', 'MySpeed', 'Tests the internet'),
  app('immich', 'Immich', 'Your photos', ['drives']),
  app('vaultwarden', 'Vaultwarden', 'Passwords'),
  app('firefly', 'Firefly III', 'Money tracker'),
  app('karakeep', 'Karakeep', 'Saved links'),
  app('boox', 'Boox notes', 'Handwritten notes'),
  app('wiki', 'Wiki', 'How everything is set up'),
  app('jellyfin', 'Jellyfin', 'Movies and shows', ['drives']),
  app('seerr', 'Seerr', 'Movie and show requests', ['jellyfin', 'sonarr', 'radarr']),
  app('sonarr', 'Sonarr', 'Finds shows', ['prowlarr', 'qbittorrent']),
  app('radarr', 'Radarr', 'Finds movies', ['prowlarr', 'qbittorrent']),
  app('prowlarr', 'Prowlarr', 'Searches for both'),
  app('qbittorrent', 'qBittorrent', 'Downloads', ['drives']),
  app('maintainerr', 'Maintainerr', 'Tidies the library', ['jellyfin', 'sonarr', 'radarr']),
  app('tdarr', 'Tdarr', 'Shrinks big videos', ['drives']),
  app('komga', 'Komga', 'Manga library', ['drives']),
  app('music', 'MusicGrabber', 'Saves music'),
  app('blocktv', 'BlockTV', 'Skips ads on the TV'),
  app('hermes', 'Hermes', 'Your own assistant', ['searxng'], { mood: 'resting', line: 'Nothing to do right now' }),
  app('meaning', 'Note search', 'Finds notes by meaning'),
  app('ntfy', 'ntfy', 'Alerts to your phone'),
  app('searxng', 'SearXNG', 'Private web search'),
  app('changes', 'Page watch', 'Spots changed web pages'),
  app('forgejo', 'Forgejo', 'Keeps the code'),
  app('upsnap', 'UpSnap', 'Wakes the PC'),
  app('pc', 'Gaming PC', 'Runs the big AI model', [], { line: 'AI model is ready', stats: {}, sleeps: true })
]

/** The states an app can be in. `on(resident)` changes the made up report, the same way real data would look. */
export const STATES = [
  { id: 'fine', name: 'Fine', on: () => ({ mood: 'ok', line: 'Working fine' }) },
  { id: 'busy', name: 'Busy', on: r => ({ mood: 'busy', line: 'Working hard', stats: { ...r.stats, cpu: 0.86 } }) },
  {
    id: 'update',
    name: 'Update waits',
    on: () => ({ mood: 'ok', line: 'Working fine, an update waits', update: { from: '2.3.0', to: '2.4.0', how: 'button', notes: '' } })
  },
  { id: 'updated', name: 'Just updated', on: () => ({ mood: 'ok', line: 'Working fine', lately: { update: now() } }) },
  { id: 'shaky', name: 'Drops out', on: () => ({ mood: 'warn', line: 'Works, but keeps dropping out', failing: 0.3 }) },
  { id: 'full', name: 'Disk full', on: r => ({ mood: 'trouble', line: 'Disk is 95% full', stats: { ...r.stats, disk: 0.95 } }) },
  { id: 'down', name: 'Down', on: () => ({ mood: 'trouble', line: 'Not answering' }) },
  { id: 'idle', name: 'Nothing to do', on: () => ({ mood: 'resting', line: 'Nothing to do right now' }) },
  { id: 'hot', name: 'Too hot', only: 'heat', on: () => ({ mood: 'warn', line: '91°C, too hot' }) },
  { id: 'off', name: 'Turned off', on: () => ({ mood: 'asleep', line: 'Turned off' }) },
  { id: 'unknown', name: 'No data', on: () => ({ mood: 'unknown', line: 'No data', stats: {}, usual: {} }) }
]
const state = id => STATES.find(s => s.id === id)

/** A sample that can be changed: `set(app id, state id)`. */
export function createSample(changes = { immich: 'update', jellyfin: 'busy', pc: 'off', hermes: 'busy' }) {
  const fresh = Object.fromEntries(APPS().map(r => [r.id, r]))
  const mine = new Map()
  const set = (id, to) =>
    to === null
      ? mine.delete(id)
      : mine.set(id, { ...fresh[id], update: null, lately: {}, failing: 0, ...state(to).on(fresh[id]), chosen: to })
  Object.entries(changes).forEach(([id, to]) => set(id, to))
  return {
    set,
    reset() {
      mine.clear()
    },
    /** How an app is right now, and the very same again later: a state set anew would count as news. */
    take: id => mine.get(id),
    put(id, was) {
      if (was) mine.set(id, was)
      else mine.delete(id)
    },
    residents: () => Object.keys(fresh).map(id => mine.get(id) || fresh[id]),
    stateOf: (id, none = 'fine') => mine.get(id)?.chosen || none
  }
}

/** What has to be true before a scene about somebody can be shown: the states to go through, on this app or on any at the place. */
export const BEFORE = {
  visit: ['down'],
  full: ['full'],
  better: ['down', 'fine'],
  present: ['fine', 'updated'],
  fan: ['hot'],
  wake: ['off', 'fine']
}
export const ABOUT = { fan: 'heat', wake: 'pc' }
