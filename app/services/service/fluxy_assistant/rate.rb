# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# The client's "did it help?" for one answer of the assistant, kept with the run in the AI journal.
# Only the person who asked can rate an answer, and the first rating stands.
class Service::FluxyAssistant::Rate < Service::Base
  requires_current_user!

  attr_reader :run_id, :helped

  def initialize(run_id:, helped:)
    @run_id = run_id
    @helped = helped
  end

  def execute
    Service::AI::Analytics::UpsertUsage
      .with_current_user(current_user)
      .execute(run, rating: helped)
  rescue Service::AI::Analytics::UpsertUsage::FeedbackAlreadyProvidedError
    AI::Analytics::Usage.find_by!(ai_analytics_run: run, user: current_user)
  end

  private

  def run
    @run ||= AI::Analytics::Run.find_by!(
      id:           run_id,
      identifier:   Service::AI::Feature::FluxyClientAnswer::JOURNAL,
      triggered_by: current_user,
    )
  end
end
