/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { setupView } from '#tests/support/mock-user.ts'

import { EnumTicketArticleSenderName } from '#shared/graphql/types.ts'

import { createEligibleTicketArticleReplyData, createTestArticleActions } from './utils.ts'

const webCase = (policies = {}, type = 'web') => {
  const data = createEligibleTicketArticleReplyData(type, policies)
  data.ticket.group.emailAddress = null
  return data
}

describe('reply to a client in a web case', () => {
  it('agent sees a public reply on a client message', () => {
    setupView('agent')
    const { ticket, article } = webCase()
    const action = createTestArticleActions(ticket, article).find((a) => a.name === 'fluxy-web-reply')
    expect(action).toBeDefined()
    const openReplyForm = vi.fn()
    action!.perform!(ticket, article as any, { openReplyForm } as any)
    expect(openReplyForm).toHaveBeenCalledWith({ articleType: 'note', internal: false, body: '' })
  })

  it.each(['note', 'phone'])('agent sees it on a client message of the type %s', (type) => {
    setupView('agent')
    const { ticket, article } = webCase({}, type)
    expect(createTestArticleActions(ticket, article).find((a) => a.name === 'fluxy-web-reply')).toBeDefined()
  })

  it('is left to the reply under the conversation on the desktop', () => {
    setupView('agent')
    const { ticket, article } = webCase()
    expect(
      createTestArticleActions(ticket, article, 'desktop').find((a) => a.name === 'fluxy-web-reply'),
    ).toBeUndefined()
  })

  it('is not offered on an agent message', () => {
    setupView('agent')
    const { ticket, article } = webCase()
    article.sender!.name = EnumTicketArticleSenderName.Agent
    expect(createTestArticleActions(ticket, article).find((a) => a.name === 'fluxy-web-reply')).toBeUndefined()
  })

  it('is not offered when the group can answer by email', () => {
    setupView('agent')
    const { ticket, article } = webCase()
    ticket.group.emailAddress = { name: 'Fluxy', emailAddress: 'support@example.com' } as any
    expect(createTestArticleActions(ticket, article).find((a) => a.name === 'fluxy-web-reply')).toBeUndefined()
  })

  it('is not offered to the client', () => {
    setupView('customer')
    const { ticket, article } = webCase()
    expect(createTestArticleActions(ticket, article).find((a) => a.name === 'fluxy-web-reply')).toBeUndefined()
  })

  it('is not offered when the case cannot be changed', () => {
    setupView('agent')
    const { ticket, article } = webCase({ update: false })
    expect(createTestArticleActions(ticket, article).find((a) => a.name === 'fluxy-web-reply')).toBeUndefined()
  })
})
