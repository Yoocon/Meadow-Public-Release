# What changed

Newest first, with the day each version was finished. 2.8.0 is the first public one: the versions before it ran at home or were only tried out, and their code is not in this repository. The version number stands in one place, the file `VERSION`.

## 2.8.0 beta, the first public version (December 26, 2026)

- **One line installs it,** also on Proxmox, and the same line updates it.
- **Updates on Proxmox:** containers from the community scripts get the same Update button, with a backup of the container before each one. Off until you switch it on.
- **Jobs that failed:** a backup or another regular job that ended with an error shows on the page, and on your phone if alerts are on.
- **New errors in the logs:** a look once a day, off until you switch it on, that tells only what was not there before.
- The four places have the same names everywhere, and a server without a temperature sensor says so.
- Fixed: installing from a folder that is a link could delete the `.git` of the real one.
- Fixed: on Proxmox, an app in the settings file without a name was called by its number.

## 2.7.0 beta (December 26, 2026, not released)

- **Patch notes before you update:** the card of an app says what is new, with what you have to know first on top. Off until you switch it on, because it asks GitHub or Codeberg.
- **One settings file:** write your apps, names, places and buttons into `settings.conf` and let `meadow apply` read it. A mistake changes nothing and is named with its line.
- **Nine new creatures:** Thermoose, Duplikit, Rhinope, Giragraph, Truffind, Vacuphant, Orchestrich, Dingbat and Pandafk, each with moves of its own. They were drawn for this project and take the place of nine from the version at home.
- **A ready made image,** for amd64 and arm64, and a page with a made up server to try changes on.
- `meadow port` changes the number behind the address.
- Fixed: two creatures close together could keep a third one bouncing on their heads forever.

## 2.6.0 beta (December 25, 2026, not released)

It brought what 2.4.2 to 2.4.5 have, below, to the version for other people.

- **You see what is happening.** Whatever runs stands on top of the Updates tab with its step and a moving bar, also when another phone started it. How it ended stays there until you tap it away.
- **The page loads itself anew** after an update of the hub, as soon as nothing would be lost by it.
- **Wake it:** a button for one computer in your network that is switched off, once you set it up.
- **Run again:** when a regular job like a backup ended with an error, one button starts it once more. Only for the jobs you named.
- **The notice board** on Workshop hill opens the history.
- **A richer land:** a stream runs along the front, with reeds, stones and water lilies. Each place has plants and small things of its own, and the grass and the paths show their grain.
- **Five creatures drawn anew:** those for backups, the ad blocker, monitoring, Maintainerr and Page watch.
- The settings say which version it is.

## 2.5.0 beta (December 24, 2026, not released)

A beta: it runs on Docker, but nobody has tried it on a real Proxmox yet.

- **For any home server:** it finds the containers of Docker, or the containers and VMs of Proxmox, by itself. Before, it was written for one server only.
- **One command installs it, one removes it,** and `meadow undo` brings back the version from before an update.
- **An empty ranch to start with:** you pick a creature and choose what it looks after.
- **Buttons are off** until you switch them on, one kind at a time.
- **Undo for updates:** the old container waits for a week, and an update that does not work is taken back by itself.
- **A warning before an update** when an app keeps files inside its container that the new one would not have.
- **A login in two halves,** so that another program on the same server can't use its cookie.
- A scene that wandered off while the view was on its way is followed, and singers show their notes again.

## 2.4.5 (December 25, 2026)

- The creatures for Maintainerr and Page watch drawn anew.

## 2.4.4 (December 25, 2026)

- **Wake it** and **Run again,** the two buttons that 2.6.0 has too.
- The notice board on the map opens the history.
- The creatures for backups, the ad blocker and monitoring drawn anew.

## 2.4.3 (December 24, 2026)

- **A richer land:** the stream along the front, stone paths, clover and small things for each place. Nobody walks into the water.

## 2.4.2 (December 24, 2026)

- **What runs now** stands on top of the Updates tab, and an update that waits can be cancelled.
- The page loads itself anew after an update of the hub.

## 2.4.1 (December 24, 2026)

- **Updates wait in line.** Press Update on several apps and they run one after another, also when the page is closed. When one fails, the line stops and says so.
- On an iPhone the keyboard no longer hides the box you type in.

## 2.4 (December 24, 2026)

- **Update buttons** with a question first, a warning where one is due, and Undo.
- **A password of its own** for the hub. A phone stays signed in.
- **"While you were away":** one line about what happened since your last visit.
- **Alerts on the phone** when something is really wrong, and once more when it is good again.
- **You choose who lives on the ranch.** Twelve new creatures for common apps.
- The creatures do things together: a totem pole, a dance around a fire, a parade. An app that nobody used all day takes a nap.

## 2.3 (December 24, 2026)

- **No buttons on top of the map any more.** Signposts lead to the places. The board of a place turns red when somebody there needs help, and a red balloon shows where.
- The buildings show what they are for. Small boards with names are a setting.
- The light follows the real sun, and the strip behind the phone's clock has the colour of the sky.
- The map draws 60 pictures a second in use and 30 at rest, which spares the battery.

## 2.2 (December 24, 2026)

- **The same page on a computer,** with mouse, wheel and keyboard, and the terminal beside the map.
- An app that stops turns red after about 15 seconds, before it was 85.

## 2.1.1 (December 24, 2026)

2.0 and 2.1 were steps on the way to it, on the same day.

- **The ranch:** four places with 32 creatures in low poly, and each one acts out how its app is doing.
- A card for every app, with the terminal and Undo.
- The server map, and copy and paste in the terminal.
- Fixes from a first review of all code.

## 1.0 (December 24, 2026)

- The first version: one page with the state of every app, updates, restarts and a terminal.
