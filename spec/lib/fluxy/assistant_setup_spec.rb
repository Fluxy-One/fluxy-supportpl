# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

require 'rails_helper'

RSpec.describe Fluxy::AssistantSetup, :aggregate_failures, db_strategy: :reset do
  let(:chat_address) { 'https://aiplatform.eu.rep.googleapis.com/v1/projects/my-project/locations/eu/endpoints/openapi/chat/completions' }
  let(:chat_answer)  { { status: 200, headers: { 'Content-Type' => 'application/json' }, body: { choices: [{ message: { content: 'Hello' } }], usage: {} }.to_json } }

  before do
    AI::Provider::FluxyProjectModel.forget_token
    stub_request(:get, AI::Provider::FluxyProjectModel::TOKEN_URL).to_return(status: 200, body: { access_token: 'token', expires_in: 3600 }.to_json)
    stub_request(:get, AI::Provider::FluxyProjectModel::PROJECT_URL).to_return(status: 200, body: 'my-project')
    stub_request(:get, %r{/openapi/models\z}).to_return(status: 404)
    stub_request(:post, chat_address).to_return(chat_answer)
  end

  after { AI::Provider::FluxyProjectModel.forget_token }

  it 'adds the switch switched off, the three fields of a case and the model connection' do
    described_class.apply!

    expect(Setting.get('fluxy_assistant')).to be(false)
    expect(Setting.find_by(name: 'fluxy_assistant')).to have_attributes(frontend: true)

    expect(Ticket.new).to respond_to(:fluxy_about, :fluxy_severity, :fluxy_billing_signal)
    expect(ObjectManager::Attribute.get(object: 'Ticket', name: 'fluxy_severity').data_option['options'].pluck('value')).to eq(%w[minor major down])

    expect(Setting.get('ai_provider')).to be(true)
    expect(AI::ProviderConnection.for_chat(nil)).to have_attributes(provider: 'fluxy_project_model', config: include('model' => 'google/gemini-3.5-flash-lite'))
  end

  it 'can be run again and leaves one of each' do
    2.times { described_class.apply!(enabled: true) }

    expect(Setting.get('fluxy_assistant')).to be(true)
    expect(ObjectManager::Attribute.where(name: described_class::FIELDS.keys).count).to eq(3)
    expect(AI::ProviderConnection.where(name: described_class::CONNECTION).count).to eq(1)
  end

  it 'leaves the switch as it stands when not told' do
    described_class.apply!(enabled: true)
    described_class.apply!

    expect(Setting.get('fluxy_assistant')).to be(true)
  end

  it 'says in the log that the model answers' do
    expect { described_class.apply! }.to output(%r{the model google/gemini-3.5-flash-lite answers}).to_stdout
  end

  context 'when the model cannot be reached' do
    before { stub_request(:post, chat_address).to_return(status: 403, body: '{}') }

    it 'says so and finishes with everything else in place' do
      expect { described_class.apply! }.to output(%r{the model does not answer}).to_stderr

      expect(Ticket.new).to respond_to(:fluxy_severity)
      expect(Setting.get('fluxy_assistant')).to be(false)
    end
  end
end
