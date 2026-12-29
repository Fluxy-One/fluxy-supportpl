# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

module Gql::Mutations
  class FluxyAssistant::Ask < BaseMutation
    description 'Ask the assistant a question. It answers from the knowledge base or leaves the question to a person.'

    argument :question, String, description: 'The question, in the person\'s own words.'
    argument :earlier, [Gql::Types::Input::FluxyAssistant::TurnInputType], required: false, description: 'Earlier questions and answers of the same talk.'

    field :answer, Gql::Types::FluxyAssistant::AnswerType, description: 'The assistant\'s answer.'

    requires_permission 'ticket.customer', 'ticket.agent'
    requires_enabled_setting 'fluxy_assistant', error_message: __('The assistant is not active.')

    def resolve(question:, earlier: [])
      {
        answer: Service::FluxyAssistant::Ask
          .with_current_user(context.current_user)
          .execute(question:, earlier: earlier.map(&:to_h)),
      }
    rescue AI::Provider::RequestError, AI::Provider::ResponseError, Service::AI::Feature::InvalidResultKeysError
      error_response({ message: __('The assistant cannot answer right now. Please open a case, a person will answer it.') })
    end
  end
end
