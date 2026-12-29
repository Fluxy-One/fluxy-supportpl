import * as Types from '#shared/graphql/types.ts';

import gql from 'graphql-tag';
import { ErrorsFragmentDoc } from '../../../../../../shared/graphql/fragments/errors.api';
import * as VueApolloComposable from '@vue/apollo-composable/compat';
import * as VueCompositionApi from 'vue';
export type ReactiveFunction<TParam> = () => TParam;

export const FluxyAssistantAskDocument = gql`
    mutation fluxyAssistantAsk($question: String!, $earlier: [FluxyAssistantTurnInput!]) {
  fluxyAssistantAsk(question: $question, earlier: $earlier) {
    answer {
      answered
      verdict
      sub
      steps
      sources {
        id
        title
      }
      runId
    }
    errors {
      ...errors
    }
  }
}
    ${ErrorsFragmentDoc}`;
export function useFluxyAssistantAskMutation(options: VueApolloComposable.UseMutationOptions<Types.FluxyAssistantAskMutation, Types.FluxyAssistantAskMutationVariables> | ReactiveFunction<VueApolloComposable.UseMutationOptions<Types.FluxyAssistantAskMutation, Types.FluxyAssistantAskMutationVariables>> = {}) {
  return VueApolloComposable.useMutation<Types.FluxyAssistantAskMutation, Types.FluxyAssistantAskMutationVariables>(FluxyAssistantAskDocument, options);
}
export type FluxyAssistantAskMutationCompositionFunctionResult = VueApolloComposable.UseMutationReturn<Types.FluxyAssistantAskMutation, Types.FluxyAssistantAskMutationVariables>;