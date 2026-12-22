/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { renderComponent } from '#tests/support/components/index.ts'

import { mockDetailViewSetup } from '#desktop/pages/ticket/components/TicketDetailView/__tests__/support/article-detail-view-mocks.ts'
import ArticleBubble from '#desktop/pages/ticket/components/TicketDetailView/ArticleBubble/ArticleBubble.vue'

const renderBubble = (article: Record<string, unknown>, agentReadAccess: boolean) =>
  renderComponent(
    {
      setup() {
        return mockDetailViewSetup({
          article,
          ticket: { defaultPolicy: { update: true, agentReadAccess } } as any,
        })
      },
      components: { ArticleBubble },
      template: `<ArticleBubble :article="article" />`,
    },
    { router: true },
  )

describe('conversation in the desktop app', () => {
  it.each([
    ['Customer', true, 'left'],
    ['Agent', true, 'right'],
    ['Customer', false, 'right'],
    ['Agent', false, 'left'],
  ])('message from %s, viewer is agent: %s, side %s', (senderName, isAgent, side) => {
    const wrapper = renderBubble({ senderName }, isAgent)
    expect(wrapper.getByTestId('article-bubble-container-1')).toHaveAttribute('data-fluxy-side', side)
  })

  it('names an internal note in words', () => {
    const wrapper = renderBubble({ senderName: 'Agent', internal: true }, true)
    expect(wrapper.getByTestId('fluxy-internal-label')).toHaveTextContent('the client does not see it')
  })

  it('does not label a public message', () => {
    const wrapper = renderBubble({ senderName: 'Agent', internal: false }, true)
    expect(wrapper.queryByTestId('fluxy-internal-label')).not.toBeInTheDocument()
  })
})
