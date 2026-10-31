import { authClient } from "@/lib/auth-client";
import { useTRPC } from "@/lib/trpc";
import { useQuery } from "@tanstack/react-query";

export function useBudgetQuery() {
  const { data } = authClient.useSession();
  const trpc = useTRPC();

  return useQuery(
    trpc.budget.getBudget.queryOptions(undefined, {
      enabled: !!data?.user,
    }),
  );
}
