/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// @ts-expect-error -- a build script without types
import { discoverAddonWeaveRules } from '../../../../../build/addonWeave/discoverRules.mjs'
import addonWeavePlugin from '../../../../../build/addonWeave/plugin.mjs'

const rules: { target: string }[] = await discoverAddonWeaveRules()

const woven = (target: string): string => {
  const plugin = addonWeavePlugin(rules.filter((rule) => rule.target === target)) as any
  const transform = plugin.transform.handler ?? plugin.transform
  const file = resolve(__dirname, '../../../../..', target)
  const result = transform.call({}, readFileSync(file, 'utf8'), file)

  return typeof result === 'string' ? result : result.code
}

describe('one way to collapse the sidebar', () => {
  it('shows the edge handle at every width', () => {
    const code = woven('apps/desktop/components/layout/LayoutSidebar.vue')

    expect(code).toContain('class="absolute top-12.25 z-30 flex peer-hover:opacity-100"')
    expect(code).not.toContain('hidden peer-hover:opacity-100 lg:flex')
  })

  it('keeps the button beside the avatar for touch screens only', () => {
    const code = woven(
      'apps/desktop/components/layout/LayoutSidebar/LeftSidebar/LeftSidebarFooterMenu.vue',
    )

    expect(code).toMatch(/<CollapseButton[^>]*v-if="isTouchDevice"/)
  })
})
