# Make it yours

Everything you can set, one thing at a time, each with an example that works. All names and addresses here are made up.

There are two ways, and you can mix them:

- **In the page.** Press **Add a creature** and pick one. Everything about the creatures can be done there.
- **In a file.** Good when you have many apps, or want to keep your settings somewhere safe. Most of this page is about it.

## The settings file

Copy the example, change your copy, and let Meadow read it. With Docker you may have to put `sudo` in front of the last line:

```sh
cp /opt/meadow/current/settings.example.conf settings.conf
nano settings.conf
meadow apply settings.conf
```

A line with `#` in front does nothing. What isn't in the file stays as it is, so you can start with one line and add more later. When something is wrong, Meadow changes nothing and says which line it is. Nothing in it needs a password.

When the file is in the folder where you paste the line that installs Meadow, the first install reads it by itself.

## Your apps

Each app gets a part of its own. `app` and the name of its container start it (`docker ps` shows the names). On Proxmox write the number of the container or VM instead, like `[app 101]`.

```ini
[app jellyfin]
creature = Projelly
```

That is enough for an app that Meadow knows. The other lines are for changing what it found:

| You want | Write under the app |
|---|---|
| Another name | `name = Movie night` |
| Other words under the name | `does = Films and shows` |
| Another place on the ranch | `place = rose garden` (or `server ranch`, `main street`, `workshop hill`) |
| Another address behind **Open** | `link = https://films.example.com/` |
| A button to a page of your own | `guide = https://wiki.example.com/jellyfin` |
| Another creature | `creature = Fleavision` |

**An app that Meadow doesn't know** works the same way. It only needs a few more words from you:

```ini
[app my-own-program]
creature = Truffind
name = Recipe box
does = What we cook
place = rose garden
link = http://192.168.1.20:8200/
```

**Something on another machine** goes by its web address. Meadow then looks whether it answers:

```ini
[app https://nas.example.com/]
creature = Plattersnail
name = The NAS
```

**The server itself and its temperature** have names of their own:

```ini
[app this server]
creature = Rackox

[app temperature]
creature = Thermoose
```

**Leave an app off the ranch** by not giving it a creature. If it has one, tap the creature, then the button with its name, then **Take off the map**. The app keeps running. It is still listed on the server map, under Apps.

<details><summary>All creatures, and what they are meant for. Any of them can look after any app.</summary>

| At home in | |
|---|---|
| server ranch | Thermoose (how warm it runs), Rhinope (ad blocking), Duplikit (backups), Giragraph (monitoring), Rackox (the server itself), Plattersnail (drives and storage), Dashmite (internet speed), Stackamel (Docker and containers), Portcupine (reverse proxy), Adeater (ad blocking and DNS), Upossum (uptime checks), Badgeway (VPN) |
| rose garden | Padillo (passwords), Pinchfly (money), Hoardle (saved links), Nibslug (handwritten notes), Slowtome (wiki and guides), Cameraleon (photos), Beavolt (smart home), Woolder (files and cloud), Pagolin (paperwork), Meercam (security cameras) |
| main street | Vacuphant (tidying up), Truffind (searching for downloads), Orchestrich (music), Projelly (movies and shows), Pelipost (requests), Narwave (finding shows), Dishund (finding movies), Cratecrab (downloads), Boacrush (shrinking videos), Panelpede (comics and books), Fleavision (TV) |
| workshop hill | Dingbat (notifications), Pandafk (a gaming PC), Molememo (searching notes), Cloakoon (web search), Gawkoyle (watching pages for changes), Anvileetle (code), Roostart (waking a computer), Delegoat (an assistant that hands out work), Parrompt (AI models), Macursor (remote desktop), Ferrelay (automation) |

</details>

## Buttons

All of them are off at first. Switch on what you want to use:

```ini
[buttons]
restart = on
update = on
logs = on
notes = on
errors = on
```

- **restart** restarts an app. On Proxmox, the whole container or VM.
- **update** looks for newer versions twice a day and puts them in when you say so. On Docker for all containers, on Proxmox for those from the community scripts. [How that works](#updates-and-undo).
- **logs** shows the last lines of the log, with passwords and keys taken out. Docker only.
- **errors** looks once a day through the logs and shows errors that were not there in the last month, under Updates, with one message to your phone if alerts are on. The first day it only learns what is usual at your place. Passwords and keys are taken out, as in **logs**. On Docker it reads the logs of all containers, on Proxmox that of the host.
- **notes** shows what is new in an app before you update it. Docker only. For that the hub asks GitHub or Codeberg for the release notes, only when you open them. They see the address of your network and which app you asked about. An app whose image doesn't say where its code lives shows no notes.

One line does the same: `meadow allow restart`, and `meadow deny restart` takes it back.

## The hub itself

```ini
[hub]
port = 8123
alerts = on
terminal = anna

[map]
building names = on
latitude = 52.5
longitude = 13.4
```

- **port** is the number behind the address.
- **alerts** tells your phone when something is really wrong. It needs https. Then switch it on in the settings of the page, on each phone.
- **terminal** is a terminal in the page for one login of the server, never root. It needs https.
- **latitude** and **longitude** make the sun go down when it does at your place. They stay on your server.

## Wake a computer

```ini
[wake]
name = Gaming PC
card = aa:bb:cc:dd:ee:ff
answers = 192.168.1.50:445
creature = Pandafk
```

`card` is the address of its network card. `answers` is an address with a port that is open while the computer is on: 445 is right for most Windows computers, 22 for Linux. The creature sleeps while the computer is off, and its card has the button **Wake it**. The hub sends the signal over your network and waits up to four minutes for an answer.

The computer has to be ready for it: switch on "Wake on LAN" in its BIOS, and for Windows also in the settings of the network card. A cable works, Wi-Fi mostly does not.

## Jobs that failed

When a backup or another regular job ends with an error, the hub says so: under Updates, in the history, in "While you were away", and on your phone if alerts are on. You hear it once, and it is over when the next run works. There is nothing to set up. It looks at:

- **On Docker:** containers that do their work and end, so those without `restart: always` or `unless-stopped`. One that you stopped yourself doesn't count.
- **On Proxmox:** the backups of Proxmox, and services of the host.

It gives the name of the job and nothing from its log.

## Run a job again

When the last run of a regular job ended with an error, the hub says so and shows the button **Run again**. It starts only the jobs you name:

```ini
[run again]
nightly-backup = Nightly backup
```

- **On Docker** a job is a container that does its work and ends, like one that `docker start` runs every night.
- **On Proxmox** it is a service of systemd. For a script of your own, write `/etc/systemd/system/nightly-backup.service`, and let your timer or cron job start that service instead of the script:

```ini
[Service]
Type=oneshot
ExecStart=/root/backup.sh
```

## Updates and Undo

### On Docker

An update fetches the new image, stops the old container, and starts a new one with the same settings and volumes. When the new one does not run, the old one comes back by itself. When it does, the old container waits for a week, so you can go back.

Undo brings back the program, **not its data**. An app that changed its database on the first start may not be able to read it any more after that. So make a backup before a big jump. The hub says so when an app is a database, and when an app keeps files inside its container instead of in a volume.

It leaves alone what it can't update safely: containers without a name for their image, images made on your machine, and containers that share the network of another one.

### On Proxmox

Containers that you made with the [community scripts](https://community-scripts.org) have a command `update` inside. The button does the same as typing it there, with a net under it:

1. A backup of the whole container goes to a storage of yours. It stays there, so look now and then how full that is.
2. `update` runs in the container.
3. When that fails, the container is put back from the backup. What the app saved in between is lost then.

`meadow allow update` switches it on. When more than one storage takes backups, say which: `meadow allow update local`, or `backups = local` in the settings file. What an update said is in `journalctl -t meadow-update`.

A container gets the button when it runs, has the tag `community-script`, and its script says which version is the newest. Most do. The backup is not put back by itself when that would delete something: snapshots of the container, or a part of its data that you left out of backups. The question before the update says so.

Everything else, VMs too, you update as before, in its console.

### On both

Press Update on several apps and they wait in line, one after another, also when you close the page. When one does not work, the line stops there and the others stay as they are. After a restart of the hub nothing starts by itself.

## With the ready made image

The image comes without the command `meadow` and without the settings file. Do this instead:

| | |
|---|---|
| Buttons | `MEADOW_ALLOW: "restart update"` in `compose.yaml`, then `docker compose up -d` |
| Alerts | `MEADOW_ALERTS: "on"` in the same file |
| Port | the first number under `ports` |
| Apps, names, places | in the page |
| Password | in the settings of the page. Forgot it? `docker compose exec helper python3 /opt/meadow/server/helper.py new-password` prints a new one |
| Wake a computer | `docker compose exec helper python3 /opt/meadow/server/helper.py wake on "Gaming PC" aa:bb:cc:dd:ee:ff 192.168.1.50:445` |
| Run a job again | `docker compose exec helper python3 /opt/meadow/server/helper.py again add nightly-backup "Nightly backup"` |
| A newer version | `docker compose pull && docker compose up -d` |
| Back to an older one | write its version in place of `latest`, in both lines, then `docker compose up -d` |

There is no terminal in this one.

## Change the code

There is no build step. Change a file, run `bash install.sh` in this folder as root, and `meadow undo` brings back what you had. To see a change without a server, run `python3 -m http.server` in this folder and open `http://localhost:8000/demo/`.

Every file says on top what it is for. The ones you may want first:

| You want to change | Look in |
|---|---|
| How the page looks | `page/style.css` |
| What stands on a card | `page/js/card.js` |
| Which apps Meadow knows, and their usual ports | `server/apps.json`, one line for each |
| Which creatures are offered for an app | `page/ranch/cast.js` |
| How a creature moves | `page/ranch/movers.js` |
| The buildings and where they stand | `page/ranch/houses.js`, `page/ranch/world.js` |
| How often something happens on the ranch | `page/ranch/lively.js` |
| What the server measures | `server/docker_source.py`, `server/proxmox_source.py`, `server/box.py` |
| The made up server of the demo | `demo/demo.js` |

**A creature of your own** needs a model (start from a small one in `page/ranch/ours.js`), a line in `movers.js`, a home in `world.js`, a line in `roster.js`, and then `npm run bake`, which paints it. `npm test` says when one of them is missing.
