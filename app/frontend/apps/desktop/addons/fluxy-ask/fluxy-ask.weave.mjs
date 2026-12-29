/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

// Fluxy assistant: a client starts at the assistant and opens a case through the Fluxy form.
export const addonWeaveRules = [
  {
    target: 'apps/desktop/AppDesktop.vue',
    scriptSetup: [
      "import { clientLanding as __fluxyClientLanding } from '#desktop/addons/fluxy-ask/landing.ts'",
      // Not beforeEach: the first navigation has already taken its list of beforeEach guards
      // by the time this component is set up, and a client who reloads the start page would
      // stay on Zammad's page. The beforeResolve list is read later, so it covers that too;
      // by then the overview page has sent the start page on, which the rule accounts for.
      'router.beforeResolve((to) => {',
      '  if (!session.id) return true',
      '  const path = __fluxyClientLanding(to, {',
      '    assistant: Boolean(application.config.fluxy_assistant),',
      "    agent: session.hasPermission('ticket.agent'),",
      '  })',
      '  return path ? { path, replace: true } : true',
      '})',
    ].join('\n'),
  },
]
