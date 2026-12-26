# Safety

## Found a hole?

Please don't open an issue for it. Go to the **Security** tab of this repository and press **Report a vulnerability**. Only the people who look after Meadow can read that.

Say what somebody could do with it, how to repeat it, and which version you have (it is in the settings of the page). Leave out your own passwords and addresses. This is a hobby project, so an answer can take a few days.

Only the newest version gets fixes.

## What counts

- Getting past the login, or doing more than the buttons that are switched on.
- Getting from the web part, the one that people reach, to the Docker socket, to root, or to the login at Proxmox.
- Reaching the hub from the internet, although it should turn such visitors away.
- Making the page run somebody else's script, for example with the name of a container or with the release notes of an app.
- Secrets that show up in the log lines on a card, in an alert, or in the hub's own log.

## What is known and stays that way

- Whoever has the password can press every button that is switched on. There is one password and there are no users with fewer rights.
- Over plain http, somebody in your own network can read along. Use https, as the [readme](README.md#safety) says.
- On Proxmox, while `meadow allow update` is on, a small script runs as root when the helper asks for an update. It takes the number of a container from the community scripts and nothing else. The update itself is their code, and it runs in that container, never on the host.
- On Docker the helper holds the Docker socket, and that is as good as root on this server. That is why it has no network and answers only a short list of questions.
- Anybody who is root on the server can do everything with the hub too.
