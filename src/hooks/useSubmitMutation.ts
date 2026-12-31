import { useRef } from 'react';
import { useMutation, type UseMutationOptions } from '@tanstack/react-query';

// isPending only updates on the next render. Close the gap between two rapid taps.
export function useSubmitMutation<Data, Variables = void>(options: UseMutationOptions<Data, Error, Variables>) {
  const mutation = useMutation(options);
  const locked = useRef(false);
  const mutate = (input: Variables) => {
    if (locked.current) return;
    locked.current = true;
    const unlock = () => { locked.current = false; };
    // Errors are exposed by React Query and the form's onError handler.
    void mutation.mutateAsync(input).then(unlock, unlock);
  };
  return {...mutation, mutate};
}
