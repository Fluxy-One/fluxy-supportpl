/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

// The dashboard exists in the old interface only. The new sidebar leads to it, so the team has the
// same entries in both. A plain link: it leaves the new app.
export const addonWeaveRules = [
  {
    target: 'apps/desktop/components/PageNavigation/PageNavigation.vue',
    template: [
      {
        match: { hasClass: 'basis-full' },
        prepend: `<li v-if="hasPermission('ticket.agent')" class="flex" :class="collapsed ? 'justify-center' : 'mb-1.5'">
          <a
            v-if="!collapsed"
            href="/?dashboard#dashboard"
            class="hover:no-underline! focus-visible:rounded-lg!"
            :class="navigationItemClass"
            data-test-id="fluxy-dashboard-link"
          ><CommonLabel class="gap-2 text-sm! text-current!" size="medium" prefix-icon="speedometer2">{{ $t('Dashboard') }}</CommonLabel></a>
          <a
            v-else
            href="/?dashboard#dashboard"
            class="flex size-9 items-center justify-center rounded-lg"
            :class="navigationIconButtonClass"
            :aria-label="$t('Dashboard')"
            v-tooltip="$t('Dashboard')"
          ><CommonIcon name="speedometer2" size="small" decorative /></a>
        </li>`,
      },
    ],
  },
]
