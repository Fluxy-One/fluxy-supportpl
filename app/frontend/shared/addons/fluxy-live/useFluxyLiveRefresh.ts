/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { onScopeDispose, watch } from 'vue'

import { getApolloClient } from '#shared/server/apollo/client.ts'
import { connected } from '#shared/server/connection.ts'
import { useSessionStore } from '#shared/stores/session.ts'

// The platform runs without Redis, so Zammad's live updates (GraphQL subscriptions over Action
// Cable) never arrive. This layer keeps the screen current another way: it re-reads the active
// queries after every change the person makes, and every 15 seconds while the tab is visible.
// The connection notice is not shown: it would only report the missing live channel.

export const FLUXY_REFRESH_INTERVAL = 15_000
const AFTER_CHANGE_DELAY = 300
const CONNECTION_NOTICE_DELAY = 7_100

let refreshScheduled: number | null = null

const refreshActiveQueries = () => {
  if (refreshScheduled !== null) return
  refreshScheduled = window.setTimeout(() => {
    refreshScheduled = null
    getApolloClient()
      .refetchQueries({ include: 'active' })
      .catch(() => undefined)
  }, AFTER_CHANGE_DELAY)
}

const isMutation = (body: BodyInit | null | undefined) =>
  typeof body === 'string' && /"query"\s*:\s*"\s*mutation\b/.test(body)

let fetchWrapped = false

// A change made through the API (reply, state, new case) is followed by a re-read.
const watchChanges = () => {
  if (fetchWrapped) return
  fetchWrapped = true
  const originalFetch = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    const response = await originalFetch(input, init)
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (url.includes('/graphql') && isMutation(init?.body) && response.ok) refreshActiveQueries()
    return response
  }
}

export const useFluxyLiveRefresh = (hideConnectionNotice: () => void) => {
  const session = useSessionStore()

  watchChanges()

  const tick = () => {
    if (!session.id || document.visibilityState !== 'visible') return
    refreshActiveQueries()
  }

  const timer = window.setInterval(tick, FLUXY_REFRESH_INTERVAL)
  document.addEventListener('visibilitychange', tick)

  let noticeTimer: number | null = null
  watch(connected, (isConnected) => {
    if (noticeTimer !== null) window.clearTimeout(noticeTimer)
    noticeTimer = isConnected ? null : window.setTimeout(hideConnectionNotice, CONNECTION_NOTICE_DELAY)
  })

  onScopeDispose(() => {
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', tick)
    if (noticeTimer !== null) window.clearTimeout(noticeTimer)
  })

  return { refreshActiveQueries }
}
