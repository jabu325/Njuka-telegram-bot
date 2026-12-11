#!/bin/sh
set -eu
APP_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$APP_ROOT"
if curl -sf -o /dev/null --max-time 2 http://127.0.0.1:8080/; then
  exit 0
fi
env -u DATABASE_URL GROK_PREVIEW=1 nohup npm run dev >>/tmp/njuka-startup.log 2>&1 </dev/null &
