/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { conversationSide, isWaitingForSupport } from '../conversationSide.ts'

const client = { sender: { name: 'Customer' } }
const agent = { sender: { name: 'Agent' } }
const system = { sender: { name: 'System' } }

describe('conversationSide', () => {
  it('puts the client on the right for the client and on the left for the team', () => {
    expect(conversationSide(client, false)).toBe('right')
    expect(conversationSide(client, true)).toBe('left')
  })

  it('puts the team, the system included, on the left for the client and on the right for the team', () => {
    expect([conversationSide(agent, false), conversationSide(system, false)]).toEqual(['left', 'left'])
    expect([conversationSide(agent, true), conversationSide(system, true)]).toEqual(['right', 'right'])
  })
})

describe('isWaitingForSupport', () => {
  it('holds while the last message is the client’s own', () => {
    expect(isWaitingForSupport([agent, client], true, false)).toBe(true)
  })

  it('ends with an answer, in a closed case, and is not shown to the team', () => {
    expect(isWaitingForSupport([client, agent], true, false)).toBe(false)
    expect(isWaitingForSupport([client], true, true)).toBe(false)
    expect(isWaitingForSupport([client], false, false)).toBe(false)
    expect(isWaitingForSupport([], true, false)).toBe(false)
  })
})
