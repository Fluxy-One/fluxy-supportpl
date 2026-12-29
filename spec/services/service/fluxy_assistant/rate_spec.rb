# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

require 'rails_helper'

RSpec.describe Service::FluxyAssistant::Rate do
  subject(:rate) { described_class.with_current_user(customer).execute(run_id: run.id, helped:) }

  let(:customer) { create(:customer) }
  let(:asker)    { customer }
  let(:helped)   { true }
  let(:run)      { create(:ai_analytics_run, identifier: 'fluxy_client_answer', triggered_by: asker, related_object: nil) }

  it 'keeps the rating with the run' do
    expect(rate).to have_attributes(ai_analytics_run: run, user: customer, rating: true)
  end

  context 'when the answer was rated before' do
    before { described_class.with_current_user(customer).execute(run_id: run.id, helped: false) }

    it 'leaves the first rating in place' do
      expect(rate).to have_attributes(rating: false)
    end
  end

  context 'when somebody else asked' do
    let(:asker) { create(:customer) }

    it 'finds no such answer' do
      expect { rate }.to raise_error(ActiveRecord::RecordNotFound)
    end
  end

  context 'when the run belongs to another AI feature' do
    let(:run) { create(:ai_analytics_run, identifier: 'ticket_summarize', triggered_by: customer, related_object: nil) }

    it 'finds no such answer' do
      expect { rate }.to raise_error(ActiveRecord::RecordNotFound)
    end
  end
end
