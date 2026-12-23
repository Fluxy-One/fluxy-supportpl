# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# Zammad reads the CSRF token of a response after the response's own handlers have run. With long
# polling the sign-in check opens the message channel from such a handler, still without a token: the
# server refuses it, and the application takes that for the end of the session and leaves the page.
# Here the token is read first and goes with every following request.
do ->
  token = undefined

  $.ajaxPrefilter((options, originalOptions, xhr) ->
    return if options.crossDomain

    options.headers = $.extend({}, options.headers, 'X-CSRF-Token': token) if token

    remember = ->
      token = xhr.getResponseHeader('CSRF-TOKEN') || token
      return

    xhr.done(remember).fail(remember)
    return
  )
