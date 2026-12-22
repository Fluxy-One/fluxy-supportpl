# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

require 'rails_helper'

RSpec.describe 'Long polling and the session', type: :request do
  let(:admin)     { create(:admin) }
  let(:customer)  { create(:customer) }
  let(:client_id) { SecureRandom.uuid }

  before do
    authenticated_as(admin, via: :browser)
    Sessions.create(client_id, { 'id' => admin.id }, { type: 'ajax' })

    allow(Sessions).to receive(:touch).and_wrap_original do |original, *args|
      original.call(*args).tap do
        stored = Session.last
        stored.data = stored.data.merge('user_id' => customer.id)
        stored.save!
        Sessions.send(client_id, { 'event' => 'example' })
      end
    end
  end

  it 'keeps a switch made while the request was waiting', :aggregate_failures do
    post '/api/v1/message_receive', params: { client_id: client_id, data: {} }, as: :json

    expect(response).to have_http_status(:ok)
    expect(Session.last.data['user_id']).to eq(customer.id)
  end
end
