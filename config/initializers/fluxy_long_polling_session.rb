# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# The old interface keeps a "receive" request open for up to 25 seconds. At its end Rails stores the
# session as it was at the start, so a switch to another user made in between is undone. When the
# stored session belongs to someone else by then, or is gone, the request leaves it alone.
Rails.application.config.to_prepare do
  LongPollingController.class_eval do
    around_action :fluxy_keep_newer_session, only: :message_receive

    private

    def fluxy_keep_newer_session
      yield
    ensure
      # Without the query cache, which still holds the session read at the start.
      stored = Session.uncached { Session.find_by(session_id: session.id.private_id) } if session.id
      request.session_options[:skip] = true if stored&.data&.dig('user_id') != session[:user_id]
    end
  end
end
