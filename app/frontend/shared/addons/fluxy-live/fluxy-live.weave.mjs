/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

// Fluxy live refresh: both apps start the layer from their root component (see useFluxyLiveRefresh.ts).
export const addonWeaveRules = [
  {
    target: "apps/desktop/AppDesktop.vue",
    scriptSetup: [
      "import { useFluxyLiveRefresh as __fluxyLiveRefresh } from '#shared/addons/fluxy-live/useFluxyLiveRefresh.ts'",
      "import { closeDialog as __fluxyCloseDialog } from '#desktop/components/CommonDialog/useDialog.ts'",
      "__fluxyLiveRefresh(() => { __fluxyCloseDialog('connection-lost', true) }, router)",
    ].join("\n"),
  },
  {
    target: "apps/mobile/AppMobile.vue",
    scriptSetup: [
      "import { useFluxyLiveRefresh as __fluxyLiveRefresh } from '#shared/addons/fluxy-live/useFluxyLiveRefresh.ts'",
      "import { useNotifications as __fluxyNotifications } from '#shared/components/CommonNotifications/index.ts'",
      "const __fluxyNotify = __fluxyNotifications()",
      "__fluxyLiveRefresh(() => { __fluxyNotify.removeNotification('connection-lost') }, router)",
    ].join("\n"),
  },
  {
    // The reply dialog on a phone has two ways out with the same text kept: "Done" closes it and
    // keeps the draft, "Save" sends it. People read "Done" as sending; only "Save" stays. The slot
    // keeps an empty element: an empty slot falls back to the dialog's own "Done" button.
    target: "apps/mobile/pages/ticket/components/TicketDetailView/ArticleReplyDialog.vue",
    template: [
      {
        match: { component: "CommonButton", attr: { name: "variant", value: "primary" } },
        replace: '<span aria-hidden="true" />',
      },
    ],
  },
  {
    // Phones always get the mobile interface (the door sends them back to it), so the account page
    // has no "Continue to desktop" entry that would only reload the same page.
    target: "apps/mobile/pages/account/views/AccountOverview.vue",
    template: [
      {
        match: {
          component: "CommonSectionMenuLink",
          attr: { name: "icon-bg", value: "bg-orange" },
        },
        remove: true,
      },
    ],
  },
];
