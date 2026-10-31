import { authClient } from "@/lib/auth-client";
import { useTRPC } from "@/lib/trpc";
import { useQuery } from "@tanstack/react-query";

export function useAccountQuery() {
  const { data } = authClient.useSession();
  const trpc = useTRPC();

  return useQuery(
    trpc.account.getAccounts.queryOptions(undefined, {
      enabled: !!data?.user,
    }),
  );
}
