/* Which creatures suit which app. Only a suggestion: nobody comes to the map unless somebody picks it (picker.js), and any app can have any creature.
 * Pure, no drawing. */

/** Apps that have their own creature, by id or name in small letters without spaces and signs. */
const OWN = {
  rackox: 'host server proxmox',
  thermoose: 'heat temperature',
  plattersnail: 'drives drivebox truenas openmediavault',
  pandafk: 'pc gamingpc',
  duplikit: 'backup backups proxmoxbackupserver pbs duplicati kopia borgmatic',
  rhinope: 'adguard adguardhome',
  adeater: 'pihole technitium technitiumdns nextdns',
  giragraph: 'monitoring prometheus grafana netdata beszel',
  dashmite: 'myspeed speedtesttracker',
  cameraleon: 'immich photoprism',
  padillo: 'vaultwarden vault bitwarden passbolt',
  pinchfly: 'firefly fireflyiii actualbudget actual',
  hoardle: 'karakeep hoarder linkwarden linkding',
  nibslug: 'boox notes booxnotes memos joplin obsidian trilium',
  slowtome: 'wiki bookstack wikijs outline docmost',
  projelly: 'jellyfin plex emby',
  pelipost: 'seerr jellyseerr overseerr',
  narwave: 'sonarr',
  dishund: 'radarr',
  truffind: 'prowlarr jackett',
  cratecrab: 'qbittorrent transmission deluge sabnzbd',
  vacuphant: 'maintainerr',
  boacrush: 'tdarr unmanic',
  panelpede: 'komga kavita',
  orchestrich: 'music musicgrabber navidrome lidarr',
  fleavision: 'blocktv isponsorblocktv',
  delegoat: 'hermes',
  molememo: 'meaning notesearch',
  dingbat: 'ntfy gotify',
  cloakoon: 'searxng searx',
  gawkoyle: 'changes changedetection',
  anvileetle: 'forgejo gitea gitlab',
  roostart: 'upsnap',
  beavolt: 'homeassistant haos openhab homebridge',
  stackamel: 'docker portainer dockge podman komodo',
  badgeway: 'tailscale wireguard wgeasy netbird zerotier headscale',
  portcupine: 'nginxproxymanager npm npmplus caddy traefik proxy',
  meercam: 'frigate scrypted shinobi cameraui agentdvr',
  pagolin: 'paperless paperlessngx stirlingpdf',
  upossum: 'uptimekuma gatus',
  parrompt: 'ollama openwebui lmstudio localai',
  macursor: 'rustdesk rustdeskserver guacamole meshcentral',
  woolder: 'nextcloud nextcloudpi alpinenextcloud owncloud opencloud seafile syncthing',
  ferrelay: 'n8n nodered activepieces huginn'
}
const BY_APP = Object.assign(
  Object.create(null),
  Object.fromEntries(Object.entries(OWN).flatMap(([who, apps]) => apps.split(' ').map(app => [app, who])))
)

/** For an app that is not on the list: words in its name or in what it does, and who would suit it, best first. */
const JOBS = [
  [/\b(photos?|pictures?|gallery)\b/, 'cameraleon'],
  [/\b(cameras?|cctv|nvr|surveillance)\b/, 'meercam'],
  [/\b(passwords?|secrets?|logins?|sign.?on|sso)\b/, 'padillo badgeway'],
  [/\b(ads?|adblock|dns)\b/, 'adeater rhinope'],
  [/\b(vpn|tunnels?)\b/, 'badgeway'],
  [/\b(proxy|firewall|gateway|router)\b/, 'portcupine badgeway'],
  [/\b(backups?|snapshots?)\b/, 'duplikit'],
  [/\b(movies?|shows?|series|videos?|streaming|tv)\b/, 'projelly fleavision dishund narwave'],
  [/\b(music|songs?|podcasts?|audiobooks?|radio)\b/, 'orchestrich'],
  [/\b(downloads?|torrents?|usenet)\b/, 'cratecrab truffind'],
  [/\b(comics?|manga|e?books?|library|reading)\b/, 'panelpede slowtome'],
  [/\b(money|budget|finance|bills?|expenses?)\b/, 'pinchfly'],
  [/\b(documents?|papers?|pdfs?|scans?|invoices?)\b/, 'pagolin'],
  [/\b(notes?|journal|diary|writing)\b/, 'nibslug molememo'],
  [/\b(wiki|knowledge|docs|documentation|recipes?)\b/, 'slowtome'],
  [/\b(ai|llm|chat ?bot|assistant|models?)\b/, 'parrompt delegoat'],
  [/\b(home automation|smart home|lights?|sensors?|zigbee|mqtt)\b/, 'beavolt'],
  [/\b(automation|workflows?|automates?)\b/, 'ferrelay delegoat'],
  [/\b(containers?|stacks?|kubernetes)\b/, 'stackamel'],
  [/\b(uptime|status|health)\b/, 'upossum giragraph'],
  [/\b(monitoring|metrics|graphs?|logs?|dashboards?)\b/, 'giragraph upossum'],
  [/\b(remote|desktop)\b/, 'macursor roostart'],
  [/\b(files?|cloud|sync|storage|share|drives?|nas)\b/, 'woolder plattersnail'],
  [/\b(git|code|repositor(y|ies)|builds?)\b/, 'anvileetle'],
  [/\b(notifications?|alerts?|push|mail|e-?mail|messages?)\b/, 'dingbat pelipost'],
  [/\b(search|find)\b/, 'cloakoon molememo'],
  [/\b(links?|bookmarks?|save[sd]?)\b/, 'hoardle'],
  [/\b(speed|internet|network|wifi)\b/, 'dashmite portcupine']
].map(([words, who]) => [words, who.split(' ')])

/** The machine itself has its own three. */
const KINDS = { node: 'rackox', storage: 'plattersnail', heat: 'thermoose' }

const plain = text =>
  String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')

/** The creatures that suit something the hub found, best first. Often one, sometimes none. `thing` = { kind, app, name, title, does }, all but one may be missing. */
export function suits({ kind, app, name, title, does }) {
  const about = [title, name, does].join(' ').toLowerCase()
  const own = [KINDS[kind], ...[app, title, name].map(word => BY_APP[plain(word)])].filter(Boolean)
  return [...new Set([...own, ...(own.length ? [] : JOBS.filter(([words]) => words.test(about)).flatMap(([, who]) => who))])]
}

/** One creature for each thing that still has none, nobody twice: Map of `source` to creature id. `free` = ids that nobody picked yet. */
export function pairUp(things, free) {
  const left = new Set(free)
  const pairs = new Map()
  for (const place of [0, 1, 2, 3])
    for (const thing of things) {
      const who = suits(thing)[place]
      if (pairs.has(thing.source) || !left.has(who)) continue
      pairs.set(thing.source, who)
      left.delete(who)
    }
  return pairs
}

export const APPS_WITH_THEIR_OWN = BY_APP
