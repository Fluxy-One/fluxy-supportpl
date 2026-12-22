/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only
import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h, KeepAlive, ref, Teleport, type Ref } from "vue";

import { EnumTaskbarEntity } from "#shared/graphql/types.ts";

import { emptyDraftFor } from "../reuseEmptyDraft.ts";
import { useTabBoundLocation } from "../useTabBoundLocation.ts";

const caseView = (name: string, ready: Ref<boolean>, bound: boolean) =>
  defineComponent({
    name,
    setup() {
      const location = ref("#panel");
      const to = bound ? useTabBoundLocation(location, ready) : location;
      return () =>
        h("div", [
          h("div", { id: "panel" }),
          ready.value ? h(Teleport, { to: to.value }, [h("i", { class: "field" }, name)]) : null,
        ]);
    },
  });

const leaveBeforeLoaded = async (bound: boolean) => {
  const readyA = ref(false);
  const readyB = ref(false);
  const views = [caseView("A", readyA, bound), caseView("B", readyB, bound)];
  const current = ref(0);
  const wrapper = mount(
    defineComponent(() => () => h("main", [h(KeepAlive, null, () => h(views[current.value]))])),
    { attachTo: document.body },
  );
  current.value = 1;
  await flushPromises();
  readyB.value = true;
  await flushPromises();
  readyA.value = true;
  await flushPromises();
  const panel = () =>
    [...document.querySelectorAll("#panel .field")].map((field) => field.textContent);
  const onB = panel();
  current.value = 0;
  await flushPromises();
  const onA = panel();
  wrapper.unmount();
  return { onA, onB };
};

describe("the fields of a case stay in that case", () => {
  it("shows the fault without the layer", async () => {
    expect((await leaveBeforeLoaded(false)).onB).toEqual(["B", "A"]);
  });

  it("keeps the fields apart and brings them back on return", async () => {
    const { onA, onB } = await leaveBeforeLoaded(true);
    expect(onB).toEqual(["B"]);
    expect(onA).toEqual(["A"]);
  });
});

describe('"New case" reuses an empty draft', () => {
  const draft = (uid: string, title = "", dirty = false) =>
    ({
      type: EnumTaskbarEntity.TicketCreate,
      tabEntityKey: `TicketCreateScreen-${uid}`,
      entity: { uid, title },
      dirty,
    }) as any;
  const open = (params = {}, query = {}) => ({ name: "TicketCreate", params, query }) as any;

  it("opens the empty one", () => {
    expect(emptyDraftFor(open(), [draft("a", "Text"), draft("b")], {})).toBe("/tickets/create/b");
  });

  it("starts a new one when the others hold text", () => {
    expect(emptyDraftFor(open(), [draft("a", "Text"), draft("b", "", true)], {})).toBeUndefined();
    expect(
      emptyDraftFor(open(), [draft("c")], { "TicketCreateScreen-c": { formIsDirty: true } }),
    ).toBeUndefined();
  });

  it("leaves a link to a draft and a prefilled case alone", () => {
    expect(emptyDraftFor(open({ tabId: "x" }), [draft("b")], {})).toBeUndefined();
    expect(emptyDraftFor(open({}, { customer_id: "2" }), [draft("b")], {})).toBeUndefined();
  });
});
