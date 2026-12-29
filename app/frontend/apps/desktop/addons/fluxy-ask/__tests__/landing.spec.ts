/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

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
