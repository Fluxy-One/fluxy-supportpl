# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

require 'rails_helper'

# What opening a case does is covered by spec/services/service/fluxy_assistant/open_case_spec.rb;
#   this covers the GraphQL surface only.
RSpec.describe Gql::Mutations::FluxyAssistant::OpenCase, :aggregate_failures, type: :graphql do
  let(:customer) { create(:customer) }
  let(:ticket)   { create(:ticket, customer:) }
  let(:query) do
    <<~MUTATION
      mutation fluxyAssistantOpenCase($input: FluxyAssistantCaseInput!) {
        fluxyAssistantOpenCase(input: $input) {
          ticket { internalId title }
          errors { message }
        }
      }
    MUTATION
  end
  let(:variables) { { input: { about: 'not_working', severity: 'major', title: 'Rows', text: 'Rejected.', runIds: [4, 5] } } }

  before do
    Setting.create_if_not_exists(title: 'Fluxy assistant', name: 'fluxy_assistant', area: 'Fluxy', description: 'x', state: false, frontend: true, preferences: {})
    Setting.set('fluxy_assistant', true)
  end

  context 'when a client sends the form', authenticated_as: :customer do
    it 'returns the opened case' do
      allow(Service::FluxyAssistant::OpenCase).to receive(:execute).and_return(ticket)

      gql.execute(query, variables:)

      expect(Service::FluxyAssistant::OpenCase).to have_received(:execute)
        .with(hash_including(about: 'not_working', severity: 'major', title: 'Rows', text: 'Rejected.', run_ids: [4, 5]))
      expect(gql.result.data[:ticket]).to eq('internalId' => ticket.id, 'title' => ticket.title)
    end

    it 'passes on the files uploaded for the message' do
      allow(Service::FluxyAssistant::OpenCase).to receive(:execute).and_return(ticket)

      variables[:input][:attachments] = { formId: '5570fac8-8868-40b7-89e7-1cdabbd954ba', files: [{ name: 'import.csv', type: 'text/csv' }] }
      gql.execute(query, variables:)

      expect(Service::FluxyAssistant::OpenCase).to have_received(:execute)
        .with(hash_including(attachments: { form_id: '5570fac8-8868-40b7-89e7-1cdabbd954ba', files: [{ name: 'import.csv', type: 'text/csv' }] }))
    end

    it 'passes on what is missing in the form' do
      allow(Service::FluxyAssistant::OpenCase).to receive(:execute).and_raise(Exceptions::UnprocessableContent, 'Choose a Severity.')

      gql.execute(query, variables:)

      expect(gql.result.data[:errors]).to eq([{ 'message' => 'Choose a Severity.' }])
    end
  end

  context 'when nobody is signed in' do
    it 'refuses' do
      gql.execute(query, variables:)

      expect(gql.result.error_type).to eq(Exceptions::NotAuthorized)
    end
  end
end
