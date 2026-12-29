import * as Types from '#shared/graphql/types.ts';

import * as Mocks from '#tests/graphql/builders/mocks.ts'
import * as Operations from './fluxyAssistantAsk.api.ts'
import * as ErrorTypes from '#shared/types/error.ts'

export function mockFluxyAssistantAskMutation(defaults: Mocks.MockDefaultsValue<Types.FluxyAssistantAskMutation, Types.FluxyAssistantAskMutationVariables>) {
  return Mocks.mockGraphQLResult(Operations.FluxyAssistantAskDocument, defaults)
}

export function waitForFluxyAssistantAskMutationCalls() {
  return Mocks.waitForGraphQLMockCalls<Types.FluxyAssistantAskMutation>(Operations.FluxyAssistantAskDocument)
}

export function mockFluxyAssistantAskMutationError(message: string, extensions: {type: ErrorTypes.GraphQLErrorTypes }) {
  return Mocks.mockGraphQLResultWithError(Operations.FluxyAssistantAskDocument, message, extensions);
}
