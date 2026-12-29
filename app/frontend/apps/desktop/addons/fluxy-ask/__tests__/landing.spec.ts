/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

import { clientLanding } from '../landing.ts'

const client = { assistant: true, agent: false }

describe('where a client lands', () => {
  it('starts at the assistant', () => {
    expect(clientLanding({ path: '/' }, client)).toBe('/ask')
  })

  it.each(['/tickets/create', '/tickets/create/a297b0f0-7f3b'])(
    'opens the Fluxy form in place of %s',
    (path) => {
      expect(clientLanding({ path }, client)).toBe('/ask/case')
    },
  )

  it.each(['/tickets/view', '/tickets/view/my_tickets', '/tickets/10', '/knowledge-base', '/ask'])(
    'leaves %s alone',
    (path) => {
      expect(clientLanding({ path }, client)).toBeUndefined()
    },
  )

  it('starts at the assistant when the start page was already sent on to an overview', () => {
    const to = { path: '/tickets/view/my_tickets', redirectedFrom: { path: '/' } }

    expect(clientLanding(to, client)).toBe('/ask')
  })

  it('leaves an overview alone that was opened from the list of overviews', () => {
    const to = { path: '/tickets/view/my_tickets', redirectedFrom: { path: '/tickets/view' } }

    expect(clientLanding(to, client)).toBeUndefined()
  })

  it('does not send the assistant on to itself', () => {
    expect(clientLanding({ path: '/ask', redirectedFrom: { path: '/' } }, client)).toBeUndefined()
    expect(
      clientLanding({ path: '/ask/case', redirectedFrom: { path: '/' } }, client),
    ).toBeUndefined()
  })

  it('leaves agents on the pages they have today', () => {
    expect(clientLanding({ path: '/' }, { assistant: true, agent: true })).toBeUndefined()
    expect(
      clientLanding({ path: '/tickets/create' }, { assistant: true, agent: true }),
    ).toBeUndefined()
  })

  it('does nothing while the assistant is switched off', () => {
    expect(clientLanding({ path: '/' }, { assistant: false, agent: false })).toBeUndefined()
  })
})

// The rule as the app runs it: a guard before a navigation is resolved, next to Zammad's overview
// page, which sends the start page on to the first overview by itself.
describe('where a client lands, with the overview page as Zammad has it', () => {
  const page = (name: string) => defineComponent({ name, render: () => h('div') })

  const Overviews = defineComponent({
    name: 'Overviews',
    beforeRouteEnter(to) {
      if (to.params.overviewLink) return true
      return { name: 'TicketOverview', params: { overviewLink: 'my_tickets' } }
    },
    render: () => h('div'),
  })

  // 'late' alone is the first page load: the early guard is registered after it has begun.
  const routerFor = (
    visitor: { assistant: boolean; agent: boolean },
    guards: string[] = ['early', 'late'],
  ) => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/tickets/view/:overviewLink?',
          name: 'TicketOverview',
          alias: ['/'],
          component: Overviews,
        },
        { path: '/ask', component: page('Ask') },
        { path: '/ask/case', component: page('Case') },
        { path: '/tickets/create/:tabId?', component: page('Create') },
      ],
    })

    const land = (to: { path: string; redirectedFrom?: { path: string } }) => {
      const path = clientLanding(to, visitor)
      return path ? { path, replace: true } : true
    }

    if (guards.includes('early')) router.beforeEach(land)
    router.beforeResolve(land)

    return router
  }

  it('opens the assistant on the first page load', async () => {
    const router = routerFor(client, ['late'])

    await router.push('/')

    expect(router.currentRoute.value.path).toBe('/ask')
  })

  it('opens the overview a client asks for', async () => {
    const router = routerFor(client)

    await router.push('/')
    await router.push('/tickets/view')

    expect(router.currentRoute.value.path).toBe('/tickets/view/my_tickets')
  })

  it('opens the Fluxy form for a new case', async () => {
    const router = routerFor(client)

    await router.push('/tickets/create')

    expect(router.currentRoute.value.path).toBe('/ask/case')
  })

  it('opens the assistant from inside the app', async () => {
    const router = routerFor(client)

    await router.push('/tickets/view/my_tickets')
    await router.push('/')

    expect(router.currentRoute.value.path).toBe('/ask')
  })

  it('opens the overview for an agent', async () => {
    const router = routerFor({ assistant: true, agent: true })

    await router.push('/')

    expect(router.currentRoute.value.path).toBe('/tickets/view/my_tickets')
  })
})
