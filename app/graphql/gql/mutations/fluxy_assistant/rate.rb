# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

module Gql::Mutations
  class FluxyAssistant::Rate < BaseMutation
    description 'Say whether an answer of the assistant helped.'

    argument :run_id, Integer, description: 'Internal ID of the journal entry the answer came with.'
    argument :helped, Boolean, description: 'Whether the answer helped.'

    field :success, Boolean, description: 'This indicates if the rating was kept.'

    requires_permission 'ticket.customer', 'ticket.agent'
    requires_enabled_setting 'fluxy_assistant', error_message: __('The assistant is not active.')

    def resolve(run_id:, helped:)
      Service::FluxyAssistant::Rate
        .with_current_user(context.current_user)
        .execute(run_id:, helped:)

      { success: true }
    end
  end
end
