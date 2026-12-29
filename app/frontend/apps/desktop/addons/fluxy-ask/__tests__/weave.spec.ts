/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// @ts-expect-error -- a build script without types
import { discoverAddonWeaveRules } from '../../../../../build/addonWeave/discoverRules.mjs'
import addonWeavePlugin from '../../../../../build/addonWeave/plugin.mjs'

const TARGET = 'apps/desktop/AppDesktop.vue'

describe('where a client lands', async () => {
  const rules: { target: string; scriptSetup?: string }[] = await discoverAddonWeaveRules()
  const own = rules.filter(
    (rule) => rule.target === TARGET && rule.scriptSetup?.includes('addons/fluxy-ask/'),
  )
  const plugin = addonWeavePlugin(own) as any
  const transform = plugin.transform.handler ?? plugin.transform
  const file = resolve(__dirname, '../../../../..', TARGET)
  const result = transform.call({}, readFileSync(file, 'utf8'), file)
  const code: string = typeof result === 'string' ? result : result.code

  it('is one rule', () => {
    expect(own).toHaveLength(1)
  })

  it('is decided inside the app, where the router, the session and the settings are at hand', () => {
    expect(code).toContain("from '#desktop/addons/fluxy-ask/landing.ts'")
    expect(code).toMatch(/const router = useRouter\(\)/)
    expect(code).toMatch(/const session = useSessionStore\(\)/)
    expect(code).toMatch(/const application = useApplicationStore\(\)/)
  })

  it('covers the first page load as well as every later navigation', () => {
    expect(code).toContain('router.beforeEach(__fluxyLand)')
    expect(code).toContain('router.beforeResolve(__fluxyLand)')
  })
})
