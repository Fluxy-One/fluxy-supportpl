# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# One question of a client to the assistant: picks the knowledge base answers this person may read,
# asks the model to answer from them alone, and returns the answer in the shape the screen shows.
# Without a knowledge base answer to offer, no model is asked: the question goes to a person.
class Service::FluxyAssistant::Ask < Service::Base
  requires_current_user!

  QUESTION_LENGTH = 2_000
  EARLIER_TURNS   = 5
  ANSWERS         = 6
  ANSWER_LENGTH   = 2_000
  # A person asks this many questions an hour at most; it bounds what one account can spend.
  HOURLY_LIMIT    = 30

  Result = Struct.new(:answered, :verdict, :sub, :steps, :sources, :run, keyword_init: true)
  Source = Struct.new(:id, :title, keyword_init: true)

  attr_reader :question, :earlier

  # `earlier` is what was asked and answered before in the same talk: [{ question:, answer: }].
  def initialize(question:, earlier: [])
    @question = question.to_s.strip.first(QUESTION_LENGTH)
    @earlier  = Array(earlier).last(EARLIER_TURNS).map do |turn|
      { question: turn[:question].to_s.first(QUESTION_LENGTH), answer: turn[:answer].to_s.first(ANSWER_LENGTH) }
    end
  end

  def execute
    raise Exceptions::UnprocessableContent, __('The question is empty.') if question.blank?

    return unanswered if answers.empty? || !AI::ProviderConnection.for_chat(nil)

    raise Exceptions::UnprocessableContent, __('That is a lot of questions in one hour. Please open a case, a person will answer it.') if over_limit?

    result = Service::AI::Feature::FluxyClientAnswer.new( # rubocop:disable Zammad/ForbidCallingServiceDirectly
      context_data:         { question:, earlier:, answers:, user: current_user },
      persistence_strategy: :request_only,
    ).execute

    shaped(result)
  end

  private

  def shaped(result)
    content = result.content

    Result.new(
      answered: content['answered'],
      verdict:  content['verdict'],
      sub:      content['sub'],
      steps:    content['steps'],
      sources:  answers.select { |answer| content['sources'].include?(answer[:id]) }.map { |answer| Source.new(id: answer[:id], title: answer[:title]) },
      run:      result.ai_analytics_run,
    )
  end

  def over_limit?
    AI::Analytics::Run
      .where(identifier: Service::AI::Feature::FluxyClientAnswer::JOURNAL, triggered_by: current_user, created_at: 1.hour.ago..)
      .count >= HOURLY_LIMIT
  end

  def unanswered
    Result.new(answered: false, verdict: '', sub: '', steps: [], sources: [], run: nil)
  end

  def answers
    @answers ||= translations.map do |translation|
      { id: translation.answer_id, title: translation.title.to_s, text: translation.content&.body_text_only.to_s.first(ANSWER_LENGTH) }
    end
  end

  # What the search finds for the question first; a small knowledge base is then filled up with
  # its other answers, because a question seldom shares its words with the answer that settles it.
  def translations
    return [] if !knowledge_base

    found = searched
    found + others(except: found.map(&:answer_id), count: ANSWERS - found.size)
  end

  def knowledge_base
    @knowledge_base ||= ::KnowledgeBase.active.first
  end

  def searched
    Service::KnowledgeBase::Search
      .with_current_user(current_user)
      .execute(query: question, knowledge_base:, entity: :answer, limit: ANSWERS, include_drafts_and_archived: false)
      .results
      .filter_map(&:translation)
      .uniq(&:answer_id)
      .first(ANSWERS)
  rescue => e
    Rails.logger.error { "Fluxy assistant: the knowledge base search failed: #{e.class.name}" }
    []
  end

  def others(except:, count:)
    return [] if !count.positive?

    ::KnowledgeBase::Answer
      .visible_to_user(current_user)
      .joins(:category)
      .where(knowledge_base_categories: { knowledge_base_id: knowledge_base.id })
      .where.not(id: except)
      .reorder(updated_at: :desc)
      .limit(count)
      .filter_map { |answer| answer.translations.min_by { |translation| translation.kb_locale_id == primary_locale_id ? 0 : 1 } }
  end

  def primary_locale_id
    @primary_locale_id ||= knowledge_base.kb_locales.find_by(primary: true)&.id
  end
end
