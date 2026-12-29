# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

module Gql::Types::FluxyAssistant
  class SourceType < Gql::Types::BaseObject
    description 'A knowledge base answer the assistant used.'

    field :id, Integer, null: false, description: 'Internal ID of the knowledge base answer.'
    field :title, String, null: false, description: 'Title of the knowledge base answer.'
  end
end
