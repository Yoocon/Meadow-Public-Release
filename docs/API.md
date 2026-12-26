# What the page asks, and what the server answers

The page (`page/`) and the server (`server/`) only meet here. `demo/demo.js` gives the same answers from made up data.

**The login has two halves.** `POST /api/door/login` with `{"password"}` sets a cookie and answers `{"key"}`. The page keeps that key and sends it as `X-Meadow-Key` with every question, because a cookie also reaches other programs on the same server. Without both halves every answer is `401 {"error"}`, and the page loads again, which shows the login. Whatever changes something is a `POST` with JSON from this very page (`Origin`). A refusal has a sentence to show in `error`.

| Question | Answer |
|---|---|
| `GET /api/settings` | what is on the map: `habitats`, `apps`, `terminal` (its address or null), `look` |
| `GET /api/status` | how everything is: `apps`, `others`, `problems`, `settings` (a short word that changes when the settings do) |
| `GET /api/found` | what a creature can stand for: `found`, `looking`, `problem` |
| `GET /api/door` | what may be pressed and what runs: `apps`, `jobs`, `halt`, `wake`, `again`, `can`, `off` |
| `GET /api/history` | `entries` of the last week: `{at, app, what, ok, text}`, `what` is restart, update, undo, stop or job |
| `GET /api/why?app=` | the last log lines of an app, without secrets: `{lines, trouble}` |
| `GET /api/notes?app=` | what is new in an app that has an update, from its makers: `{from, page, careful, security, new, fixed, more, partly, releases}`, all plain text, or `{error}` |
| `POST /api/picks` | `{"pick": {source, creature, …}}` or `{"drop": source}`. Answers with the new settings |
| `POST /api/door/act` | `{app, action, version, copy}`. `202 {"id", "state"}`, then look for the job in `/api/door` |
| `POST /api/door/password` | `{now, password}`. Ends every other login |
| `POST /api/door/logout` | `{"everywhere": true}` ends all of them |
| `GET /api/alerts` | the public `key` for alerts, when they are switched on |
| `POST /api/alerts` | `{"add": subscription}`, `{"remove": endpoint}` or `{"test": endpoint}` |

## A thing that was found

`{source, kind, number, name, app, title, does, state, habitat, helper, within, id}`

- `source` is its key, like `docker/jellyfin`, `lxc/101` or `qemu/102:sonarr` (an app in a VM). Send it back as it is.
- `kind`: `docker`, `lxc`, `qemu`, `app` (inside a container or VM), `node` (the server), `storage`, `heat`, or `web` (an address that somebody typed).
- `name` is what it is called on the server. Anybody can choose that, so it is only ever shown as text.
- `app`, `title` and `does` come from `server/apps.json` when it is a known app.
- `helper` is a database or the like, `within` the source it runs in, `id` its id on the map or null.

## A pick

`source` and `creature` are needed. `name`, `does`, `habitat`, `open`, `guide` and `needs` (ids it relies on) are as found when they are left out. One creature stands for one thing. The server keeps the word for the creature and does not know what it looks like.

In the settings an app also has `machine` (`{kind, number}`), `action` (what the buttons send as `app`), `shares` (how many other apps are in the same machine and restart with it), `sleeps` (it was off when it was picked, so off is no alarm), and `heat_limits`.

## How an app is

`{up, cpu, mem, disk, uptime, heat, gone, place}`. Shares go from 0 to 1, `uptime` is in seconds, `heat` in degrees Celsius. A number that nobody measured is left out, and `up` is null when nobody can say.

The page also understands these, for a server that measures more: `failing` (share of the checks that failed lately), `cpu_usual`, `backup` and `quiet` (seconds since the last backup and the last use), and `handed` (work it gave to another app).

## Buttons

`apps` in `/api/door` has `restart` and `logs` (lists of what may be pressed), `lately` (when each was last restarted or updated), `update` (`{from, to, risk, copy, notes}` for each) and `undo` (`{from, to, at, copy, says}`). `risk`, `copy` and `says` are sentences for the question. `notes` is true when `/api/notes` can say something. `jobs` has the newest thing done to each app, as `{id, action, state, text, at}`, where `state` is `running`, `waiting`, `ok` or `failed`. An update waits while something else runs, and then has its `place` in line, 1 for the next one; the action `leave` takes it out. When one does not work, the line ends and `halt` says `{app, text, left}`, until `leave` with that app or the next press. `can` names the buttons this kind of server has, `off` the ones that are switched off.

`wake` is the computer that may be woken, always `pc/1`, or null. The action is `wake`, and it goes on next to everything else. In the list of things it has the kind `pc`, and it is on when the address that somebody set up answers.

`errors` has what the daily look found, or null: `{at, apps: [{name, lines, more}], others}`, all plain text. `failed` has the jobs that ended with an error and that nobody named for a button: `{key: {name, at}}`. A thing on the map whose last run failed has `failed` in `/api/status` too.

`again` has the regular jobs that may run again: `{"job/<name>": {title, state, at}}` with `state` `running`, `ok` or `failed`, all of the last run. The action `again` only starts one; how it goes is in the next answer.

`/api/status` says the `version` of the hub. A page that is open loads itself anew when that changes.
