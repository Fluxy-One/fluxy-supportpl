/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { createPinia, setActivePinia } from "pinia";
import { effectScope } from "vue";

import * as apolloClient from "#shared/server/apollo/client.ts";
import { useSessionStore } from "#shared/stores/session.ts";

import { FLUXY_REFRESH_INTERVAL, useFluxyLiveRefresh } from "../useFluxyLiveRefresh.ts";

describe("Fluxy live refresh", () => {
  const refetchQueries = vi.fn().mockResolvedValue({});
  const query = { queryName: "onlineNotifications", variables: {}, refetch: refetchQueries };

  beforeAll(() => {
    // Installed once: the layer wraps fetch a single time per page.
    window.fetch = vi.fn(async () => new Response("{}", { status: 200 })) as typeof window.fetch;
  });

  beforeEach(() => {
    vi.useFakeTimers();
    setActivePinia(createPinia());
    refetchQueries.mockClear();
    vi.spyOn(apolloClient, "getApolloClient").mockReturnValue({
      getObservableQueries: () => new Set([query]),
    } as any);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const start = () => {
    const scope = effectScope();
    scope.run(() => useFluxyLiveRefresh(() => undefined));
    return scope;
  };

  it("re-reads the active queries every interval for a signed-in person", async () => {
    useSessionStore().id = "session";
    const scope = start();
    await vi.advanceTimersByTimeAsync(FLUXY_REFRESH_INTERVAL + 400);
    expect(refetchQueries).toHaveBeenCalledTimes(1);
    scope.stop();
  });

  it("does nothing without a session", async () => {
    const scope = start();
    await vi.advanceTimersByTimeAsync(FLUXY_REFRESH_INTERVAL + 400);
    expect(refetchQueries).not.toHaveBeenCalled();
    scope.stop();
  });

  it("re-reads right after a GraphQL mutation", async () => {
    const scope = start();
    await window.fetch("/graphql", {
      method: "POST",
      body: JSON.stringify({ query: "mutation ticketArticleCreate { x }" }),
    });
    await vi.advanceTimersByTimeAsync(400);
    expect(refetchQueries).toHaveBeenCalledTimes(1);
    scope.stop();
  });

  it("does not re-read after a query", async () => {
    const scope = start();
    await window.fetch("/graphql", {
      method: "POST",
      body: JSON.stringify({ query: "query ticket { x }" }),
    });
    await vi.advanceTimersByTimeAsync(400);
    expect(refetchQueries).not.toHaveBeenCalled();
    scope.stop();
  });
});
