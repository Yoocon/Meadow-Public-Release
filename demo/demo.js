/* The hub with a made up server, to try the whole page without one. Nothing here talks to a network, and nothing is kept.
 * It answers the same calls as page/js/live.js. */
import { buildResidents, habitatsOf } from '../page/js/state.js'
import { doorway } from '../page/js/terminal.js'
import { start } from '../page/js/start.js'

const [HOUR, DAY] = [3600, 86400]
const STEP = 1300 // ms for one step of a job
const now = Math.floor(Date.now() / 1000)
const SITE = 'https://example.com/'
const PC = 'pc/1'

// The same words as in server/helper.py
const COPY = [
  'If the new version does not work, the old one comes back by itself.',
  'The old version stays for a week, so you can go back. Its data is not copied, so make a backup first when it matters.'
]
const SAYS = ['Only the program goes back. Its data stays as the newer version left it.']

const HABITATS = [
  { id: 'base', name: 'Server ranch' },
  { id: 'daily', name: 'Rose garden' },
  { id: 'media', name: 'Main street' },
  { id: 'workshop', name: 'Workshop hill' }
]

/** `use` = CPU, memory and disk from 0 to 1, and seconds since it started. */
const app = (id, habitat, creature, name, does, use, more = {}) => ({ id, habitat, creature, name, does, use, up: true, ...more })
const APPS = [
  app('host', 'base', 'rackox', 'The server', 'Everything runs on this one', [0.18, 0.62, 0.47, 23 * DAY], { machine: 'node' }),
  app('heat', 'base', 'thermoose', 'Temperature', 'How warm the server runs', [], {
    machine: 'heat',
    heat: 54,
    heat_limits: { cool: 60, hot: 88, danger: 95 }
  }),
  app('adguard', 'base', 'rhinope', 'AdGuard Home', 'Blocks ads at home', [0.05, 0.16, 0.14, 23 * DAY]),
  app('monitoring', 'base', 'giragraph', 'Grafana', 'Charts of everything', [0.04, 0.42, 0.33, 23 * DAY]),
  app('backup', 'base', 'duplikit', 'Duplicati', 'Keeps copies of everything', [0.03, 0.31, 0.58, 23 * DAY]),
  app('uptimekuma', 'base', 'upossum', 'Uptime Kuma', 'Watches everyone', [0.01, 0.11, 0.09, 9 * DAY]),

  app('immich', 'daily', 'cameraleon', 'Immich', 'Your photos', [0.06, 0.55, 0.52, 9 * DAY], {
    update: { from: '2.6.0', to: '2.6.1', risk: [], copy: COPY, notes: true },
    handed: []
  }),
  app('vault', 'daily', 'padillo', 'Vaultwarden', 'Passwords', [0.01, 0.12, 0.2, 23 * DAY]),
  app('paperless', 'daily', 'pagolin', 'Paperless', 'Letters and bills', [0.02, 0.36, 0.27, 16 * DAY], {
    update: {
      from: '3.1.0',
      to: '3.1.1',
      risk: [
        'It keeps files inside its container, and the new one starts without them: /opt/scripts/rename.sh. If they matter, give them a volume first.'
      ],
      copy: COPY,
      notes: true
    }
  }),
  app('homeassistant', 'daily', 'beavolt', 'Home Assistant', 'Lights and heating', [0.07, 0.34, 0.38, 4 * DAY]),
  app('wiki', 'daily', 'slowtome', 'BookStack', 'How everything is set up', [0.01, 0.33, 0.18, 23 * DAY], { quiet: 2 * DAY }),

  app('jellyfin', 'media', 'projelly', 'Jellyfin', 'Movies and shows', [0.84, 0.41, 0.35, 23 * DAY]),
  app('seerr', 'media', 'pelipost', 'Seerr', 'Movie and show requests', [], { up: false, needs: ['jellyfin'], logs: true }),
  app('komga', 'media', 'panelpede', 'Komga', 'Comics and books', [0.02, 0.38, 0.29, 23 * DAY], {
    undo: { from: '1.24.4', to: '1.24.3', at: now - 26 * HOUR, copy: 'komga-1', says: SAYS }
  }),
  app('music', 'media', 'orchestrich', 'Navidrome', 'Your music', [0.02, 0.18, 0.39, 23 * DAY]),
  app('qbittorrent', 'media', 'cratecrab', 'qBittorrent', 'Downloads', [0.09, 0.33, 0.86, 12 * DAY]),

  app('pc', 'workshop', 'pandafk', 'Gaming PC', 'Sleeps until somebody wakes it', [], { machine: 'pc', up: false, sleeps: true }),
  app('ollama', 'workshop', 'parrompt', 'Ollama', 'Runs AI models at home', [0.22, 0.48, 0.44, 2 * DAY]),
  app('ntfy', 'workshop', 'dingbat', 'ntfy', 'Alerts to your phone', [0.01, 0.08, 0.1, 23 * DAY]),
  app('forgejo', 'workshop', 'anvileetle', 'Forgejo', 'Keeps the code', [0.01, 0.22, 0.25, 23 * DAY], {
    update: { from: '16.0.0', to: '16.0.1', risk: [], copy: COPY, notes: true }
  }),
  app('n8n', 'workshop', 'ferrelay', 'n8n', 'Passes work around', [0.02, 0.29, 0.2, 23 * DAY])
]
/** On the server too, but nobody picked a creature for them yet. */
const WAITING = [
  ['nextcloud', 'Nextcloud', 'Files and calendars', 'daily', true],
  ['searxng', 'SearXNG', 'Private web search', 'workshop', true],
  ['mealie', 'Mealie', 'Recipes', 'daily', false],
  ['immich-db', 'immich-db', '', 'daily', true]
]

const HISTORY = [
  { id: 'seerr', name: 'Seerr', what: 'stop', at: now - HOUR, ok: false, text: 'Stopped' },
  { id: 'music', name: 'Navidrome', what: 'stop', at: now - 9 * HOUR, ok: true, text: 'Back after 2 minutes' },
  { id: 'komga', name: 'Komga', what: 'update', at: now - 26 * HOUR, ok: true, text: 'Updated from 1.24.3 to 1.24.4' },
  { id: 'n8n', name: 'n8n', what: 'restart', at: now - 75 * HOUR, ok: true, text: 'Restarted from this page' }
]
const LOG = {
  trouble: true,
  lines: [
    'could not open the database, trying again in 5 seconds',
    'could not open the database, trying again in 10 seconds',
    'sign in to the film service refused, key [hidden]',
    'gave up after 5 tries, stopping with an error'
  ]
}
/** Made up, like everything here. The real ones come from the makers of each app. */
const ERRORS = {
  at: now - 3 * HOUR,
  apps: [{ name: 'Navidrome', lines: ['level=error msg="Could not read tags" file=/music/old/side-b.ogg'], more: 0 }],
  others: 0
}
const NOTES = {
  immich: {
    from: '2.6.0',
    careful: ['Must be updated together with the app on your phone. An older app shows no new photos until then.'],
    security: [],
    new: ['Albums can be sorted by the place where the photos were taken.', 'Search finds words that stand in a picture.'],
    fixed: ['Videos from an old camera play again.'],
    releases: [
      {
        version: '2.6.1',
        time: now - 2 * DAY,
        text: 'Made up for this demo.\n\nNew\n- Albums can be sorted by the place where the photos were taken.\n- Search finds words that stand in a picture.\n\nFixed\n- Videos from an old camera play again.\n- The date under a photo no longer jumps by a day.'
      }
    ]
  },
  paperless: {
    from: '3.1.0',
    careful: [],
    security: ['Closes a security gap in how mail attachments are opened.'],
    new: ['A letter with several pages can be split where you tap.'],
    fixed: ['Scans that lie on their side are turned the right way.'],
    releases: [
      {
        version: '3.1.1',
        time: now - 5 * DAY,
        text: 'Made up for this demo.\n\n- Closes a security gap in how mail attachments are opened.\n- A letter with several pages can be split where you tap.\n- Scans that lie on their side are turned the right way.'
      }
    ]
  },
  forgejo: {
    from: '16.0.0',
    careful: [],
    security: [],
    new: [],
    fixed: ['Large files no longer time out while they are sent.'],
    releases: [
      { version: '16.0.1', time: now - DAY, text: 'Made up for this demo.\n\n- Large files no longer time out while they are sent.' }
    ]
  }
}
const STEPS = {
  wake: ['Sending the signal', 'Waiting until it answers', 'Waiting until it answers'],
  restart: ['Restarting', 'Checking that it works'],
  update: ['Downloading the new one', 'Stopping the old one', 'Starting the new one', 'Checking that it works'],
  undo: ['Putting the old one back', 'Checking that it works']
}
const wait = ms => new Promise(done => setTimeout(done, ms))

function demoSource() {
  const sourceOf = id => (['host', 'heat'].includes(id) ? id : id === 'pc' ? PC : `docker/${id}`)
  const picked = new Map(APPS.map(a => [sourceOf(a.id), a]))
  const all = new Map(APPS.map(a => [sourceOf(a.id), a]))
  for (const [id, name, does, habitat, up] of WAITING)
    all.set(sourceOf(id), app(id, habitat, null, name, does, up ? [0.02, 0.2, 0.2, 5 * DAY] : [], { up }))
  const running = new Map() // id of an app, to its job
  const line = [] // the updates that wait: { id, app }
  const nightly = { id: 'job/nightly', title: 'Nightly backup', state: 'failed', at: now - 5 * HOUR }
  let count = 0
  let tell = () => {}

  const settings = () => ({
    habitats: HABITATS,
    apps: [...picked].map(([source, { machine = 'docker', use: _, ...a }]) => ({
      ...a,
      source,
      machine: ['heat', 'pc'].includes(machine) ? null : { kind: machine },
      open: machine === 'docker' ? SITE : ''
    }))
  })
  const seen = () =>
    Object.fromEntries(
      [...picked.values()].map(({ id, up, heat, quiet, use: [cpu, mem, disk, uptime] }) => [
        id,
        { up, heat, quiet, cpu, mem, disk, uptime }
      ])
    )
  const actions = () =>
    Object.fromEntries(
      [...picked].map(([source, { id, update, undo, logs }]) => [
        id,
        { restart: source.startsWith('docker/'), update, undo, logs, lately: {}, wake: source === PC }
      ])
    )
  const jobs = () =>
    new Map([...running, ...line.map(({ id, app }, i) => [app, { id, action: 'update', state: 'waiting', text: '', place: i + 1 }])])
  function send() {
    const now = settings()
    tell({
      link: 'live',
      buttons: { can: ['restart', 'update', 'logs', 'notes', 'errors'], off: [] },
      errors: ERRORS,
      problems: [],
      jobs: [{ ...nightly }],
      habitats: habitatsOf(now),
      look: { labels: false, location: null },
      others: [...all].filter(([source]) => !picked.has(source)).map(([source, a]) => ({ kind: 'docker', name: a.name, up: a.up, source })),
      residents: buildResidents({ settings: now, seen: seen(), actions: actions(), jobs: jobs(), live: true })
    })
  }

  return {
    note: 'A demo with a made up server. Press anything, nothing is real.',
    leftAt: now - 12 * HOUR,
    terminal: null,
    mountTerminal(root) {
      const refresh = () =>
        doorway(root, 'On your own server this opens its terminal, behind the login of the server. There is no server behind this demo.')
      refresh()
      return { refresh, show() {} }
    },
    start(onChange) {
      tell = onChange
      send()
    },
    why: async () => LOG,
    notes: async id => ({ page: SITE, more: 0, partly: false, ...NOTES[id] }),
    history: async () => HISTORY,
    async found() {
      const helper = id => id.endsWith('-db')
      return {
        found: [...all].map(([source, a]) => ({
          source,
          kind: source === 'host' ? 'node' : source === 'heat' ? 'heat' : source === PC ? 'pc' : 'docker',
          name: a.id,
          app: helper(a.id) ? null : a.id,
          title: a.name,
          does: a.does,
          state: a.up ? 'on' : 'off',
          habitat: a.habitat,
          helper: helper(a.id),
          within: null,
          id: picked.has(source) ? a.id : null
        })),
        problem: ''
      }
    },
    async change({ pick, drop }) {
      if (drop) picked.delete(drop)
      else {
        const a = Object.assign(all.get(pick.source), { creature: pick.creature, habitat: pick.habitat || all.get(pick.source).habitat })
        picked.set(pick.source, Object.assign(a, { sleeps: a.sleeps ?? !a.up }))
      }
      send()
      return { ok: true, id: pick ? all.get(pick.source).id : null }
    },
    async leave(app) {
      const at = line.findIndex(w => w.app === app)
      if (at >= 0) line.splice(at, 1)
      send()
      return { ok: true }
    },
    async runAgain() {
      nightly.state = 'running'
      send()
      wait(4 * STEP).then(() => {
        Object.assign(nightly, { state: 'ok', at: Math.floor(Date.now() / 1000) })
        send()
      })
      return { ok: true }
    },
    async act(id, action, onStep) {
      const busy = [...running.values()].some(job => job.state === 'running' && job.action !== 'wake')
      if (!busy || action === 'wake') return { ok: true, message: await work(id, action, onStep) }
      if (action !== 'update') return { ok: false, message: 'One thing at a time. Something else is still running.' }
      line.push({ id: `${++count}`, app: id })
      send()
      return { ok: true, waiting: true }
    }
  }

  async function work(id, action, onStep = () => {}, number = `${++count}`) {
    const a = all.get(sourceOf(id))
    const job = { id: number, action, state: 'running', text: '' }
    running.set(id, job)
    for (const text of STEPS[action]) {
      job.text = text
      send()
      onStep(text)
      await wait(STEP)
    }
    const at = Math.floor(Date.now() / 1000)
    const { update, undo } = a
    Object.assign(a, { up: true, use: a.use.length ? [...a.use.slice(0, 3), 60] : [0.05, 0.24, 0.31, 60], logs: false })
    if (action === 'update') Object.assign(a, { update: null, undo: { from: update.to, to: update.from, at, copy: `${id}-1`, says: SAYS } })
    if (action === 'undo') Object.assign(a, { undo: null, update: { from: undo.to, to: undo.from, risk: [], copy: COPY, notes: true } })
    const text = {
      wake: 'It is awake',
      restart: 'It is running again',
      update: `Updated to ${update?.to}, and it works`,
      undo: `Back on ${undo?.to}`
    }[action]
    HISTORY.unshift({ id, name: a.name, what: action, at, ok: true, text })
    Object.assign(job, { state: 'ok', text })
    const next = action !== 'wake' && line.shift()
    if (next) work(next.app, 'update', undefined, next.id)
    send()
    return text
  }
}

start(demoSource())
