import { authClient } from "@/lib/auth-client";
import { useTRPC } from "@/lib/trpc";
import type { TransactionFilters } from "@repo/server/router";
import { useQuery } from "@tanstack/react-query";

export function useTransactionsQuery(filters: TransactionFilters) {
  const { data } = authClient.useSession();
  const trpc = useTRPC();

  return useQuery(
    trpc.transactions.getTransactions.queryOptions(filters, {
      enabled: !!data?.user,
    }),
  );
}
