# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

module Gql::Types::Input::FluxyAssistant
  class TurnInputType < Gql::Types::BaseInputObject
    description 'One earlier question to the assistant and its answer, in the same talk.'

    argument :question, String, description: 'What the person asked.'
    argument :answer, String, description: 'What the assistant answered.'
  end
end
