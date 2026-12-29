import * as Types from '#shared/graphql/types.ts';

import * as Mocks from '#tests/graphql/builders/mocks.ts'
import * as Operations from './fluxyAssistantOpenCase.api.ts'
import * as ErrorTypes from '#shared/types/error.ts'

export function mockFluxyAssistantOpenCaseMutation(defaults: Mocks.MockDefaultsValue<Types.FluxyAssistantOpenCaseMutation, Types.FluxyAssistantOpenCaseMutationVariables>) {
  return Mocks.mockGraphQLResult(Operations.FluxyAssistantOpenCaseDocument, defaults)
}

export function waitForFluxyAssistantOpenCaseMutationCalls() {
  return Mocks.waitForGraphQLMockCalls<Types.FluxyAssistantOpenCaseMutation>(Operations.FluxyAssistantOpenCaseDocument)
}

export function mockFluxyAssistantOpenCaseMutationError(message: string, extensions: {type: ErrorTypes.GraphQLErrorTypes }) {
  return Mocks.mockGraphQLResultWithError(Operations.FluxyAssistantOpenCaseDocument, message, extensions);
}
