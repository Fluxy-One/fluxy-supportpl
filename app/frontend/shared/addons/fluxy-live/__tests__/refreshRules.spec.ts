/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only
import { isPersonalChange, shouldRefresh } from "../refreshRules.ts";

const ticket = (id: number) => ({ ticketId: `gid://zammad/Ticket/${id}` });

describe("what the live refresh re-reads", () => {
  it("re-reads the case on screen and leaves the other open cases alone", () => {
    expect(shouldRefresh("ticketArticles", ticket(6), "/desktop/tickets/6", "clock")).toBe(true);
    expect(shouldRefresh("ticketArticles", ticket(9), "/desktop/tickets/6", "clock")).toBe(false);
    expect(shouldRefresh("ticket", ticket(9), "/desktop/tickets/view/x", "change")).toBe(false);
    expect(shouldRefresh("ticket", ticket(9), "/mobile/tickets/9", "clock")).toBe(true);
  });

  it("never re-reads the query that saves the draft", () => {
    expect(shouldRefresh("formUpdater", {}, "/desktop/tickets/6", "clock")).toBe(false);
    expect(shouldRefresh("formUpdater", {}, "/desktop/tickets/6", "change")).toBe(false);
  });

  it("re-reads the overviews only on their page", () => {
    expect(shouldRefresh("ticketsCachedByOverview", {}, "/desktop/tickets/view/a", "clock")).toBe(
      true,
    );
    expect(shouldRefresh("ticketsCachedByOverview", {}, "/desktop/tickets/6", "clock")).toBe(false);
  });

  it("re-reads links after a change, not by the clock", () => {
    const links = { objectId: "gid://zammad/Ticket/6" };
    expect(shouldRefresh("linkList", links, "/desktop/tickets/6", "clock")).toBe(false);
    expect(shouldRefresh("linkList", links, "/desktop/tickets/6", "change")).toBe(true);
  });

  it("tells a change by the person from bookkeeping", () => {
    const body = (name: string) => JSON.stringify([{ query: `mutation ${name}($a: ID!) { x }` }]);
    expect(isPersonalChange(body("ticketUpdate"))).toBe(true);
    expect(isPersonalChange(body("userCurrentTaskbarItemTouchLastContact"))).toBe(false);
    expect(isPersonalChange(body("ticketLiveUserUpsert"))).toBe(false);
    expect(isPersonalChange(JSON.stringify({ query: "query ticket { x }" }))).toBe(false);
  });
});
