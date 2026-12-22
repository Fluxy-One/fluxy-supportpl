/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { EnumTicketArticleSenderName } from '#shared/graphql/types.ts'

export type ConversationSide = 'left' | 'right'

interface ConversationArticle {
  sender?: { name?: string | null } | null
}

// The usual rule of a conversation: one's own side is on the right, the other side on the left.
// Zammad always puts the client on the right, which is the wrong way round for the support team.
export const conversationSide = (
  article: ConversationArticle,
  viewerIsAgent: boolean,
): ConversationSide => {
  const isFromClient = article.sender?.name === EnumTicketArticleSenderName.Customer

  return isFromClient === viewerIsAgent ? 'left' : 'right'
}

// The client waits for an answer when the last message in the conversation is their own.
export const isWaitingForSupport = (
  articles: ConversationArticle[],
  viewerIsClient: boolean,
  isClosed: boolean,
) => {
  if (!viewerIsClient || isClosed) return false

  return articles.at(-1)?.sender?.name === EnumTicketArticleSenderName.Customer
}
