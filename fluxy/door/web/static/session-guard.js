// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

// Two ways a session ends while a page is open, and what the person gets instead of a dead page.
//
// The application session ends: the interfaces open their own sign-in screens without asking the
// server. Those take a password, which is closed here, so the browser goes to the door, which
// signs the person in to the application again.
//
// The door session ends: every request of the page is refused by the door, and the interfaces
// show errors about saving and loading. The browser goes to the sign-in page instead.
//
// In both cases the page the person was on is kept, and the door returns them to it.
(function () {
  var RETURN = '__door_return'
  var leaving = false

  var isAppSignIn = function () {
    var path = location.pathname.replace(/\/$/, '')
    return path === '/desktop/login' || path === '/mobile/login' || (path === '' && /^#login\b/.test(location.hash))
  }
  var address = function () {
    return location.pathname + location.search + location.hash
  }

  // The last page that was not a sign-in screen.
  var page = isAppSignIn() ? '' : address()

  var keepPage = function () {
    if (!page) return
    document.cookie = RETURN + '=' + encodeURIComponent(page) + '; path=/; max-age=900; secure; samesite=lax'
  }
  var leave = function () {
    if (leaving) return
    if (!isAppSignIn()) {
      page = address()
      return
    }
    leaving = true
    keepPage()
    location.replace('/auth/sso')
  }
  var doorSessionEnded = function () {
    if (leaving) return
    leaving = true
    if (!isAppSignIn()) page = address()
    keepPage()
    location.assign('/login?e=session-ended')
  }

  ;['pushState', 'replaceState'].forEach(function (name) {
    var original = history[name]
    history[name] = function () {
      var result = original.apply(this, arguments)
      leave()
      return result
    }
  })
  window.addEventListener('popstate', leave)
  window.addEventListener('hashchange', leave)

  // The door marks its own refusals, so a 401 of the application is not taken for one.
  var refusedByDoor = function (status, header) {
    return status === 401 && header === 'none'
  }
  if (window.fetch) {
    var originalFetch = window.fetch
    window.fetch = function () {
      return originalFetch.apply(this, arguments).then(function (response) {
        if (refusedByDoor(response.status, response.headers.get('X-Door-Session'))) doorSessionEnded()
        return response
      })
    }
  }
  var originalSend = XMLHttpRequest.prototype.send
  XMLHttpRequest.prototype.send = function () {
    this.addEventListener('loadend', function () {
      var header = null
      try {
        header = this.getResponseHeader('X-Door-Session')
      } catch (_) {}
      if (refusedByDoor(this.status, header)) doorSessionEnded()
    })
    return originalSend.apply(this, arguments)
  }

  leave()
})()
