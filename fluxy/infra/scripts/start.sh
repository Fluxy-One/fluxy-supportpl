# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only
#
# One container runs the web server and the background worker: they share the file cache,
# and the first version needs nothing else. The worker is restarted if it stops.

set -euo pipefail

(
  while true; do
    bundle exec script/background-worker.rb start || true
    sleep 5
  done
) &

exec bundle exec puma -b "tcp://0.0.0.0:${PORT:-8080}" -e production
