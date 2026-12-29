import * as Types from '#shared/graphql/types.ts';

import gql from 'graphql-tag';
import { ErrorsFragmentDoc } from '../../../../../../shared/graphql/fragments/errors.api';
import * as VueApolloComposable from '@vue/apollo-composable/compat';
import * as VueCompositionApi from 'vue';
export type ReactiveFunction<TParam> = () => TParam;

export const FluxyAssistantRateDocument = gql`
    mutation fluxyAssistantRate($runId: Int!, $helped: Boolean!) {
  fluxyAssistantRate(runId: $runId, helped: $helped) {
    success
    errors {
      ...errors
    }
  }
}
    ${ErrorsFragmentDoc}`;
export function useFluxyAssistantRateMutation(options: VueApolloComposable.UseMutationOptions<Types.FluxyAssistantRateMutation, Types.FluxyAssistantRateMutationVariables> | ReactiveFunction<VueApolloComposable.UseMutationOptions<Types.FluxyAssistantRateMutation, Types.FluxyAssistantRateMutationVariables>> = {}) {
  return VueApolloComposable.useMutation<Types.FluxyAssistantRateMutation, Types.FluxyAssistantRateMutationVariables>(FluxyAssistantRateDocument, options);
}
export type FluxyAssistantRateMutationCompositionFunctionResult = VueApolloComposable.UseMutationReturn<Types.FluxyAssistantRateMutation, Types.FluxyAssistantRateMutationVariables>;