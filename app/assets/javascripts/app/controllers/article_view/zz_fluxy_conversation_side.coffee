# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# The usual rule of a conversation: one's own side is on the right. Zammad always puts the client on the
# right, by the classes "customer" and "agent"; for the support team the two change places.
originalRender = App.ArticleViewItem::render
App.ArticleViewItem::render = (article) ->
  result = originalRender.apply(@, arguments)
  if App.User.current()?.permission('ticket.agent')
    fromClient = article.sender.name is 'Customer'
    @el.toggleClass('agent', fromClient).toggleClass('customer', !fromClient)
  result
