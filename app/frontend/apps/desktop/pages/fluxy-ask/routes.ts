/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import type { RouteRecordRaw } from 'vue-router'

const route: RouteRecordRaw[] = [
  {
    path: '/ask',
    name: 'FluxyAsk',
    component: () => import('./views/FluxyAsk.vue'),
    meta: {
      title: __('New'),
      requiresAuth: true,
      requiredPermission: ['ticket.agent', 'ticket.customer'],
      pageKey: 'fluxy-ask',
    },
  },
  {
    path: '/ask/case',
    name: 'FluxyCase',
    component: () => import('./views/FluxyCase.vue'),
    meta: {
      title: __('Open a case'),
      requiresAuth: true,
      requiredPermission: ['ticket.agent', 'ticket.customer'],
      pageKey: 'fluxy-case',
    },
  },
]

export default route
