/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { EnumTaskbarEntity } from "#shared/graphql/types.ts";

import type { UserTaskbarTab } from "#desktop/components/UserTaskbarTabs/types.ts";

import type { RouteLocationNormalized } from "vue-router";

type Contexts = Record<string, { formIsDirty?: boolean } | undefined>;

// "New case" opens the empty draft that is already there instead of adding one more to the list.
export const emptyDraftFor = (
  to: Pick<RouteLocationNormalized, "name" | "params" | "query">,
  tabs: UserTaskbarTab[],
  contexts: Contexts,
) => {
  if (to.name !== "TicketCreate" || to.params.tabId || to.params.pathMatch) return undefined;
  if (Object.keys(to.query).length) return undefined;

  const draft = tabs.find((tab) => {
    if (tab.type !== EnumTaskbarEntity.TicketCreate) return false;
    const entity = tab.entity as { uid?: string; title?: string } | undefined;
    return (
      !!entity?.uid && !entity.title && !(contexts[tab.tabEntityKey]?.formIsDirty ?? tab.dirty)
    );
  });

  return draft && `/tickets/create/${(draft.entity as { uid: string }).uid}`;
};
