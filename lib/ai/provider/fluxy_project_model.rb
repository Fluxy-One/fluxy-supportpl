# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

require 'net/http'

# A model served by the cloud project this installation runs in, reached over the project's
# OpenAI compatible address. The platform hands the running service a short-lived token, so no
# key is stored anywhere; CustomOpenAI, which this builds on, keeps a fixed token in the connection.
class AI::Provider::FluxyProjectModel < AI::Provider::CustomOpenAI
  TOKEN_URL     = 'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token'.freeze
  PROJECT_URL   = 'http://metadata.google.internal/computeMetadata/v1/project/project-id'.freeze
  # Where the project serves its models from data centres in the European Union only.
  ADDRESS       = 'https://aiplatform.eu.rep.googleapis.com/v1/projects/%{project}/locations/eu/endpoints/openapi'.freeze
  TOKEN_TIMEOUT = 5
  # A token is replaced this many seconds before it runs out.
  TOKEN_MARGIN  = 120

  @token_lock = Mutex.new

  class << self
    def check_temperature_support!(config, related_object: nil)
      super(with_token(config), related_object:)
    end

    # Chat only: nothing here builds a search by meaning on this connection.
    def supports_embeddings?
      false
    end

    def models(config, related_object: nil)
      super(with_token(config), related_object:)
    end

    # The connection's config with the current token in the place CustomOpenAI reads it from, and
    # with the project's own address where the connection names none.
    def with_token(config)
      config = (config.presence || {}).to_h.deep_symbolize_keys

      config.merge(token: access_token, url: config[:url].presence || address)
    end

    def address
      @address ||= format(ADDRESS, project: platform_answer(PROJECT_URL).strip)
    end

    def access_token
      @token_lock.synchronize do
        @token = nil if @token_until && Time.current >= @token_until
        @token ||= fetch_token
      end
    end

    def forget_token
      @token_lock.synchronize { @token = @token_until = @address = nil }
    end

    private

    def fetch_token
      data = JSON.parse(platform_answer(TOKEN_URL))

      raise AI::Provider::RequestError, __('The platform returned no access token.') if data['access_token'].blank?

      @token_until = Time.current + [data['expires_in'].to_i - TOKEN_MARGIN, 0].max
      data['access_token']
    rescue JSON::ParserError
      raise AI::Provider::RequestError, __('The platform token could not be read.')
    end

    def platform_answer(url)
      uri  = URI(url)
      http = Net::HTTP.new(uri.host, uri.port)
      http.open_timeout = http.read_timeout = TOKEN_TIMEOUT

      response = http.get(uri.request_uri, 'Metadata-Flavor' => 'Google')
      raise AI::Provider::RequestError, "The platform refused #{uri.path}: #{response.code}" if response.code.to_i != 200

      response.body
    rescue SystemCallError, SocketError, Timeout::Error => e
      raise AI::Provider::RequestError, "The platform did not answer: #{e.class.name}"
    end
  end

  def initialize(config: {}, **)
    super(config: self.class.with_token(config), **)
  end
end
