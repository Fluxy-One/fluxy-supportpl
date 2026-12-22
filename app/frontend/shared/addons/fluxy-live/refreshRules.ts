/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

// Which queries the live refresh re-reads. Everything else is either fixed for the session, or
// belongs to a tab that is open but not on screen; re-reading it only keeps the server busy.

const FIXED = new Set([
  "applicationBuildChecksum",
  "applicationConfig",
  // The form's own query saves the draft. Re-reading it makes the form report an autosave.
  "formUpdater",
  "locales",
  "macros",
  "objectManagerFrontendAttributes",
  "translations",
]);

// Changes in these are rare: they are re-read after a change the person makes, not by the clock.
const AFTER_CHANGE_ONLY = new Set([
  "knowledgeBase",
  "linkList",
  "organization",
  "user",
  "userCurrentRecentCloseList",
  "userCurrentTicketOverviews",
]);

// The lists of the overviews page.
const OVERVIEWS = new Set(["overviewsWithCachedCount", "ticketsCachedByOverview"]);

export type RefreshReason = "clock" | "change";

const ticketOf = (variables: Record<string, unknown>): string | null => {
  for (const [key, value] of Object.entries(variables)) {
    if (typeof value === "string") {
      const id = value.match(/^gid:\/\/zammad\/Ticket\/(\d+)$/);
      if (id) return id[1];
    }
    if (/^ticketInternalId$/.test(key) && value) return String(value);
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const nested = ticketOf(value as Record<string, unknown>);
      if (nested) return nested;
    }
  }
  return null;
};

export const shouldRefresh = (
  name: string | undefined,
  variables: Record<string, unknown> | undefined,
  path: string,
  reason: RefreshReason,
) => {
  if (!name || FIXED.has(name)) return false;
  if (reason === "clock" && AFTER_CHANGE_ONLY.has(name)) return false;
  if (OVERVIEWS.has(name)) return /\/tickets\/view/.test(path);

  const ticket = ticketOf(variables ?? {});
  if (!ticket) return true;

  return path.match(/\/tickets\/(\d+)/)?.[1] === ticket;
};

// Changes the interface makes for itself: open tabs, who is looking, what was seen last.
const BOOKKEEPING =
  /^(userCurrentTaskbarItem|ticketLiveUser|userCurrentRecent|userCurrentTableSetting)/;

export const isPersonalChange = (body: BodyInit | null | undefined) => {
  if (typeof body !== "string") return false;
  const names = [...body.matchAll(/"query"\s*:\s*"\s*mutation\s+(\w+)/g)].map((match) => match[1]);
  return names.some((name) => !BOOKKEEPING.test(name));
};
