# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# Answers a client's question from the knowledge base answers handed in, and says so when they do
# not settle it. Each run is kept in the AI journal with the person who asked.
class Service::AI::Feature::FluxyClientAnswer < Service::AI::Feature
  MAX_STEPS = 5
  # The name of these runs in the AI journal. The feature has no routing identifier of its own:
  # it is served by the default chat connection.
  JOURNAL   = 'fluxy_client_answer'.freeze

  def self.lookup_attributes(context_data, locale)
    {
      identifier:   JOURNAL,
      locale:,
      triggered_by: context_data[:user],
    }
  end

  # The edition of the prompt: a run in the journal says which rules the model answered under.
  def self.lookup_version(_context_data, _locale)
    '1'
  end

  # The question of a run, as it was handed to the model (see the user prompt of this feature).
  def self.question_of(run)
    run.payload.to_h['prompt_user'].to_s[%r{<question><!\[CDATA\[(.*)\]\]></question>\s*\z}m, 1].to_s.gsub(']]]]><![CDATA[>', ']]>')
  end

  def analytics?
    true
  end

  def validate_result!(result)
    valid = result.is_a?(Hash) && [true, false].include?(result['answered']) && result['verdict'].is_a?(String) && result['verdict'].present?

    raise InvalidResultKeysError if !valid
  end

  # The model's answer in one fixed shape: the screen shows nothing the shape does not hold.
  def post_transform_result(result)
    known = context_data[:answers].to_a.map { |answer| answer[:id] } # rubocop:disable Rails/Pluck

    {
      'answered' => result['answered'],
      'verdict'  => result['verdict'].strip,
      'sub'      => result['sub'].is_a?(String) ? result['sub'].strip : '',
      'steps'    => Array(result['steps']).grep(String).map(&:strip).compact_blank.first(MAX_STEPS),
      'sources'  => Array(result['sources']).map(&:to_i) & known,
    }
  end

  def options
    {
      temperature: 0.1,
    }
  end
end
