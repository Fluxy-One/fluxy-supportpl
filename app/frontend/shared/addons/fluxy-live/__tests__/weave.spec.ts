/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// @ts-expect-error -- a build script without types
import { discoverAddonWeaveRules } from '../../../../build/addonWeave/discoverRules.mjs'
import addonWeavePlugin from '../../../../build/addonWeave/plugin.mjs'

// A rule that no longer finds its place fails the image build after minutes; here it fails at once.
describe('every weave rule finds its place', async () => {
  const rules: { target: string }[] = await discoverAddonWeaveRules()
  const targets = [...new Set(rules.map((rule) => rule.target))]
  const plugin = addonWeavePlugin(rules) as any
  const transform = plugin.transform.handler ?? plugin.transform

  it.each(targets)('%s', (target) => {
    const file = resolve(__dirname, '../../../..', target)
    const code = readFileSync(file, 'utf8')
    expect(transform.call({}, code, file)).toBeTruthy()
  })
})
