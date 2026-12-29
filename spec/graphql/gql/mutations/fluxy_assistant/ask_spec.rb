# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

require 'rails_helper'

# What the assistant answers is covered by spec/services/service/fluxy_assistant/ask_spec.rb;
#   this covers the GraphQL surface only: who may ask, the switch, the payload and how errors arrive.
RSpec.describe Gql::Mutations::FluxyAssistant::Ask, :aggregate_failures, type: :graphql do
  let(:customer) { create(:customer) }
  let(:enabled)  { true }
  let(:run)      { create(:ai_analytics_run, identifier: 'fluxy_client_answer', triggered_by: customer, related_object: nil) }
  # rubocop:disable-next Zammad/ForbidCallingServiceDirectly -- value objects of the service
  let(:result) do
    Service::FluxyAssistant::Ask::Result.new(
      answered: true, verdict: 'Add the code.', sub: '', steps: ['Open Settings'],
      sources: [Service::FluxyAssistant::Ask::Source.new(id: 7, title: 'Rejected rows')], run:
    )
  end
  let(:query) do
    <<~MUTATION
      mutation fluxyAssistantAsk($question: String!, $earlier: [FluxyAssistantTurnInput!]) {
        fluxyAssistantAsk(question: $question, earlier: $earlier) {
          answer { answered verdict sub steps sources { id title } runId }
          errors { message }
        }
      }
    MUTATION
  end
  let(:variables) { { question: 'Rows rejected?', earlier: [{ question: 'Before?', answer: 'Earlier.' }] } }

  before do
    Setting.create_if_not_exists(title: 'Fluxy assistant', name: 'fluxy_assistant', area: 'Fluxy', description: 'x', state: false, frontend: true, preferences: {})
    Setting.set('fluxy_assistant', enabled)
  end

  context 'when a client asks', authenticated_as: :customer do
    it 'returns the answer' do
      allow(Service::FluxyAssistant::Ask).to receive(:execute).and_return(result)

      gql.execute(query, variables:)

      expect(Service::FluxyAssistant::Ask).to have_received(:execute)
        .with(hash_including(question: 'Rows rejected?', earlier: [{ question: 'Before?', answer: 'Earlier.' }]))
      expect(gql.result.data[:answer]).to eq(
        'answered' => true, 'verdict' => 'Add the code.', 'sub' => '', 'steps' => ['Open Settings'],
        'sources' => [{ 'id' => 7, 'title' => 'Rejected rows' }], 'runId' => run.id
      )
    end

    it 'says so when the model cannot be reached' do
      allow(Service::FluxyAssistant::Ask).to receive(:execute).and_raise(AI::Provider::RequestError, 'no route')

      gql.execute(query, variables:)

      expect(gql.result.data[:errors].first[:message]).to include('cannot answer right now')
      expect(gql.result.data[:answer]).to be_nil
    end

    context 'when the assistant is switched off' do
      let(:enabled) { false }

      it 'refuses' do
        gql.execute(query, variables:)

        expect(gql.result.error_message).to eq('The assistant is not active.')
      end
    end
  end

  context 'when nobody is signed in' do
    it 'refuses' do
      gql.execute(query, variables:)

      expect(gql.result.error_type).to eq(Exceptions::NotAuthorized)
    end
  end
end
