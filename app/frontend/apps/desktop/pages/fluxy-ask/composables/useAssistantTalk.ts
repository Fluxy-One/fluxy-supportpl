/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { computed, reactive } from 'vue'

import { MutationHandler } from '#shared/server/apollo/handler/index.ts'

import { useFluxyAssistantAskMutation } from '../graphql/mutations/fluxyAssistantAsk.api.ts'
import { useFluxyAssistantRateMutation } from '../graphql/mutations/fluxyAssistantRate.api.ts'

export interface AssistantAnswer {
  answered: boolean
  verdict: string
  sub: string
  steps: string[]
  runId?: number | null
}

export interface AssistantTurn {
  question: string
  pending: boolean
  // No answer once the question is no longer pending: the assistant could not be asked.
  answer?: AssistantAnswer
  helped?: boolean
}

// One talk per browser tab: the form reads what was asked before it was opened.
const talk = reactive<{ turns: AssistantTurn[] }>({ turns: [] })

const shown = (answer: AssistantAnswer) =>
  [answer.verdict, answer.sub, ...answer.steps].filter(Boolean).join(' ')

export const useAssistantTalk = () => {
  const askMutation = new MutationHandler(useFluxyAssistantAskMutation(), {
    errorShowNotification: false,
  })
  const rateMutation = new MutationHandler(useFluxyAssistantRateMutation(), {
    errorShowNotification: false,
  })

  const busy = computed(() => talk.turns.some((turn) => turn.pending))
  const runIds = computed(() =>
    talk.turns.flatMap((turn) => (turn.answer?.runId ? [turn.answer.runId] : [])),
  )
  const firstQuestion = computed(() => talk.turns[0]?.question ?? '')

  const ask = async (text: string) => {
    const question = text.trim()
    if (!question || busy.value) return

    const earlier = talk.turns
      .filter((turn) => turn.answer?.answered)
      .map((turn) => ({ question: turn.question, answer: shown(turn.answer!) }))

    talk.turns.push({ question, pending: true })
    const turn = talk.turns[talk.turns.length - 1]

    try {
      const data = await askMutation.send({ question, earlier })
      const answer = data?.fluxyAssistantAsk?.answer

      if (answer) turn.answer = { ...answer }
    } catch {
      // Shown as "could not be asked"; the way to a person stays open.
    } finally {
      turn.pending = false
    }
  }

  // The first word counts on the server; a second click changes nothing there.
  const rate = (turn: AssistantTurn, helped: boolean) => {
    if (turn.helped !== undefined) return

    turn.helped = helped

    const runId = turn.answer?.runId
    if (runId) rateMutation.send({ runId, helped }).catch(() => {})
  }

  const reset = () => {
    talk.turns.splice(0)
  }

  return { turns: talk.turns, busy, runIds, firstQuestion, ask, rate, reset }
}
