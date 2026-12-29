import * as Types from '#shared/graphql/types.ts';

import gql from 'graphql-tag';
import { ErrorsFragmentDoc } from '../../../../../../shared/graphql/fragments/errors.api';
import * as VueApolloComposable from '@vue/apollo-composable/compat';
import * as VueCompositionApi from 'vue';
export type ReactiveFunction<TParam> = () => TParam;

export const FluxyAssistantOpenCaseDocument = gql`
    mutation fluxyAssistantOpenCase($input: FluxyAssistantCaseInput!) {
  fluxyAssistantOpenCase(input: $input) {
    ticket {
      id
      internalId
      number
    }
    errors {
      ...errors
    }
  }
}
    ${ErrorsFragmentDoc}`;
export function useFluxyAssistantOpenCaseMutation(options: VueApolloComposable.UseMutationOptions<Types.FluxyAssistantOpenCaseMutation, Types.FluxyAssistantOpenCaseMutationVariables> | ReactiveFunction<VueApolloComposable.UseMutationOptions<Types.FluxyAssistantOpenCaseMutation, Types.FluxyAssistantOpenCaseMutationVariables>> = {}) {
  return VueApolloComposable.useMutation<Types.FluxyAssistantOpenCaseMutation, Types.FluxyAssistantOpenCaseMutationVariables>(FluxyAssistantOpenCaseDocument, options);
}
export type FluxyAssistantOpenCaseMutationCompositionFunctionResult = VueApolloComposable.UseMutationReturn<Types.FluxyAssistantOpenCaseMutation, Types.FluxyAssistantOpenCaseMutationVariables>;