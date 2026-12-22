# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# Finds secrets and foreign mail addresses in the text of an article before it is saved: articles
# are read by clients, a key in an example is still a key. The rules are those of the Fluxy
# documentation portal; spec/lib/fluxy/secret_scan_spec.rb has a case for each.
module Fluxy
  module SecretScan
    Finding = Struct.new(:line, :rule)

    KEY_WORDS = 'password|passwd|pwd|passphrase|secret|client[_-]?secret|api[_-]?key|access[_-]?key|' \
                'private[_-]?key|access[_-]?token|auth[_-]?token|token'.freeze

    # A rule with `true` at the end lets values pass that only show where a secret goes.
    RULES = [
      ['a private key',                         %r{-----BEGIN [A-Z0-9 ]*PRIVATE KEY( BLOCK)?-----}, false],
      ['an AWS access key',                     %r{\b(AKIA|ASIA)[0-9A-Z]{16}\b}, false],
      ['a Google API key',                      %r{\bAIza[0-9A-Za-z_-]{35}\b}, false],
      ['a Google OAuth token',                  %r{\bya29\.[0-9A-Za-z_-]{20,}}, false],
      ['a GitHub token',                        %r{\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{22,})\b}, false],
      ['a Slack token',                         %r{\bxox[abposr]-[A-Za-z0-9-]{10,}}, false],
      ['a Stripe key',                          %r{\b(sk|rk)_live_[0-9A-Za-z]{16,}\b}, false],
      ['an Anthropic or OpenAI key',            %r{\bsk-(ant-)?[A-Za-z0-9_-]{32,}}, false],
      ['a JSON Web Token',                      %r{\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}}, false],
      ['a bearer token',                        %r{\bbearer\s+([A-Za-z0-9._~+/-]{20,}=*)}i, true],
      ['a password, secret or key in the text', %r{\b(?:#{KEY_WORDS})["']?\s*[:=]\s*["']?([^\s"'`,;)]{4,})}i, true],
      ['a password in an address',              %r{\b[a-z][a-z0-9+.-]*://[^\s/:@]+:([^\s/@]{3,})@}, true],
    ].freeze

    EMAIL           = %r{[A-Za-z0-9._%+-]+@((?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,})\b}
    EMAIL_RULE      = 'an email address outside @fluxy.one and the example domains'.freeze
    ALLOWED_DOMAINS = %w[fluxy.one example.com example.org example.net].freeze
    ALLOWED_TLDS    = %w[example test invalid localhost].freeze

    BLOCK_ELEMENTS = %w[p div li tr h1 h2 h3 h4 h5 h6 pre blockquote table ul ol section article].freeze

    module_function

    def scan(text)
      text.split("\n").each_with_index.flat_map do |line, index|
        rules = RULES.filter_map { |name, pattern, placeholders| name if hit?(line, pattern, placeholders) }
        rules << EMAIL_RULE if line.scan(EMAIL).any? { |(domain)| !email_allowed?(domain) }
        rules.map { |rule| Finding.new(index + 1, rule) }
      end
    end

    # The body of an article is HTML: one line per block, empty ones left out, and the addresses of
    # its links, which a reader does not see but can copy.
    def scan_html(html)
      fragment = Nokogiri::HTML::DocumentFragment.parse(html.to_s)
      links    = fragment.css('a[href]').map { |link| link['href'].to_s }

      fragment.css('br').each { |node| node.replace("\n") }
      fragment.css(BLOCK_ELEMENTS.join(',')).each { |node| node.add_child("\n") }

      lines = fragment.text.split("\n").map(&:strip).reject(&:empty?)

      scan(lines.join("\n")) + scan(links.join("\n")).map { |finding| Finding.new(nil, "#{finding.rule} (in a link)") }
    end

    def message(findings)
      list = findings.uniq.first(5).map { |finding| finding.line ? "#{finding.rule}, line #{finding.line}" : finding.rule }

      "Nothing was saved. The text looks like it holds a secret or a personal address: #{list.join('; ')}."
    end

    def hit?(line, pattern, placeholders)
      line.to_enum(:scan, pattern).any? { !placeholders || !placeholder?(Regexp.last_match[-1]) }
    end

    def placeholder?(value)
      value = value.gsub(%r{\A["']+|["']+\z}, '')
      lower = value.downcase

      value.start_with?('<', '$', '{{') ||
        lower.delete('*x.•_-').empty? ||
        %w[example your placeholder].any? { |word| lower.include?(word) } ||
        %w[changeme secret password redacted hidden none null].include?(lower)
    end

    def email_allowed?(domain)
      domain = domain.downcase

      ALLOWED_DOMAINS.any? { |allowed| domain == allowed || domain.end_with?(".#{allowed}") } ||
        ALLOWED_TLDS.any? { |tld| domain.end_with?(".#{tld}") }
    end
  end
end
