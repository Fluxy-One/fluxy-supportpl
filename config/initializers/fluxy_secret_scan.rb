# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# An article whose title or body holds a secret or a foreign mail address is not saved, whoever
# writes it: a person in any interface or a program over the API. See lib/fluxy/secret_scan.rb.
Rails.application.config.to_prepare do
  KnowledgeBase::Answer::Translation::Content.before_save do
    if will_save_change_to_body?
      findings = Fluxy::SecretScan.scan_html(body)
      raise Exceptions::UnprocessableContent, Fluxy::SecretScan.message(findings) if findings.any?
    end
  end

  KnowledgeBase::Answer::Translation.before_save do
    if will_save_change_to_title?
      findings = Fluxy::SecretScan.scan(title.to_s)
      raise Exceptions::UnprocessableContent, Fluxy::SecretScan.message(findings) if findings.any?
    end
  end
rescue ActiveRecord::StatementInvalid, ActiveRecord::ConnectionNotEstablished, ActiveRecord::NoDatabaseError => e
  # The image is built without a database, see models_preload.rb.
  warn "Articles are not checked for secrets: #{e.message}"
end
