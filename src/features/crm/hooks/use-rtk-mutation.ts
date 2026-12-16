import { useCallback } from "react";

interface Unwrappable<TResult> {
  unwrap: () => Promise<TResult>;
}

export interface RtkMutationState<TResult> {
  data?: TResult;
  error?: unknown;
  isError: boolean;
  isLoading: boolean;
  isSuccess: boolean;
  reset: () => void;
}

export function useRtkMutation<TArg, TResult>(
  trigger: (arg: TArg) => Unwrappable<TResult>,
  state: RtkMutationState<TResult>,
  onSuccess: (result: TResult, arg: TArg) => void,
  onError: (error: unknown, arg: TArg) => void,
) {
  const mutateAsync = useCallback(
    async (arg: TArg) => {
      try {
        const result = await trigger(arg).unwrap();
        onSuccess(result, arg);
        return result;
      } catch (error) {
        onError(error, arg);
        throw error;
      }
    },
    [onError, onSuccess, trigger],
  );

  const mutate = useCallback(
    (arg: TArg) => {
      void mutateAsync(arg).catch(() => undefined);
    },
    [mutateAsync],
  );

  return {
    ...state,
    isPending: state.isLoading,
    mutate,
    mutateAsync,
  };
}
