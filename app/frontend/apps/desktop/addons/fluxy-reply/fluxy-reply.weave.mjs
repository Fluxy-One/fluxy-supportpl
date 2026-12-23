/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

// Fluxy reply: one place to answer. "Reply to the client" and "Add internal note" stand under the
// conversation; the form opens there, says who reads the text, and has its own send button.

const useReply = [
  "import { useFluxyReply as __fluxyUseReply } from '#desktop/addons/fluxy-reply/useFluxyReply.ts'",
]

const detail = 'apps/desktop/pages/ticket/components/TicketDetailView'

export const addonWeaveRules = [
  {
    target: `${detail}/TicketDetailViewContent.vue`,
    scriptSetup: [
      "import { provideFluxyReply as __fluxyProvideReply } from '#desktop/addons/fluxy-reply/useFluxyReply.ts'",
      '__fluxyProvideReply({ send: () => checkSubmitEditTicket(), isDisabled })',
    ].join('\n'),
  },
  {
    target: `${detail}/ArticleReply.vue`,
    scriptSetup: [
      "import { hasFluxyReply as __fluxyHasReply } from '#desktop/addons/fluxy-reply/useFluxyReply.ts'",
      "const __fluxyReply = () => emit('show-article-form', 'note', () => ({ internal: false, body: '' }))",
    ].join('\n'),
    template: [
      {
        match: { testId: 'ticket-detail-show-article-form-button' },
        insertBefore:
          '<CommonButton v-if="__fluxyHasReply(ticket)" variant="primary" size="medium" prefix-icon="reply" data-test-id="fluxy-reply-button" @click="__fluxyReply">{{ $t(\'Reply to the client\') }}</CommonButton>',
        addAttribute: 'class="fluxy-note-button"',
      },
      {
        match: { component: 'CommonLabel' },
        addAttribute: 'v-if="!__fluxyHasReply(ticket)"',
      },
    ],
  },
  {
    target: `${detail}/ArticleReplyPanel.vue`,
    scriptSetup: [
      ...useReply,
      "import { useTicketInformation as __fluxyUseTicketInformation } from '#desktop/pages/ticket/composables/useTicketInformation.ts'",
      "import __FluxyReplyMode from '#desktop/addons/fluxy-reply/FluxyReplyMode.vue'",
      "import __FluxyReplyFoot from '#desktop/addons/fluxy-reply/FluxyReplyFoot.vue'",
      'const __fluxyInformation = __fluxyUseTicketInformation()',
      'const __fluxyReply = __fluxyUseReply(computed(() => __fluxyInformation?.ticket?.value), computed(() => __fluxyInformation?.form?.value))',
      'const __fluxyIsReply = __fluxyReply.isAvailable',
      'const __fluxyIsInternal = __fluxyReply.isInternal',
      'const __fluxyIsDisabled = __fluxyReply.isDisabled',
    ].join('\n'),
    template: [
      {
        match: { testId: 'article-reply-stripes-panel' },
        addAttribute:
          ":data-fluxy-reply=\"__fluxyIsReply ? (__fluxyIsInternal ? 'internal' : 'client') : undefined\"",
        append:
          '<component :is="__FluxyReplyFoot" v-if="__fluxyIsReply" :internal="__fluxyIsInternal" :disabled="__fluxyIsDisabled" @send="__fluxyReply.send" />',
      },
      {
        match: { id: 'ticketArticleReplyForm' },
        insertBefore:
          '<component :is="__FluxyReplyMode" v-if="__fluxyIsReply" :internal="__fluxyIsInternal" @change="__fluxyReply.setInternal" />',
      },
    ],
  },
  {
    // The form sends its text itself, so "Update" and "Discard" are not shown next to it.
    target: `${detail}/TicketDetailBottomBar/TicketDetailBottomBar.vue`,
    scriptSetup: [
      "import { computed as __fluxyComputed } from 'vue'",
      ...useReply,
      'const __fluxyInformation = useTicketInformation()',
      'const __fluxyReply = __fluxyUseReply(ticket, __fluxyComputed(() => __fluxyInformation?.form?.value))',
      'const __fluxyIsWriting = __fluxyComputed(() => __fluxyReply.isAvailable.value && !!__fluxyInformation?.newTicketArticlePresent?.value)',
    ].join('\n'),
    template: [
      {
        match: { component: 'CommonButton', attr: { name: 'prefix-icon', value: 'trash3' } },
        addAttribute: 'v-show="!__fluxyIsWriting"',
      },
      {
        // Not v-show on the button itself: it has more than one root, so the directive is ignored.
        match: { element: 'div', hasClass: 'overflow-x-auto' },
        addAttribute: ':data-fluxy-writing="__fluxyIsWriting || undefined"',
      },
    ],
  },
  {
    // The button that floats while the person reads further up opens the reply, not a note.
    target: `${detail}/FloatingToolbar.vue`,
    scriptSetup: [
      "import { hasFluxyReply as __fluxyHasReply } from '#desktop/addons/fluxy-reply/useFluxyReply.ts'",
      "const __fluxyReply = () => emit('show-article-form', 'note', () => ({ internal: false, body: '' }))",
    ].join('\n'),
    template: [
      {
        match: { component: 'CommonButton' },
        addAttribute: 'v-if="!__fluxyHasReply(ticket)"',
        insertBefore:
          '<CommonButton v-if="__fluxyHasReply(ticket)" v-tooltip="$t(\'Reply to the client\')" size="medium" variant="primary" icon="reply" @click="__fluxyReply" />',
      },
    ],
  },
  {
    // Marking a message with colours: seen by the team only, no use for it in this support.
    target: `${detail}/TicketDetailTopBar/components/TopBarHeaderFull.vue`,
    template: [{ match: { component: 'HighlightMenu' }, remove: true }],
  },
  {
    target: `${detail}/TicketDetailTopBar/components/TopBarHeaderCompact.vue`,
    template: [{ match: { component: 'HighlightMenu' }, remove: true }],
  },
]
