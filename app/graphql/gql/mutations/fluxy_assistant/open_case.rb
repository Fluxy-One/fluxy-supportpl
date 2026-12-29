# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

module Gql::Mutations
  class FluxyAssistant::OpenCase < BaseMutation
    description 'Open a case from the Fluxy form. What the assistant answered before goes along for the person who answers.'

    argument :input, Gql::Types::Input::FluxyAssistant::CaseInputType, description: 'The case.'

    field :ticket, Gql::Types::TicketType, description: 'The opened case.'

    requires_permission 'ticket.customer', 'ticket.agent'
    requires_enabled_setting 'fluxy_assistant', error_message: __('The assistant is not active.')

    def resolve(input:)
      {
        ticket: Service::FluxyAssistant::OpenCase
          .with_current_user(context.current_user)
          .execute(**input.to_h),
      }
    rescue Exceptions::UnprocessableContent => e
      error_response({ message: e.message })
    end
  end
end
