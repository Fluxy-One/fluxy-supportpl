import * as Types from '#shared/graphql/types.ts';

import * as Mocks from '#tests/graphql/builders/mocks.ts'
import * as Operations from './fluxyAssistantRate.api.ts'
import * as ErrorTypes from '#shared/types/error.ts'

export function mockFluxyAssistantRateMutation(defaults: Mocks.MockDefaultsValue<Types.FluxyAssistantRateMutation, Types.FluxyAssistantRateMutationVariables>) {
  return Mocks.mockGraphQLResult(Operations.FluxyAssistantRateDocument, defaults)
}

export function waitForFluxyAssistantRateMutationCalls() {
  return Mocks.waitForGraphQLMockCalls<Types.FluxyAssistantRateMutation>(Operations.FluxyAssistantRateDocument)
}

export function mockFluxyAssistantRateMutationError(message: string, extensions: {type: ErrorTypes.GraphQLErrorTypes }) {
  return Mocks.mockGraphQLResultWithError(Operations.FluxyAssistantRateDocument, message, extensions);
}
