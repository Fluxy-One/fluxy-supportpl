# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# Opens a client's case from the Fluxy form: what it is about, how severe it is, a title, the
# message and its files. What the assistant answered before goes along as an internal note, taken from the AI
# journal and not from the browser, so the person who answers reads what the client was really told.
class Service::FluxyAssistant::OpenCase < Service::Base
  requires_current_user!

  TITLE_LENGTH = 120

  attr_reader :about, :severity, :billing_signal, :title, :text, :run_ids, :attachments

  # @param attachments [Hash] form_id and files, as Zammad's own forms send what was uploaded
  def initialize(about:, title:, text:, severity: nil, billing_signal: nil, run_ids: [], attachments: nil)
    @about          = about.to_s
    @severity       = severity.presence
    @billing_signal = billing_signal.presence
    @title          = title.to_s.strip.first(TITLE_LENGTH)
    @text           = text.to_s.strip
    @run_ids        = Array(run_ids).map(&:to_i).uniq
    @attachments    = attachments.to_h.deep_symbolize_keys.slice(:form_id, :files)
  end

  def execute
    check!

    Transaction.execute do
      ticket = Service::Ticket::Create
        .with_current_user(current_user)
        .execute(ticket_data: { title:, group:, customer: current_user, article: })

      as_system do
        ticket.update!(fluxy_about: about, fluxy_severity: (severity if bug?), fluxy_billing_signal: (billing_signal if billing?))
        note_talk(ticket)
      end

      ticket
    end
  end

  private

  def article
    { body: text, type: 'web', sender: 'Customer', internal: false, content_type: 'text/plain' }.tap do |data|
      data[:attachments] = attachments if attachments[:form_id].present?
    end
  end

  def bug?     = about == 'not_working'
  def billing? = about == 'billing'

  def check!
    invalid!(__('Choose what the case is about.')) if options('fluxy_about').exclude?(about)
    invalid!(__('Choose a Severity.')) if bug? && options('fluxy_severity').exclude?(severity)
    invalid!(__('That is not one of the billing choices.')) if billing? && billing_signal && options('fluxy_billing_signal').exclude?(billing_signal)
    invalid!(__('Give the case a title.')) if title.blank?
    invalid!(__('Write what happened.')) if text.blank?
    invalid!(__('Cases cannot be opened right now.')) if !group
  end

  def invalid!(message)
    raise Exceptions::UnprocessableContent, message
  end

  def options(field)
    Fluxy::AssistantSetup::FIELDS.fetch(field).last.keys
  end

  # The first group clients may open cases in.
  def group
    @group ||= begin
      ids   = Array(Setting.get('customer_ticket_create_group_ids')).compact_blank
      scope = ::Group.where(active: true)
      scope = scope.where(id: ids) if ids.any?

      scope.reorder(:id).first
    end
  end

  # The fields are not on the client's own screens, and the note is internal: both are written
  # by the system on the client's behalf.
  def as_system(&)
    UserInfo.with_user_id(1, &)
  end

  def runs
    @runs ||= AI::Analytics::Run
      .where(id: run_ids, identifier: Service::AI::Feature::FluxyClientAnswer::JOURNAL, triggered_by: current_user)
      .reorder(:id)
      .to_a
  end

  def note_talk(ticket)
    return if runs.empty?

    ::Ticket::Article.create!(
      ticket:,
      type:         ::Ticket::Article::Type.lookup(name: 'note'),
      sender:       ::Ticket::Article::Sender.lookup(name: 'System'),
      internal:     true,
      content_type: 'text/plain',
      subject:      __('What the assistant answered before this case'),
      body:         runs.map { |run| told(run) }.join("\n\n"),
    )

    runs.each { |run| run.update!(related_object: ticket) }
  end

  def told(run)
    answer = run.content.to_h
    lines  = ["Client: #{Service::AI::Feature::FluxyClientAnswer.question_of(run)}"]
    lines << "Assistant#{' (left to a person)' if answer['answered'] == false}: #{[answer['verdict'], answer['sub']].compact_blank.join(' ')}"
    lines.concat(Array(answer['steps']).each_with_index.map { |step, index| "  #{index + 1}. #{step}" })

    helped = run.usages.find { |usage| usage.user_id == current_user.id }&.rating
    lines << "Client said it #{helped ? 'helped' : 'did not help'}." if !helped.nil?

    lines.join("\n")
  end
end
