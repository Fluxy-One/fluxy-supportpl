/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { EnumTicketArticleSenderName } from '#shared/graphql/types.ts'

import type { TicketArticleAction, TicketArticleActionPlugin } from './types.ts'

// A case opened in the web form has no channel to answer on when its group has no email address,
// so Zammad offers the agent only an internal note. This reply opens a public note instead.
const actionPlugin: TicketArticleActionPlugin = {
  order: 210,

  addActions(ticket, article) {
    if (ticket.group.emailAddress) return []
    if (article.sender?.name !== EnumTicketArticleSenderName.Customer || article.type?.name !== 'web')
      return []

    const action: TicketArticleAction = {
      apps: ['mobile', 'desktop'],
      label: __('Reply'),
      name: 'fluxy-web-reply',
      icon: 'reply',
      alwaysVisible: true,
      view: {
        agent: ['change'],
      },
      perform(ticket, article, { openReplyForm }) {
        openReplyForm({ articleType: 'note', internal: false, body: '' })
      },
    }
    return [action]
  },
}

export default actionPlugin
