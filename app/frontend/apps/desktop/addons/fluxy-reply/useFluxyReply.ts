/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { computed, inject, provide, type InjectionKey, type Ref } from "vue";

import type { FormRef } from "#shared/components/Form/types.ts";
import type { TicketById } from "#shared/entities/ticket/types.ts";
import { getTicketView } from "#shared/entities/ticket/utils/getTicketView.ts";

interface FluxyReplyContext {
  send: () => void;
  isDisabled: Ref<boolean>;
}

const FLUXY_REPLY: InjectionKey<FluxyReplyContext> = Symbol("fluxy-reply");

export const provideFluxyReply = (context: FluxyReplyContext) => provide(FLUXY_REPLY, context);

// With an e-mail address on the group Zammad has a channel to answer on, with its own recipients and
// its own buttons; this layer is for a group without one.
export const hasFluxyReply = (ticket?: TicketById) =>
  !!ticket && !ticket.group.emailAddress && getTicketView(ticket).isTicketAgent;

export const useFluxyReply = (
  ticket: Ref<TicketById | undefined>,
  form: Ref<FormRef | undefined>,
) => {
  const context = inject(FLUXY_REPLY, null);

  const isAvailable = computed(() => !!context && hasFluxyReply(ticket.value));

  const isInternal = computed(
    () => !!(form.value?.values?.article as { internal?: boolean } | undefined)?.internal,
  );

  const setInternal = (internal: boolean) => {
    form.value?.getNodeByName("internal")?.input(internal, false);
  };

  return {
    isAvailable,
    isInternal,
    setInternal,
    isDisabled: computed(() => !!context?.isDisabled.value),
    send: () => context?.send(),
  };
};
