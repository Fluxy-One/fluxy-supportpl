// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

// The application's own sign-in screens take a password, which is closed here. When the
// application session ends, the interfaces open those screens without asking the server; this
// sends the browser to the door's Google sign-in instead.
(function () {
  var isAppSignIn = function () {
    var path = location.pathname.replace(/\/$/, '')
    return path === '/desktop/login' || path === '/mobile/login' || (path === '' && /^#login\b/.test(location.hash))
  }
  var leave = function () {
    if (isAppSignIn()) location.replace('/auth/sso')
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
  leave()
})()
