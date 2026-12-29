/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

// Fluxy sidebar: one way to collapse it at every window width.
export const addonWeaveRules = [
  {
    // Zammad shows the handle on the sidebar edge from 1024 px up only.
    target: 'apps/desktop/components/layout/LayoutSidebar.vue',
    template: [
      {
        match: { component: 'CollapseButton' },
        setAttribute: {
          name: 'class',
          value: 'absolute top-12.25 z-30 flex peer-hover:opacity-100',
        },
      },
    ],
  },
  {
    // Below 1024 px Zammad adds a second button beside the avatar. Without hover there is no edge
    // handle, so touch screens keep it.
    target: 'apps/desktop/components/layout/LayoutSidebar/LeftSidebar/LeftSidebarFooterMenu.vue',
    template: [{ match: { component: 'CollapseButton' }, addAttribute: 'v-if="isTouchDevice"' }],
  },
]
