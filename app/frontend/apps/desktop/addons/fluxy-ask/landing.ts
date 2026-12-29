/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

interface Destination {
  path: string
  redirectedFrom?: { path: string }
}

interface Visitor {
  // The setting `fluxy_assistant`.
  assistant: boolean
  agent: boolean
}

// Where a client lands instead of Zammad's own pages: the assistant in place of the start page,
// the Fluxy form in place of Zammad's form for a new case. Agents and a switched-off assistant
// keep Zammad's pages; so does everything a client opens on purpose, such as the overviews.
export const clientLanding = (to: Destination, visitor: Visitor): string | undefined => {
  if (!visitor.assistant || visitor.agent) return undefined

  if (to.path === '/ask' || to.path.startsWith('/ask/')) return undefined

  // Zammad's overview page sends the start page on to the first overview before this rule is
  // asked, so the start page is recognised by where the navigation began as well.
  if (to.path === '/' || to.redirectedFrom?.path === '/') return '/ask'
  if (to.path === '/tickets/create' || to.path.startsWith('/tickets/create/')) return '/ask/case'

  return undefined
}
