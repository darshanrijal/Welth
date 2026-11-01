import { useTRPC } from "@/lib/trpc";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useDeleteTransaction() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  return useMutation(
    trpc.transactions.deleteTransaction.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: trpc.transactions.getTransactions.queryKey(),
        });
        queryClient.invalidateQueries({
          queryKey: trpc.account.getAccounts.queryKey(),
        });
        queryClient.invalidateQueries({
          queryKey: trpc.budget.getBudget.queryKey(),
        });
      },
    }),
  );
}

export function useCreateTransaction() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  return useMutation(
    trpc.transactions.createTransaction.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: trpc.transactions.getTransactions.queryKey(),
        });
        queryClient.invalidateQueries({
          queryKey: trpc.account.getAccounts.queryKey(),
        });
        queryClient.invalidateQueries({
          queryKey: trpc.budget.getBudget.queryKey(),
        });
      },
    }),
  );
}
