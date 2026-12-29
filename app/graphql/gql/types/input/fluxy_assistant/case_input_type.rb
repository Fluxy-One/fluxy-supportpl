# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

module Gql::Types::Input::FluxyAssistant
  class CaseInputType < Gql::Types::BaseInputObject
    description 'A case as the Fluxy form sends it.'

    argument :about, String, description: 'What the case is about: not_working, question, billing or idea.'
    argument :severity, String, required: false, description: 'For not_working: minor, major or down.'
    argument :billing_signal, String, required: false, description: 'For billing: account_blocked, payment_failed or deadline_close; none when nothing is blocked.'
    argument :title, String, description: 'One line naming the case.'
    argument :text, String, description: 'The message, in the person\'s own words.'
    argument :run_ids, [Integer], required: false, description: 'Journal entries of the talk with the assistant that led to this case.'
    argument :attachments, Gql::Types::Input::AttachmentInputType, required: false, description: 'Files uploaded for the message.'
  end
end
