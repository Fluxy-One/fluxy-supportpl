# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

require 'rails_helper'

RSpec.describe Service::FluxyAssistant::OpenCase, :aggregate_failures, db_strategy: :reset do
  subject(:open_case) { described_class.with_current_user(customer).execute(**input) }

  let(:customer) { create(:customer) }
  let(:group)    { Group.reorder(:id).first }
  let(:input)    { { about: 'not_working', severity: 'major', title: 'Import rejected my rows', text: "212 rows rejected.\nThe codes are correct." } }

  before do
    stub_request(:any, %r{metadata\.google\.internal}).to_return(status: 404)
    Fluxy::AssistantSetup.switch(true)
    Fluxy::AssistantSetup.fields
  end

  def run_for(user, question:, content:)
    feature = Service::AI::Feature::FluxyClientAnswer.new(context_data: { question:, answers: [], user: }, persistence_strategy: :request_only) # rubocop:disable Zammad/ForbidCallingServiceDirectly

    create(:ai_analytics_run, identifier: 'fluxy_client_answer', triggered_by: user, related_object: nil, content:, payload: { prompt_user: feature.send(:prompt_user) })
  end

  it 'opens the client\'s case with its fields and the message as the client\'s own' do
    ticket = open_case

    expect(ticket).to have_attributes(title: 'Import rejected my rows', customer_id: customer.id, group_id: group.id,
                                      fluxy_about: 'not_working', fluxy_severity: 'major', fluxy_billing_signal: nil)
    expect(ticket.articles.sole).to have_attributes(body: "212 rows rejected.\nThe codes are correct.", internal: false, created_by_id: customer.id)
    expect(ticket.articles.sole.sender.name).to eq('Customer')
  end

  context 'with a billing case' do
    let(:input) { { about: 'billing', severity: 'down', billing_signal: 'payment_failed', title: 'Renewal', text: 'Declined.' } }

    it 'keeps the billing signal and no Severity' do
      expect(open_case).to have_attributes(fluxy_about: 'billing', fluxy_severity: nil, fluxy_billing_signal: 'payment_failed')
    end
  end

  context 'with a question' do
    let(:input) { { about: 'question', billing_signal: 'payment_failed', title: 'German', text: 'Can a supplier write in German?' } }

    it 'keeps neither Severity nor billing signal' do
      expect(open_case).to have_attributes(fluxy_about: 'question', fluxy_severity: nil, fluxy_billing_signal: nil)
    end
  end

  context 'with a talk with the assistant before' do
    let(:first)   { run_for(customer, question: 'Rows ]]> rejected?', content: { 'answered' => true, 'verdict' => 'Add the code.', 'sub' => 'Saved rows stay.', 'steps' => ['Open Settings', 'Add the code'] }) }
    let(:second)  { run_for(customer, question: 'Must we declare it?', content: { 'answered' => false, 'verdict' => 'A person at Fluxy will answer this in a case.', 'steps' => [] }) }
    let(:foreign) { run_for(create(:customer), question: 'Somebody else asked this', content: { 'answered' => true, 'verdict' => 'Not yours.' }) }
    let(:input)   { super().merge(run_ids: [second.id, first.id, foreign.id]) }

    before { Service::FluxyAssistant::Rate.with_current_user(customer).execute(run_id: first.id, helped: false) }

    it 'adds what the assistant told this client as an internal note, in the order asked' do
      note = open_case.articles.reorder(:id).last

      expect(note).to have_attributes(internal: true, subject: 'What the assistant answered before this case')
      expect(note.sender.name).to eq('System')
      expect(note.body).to eq(<<~TALK.chomp)
        Client: Rows ]]> rejected?
        Assistant: Add the code. Saved rows stay.
          1. Open Settings
          2. Add the code
        Client said it did not help.

        Client: Must we declare it?
        Assistant (left to a person): A person at Fluxy will answer this in a case.
      TALK
    end

    it 'ties the journal entries of this client to the case and leaves others alone' do
      ticket = open_case

      expect([first, second].map { |run| run.reload.related_object }).to all(eq(ticket))
      expect(foreign.reload.related_object).to be_nil
    end
  end

  {
    'an unknown kind'               => { about: 'other' },
    'a bug without Severity'        => { severity: nil },
    'a bug with a made-up Severity' => { severity: 'urgent' },
    'no title'                      => { title: ' ' },
    'no message'                    => { text: '' },
  }.each do |name, change|
    context "with #{name}" do
      let(:input) { super().merge(change) }

      it 'opens nothing' do
        expect { open_case }.to raise_error(Exceptions::UnprocessableContent).and not_change(Ticket, :count)
      end
    end
  end

  context 'when an agent uses the form' do
    let(:customer) { create(:agent, groups: [group]) }

    it 'opens the case in their own name' do
      expect(open_case).to have_attributes(customer_id: customer.id, fluxy_severity: 'major')
    end
  end
end
