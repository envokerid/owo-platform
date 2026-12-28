#!/usr/bin/env bash
# Runs the development stack under its own Compose project, on a private address.
# Usage: dev-env.sh images|up|reload|status|logs|stop|restart|down   (see SKILL.md)
set -euo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
repo=$(git -C "$here" rev-parse --show-toplevel)
export DEV_REPO=$repo DEV_UID=${UID:-$(id -u)} DEV_GID=$(id -g)
export DEV_PROJECT=${DEV_PROJECT:-platform-dev}
state=${XDG_CONFIG_HOME:-$HOME/.config}/$DEV_PROJECT
export DEV_CONFIG=$state/config.json DEV_RELOAD=$state/reload

die() { echo "dev-env: $*" >&2; exit 1; }

# Containers reach each other through huly.local, so the ports have to be on an address that
# containers can reach. On Linux 127.0.0.1 is not one; the address of Docker's own bridge is,
# and it is not reachable from other machines.
if [ -z "${DEV_BIND:-}" ]; then
  if [ "$(uname)" = Linux ]; then
    DEV_BIND=$(docker network inspect bridge -f '{{(index .IPAM.Config 0).Gateway}}')
  else
    DEV_BIND=127.0.0.1
  fi
fi
export DEV_BIND
case $DEV_BIND in '' | 0.0.0.0 | :: | '[::]') die "DEV_BIND must be one private address, not every interface" ;; esac
if [ "$DEV_BIND" = 127.0.0.1 ]; then export DEV_HOST_IP=host-gateway; else export DEV_HOST_IP=$DEV_BIND; fi

# Secrets are made once per project and kept outside the repository.
keep() {
  mkdir -p "$state" && chmod 700 "$state"
  [ -s "$state/$1" ] || (umask 077 && openssl rand -hex 32 >"$state/$1")
  cat "$state/$1"
}
export SECRET=${SECRET:-$(keep secret)} LIVEKIT_API_SECRET=${LIVEKIT_API_SECRET:-$(keep livekit-secret)}
export LIVEKIT_PROJECT=${LIVEKIT_PROJECT:-$DEV_PROJECT} PLATFORM_ADMIN_EMAILS=${PLATFORM_ADMIN_EMAILS:-}

extra() { grep -qx "$1" "$state/extras" 2>/dev/null; }
dc() {
  local files=(-f "$repo/dev/docker-compose.yaml" -f "$repo/dev/docker-compose.min.yaml" -f "$here/compose.yaml")
  if extra meetings; then files+=(-f "$here/compose.meetings.yaml"); fi
  if extra ai; then files+=(-f "$here/compose.ai.yaml"); fi
  docker compose -p "$DEV_PROJECT" --project-directory "$repo/dev" "${files[@]}" "$@"
}

rush() { (cd "$repo" && node common/scripts/install-run-rush.js "$@"); }

# image name, folder, Rush package
images=(
  "transactor pods/server pod-server"
  "front pods/front pod-front"
  "account pods/account pod-account"
  "workspace pods/workspace pod-workspace"
  "collaborator pods/collaborator pod-collaborator"
  "media pods/media pod-media"
  "analytics-collector services/analytics-collector/pod-analytics-collector pod-analytics-collector"
  "rekoni-service services/rekoni rekoni-service"
  "datalake services/datalake/pod-datalake pod-datalake"
  "export services/export/pod-export pod-export"
  "worker services/worker pod-worker"
  "events-processor services/notification/pod-events-processor pod-events-processor"
  "love services/love pod-love"
  "ai-bot services/ai-bot/pod-ai-bot pod-ai-bot"
  "hulylake foundations/hulylake -"
  "stream foundations/stream -"
)

# Builds with a changed copy of the Dockerfile, so that it also works without docker buildx.
build() {
  echo "== $1"
  sed -E \
    -e 's#^COPY ini\[t\]/.*#RUN mkdir -p init-scripts#' \
    -e 's#^FROM --platform=\$BUILDPLATFORM #FROM #' \
    -e "s#^ARG TARGETPLATFORM\$#ARG TARGETPLATFORM=linux/$(docker version -f '{{.Server.Arch}}')#" \
    -e '/^RUN .*cargo test$/d' \
    -e '/^FROM base AS linter$/,/^FROM base AS builder$/{/builder$/!d}' \
    "$repo/$2/Dockerfile" | docker build -t "$DEV_PROJECT/$1" -f - "$repo/$2"
}

build_images() {
  local only=("$@") to=() todo=() name dir package
  for entry in "${images[@]}"; do
    read -r name dir package <<<"$entry"
    if [ ${#only[@]} -gt 0 ] && [[ " ${only[*]} " != *" $name "* ]]; then continue; fi
    todo+=("$name $dir")
    if [ "$package" != - ]; then to+=(--to "@hcengineering/$package"); fi
  done
  [ ${#todo[@]} -gt 0 ] || die "no such image: $*"
  if [ ${#to[@]} -gt 0 ]; then
    rush bundle "${to[@]}"
    if [[ " ${to[*]} " == *"/pod-front "* ]]; then rush package --to @hcengineering/pod-front; fi
  fi
  for entry in "${todo[@]}"; do read -r name dir <<<"$entry"; build "$name" "$dir"; done
}

# Runs until Ctrl-C. The changed code stays in the containers until the next up.
reload() {
  local only=("$@") covered=() todo=() running name dir package
  running=$(dc ps --format '{{.Image}}')
  for entry in "${images[@]}"; do
    read -r name dir package <<<"$entry"
    # These two are not Node, and rekoni has a bundle script of its own.
    case $name in hulylake | stream | rekoni-service) continue ;; esac
    covered+=("$name")
    if [ ${#only[@]} -gt 0 ]; then
      [[ " ${only[*]} " == *" $name "* ]] || continue
    else
      grep -qx "$DEV_PROJECT/$name" <<<"$running" || continue
    fi
    todo+=("$name=$dir")
  done
  for name in "${only[@]}"; do
    [[ " ${covered[*]} " == *" $name "* ]] || die "reload does not cover $name, only: ${covered[*]}"
  done
  [ ${#todo[@]} -gt 0 ] || die "nothing is running: dev-env.sh up"
  exec node "$here/reload.js" "${todo[@]}"
}

# Containers that reload changed are made again, so that up always runs what is in the images.
drop_reloaded() {
  local copy ids
  for copy in "$DEV_RELOAD"/*.js; do
    [ -e "$copy" ] || continue
    ids=$(docker ps -aq --filter "label=com.docker.compose.project=$DEV_PROJECT" \
      --filter "label=com.docker.compose.service=$(basename "$copy" .js)")
    if [ -n "$ids" ]; then docker stop $ids >/dev/null && docker rm $ids >/dev/null; fi
    rm "$copy"
  done
}

# The dev server's settings: the repo's own, minus the services this stack does not run.
write_config() {
  MEETINGS=$(extra meetings && echo 1 || true) AI=$(extra ai && echo 1 || true) node -e '
    const fs = require("fs")
    const c = JSON.parse(fs.readFileSync(process.argv[1], "utf8"))
    for (const k of ["PREVIEW_URL", "TELEGRAM_URL", "GMAIL_URL", "CALENDAR_URL", "GITHUB_URL", "GITHUB_APP", "GITHUB_CLIENTID",
      "PRINT_URL", "SIGN_URL", "STATS_URL", "PAYMENT_URL", "BACKUP_URL"]) c[k] = ""
    for (const k of ["LINK_PREVIEW_URL", "PUBLIC_SCHEDULE_URL", "CALDAV_SERVER_URL"]) delete c[k]
    if (!process.env.AI) delete c.AI_URL
    if (process.env.MEETINGS) Object.assign(c, { LOVE_ENDPOINT: "http://huly.local:8097", LIVEKIT_WS: "ws://huly.local:7880" })
    fs.writeFileSync(process.argv[2], JSON.stringify(c, null, 2))
  ' "$repo/dev/prod/public/config.json" "$DEV_CONFIG"
}

# Stops before anything starts if a service would listen on every interface.
check_ports() {
  dc config --format json | node -e '
    const s = JSON.parse(require("fs").readFileSync(0, "utf8")).services
    const open = Object.entries(s).filter(([, v]) => (v.ports ?? []).some((p) => p.host_ip !== process.env.DEV_BIND)).map(([n]) => n)
    if (open.length > 0) { console.error("dev-env: not bound to " + process.env.DEV_BIND + ", add them to compose.yaml: " + open.join(", ")); process.exit(1) }
  '
}

# Data made by another setup may belong to an older version, and starting this one upgrades it for good.
check_volumes() {
  local volume=${DEV_PROJECT}_cockroach_db label
  label=$(docker volume inspect "$volume" -f '{{index .Labels "dev-environment"}}' 2>/dev/null) || return 0
  [ "$label" = yes ] || die "volume $volume was not made by this script. Choose another DEV_PROJECT."
}

page() { curl -s -o /dev/null -w '%{http_code}' --max-time "${2:-5}" "http://$DEV_BIND:$1/" || true; }

up() {
  check_volumes
  : >"$state/extras"
  for arg in "$@"; do
    case $arg in
      --meetings) echo meetings >>"$state/extras" ;;
      --ai) [ -n "${OPENAI_API_KEY:-}" ] || die "--ai needs OPENAI_API_KEY"; echo ai >>"$state/extras" ;;
      *) die "unknown option $arg" ;;
    esac
  done
  [ -d "$repo/dev/prod/node_modules" ] || die "run rush install, build and validate first (see SKILL.md)"
  for entry in "${images[@]}"; do
    read -r name _ <<<"$entry"
    if [ "$name" = love ] && ! extra meetings; then continue; fi
    if [ "$name" = ai-bot ] && ! extra ai; then continue; fi
    docker image inspect "$DEV_PROJECT/$name" >/dev/null 2>&1 || die "image $DEV_PROJECT/$name is missing: run dev-env.sh images"
  done
  write_config
  check_ports
  drop_reloaded
  dc up -d --remove-orphans
  echo "Waiting for the first compile, which takes a few minutes..."
  for _ in $(seq 1 120); do
    if [ "$(page 8080 10)" = 200 ]; then status; return; fi
    sleep 5
  done
  die "the dev server did not answer within 10 minutes: dev-env.sh logs devserver"
}

status() {
  dc ps -a --format 'table {{.Service}}\t{{.Status}}'
  echo "live reload  http://huly.local:8080  $(page 8080)"
  echo "built app    http://huly.local:8087  $(page 8087)"
  echo "huly.local must point to $DEV_BIND on the machine with the browser"
  local bad
  bad=$(dc ps -a --format '{{.Service}} {{.State}}' | awk '$2 != "running" { print $1 }' | xargs)
  [ -z "$bad" ] || die "not running: $bad. See dev-env.sh logs SERVICE"
}

command=${1:-}
[ $# -eq 0 ] || shift
case $command in
  images) build_images "$@" ;;
  up) up "$@" ;;
  reload) reload "$@" ;;
  status) status ;;
  logs) dc logs --tail 100 -f "$@" ;;
  stop) dc stop "$@" ;;
  restart) dc restart "$@" ;;
  down) dc down --remove-orphans ;;
  *) sed -n '2,3p' "${BASH_SOURCE[0]}"; exit 1 ;;
esac
