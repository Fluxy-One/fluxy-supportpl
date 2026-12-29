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

  # One interface language until the platform is translated: English, with no country. Zammad ships
  # en-us as its English; the installation uses its own locale en, with European dates. The other
  # locales are switched off, not removed. Locale.sync turns them on again at every install, so this
  # runs every time. Rows that already exist for en are kept as they are.
  english = Locale.find_or_initialize_by(locale: %q(en))
  english.update!(alias: %q(), name: %q(English), active: true, dir: %q(ltr))
  Locale.where.not(locale: %q(en)).update_all(active: false)
  Setting.set(%q(locale_default), %q(en))
  add_english = lambda do |source, target|
    next if Translation.exists?(locale: %q(en), source: source)
    Translation.create!(locale: %q(en), source: source, target: target, target_initial: target,
                        is_synchronized_from_codebase: false, updated_by_id: 1, created_by_id: 1)
  end
  add_english.call(%q(FORMAT_DATE), %q(dd/mm/yyyy))
  add_english.call(%q(FORMAT_DATETIME), %q(dd/mm/yyyy HH:MM))
  Translation.where(locale: %q(en-us)).where(%q(target != source)).find_each do |row|
    add_english.call(row.source, row.target)
  end
  KnowledgeBase::Locale.where(system_locale: Locale.find_by(locale: %q(en-us))).find_each do |kb_locale|
    kb_locale.update!(system_locale: english)
  end
  User.where(%q(preferences LIKE ?), %q(%en-us%)).find_each do |user|
    next if user.preferences[:locale] != %q(en-us)
    user.preferences[:locale] = %q(en)
    user.save!
  end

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

# The assistant for clients and the fields of the Fluxy case form. FLUXY_ASSISTANT is "on" or
# "off"; anything else leaves the switch as it stands.
bundle exec rails r '
  Fluxy::AssistantSetup.apply!(enabled: { %q(on) => true, %q(off) => false }[ENV[%q(FLUXY_ASSISTANT)]])
'
