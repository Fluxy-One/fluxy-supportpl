/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { onScopeDispose, watch } from "vue";

import { getApolloClient } from "#shared/server/apollo/client.ts";
import { connected } from "#shared/server/connection.ts";
import { useSessionStore } from "#shared/stores/session.ts";

import { isPersonalChange, shouldRefresh, type RefreshReason } from "./refreshRules.ts";

import type { Router } from "vue-router";

// The platform runs without Redis, so Zammad's live updates (GraphQL subscriptions over Action
// Cable) never arrive. This layer keeps the screen current another way: it re-reads what is on
// screen (see refreshRules.ts) after every change the person makes, when they open another page, and
// every 15 seconds while the tab is visible.
// The connection notice is not shown: it would only report the missing live channel.

export const FLUXY_REFRESH_INTERVAL = 15_000;
const AFTER_CHANGE_DELAY = 300;
const CONNECTION_NOTICE_DELAY = 7_100;

let scheduled: number | null = null;
let scheduledReason: RefreshReason = "clock";
let running = false;

// One re-read at a time: on a slow answer the next one waits instead of piling up behind it.
const run = async () => {
  if (running) {
    scheduled = window.setTimeout(run, AFTER_CHANGE_DELAY);
    return;
  }
  const reason = scheduledReason;
  scheduled = null;
  scheduledReason = "clock";
  running = true;
  try {
    const queries = [...getApolloClient().getObservableQueries("active")].filter((query) =>
      shouldRefresh(query.queryName, query.variables, window.location.pathname, reason),
    );
    await Promise.allSettled(queries.map((query) => query.refetch()));
  } finally {
    running = false;
  }
};

const refresh = (reason: RefreshReason) => {
  if (reason === "change") scheduledReason = "change";
  if (scheduled !== null) return;
  scheduled = window.setTimeout(run, AFTER_CHANGE_DELAY);
};

let fetchWrapped = false;

// A change made through the API (reply, state, new case) is followed by a re-read.
const watchChanges = () => {
  if (fetchWrapped) return;
  fetchWrapped = true;
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const response = await originalFetch(input, init);
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.includes("/graphql") && isPersonalChange(init?.body) && response.ok) refresh("change");
    return response;
  };
};

export const useFluxyLiveRefresh = (hideConnectionNotice: () => void, router?: Router) => {
  const session = useSessionStore();

  watchChanges();

  const tick = () => {
    if (!session.id || document.visibilityState !== "visible") return;
    refresh("clock");
  };

  const timer = window.setInterval(tick, FLUXY_REFRESH_INTERVAL);
  document.addEventListener("visibilitychange", tick);

  // An open tab keeps its old content while another one is on screen.
  const stopRouteWatch = router?.afterEach((to, from) => {
    if (to.path !== from.path) tick();
  });

  let noticeTimer: number | null = null;
  watch(connected, (isConnected) => {
    if (noticeTimer !== null) window.clearTimeout(noticeTimer);
    noticeTimer = isConnected
      ? null
      : window.setTimeout(hideConnectionNotice, CONNECTION_NOTICE_DELAY);
  });

  onScopeDispose(() => {
    stopRouteWatch?.();
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", tick);
    if (noticeTimer !== null) window.clearTimeout(noticeTimer);
  });
};
