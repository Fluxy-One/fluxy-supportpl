# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

require 'rails_helper'

RSpec.describe Fluxy::SecretScan do
  # The samples are put together here, so that no scanner takes this file for a leak.
  {
    ['-----BEGIN RSA ', 'PRIVATE KEY-----']                          => 'a private key',
    ['key AKIA', 'IOSFODNN7ABCDEFG here']                            => 'an AWS access key',
    ['AIza', 'SyA1234567890abcdefghijklmnopqrstuv']                  => 'a Google API key',
    ['token ya29', '.a0AfH6SMBx1234567890abcdefgh']                  => 'a Google OAuth token',
    ['ghp', '_abcdefghijklmnopqrstuvwxyz0123456789']                 => 'a GitHub token',
    ['xox', 'b-123456789012-abcdefghij']                             => 'a Slack token',
    ['sk_', 'live_abcdefghijklmnop1234']                             => 'a Stripe key',
    ['sk-', 'ant-api03-abcdefghijklmnopqrstuvwxyz0123456789ABCD']    => 'an Anthropic or OpenAI key',
    ['Authorization: Bearer ', 'abcdefghijklmnopqrstuvwxyz012345']   => 'a bearer token',
    ['password', '=hunter22']                                        => 'a password, secret or key in the text',
    ['"api_key', '": "a1b2c3d4e5f6"']                                => 'a password, secret or key in the text',
    ['postgres://admin:', 'Sup3rPass@db.internal/x']                 => 'a password in an address',
    ['Write to ivan.petrov', '@gmail.com']                           => described_class::EMAIL_RULE,
  }.each do |parts, rule|
    it "finds #{rule}: #{parts.first}…" do
      expect(described_class.scan("first line\n#{parts.join}").map(&:to_a)).to include([2, rule])
    end
  end

  [
    'Write to docs@fluxy.one or support@team.fluxy.one.',
    'Example: user@example.com, a@example.org, b@shop.example, c@x.test',
    'password=<your password>',
    'password: ********',
    'api_key=${API_KEY}',
    'token: YOUR_TOKEN',
    'Authorization: Bearer <token>',
    'The password must be at least 12 characters.',
    'https://user:<password>@host.example.com',
    'The GTIN 09506000134352 and lot ABC123.',
  ].each do |line|
    it "lets pass: #{line}" do
      expect(described_class.scan(line)).to be_empty
    end
  end

  it 'reads the text of HTML across formatting and counts blocks as lines' do
    html = "<h1>T</h1><p></p><p>pass<b>word</b>=hunt<i>er22</i></p><pre><code>a\nb</code></pre>"
    expect(described_class.scan_html(html).map(&:to_a)).to eq([[2, 'a password, secret or key in the text']])
  end

  it 'reads the addresses of links' do
    html = '<p><a href="mailto:ivan@gmail.com">write</a></p>'
    expect(described_class.scan_html(html).first.rule).to end_with('(in a link)')
  end

  it 'refuses to save an article with a secret' do
    answer = create(:knowledge_base_answer)
    expect { answer.translations.first.content.update!(body: "password#{'='}hunter22") }
      .to raise_error(Exceptions::UnprocessableContent, %r{Nothing was saved})
  end
end
