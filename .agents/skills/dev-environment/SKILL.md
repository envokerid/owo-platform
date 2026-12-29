---
name: dev-environment
description: Use when asked to start, stop, check or fix the local development environment, run the app from this repository, or get live reload working.
---

# Development environment

`dev-env.sh` beside this file runs the backing services and a live-reload server in Docker. It uses its own Compose project, `platform-dev`, and publishes ports on one private address only.

## Safety

- **Do not start `dev/docker-compose.yaml` directly on a server.** It publishes every port, including the database without a password, on all network interfaces.
- **Do not point this at data from an older version.** Starting this version upgrades the workspaces for good. The script refuses a database volume that it did not make. Never set `DEV_PROJECT` to the name of a Compose project that holds real data.
- **Never run `down -v`** or delete volumes unless the user asks for the data to be deleted.

## Before the first start

Docker with Compose 2.24 or newer, Node 24, `git`, `curl` and `openssl`. Tested on Linux only. Allow 30 GB of free disk and 16 GB of memory; once running, it uses about 6 GB. No GitHub token is needed, although the README asks for one.

Run from the repository root, in this order:

```bash
nvm use                                            # Node 24
node common/scripts/install-run-rush.js install
node common/scripts/install-run-rush.js build
node common/scripts/install-run-rush.js validate   # the dev server's type check needs its output
.agents/skills/dev-environment/dev-env.sh images   # builds the service images, about 10 minutes
```

The browser's machine must know `huly.local`. The script prints the address to use; on Linux it is normally `172.17.0.1`. Ask the user to add it, because it needs root:

```bash
echo "172.17.0.1 huly.local" | sudo tee -a /etc/hosts
```

A headless Chrome can do without it: `--host-resolver-rules="MAP huly.local 172.17.0.1"`.

## Start, check, stop

```bash
cd "$(git rev-parse --show-toplevel)/.agents/skills/dev-environment"
./dev-env.sh up                 # start, and wait for the page (2 to 3 minutes)
./dev-env.sh status
./dev-env.sh logs devserver     # or any service; without a name, all of them
./dev-env.sh restart front      # without a name, everything
./dev-env.sh stop               # keeps containers and data
./dev-env.sh down               # removes containers, keeps data
```

| Address | What |
| --- | --- |
| http://huly.local:8080 | App with live reload. Use this one |
| http://huly.local:8087 | App as built into the `front` image |
| http://huly.local:3000 | Accounts |
| http://huly.local:8000 | Message queue console |

Set `DEV_BIND` to another private address of this machine to move all ports there. `SECRET` signs logins. The script makes one and keeps it in `~/.config/platform-dev`; changing it signs everyone out.

**Browser on another computer:** forward the ports over SSH and point `huly.local` to `127.0.0.1` there.

```bash
ssh $(for p in 8080 8087 3000 3332 3078 4030 8096 4009 4004 1080 4017; do printf -- '-L %s:172.17.0.1:%s ' $p $p; done) USER@SERVER
```

## Check that it works

1. `./dev-env.sh status` shows every service running and `200` for both pages.
2. Open http://huly.local:8080, choose "Sign up", then "Sign up with password". No email is sent. Create a workspace and wait for it to open.
3. Change visible text in a `.svelte` file under `plugins/`. The page updates in 10 to 20 seconds without a reload. Undo the change.

## After code changes

- **Browser code** (`plugins/`, `packages/`): nothing to do, the dev server picks it up.
- **A service**: rebuild its image and start again, for example `./dev-env.sh images account && ./dev-env.sh up`.
- **`models/`**: rebuild `transactor` and `workspace`, then `up`.
- **New dependencies or a pull**: run the install, build and validate steps again.

## Optional extras

Give the options on every `up`; without them the extras are removed again.

**Meetings:** `./dev-env.sh images love`, then `./dev-env.sh up --meetings`. This adds LiveKit and the meeting service, which needs `LIVEKIT_PROJECT`; the script sets it. Browsers only allow the microphone and camera on https or `localhost`, so start Chrome with `--unsafely-treat-insecure-origin-as-secure=http://huly.local:8080`. Ports 8097, 7880, 7881 and 7882/udp must be reachable from the browser; SSH does not forward the last one, LiveKit then uses 7881.

**AI chat, translation and summaries:** `./dev-env.sh images ai-bot`, then `./dev-env.sh up --ai`. No key is needed here: a workspace owner sets the provider, API key and model in the app, in Settings > Inference. Messages are sent to that provider. `OPENAI_API_KEY`, `OPENAI_BASE_URL` and `OPENAI_MODEL` are optional and set a default for workspaces without their own settings. Transcription is not part of this script: it also needs `services/ai-bot/love-agent` and a Deepgram key.

## When it fails

| What you see | Fix |
| --- | --- |
| `Set SECRET in the environment` | Compose was started by hand. Use the script |
| `status` says `not running` right after the start | Some services restart a few times until the database and queue answer. Check again after a minute, then read that service's logs |
| `stream` restarts with `conflicting Schema URL` | It was started without `compose.yaml`, which turns its tracing off |
| `port is already allocated` | Another copy of the app is running. Stop it if the user agrees, or set `DEV_BIND` |
| A page or call to `huly.local` fails, but `status` shows `200` | `huly.local` is missing in the hosts file of the browser's machine |
| Services cannot reach each other with `DEV_BIND=127.0.0.1` | On Linux, containers cannot reach that address. Leave `DEV_BIND` unset |
| Type errors about missing modules in the dev server | Run `validate` again |
| `Cannot find module 'sass'` | The dev server was started by hand in a container. `compose.yaml` sets the `NODE_PATH` it needs |
| `options.proxy should be an array` | The checkout is the plain s0.7.446 release. Use a branch with our fixes |
| The dev server compiles once, then hangs on every edit and uses more and more memory | Older code in a path with a dot folder, such as `~/.capy/...`. This branch's type check does not have the problem. For older code, use a checkout outside any dot folder |
| Meeting service stops with `Missing env variables: LIVEKIT_PROJECT` | It was started by hand. Use `up --meetings` |
| A build fails on code that is correct | Delete `common/temp/build-cache` and build again |
