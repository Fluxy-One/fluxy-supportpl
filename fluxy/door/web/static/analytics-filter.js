// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

// Umami calls this before each report. Page titles carry case titles and search addresses carry
// what was searched, so neither leaves the browser.
window.fluxyAnalyticsFilter = function (type, payload) {
  var clean = function (address) {
    return typeof address === 'string' ? address.replace(/\/search\/[^?#]*/, '/search') : address
  }
  if (payload) {
    payload.title = 'Fluxy Support'
    payload.url = clean(payload.url)
    payload.referrer = clean(payload.referrer)
  }
  return payload
}
