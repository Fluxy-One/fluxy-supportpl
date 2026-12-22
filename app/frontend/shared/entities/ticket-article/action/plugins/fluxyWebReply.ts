/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { EnumTicketArticleSenderName } from '#shared/graphql/types.ts'

import type { TicketArticleAction, TicketArticleActionPlugin } from './types.ts'

// A case has no channel to answer on when its group has no email address, so Zammad offers the agent
// only an internal note. This reply opens a public note instead. It covers every way a client's
// message gets into a case here: the web form ("web"), a reply from the new interfaces ("note") and
// a case the team opens for the client ("phone").
const ANSWERABLE_TYPES = ['web', 'note', 'phone']

const actionPlugin: TicketArticleActionPlugin = {
  order: 210,

  addActions(ticket, article) {
    if (ticket.group.emailAddress) return []
    if (article.sender?.name !== EnumTicketArticleSenderName.Customer) return []
    if (!ANSWERABLE_TYPES.includes(article.type?.name ?? '')) return []

    const action: TicketArticleAction = {
      // The desktop has one reply button for the case, under the conversation (fluxy-reply).
      apps: ['mobile'],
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
