# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

require 'rails_helper'

# What a rating does is covered by spec/services/service/fluxy_assistant/rate_spec.rb;
#   this covers the GraphQL surface only.
RSpec.describe Gql::Mutations::FluxyAssistant::Rate, :aggregate_failures, type: :graphql do
  let(:customer) { create(:customer) }
  let(:run)      { create(:ai_analytics_run, identifier: 'fluxy_client_answer', triggered_by: customer, related_object: nil) }
  let(:query) do
    <<~MUTATION
      mutation fluxyAssistantRate($runId: Int!, $helped: Boolean!) {
        fluxyAssistantRate(runId: $runId, helped: $helped) {
          success
        }
      }
    MUTATION
  end

  before do
    Setting.create_if_not_exists(title: 'Fluxy assistant', name: 'fluxy_assistant', area: 'Fluxy', description: 'x', state: false, frontend: true, preferences: {})
    Setting.set('fluxy_assistant', true)
  end

  context 'when the client who asked rates the answer', authenticated_as: :customer do
    it 'keeps the rating' do
      gql.execute(query, variables: { runId: run.id, helped: true })

      expect(gql.result.data[:success]).to be(true)
      expect(AI::Analytics::Usage.find_by(ai_analytics_run: run, user: customer)).to have_attributes(rating: true)
    end
  end

  context 'when another client rates it', authenticated_as: :other do
    let(:other) { create(:customer) }

    it 'finds no such answer' do
      gql.execute(query, variables: { runId: run.id, helped: true })

      expect(gql.result.error_type).to eq(ActiveRecord::RecordNotFound)
    end
  end
end
