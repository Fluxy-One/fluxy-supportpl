# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only
#
# Runs before a rollout: migrations and seeds, then the settings this installation relies on.
# Safe to repeat. Needs no Redis: ZAMMAD_SAFE_MODE=1 is set by the job.

set -euo pipefail

/opt/zammad/bin/docker-entrypoint zammad-init

bundle exec rails r '
  # Without Redis the restart watcher cannot run; a restart is a new revision instead.
  Setting.set(%q(auto_shutdown), false)

  # No client data leaves for third-party lookup services.
  %w[geo_ip_backend geo_location_backend geo_calendar_backend image_backend].each do |name|
    Setting.set(name, %q())
  end

  Setting.set(%q(fqdn), ENV.fetch(%q(ZAMMAD_FQDN)))
  Setting.set(%q(alternative_fqdn), ENV.fetch(%q(ZAMMAD_ALTERNATIVE_FQDN), %q()))
  Setting.set(%q(http_type), %q(https))

  # People sign in with Google at the door; the door tells the application who they are.
  # The application is reachable only through the door, so it may trust that header.
  Setting.set(%q(auth_sso), true)
  Setting.set(%q(user_show_password_login), false)

  # The door sends a signed-in person straight to /desktop/. With device logging on, that page
  # refuses a new session of an agent or administrator, because no browser fingerprint has been
  # sent yet. Devices are a matter of the Google account behind the door.
  Permission.find_by(name: %q(user_preferences.device))&.update!(active: false)

  # No websocket server runs. Without this the browser first tries the websocket path, then port 6042,
  # which over HTTPS hangs, and only then falls back to polling.
  Setting.set(%q(websocket_backend), %q(ajax))

  if Setting.get(%q(system_init_done))
    puts %q(first install: nothing to do)
  else
    email = ENV.fetch(%q(ADMIN_EMAIL))
    admin = User.create_or_update(
      login: email, email: email,
      firstname: ENV.fetch(%q(ADMIN_FIRSTNAME)), lastname: ENV.fetch(%q(ADMIN_LASTNAME)),
      password: ENV.fetch(%q(ADMIN_PASSWORD)), active: true,
      roles: Role.where(name: %w[Admin Agent]), groups: Group.all,
      updated_by_id: 1, created_by_id: 1
    )
    Setting.set(%q(product_name), %q(Fluxy Support))
    Setting.set(%q(organization), %q(Fluxy))
    Setting.set(%q(user_create_account), false)
    Setting.set(%q(system_init_done), true)
    puts %q(first install: administrator created, id ) + admin.id.to_s
  end
'
