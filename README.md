# Meadow (beta)

**This is a beta.** It has been tried on Docker, and in a test VM with Proxmox VE 9. Few people have used it so far, so expect a rough edge, and please [say what you see](#report-a-bug). What changed in each version stands in the [changelog](CHANGELOG.md).

A home server mostly tells you how it is doing in lists and graphs. Meadow makes it a place: every app is a small creature on a ranch, and one look says whether all is well.

![The ranch on a computer: a barn, signposts and creatures with the names of apps](docs/pictures/computer.jpg)

**How it works:** Meadow runs on your server and finds your Docker containers, or your Proxmox containers and VMs. You pick a creature for each. It works while its app is busy, naps when nothing goes on, sweats when it gets tight, and waves when something is wrong. Tap it to see why, and to restart or update the app.

| The ranch | A card | Updates | What is new |
|---|---|---|---|
| ![The ranch on a phone](docs/pictures/phone-map.jpg) | ![The card of an app that stopped, with a Restart button](docs/pictures/phone-card.jpg) | ![The list of updates](docs/pictures/phone-updates.jpg) | ![The patch notes of an app, before the update](docs/pictures/phone-notes.jpg) |

It needs no account and collects nothing. It asks somebody outside only for things you switch on: where your images come from for updates, GitHub or Codeberg for patch notes, and the maker of your browser for alerts.

<!-- The spot for your own words about AI. Put them in place of the paragraph below -->
**This project was built by AI:** the code was written by Claude, together with the person who runs it at home, who decided what it should be and tried it. It was tested and reviewed on the way, also by AI. Judge it like any other program that you let near your server.

## Install

You need a server with Docker and its Compose plugin, or with Proxmox VE 8 or 9. Paste this line there:

```sh
bash -c "$(curl -fsSL https://raw.githubusercontent.com/Yoocon/Meadow-Public-Release/main/get.sh)"
```

- **On Proxmox**, choose your server on the left, then **Shell**, and paste it there. You are root already.
- **On a server with Docker**, put `sudo` in front if you are not root.

It downloads the newest release, asks for a password, starts the hub and says where to look, like `http://192.168.1.20:8090/`. On an iPhone, open that in Safari and choose Share, Add to Home Screen.

The ranch is empty at first. Press **Add a creature**, pick one, and choose which app, container or VM it looks after.

**To update**, paste the same line again. Password, creatures and settings stay, and `meadow undo` goes back to the version before.

**Rather write it all down in one file?** Put your apps, names and buttons into a `settings.conf` and run `meadow apply settings.conf`. [Make it yours](docs/MAKE-IT-YOURS.md) goes through every setting with an example.

<details><summary>With the ready made Docker image</summary>

Save [compose.ready.yaml](compose.ready.yaml) as `compose.yaml` in an empty folder, and there:

```sh
docker compose up -d
docker compose logs helper      # the password is in there, only the first time
```

This differs from `install.sh`:

- There is no command `meadow` and no settings file. The buttons are a line in `compose.yaml`, the rest you do in the page. [What stands in for what](docs/MAKE-IT-YOURS.md#with-the-ready-made-image).
- You update with `docker compose pull && docker compose up -d`. There is no `meadow undo`: to go back, write the older version in place of `latest`.
- There is no terminal in the page.

The image is for ordinary servers (amd64) and for the Raspberry Pi and the like (arm64). Nobody has tried the arm64 one on a real device yet.

</details>

<details><summary>From a clone or a download, without the line</summary>

Get this folder onto the server, with `git clone https://github.com/Yoocon/Meadow-Public-Release.git` or from the releases, and run `bash install.sh` in it as root. To update, get the newer version and run it again.

</details>

<details><summary>Built by Docker Compose from this folder</summary>

`docker compose up -d --build` works too. The password is in the log then: `docker compose logs helper`. The command `meadow` comes only with `install.sh`.

</details>

## What it can do

| | Docker | Proxmox |
|---|---|---|
| See what runs, how much it uses, and the temperature | yes | yes |
| Find the apps by themselves and open them | yes | yes, also inside containers and VMs, when they have a web page |
| Restart | each container | each container or VM as a whole |
| Update | yes, with Undo for a week | containers from the [community scripts](https://community-scripts.org), with a backup before each update |
| Show what is new in an app before you update it | yes, when its image says where its code lives | no |
| Show the last log lines, without secrets | yes | no |
| Say when a regular job failed, like a backup | containers that do their work and end | its own backups, and the services of the host |
| Look once a day for errors in the logs that were not there before | yes | in the log of the host |
| Alerts on the phone, and "While you were away" | yes | yes |
| Wake a computer in your network | yes | yes |
| Run a regular job again, like a backup | a container that does its work and ends | a service of the host |
| A terminal on the server | yes | yes |

**Everything that changes your server is off** until you switch it on. These commands need root, so with Docker you may have to put `sudo` in front:

```sh
meadow allow restart
meadow allow update               # looks for newer versions twice a day
meadow allow logs
meadow allow notes                # what is new in an app. Asks GitHub or Codeberg
meadow allow errors               # looks once a day for new errors in the logs
meadow alerts on                  # needs https
meadow terminal on --user anna    # needs https, and never root
meadow wake on "Gaming PC" aa:bb:cc:dd:ee:ff 192.168.1.50:445
meadow again add nightly-backup "Nightly backup"
meadow help                       # the rest
```

On Docker an update can be taken back for a week. That brings back the program, **not its data**, so make a backup before a big jump. On Proxmox a backup of the whole container comes first, and it is put back when the update fails. [How updates and Undo work](docs/MAKE-IT-YOURS.md#updates-and-undo), [waking a computer](docs/MAKE-IT-YOURS.md#wake-a-computer), [running a job again](docs/MAKE-IT-YOURS.md#run-a-job-again).

## Safety

This hub can restart and update your apps, so take a minute for this part.

- **Keep it at home.** It answers only to addresses of a home network or a tailnet, and turns visitors from the internet away, also when a proxy or tunnel brings them in. Never open its port on your router.
- **Use https if you can.** Over plain http, somebody in your own network could read along, your password too. Tailscale does it with one command, `tailscale serve --bg 8090`, and so does a reverse proxy with a certificate that sends `X-Forwarded-Proto: https`. Alerts and the terminal only work over https.
- **The part people reach has no power.** It passes each question on to a helper, which checks the login itself. The helper has no network address. On Docker it holds the Docker socket and has no network at all; on Proxmox it has a login of its own that can only look, until you allow restarts. Two small scripts there run as root, each only while you switched on what it is for: one starts the regular jobs you named and nothing else, the other updates containers from the community scripts and nothing else.
- **The password** is kept as a scrypt hash. Five wrong ones lock an address out for 15 minutes, 60 lock everybody out for as long. Forgot it? `meadow password`.
- **The terminal** is a login over SSH behind the login of the hub, with the password of that user every time.
- **Patch notes** are fetched by the web part, from GitHub or Codeberg only. They are shown as plain text, never as a page of somebody else.
- **Alerts** go through the push service of your browser's maker, encrypted, so it can't read them.

Who has the password of the hub and the buttons you switched on can stop your apps. Give it to nobody you would not give those buttons to.

## What it can't do

- It has not been tried on many servers yet. It was tested on Docker 29 and on Proxmox VE 9.3 in a VM.
- It is for one household: one password, no users with different rights.
- It looks at one server. An app on another machine can be watched by its web address.
- It makes no backups.
- Podman, Kubernetes and Docker on Windows or Mac were not tried.

## Coming next

Ideas, not promises. Open an issue, or give a thumbs up to one that is there, to say what you would use first.

- **Uptime Kuma:** creatures that react to the checks you already have there.
- **PatchMon:** how many of your machines wait for system updates.
- **Prometheus:** the numbers of Meadow, for your own charts in Grafana.

## Remove it

```sh
meadow remove
```

That takes away the hub, its password, your choices, its login at Proxmox and the old versions it kept for Undo. Your apps stay as they are. Things that were installed for it stay: `python3-cryptography` on Proxmox, if you switched alerts on there.

## Report a bug

Open an issue and say what you did, what happened, and what you expected. Add whether it is Docker or Proxmox, and what `meadow status` says. Leave out passwords, addresses and names.

If it is about safety, please don't describe it in public. [SECURITY.md](SECURITY.md) says how to tell it.

## For developers

Plain JavaScript and WebGL2 without a build step, and Python's standard library. No packages to install.

| Folder | |
|---|---|
| `page/js` | the windows: tabs, cards, settings |
| `page/ranch` | the ranch: creatures, scenes, drawing |
| `server` | `web.py` answers the page, `helper.py` looks and presses. [docs/API.md](docs/API.md) says what they tell each other |
| `terminal` | the terminal, which is off by default |
| `settings.example.conf` | everything that can be set. `server/settings_file.py` reads it |
| `get.sh` | the line that installs: it fetches a release and runs `install.sh` |
| `demo` | the page with a made up server: `python3 -m http.server`, then open `/demo/` |
| `tools` | paints the creatures |
| `tests` | see below. GitHub runs most of them on every push |

```sh
npm test                                            # page and ranch, a few minutes
python3 -m unittest discover -t . tests/server      # the server
python3 tests/install/test_docker.py 8090 <password>  # an installed hub. Only on a machine without other containers
```

`npm run bake` paints the creatures anew after a change to one of them. [Make it yours](docs/MAKE-IT-YOURS.md#change-the-code) says which file does what.

## Thanks

The idea of a server that lives, and the start of this project, came from [hermes-living-skins](https://github.com/klvnblst/hermes-living-skins) by klvnblst. The font is Pixelify Sans. See [THIRD-PARTY.md](THIRD-PARTY.md).

License: [MIT](LICENSE). What changed: [CHANGELOG.md](CHANGELOG.md).
