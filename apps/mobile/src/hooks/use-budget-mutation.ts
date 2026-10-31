import { useTRPC } from "@/lib/trpc";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useUpsertBudget() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  return useMutation(
    trpc.budget.upsertBudget.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: trpc.budget.getBudget.queryKey(),
        });
      },
    }),
  );
}
