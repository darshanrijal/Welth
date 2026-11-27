import { useTRPC } from "@/lib/trpc";
import { useMutation, useQueryClient } from "@tanstack/react-query";

function useInvalidateAccounts() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  return () =>
    queryClient.invalidateQueries({
      queryKey: trpc.account.getAccounts.queryKey(),
    });
}

export function useCreateAccount() {
  const trpc = useTRPC();
  const invalidateAccounts = useInvalidateAccounts();

  return useMutation(
    trpc.account.createAccount.mutationOptions({
      onSuccess: () => {
        invalidateAccounts();
      },
    }),
  );
}

export function useSetDefaultAccount() {
  const trpc = useTRPC();
  const invalidateAccounts = useInvalidateAccounts();

  return useMutation(
    trpc.account.setDefaultAccount.mutationOptions({
      onSuccess: () => {
        invalidateAccounts();
      },
    }),
  );
}
