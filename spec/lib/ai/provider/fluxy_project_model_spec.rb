# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

require 'rails_helper'

RSpec.describe AI::Provider::FluxyProjectModel do
  let(:config)       { { url: 'https://models.example/v1/openapi', model: 'vendor/model' } }
  let(:token_answer) { { access_token: 'first-token', expires_in: 3600, token_type: 'Bearer' } }

  before do
    described_class.forget_token
    stub_request(:get, described_class::TOKEN_URL)
      .with(headers: { 'Metadata-Flavor' => 'Google' })
      .to_return({ status: 200, body: token_answer.to_json }, { status: 200, body: token_answer.merge(access_token: 'second-token').to_json })
  end

  after { described_class.forget_token }

  it 'is a provider a connection can name' do
    expect(AI::Provider.by_name('fluxy_project_model')).to eq(described_class)
  end

  it 'asks with the token the platform hands out, not with a stored one' do
    request = stub_request(:post, 'https://models.example/v1/openapi/chat/completions')
      .with(headers: { 'Authorization' => 'Bearer first-token' })
      .to_return(status: 200, headers: { 'Content-Type' => 'application/json' }, body: { choices: [{ message: { content: 'Hello' } }], usage: {} }.to_json)

    described_class.new(config: config.merge(token: 'stored-token')).chat(prompt_system: 'System', prompt_user: 'User', prompt_image: nil)

    expect(request).to have_been_requested
  end

  it "uses the project's own address in the European Union when the connection names none" do
    stub_request(:get, described_class::PROJECT_URL).with(headers: { 'Metadata-Flavor' => 'Google' }).to_return(status: 200, body: "my-project\n")
    request = stub_request(:post, 'https://aiplatform.eu.rep.googleapis.com/v1/projects/my-project/locations/eu/endpoints/openapi/chat/completions')
      .to_return(status: 200, headers: { 'Content-Type' => 'application/json' }, body: { choices: [{ message: { content: 'Hello' } }], usage: {} }.to_json)

    described_class.new(config: { model: 'vendor/model' }).chat(prompt_system: 'System', prompt_user: 'User', prompt_image: nil)

    expect(request).to have_been_requested
  end

  it 'keeps a token until shortly before it runs out', :aggregate_failures do
    expect(described_class.access_token).to eq('first-token')

    travel_to((3600 - described_class::TOKEN_MARGIN - 1).seconds.from_now) do
      expect(described_class.access_token).to eq('first-token')
    end

    travel_to((3600 - described_class::TOKEN_MARGIN + 1).seconds.from_now) do
      expect(described_class.access_token).to eq('second-token')
    end
  end

  it 'reports a refused token as a request error and keeps none', :aggregate_failures do
    stub_request(:get, described_class::TOKEN_URL).to_return(status: 403, body: 'forbidden')

    expect { described_class.access_token }.to raise_error(AI::Provider::RequestError, %r{403})
    expect(described_class.instance_variable_get(:@token)).to be_nil
  end

  it 'reports an unreachable platform as a request error' do
    stub_request(:get, described_class::TOKEN_URL).to_timeout

    expect { described_class.access_token }.to raise_error(AI::Provider::RequestError)
  end
end
