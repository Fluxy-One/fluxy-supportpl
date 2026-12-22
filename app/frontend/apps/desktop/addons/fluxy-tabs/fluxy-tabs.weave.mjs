/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

// Fluxy tabs: the fields of a case stay in that case, and "New case" reuses an empty draft.
export const addonWeaveRules = [
  {
    target: "apps/desktop/pages/ticket/components/TicketDetailView/TicketDetailViewContent.vue",
    scriptSetup: [
      "import { useTabBoundLocation as __fluxyTabBound } from '#desktop/addons/fluxy-tabs/useTabBoundLocation.ts'",
      // eslint-disable-next-line zammad/zammad-detect-translatable-string -- code, not text
      "Object.assign(ticketEditSchemaData, {",
      "  formEditAttributeLocation: __fluxyTabBound(formEditAttributeLocation, isInitialSettled),",
      "  formArticleReplyLocation: __fluxyTabBound(formArticleReplyLocation, isInitialSettled),",
      "})",
    ].join("\n"),
  },
  {
    target: "apps/desktop/AppDesktop.vue",
    scriptSetup: [
      "import { emptyDraftFor as __fluxyEmptyDraftFor } from '#desktop/addons/fluxy-tabs/reuseEmptyDraft.ts'",
      "router.beforeEach((to) => {",
      "  if (!session.id) return true",
      "  const tabs = useUserCurrentTaskbarTabsStore()",
      "  return __fluxyEmptyDraftFor(to, tabs.taskbarTabList, tabs.taskbarTabContexts) ?? true",
      "})",
    ].join("\n"),
  },
  {
    // A draft is called a draft. Zammad names it after its channel: "Received call".
    target: "apps/desktop/components/UserTaskbarTabs/Ticket/TicketCreate.vue",
    scriptSetup: [
      "import { i18n as __fluxyI18n } from '#shared/i18n.ts'",
      "const __fluxyDraftTitle = computed(() => currentTitle.value ? __fluxyI18n.t('Draft: %s', currentTitle.value) : __fluxyI18n.t('New case'))",
    ].join("\n"),
    template: [
      {
        match: { component: "CommonLink" },
        setAttribute: { name: "v-tooltip", value: "__fluxyDraftTitle" },
      },
      {
        match: { component: "CommonLabel" },
        replace:
          '<CommonLabel class="block! truncate text-gray-300 group-hover/tab:text-white dark:text-neutral-400" :class="{ \'text-white!\': taskbarTabActive }">{{ __fluxyDraftTitle }}</CommonLabel>',
      },
    ],
  },
];
