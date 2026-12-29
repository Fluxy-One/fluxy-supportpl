# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

require 'rails_helper'

RSpec.describe Service::FluxyAssistant::Ask do
  subject(:ask) { described_class.with_current_user(customer).execute(question:, earlier:) }

  let(:customer) { create(:customer) }
  let(:question) { 'The import rejected my rows, what now?' }
  let(:earlier)  { [] }
  let(:asked)    { [] }
  let(:llm_response) do
    { 'answered' => true, 'verdict' => 'Add the code and import again.', 'steps' => ['Open Settings'], 'sources' => [published.id] }
  end

  let(:knowledge_base) { create(:knowledge_base) }
  let(:category)       { create(:knowledge_base_category, knowledge_base:) }
  let(:published)      { create(:knowledge_base_answer, :published, category:) }

  before do
    setup_ai_provider('zammad_ai')
    allow_any_instance_of(AI::Provider::ZammadAI).to receive(:ask) do |_provider, **prompts|
      asked << prompts
      llm_response
    end
  end

  context 'with answers of every state in the knowledge base' do
    before do
      published
      create(:knowledge_base_answer, :internal, category:, translation_attributes: { title: 'Staff only' })
      create(:knowledge_base_answer, :draft, category:, translation_attributes: { title: 'Not ready' })
      create(:knowledge_base_answer, :archived, category:, translation_attributes: { title: 'Withdrawn' })
    end

    it 'answers from what the client may read and names what it used' do
      expect(ask).to have_attributes(
        answered: true,
        verdict:  'Add the code and import again.',
        steps:    ['Open Settings'],
        sources:  [have_attributes(id: published.id, title: published.translations.first.title)],
        run:      be_a(AI::Analytics::Run),
      )
    end

    it 'shows the model the published answer only' do
      ask

      expect(asked.first[:prompt_user]).to include(%(<answer id="#{published.id}">))
        .and not_include('Staff only').and not_include('Not ready').and not_include('Withdrawn')
    end

    it 'records who asked' do
      expect(ask.run.triggered_by).to eq(customer)
    end
  end

  context 'with a long talk before the question' do
    let(:earlier) { Array.new(8) { |i| { question: "Question #{i}", answer: "Answer #{i}" } } }

    before { published }

    it 'passes the last turns on' do
      ask

      expect(asked.first[:prompt_user]).to include('Question 7', 'Question 3').and not_include('Question 2')
    end
  end

  context 'with more questions in an hour than one person may ask' do
    before do
      published
      create_list(:ai_analytics_run, described_class::HOURLY_LIMIT, identifier: 'fluxy_client_answer', triggered_by: customer, related_object: nil)
    end

    it 'asks no model and points to a case', :aggregate_failures do
      expect { ask }.to raise_error(Exceptions::UnprocessableContent, %r{open a case})
      expect(asked).to be_empty
    end

    it 'does not count what others asked' do
      AI::Analytics::Run.where(triggered_by: customer).limit(1).update_all(triggered_by_id: create(:customer).id)

      expect(ask.answered).to be(true)
    end
  end

  context 'with nothing the client may read' do
    before { create(:knowledge_base_answer, :internal, category:) }

    it 'asks no model and leaves the question to a person', :aggregate_failures do
      expect(ask).to have_attributes(answered: false, sources: [], run: nil)
      expect(asked).to be_empty
    end
  end

  context 'without a model connection' do
    before do
      published
      unset_ai_provider
    end

    it 'leaves the question to a person', :aggregate_failures do
      expect(ask).to have_attributes(answered: false, run: nil)
      expect(asked).to be_empty
    end
  end

  context 'without a knowledge base' do
    it 'asks no model', :aggregate_failures do
      expect(ask).to have_attributes(answered: false, run: nil)
      expect(asked).to be_empty
    end
  end

  context 'with an empty question' do
    let(:question) { "  \n" }

    it 'is refused' do
      expect { ask }.to raise_error(Exceptions::UnprocessableContent)
    end
  end
end
