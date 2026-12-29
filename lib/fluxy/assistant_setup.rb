# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# What the assistant and the "Open a case" form rely on in a running installation: the switch,
# the three fields of a case, and the connection to the model. Run by the init job before a
# rollout; safe to repeat.
module Fluxy::AssistantSetup
  SWITCH     = 'fluxy_assistant'.freeze
  CONNECTION = 'Fluxy project model'.freeze # rubocop:disable Zammad/DetectTranslatableString -- a record's name
  MODEL      = 'google/gemini-3.5-flash-lite'.freeze

  # name => [label, { stored value => label }]. The stored values are what the form sends.
  FIELDS = {
    'fluxy_about'          => ['About', {
      'not_working' => __('Something does not work'),
      'question'    => __('A question'),
      'billing'     => __('Invoice, payment or contract'),
      'idea'        => __('An idea or a request'),
    }],
    'fluxy_severity'       => ['Severity', {
      'minor' => __('Minor issue'),
      'major' => __('Major issue'),
      'down'  => __('System down'),
    }],
    'fluxy_billing_signal' => [__('Billing blocker'), {
      'account_blocked' => __('Our account is blocked'),
      'payment_failed'  => __('A payment failed'),
      'deadline_close'  => __('A renewal or a deadline is close'),
    }],
  }.freeze

  # Agents see and may correct the fields; a client sets them through the form only.
  SCREENS = {
    'create_middle' => { 'ticket.agent' => { 'shown' => true, 'null' => true }, 'ticket.customer' => { 'shown' => false } },
    'edit'          => { 'ticket.agent' => { 'shown' => true, 'null' => true }, 'ticket.customer' => { 'shown' => false } },
  }.freeze

  module_function

  # `enabled` is nil to leave the switch as it stands, true or false to set it.
  def apply!(enabled: nil, model: MODEL)
    switch(enabled)
    fields
    connection(model)
  end

  def switch(enabled)
    Setting.create_if_not_exists(
      title:       __('Fluxy assistant'),
      name:        SWITCH,
      area:        'Fluxy',
      description: __('Clients can ask the assistant, which answers from the knowledge base, and open a case through the Fluxy form.'),
      options:     {},
      state:       false,
      preferences: { permission: ['admin'] },
      frontend:    true,
    )

    Setting.set(SWITCH, enabled) if !enabled.nil?
  end

  def fields
    FIELDS.each_with_index do |(name, (display, options)), index|
      ObjectManager::Attribute.add(
        object:        'Ticket',
        name:,
        display:,
        data_type:     'select',
        data_option:   { 'default' => '', 'options' => options, 'customsort' => 'on', 'nulloption' => true, 'multiple' => false, 'null' => true, 'translate' => true, 'maxlength' => 255 },
        active:        true,
        screens:       SCREENS,
        position:      1600 + index,
        created_by_id: 1,
        updated_by_id: 1,
      )
    end

    ObjectManager::Attribute.migration_execute(false) if ObjectManager::Attribute.pending_migration?
  end

  # One real question to the model, so the job's log says whether it answers from here. A model
  # that does not answer stops no rollout: the assistant then leaves every question to a person.
  def connection(model)
    record = AI::ProviderConnection.find_or_initialize_by(name: CONNECTION)
    record.update!(provider: 'fluxy_project_model', config: { 'model' => model }, default_chat: true)

    # Zammad lets its AI switch on only once a connection exists.
    Setting.set('ai_provider', true)

    record.record_call { record.provider_instance.ask(prompt_system: 'Reply with the single word OK.', prompt_user: 'OK?') } # rubocop:disable Zammad/DetectTranslatableString -- a prompt
    puts "Fluxy assistant: the model #{model} answers." # rubocop:disable Rails/Output -- the job's log is read for this line
  rescue => e
    Rails.logger.error { "Fluxy assistant: the model does not answer: #{e.class.name}: #{e.message}" }
    warn "Fluxy assistant: the model does not answer: #{e.class.name}: #{e.message}"
  end
end
