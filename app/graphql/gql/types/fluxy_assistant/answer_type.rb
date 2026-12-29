# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

module Gql::Types::FluxyAssistant
  class AnswerType < Gql::Types::BaseObject
    description 'The assistant\'s answer to one question.'

    field :answered, Boolean, null: false, description: 'False when the knowledge base does not settle the question and a person should answer it.'
    field :verdict, String, null: false, description: 'The answer in one sentence.'
    field :sub, String, null: false, description: 'One more sentence, or empty.'
    field :steps, [String], null: false, description: 'What to do, in order.'
    field :sources, [Gql::Types::FluxyAssistant::SourceType], null: false, description: 'The knowledge base answers used.'
    field :run_id, Integer, null: true, description: 'Internal ID of the journal entry, to rate the answer with; none when no model was asked.'

    def run_id
      object.run&.id
    end
  end
end
