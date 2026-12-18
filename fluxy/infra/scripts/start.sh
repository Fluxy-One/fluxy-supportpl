# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only
#
# One container runs the web server and the background worker: they share the file cache,
# and the first version needs nothing else. The worker is restarted if it stops.
# The worker boots only after the web server listens: on a cold start both would share
# one CPU, and the request that woke the instance would wait for both.

set -euo pipefail

port="${PORT:-8080}"

(
  until (exec 3<>"/dev/tcp/127.0.0.1/${port}") 2>/dev/null; do sleep 1; done
  while true; do
    bundle exec script/background-worker.rb start || true
    sleep 5
  done
) &

exec bundle exec puma -b "tcp://0.0.0.0:${port}" -e production
