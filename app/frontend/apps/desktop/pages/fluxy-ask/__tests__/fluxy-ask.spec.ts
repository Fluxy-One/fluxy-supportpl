/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { visitView } from '#tests/support/components/visitView.ts'
import { mockPermissions } from '#tests/support/mock-permissions.ts'

import {
  mockFormUploadCacheAddMutation,
  waitForFormUploadCacheAddMutationCalls,
} from '#shared/components/Form/fields/FieldFile/graphql/mutations/uploadCache/add.mocks.ts'

import { useAssistantTalk } from '../composables/useAssistantTalk.ts'
import {
  mockFluxyAssistantAskMutation,
  waitForFluxyAssistantAskMutationCalls,
} from '../graphql/mutations/fluxyAssistantAsk.mocks.ts'
import {
  mockFluxyAssistantOpenCaseMutation,
  waitForFluxyAssistantOpenCaseMutationCalls,
} from '../graphql/mutations/fluxyAssistantOpenCase.mocks.ts'
import {
  mockFluxyAssistantRateMutation,
  waitForFluxyAssistantRateMutationCalls,
} from '../graphql/mutations/fluxyAssistantRate.mocks.ts'

const answered = {
  __typename: 'FluxyAssistantAnswer' as const,
  answered: true,
  verdict: 'Add the code and import again.',
  sub: 'Rows already saved are not doubled.',
  steps: ['Open Settings', 'Add the code'],
  sources: [],
  runId: 41,
}

describe('the assistant and the Fluxy case form', () => {
  beforeEach(() => {
    mockPermissions(['ticket.customer'])
    useAssistantTalk().reset()
  })

  it('answers a question and takes "Yes" for an answer', async () => {
    mockFluxyAssistantAskMutation({ fluxyAssistantAsk: { answer: answered, errors: null } })
    mockFluxyAssistantRateMutation({ fluxyAssistantRate: { success: true, errors: null } })

    const view = await visitView('/ask')

    expect(view.getByRole('heading', { name: 'What is wrong?' })).toBeInTheDocument()
    expect(view.getByText('AI-Generated Content:')).toBeInTheDocument()

    await view.events.type(view.getByLabelText('Your question'), 'Import rejected 212 rows')
    await view.events.click(view.getByRole('button', { name: 'Ask AI assistant' }))

    const asked = await waitForFluxyAssistantAskMutationCalls()
    expect(asked.at(-1)?.variables).toEqual({ question: 'Import rejected 212 rows', earlier: [] })

    expect(await view.findByText('Add the code and import again.')).toBeInTheDocument()
    expect(view.getByText('Automatic answer')).toBeInTheDocument()
    expect(view.getByText('Open Settings')).toBeInTheDocument()
    expect(view.getByLabelText('Ask further')).toBeInTheDocument()

    await view.events.click(view.getByRole('button', { name: 'Yes' }))

    const rated = await waitForFluxyAssistantRateMutationCalls()
    expect(rated.at(-1)?.variables).toEqual({ runId: 41, helped: true })
    expect(view.getByText('Good, no case was opened.')).toBeInTheDocument()
  })

  it('leaves a question the knowledge base does not settle to a person', async () => {
    mockFluxyAssistantAskMutation({
      fluxyAssistantAsk: {
        answer: { ...answered, answered: false, verdict: '', sub: '', steps: [], runId: null },
        errors: null,
      },
    })

    const view = await visitView('/ask')

    await view.events.click(view.getByRole('button', { name: 'QR code opens nothing' }))

    expect(
      await view.findByText('Nothing in the knowledge base answers this for certain.'),
    ).toBeInTheDocument()
    expect(view.queryByRole('button', { name: 'Yes' })).not.toBeInTheDocument()

    await view.events.click(view.getByRole('button', { name: 'open a case' }))

    expect(await view.findByRole('heading', { name: 'Open a case' })).toBeInTheDocument()
  })

  it('opens a case from the form with what was asked before', async () => {
    mockFluxyAssistantAskMutation({ fluxyAssistantAsk: { answer: answered, errors: null } })
    mockFluxyAssistantRateMutation({ fluxyAssistantRate: { success: true, errors: null } })
    mockFluxyAssistantOpenCaseMutation({
      fluxyAssistantOpenCase: {
        ticket: {
          __typename: 'Ticket',
          id: 'gid://zammad/Ticket/7',
          internalId: 7,
          number: '40007',
        },
        errors: null,
      },
    })

    const view = await visitView('/ask')

    await view.events.type(view.getByLabelText('Your question'), 'Import rejected 212 rows')
    await view.events.click(view.getByRole('button', { name: 'Ask AI assistant' }))
    await view.findByText('Add the code and import again.')
    await view.events.click(view.getByRole('button', { name: 'open a case' }))

    expect(await view.findByLabelText('Title')).toHaveValue('Import rejected 212 rows')
    expect(view.getByLabelText('Something does not work')).toBeChecked()
    expect(view.getByText('Severity')).toBeInTheDocument()

    await view.events.click(view.getByLabelText(/Major issue/))
    await view.events.click(view.getByRole('button', { name: 'Open the case' }))

    const opened = await waitForFluxyAssistantOpenCaseMutationCalls()
    expect(opened.at(-1)?.variables).toEqual({
      input: {
        about: 'not_working',
        severity: 'major',
        billingSignal: null,
        title: 'Import rejected 212 rows',
        text: 'Import rejected 212 rows',
        runIds: [41],
        attachments: null,
      },
    })

    const rated = await waitForFluxyAssistantRateMutationCalls()
    expect(rated.at(-1)?.variables).toEqual({ runId: 41, helped: false })
  })

  it('asks for the billing blocker and no Severity when the case is about an invoice', async () => {
    const view = await visitView('/ask/case')

    expect(view.queryByText('Severity')).not.toBeInTheDocument()

    await view.events.click(view.getByLabelText('Invoice, payment or contract'))

    expect(view.getByText('Is anything blocked or urgent?')).toBeInTheDocument()
    expect(view.queryByText('Severity')).not.toBeInTheDocument()
    expect(view.getByLabelText('No, nothing')).toBeChecked()
  })

  it('sends the files chosen for the message along with the case', async () => {
    mockFormUploadCacheAddMutation({
      formUploadCacheAdd: {
        uploadedFiles: [
          {
            __typename: 'StoredFile',
            id: 'gid://zammad/Store/3',
            name: 'import.csv',
            type: 'text/csv',
            size: 2048,
          },
        ],
      },
    })
    mockFluxyAssistantOpenCaseMutation({
      fluxyAssistantOpenCase: {
        ticket: {
          __typename: 'Ticket',
          id: 'gid://zammad/Ticket/7',
          internalId: 7,
          number: '40007',
        },
        errors: null,
      },
    })

    const view = await visitView('/ask/case')

    await view.events.upload(
      view.getByLabelText(/Files/),
      new File(['a;b'], 'import.csv', { type: 'text/csv' }),
    )

    const uploaded = await waitForFormUploadCacheAddMutationCalls()
    const { formId, files } = uploaded.at(-1)?.variables as {
      formId: string
      files: { name: string; type: string }[]
    }
    expect(files).toEqual([expect.objectContaining({ name: 'import.csv', type: 'text/csv' })])

    expect(await view.findByText('import.csv')).toBeInTheDocument()
    expect(view.getByText('2 KB')).toBeInTheDocument()

    await view.events.click(view.getByLabelText('A question'))
    await view.events.type(view.getByLabelText('Title'), 'Rows')
    await view.events.type(view.getByLabelText('Your message'), 'Which codes are accepted?')
    await view.events.click(view.getByRole('button', { name: 'Open the case' }))

    const opened = await waitForFluxyAssistantOpenCaseMutationCalls()
    expect(opened.at(-1)?.variables.input).toMatchObject({
      about: 'question',
      attachments: { formId, files: [{ name: 'import.csv', type: 'text/csv' }] },
    })
  })
})
