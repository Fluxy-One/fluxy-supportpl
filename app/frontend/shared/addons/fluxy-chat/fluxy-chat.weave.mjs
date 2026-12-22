/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

// Fluxy conversation: one's own messages on the right, the other side on the left, for the client and
// for the support team alike; internal notes named in words; the client sees who answered and when.

const waitingLine = (articles, isClient, ticket) => `<p
        v-if="__fluxyIsWaitingForSupport(${articles}, ${isClient}, ${ticket}?.state?.stateType?.name === 'closed')"
        class="fluxy-waiting"
        role="status"
        data-test-id="fluxy-waiting"
      >{{ $t('We have your message. Our reply will appear here.') }}</p>`

export const addonWeaveRules = [
  {
    target: 'apps/desktop/pages/ticket/components/TicketDetailView/ArticleBubble/ArticleBubble.vue',
    scriptSetup: [
      "import { conversationSide as __fluxyConversationSide } from '#shared/addons/fluxy-chat/conversationSide.ts'",
      "import { getTicketView as __fluxyGetTicketView } from '#shared/entities/ticket/utils/getTicketView.ts'",
      "import { useTicketInformation as __fluxyUseTicketInformation } from '#desktop/pages/ticket/composables/useTicketInformation.ts'",
      'const __fluxyTicketInformation = __fluxyUseTicketInformation()',
      'const __fluxySide = computed(() => {',
      '  const ticket = __fluxyTicketInformation?.ticket?.value',
      '  return __fluxyConversationSide(props.article, !!ticket && !!__fluxyGetTicketView(ticket).isTicketAgent)',
      '})',
      'const __fluxyGuide = useBubbleStyleGuide(__fluxySide, hasInternalNote)',
      'const __fluxyBubble = computed(() => ({',
      '  position: __fluxySide.value,',
      '  frameBorderClass: __fluxyGuide.frameBorderClass.value,',
      '  dividerClass: __fluxyGuide.dividerClass.value,',
      '  bodyClasses: __fluxyGuide.bodyClasses.value,',
      '  headerAndIconBarBackgroundClass: __fluxyGuide.headerAndIconBarBackgroundClass.value,',
      '  articleWrapperBorderClass: __fluxyGuide.articleWrapperBorderClass.value,',
      '  internalNoteClass: __fluxyGuide.internalNoteClass.value,',
      '}))',
    ].join('\n'),
    template: [
      {
        // The component computes its side from the sender alone. The one-item loop gives the whole
        // template the side of the person who is looking, without a changed core file.
        match: { root: true },
        wrap: {
          open: '<div><template v-for="{ position, frameBorderClass, dividerClass, bodyClasses, headerAndIconBarBackgroundClass, articleWrapperBorderClass, internalNoteClass } in [__fluxyBubble]" :key="0">',
          close: '</template></div>',
        },
        addAttribute: ':data-fluxy-side="position" :data-fluxy-internal="article.internal || undefined"',
      },
    ],
  },
  {
    target: 'apps/desktop/pages/ticket/components/TicketDetailView/ArticleBubble/ArticleBubbleBody.vue',
    template: [
      {
        match: { hasClass: 'line-clamp-1!' },
        insertAfter:
          '<span v-if="article.internal" class="fluxy-internal-label" data-test-id="fluxy-internal-label"><CommonIcon name="lock" size="xs" decorative />{{ $t(\'Internal note, the client does not see it\') }}</span>',
      },
      {
        // The client gets no name for a member of the support team, and Zammad then leaves out the
        // whole line, the time included.
        match: { testId: 'article-content' },
        insertBefore:
          '<div v-if="!showMetaInformation && !article.author.fullname" class="mb-1 flex w-full" data-test-id="fluxy-support-author"><CommonLabel class="font-bold" size="small" variant="neutral">Fluxy Support</CommonLabel><CommonDateTime class="ms-auto shrink-0 text-xs" :date-time="article.createdAt" /></div>',
      },
    ],
  },
  {
    target: 'apps/desktop/pages/ticket/components/TicketDetailView/ArticleList.vue',
    scriptSetup: [
      "import { isWaitingForSupport as __fluxyIsWaitingForSupport } from '#shared/addons/fluxy-chat/conversationSide.ts'",
      "import { getTicketView as __fluxyGetTicketView } from '#shared/entities/ticket/utils/getTicketView.ts'",
      "import { useTicketInformation as __fluxyUseTicketInformation } from '#desktop/pages/ticket/composables/useTicketInformation.ts'",
      'const __fluxyTicketInformation = __fluxyUseTicketInformation()',
      'const __fluxyTicket = computed(() => __fluxyTicketInformation?.ticket?.value)',
      'const __fluxyIsClient = computed(() => !!__fluxyTicket.value && !__fluxyGetTicketView(__fluxyTicket.value).isTicketAgent)',
    ].join('\n'),
    template: [
      {
        match: { attr: { name: 'role', value: 'feed' } },
        append: waitingLine('articles', '__fluxyIsClient', '__fluxyTicket'),
      },
    ],
  },
  {
    target: 'apps/desktop/components/Ticket/TicketPopoverWithTrigger/TicketPopoverArticle.vue',
    scriptSetup: [
      "import { conversationSide as __fluxyConversationSide } from '#shared/addons/fluxy-chat/conversationSide.ts'",
      "import { useSessionStore as __fluxyUseSessionStore } from '#shared/stores/session.ts'",
      'const __fluxySession = __fluxyUseSessionStore()',
      "const __fluxySide = computed(() => __fluxyConversationSide(props.article, __fluxySession.hasPermission('ticket.agent')))",
      'const __fluxyGuide = useBubbleStyleGuide(__fluxySide, isInternal)',
      'const __fluxyBubble = computed(() => ({',
      '  position: __fluxySide.value,',
      '  articleBodyClasses: __fluxyGuide.articleBodyClasses.value,',
      '  frameBorderClass: __fluxyGuide.frameBorderClass.value,',
      '  articleWrapperBorderClass: __fluxyGuide.articleWrapperBorderClass.value,',
      '  internalNoteClass: __fluxyGuide.internalNoteClass.value,',
      '}))',
    ].join('\n'),
    template: [
      {
        match: { testId: 'popover-article-bubble' },
        wrap: {
          open: '<template v-for="{ position, articleBodyClasses, frameBorderClass, articleWrapperBorderClass, internalNoteClass } in [__fluxyBubble]" :key="0">',
          close: '</template>',
        },
        addAttribute: ':data-fluxy-side="position"',
      },
    ],
  },
  {
    target: 'apps/mobile/pages/ticket/components/TicketDetailView/ArticlesList.vue',
    scriptSetup: [
      "import { conversationSide as __fluxyConversationSide, isWaitingForSupport as __fluxyIsWaitingForSupport } from '#shared/addons/fluxy-chat/conversationSide.ts'",
      "import { getTicketView as __fluxyGetTicketView } from '#shared/entities/ticket/utils/getTicketView.ts'",
    ].join('\n'),
    template: [
      {
        match: { component: 'ArticleBubble' },
        setAttribute: {
          name: ':position',
          value: '__fluxyConversationSide(row.article, !!__fluxyGetTicketView(ticket).isTicketAgent)',
        },
      },
      {
        match: { attr: { name: 'aria-label', value: 'Articles' } },
        append: waitingLine('articles', '!__fluxyGetTicketView(ticket).isTicketAgent', 'ticket'),
      },
    ],
  },
  {
    target: 'apps/mobile/pages/ticket/components/TicketDetailView/ArticleBubble.vue',
    template: [
      {
        match: { testId: 'article-username' },
        append:
          '<span v-if="user && !username">Fluxy Support</span><span v-if="internal" class="fluxy-internal-label" data-test-id="fluxy-internal-label"><CommonIcon name="lock" size="xs" decorative />{{ $t(\'Internal note, the client does not see it\') }}</span>',
      },
    ],
  },
]
