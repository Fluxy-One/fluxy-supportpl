/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { computed, onActivated, onDeactivated, ref, type Ref } from "vue";

// A case's form puts its fields into the side panel and the reply panel by a selector. Every open
// case has panels with the same ids. When a person leaves a case before its form has loaded, the
// selector finds the panel of the case now on screen, and the fields of one case stand in another.
// While its tab is not on screen, a form that is not ready yet keeps its fields to itself; one that is
// ready stays where it is.
export const useTabBoundLocation = (location: Ref<string>, isReady: Ref<boolean>) => {
  const held = ref<string | null>(null);
  const parked = ref(false);
  const parking = document.createElement("div");

  onDeactivated(() => {
    held.value = location.value;
    parked.value = !isReady.value;
  });

  onActivated(() => {
    held.value = null;
    parked.value = false;
  });

  return computed<string | HTMLElement>(() => {
    if (parked.value) return parking;
    return held.value ?? location.value;
  });
};
